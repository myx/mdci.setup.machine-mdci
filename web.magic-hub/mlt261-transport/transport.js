// One socket to a service, and nothing of screens or of what the service does. See README.

const RECONNECT_FIRST = 1000;
const RECONNECT_LAST = 30000;
/** The requests that `account-expected` answers; any other one was refused by it. */
const SESSION_COMMANDS = new Set(["restore-session", "invalidate-session"]);

/** Why a request has no answer. `isUnsent` is true only where the service surely never saw it. `fields` is a text by field name, or null. */
export class FrameError extends Error {
	constructor(commandName, detailText, isUnsent = false, fieldTexts = null) {
		super(`${commandName}: ${detailText}`);
		this.name = "FrameError";
		this.command = commandName;
		this.detail = detailText;
		this.isUnsent = isUnsent;
		this.fields = fieldTexts;
	}
}

/** How a service writes its messages. It translates and decides nothing. An application names only what its service does otherwise. */
export const FRAME_DIALECT = {
	/** `session` is the token, or null, for a service that wants it in every request. */
	writeRequest: ({ sequence: sequenceNumber, command: commandName, arguments: argumentData }) => JSON.stringify({ sequence: sequenceNumber, command: commandName, arguments: argumentData }),
	/** The frames of one message. `waitingSequences` are those of the requests with no answer yet, the oldest first. */
	readFrames: (messageText, waitingSequences) => [JSON.parse(messageText)]
};

/**
 * Requests, notifications and the session, over one WebSocket that is opened again when it breaks.
 *
 * Events, each a CustomEvent:
 *  - `state`: `detail` is one of `offline`, `connecting`, `guest`, `member`.
 *  - `session`: a session began or was restored; `detail` is the whole `session-data`. The model is replaced by it.
 *  - `account`: a sign-in is needed; `detail` is the `account-expected` arguments.
 *  - `notice`: `detail` is `{ command, arguments }` of a frame that answers no request.
 */
export class FrameTransport extends EventTarget {
	#serviceUrl;
	#createSocket;
	#frameDialect;
	#connectTime;
	#replyTime;
	#liveSocket = null;
	#currentState = "offline";
	#isWanted = false;
	#lastSequence = 0;
	#pendingRequests = new Map();
	#sessionToken = null;
	#failureCount = 0;
	#retryTimer = 0;
	#onOnline = () => this.#openSocket();
	#onOffline = () => this.#loseSocket("the network is gone");

	constructor({ url: serviceUrl, createSocket = (socketUrl) => new WebSocket(socketUrl), dialect: ownDialect = {}, connectTime = 10000, replyTime = 130000 }) {
		super();
		this.#serviceUrl = new URL(serviceUrl, location.href);
		this.#serviceUrl.protocol = this.#serviceUrl.protocol.replace("http", "ws");
		this.#createSocket = createSocket;
		this.#frameDialect = { ...FRAME_DIALECT, ...ownDialect };
		this.#connectTime = connectTime;
		this.#replyTime = replyTime;
	}

	get state() {
		return this.#currentState;
	}

	/** Connect now, the wait for a retry included. A listener given twice is added once. */
	open() {
		this.#isWanted = true;
		addEventListener("online", this.#onOnline);
		addEventListener("offline", this.#onOffline);
		this.#openSocket();
	}

	close() {
		this.#isWanted = false;
		removeEventListener("online", this.#onOnline);
		removeEventListener("offline", this.#onOffline);
		this.#loseSocket("closed");
	}

	/**
	 * Send a request; resolves to the `{ command, arguments }` that answers it.
	 * It is sent now or not at all: a late action is worse than a refused one.
	 */
	ask(commandName, argumentData = {}) {
		if (this.#currentState !== "guest" && this.#currentState !== "member") {
			return Promise.reject(new FrameError(commandName, "offline", true));
		}
		return this.#sendRequest(commandName, argumentData);
	}

	/** Keep the session past a reload: "visit", "week", or "none" to forget it. The token goes where no script reads it. */
	async keepSession(keepTime) {
		const keepUrl = new URL(this.#serviceUrl);
		keepUrl.protocol = keepUrl.protocol.replace("ws", "http");
		const keepAnswer = await fetch(keepUrl, {
			method: "POST",
			headers: { "X-Portal-Keep": keepTime },
			body: keepTime === "none" ? "" : this.#sessionToken
		});
		if (!keepAnswer.ok) {
			throw new FrameError("keep-session", `status ${keepAnswer.status}`);
		}
	}

	#setState(stateName) {
		if (this.#currentState !== stateName) {
			this.#currentState = stateName;
			this.#tellEvent("state", stateName);
		}
	}

	#tellEvent(eventName, eventDetail) {
		this.dispatchEvent(new CustomEvent(eventName, { detail: eventDetail }));
	}

	#openSocket() {
		if (this.#liveSocket) {
			return;
		}
		clearTimeout(this.#retryTimer);
		this.#setState("connecting");
		const newSocket = this.#createSocket(this.#serviceUrl.href);
		this.#liveSocket = newSocket;
		const connectTimer = setTimeout(() => this.#liveSocket === newSocket && this.#loseSocket("no connection"), this.#connectTime);
		newSocket.onopen = () => {
			clearTimeout(connectTimer);
			// A failed restore says nothing about the session, so the token stays and the connection is tried again.
			this.#sendRequest("restore-session", { session: this.#sessionToken }).catch((restoreError) => {
				if (this.#liveSocket === newSocket && this.#currentState === "connecting") {
					this.#loseSocket(restoreError.detail);
				}
			});
		};
		newSocket.onmessage = (messageEvent) => this.#frameDialect.readFrames(messageEvent.data, [...this.#pendingRequests.keys()]).forEach((readFrame) => this.#receiveFrame(readFrame));
		newSocket.onclose = () => {
			clearTimeout(connectTimer);
			if (this.#liveSocket === newSocket) {
				this.#loseSocket("the connection was lost");
			}
		};
	}

	#loseSocket(reasonText) {
		const lostSocket = this.#liveSocket;
		this.#liveSocket = null;
		if (lostSocket) {
			lostSocket.onopen = lostSocket.onmessage = lostSocket.onclose = null;
			lostSocket.close();
		}
		clearTimeout(this.#retryTimer);
		const pendingEntries = [...this.#pendingRequests.values()];
		this.#pendingRequests.clear();
		this.#setState("offline");
		for (const pendingEntry of pendingEntries) {
			clearTimeout(pendingEntry.replyTimer);
			pendingEntry.rejectAnswer(new FrameError(pendingEntry.commandName, reasonText));
		}
		if (this.#isWanted) {
			// Spread over half the wait, so the clients of a restarted service do not all return at once.
			const waitTime = Math.min(RECONNECT_LAST, RECONNECT_FIRST * 2 ** this.#failureCount);
			this.#failureCount += 1;
			this.#retryTimer = setTimeout(() => this.#openSocket(), waitTime * (0.5 + Math.random() / 2));
		}
	}

	#sendRequest(commandName, argumentData) {
		this.#lastSequence += 1;
		const sequenceNumber = this.#lastSequence;
		return new Promise((resolveAnswer, rejectAnswer) => {
			const replyTimer = setTimeout(() => this.#loseSocket("no answer"), this.#replyTime);
			this.#pendingRequests.set(sequenceNumber, { commandName, resolveAnswer, rejectAnswer, replyTimer });
			this.#liveSocket.send(this.#frameDialect.writeRequest({ sequence: sequenceNumber, command: commandName, arguments: argumentData, session: this.#sessionToken }));
		});
	}

	#receiveFrame({ sequence: sequenceNumber, command: commandName, arguments: argumentData }) {
		const pendingEntry = this.#pendingRequests.get(sequenceNumber);
		if (!pendingEntry && sequenceNumber !== 0) {
			return;
		}
		this.#pendingRequests.delete(sequenceNumber);
		clearTimeout(pendingEntry?.replyTimer);
		if (commandName === "session-data") {
			this.#sessionToken = argumentData.session;
			this.#failureCount = 0;
			this.#setState("member");
			this.#tellEvent("session", argumentData);
		} else if (commandName === "account-expected") {
			this.#sessionToken = null;
			this.#failureCount = 0;
			this.#setState("guest");
			this.#tellEvent("account", argumentData);
		} else if (!pendingEntry) {
			this.#tellEvent("notice", { command: commandName, arguments: argumentData });
		}
		if (commandName === "notify-error") {
			pendingEntry?.rejectAnswer(new FrameError(pendingEntry.commandName, argumentData.detail, false, argumentData.fields));
		} else if (commandName === "account-expected" && !SESSION_COMMANDS.has(pendingEntry?.commandName)) {
			pendingEntry?.rejectAnswer(new FrameError(pendingEntry.commandName, argumentData.message, true));
		} else {
			pendingEntry?.resolveAnswer({ command: commandName, arguments: argumentData });
		}
	}
}
