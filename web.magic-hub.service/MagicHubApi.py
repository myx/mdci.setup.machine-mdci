#!/usr/bin/env python3
##
## MagicHubApi.py -- the API of the rig portal, and nothing of what carries it. A carrier makes an ApiPeer for each client, gives every text it receives to PortalApi.handleText, and sends what the peer gives it.
## A frame, both ways, is one JSON object: {"sequence": n, "command": "...", "arguments": {...}}. A reply has the sequence of its request, a notification has 0, and a failure is `notify-error` with `message` and `detail`.
## What a rig knows and does comes from programs, each run with bash and answering one JSON object on its standard output. Exit 1 is a refusal, its last error line the reason; any other failure is a fault:
##   the model program     `<program>`                                 {"groups": [], "members": [], "links": [], "status": [], "inbox": [], "notices": [], "addresses": []}. `addresses` has each address a contact holds, and goes to nobody
##   the tool program      `<program> <command>`, with {"person", "role", "keywordRole", "arguments"} on stdin: the reply frame {"command", "arguments"}, or nothing for `command-done`. `role` is `team` for the tier of the team, or the products the role is held for, with a space between. `keywordRole` is a role by keyword, and `role` is empty then
##   a sign-in program     `<program> challenge|verify|check <peer id> <provider>`, with the arguments, or for `check` the person, on stdin; `verify` and `check` answer the person {"account", "name", "email", "tier", "tiers": {<product>: <tier>}, "roles": {<role:id>: <title>}, "hidden": {<role>: [<feature>]}, ...}
##                         `hidden` has the features of the Hub that are not there in a role: under an empty name for a role by tier, under `role:<id>` for that role by keyword. It decides what is offered and sent, and goes to nobody
## A window acts in one role, and shows nothing of the others: a tier for all it is held for (`<tier>:*`) or for one product (`<tier>:product-<id>`), or a role by keyword (`role-<id>:*`). It is named as `role` in `restore-session`, `sign-in-verify` and `act-as`, and one that is not held gives the first. All three answer `session-data`, all that the role shows.
## `user` in it says what the page may draw: `role` with its tier as `type`, the `roles` {id, keyword, tier, title, groups}, the `lists` of magic-hub-lists.list and the commands the role `offers`. A change goes to each window apart, for its role, and a command that is not offered is refused.
## A peer that read the tasks (`tasks-read`) gets `notify-tasks` with the lines, the changed `tasks` and the `gone` ones. One that read an output (`task-output`) gets each next piece as `notify-task-text`, to its end.
## It follows one output, that of its last ask. After a new connection it asks from the `next` it had, and misses nothing.
## `setup-read` answers `setup-data` before any sign-in: the look of the Hub for everyone, out of `setup.json` in the state folder, and its `stamp`. Who names the stamp it has, or got that setup on this connection, gets the stamp alone.
## `access-request` keeps the address that a refused sign-in proved, with a `note`, until a contact holds it. It stands in the inbox of tier-admin and above, who may dismiss it (`access-request-drop`). The stranger is told nothing of either.
## An act of `person-save`, `person-drop`, `person-suspend` or `person-keyword` that the tool answers with `person-request` waits for the admins. It is kept with their answers and stands in the inbox of tier-admin and above. `person-request-answer` {request, answer: yes|no}
## asks the tool for the act again, with `answers` and `stamp` beside its arguments, and the tool decides. What is closed stays with its asker, who drops it with `person-request-drop`, an open one too.
## `feature-request` {feature, note} asks for a feature that `parts-read` shows the person in the role they act in. It stands in the inbox of tier-admin and above, until the feature is given or one of them dismisses it (`feature-request-drop` {request}).
## `parts-read` says `asked`, waiting or dismissed, beside such a feature.
## After `ask-seen` {ask} the other windows of the person are told with `notify-ask-seen`.
## `asks-read` has on its first page also `requests`, what the person asked for that admins decide: the fields of an ask, the `outcome`, and for an act on a person its `action` and `act`. `notify-asks` says that an answer or one of them changed.
## `look-at` {person} makes the window of an admin that of another person, or of a role as `role:<id>`, as the tool program answers them in the frame `look-person`. The changed lists come first, then `notify-user` has the one who looks as `looker` {account, name}, and the tool gets that `looker` with
## the tier in `person`. Such a window sends no command of an `own` window, until `look-end` or a session that is opened again. `look-check` asks the tool for the person again, and a refusal ends the look.
## The tool program keeps the log of every write. For an act that others answer it gets who answers as `actor` {account, role}. What the API writes itself, a request asked for, taken back or dismissed, it is told of by a call of that same command.
## A console of this host gives its frames to PortalApi.handleConsole, each with the login `account` beside its command. The console program, `<program> check - console` with {"account"} on stdin, answers the person as a sign-in program does.
## `requests-own` answers `requests-found`, the `requests` of `asks-read`, for any person. `requests-read` answers it with the waiting requests as they stand in the inbox of that person, and CONSOLE_COMMANDS are run with the rights of that person.
## `role-read` {role} answers `role-shown` {user, shown}: what a window in that role has, with the IDs it shows by their kind. An empty role is the first one, and one that is not held now is refused.
## `look-read` {person} answers `look-shown` {user, groups, members, links}: what that person, or a role as `role:<id>`, has in a window of their own. No other command is served there.
## Imported by MagicHubService.py; it runs nothing itself. Standard library only.
##

import hashlib
import json
import os
import re
import secrets
import signal
import subprocess
import sys
import threading
import time

TIER_RANKS = {"-": -1, "tier-moot": 0, "tier-contact": 1, "tier-client": 2, "tier-admin": 3, "tier-owner": 4}
MODEL_LISTS = ("groups", "members", "links", "status", "inbox", "notices", "addresses")
SESSION_SECONDS = 7 * 24 * 3600
READ_SECONDS = 3
CHECK_SECONDS = int(os.environ.get("MDAT_RIG_PORTAL_CHECK_SECONDS", 60))
SIGN_IN_TRIES = 20
TOOL_SECONDS = 120
PART_SECONDS = 20
## the calls of parts that run at once, all persons together. One more waits for a place no longer than PART_SECONDS
PART_CALLS = 8
PART_PLACES = threading.BoundedSemaphore(PART_CALLS)
FOLLOW_SECONDS = 2
MAX_ACCESS_REQUESTS = 200
MAX_ACCESS_NOTE = 500
ACCESS_DROPPED_SECONDS = 30 * 24 * 3600
REQUEST_KINDS = ("access", "person-request", "feature-request")
CONSOLE_COMMANDS = ("access-request-drop", "feature-request-drop", "person-request-answer", "person-request-drop", "person-read", "person-access", "access-holders", "person-save", "person-suspend", "person-drop")


class ApiRefusal(Exception):
    answerText = ""


class ApiFault(ApiRefusal):
    ## a program that broke or did not answer: it refused nobody
    pass


def runProgram(programWords, inputData, limitSeconds):
    ## a group of its own: past the limit all it started ends with it, else a child that holds the pipe would hold the caller
    runProcess = subprocess.Popen(["bash"] + programWords, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        outputText, errorText = runProcess.communicate(json.dumps(inputData), timeout=limitSeconds)
    except subprocess.TimeoutExpired:
        ## asked first: the program of a part has a group of its own, which its runner ends
        os.killpg(runProcess.pid, signal.SIGTERM)
        try:
            runProcess.communicate(timeout=2)
        except subprocess.TimeoutExpired:
            os.killpg(runProcess.pid, signal.SIGKILL)
            runProcess.communicate()
        raise ApiFault("no answer in %d seconds" % limitSeconds)
    lastLine = (errorText.strip() or "refused").splitlines()[-1]
    ## bash ends a broken program with 1 too, and names the file and the line
    if runProcess.returncode == 1 and not re.match(r"/.*: line \d+: ", lastLine):
        refusalError = ApiRefusal(lastLine)
        refusalError.answerText = outputText.strip()
        raise refusalError
    if runProcess.returncode != 0:
        sys.stderr.write("rig portal: %s: exit %d: %s\n" % (programWords[0], runProcess.returncode, errorText.strip()))
        raise ApiFault("the rig could not answer")
    if not outputText.strip():
        return {}
    try:
        answerData = json.loads(outputText)
    except ValueError:
        answerData = None
    if not isinstance(answerData, dict):
        raise ApiFault("the answer of the rig is no JSON object")
    return answerData


def hashToken(sessionToken):
    ## the store keeps the hash alone, so its file opens no session
    return hashlib.sha256(sessionToken.encode("utf-8", "replace")).hexdigest()


def featureRequestId(personId, featureKeyword):
    ## one request for each person and feature
    return "feature-request:" + hashToken(json.dumps([personId, featureKeyword]))[:16]


class ApiPeer:
    ## sendText takes one frame as text and never blocks: a slow client is its carrier’s matter. keptToken is the session token the carrier holds for the client, used by a restore that names none
    def __init__(self, sendText, keptToken=""):
        self.sendText = sendText
        self.keptToken = keptToken
        self.peerId = secrets.token_hex(16)
        self.sessionHash = self.sessionToken = None
        self.personData = None
        ## what the page was told of the person, the role it acts in among it, and the rows it has
        self.sentUser = self.sentModel = None
        ## the account, the moment of its last answer and its requests, as the page was last told of them
        self.sentAsks = None
        ## the role to go back to after a look
        self.ownRole = ""
        self.sentTasks = None
        ## the output it follows, a task and a position, and the ask that named it
        self.followedOutput = None
        self.outputSequence = None
        self.signInCount = 0
        ## the address a refused sign-in proved, and by which way
        self.refusedAddress = None
        self.setupStamp = None
        self.peerLock = threading.RLock()

    def sendFrame(self, commandName, argumentData, sequenceNumber=0):
        self.sendText(json.dumps({"sequence": sequenceNumber, "command": commandName, "arguments": argumentData}, separators=(",", ":")))


class PortalApi:
    def __init__(self, listPaths, stateRoot, modelProgram, toolProgram, signInPrograms, consoleProgram):
        self.commandRows = {}
        for listPath in listPaths:
            with open(listPath, encoding="utf-8") as listFile:
                for listLine in listFile:
                    if listLine.strip() and not listLine.startswith("#"):
                        commandName, commandKind, minimumTier, concernWord, windowWord, featureWord = listLine.rstrip("\n").split("\t")
                        if commandKind not in ("api", "tool", "later") or minimumTier not in TIER_RANKS or concernWord not in ("device", "group", "role", "rig") or windowWord not in ("look", "own") or not re.fullmatch(r"-|hub-[a-z0-9-]+", featureWord):
                            raise ValueError("a wrong row in %s: %s" % (listPath, commandName))
                        if commandKind != "later":
                            commandRow = (commandKind, minimumTier, concernWord, windowWord, featureWord)
                            if self.commandRows.setdefault(commandName, commandRow) != commandRow:
                                print("⚠️ WARNING: %s: another list gives %s another row, which stands" % (listPath, commandName), file=sys.stderr, flush=True)
        self.listRows = []
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "magic-hub-lists.list"), encoding="utf-8") as listFile:
            for listLine in listFile:
                if listLine.strip() and not listLine.startswith("#"):
                    listName, minimumTier, concernWord, featureWord = listLine.rstrip("\n").split("\t")
                    if minimumTier not in TIER_RANKS or concernWord not in ("role", "rig") or not re.fullmatch(r"-|hub-[a-z0-9-]+", featureWord):
                        raise ValueError("a wrong row in magic-hub-lists.list: %s" % listName)
                    self.listRows.append((listName, minimumTier, concernWord, featureWord))
        self.sessionFile = os.path.join(stateRoot, "sessions.json")
        self.setupFile = os.path.join(stateRoot, "setup.json")
        self.modelProgram = modelProgram
        self.toolProgram = toolProgram
        self.signInPrograms = signInPrograms
        self.consoleProgram = consoleProgram
        self.apiLock = threading.RLock()
        self.readLock = threading.Lock()
        self.peerSet = set()
        self.modelData = {listName: [] for listName in MODEL_LISTS}
        self.modelMoment = 0
        self.modelFault = ""
        self.wakeEvent = threading.Event()
        self.followEvent = threading.Event()
        os.makedirs(stateRoot, mode=0o700, exist_ok=True)
        self.sessionMap = {}
        if os.path.exists(self.sessionFile):
            with open(self.sessionFile, encoding="utf-8") as sessionStream:
                self.sessionMap = json.load(sessionStream)
        self.accessFile = os.path.join(stateRoot, "access-requests.json")
        self.accessMap = {}
        if os.path.exists(self.accessFile):
            with open(self.accessFile, encoding="utf-8") as accessStream:
                self.accessMap = json.load(accessStream)
        self.featureFile = os.path.join(stateRoot, "feature-requests.json")
        self.featureMap = {}
        if os.path.exists(self.featureFile):
            with open(self.featureFile, encoding="utf-8") as featureStream:
                self.featureMap = json.load(featureStream)
        self.requestLock = threading.Lock()
        self.requestFile = os.path.join(stateRoot, "person-requests.json")
        self.requestMap = {}
        if os.path.exists(self.requestFile):
            with open(self.requestFile, encoding="utf-8") as requestStream:
                self.requestMap = json.load(requestStream)
        threading.Thread(target=self.watchLoop, daemon=True).start()
        threading.Thread(target=self.followLoop, daemon=True).start()

    ## the sessions

    def writeState(self, stateFile, stateData):
        with open(os.open(stateFile + ".new", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as stateStream:
            json.dump(stateData, stateStream)
        os.replace(stateFile + ".new", stateFile)

    def writeSessions(self):
        nowSeconds = time.time()
        self.sessionMap = {sessionHash: sessionData for sessionHash, sessionData in self.sessionMap.items() if sessionData["expires"] > nowSeconds}
        self.writeState(self.sessionFile, self.sessionMap)

    def endSession(self, sessionHash, reasonText):
        ## every peer of the session is told, with a notification
        with self.apiLock:
            if self.sessionMap.pop(sessionHash, None) is not None:
                self.writeSessions()
            endedPeers = [apiPeer for apiPeer in self.peerSet if apiPeer.sessionHash == sessionHash]
            self.peerSet.difference_update(endedPeers)
        for apiPeer in endedPeers:
            with apiPeer.peerLock:
                apiPeer.sessionHash = apiPeer.sessionToken = apiPeer.personData = apiPeer.sentUser = apiPeer.sentModel = None
                self.expectAccount(apiPeer, reasonText)

    def expectAccount(self, apiPeer, reasonText, sequenceNumber=0):
        apiPeer.sendFrame("account-expected", {"code": 401, "message": reasonText, "providers": sorted(self.signInPrograms)}, sequenceNumber)

    def contactStamp(self):
        ## each write of a contact touches this file, so who was checked after the last one is known as they are
        try:
            return os.stat(os.path.join(os.environ.get("MMDAPP", ""), ".local/agents/contacts-index.wanted")).st_mtime_ns
        except OSError:
            return 0

    def ownRequests(self, userData):
        ## a feature that was given or dismissed stays as long as a dismissed one, and an act on a person until its asker drops it
        accountName, offeredCommands = userData["account"], userData["offers"]
        with self.apiLock:
            requestRows = [{"id": requestId, "kind": "feature", "title": requestData["title"], "text": requestData["note"], "asked": requestData["since"], "answer": "", "outcome": "waiting" if "dropped" not in requestData else "given" if "given" in requestData else "dismissed",
                            "answered": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(requestData["dropped"])) if "dropped" in requestData else ""}
                           for requestId, requestData in self.featureMap.items() if requestData["person"] == accountName]
            requestRows += [{"id": requestId, "kind": "person", "title": requestData["arguments"].get("name") or requestData["arguments"].get("id", ""), "text": "", "asked": requestData["since"], "answer": requestData.get("detail", ""), "outcome": requestData["state"],
                             "answered": "", "action": requestData["command"], "act": requestData["arguments"].get("act", "")}
                            for requestId, requestData in self.requestMap.items() if requestData["by"] == accountName and "person-request-drop" in offeredCommands]
        return [dict(rowData, state="open" if rowData["outcome"] in ("waiting", "open", "stuck") else "answered", by="", isSeen=True) for rowData in requestRows]

    def asksState(self, userData):
        ## who files an answer touches the file of its asker (AgentsTools.RigAskAnswered.decl.include)
        try:
            answerStamp = os.stat(os.path.join(os.environ.get("MMDAPP", ""), ".local/agents/rig-portal/asks-answered", userData["account"])).st_mtime_ns
        except OSError:
            answerStamp = 0
        return (userData["account"], answerStamp, self.ownRequests(userData))

    def checkPerson(self, sessionHash):
        ## the person of a session as the rig knows them now: a key or a contact that was revoked raises ApiRefusal
        checkStamp = self.contactStamp()
        with self.apiLock:
            sessionData = self.sessionMap.get(sessionHash)
        if sessionData is None or sessionData["expires"] <= time.time() or sessionData["provider"] not in self.signInPrograms:
            raise ApiRefusal("the session has ended")
        personData = runProgram([self.signInPrograms[sessionData["provider"]], "check", "-", sessionData["provider"]], sessionData["person"], 20)
        if personData.get("account") != sessionData["person"]["account"] or TIER_RANKS.get(personData.get("tier"), -1) < 0:
            raise ApiRefusal("the person is not known")
        sessionData.update(person=personData, stamp=checkStamp)
        return personData

    def lookedPerson(self, commandName, inputData):
        ## the person whose Hub the one in `inputData` looks at. ApiRefusal where that one may not
        lookerData = inputData["person"]
        return dict(runProgram([self.toolProgram, commandName], inputData, TOOL_SECONDS)["arguments"], looker={"account": lookerData["account"], "name": lookerData.get("name", ""), "tier": lookerData["tier"]})

    def showPerson(self, apiPeer, personData):
        ## the caller holds the lock of the peer. A look at a role begins in it, one at a person in their first role, and its end gives the own role back
        roleName = apiPeer.sentUser["role"]
        if "looker" in personData and "looker" not in apiPeer.personData:
            apiPeer.ownRole, roleName = roleName, personData["account"].replace(":", "-", 1) + ":*"
        elif "looker" in apiPeer.personData and "looker" not in personData:
            roleName = apiPeer.ownRole
        apiPeer.personData = personData
        self.sendChanges(apiPeer, roleName)

    def renewPerson(self, sessionHash):
        ## tells every window of the session what changed about the person it shows. The session of one whom the rig knows no more ends
        try:
            personData = self.checkPerson(sessionHash)
        except ApiFault:
            raise
        except ApiRefusal as refusalError:
            self.endSession(sessionHash, str(refusalError))
            return
        with self.apiLock:
            openPeers = [apiPeer for apiPeer in self.peerSet if apiPeer.sessionHash == sessionHash]
        for apiPeer in openPeers:
            shownData, newData = apiPeer.personData, personData
            if shownData is not None and "looker" in shownData:
                try:
                    newData = self.lookedPerson("look-check", {"person": personData, "arguments": {"person": shownData["account"]}})
                except ApiRefusal:
                    ## a look that cannot be checked is over too
                    pass
            with apiPeer.peerLock:
                ## unless it signed out, or a look began or ended meanwhile
                if apiPeer.sessionHash == sessionHash and apiPeer.personData is shownData and newData != shownData:
                    self.showPerson(apiPeer, newData)

    def openRole(self, apiPeer, roleName, sequenceNumber):
        ## the caller holds the lock of the peer. All that the role shows, in place of all that was there, so the tasks are asked for again
        apiPeer.sentUser = self.userData(apiPeer.personData, roleName)
        apiPeer.sentModel = self.visibleModel(apiPeer.personData, apiPeer.sentUser)
        apiPeer.sentTasks = apiPeer.followedOutput = apiPeer.outputSequence = None
        apiPeer.sentAsks = self.asksState(apiPeer.sentUser)
        with self.apiLock:
            expireMoment = self.sessionMap.get(apiPeer.sessionHash, {}).get("expires", 0)
        apiPeer.sendFrame("session-data", dict(apiPeer.sentModel, session=apiPeer.sessionToken, expire=int(expireMoment), user=apiPeer.sentUser), sequenceNumber)
        if self.modelFault:
            apiPeer.sendFrame("notify-error", {"message": "model", "detail": self.modelFault})

    def startSession(self, apiPeer, sessionToken, personData, roleName, sequenceNumber):
        if time.time() - self.modelMoment > 2 * READ_SECONDS:
            self.readModel()
        with apiPeer.peerLock:
            with self.apiLock:
                sessionData = self.sessionMap.get(hashToken(sessionToken))
                if sessionData is None:
                    raise ApiRefusal("the session has ended")
                sessionData["expires"] = time.time() + SESSION_SECONDS
                self.writeSessions()
                self.peerSet.add(apiPeer)
            apiPeer.sessionHash, apiPeer.sessionToken, apiPeer.personData = hashToken(sessionToken), sessionToken, personData
            self.openRole(apiPeer, roleName, sequenceNumber)

    def userData(self, personData, roleName):
        ## a role is `<tier, or role-<id>>:<scope>`: `*` for all it is held for, or one product. One that is not held gives the first
        productNames = {groupData.get("id"): groupData.get("name", "") for groupData in self.modelData["groups"] if groupData.get("kind") == "product"}
        teamTier, tierGroups, keywordRoles = personData["tier"], {}, personData.get("roles", {})
        for memberData in self.modelData["members"]:
            if memberData.get("account") == personData["account"] and memberData.get("group") in productNames:
                tierGroups.setdefault(personData.get("tiers", {}).get(memberData["group"].partition(":")[2], teamTier), []).append(memberData["group"])
        ## who has no tier in the team, but another role, has none for the whole team
        roleList = [{"id": teamTier + ":*", "keyword": teamTier, "tier": teamTier, "title": "", "groups": []}] if teamTier != "tier-moot" or not (tierGroups or keywordRoles) else []
        for heldTier, groupIds in sorted(tierGroups.items(), key=lambda heldPair: heldPair[0] != teamTier):
            if heldTier != teamTier and len(groupIds) > 1:
                roleList.append({"id": heldTier + ":*", "keyword": heldTier, "tier": heldTier, "title": "", "groups": groupIds})
            roleList += [{"id": "%s:product-%s" % (heldTier, groupId.partition(":")[2]), "keyword": heldTier, "tier": heldTier, "title": productNames[groupId], "groups": [groupId]} for groupId in groupIds]
        ## a keyword opens its features, and nothing of a tier above that of a contact
        roleList += [{"id": roleId.replace(":", "-", 1) + ":*", "keyword": roleId, "tier": min(teamTier, "tier-contact", key=TIER_RANKS.get), "title": roleTitle, "groups": []} for roleId, roleTitle in keywordRoles.items()]
        actingRole = next((roleData for roleData in roleList if roleData["id"] == roleName), roleList[0])
        isProduct, isKeyword = bool(actingRole["groups"]), actingRole["keyword"].startswith("role:")
        hiddenFeatures = set(personData.get("hidden", {}).get(actingRole["keyword"] if isKeyword else "", ()))
        if not isProduct and not isKeyword and teamTier in ("tier-owner", "tier-admin"):
            ## who manages the people always has their list
            hiddenFeatures.discard("hub-people")

        def isOpen(minimumTier, concernWord, featureWord):
            ## a tier held for a product opens nothing of the whole rig, and in its role nothing of the rig is there that needs an admin
            return (featureWord not in hiddenFeatures and TIER_RANKS.get(teamTier if concernWord == "rig" and not isKeyword else actingRole["tier"], -1) >= TIER_RANKS[minimumTier]
                    and not (isProduct and concernWord == "rig" and TIER_RANKS[minimumTier] >= TIER_RANKS["tier-admin"]))

        userAnswer = {"account": personData["account"], "name": personData.get("name", ""), "email": personData.get("email", ""), "type": actingRole["tier"], "role": actingRole["id"], "roles": roleList,
                      "lists": [listName for listName, minimumTier, concernWord, featureWord in self.listRows if isOpen(minimumTier, concernWord, featureWord)],
                      "offers": [commandWord for commandWord, (commandKind, minimumTier, concernWord, windowWord, featureWord) in self.commandRows.items()
                                 if minimumTier != "-" and (windowWord == "look" or "looker" not in personData) and isOpen(minimumTier, concernWord, featureWord)]}
        if "looker" in personData:
            userAnswer["looker"] = {"account": personData["looker"]["account"], "name": personData["looker"]["name"]}
        return userAnswer

    ## the model: one reader for all the peers, and to each peer only what it may see and what changed

    def readModel(self):
        with self.readLock:
            startMoment = time.time()
            try:
                answerData = runProgram([self.modelProgram], {}, 60)
                newModel = {listName: answerData.get(listName, []) for listName in MODEL_LISTS}
                for listName, listRows in newModel.items():
                    if not isinstance(listRows, list) or not all(isinstance(rowData, dict) for rowData in listRows):
                        raise ApiFault("`%s` is no list of objects" % listName)
                self.modelData = newModel
                self.modelFault = ""
                knownAddresses = {str(rowData.get("address")).lower() for rowData in newModel["addresses"]}
                with self.apiLock:
                    if not knownAddresses.isdisjoint(self.accessMap):
                        self.accessMap = {requestAddress: requestData for requestAddress, requestData in self.accessMap.items() if requestAddress not in knownAddresses}
                        self.writeState(self.accessFile, self.accessMap)
            except ApiRefusal as refusalError:
                ## the last good model stays, and the peers are told that it is old
                self.modelFault = str(refusalError)
            self.modelMoment = startMoment

    def shownGroups(self, personData, shownUser):
        ## the groups whose rows the role shows: those it is held for, for an admin of the team all of them, else those the person stands in. The tier of the team leaves out what is held at another tier
        actingRole = next(roleData for roleData in shownUser["roles"] if roleData["id"] == shownUser["role"])
        if actingRole["groups"]:
            return set(actingRole["groups"])
        isKeyword = actingRole["keyword"].startswith("role:")
        if not isKeyword and personData["tier"] in ("tier-owner", "tier-admin"):
            return {groupData.get("id") for groupData in self.modelData["groups"]}
        otherGroups = () if isKeyword else {groupId for roleData in shownUser["roles"] if roleData["tier"] != actingRole["tier"] for groupId in roleData["groups"]}
        return {memberData.get("group") for memberData in self.modelData["members"] if memberData.get("account") == personData["account"] and memberData.get("group") not in otherGroups}

    def visibleModel(self, personData, shownUser):
        ## what the role shows. A list it does not have gives no rows, and the rows of the others carry no ID of one
        modelData, accessRows, shownLists, groupIds = self.modelData, [], shownUser["lists"], self.shownGroups(personData, shownUser)
        actingRole = next(roleData for roleData in shownUser["roles"] if roleData["id"] == shownUser["role"])
        isProduct = bool(actingRole["groups"])
        mayPause = "execute-action:pause" in shownUser["offers"]
        if not isProduct and actingRole["tier"] in ("tier-owner", "tier-admin"):
            with self.apiLock:
                accessRows = [{"id": "access:" + hashToken(requestAddress)[:16], "account": personData["account"], "kind": "access", "name": requestAddress, "note": requestData["provider"], "text": requestData["note"], "device": "", "since": requestData["since"], "item": ""}
                              for requestAddress, requestData in self.accessMap.items() if "dropped" not in requestData]
                accessRows += [{"id": requestId, "account": personData["account"], "kind": "person-request", "name": requestData["arguments"].get("name") or requestData["arguments"].get("id", ""), "note": requestData["by"], "text": requestData.get("detail", ""), "device": "",
                                "since": requestData["since"], "item": "", "action": requestData["command"], "arguments": requestData["arguments"], "state": requestData["state"], "answer": requestData["answers"].get(personData["account"], "")}
                               for requestId, requestData in self.requestMap.items() if requestData["state"] in ("open", "stuck") or requestData["by"] == personData["account"]]
                accessRows += [{"id": requestId, "account": personData["account"], "kind": "feature-request", "name": requestData["name"], "note": requestData["title"], "text": requestData["note"], "device": "", "since": requestData["since"], "item": "", "person": requestData["person"], "keyword": requestData["keyword"]}
                               for requestId, requestData in self.featureMap.items() if "dropped" not in requestData]
        linkRows = [linkData for linkData in modelData["links"] if linkData.get("group") in groupIds]
        memberRows = [memberData for memberData in modelData["members"] if memberData.get("group") in groupIds]
        deviceIds = {linkData.get("device") for linkData in linkRows}
        if "groups" not in shownLists:
            ## nothing tells the rows of one person or session apart then, so each stands once. The tier in a row is the one held in its group
            linkRows = list({linkData.get("device"): dict(linkData, group="") for linkData in linkRows}.values())
            memberRows = list({memberData.get("account"): dict(memberData, group="", tier="") for memberData in memberRows}.values())
        if "look-at" in shownUser["offers"]:
            ## a row says whom this admin may look as: a contact in use, each of whose tiers is below the own one
            closedAccounts = {memberData.get("account") for memberData in modelData["members"] if memberData.get("kind") != "contact" or memberData.get("note") == "suspended" or TIER_RANKS.get(memberData.get("tier"), -1) >= TIER_RANKS[personData["tier"]]}
            memberRows = [memberData if memberData.get("account") in closedAccounts else dict(memberData, offers=["look-at"]) for memberData in memberRows]
        blankFields = {fieldName: "" for fieldName, listName in (("device", "sessions"), ("item", "dispatch")) if listName not in shownLists}
        return {
            "groups": [groupData for groupData in modelData["groups"] if groupData.get("id") in groupIds] if "groups" in shownLists else [],
            "members": memberRows if "people" in shownLists else [],
            "links": linkRows if "sessions" in shownLists else [],
            "status": [statusData if mayPause else {fieldName: fieldValue for fieldName, fieldValue in statusData.items() if fieldName not in ("pause", "control")} for statusData in modelData["status"] if statusData.get("device") in deviceIds] if "sessions" in shownLists else [],
            "inbox": [dict(actionData, **blankFields) for actionData in modelData["inbox"] if actionData.get("account") == personData["account"] and (actionData.get("kind") != "project" or "project-read" in shownUser["offers"]) and (not isProduct or not actionData.get("device") or actionData["device"] in deviceIds)] + accessRows,
            "notices": modelData["notices"] if shownUser["type"] != "tier-moot" else [],
        }

    def sendChanges(self, apiPeer, roleName=None):
        ## with no role named the one it has stays, and the person is told only where something about them changed
        with apiPeer.peerLock:
            if apiPeer.personData is None:
                return
            oldUser, newUser = apiPeer.sentUser, self.userData(apiPeer.personData, apiPeer.sentUser["role"] if roleName is None else roleName)
            oldModel, newModel = apiPeer.sentModel, self.visibleModel(apiPeer.personData, newUser)
            apiPeer.sentUser, apiPeer.sentModel = newUser, newModel
            if oldModel["groups"] != newModel["groups"]:
                apiPeer.sendFrame("notify-groups", {"groups": newModel["groups"]})
            for listName, rowName, keyName in (("members", "member", "account"), ("links", "link", "device")):
                oldRows = {(rowData.get("group"), rowData.get(keyName)): rowData for rowData in oldModel[listName]}
                newRows = {(rowData.get("group"), rowData.get(keyName)): rowData for rowData in newModel[listName]}
                for rowKey, rowData in oldRows.items():
                    if rowKey not in newRows:
                        apiPeer.sendFrame("notify-%s-del" % rowName, {rowName: rowData})
                for rowKey, rowData in newRows.items():
                    if oldRows.get(rowKey) != rowData:
                        apiPeer.sendFrame("notify-%s-add" % rowName, {rowName: rowData})
            oldStatus = {statusData.get("device"): statusData for statusData in oldModel["status"]}
            for statusData in newModel["status"]:
                if oldStatus.get(statusData.get("device")) != statusData:
                    apiPeer.sendFrame("notify-status", statusData)
            for listName in ("inbox", "notices"):
                if oldModel[listName] != newModel[listName]:
                    apiPeer.sendFrame("notify-%s" % listName, {listName: newModel[listName]})
            oldAsks, apiPeer.sentAsks = apiPeer.sentAsks, self.asksState(newUser)
            ## a window that shows another person now reads the asks of that one anyway
            if "asks-read" in newUser["offers"] and oldAsks != apiPeer.sentAsks and oldAsks[0] == apiPeer.sentAsks[0]:
                apiPeer.sendFrame("notify-asks", {})
            ## the page draws by it, so the rows are there first
            if roleName is not None or oldUser != newUser:
                apiPeer.sendFrame("notify-user", {"user": newUser})

    def watchLoop(self):
        checkMoment = time.time()
        while True:
            self.wakeEvent.wait(READ_SECONDS)
            self.wakeEvent.clear()
            try:
                with self.apiLock:
                    peerList = list(self.peerSet)
                if not peerList:
                    continue
                if time.time() - checkMoment >= CHECK_SECONDS:
                    checkMoment = time.time()
                    for sessionHash in {apiPeer.sessionHash for apiPeer in peerList} - {None}:
                        try:
                            self.renewPerson(sessionHash)
                        except ApiFault:
                            continue
                oldFault = self.modelFault
                self.readModel()
                for apiPeer in peerList:
                    self.sendChanges(apiPeer)
                    if self.modelFault != oldFault:
                        apiPeer.sendFrame("notify-error", {"message": "model", "detail": self.modelFault or "read again"})
            except Exception as loopError:
                ## one bad row must not end the updates of everyone
                sys.stderr.write("rig portal: a round of updates failed: %r\n" % loopError)

    def followLoop(self):
        ## apart from the model, whose read may take long; one read serves every peer that waits for the same
        while True:
            self.followEvent.wait(FOLLOW_SECONDS)
            self.followEvent.clear()
            taskPeers, outputPeers, openTasks = [], {}, set()
            with self.apiLock:
                peerList = list(self.peerSet)
            for apiPeer in peerList:
                with apiPeer.peerLock:
                    offeredCommands = apiPeer.sentUser["offers"] if apiPeer.sentUser else ()
                    if apiPeer.sentTasks is not None and "tasks-read" in offeredCommands:
                        taskPeers.append(apiPeer)
                        ## named in the ask, so the end of one that is no longer among the newest is seen too
                        openTasks.update(taskData["id"] for taskData in apiPeer.sentTasks["tasks"] if taskData["state"] in ("running", "waiting"))
                    if apiPeer.followedOutput is not None and "task-output" in offeredCommands:
                        outputPeers.setdefault(apiPeer.followedOutput, []).append(apiPeer)
            if taskPeers:
                try:
                    newTasks = runProgram([self.toolProgram, "tasks-read"], {"person": {}, "role": "", "arguments": {"tasks": " ".join(sorted(openTasks))}}, PART_SECONDS)["arguments"]
                    newRows = {taskData["id"]: taskData for taskData in newTasks["tasks"]}
                    for apiPeer in taskPeers:
                        with apiPeer.peerLock:
                            oldTasks, apiPeer.sentTasks = apiPeer.sentTasks, newTasks
                            oldRows = {taskData["id"]: taskData for taskData in oldTasks["tasks"]}
                            changedRows = [taskData for taskName, taskData in newRows.items() if oldRows.get(taskName) != taskData]
                            ## one older than the newest page has only moved out of it
                            goneTasks = [taskName for taskName in oldRows if taskName not in newRows and taskName >= (newTasks["next"] or "")]
                            if changedRows or goneTasks or oldTasks["lines"] != newTasks["lines"]:
                                apiPeer.sendFrame("notify-tasks", {"lines": newTasks["lines"], "tasks": changedRows, "gone": goneTasks})
                except Exception as loopError:
                    sys.stderr.write("rig portal: a round of tasks failed: %r\n" % loopError)
            for followedOutput, followPeers in outputPeers.items():
                try:
                    try:
                        pieceData = runProgram([self.toolProgram, "task-output"], {"person": {}, "role": "", "arguments": {"task": followedOutput[0], "position": followedOutput[1]}}, PART_SECONDS)["arguments"]
                    except ApiFault:
                        raise
                    except ApiRefusal:
                        ## the task was removed, so nothing more comes
                        pieceData = {"task": followedOutput[0], "position": followedOutput[1], "text": "", "next": followedOutput[1], "isMore": False}
                    if not pieceData["text"] and pieceData["isMore"]:
                        continue
                    for apiPeer in followPeers:
                        with apiPeer.peerLock:
                            ## unless it asked for another meanwhile
                            if apiPeer.followedOutput == followedOutput:
                                apiPeer.followedOutput = (followedOutput[0], pieceData["next"]) if pieceData["isMore"] else None
                                apiPeer.sendFrame("notify-task-text", pieceData)
                    ## a long output goes on at once
                    self.followEvent.set()
                except Exception as loopError:
                    sys.stderr.write("rig portal: a round of output failed: %r\n" % loopError)

    ## the commands

    def handleText(self, apiPeer, frameText):
        sequenceNumber, commandName = 0, ""
        try:
            try:
                frameData = json.loads(frameText)
            except ValueError:
                raise ApiRefusal("the frame is no JSON")
            if not isinstance(frameData, dict) or type(frameData.get("sequence")) is not int or not isinstance(frameData.get("command"), str) or not isinstance(frameData.get("arguments", {}), dict):
                raise ApiRefusal("a frame is an object with a whole number `sequence`, a text `command` and an object `arguments`")
            sequenceNumber, commandName, argumentData = frameData["sequence"], frameData["command"], frameData.get("arguments", {})
            ## the row of the action or the tier it names comes before the one of the command
            commandWord = next((narrowWord for narrowWord in ("%s:%s" % (commandName, argumentData.get(fieldName)) for fieldName in ("action", "tier")) if narrowWord in self.commandRows), commandName)
            commandRow = self.commandRows.get(commandWord)
            if commandRow is None:
                raise ApiRefusal("the command is not served")
            commandKind, minimumTier, concernWord, windowWord, featureWord = commandRow
            with apiPeer.peerLock:
                sessionHash, personData = apiPeer.sessionHash, apiPeer.personData
            if minimumTier != "-" and personData is not None:
                with self.apiLock:
                    personStamp = self.sessionMap.get(sessionHash, {}).get("stamp")
                if personStamp != self.contactStamp():
                    self.renewPerson(sessionHash)
            with apiPeer.peerLock:
                personData, shownUser, sentModel = apiPeer.personData, apiPeer.sentUser, apiPeer.sentModel
            if windowWord == "own" and personData is not None and "looker" in personData:
                raise ApiRefusal("you only look here")
            if minimumTier != "-":
                ## signed out meanwhile, it has no model
                if personData is None or sentModel is None:
                    self.expectAccount(apiPeer, "sign in", sequenceNumber)
                    return
                actingRole = next(roleData for roleData in shownUser["roles"] if roleData["id"] == shownUser["role"])
                isKeyword = actingRole["keyword"].startswith("role:")
                countedTier = personData["tier"] if concernWord == "rig" and not isKeyword else shownUser["type"]
                ## the tier held for a product can only lower what is done to what is of that product
                groupIds = ({str(argumentData.get("group"))} if concernWord == "group" else {linkData["group"] for linkData in self.modelData["links"] if linkData.get("device") == argumentData.get("device")} & self.shownGroups(personData, shownUser)
                            if concernWord == "device" else ())
                heldRanks = [TIER_RANKS.get(personData.get("tiers", {}).get(groupId.partition(":")[2], countedTier), -1) for groupId in groupIds if groupId.startswith("product:")]
                if heldRanks and max(heldRanks) < TIER_RANKS.get(countedTier, -1):
                    countedTier = next(tierName for tierName, tierNumber in TIER_RANKS.items() if tierNumber == max(heldRanks))
                if TIER_RANKS.get(countedTier, -1) < TIER_RANKS[minimumTier]:
                    raise ApiRefusal("this needs %s" % minimumTier)
                if commandWord not in shownUser["offers"]:
                    raise ApiRefusal("the command is not served")
            if commandKind == "tool":
                ## a group, a device, a question or a person to pass it to that the role does not show is answered as one that does not exist
                for argumentName, listName, keyName in (("group", "groups", "id"), ("device", "links", "device"), ("question", "inbox", "id")) + ((("person", "members", "account"),) if commandName == "question-pass" else ()):
                    argumentValue = argumentData.get(argumentName)
                    if argumentValue is not None and not any(rowData.get(keyName) == argumentValue for rowData in sentModel[listName]):
                        raise ApiRefusal("no such %s" % argumentName)
                argumentData.pop("session", None)
                if commandName == "task-output":
                    with apiPeer.peerLock:
                        apiPeer.followedOutput, apiPeer.outputSequence = None, sequenceNumber
                threading.Thread(target=self.runTool, args=(apiPeer, sequenceNumber, commandName, {"person": dict(personData, tier=countedTier), "role": "" if isKeyword else " ".join(actingRole["groups"]) or "team", "keywordRole": actingRole["keyword"] if isKeyword else "", "arguments": argumentData},
                                                            None if windowWord == "own" else (shownUser["account"], shownUser["role"])), daemon=True).start()
            elif commandName == "setup-read":
                try:
                    fileStat = os.stat(self.setupFile)
                    setupAnswer = {"stamp": "%d-%d" % (fileStat.st_mtime_ns, fileStat.st_size)}
                except FileNotFoundError:
                    setupAnswer = {"stamp": "", "setup": {}}
                ## a logo and a font are heavy, and a guest may ask as often as it likes
                if setupAnswer["stamp"] in (argumentData.get("stamp"), apiPeer.setupStamp):
                    setupAnswer.pop("setup", None)
                elif setupAnswer["stamp"]:
                    try:
                        with open(self.setupFile, encoding="utf-8") as setupStream:
                            setupAnswer["setup"] = json.load(setupStream)
                        if not isinstance(setupAnswer["setup"], dict):
                            raise ValueError("it is no JSON object")
                    except (OSError, ValueError) as setupError:
                        sys.stderr.write("rig portal: %s: %s\n" % (self.setupFile, setupError))
                        raise ApiFault("the rig could not answer")
                apiPeer.setupStamp = setupAnswer["stamp"]
                apiPeer.sendFrame("setup-data", setupAnswer, sequenceNumber)
            elif commandName == "restore-session":
                sessionToken = argumentData.get("session") or apiPeer.keptToken
                if not isinstance(sessionToken, str) or not sessionToken:
                    self.expectAccount(apiPeer, "sign in", sequenceNumber)
                    return
                try:
                    personData = self.checkPerson(hashToken(sessionToken))
                except ApiFault:
                    raise
                except ApiRefusal as refusalError:
                    self.endSession(hashToken(sessionToken), str(refusalError))
                    self.expectAccount(apiPeer, str(refusalError), sequenceNumber)
                    return
                self.startSession(apiPeer, sessionToken, personData, argumentData.get("role"), sequenceNumber)
            elif commandName == "act-as":
                with apiPeer.peerLock:
                    ## unless it signed out meanwhile, and was told
                    if apiPeer.personData is not None:
                        self.openRole(apiPeer, argumentData.get("role"), sequenceNumber)
            elif commandName == "invalidate-session":
                with apiPeer.peerLock:
                    endedHash = apiPeer.sessionHash
                    apiPeer.sessionHash = apiPeer.sessionToken = apiPeer.personData = apiPeer.sentUser = apiPeer.sentModel = None
                self.dropPeer(apiPeer)
                self.expectAccount(apiPeer, "signed out", sequenceNumber)
                self.endSession(endedHash, "signed out")
            elif commandName == "look-end":
                with apiPeer.peerLock:
                    with self.apiLock:
                        sessionData = self.sessionMap.get(apiPeer.sessionHash)
                    if sessionData is not None:
                        self.showPerson(apiPeer, sessionData["person"])
                apiPeer.sendFrame("command-done", {"command": commandName}, sequenceNumber)
            elif commandName == "access-request":
                if apiPeer.refusedAddress is None:
                    raise ApiRefusal("no address is proved on this connection")
                noteText = argumentData.get("note", "")
                if not isinstance(noteText, str) or len(noteText) > MAX_ACCESS_NOTE:
                    raise ApiRefusal("a note is a text of at most %d characters" % MAX_ACCESS_NOTE)
                requestAddress, providerName = apiPeer.refusedAddress
                with self.apiLock:
                    ## a dismissed one is kept for a while, so the same address does not come back at once
                    self.accessMap = {otherAddress: requestData for otherAddress, requestData in self.accessMap.items() if requestData.get("dropped", time.time()) > time.time() - ACCESS_DROPPED_SECONDS}
                    if requestAddress not in self.accessMap:
                        if sum("dropped" not in requestData for requestData in self.accessMap.values()) >= MAX_ACCESS_REQUESTS:
                            raise ApiRefusal("the rig takes no more requests now")
                        self.accessMap[requestAddress] = {"provider": providerName, "note": noteText.strip(), "since": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
                        self.writeState(self.accessFile, self.accessMap)
                        self.wakeEvent.set()
                apiPeer.sendFrame("command-done", {"command": commandName}, sequenceNumber)
            else:
                self.signIn(apiPeer, commandName, argumentData, sequenceNumber)
        except ApiRefusal as refusalError:
            apiPeer.sendFrame("notify-error", {"message": commandName, "detail": str(refusalError)}, sequenceNumber)

    def handleConsole(self, apiPeer, frameText):
        ## one frame, with one reply. The peer is in no list of open ones, so it gets no notification
        try:
            frameData = json.loads(frameText)
            accountName, commandName, sequenceNumber = frameData["account"], frameData["command"], frameData["sequence"]
            roleName = frameData["arguments"]["role"] if commandName == "role-read" else ""
            lookedName = frameData["arguments"]["person"] if commandName == "look-read" else ""
        except (ValueError, KeyError, TypeError):
            apiPeer.sendFrame("notify-error", {"message": "", "detail": "a frame of a console names its account and a command"})
            return
        try:
            if commandName not in ("requests-read", "requests-own", "role-read", "look-read") and commandName not in CONSOLE_COMMANDS:
                raise ApiRefusal("the command is not served")
            personData = runProgram([self.consoleProgram, "check", "-", "console"], {"account": accountName}, 20)
            ## with no window open nobody reads the model, and it is what drops the address that a contact holds by now. A look shows what a window opened now would
            if time.time() - self.modelMoment > (2 * READ_SECONDS if lookedName else CHECK_SECONDS):
                self.readModel()
            with apiPeer.peerLock:
                apiPeer.personData, apiPeer.sentUser = personData, self.userData(personData, roleName)
                apiPeer.sentModel = self.visibleModel(personData, apiPeer.sentUser)
            if roleName and apiPeer.sentUser["role"] != roleName:
                raise ApiRefusal("the role is not held now")
            if commandName not in ("role-read", "requests-own") and "person-request-answer" not in apiPeer.sentUser["offers"]:
                raise ApiRefusal("this needs tier-admin")
            if lookedName:
                ## without the looker, so the commands are those of the person and not of one who only looks
                lookedData = dict(self.lookedPerson("look-at", {"person": personData, "role": "team", "keywordRole": "", "arguments": {"person": lookedName}}))
                del lookedData["looker"]
                lookedUser = self.userData(lookedData, lookedName.replace(":", "-", 1) + ":*")
        except ApiRefusal as refusalError:
            apiPeer.sendFrame("notify-error", {"message": commandName, "detail": str(refusalError)}, sequenceNumber)
            return
        if commandName == "look-read":
            lookedModel = self.visibleModel(lookedData, lookedUser)
            apiPeer.sendFrame("look-shown", dict({listName: lookedModel[listName] for listName in ("groups", "members", "links")}, user=lookedUser), sequenceNumber)
        elif commandName == "role-read":
            apiPeer.sendFrame("role-shown", {"user": apiPeer.sentUser, "shown": {shownKind: [rowData[fieldName] for rowData in apiPeer.sentModel[listName]] for shownKind, listName, fieldName in (("group", "groups", "id"), ("person", "members", "account"), ("session", "links", "device"), ("ask", "inbox", "id"))}}, sequenceNumber)
        elif commandName == "requests-own":
            apiPeer.sendFrame("requests-found", {"requests": self.ownRequests(apiPeer.sentUser)}, sequenceNumber)
        elif commandName == "requests-read":
            apiPeer.sendFrame("requests-found", {"requests": [rowData for rowData in apiPeer.sentModel["inbox"] if rowData.get("kind") in REQUEST_KINDS]}, sequenceNumber)
        else:
            self.handleText(apiPeer, frameText)

    def signIn(self, apiPeer, commandName, argumentData, sequenceNumber):
        providerName = argumentData.get("provider")
        if not isinstance(providerName, str) or providerName not in self.signInPrograms:
            raise ApiRefusal("no such way to sign in")
        apiPeer.signInCount += 1
        if apiPeer.signInCount > SIGN_IN_TRIES:
            raise ApiRefusal("too many tries on this connection")
        checkStamp, roleName = self.contactStamp(), argumentData.pop("role", None)
        try:
            answerData = runProgram([self.signInPrograms[providerName], commandName.rpartition("-")[2], apiPeer.peerId, providerName], argumentData, 20)
        except ApiFault:
            raise
        except ApiRefusal as refusalError:
            ## a stranger learns no reason; the log of the rig has it
            sys.stderr.write("rig portal: %s by %s refused: %s\n" % (commandName, providerName, refusalError))
            if not refusalError.answerText:
                raise ApiRefusal("refused")
            if re.fullmatch(r"[^\s@]{1,64}@[^\s@]{1,190}", refusalError.answerText):
                apiPeer.refusedAddress = (refusalError.answerText.lower(), providerName)
            apiPeer.sendFrame("notify-error", {"message": commandName, "detail": "refused", "who": refusalError.answerText}, sequenceNumber)
            return
        if commandName == "sign-in-challenge":
            apiPeer.sendFrame("sign-in-challenge", dict(answerData, provider=providerName), sequenceNumber)
            return
        if not answerData.get("account") or TIER_RANKS.get(answerData.get("tier"), -1) < 0:
            raise ApiRefusal("refused")
        sessionToken = secrets.token_urlsafe(32)
        with self.apiLock:
            self.sessionMap[hashToken(sessionToken)] = {"provider": providerName, "person": answerData, "stamp": checkStamp, "expires": time.time() + SESSION_SECONDS}
        self.startSession(apiPeer, sessionToken, answerData, roleName, sequenceNumber)

    def writeRequest(self, requestId, requestData):
        ## None drops it
        with self.apiLock:
            self.requestMap = {otherId: otherData for otherId, otherData in self.requestMap.items() if otherId != requestId}
            if requestData is not None:
                self.requestMap[requestId] = requestData
            self.writeState(self.requestFile, self.requestMap)

    def runDismissal(self, commandName, inputData):
        ## a dismissed one is kept for a while, so it does not come back at once
        isAccess = commandName == "access-request-drop"
        requestId = str(inputData["arguments"].get("address" if isAccess else "request"))
        with self.apiLock:
            requestMap = self.accessMap if isAccess else self.featureMap
            if "dropped" in requestMap.get(requestId, {"dropped": 0}):
                raise ApiRefusal("no such request")
            requestMap[requestId] = dict(requestMap[requestId], dropped=int(time.time()), by=inputData["person"]["account"])
            self.writeState(self.accessFile if isAccess else self.featureFile, requestMap)
        runProgram([self.toolProgram, commandName], dict(inputData, arguments={"address": requestId} if isAccess else {"id": requestMap[requestId]["person"], "keyword": requestMap[requestId]["keyword"]}), TOOL_SECONDS)
        return {}

    def runRequest(self, commandName, inputData):
        ## one at a time, so an act is done once
        accountName, argumentData = inputData["person"]["account"], inputData["arguments"]
        answerWord = argumentData.get("answer")
        with self.requestLock:
            if commandName in ("person-save", "person-drop", "person-suspend", "person-keyword"):
                ## who asks for the same as another agrees with it
                requestId, answerWord = "person-request:" + hashToken(json.dumps([commandName, argumentData], sort_keys=True))[:16], "yes"
                newRequest = {"command": commandName, "arguments": argumentData, "by": accountName, "since": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "state": "open", "stamp": "", "answers": {}}
            else:
                requestId, newRequest = str(argumentData.get("request")), None
            requestData = self.requestMap.get(requestId)
            if commandName == "person-request-drop":
                if requestData is None or requestData["by"] != accountName:
                    raise ApiRefusal("no such request")
                self.writeRequest(requestId, None)
                if requestData["state"] in ("open", "stuck"):
                    runProgram([self.toolProgram, commandName], dict(inputData, arguments=requestData["arguments"]), TOOL_SECONDS)
                return {}
            isKept = requestData is not None and requestData["state"] in ("open", "stuck")
            if not isKept:
                requestData = newRequest
            if requestData is None:
                raise ApiRefusal("no such request")
            if answerWord not in ("yes", "no"):
                raise ApiRefusal("the answer is yes or no")
            answerMap = {otherName: otherWord for otherName, otherWord in requestData["answers"].items() if otherName != accountName}
            answerMap[accountName] = answerWord
            try:
                answerData = runProgram([self.toolProgram, requestData["command"]], {"person": {"account": requestData["by"]}, "actor": {"account": accountName, "role": inputData["keywordRole"] or inputData["role"]}, "role": "", "arguments": requestData["arguments"],
                                        "answers": " ".join("%s=%s" % answerPair for answerPair in answerMap.items()), "stamp": requestData["stamp"]}, TOOL_SECONDS)
            except ApiFault:
                raise
            except ApiRefusal as refusalError:
                if isKept:
                    self.writeRequest(requestId, dict(requestData, answers=answerMap, state="failed", detail=str(refusalError)))
                raise
            if answerData:
                self.writeRequest(requestId, dict(requestData, answers=answerMap, **answerData["arguments"]))
                return {"command": "person-request", "arguments": {"state": answerData["arguments"]["state"]}}
            if isKept:
                self.writeRequest(requestId, dict(requestData, answers=answerMap, state="agreed"))
            personId = requestData["arguments"].get("id")
            givenRequest = featureRequestId(personId, requestData["arguments"].get("keyword"))
            with self.apiLock:
                ## what was given is told to its asker, and a person who is gone asks for nothing
                featureMap = {otherId: featureData for otherId, featureData in self.featureMap.items() if requestData["command"] != "person-drop" or featureData["person"] != personId}
                if givenRequest in featureMap and requestData["arguments"].get("act") == "give":
                    featureMap[givenRequest] = dict(featureMap[givenRequest], dropped=int(time.time()), given=True)
                if featureMap != self.featureMap:
                    self.featureMap = featureMap
                    self.writeState(self.featureFile, featureMap)
                openSessions = {apiPeer.sessionHash for apiPeer in self.peerSet} & {sessionHash for sessionHash, sessionData in self.sessionMap.items() if personId in (sessionData["person"]["account"], *sessionData["person"].get("roles", ()))}
            ## the windows of the person, or of who has the role, follow at once, and not at the next check
            for sessionHash in openSessions:
                try:
                    self.renewPerson(sessionHash)
                except ApiFault:
                    continue
            return {}

    def runParts(self, commandName, inputData):
        ## `parts-read` says of each feature that is shown whether the person asked for it, and `feature-request` takes no other one
        personData, noteText, isAsked, isNew = inputData["person"], inputData["arguments"].get("note", ""), False, False
        if not isinstance(noteText, str) or len(noteText) > MAX_ACCESS_NOTE:
            raise ApiRefusal("a note is a text of at most %d characters" % MAX_ACCESS_NOTE)
        partsFrame = runProgram([self.toolProgram, "parts-read"], inputData, TOOL_SECONDS)
        with self.apiLock:
            featureMap = {requestId: requestData for requestId, requestData in self.featureMap.items() if requestData.get("dropped", time.time()) > time.time() - ACCESS_DROPPED_SECONDS}
            for featureData in [featureData for partData in partsFrame.get("arguments", {}).get("parts", []) for featureData in partData.get("features", [])]:
                requestId = featureRequestId(personData["account"], "feature:" + featureData["id"])
                if featureData["state"] != "shown":
                    ## it was given, by whatever way
                    if "given" not in featureMap.get(requestId, {"given": True}):
                        featureMap[requestId] = dict(featureMap[requestId], dropped=int(time.time()), given=True)
                    continue
                if "given" in featureMap.get(requestId, {}):
                    ## it was taken away again
                    del featureMap[requestId]
                if commandName == "feature-request" and featureData["id"] == inputData["arguments"].get("feature"):
                    if "dropped" in featureMap.get(requestId, {}):
                        raise ApiRefusal("your request for it was dismissed")
                    isAsked, isNew = True, requestId not in featureMap
                    featureMap.setdefault(requestId, {"person": personData["account"], "name": personData.get("name") or personData["account"], "keyword": "feature:" + featureData["id"], "title": featureData["title"], "note": noteText.strip(), "since": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
                if requestId in featureMap:
                    featureData["asked"] = "dismissed" if "dropped" in featureMap[requestId] else "waiting"
            if commandName == "feature-request" and not isAsked:
                raise ApiRefusal("no such feature to ask for")
            if featureMap != self.featureMap:
                self.featureMap = featureMap
                self.writeState(self.featureFile, featureMap)
        if isNew:
            runProgram([self.toolProgram, commandName], inputData, TOOL_SECONDS)
        return {} if commandName == "feature-request" else partsFrame

    def runTool(self, apiPeer, sequenceNumber, commandName, inputData, askedAs):
        ## `askedAs` is the account and the role of a read. Its answer is for them alone
        try:
            if commandName in ("person-save", "person-drop", "person-suspend", "person-keyword", "person-request-answer", "person-request-drop"):
                answerData = self.runRequest(commandName, inputData)
            elif commandName in ("access-request-drop", "feature-request-drop"):
                answerData = self.runDismissal(commandName, inputData)
            elif commandName in ("parts-read", "feature-request"):
                answerData = self.runParts(commandName, inputData)
            elif commandName == "look-at":
                lookedData, answerData = self.lookedPerson(commandName, inputData), {}
                with apiPeer.peerLock:
                    ## unless it signed out, or looks at someone already
                    if apiPeer.personData is not None and apiPeer.personData["account"] == inputData["person"]["account"]:
                        self.showPerson(apiPeer, lookedData)
            elif commandName == "part-call":
                if not PART_PLACES.acquire(timeout=PART_SECONDS):
                    raise ApiFault("the parts are busy")
                try:
                    answerData = runProgram([self.toolProgram, commandName], inputData, PART_SECONDS)
                finally:
                    PART_PLACES.release()
            else:
                answerData = runProgram([self.toolProgram, commandName], inputData, TOOL_SECONDS)
            answerData = answerData or {"command": "command-done", "arguments": {"command": commandName}}
            if not isinstance(answerData.get("command"), str) or not isinstance(answerData.get("arguments"), dict):
                raise ApiFault("the answer of the rig is no frame")
            with apiPeer.peerLock:
                if askedAs is not None and (apiPeer.sentUser is None or askedAs != (apiPeer.sentUser["account"], apiPeer.sentUser["role"])):
                    raise ApiRefusal("the role was changed")
                if commandName == "product-read":
                    ## the tool does not know the lists of the role, so what any other holds goes here
                    answerData["arguments"]["counts"] = {listName: countData for listName, countData in answerData["arguments"]["counts"].items() if listName in apiPeer.sentUser["lists"]}
                    if "people" not in apiPeer.sentUser["lists"]:
                        answerData["arguments"]["people"] = []
                if commandName == "asks-read" and not inputData["arguments"].get("after"):
                    answerData["arguments"]["requests"] = self.ownRequests(apiPeer.sentUser)
                if commandName == "schedule-read" and "schedule-flag" not in apiPeer.sentUser["offers"]:
                    ## the tool does not know whom the role shows, and who set a flag is for those who may set one
                    shownAccounts = {memberData.get("account") for memberData in apiPeer.sentModel["members"]}
                    answerData["arguments"]["away"] = [dict(awayData, by="") for awayData in answerData["arguments"]["away"] if awayData["member"] in shownAccounts]
                    answerData["arguments"]["flags"] = [dict(flagData, by="") for flagData in answerData["arguments"]["flags"]]
                if commandName == "part-call":
                    ## these are for the log of the rig alone
                    for logKey in ("log", "subject"):
                        answerData["arguments"].pop(logKey, None)
                if commandName == "part-call" and isinstance(answerData["arguments"].get("nodes"), list):
                    ## a part does not know what the role shows, so an edge that leads to anything else goes here
                    shownEnds = {endKind: {rowData.get(keyName) for rowData in apiPeer.sentModel[listName]} for endKind, listName, keyName in (("person", "members", "account"), ("group", "groups", "id"), ("session", "links", "device"))}
                    for nodeData in answerData["arguments"]["nodes"]:
                        if isinstance(nodeData, dict) and isinstance(nodeData.get("edges"), list):
                            nodeData["edges"] = [edgeData for edgeData in nodeData["edges"] if isinstance(edgeData, dict) and all(endKind not in edgeData or str(edgeData[endKind]) in shownIds for endKind, shownIds in shownEnds.items())]
                apiPeer.sendFrame(answerData["command"], answerData["arguments"], sequenceNumber)
                if commandName == "tasks-read" and not inputData["arguments"].get("before"):
                    apiPeer.sentTasks = answerData["arguments"]
                elif commandName == "task-output" and answerData["arguments"]["isMore"] and apiPeer.outputSequence == sequenceNumber:
                    apiPeer.followedOutput = (answerData["arguments"]["task"], answerData["arguments"]["next"])
            if commandName == "ask-seen":
                with self.apiLock:
                    otherPeers = [otherPeer for otherPeer in self.peerSet if otherPeer is not apiPeer and (otherPeer.personData or {}).get("account") == inputData["person"]["account"]]
                for otherPeer in otherPeers:
                    otherPeer.sendFrame("notify-ask-seen", {"ask": inputData["arguments"]["ask"]})
        except ApiRefusal as refusalError:
            errorData = {"message": commandName, "detail": str(refusalError)}
            ## a part that refuses may say why for each field: AgentsRigPortalPartRefusal.py wrote that object, its reason apart from them
            try:
                refusalData = json.loads(refusalError.answerText) if commandName == "part-call" else None
            except ValueError:
                refusalData = None
            if isinstance(refusalData, dict) and isinstance(refusalData.get("refusal"), str) and isinstance(refusalData.get("fields"), dict):
                errorData["detail"] = refusalData["refusal"]
                if refusalData["fields"]:
                    errorData["fields"] = refusalData["fields"]
            apiPeer.sendFrame("notify-error", errorData, sequenceNumber)
        self.wakeEvent.set()
        self.followEvent.set()

    def dropPeer(self, apiPeer):
        with self.apiLock:
            self.peerSet.discard(apiPeer)
