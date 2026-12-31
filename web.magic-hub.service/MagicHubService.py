#!/usr/bin/env python3
##
## MagicHubService.py -- the carriers of the rig portal’s API (MagicHubApi.py), on the loopback: the web server of the host passes the requests on, and ends TLS. A carrier only carries: it has no command of its own.
## The WebSocket, for the application: an upgrade of `GET <path>`; a text message is a frame.
## The HTTPS wrapper, for tests and for flows without JavaScript: an HTTP session stands in place of the socket, named by the header `X-Portal-Session` or the cookie `portal-session`, never by the address.
##   `POST <path>` with lines {"serial": n, "frame": {...}}, n from 1 up: takes the frames in the order of their serials and answers {"received": n, "missing": [...]}. With no session it opens one. A serial sent again is not
##       run again. One that comes before an earlier one is kept until that one is there. `X-Portal-Close: 1` ends the session.
##   `GET <path>` with `X-Portal-After: n` and `X-Portal-Wait: <seconds>` (20 by default, 25 at most): waits for frames past serial n and answers them as the same kind of lines, or 204 with none.
##       Frames up to n are forgotten, and the later ones are answered again until a request names them. Requests run beside each other, so a waiting GET holds back no POST.
##   `POST <path>` with `X-Portal-Keep: visit|week` keeps the session token in its body for the browser, in the cookie `portal-token` no script can read, and `X-Portal-Keep: none` forgets it. A `restore-session` that names no session,
##       by either carrier, uses it.
##   `GET <path>/sign-in/<provider>[?keep=week]` sends the browser to a provider that signs in by an address of its own, and `GET <path>/sign-in-return` takes it back: the reply goes to the API as a `sign-in-verify`, the session token
##       into the cookie `portal-token`, for the visit or for a week, and the browser to `/`, or to `/?sign-in=refused`. It needs no JavaScript.
## With `--console-program`, a console of this host asks at the socket `console.sock` in the state folder, which the account of the service alone can open: one line is one frame, and one line answers it.
## An HTTP session ends 10 minutes after its last request, or 7 days for a person who signed in. An unknown one is 410. A request with an `Origin` is refused unless an `--allow-origin` names it.
## `--listen <host:port> --path <path> --commands <list> --state-root <folder> --model-program <file> --tool-program <file> [--sign-in <name>=<file>]... [--allow-origin <origin>]... [--static-root <folder>] [--runner-program <file>] [--console-program <file>]`.
## With `--runner-program`, the runner of tasks, it settles the lines when it starts and every hour, so a task that waited through a restart of the host starts. Tasks that ended `MDAT_RIG_PORTAL_TASK_HOURS` ago, 720 by default, are removed then; 0 keeps them all.
## `LISTENING <port>` is printed once it listens. `--static-root` serves the application’s files too, for work on one computer. Ends at a signal. Standard library only.
##

import argparse
import collections
import http.cookies
import http.server
import json
import os
import queue
import re
import secrets
import signal
import socket
import sys
import threading
import time
import urllib.parse

import MagicHubApi
import MagicHubWebSocket

POLL_DEFAULT_SECONDS = 20
POLL_MAX_SECONDS = 25
GUEST_SECONDS = int(os.environ.get("MDAT_RIG_PORTAL_GUEST_SECONDS", 10 * 60))
MEMBER_SECONDS = 7 * 24 * 3600
TASK_HOURS = os.environ.get("MDAT_RIG_PORTAL_TASK_HOURS", "720")
LINES_SECONDS = 3600
PING_SECONDS = 30
IDLE_SECONDS = 120
CONSOLE_SECONDS = 300
MAX_SOCKETS = 256
MAX_SESSIONS = 256
MAX_KEPT_FRAMES = 1000
MAX_EARLY_FRAMES = 100
MAX_BODY_BYTES = 1024 * 1024

argParser = argparse.ArgumentParser()
for optionName in ("--listen", "--path", "--state-root", "--model-program", "--tool-program"):
    argParser.add_argument(optionName, required=True)
argParser.add_argument("--commands", action="append", required=True)
argParser.add_argument("--sign-in", action="append", default=[])
argParser.add_argument("--allow-origin", action="append", default=[])
argParser.add_argument("--static-root")
argParser.add_argument("--runner-program")
argParser.add_argument("--console-program", default="")
parsedArgs = argParser.parse_args()
sessionMap = {}
sessionLock = threading.Lock()
socketSlots = threading.BoundedSemaphore(MAX_SOCKETS)


class HttpSession:
    def __init__(self, keptToken):
        self.apiPeer = MagicHubApi.ApiPeer(self.keepFrame, keptToken)
        self.frameWaiter = threading.Condition()
        self.outFrames = collections.deque()
        self.outSerial = 0
        self.isOverrun = False
        self.takeLock = threading.Lock()
        self.inSerial = 0
        self.earlyFrames = {}
        self.lastAsked = time.time()
        ## the sign-in by redirect that waits for its return: the provider and how long to keep the token
        self.redirectPlan = None

    def keepFrame(self, frameText):
        with self.frameWaiter:
            self.outSerial += 1
            self.outFrames.append((self.outSerial, frameText))
            ## a client that takes nothing is cut off: it opens a session again and restores
            self.isOverrun = self.isOverrun or len(self.outFrames) > MAX_KEPT_FRAMES
            self.frameWaiter.notify_all()

    def takeFrames(self, serialRows):
        with self.takeLock:
            for serialNumber, frameData in serialRows:
                if self.inSerial < serialNumber <= self.inSerial + MAX_EARLY_FRAMES:
                    self.earlyFrames.setdefault(serialNumber, frameData)
            while self.inSerial + 1 in self.earlyFrames:
                self.inSerial += 1
                portalApi.handleText(self.apiPeer, json.dumps(self.earlyFrames.pop(self.inSerial)))
            lastEarly = max(self.earlyFrames, default=self.inSerial)
            return {"received": self.inSerial, "missing": [serialNumber for serialNumber in range(self.inSerial + 1, lastEarly) if serialNumber not in self.earlyFrames]}

    def askApi(self, commandName, argumentData):
        ## one sign-in frame of a redirect; the API answers it before handleText returns, and the answer stays among the frames of the session
        with self.takeLock:
            portalApi.handleText(self.apiPeer, json.dumps({"sequence": -1, "command": commandName, "arguments": argumentData}))
            with self.frameWaiter:
                return next(frameData for frameData in (json.loads(frameText) for _, frameText in reversed(self.outFrames)) if frameData["sequence"] == -1)

    def waitFrames(self, afterSerial, waitSeconds):
        with self.frameWaiter:
            while self.outFrames and self.outFrames[0][0] <= afterSerial:
                self.outFrames.popleft()
            self.frameWaiter.wait_for(lambda: self.isOverrun or self.outSerial > afterSerial, waitSeconds)
            return [outFrame for outFrame in self.outFrames if outFrame[0] > afterSerial]


def endSession(sessionName):
    with sessionLock:
        httpSession = sessionMap.pop(sessionName, None)
    if httpSession is not None:
        portalApi.dropPeer(httpSession.apiPeer)


def reapSessions():
    while True:
        time.sleep(min(5, GUEST_SECONDS))
        nowSeconds = time.time()
        with sessionLock:
            staleNames = [sessionName for sessionName, httpSession in sessionMap.items()
                          if nowSeconds - httpSession.lastAsked > (GUEST_SECONDS if httpSession.apiPeer.personData is None else MEMBER_SECONDS)]
        for sessionName in staleNames:
            endSession(sessionName)


def keepLines():
    while True:
        try:
            ## the removal settles the lines itself, before it removes
            MagicHubApi.runProgram([parsedArgs.runner_program] + (["--lines-settle"] if TASK_HOURS == "0" else ["--tasks-remove", TASK_HOURS]), {}, MagicHubApi.TOOL_SECONDS)
        except Exception as linesError:
            sys.stderr.write("rig portal: the lines of tasks were not kept: %s\n" % linesError)
        time.sleep(LINES_SECONDS)


class PortalHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *handlerArgs):
        super().__init__(*handlerArgs, directory=parsedArgs.static_root or os.devnull)

    def log_message(self, formatText, *formatArgs):
        pass

    def list_directory(self, folderPath):
        self.send_error(404)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def sendAnswer(self, statusCode, bodyText="", sessionName=None):
        bodyBytes = bodyText.encode("utf-8")
        self.send_response(statusCode)
        if statusCode >= 400:
            ## the body of a refused request may be unread, so the connection is not used again
            self.send_header("Connection", "close")
        if statusCode != 204:
            self.send_header("Content-Length", str(len(bodyBytes)))
        if bodyBytes:
            self.send_header("Content-Type", "application/json; charset=utf-8")
        if sessionName:
            self.send_header("X-Portal-Session", sessionName)
            self.send_header("Set-Cookie", "portal-session=%s; Path=%s; HttpOnly; Secure; SameSite=Lax" % (sessionName, parsedArgs.path))
        self.end_headers()
        self.wfile.write(bodyBytes)

    def readCookie(self, cookieName):
        try:
            cookieMorsel = http.cookies.SimpleCookie(self.headers.get("Cookie", "")).get(cookieName)
        except http.cookies.CookieError:
            cookieMorsel = None
        return cookieMorsel.value if cookieMorsel else ""

    def findSession(self):
        ## the name and the session a request belongs to; an empty name for a request that names none
        sessionName = self.headers.get("X-Portal-Session", "") or self.readCookie("portal-session")
        with sessionLock:
            httpSession = sessionMap.get(sessionName)
        if httpSession is not None:
            httpSession.lastAsked = time.time()
        return sessionName, httpSession

    def openSession(self):
        ## the name and the session, or two empty values where every place is a person’s
        httpSession = HttpSession(self.readCookie("portal-token"))
        sessionName = secrets.token_hex(32)
        with sessionLock:
            if len(sessionMap) >= MAX_SESSIONS:
                ## the guest that was silent the longest gives way, so a flood of guests locks nobody out
                guestNames = [guestName for guestName, guestSession in sessionMap.items() if guestSession.apiPeer.personData is None]
                if not guestNames:
                    return "", None
                del sessionMap[min(guestNames, key=lambda guestName: sessionMap[guestName].lastAsked)]
            sessionMap[sessionName] = httpSession
        return sessionName, httpSession

    def sendRedirect(self, targetUrl, cookieTexts):
        self.send_response(303)
        self.send_header("Location", targetUrl)
        self.send_header("Content-Length", "0")
        for cookieText in cookieTexts:
            self.send_header("Set-Cookie", "%s; Path=%s; HttpOnly; Secure" % (cookieText, parsedArgs.path))
        self.end_headers()

    def isRefused(self):
        originName = self.headers.get("Origin")
        if originName is not None and originName not in parsedArgs.allow_origin:
            self.sendAnswer(403)
            return True
        return False

    def readNumber(self, headerName, defaultNumber):
        headerText = self.headers.get(headerName, "")
        return int(headerText) if headerText.isascii() and headerText.isdigit() and len(headerText) < 16 else defaultNumber

    def do_POST(self):
        if self.path.split("?")[0] != parsedArgs.path:
            self.sendAnswer(404)
            return
        if self.isRefused():
            return
        bodyLength = self.readNumber("Content-Length", -1)
        if not 0 <= bodyLength <= MAX_BODY_BYTES:
            self.sendAnswer(413)
            return
        bodyBytes = self.rfile.read(bodyLength)
        keepTime = self.headers.get("X-Portal-Keep")
        if keepTime is not None:
            keptToken = bodyBytes.decode("latin-1") if keepTime in ("visit", "week") else ""
            if not re.fullmatch("[A-Za-z0-9_-]{0,100}", keptToken):
                self.sendAnswer(400)
                return
            self.send_response(204)
            self.send_header("Set-Cookie", "portal-token=%s; Path=%s; HttpOnly; Secure; SameSite=Strict%s" % (
                keptToken, parsedArgs.path, "" if keepTime == "visit" else "; Max-Age=%d" % (MEMBER_SECONDS if keptToken else 0)))
            self.end_headers()
            return
        serialRows = []
        try:
            for bodyLine in bodyBytes.decode("utf-8").split("\n"):
                if bodyLine.strip():
                    rowData = json.loads(bodyLine)
                    if type(rowData["serial"]) is not int or rowData["serial"] < 1:
                        raise ValueError
                    serialRows.append((rowData["serial"], rowData["frame"]))
        except (ValueError, KeyError, TypeError):
            self.sendAnswer(400, json.dumps({"detail": 'each line is {"serial": n, "frame": {...}}, n from 1 up'}))
            return
        sessionName, httpSession = self.findSession()
        if sessionName and httpSession is None:
            self.sendAnswer(410)
            return
        if self.headers.get("X-Portal-Close", "") == "1":
            endSession(sessionName)
            self.sendAnswer(204)
            return
        if httpSession is None:
            sessionName, httpSession = self.openSession()
            if httpSession is None:
                self.sendAnswer(503)
                return
        self.sendAnswer(200, json.dumps(httpSession.takeFrames(serialRows)), sessionName)

    def do_GET(self):
        requestPath, _, queryText = self.path.partition("?")
        queryData = dict(urllib.parse.parse_qsl(queryText))
        if requestPath == parsedArgs.path + "/sign-in-return":
            _, httpSession = self.findSession()
            if httpSession is None or httpSession.redirectPlan is None:
                ## the service was started again, or this return came too late or twice: nobody refused anything
                self.sendRedirect("/?sign-in=expired", [])
                return
            (providerName, isKept), httpSession.redirectPlan = httpSession.redirectPlan, None
            answerFrame = httpSession.askApi("sign-in-verify", {"provider": providerName, "code": queryData.get("code", ""), "state": queryData.get("state", "")})
            if answerFrame["command"] != "session-data":
                self.sendRedirect("/?sign-in=refused" + ("#" + urllib.parse.quote(answerFrame["arguments"]["who"], safe="") if "who" in answerFrame["arguments"] else ""), [])
                return
            self.sendRedirect("/", ["portal-token=%s; SameSite=Strict%s" % (answerFrame["arguments"]["session"], "; Max-Age=%d" % MEMBER_SECONDS if isKept else "")])
            return
        if requestPath.startswith(parsedArgs.path + "/sign-in/"):
            providerName = requestPath[len(parsedArgs.path + "/sign-in/"):]
            sessionName, httpSession = self.openSession()
            if httpSession is None:
                self.sendAnswer(503)
                return
            targetUrl = httpSession.askApi("sign-in-challenge", {"provider": providerName})["arguments"].get("url")
            if not isinstance(targetUrl, str) or not re.fullmatch("https?://[!-~]+", targetUrl):
                endSession(sessionName)
                self.sendRedirect("/?sign-in=refused", [])
                return
            httpSession.redirectPlan = (providerName, queryData.get("keep") == "week")
            self.sendRedirect(targetUrl, ["portal-session=%s; SameSite=Lax" % sessionName])
            return
        if requestPath != parsedArgs.path:
            if parsedArgs.static_root:
                super().do_GET()
            else:
                self.sendAnswer(404)
            return
        if self.isRefused():
            return
        if self.headers.get("Upgrade", "").lower() == "websocket":
            self.serveSocket()
            return
        sessionName, httpSession = self.findSession()
        if httpSession is None:
            self.sendAnswer(410 if sessionName else 400)
            return
        outFrames = httpSession.waitFrames(self.readNumber("X-Portal-After", 0), min(POLL_MAX_SECONDS, self.readNumber("X-Portal-Wait", POLL_DEFAULT_SECONDS)))
        httpSession.lastAsked = time.time()
        if httpSession.isOverrun:
            endSession(sessionName)
            self.sendAnswer(410)
            return
        self.sendAnswer(200 if outFrames else 204, "".join('{"serial":%d,"frame":%s}\n' % outFrame for outFrame in outFrames), sessionName)

    def serveSocket(self):
        self.close_connection = True
        handshakeKey = self.headers.get("Sec-WebSocket-Key", "")
        if "upgrade" not in self.headers.get("Connection", "").lower() or self.headers.get("Sec-WebSocket-Version", "") != "13" or not handshakeKey:
            self.sendAnswer(426)
            return
        if not socketSlots.acquire(blocking=False):
            self.sendAnswer(503)
            return
        webSocket = MagicHubWebSocket.WebSocketConnection(self.connection, False)
        outQueue = queue.Queue(MAX_KEPT_FRAMES)

        def queueText(frameText):
            try:
                outQueue.put_nowait(frameText)
            except queue.Full:
                webSocket.close()

        def pumpOut():
            ## one writer a socket, so a slow client never holds back the API
            try:
                while True:
                    try:
                        frameText = outQueue.get(timeout=PING_SECONDS)
                    except queue.Empty:
                        webSocket.sendPing()
                        continue
                    if frameText is None:
                        return
                    webSocket.sendText(frameText)
            except OSError:
                webSocket.close()

        apiPeer = MagicHubApi.ApiPeer(queueText, self.readCookie("portal-token"))
        ## a sign-in by redirect ended in the HTTP session of this browser
        _, httpSession = self.findSession()
        if httpSession is not None:
            apiPeer.refusedAddress = httpSession.apiPeer.refusedAddress
        try:
            self.connection.settimeout(IDLE_SECONDS)
            self.connection.sendall(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n" % MagicHubWebSocket.acceptKey(handshakeKey)).encode("ascii"))
            threading.Thread(target=pumpOut, daemon=True).start()
            while True:
                messageText = webSocket.receiveMessage()
                if messageText is None:
                    break
                portalApi.handleText(apiPeer, messageText)
        except OSError:
            pass
        finally:
            portalApi.dropPeer(apiPeer)
            queueText(None)
            webSocket.close()
            socketSlots.release()


def answerConsole(peerSocket):
    frameQueue = queue.Queue()
    with peerSocket:
        peerSocket.settimeout(CONSOLE_SECONDS)
        try:
            with peerSocket.makefile("rb") as lineStream:
                portalApi.handleConsole(MagicHubApi.ApiPeer(frameQueue.put), lineStream.readline(MAX_BODY_BYTES).decode("utf-8", "replace"))
            peerSocket.sendall(frameQueue.get(timeout=CONSOLE_SECONDS).encode("utf-8") + b"\n")
        except (OSError, queue.Empty):
            ## the console waits no longer. What it asked for goes on
            pass


def serveConsoles():
    while True:
        threading.Thread(target=answerConsole, args=(consoleSocket.accept()[0],), daemon=True).start()


hostName, _, portText = parsedArgs.listen.rpartition(":")
if hostName not in ("127.0.0.1", "localhost"):
    sys.stderr.write("rig portal: it listens on the loopback only, and the web server of the host passes the requests on\n")
    sys.exit(2)
## the port is taken first: a second start ends there, before it touches what the running one keeps
portalServer = http.server.ThreadingHTTPServer(("127.0.0.1", int(portText)), PortalHandler)
if parsedArgs.console_program:
    os.makedirs(parsedArgs.state_root, mode=0o700, exist_ok=True)
    ## taken by its name alone, inside its folder: a whole path may be longer than the name of a socket can be
    startFolder = os.getcwd()
    os.chdir(parsedArgs.state_root)
    if os.path.lexists("console.sock"):
        os.unlink("console.sock")
    consoleSocket = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    consoleSocket.bind("console.sock")
    os.chmod("console.sock", 0o600)
    os.chdir(startFolder)
portalApi = MagicHubApi.PortalApi(parsedArgs.commands, parsedArgs.state_root, parsedArgs.model_program, parsedArgs.tool_program,
                                         dict(signInText.split("=", 1) for signInText in parsedArgs.sign_in), parsedArgs.console_program)
if parsedArgs.console_program:
    consoleSocket.listen(16)
    threading.Thread(target=serveConsoles, daemon=True).start()
print("LISTENING %d" % portalServer.server_address[1], flush=True)
threading.Thread(target=reapSessions, daemon=True).start()
if parsedArgs.runner_program:
    threading.Thread(target=keepLines, daemon=True).start()
signal.signal(signal.SIGTERM, lambda signalNumber, stackFrame: os._exit(0))
portalServer.serve_forever()
