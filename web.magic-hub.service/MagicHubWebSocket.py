#!/usr/bin/env python3
##
## MagicHubWebSocket.py -- the WebSocket framing of RFC 6455 for the Hub, standard library only. A frame (one JSON object, no line break) is one text message.
## The client side masks what it sends and the server side does not. A ping is answered with a pong, a close with a close, and a message in pieces is joined. A message over MAX_MESSAGE_BYTES ends the connection.
## Imported by MagicHubService.py; it runs nothing itself.
##

import base64
import hashlib
import os
import socket
import ssl
import struct
import threading
from urllib.parse import urlparse

HANDSHAKE_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_MESSAGE_BYTES = 16 * 1024 * 1024
OPCODE_TEXT = 0x1
OPCODE_CLOSE = 0x8
OPCODE_PING = 0x9
OPCODE_PONG = 0xA


def maskBytes(plainBytes, maskKey):
    if not plainBytes:
        return plainBytes
    byteCount = len(plainBytes)
    keyBytes = (maskKey * (byteCount // 4 + 1))[:byteCount]
    return (int.from_bytes(plainBytes, "big") ^ int.from_bytes(keyBytes, "big")).to_bytes(byteCount, "big")


def acceptKey(handshakeKey):
    return base64.b64encode(hashlib.sha1((handshakeKey + HANDSHAKE_GUID).encode("ascii")).digest()).decode("ascii")


def readHead(wrappedSocket):
    ## byte at a time: reading past the blank line would consume the first frame
    headBytes = b""
    while b"\r\n\r\n" not in headBytes:
        if len(headBytes) > 16384:
            raise RuntimeError("the head of the handshake is too long")
        chunk = wrappedSocket.recv(1)
        if not chunk:
            raise RuntimeError("connection closed during the handshake")
        headBytes += chunk
    return headBytes.decode("latin-1").split("\r\n")


def headerMap(headLines):
    headers = {}
    for headLine in headLines[1:]:
        if ":" in headLine:
            headerName, headerValue = headLine.split(":", 1)
            headers[headerName.strip().lower()] = headerValue.strip()
    return headers


class WebSocketConnection:
    def __init__(self, wrappedSocket, isClient):
        self.wrappedSocket = wrappedSocket
        self.isClient = isClient
        self.sendLock = threading.Lock()
        self.isClosed = False

    def sendFrame(self, opcodeValue, framePayload=b""):
        frameHead = struct.pack("!B", 0x80 | opcodeValue)
        maskBit = 0x80 if self.isClient else 0
        payloadLength = len(framePayload)
        if payloadLength < 126:
            frameHead += struct.pack("!B", maskBit | payloadLength)
        elif payloadLength < (1 << 16):
            frameHead += struct.pack("!BH", maskBit | 126, payloadLength)
        else:
            frameHead += struct.pack("!BQ", maskBit | 127, payloadLength)
        if self.isClient:
            maskKey = os.urandom(4)
            frameHead += maskKey
            framePayload = maskBytes(framePayload, maskKey)
        with self.sendLock:
            self.wrappedSocket.sendall(frameHead + framePayload)

    def sendText(self, messageText):
        self.sendFrame(OPCODE_TEXT, messageText.encode("utf-8"))

    def sendPing(self):
        self.sendFrame(OPCODE_PING)

    def receiveExact(self, byteCount):
        readBytes = b""
        while len(readBytes) < byteCount:
            chunk = self.wrappedSocket.recv(byteCount - len(readBytes))
            if not chunk:
                return None
            readBytes += chunk
        return readBytes

    def receiveFrame(self):
        frameHead = self.receiveExact(2)
        if frameHead is None:
            return None
        opcodeValue = frameHead[0] & 0x0F
        isFinal = bool(frameHead[0] & 0x80)
        isMasked = bool(frameHead[1] & 0x80)
        payloadLength = frameHead[1] & 0x7F
        if payloadLength == 126:
            lengthBytes = self.receiveExact(2)
            payloadLength = struct.unpack("!H", lengthBytes)[0] if lengthBytes else None
        elif payloadLength == 127:
            lengthBytes = self.receiveExact(8)
            payloadLength = struct.unpack("!Q", lengthBytes)[0] if lengthBytes else None
        if payloadLength is None or payloadLength > MAX_MESSAGE_BYTES:
            return None
        if isMasked == self.isClient:
            ## a client must mask and a server must not: an unmasked frame to a server, or a masked one to a client, is no peer of ours
            return None
        maskKey = self.receiveExact(4) if isMasked else None
        framePayload = self.receiveExact(payloadLength) if payloadLength else b""
        if framePayload is None or (isMasked and maskKey is None):
            return None
        if isMasked:
            framePayload = maskBytes(framePayload, maskKey)
        return opcodeValue, framePayload, isFinal

    def receiveMessage(self):
        ## the next text message, or None where the peer closed, the connection broke or the peer broke the protocol
        pieceList = []
        pieceBytes = 0
        while True:
            frameData = self.receiveFrame()
            if frameData is None:
                return None
            opcodeValue, framePayload, isFinal = frameData
            if opcodeValue == OPCODE_PING:
                self.sendFrame(OPCODE_PONG, framePayload)
                continue
            if opcodeValue == OPCODE_PONG:
                continue
            if opcodeValue == OPCODE_CLOSE:
                try:
                    self.sendFrame(OPCODE_CLOSE, framePayload[:2])
                except OSError:
                    pass
                return None
            if opcodeValue not in (OPCODE_TEXT, 0x0) or (opcodeValue == 0x0 and not pieceList) or (opcodeValue == OPCODE_TEXT and pieceList):
                return None
            pieceList.append(framePayload)
            pieceBytes += len(framePayload)
            if pieceBytes > MAX_MESSAGE_BYTES:
                return None
            if isFinal:
                try:
                    return b"".join(pieceList).decode("utf-8")
                except UnicodeDecodeError:
                    return None

    def close(self):
        if self.isClosed:
            return
        self.isClosed = True
        try:
            self.sendFrame(OPCODE_CLOSE, struct.pack("!H", 1000))
        except OSError:
            pass
        try:
            self.wrappedSocket.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass
        self.wrappedSocket.close()


def connectClient(socketUrl, timeoutSeconds=30):
    ## wss:// anywhere, ws:// on the loopback only: a clear-text link off the machine is refused
    urlParts = urlparse(socketUrl)
    if urlParts.scheme not in ("ws", "wss"):
        raise RuntimeError("the URL is no ws:// or wss:// URL")
    hostName = urlParts.hostname
    if not hostName:
        raise RuntimeError("the URL has no host")
    if urlParts.scheme == "ws" and hostName not in ("127.0.0.1", "localhost", "::1"):
        raise RuntimeError("ws:// is for the loopback only: use wss://")
    requestPath = (urlParts.path or "/") + (("?" + urlParts.query) if urlParts.query else "")
    portNumber = urlParts.port or (443 if urlParts.scheme == "wss" else 80)
    wrappedSocket = socket.create_connection((hostName, portNumber), timeout=timeoutSeconds)
    if urlParts.scheme == "wss":
        wrappedSocket = ssl.create_default_context().wrap_socket(wrappedSocket, server_hostname=hostName)
    handshakeKey = base64.b64encode(os.urandom(16)).decode("ascii")
    wrappedSocket.sendall((
        "GET %s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
        "Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n" % (requestPath, urlParts.netloc, handshakeKey)
    ).encode("ascii"))
    headLines = readHead(wrappedSocket)
    if " 101 " not in headLines[0]:
        wrappedSocket.close()
        raise RuntimeError("the upgrade was refused: %s" % headLines[0])
    if headerMap(headLines).get("sec-websocket-accept", "") != acceptKey(handshakeKey):
        wrappedSocket.close()
        raise RuntimeError("the answer to the upgrade has a wrong Sec-WebSocket-Accept")
    wrappedSocket.settimeout(None)
    return WebSocketConnection(wrappedSocket, True)


def acceptServer(wrappedSocket, wantedPath, allowedOrigins=()):
    ## the upgrade of one request read from the socket: the connection, or None after an HTTP refusal was written. A request that carries an Origin, as a browser's does, is refused (403) unless it is one of allowedOrigins
    try:
        headLines = readHead(wrappedSocket)
        requestParts = headLines[0].split(" ")
        headers = headerMap(headLines)
        if len(requestParts) < 3 or requestParts[0] != "GET" or requestParts[1].split("?")[0] != wantedPath:
            wrappedSocket.sendall(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            return None
        if "origin" in headers and headers["origin"] not in allowedOrigins:
            wrappedSocket.sendall(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            return None
        if headers.get("upgrade", "").lower() != "websocket" or "upgrade" not in headers.get("connection", "").lower() or headers.get("sec-websocket-version", "") != "13" or not headers.get("sec-websocket-key", ""):
            wrappedSocket.sendall(b"HTTP/1.1 426 Upgrade Required\r\nSec-WebSocket-Version: 13\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            return None
        wrappedSocket.sendall(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n" % acceptKey(headers["sec-websocket-key"])).encode("ascii"))
    except (RuntimeError, OSError):
        return None
    return WebSocketConnection(wrappedSocket, False)
