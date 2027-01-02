// What most applications need besides their interface: the connection, the keys of a person and the model. One file, with no import and no element of a page. See the pages in docs/.

// The connection: one socket to a service, and nothing of what the service does.

const RECONNECT_FIRST = 1000;
const RECONNECT_LAST = 30000;
/** The requests that `account-expected` answers; any other one was refused by it. */
const SESSION_COMMANDS = new Set(["restore-session", "invalidate-session"]);
/** Requests that start a session, so the role it is to have goes with them. */
const START_COMMANDS = new Set(["restore-session", "sign-in-verify"]);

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
 *  - `kept`: the service took what `keepSession` asked; `detail` is its word.
 */
export class FrameTransport extends EventTarget {
	#serviceUrl;
	#createSocket;
	#frameDialect;
	#connectTime;
	#replyTime;
	#readRole;
	#liveSocket = null;
	#currentState = "offline";
	#isWanted = false;
	#lastSequence = 0;
	#pendingRequests = new Map();
	#sessionToken = null;
	#failureCount = 0;
	#retryTimer = 0;
	#firstStep = () => null;
	#onOnline = () => this.#openSocket();
	#onOffline = () => this.#loseSocket("the network is gone");

	constructor({ url: serviceUrl, createSocket = (socketUrl) => new WebSocket(socketUrl), dialect: ownDialect = {}, connectTime = 10000, replyTime = 130000, readRole = null, session: startToken = null }) {
		super();
		this.#serviceUrl = new URL(serviceUrl, location.href);
		this.#serviceUrl.protocol = this.#serviceUrl.protocol.replace("http", "ws");
		this.#createSocket = createSocket;
		this.#frameDialect = { ...FRAME_DIALECT, ...ownDialect };
		this.#connectTime = connectTime;
		this.#replyTime = replyTime;
		this.#readRole = readRole;
		this.#sessionToken = startToken;
	}

	get state() {
		return this.#currentState;
	}

	/** `firstStep()` is asked at each connection, before the session is restored. It gives a promise to wait for, or null. Where that one fails, nobody is restored and the connection is tried again. */
	startWith(firstStep) {
		this.#firstStep = firstStep;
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
		this.#tellEvent("kept", keepTime);
	}

	/** Leave the session with no word to the service, for a sign-out that cannot reach it. An answer on its way is dropped with the connection, and the next one starts signed out. */
	forgetSession() {
		this.#sessionToken = null;
		this.#loseSocket("signed out");
		this.#tellEvent("account", { message: "signed out", providers: [] });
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
		// A failed restore says nothing about the session, so the token stays and the connection is tried again.
		const onFailure = (startError) => {
			if (this.#liveSocket === newSocket && this.#currentState === "connecting") {
				this.#loseSocket(startError.detail ?? startError.message);
			}
		};
		const restoreSession = () => {
			clearTimeout(connectTimer);
			if (this.#liveSocket === newSocket) {
				this.#sendRequest("restore-session", { session: this.#sessionToken }).catch(onFailure);
			}
		};
		newSocket.onopen = () => {
			const waitedStep = this.#firstStep();
			waitedStep ? waitedStep.then(restoreSession, onFailure) : restoreSession();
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
		this.#setState(this.#isWanted ? "offline" : "closed");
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
			this.#liveSocket.send(this.#frameDialect.writeRequest({ sequence: sequenceNumber, command: commandName, arguments: this.#readRole && START_COMMANDS.has(commandName) ? { ...argumentData, role: this.#readRole() } : argumentData, session: this.#sessionToken }));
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

// What the kinds of key share: the OpenSSH forms of a public key and of a signature (PROTOCOL.sshsig), the store in the browser, and the sign-in.

const PROOF_NAMESPACE = "rig-client-auth";
const textEncoder = new TextEncoder();

/** SSH wire form: each part is a text or bytes, with its length before it, or a number, which goes as 32 bits alone. */
export function packParts(...partList) {
	const packedBytes = [];
	for (const partValue of partList) {
		const partBytes = typeof partValue === "string" ? textEncoder.encode(partValue) : partValue;
		const lengthValue = typeof partValue === "number" ? partValue : partBytes.length;
		packedBytes.push(lengthValue >>> 24, (lengthValue >>> 16) & 255, (lengthValue >>> 8) & 255, lengthValue & 255);
		if (typeof partValue !== "number") {
			packedBytes.push(...partBytes);
		}
	}
	return Uint8Array.from(packedBytes);
}

function toBase64(byteArray) {
	return btoa(String.fromCharCode(...byteArray));
}

/** One request on the store of keys, in a transaction of its own. */
async function useStore(storeName, accessMode, makeRequest) {
	const openRequest = indexedDB.open(storeName, 1);
	openRequest.onupgradeneeded = () => openRequest.result.createObjectStore("keys");
	const keyDatabase = await new Promise((resolveOpen, rejectOpen) => {
		openRequest.onsuccess = () => resolveOpen(openRequest.result);
		openRequest.onerror = () => rejectOpen(openRequest.error);
	});
	try {
		return await new Promise((resolveStore, rejectStore) => {
			const storeTransaction = keyDatabase.transaction("keys", accessMode);
			const storeRequest = makeRequest(storeTransaction.objectStore("keys"));
			storeTransaction.oncomplete = () => resolveStore(storeRequest.result);
			storeTransaction.onabort = () => rejectStore(storeTransaction.error);
		});
	} finally {
		keyDatabase.close();
	}
}

/** A key that can sign in. A kind of key gives its type, its public blob, and `signBytes`, which answers the SSH signature of some bytes. */
export class SshKey {
	#keyType;
	#publicBlob;

	constructor(keyType, publicBlob) {
		this.#keyType = keyType;
		this.#publicBlob = publicBlob;
	}

	/** The line the owner of the service registers. */
	get publicLine() {
		return `${this.#keyType} ${toBase64(this.#publicBlob)}`;
	}

	async fingerprint() {
		const digestBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", this.#publicBlob));
		return `SHA256:${toBase64(digestBytes).replace(/=+$/, "")}`;
	}

	/** The SSHSIG block of a text, as base64 on one line. `ssh-keygen -Y verify` checks it. */
	async sign(namespaceName, messageText) {
		const messageDigest = new Uint8Array(await crypto.subtle.digest("SHA-512", textEncoder.encode(messageText)));
		const signedParts = [namespaceName, "", "sha512"];
		const magicBytes = textEncoder.encode("SSHSIG");
		const keySignature = await this.signBytes(Uint8Array.of(...magicBytes, ...packParts(...signedParts, messageDigest)));
		return toBase64(Uint8Array.of(...magicBytes, ...packParts(1, this.#publicBlob, ...signedParts, keySignature)));
	}
}

/**
 * Sign in with a key of either kind: the challenge of the service, then the proof.
 * The text that is signed is built here from its known fields, so a service cannot have any other text signed.
 */
export async function signInWithKey(frameTransport, sshKey, providerName = "key") {
	const { arguments: challengeData } = await frameTransport.ask("sign-in-challenge", { provider: providerName });
	const keyFingerprint = await sshKey.fingerprint();
	const proofFields = [challengeData.session, challengeData.nonce, keyFingerprint, challengeData.rig];
	if (!proofFields.every((fieldText) => /^[A-Za-z0-9.:_/+=-]+$/.test(fieldText))) {
		throw new TypeError("mlt: the challenge has a wrong field");
	}
	const proofSignature = await sshKey.sign(PROOF_NAMESPACE, `rig-client-auth 1\n${proofFields.join("\n")}\n`);
	return frameTransport.ask("sign-in-verify", { provider: providerName, nonce: challengeData.nonce, fingerprint: keyFingerprint, signature: proofSignature });
}

// A key of this browser and this origin. Its private half cannot be exported, so a copy of the page's data signs nothing.

const BROWSER_KEY_TYPE = "ssh-ed25519";

export class BrowserKey extends SshKey {
	#privateKey;

	constructor(privateKey, publicBlob) {
		super(BROWSER_KEY_TYPE, publicBlob);
		this.#privateKey = privateKey;
	}

	/** The key of this browser, made at the first call. Throws where the browser has no Ed25519. */
	static async load(storeName = "mlt-browser-key") {
		let keyPair = await useStore(storeName, "readonly", (keyStore) => keyStore.get("own"));
		if (!keyPair) {
			const newPair = await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]);
			// Two windows may make one at the same time: the first one stored is the key of both.
			await useStore(storeName, "readwrite", (keyStore) => {
				const readRequest = keyStore.get("own");
				readRequest.onsuccess = () => readRequest.result || keyStore.put(newPair, "own");
				return readRequest;
			});
			keyPair = await useStore(storeName, "readonly", (keyStore) => keyStore.get("own"));
		}
		const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey));
		return new BrowserKey(keyPair.privateKey, packParts(BROWSER_KEY_TYPE, rawKey));
	}

	async signBytes(signedBytes) {
		return packParts(BROWSER_KEY_TYPE, new Uint8Array(await crypto.subtle.sign("Ed25519", this.#privateKey, signedBytes)));
	}
}

// A passkey, as the key type OpenSSH has for security keys. It signs the same proof as a browser's key, and `ssh-keygen -Y verify` checks it, the host it was made for included.

const PASSKEY_TYPE = "sk-ecdsa-sha2-nistp256@openssh.com";

export class Passkey extends SshKey {
	#credentialId;
	#credentialStore;

	constructor(keptData, credentialStore) {
		super(PASSKEY_TYPE, keptData.publicBlob);
		this.#credentialId = keptData.credentialId;
		this.#credentialStore = credentialStore;
	}

	/** The passkey this browser knows, or null. A reply does not name its public key, so one made in another browser is not known here. */
	static async load({ storeName = "mlt-passkey", credentials: credentialStore = navigator.credentials } = {}) {
		const keptData = await useStore(storeName, "readonly", (keyStore) => keyStore.get("own"));
		return keptData ? new Passkey(keptData, credentialStore) : null;
	}

	/** Make one, for the name its owner sees in the list of passkeys. Call it from a click. It takes the place of the one known here. */
	static async create(accountName, { storeName = "mlt-passkey", credentials: credentialStore = navigator.credentials } = {}) {
		const { rawId, response: createResponse } = await credentialStore.create({
			publicKey: {
				rp: { id: location.hostname, name: location.hostname },
				user: { id: crypto.getRandomValues(new Uint8Array(16)), name: accountName, displayName: accountName },
				// The registration proves nothing here: the owner of the service registers the public line.
				challenge: crypto.getRandomValues(new Uint8Array(32)),
				pubKeyCredParams: [{ type: "public-key", alg: -7 }],
				authenticatorSelection: { residentKey: "preferred", userVerification: "required" }
			}
		});
		// The point is the end of the public key as the browser gives it.
		const publicPoint = new Uint8Array(createResponse.getPublicKey()).slice(-65);
		const keptData = { credentialId: rawId, publicBlob: packParts(PASSKEY_TYPE, "nistp256", publicPoint, location.hostname) };
		await useStore(storeName, "readwrite", (keyStore) => keyStore.put(keptData, "own"));
		return new Passkey(keptData, credentialStore);
	}

	async signBytes(signedBytes) {
		const { response: signResponse } = await this.#credentialStore.get({
			publicKey: {
				rpId: location.hostname,
				challenge: signedBytes,
				allowCredentials: [{ type: "public-key", id: this.#credentialId }],
				userVerification: "required"
			}
		});
		// The two numbers of the signature are already in the form SSH wants: DER and SSH both write a number with a zero byte before a high first bit.
		const derBytes = new Uint8Array(signResponse.signature);
		const secondAt = 4 + derBytes[3];
		const numberPair = packParts(derBytes.slice(4, secondAt), derBytes.slice(secondAt + 2));
		// After the 32 bytes of the host: one byte of flags, four of the counter, then the extensions.
		const dataBytes = new Uint8Array(signResponse.authenticatorData);
		return Uint8Array.of(
			...packParts(`webauthn-${PASSKEY_TYPE}`, numberPair),
			...dataBytes.slice(32, 37),
			...packParts(location.origin, new Uint8Array(signResponse.clientDataJSON), dataBytes.slice(37))
		);
	}
}

// The model: keyed collections of plain records.

/** Whether two values of JSON are the same, whatever the order of the fields. */
function isSame(oneValue, otherValue) {
	if (Object.is(oneValue, otherValue)) {
		return true;
	}
	if (typeof oneValue !== "object" || typeof otherValue !== "object" || oneValue === null || otherValue === null) {
		return false;
	}
	if (Array.isArray(oneValue) !== Array.isArray(otherValue)) {
		return false;
	}
	const fieldNames = Object.keys(oneValue);
	return fieldNames.length === Object.keys(otherValue).length
		&& fieldNames.every((fieldName) => Object.hasOwn(otherValue, fieldName) && isSame(oneValue[fieldName], otherValue[fieldName]));
}

/**
 * Collections of records, each record under its key.
 *
 * A record is never changed in place: a change makes a new object, and a record that did not change stays the same object.
 * So a view compares records by identity.
 *
 * Event `change`: the changes of one turn come together. `detail` is a Map of the collection name to the Set of the keys changed.
 */
export class Model extends EventTarget {
	#keyFields;
	#recordMaps = new Map();
	#changedKeys = null;

	/** `keyFields` names the key of a collection where it is not `id`: `{ people: "address" }`. */
	constructor({ keyFields = {} } = {}) {
		super();
		this.#keyFields = new Map(Object.entries(keyFields));
	}

	/** The records of a collection, in their order. A collection nobody filled is empty. */
	all(collectionName) {
		return [...(this.#recordMaps.get(collectionName)?.values() ?? [])];
	}

	/** One record, or null. */
	get(collectionName, recordKey) {
		return this.#recordMaps.get(collectionName)?.get(String(recordKey)) ?? null;
	}

	/** Replace the whole model, as a new session does. A collection that `collectionData` does not name becomes empty. */
	load(collectionData) {
		for (const collectionName of new Set([...this.#recordMaps.keys(), ...Object.keys(collectionData)])) {
			this.fill(collectionName, collectionData[collectionName] ?? []);
		}
	}

	/** Replace one collection, in the order given. */
	fill(collectionName, recordList) {
		const oldRecords = this.#recordsOf(collectionName);
		const newRecords = new Map();
		for (const recordData of recordList) {
			const recordKey = this.#keyOf(collectionName, recordData);
			const oldRecord = oldRecords.get(recordKey);
			const isKept = oldRecord !== undefined && isSame(oldRecord, recordData);
			newRecords.set(recordKey, isKept ? oldRecord : Object.freeze({ ...recordData }));
			isKept || this.#noteChange(collectionName, recordKey);
		}
		// a record that went has no place any more, so this tells of it too
		const newOrder = [...newRecords.keys()];
		[...oldRecords.keys()].forEach((recordKey, recordIndex) => {
			newOrder[recordIndex] === recordKey || this.#noteChange(collectionName, recordKey);
		});
		this.#recordMaps.set(collectionName, newRecords);
	}

	/** Add a record, or merge the given fields into it. A field that is not given stays. */
	put(collectionName, recordData) {
		const recordKey = this.#keyOf(collectionName, recordData);
		const oldRecord = this.get(collectionName, recordKey);
		const newRecord = { ...oldRecord, ...recordData };
		if (oldRecord !== null && isSame(oldRecord, newRecord)) {
			return oldRecord;
		}
		this.#recordsOf(collectionName).set(recordKey, Object.freeze(newRecord));
		this.#noteChange(collectionName, recordKey);
		return newRecord;
	}

	/** Remove a record. Returns whether there was one. */
	drop(collectionName, recordKey) {
		const wasThere = this.#recordsOf(collectionName).delete(String(recordKey));
		wasThere && this.#noteChange(collectionName, String(recordKey));
		return wasThere;
	}

	#recordsOf(collectionName) {
		if (!this.#recordMaps.has(collectionName)) {
			this.#recordMaps.set(collectionName, new Map());
		}
		return this.#recordMaps.get(collectionName);
	}

	#keyOf(collectionName, recordData) {
		const keyField = this.#keyFields.get(collectionName) ?? "id";
		const recordKey = recordData[keyField];
		if (recordKey === undefined || recordKey === null || recordKey === "") {
			throw new TypeError(`mlt: a record of '${collectionName}' has no '${keyField}'`);
		}
		return String(recordKey);
	}

	#noteChange(collectionName, recordKey) {
		if (this.#changedKeys === null) {
			this.#changedKeys = new Map();
			queueMicrotask(() => {
				const changedKeys = this.#changedKeys;
				this.#changedKeys = null;
				this.dispatchEvent(new CustomEvent("change", { detail: changedKeys }));
			});
		}
		if (!this.#changedKeys.has(collectionName)) {
			this.#changedKeys.set(collectionName, new Set());
		}
		this.#changedKeys.get(collectionName).add(recordKey);
	}
}

// What a person chose, and what the service lets them do and see.

/** Where a value is kept, by its reach. It is read from the first place that has it, and written to each. */
const REACH_STORES = { browser: ["localStorage"], window: ["sessionStorage", "localStorage"], visit: ["sessionStorage"] };
/** The values that a full or closed storage did not take, by `<store>/<key>`. They hold as long as the page. */
const unkeptValues = new Map();

/** The choices of a person, as text under the prefix of the application: for the `browser`, for each `window` with the last of any as its start, or for a `visit` of this window alone. */
export class KeptValues {
	#namePrefix;
	#storeNames;

	constructor(namePrefix, valueReach = "browser") {
		if (!Object.hasOwn(REACH_STORES, valueReach)) {
			throw new Error(`mpa: no reach '${valueReach}'`);
		}
		this.#namePrefix = namePrefix;
		this.#storeNames = REACH_STORES[valueReach];
	}

	get(valueName, fallbackText) {
		const keptKey = this.#namePrefix + valueName;
		for (const storeName of this.#storeNames) {
			const keptText = unkeptValues.get(`${storeName}/${keptKey}`) ?? readStore(storeName, (keptStore) => keptStore.getItem(keptKey));
			if (keptText !== null) {
				return keptText;
			}
		}
		return fallbackText;
	}

	set(valueName, valueText) {
		const keptKey = this.#namePrefix + valueName;
		for (const storeName of this.#storeNames) {
			try {
				globalThis[storeName].setItem(keptKey, valueText);
				unkeptValues.delete(`${storeName}/${keptKey}`);
			} catch {
				unkeptValues.set(`${storeName}/${keptKey}`, String(valueText));
			}
		}
	}

	/** Reads a value and forgets it. */
	take(valueName, fallbackText) {
		const takenText = this.get(valueName, fallbackText), keptKey = this.#namePrefix + valueName;
		for (const storeName of this.#storeNames) {
			unkeptValues.delete(`${storeName}/${keptKey}`);
			readStore(storeName, (keptStore) => keptStore.removeItem(keptKey));
		}
		return takenText;
	}

	/** The same for a list or a record. One that cannot be read counts as not there. */
	getData(valueName, fallbackData) {
		try {
			return JSON.parse(this.get(valueName)) ?? fallbackData;
		} catch {
			return fallbackData;
		}
	}

	setData(valueName, valueData) {
		this.set(valueName, JSON.stringify(valueData));
	}

	/** Forgets every value of the application in the places of this reach. */
	clear() {
		for (const storeName of this.#storeNames) {
			[...unkeptValues.keys()].filter((unkeptKey) => unkeptKey.startsWith(`${storeName}/${this.#namePrefix}`)).forEach((unkeptKey) => unkeptValues.delete(unkeptKey));
			readStore(storeName, (keptStore) => Object.keys(keptStore).filter((keptKey) => keptKey.startsWith(this.#namePrefix)).forEach((keptKey) => keptStore.removeItem(keptKey)));
		}
	}
}

/** What `storeReader` gives, or null where the browser closes the storage to the page. */
function readStore(storeName, storeReader) {
	try {
		return storeReader(globalThis[storeName]);
	} catch {
		return null;
	}
}

/**
 * What is open and chosen, as one record, for the menus and the screens to be drawn from. `viewFields` names each field with its `startValue`, and where they are wanted:
 * `valueReach` as that of `KeptValues`, `clearedNames` for the fields that go back to their start when this one changes, `isAllowed(value)`, `isShared` for a choice that stays when the person leaves, and `isSteered` for one that the service may set by `notify-view`.
 * The event `change` has the names of the changed fields in its `detail`, once for all the changes of a turn.
 */
export class ViewState extends EventTarget {
	#viewFields;
	#heldValues = new Map();
	#keptPlaces = new Map();
	/** The names of the fields that go with the person. */
	#personNames;
	/** Whether what a person chooses is written to the browser. */
	#isKeeping = true;
	#changedNames = new Set();

	constructor({ storagePrefix, viewFields, messageRouter, tellRefusal }) {
		super();
		this.#viewFields = new Map(Object.entries(viewFields));
		this.#personNames = [...this.#viewFields.keys()].filter((fieldName) => !viewFields[fieldName].isShared);
		for (const [fieldName, { valueReach, clearedNames = [] }] of this.#viewFields) {
			clearedNames.forEach((clearedName) => this.#fieldOf(clearedName));
			valueReach && this.#keptPlaces.set(fieldName, new KeptValues(storagePrefix, valueReach));
			this.#heldValues.set(fieldName, this.#keptValue(fieldName));
		}
		messageRouter?.onMessage("notify-view", (steeredValues) => {
			const refusedName = Object.keys(steeredValues).find((fieldName) => !this.#viewFields.get(fieldName)?.isSteered);
			refusedName === undefined ? this.set(steeredValues) : tellRefusal(new FrameError("notify-view", `no steered field '${refusedName}'`));
		});
	}

	/** The value of a field, or its start while the value is not allowed. */
	get(fieldName) {
		const { startValue, isAllowed } = this.#fieldOf(fieldName), heldValue = this.#heldValues.get(fieldName);
		return !isAllowed || isAllowed(heldValue) ? heldValue : startValue;
	}

	/** Sets the fields given, and clears those that hang on a changed one, but for the ones given beside it. */
	set(newValues) {
		const setValues = new Map(Object.entries(newValues));
		setValues.forEach((_newValue, fieldName) => this.#fieldOf(fieldName));
		// a field that is cleared joins the end of the walk, and clears its own
		for (const [fieldName, newValue] of setValues) {
			if (isSame(this.#heldValues.get(fieldName), newValue)) {
				continue;
			}
			this.#heldValues.set(fieldName, newValue);
			const { startValue, isShared, clearedNames } = this.#fieldOf(fieldName);
			(this.#isKeeping || isShared) && this.#keptPlaces.get(fieldName)?.[typeof startValue === "string" ? "set" : "setData"](fieldName, newValue);
			this.#changedNames.size === 0 && queueMicrotask(() => {
				const changedNames = this.#changedNames;
				this.#changedNames = new Set();
				this.dispatchEvent(new CustomEvent("change", { detail: changedNames }));
			});
			this.#changedNames.add(fieldName);
			clearedNames?.forEach((clearedName) => setValues.has(clearedName) || setValues.set(clearedName, this.#fieldOf(clearedName).startValue));
		}
	}

	/** Takes every field that is not shared back to its start, and out of the browser. */
	leavePerson() {
		this.startAnew(false);
		this.#personNames.forEach((fieldName) => this.#keptPlaces.get(fieldName)?.take(fieldName));
		this.#isKeeping = true;
	}

	/**
	 * Begins the fields of a person anew, for a look at the application as another person. With `isKeeping` false they stand at their start, and nothing chosen from then on is written to the browser.
	 * With true, after the look, the own choices stand as the browser kept them.
	 */
	startAnew(isKeeping) {
		this.#isKeeping = false;
		this.set(Object.fromEntries(this.#personNames.map((fieldName) => [fieldName, isKeeping ? this.#keptValue(fieldName) : this.#fieldOf(fieldName).startValue])));
		this.#isKeeping = isKeeping;
	}

	/** A text is kept as it is, and anything else as JSON. */
	#keptValue(fieldName) {
		const { startValue } = this.#fieldOf(fieldName);
		return this.#keptPlaces.get(fieldName)?.[typeof startValue === "string" ? "get" : "getData"](fieldName, startValue) ?? startValue;
	}

	#fieldOf(fieldName) {
		if (!this.#viewFields.has(fieldName)) {
			throw new Error(`mpa: no view field '${fieldName}'`);
		}
		return this.#viewFields.get(fieldName);
	}
}

/** The commands and lists that the service gives a person in the role held. It hides what is not given, and decides no right: the service does. */
export class PersonOffers {
	#offeredCommands = new Set();
	#givenLists = new Set();

	/** Whether the service carries out this command. */
	mayCall = (commandName) => this.#offeredCommands.has(commandName);

	/** Whether the service gives no such list. A list that is not in `listNames` is the application's own, and never hidden. */
	isHidden;

	/** `listNames` are the lists of the service. `listCommands` names, for a list that a command reads, that command. */
	constructor({ listNames, listCommands = {} }) {
		const knownLists = new Set(listNames);
		this.isHidden = (listName) => Object.hasOwn(listCommands, listName) ? !this.mayCall(listCommands[listName]) : knownLists.has(listName) && !this.#givenLists.has(listName);
	}

	/** Takes what a session says: `offers`, the commands, and `lists`. With nothing the person has none. */
	take({ offers = [], lists = [] } = {}) {
		this.#offeredCommands = new Set(offers);
		this.#givenLists = new Set(lists);
	}
}

/**
 * The features of the current person: each a row `{ id, isOn, attributes }`. `attributes` holds what that feature means for the person, such as the default space, the spaces seen and the spaces writable. `take(featureRows)` replaces them when the person or role changes, and raises `change`.
 */
export class FeatureSet extends EventTarget {
	#features = new Map();

	take(featureRows = []) {
		this.#features = new Map((featureRows ?? []).map(({ id: featureId, ...featureData }) => [String(featureId), featureData]));
		this.dispatchEvent(new Event("change"));
	}

	all() {
		return [...this.#features].map(([featureId, featureData]) => ({ id: featureId, ...featureData }));
	}

	get(featureId) {
		const featureData = this.#features.get(String(featureId));
		return featureData === undefined ? undefined : { id: String(featureId), ...featureData };
	}

	isOn(featureId) {
		return this.#features.get(String(featureId))?.isOn === true;
	}

	attributes(featureId) {
		return this.get(featureId)?.attributes ?? {};
	}
}

// The requests on their way, and the way of a command.

/** Reads by name. A newer read of a name takes the place of the older, and what comes back too late is dropped. */
export class TaskRunner {
	#currentMarks = new Map();

	/** Begins a task. The function it gives says whether the task is still wanted: no newer one of its name began, and none cancelled it. */
	start(taskName) {
		const taskMark = Symbol(taskName);
		this.#currentMarks.set(taskName, taskMark);
		return () => this.#currentMarks.get(taskName) === taskMark;
	}

	/** The answer of `taskBody(isWanted)`, or nothing where it came too late. A failure that came too late is dropped too, and so is a request that was not sent, unless a person pressed for it. */
	async read(taskName, taskBody, { isPressed = false } = {}) {
		const isWanted = this.start(taskName);
		try {
			const taskAnswer = await taskBody(isWanted);
			return isWanted() ? taskAnswer : undefined;
		} catch (taskError) {
			if (!isWanted() || (taskError.isUnsent && !isPressed)) {
				return undefined;
			}
			throw taskError;
		}
	}

	/** Drops every task whose name begins so, or all of them: the person, the role or the screen they were for has changed. */
	cancel(namePrefix = "") {
		for (const taskName of this.#currentMarks.keys()) {
			taskName.startsWith(namePrefix) && this.#currentMarks.delete(taskName);
		}
	}
}

/**
 * The logical commands of an application, `{ <name>: (argument, pressedNode, commandData) => <nothing or a promise> }`. A press of the plane, a view command and a call of the application reach the same action. `tellRefusal(error)` hears of a failure once. A name that is not here is left to another listener.
 */
export class CommandBus {
	#commandActions;
	#tellRefusal;

	constructor(commandActions, tellRefusal = (commandError) => { throw commandError; }) {
		this.#commandActions = commandActions;
		this.#tellRefusal = tellRefusal;
	}

	/** Does a command from the application, a view or a service. A promise comes back as it is, and its refusal reaches `tellRefusal` once. */
	run(commandName, argument, commandData = {}, pressedNode = null) {
		if (!Object.hasOwn(this.#commandActions, commandName)) {
			return undefined;
		}
		try {
			const commandAnswer = this.#commandActions[commandName](argument, pressedNode, commandData);
			commandAnswer instanceof Promise && commandAnswer.catch(this.#tellRefusal);
			return commandAnswer;
		} catch (commandError) {
			this.#tellRefusal(commandError);
			return undefined;
		}
	}

	/** Joins the plane: a command carries the pressed node and its `dataset.arg`, and a promise keeps that node waiting. */
	follow(plane) {
		plane.onCommand(({ detail: { command: commandName, target: pressedNode, data: commandData } }) => {
			const commandAnswer = this.run(commandName, pressedNode?.dataset?.arg, commandData, pressedNode);
			commandAnswer instanceof Promise && plane.waitFor(pressedNode, commandAnswer);
		});
		return this;
	}
}

/** Joins the commands of a plane to what they do through a `CommandBus`. It returns the bus, so a view or a service can call the same command. */
export function followCommands(plane, commandActions, tellRefusal) {
	return new CommandBus(commandActions, tellRefusal).follow(plane);
}

/**
 * The commands that open the address of a subject, by their IDs, for `followCommands`. An application puts its own under the same ID.
 * `readAddress(subjectId)` gives the address, or a promise of it where the service makes it on request. Nothing means that nobody wants it any more.
 * `openTab(address)` says whether the tab came. The dialogs `link` and `link-blocked` are those of the plane.
 */
export function addressCommands({ plane, openTab, readAddress }) {
	const showLink = (dialogId, shownAddress) => { plane.openDialog(dialogId, { link: shownAddress }); };
	const addressTakers = {
		"open-tab": (tabAddress) => { /^https?:/iu.test(tabAddress) ? openTab(tabAddress) || showLink("link-blocked", tabAddress) : showLink("link", tabAddress); },
		"open-address": (shownAddress) => showLink("link", shownAddress)
	};
	return Object.fromEntries(Object.entries(addressTakers).map(([commandName, takeAddress]) => [commandName, (subjectId) => {
		const readyAddress = readAddress(subjectId);
		// a browser opens a tab in the turn of the press, so a ready address is never waited for
		if (readyAddress instanceof Promise) {
			return readyAddress.then((madeAddress) => { madeAddress && takeAddress(madeAddress); });
		}
		readyAddress && takeAddress(readyAddress);
		return undefined;
	}]));
}

// The way of a message.

/**
 * The lists of the service, with their rows as they are sent. `notify-<list>` brings a list anew. What else changes one stands in `listRules`, by the name of the list:
 * `rowName` for `notify-<rowName>-add` and `-del`, which bring one row, and `rowMessage` for a message that is itself a row. `keyNames` are the fields that tell its rows apart.
 * The event `change` has the message in its `detail`, or nothing after a `load`.
 */
export class ServiceLists extends EventTarget {
	#listRows = {};
	#messageTakers = new Map();

	constructor(listRules) {
		super();
		for (const [listName, { rowName, rowMessage, keyNames }] of Object.entries(listRules)) {
			// a changed row keeps its place, and a new one goes to the end
			const putRow = (changedRow, newRows) => {
				const oldRows = this.#listRows[listName], rowPlace = oldRows.findIndex((oldRow) => keyNames.every((keyName) => oldRow[keyName] === changedRow[keyName]));
				this.#listRows[listName] = oldRows.toSpliced(rowPlace < 0 ? oldRows.length : rowPlace, 1, ...newRows);
			};
			this.#listRows[listName] = [];
			this.#messageTakers.set(`notify-${listName}`, (messageData) => { this.#listRows[listName] = messageData[listName]; });
			if (rowName) {
				this.#messageTakers.set(`notify-${rowName}-add`, (messageData) => putRow(messageData[rowName], [messageData[rowName]]));
				this.#messageTakers.set(`notify-${rowName}-del`, (messageData) => putRow(messageData[rowName], []));
			}
			rowMessage && this.#messageTakers.set(rowMessage, (messageData) => putRow(messageData, [messageData]));
		}
	}

	all(listName) {
		return this.#listRows[listName];
	}

	/** Every list by its name, in the form that `load` takes. */
	whole() {
		return { ...this.#listRows };
	}

	/** Takes every list from an answer of the service. One that it does not have is empty. */
	load(answerData) {
		for (const listName of Object.keys(this.#listRows)) {
			this.#listRows[listName] = answerData[listName] ?? [];
		}
		this.dispatchEvent(new CustomEvent("change"));
	}

	/** Whether the message was one of a list. */
	take(takenMessage) {
		const takeMessage = this.#messageTakers.get(takenMessage.command);
		if (!takeMessage) {
			return false;
		}
		takeMessage(takenMessage.arguments);
		this.dispatchEvent(new CustomEvent("change", { detail: takenMessage }));
		return true;
	}
}

/**
 * Brings each message that the service pushes to the first that takes it: the open screen, the lists, then the application by the name of the command.
 * An answer never comes here: the transport gives it to its request, and drops a late one. A message that nobody takes is dropped, because a newer service may say more than this page knows.
 */
export class MessageRouter {
	#messageHandlers = new Map();

	/** `openScreen()` gives the screen that is open, or nothing. Its `takeMessage({ command, arguments })` says whether it took the message. */
	constructor({ transport, serviceLists, openScreen }) {
		transport.addEventListener("notice", ({ detail: pushedMessage }) => {
			openScreen()?.takeMessage(pushedMessage) || serviceLists.take(pushedMessage) || this.#messageHandlers.get(pushedMessage.command)?.(pushedMessage.arguments);
		});
	}

	onMessage(commandName, messageHandler) {
		this.#messageHandlers.set(commandName, messageHandler);
	}
}

/**
 * Opens what the service names by `notify-open`: a screen or a window of the application by `{ <name>: (data) => … }`, or a dialog of the plane by its ID.
 * While `isBusy()`, as with a text half typed, `offerView(view, openNow)` is called in its place. An unknown name and a failure go to `tellRefusal(error)`.
 */
export class ServiceViews {
	/** The views that were offered and not opened yet. They go with the person they came for. */
	#offeredViews = new Set();

	constructor({ transport, router, plane, screens = {}, windows = {}, commands = [], isBusy = () => false, offerView, tellRefusal }) {
		const openView = async ({ kind: viewKind, name: viewName, data: viewData = {}, answer: askedAnswer }) => {
			if (viewKind === "dialog") {
				await plane.openDialog(viewName, askedAnswer ? { ...viewData, send: (formValues, pressedCommand) => transport.ask(askedAnswer.command, { ...formValues, action: pressedCommand, ...askedAnswer.arguments }) } : viewData);
				return;
			}
			if (viewKind === "command" && commands.includes(viewName)) {
				plane.command(viewName, null, viewData);
				return;
			}
			const viewOpeners = { screen: screens, window: windows }[viewKind] ?? {};
			if (!Object.hasOwn(viewOpeners, viewName)) {
				throw new FrameError("notify-open", `no ${viewKind} '${viewName}'`);
			}
			await viewOpeners[viewName](viewData);
		};
		router.onMessage("notify-open", (namedView) => {
			if (!isBusy()) {
				openView(namedView).catch(tellRefusal);
				return;
			}
			this.#offeredViews.add(namedView);
			offerView(namedView, async () => { this.#offeredViews.delete(namedView) && await openView(namedView).catch(tellRefusal); });
		});
		transport.addEventListener("account", () => this.#offeredViews.clear());
	}
}

/** How long lists are kept where the service names no end of the session: as long as `keepSession("week")` keeps one. */
const LISTS_LAST = 604800000;

/**
 * The last lists of the service, kept in the browser for a start with no connection. They are those of one person with their time, and never the session itself.
 * They are written when a session starts, when its connection is lost, and when the page is hidden. They go with every end or refusal of the session, and with the person before.
 * `readPerson(sessionData)` gives what the application needs of the person to show them, with no secret in it, or null for one who did not choose to stay signed in.
 * `openLists({ person, time })` shows the old lists, which `serviceLists` has by then. `time` is in milliseconds.
 */
export class KeptLists {
	#serviceLists;
	#keptValues;
	#openLists;
	/** Whose lists are kept now, and until when they count. Null while no session stands. */
	#keptFor = null;
	#isOldShown = false;

	constructor({ transport, serviceLists, keptValues, readPerson, openLists }) {
		this.#serviceLists = serviceLists;
		this.#keptValues = keptValues;
		this.#openLists = openLists;
		transport.addEventListener("session", ({ detail: sessionData }) => {
			const personData = readPerson(sessionData);
			this.#leaveLists();
			this.#keptFor = personData && { person: personData, until: sessionData.expire ? sessionData.expire * 1000 : Date.now() + LISTS_LAST };
			// the lists may be loaded by a listener after this one
			queueMicrotask(this.#keepLists);
		});
		transport.addEventListener("account", () => this.#leaveLists());
		transport.addEventListener("state", ({ detail: stateWord }) => {
			if (stateWord === "offline" || stateWord === "closed") {
				this.#keepLists();
				this.#keptFor = null;
			}
		});
		addEventListener("visibilitychange", this.#keepLists);
		addEventListener("pagehide", this.#keepLists);
		// a sign-out in another window takes the lists away, and what stands here goes with them
		addEventListener("storage", () => { this.#isOldShown && keptValues.get("lists") === undefined && transport.forgetSession(); });
	}

	/** Shows what is kept, for a start with no connection. Says whether there was something to show. */
	open() {
		const { person: keptPerson, until: lastMoment, time: keptTime, lists: listRows } = this.#keptValues.getData("lists", {});
		if (!(lastMoment > Date.now())) {
			this.#leaveLists();
			return false;
		}
		this.#isOldShown = true;
		this.#serviceLists.load(listRows);
		this.#openLists({ person: keptPerson, time: keptTime });
		return true;
	}

	/** Where the storage is full, the ones written before stay with their own time. */
	#keepLists = () => { this.#keptFor && this.#keptValues.setData("lists", { ...this.#keptFor, time: Date.now(), lists: this.#serviceLists.whole() }); };

	#leaveLists() {
		this.#keptFor = null;
		this.#isOldShown = false;
		this.#keptValues.take("lists");
	}
}

// The break and the return of the connection.

/**
 * Shows a person how the connection stands. The plane hears each state by its word, for a line. A screen opens only where the person has nothing open: `connecting` at the start, `offline` at a loss, once for all the tries that follow. A connection that the application closed is no loss.
 * `isOccupied()` says whether something is open or typed, which then stays. `onConnect()` is called each time the service answers after a connection was made, whoever is signed in.
 * `openKept()` may show the last lists in place of `offline`, and says whether it did: that is `open` of `KeptLists`.
 */
export class ConnectionGuide {
	#lastState = "";
	#isLossShown = false;

	constructor({ transport, plane, isOccupied, onConnect, openKept = () => false }) {
		transport.addEventListener("state", ({ detail: stateWord }) => {
			const isStart = this.#lastState === "", isAnswered = stateWord === "guest" || stateWord === "member", isReturn = isAnswered && this.#lastState === "connecting";
			this.#lastState = stateWord;
			plane.showConnection(stateWord);
			if (isAnswered) {
				this.#isLossShown = false;
			} else if (stateWord === "connecting") {
				isStart && !isOccupied() && plane.openState("connecting");
			} else if (stateWord === "offline" && !this.#isLossShown && !isOccupied()) {
				this.#isLossShown = true;
				openKept() || plane.openState("offline");
			}
			isReturn && onConnect();
		});
	}
}

// The session of a person.

/**
 * The session over a transport: the role it has, and its end in every window of the browser.
 * `readAccount(sessionData)` says whose it is. The windows that share `channelName` end together where it is the same person.
 * `keptValues`, of the reach `browser`, holds the mark `signed-out` from a sign-out with no connection until the service dropped or replaced the kept session.
 */
export class PersonSession {
	#transport;
	#keptValues;
	#otherWindows;
	#ownAccount = null;
	#askedRole = null;

	constructor({ transport, channelName, keptValues = new KeptValues(`${channelName}.`), readAccount }) {
		this.#transport = transport;
		this.#keptValues = keptValues;
		this.#otherWindows = new BroadcastChannel(channelName);
		this.#otherWindows.onmessage = ({ data: endedAccount }) => { endedAccount !== null && endedAccount === this.#ownAccount && this.#endSession(); };
		transport.startWith(() => keptValues.get("signed-out") === undefined ? null : transport.keepSession("none"));
		// the old kept session is gone, dropped or replaced by that of the next person
		transport.addEventListener("kept", () => keptValues.take("signed-out"));
		transport.addEventListener("session", ({ detail: sessionData }) => { this.#ownAccount = readAccount(sessionData); });
		transport.addEventListener("account", () => { this.#ownAccount = null; });
	}

	/** The role that was asked for and is not answered yet, or null. */
	get askedRole() {
		return this.#askedRole;
	}

	/** Takes another role, one at a time. The answer is a whole session, by the event `session` of the transport. */
	async actAs(roleId) {
		if (this.#askedRole !== null) {
			return;
		}
		this.#askedRole = roleId;
		try {
			await this.#transport.ask("act-as", { role: roleId });
		} finally {
			this.#askedRole = null;
		}
	}

	/**
	 * Says whether the service knows. With no connection the person is signed out at once, and the kept session is dropped at the next connection, before anybody is restored.
	 * With one the kept session goes first. Where the service refuses that, the person stays signed in and the caller is told.
	 */
	async signOut() {
		if (this.#transport.state !== "guest" && this.#transport.state !== "member") {
			this.#otherWindows.postMessage(this.#ownAccount);
			// the lists go first, and leave room for the mark in a full storage
			this.#transport.forgetSession();
			this.#keptValues.set("signed-out", "yes");
			return false;
		}
		await this.#transport.keepSession("none");
		this.#otherWindows.postMessage(this.#ownAccount);
		await this.#endSession();
		return true;
	}

	/** Nobody stays signed in here, whether the service can be reached or not. */
	#endSession() {
		return this.#transport.ask("invalidate-session").catch(() => this.#transport.forgetSession());
	}
}

// The flows: what a person goes through step by step.

/**
 * One flow. `steps` names each step with its acts, `{ <step>: { <act>: (argument, flowData) => [nextStep, values] } }`.
 * An act answers where it leads, with values for the flow to hold, or nothing to stay. It may answer late.
 * `showStep(stepName, flowData)` puts a step on screen. An application replaces a step, or adds one, by its name in `steps`.
 */
export class StepFlow {
	#flowSteps;
	#firstStep;
	#showStep;
	#shownStep = null;
	#flowData = {};

	constructor({ steps, firstStep, showStep }) {
		this.#flowSteps = steps;
		this.#firstStep = firstStep;
		this.#showStep = showStep;
	}

	/** The name of the step on screen, or null where the flow is over or did not begin. */
	get step() {
		return this.#shownStep;
	}

	/** Begins at the first step or at the one named, with nothing of the time before. */
	open(stepName = this.#firstStep, startValues = {}) {
		this.#flowData = startValues;
		this.#shownStep = stepName;
		this.show();
	}

	/** Puts the step on screen once more, after something else stood there. */
	show() {
		this.#showStep(this.#shownStep, this.#flowData);
	}

	/** Ends the flow and forgets what it held. */
	end() {
		this.#flowData = {};
		this.#shownStep = null;
	}

	/** Does an act of the step on screen. An answer that comes after another step was shown leads nowhere. A failure is thrown whenever it comes. */
	async take(actName, actArgument) {
		if (this.#shownStep === null) {
			return;
		}
		const stepActs = this.#flowSteps[this.#shownStep], startedData = this.#flowData;
		if (!Object.hasOwn(stepActs, actName)) {
			throw new Error(`mpa: the step '${this.#shownStep}' has no act '${actName}'`);
		}
		const [nextStep, newValues] = await stepActs[actName](actArgument, startedData) ?? [];
		if (nextStep === undefined || this.#flowData !== startedData) {
			return;
		}
		this.#flowData = { ...startedData, ...newValues };
		this.#shownStep = nextStep;
		this.show();
	}
}

/**
 * The steps of the sign-in, for a `StepFlow` that begins at `ways`. The session itself comes by the event `session` of the transport.
 * `openKey(wayName)` gives the key of this browser for a way, or null where the way is a provider, for which `leaveFor(wayName)` leaves the page.
 */
export function signInSteps({ transport, openKey, leaveFor, keepTime }) {
	// what the service does not know is for the person to mend, any other fault is told
	const isRefusedProof = (proofError) => proofError instanceof FrameError && proofError.command === "sign-in-verify" && proofError.detail === "refused";
	const askCode = async (emailAddress) => ["code", { email: emailAddress, request: (await transport.ask("sign-in-challenge", { provider: "email", email: emailAddress })).arguments.request, isRefused: false }];
	const signIn = async (wayName) => {
		const ownKey = await openKey(wayName);
		if (!ownKey) {
			await leaveFor(wayName);
			return undefined;
		}
		try {
			await signInWithKey(transport, ownKey);
		} catch (proofError) {
			if (isRefusedProof(proofError)) { return ["unregistered", { wayName, keyLine: ownKey.publicLine }]; }
			throw proofError;
		}
		await transport.keepSession(keepTime);
		return undefined;
	};
	const goBack = () => ["ways"], wayActs = { "sign-in": signIn, "mail-code": askCode };
	return {
		ways: wayActs,
		// where a return from a provider begins, by the word of its result
		refused: { ...wayActs, back: goBack },
		expired: { ...wayActs, back: goBack },
		unregistered: { "sign-in": signIn, back: goBack },
		code: {
			"mail-code": askCode,
			back: goBack,
			async "code-sign-in"(typedCode, { email, request }) {
				try {
					await transport.ask("sign-in-verify", { provider: "email", email, request, code: typedCode });
				} catch (proofError) {
					if (isRefusedProof(proofError)) { return ["code", { isRefused: true }]; }
					throw proofError;
				}
				await transport.keepSession(keepTime);
				return undefined;
			}
		}
	};
}

/**
 * The way out to a sign-in provider and back. The service sends the browser on from `<serviceUrl>/sign-in/<way>`, and does the exchange with the provider.
 * A sign-in that went well comes back as a plain start. Any other has its result in the address: `?sign-in=expired`, or `?sign-in=refused#<the address that the provider proved>`.
 * `askAlive()` gives an answer of the service, because an installed application that leaves with no connection ends on a page of the browser.
 */
export class ProviderTrip {
	#visitValues;
	#addressBook;
	#serviceUrl;
	#keepTime;
	#askAlive;
	#openPage;

	constructor({ visitValues, addressBook, serviceUrl, keepTime, askAlive = () => fetch(serviceUrl, { cache: "no-store", signal: AbortSignal.timeout(10000) }), openPage = (pageAddress) => location.assign(pageAddress) }) {
		this.#visitValues = visitValues;
		this.#addressBook = addressBook;
		this.#serviceUrl = serviceUrl;
		this.#keepTime = keepTime;
		this.#askAlive = askAlive;
		this.#openPage = openPage;
	}

	/** Leaves the page, and keeps the way and the address that was asked for. With no service at hand it is refused as not sent. */
	async leave(wayName) {
		const aliveAnswer = await this.#askAlive().catch(() => null);
		if (!aliveAnswer || aliveAnswer.status >= 500) {
			throw new FrameError("sign-in", "offline", true);
		}
		this.#addressBook?.keep();
		this.#visitValues.set("way", wayName);
		this.#openPage(`${this.#serviceUrl}/sign-in/${encodeURIComponent(wayName)}?keep=${this.#keepTime}`);
	}

	/** Takes the result off the address: `{ resultWord, wayName, refusedAddress }`, or null for a start that is no such return. Call it before `takeKept` of the address book. */
	takeReturn() {
		const wayName = this.#visitValues.take("way", ""), pageAddress = new URL(location.href), resultWord = pageAddress.searchParams.get("sign-in");
		if (resultWord !== "refused" && resultWord !== "expired") {
			return null;
		}
		let refusedAddress = "";
		try {
			// anybody can write such a link, so a text that is no address is never shown
			refusedAddress = /^[^\s@]+@[^\s@]+$/.exec(decodeURIComponent(pageAddress.hash.slice(1)))?.[0] ?? "";
		} catch { /* a broken one counts as none */ }
		pageAddress.searchParams.delete("sign-in");
		history.replaceState(history.state, "", pageAddress.pathname + pageAddress.search);
		return { resultWord, wayName, refusedAddress };
	}
}

/**
 * What a person typed and did not send. `hasUnsent()` says whether there is any, and is asked at each moment that would lose it.
 * While there is some, the browser asks too before it leaves the page.
 */
export class UnsentGuard {
	#plane;
	#hasUnsent;
	#leaveWatch = new AbortController();

	constructor({ plane, hasUnsent }) {
		this.#plane = plane;
		this.#hasUnsent = hasUnsent;
		addEventListener("beforeunload", (leaveEvent) => { this.#hasUnsent() && leaveEvent.preventDefault(); }, { signal: this.#leaveWatch.signal });
	}

	/** Does `leaveAct()` and gives its answer: at once with nothing unsent, else after a yes in the dialog `dialogId`, which takes the rest as its data. A closed dialog gives nothing. */
	async leave(leaveAct, { dialogId = "leave", ...dialogData } = {}) {
		return !this.#hasUnsent() || await this.#plane.openDialog(dialogId, dialogData) ? leaveAct() : undefined;
	}

	/** The browser asks no more, as right before the application loads the page anew on the word of the person. */
	release() {
		this.#leaveWatch.abort();
	}
}

/**
 * The commands of `followCommands`, where those in `commandQuestions` ask first: `{ <name>: (argument) => <the data of a dialog> }`, with `dialogId` where it is not `confirm`. No data means no question.
 * The work is sent from the box, so a refusal stands there. The values of its fields come to the action with the data of the command.
 */
export function askedCommands(plane, commandActions, commandQuestions) {
	return { ...commandActions, ...Object.fromEntries(Object.entries(commandQuestions).map(([commandName, readQuestion]) => [commandName, async (commandArgument, pressedNode, commandData) => {
		const askedQuestion = readQuestion(commandArgument);
		if (!askedQuestion) {
			return commandActions[commandName](commandArgument, pressedNode, commandData);
		}
		const { dialogId = "confirm", ...dialogData } = askedQuestion;
		return (await plane.openDialog(dialogId, {
			commands: [commandName],
			...dialogData,
			send: (formValues) => commandActions[commandName](commandArgument, pressedNode, { ...commandData, ...formValues })
		}))?.result;
	}])) };
}

/**
 * The commands of the page itself, for `followCommands`: `new-version` where `keptFiles` is given, with the `UnsentGuard` that asks before typed text is lost, and `install` where `installOffer` is.
 * `readInstallSteps(word)` gives the text of the steps by hand, for a browser that does not ask by itself.
 */
export function pageCommands({ plane, unsentGuard, keptFiles, installOffer, readInstallSteps }) {
	return {
		...keptFiles && { "new-version": () => unsentGuard.leave(() => keptFiles.startVersion(), { dialogId: "new-version" }) },
		...installOffer && {
			async install() {
				const stepsWord = await installOffer.ask();
				stepsWord && await plane.openDialog("install", { text: readInstallSteps(stepsWord) });
			}
		}
	};
}

// The addresses, and the steps back.

/**
 * What the part of the address after `#` opens. It is `#<kind>:<text>`, as `addressOf` writes it.
 * `openFirst()` opens the screen of a start with no address, and `openUnknown()` is told of one that opens nothing. `visitValues` are the `KeptValues` that hold an address while a sign-in leaves the page.
 * A changed address opens at once while the book is open. It is closed while nobody is signed in, and the address then waits.
 */
export class AddressBook {
	#visitValues;
	#openFirst;
	#openUnknown;
	#addressOpeners = new Map();
	#isOpen = false;

	constructor({ visitValues, openFirst, openUnknown, signal }) {
		this.#visitValues = visitValues;
		this.#openFirst = openFirst;
		this.#openUnknown = openUnknown;
		addEventListener("hashchange", () => this.#isOpen && this.open(), { signal });
	}

	/** `openAddress(text, isWanted)` opens an address of this kind. `isWanted()` is false once another address stands or the book was closed. */
	registerAddress(addressKind, openAddress) {
		this.#addressOpeners.set(addressKind, openAddress);
	}

	addressOf(addressKind, addressText) {
		return `${location.origin}${location.pathname}#${addressKind}:${encodeURIComponent(addressText)}`;
	}

	/** Opens what the address names, and gives what its opener gives. */
	open() {
		this.#isOpen = true;
		const openedHash = location.hash;
		if (openedHash.length < 2) {
			return this.#openFirst();
		}
		const [, addressKind, writtenText] = /^#([\w-]+)[:=](.+)$/.exec(openedHash) ?? [];
		let addressText;
		try {
			addressText = decodeURIComponent(writtenText);
		} catch {
			return this.#openUnknown();
		}
		return this.#addressOpeners.has(addressKind) ? this.#addressOpeners.get(addressKind)(addressText, () => this.#isOpen && location.hash === openedHash) : this.#openUnknown();
	}

	close() {
		this.#isOpen = false;
	}

	/** Takes the address off, so that the same one opens again. */
	clear() {
		history.replaceState(history.state, "", location.pathname + location.search);
	}

	/** Before a sign-in leaves the page. */
	keep() {
		location.hash.length > 1 && this.#visitValues.set("asked", location.hash);
	}

	/** After it came back. An address that is there already stays. */
	takeKept() {
		const keptHash = this.#visitValues.take("asked");
		keptHash && location.hash.length < 2 && history.replaceState(history.state, "", location.pathname + location.search + keptHash);
	}
}

/** So many screens of a trail stay in the page, each whole and with its frames. An older one is put there again by Back. */
const TRAIL_LENGTH = 10;

/** The screens that led to the open one by a link, each with what the application wants to find again there. They stay out of sight for Back, and any other way lets them go. */
export class ScreenTrail {
	#trailSteps = [];

	get depth() {
		return this.#trailSteps.length;
	}

	/** Every screen that Back can reach, the first one first. Those that are no longer in the page are among them, so typed text is looked for here. */
	get screens() {
		return this.#trailSteps.map(({ screen: heldScreen }) => heldScreen);
	}

	/** The steps for what a link on this screen opens. The screen is kept from now on. */
	stepsOn(leftScreen, leftState) {
		leftScreen.isKept = true;
		return [...this.#trailSteps, { screen: leftScreen, state: leftState }];
	}

	/** To be called with each screen that opens. The screens that are in the trail no more are let go, but for the one that opens. */
	enter(openedScreen, trailSteps = []) {
		const leftSteps = this.#trailSteps.filter((trailStep) => !trailSteps.includes(trailStep) && trailStep.screen !== openedScreen);
		this.#trailSteps = trailSteps;
		leftSteps.forEach(({ screen: leftScreen }) => leftScreen.release());
		// a trail grows by one step at a time
		trailSteps.at(-TRAIL_LENGTH - 1)?.screen.release();
	}

	/** Where Back leads: the screen, its state, and the steps to enter it with. */
	lastStep() {
		return { ...this.#trailSteps.at(-1), trailSteps: this.#trailSteps.slice(0, -1) };
	}
}

// The application in the browser: its kept files, its install, and the count on its icon.

/** A page that asks for Trusted Types takes the address of a worker from a policy alone. It stays in this file, so nothing else gets an address through it. */
let workerPolicy = null;

/**
 * The files that the worker of an application keeps, one whole version of them. `filesName` is the `name` in the list of the worker.
 * `offerVersion()` is called when a new version is there whole. It starts only by `startVersion`, so nothing changes under a person.
 */
export class KeptFiles {
	#workerUrl;
	#filesName;
	#offerVersion;
	#reloadPage;
	#workerHost;
	#cacheStore;
	#registration = null;

	constructor({ workerUrl, filesName, offerVersion, reloadPage = () => location.reload(), workerHost = navigator.serviceWorker, cacheStore = globalThis.caches }) {
		this.#workerUrl = workerUrl;
		this.#filesName = filesName;
		this.#offerVersion = offerVersion;
		this.#reloadPage = reloadPage;
		this.#workerHost = workerHost;
		this.#cacheStore = cacheStore;
	}

	/** Registers the worker. Says whether the browser keeps the files: without them the application runs all the same, but does not open with no connection. */
	async start() {
		try {
			workerPolicy ??= globalThis.trustedTypes?.createPolicy("mpa-worker", { createScriptURL: String });
			this.#registration = await this.#workerHost?.register(workerPolicy?.createScriptURL(this.#workerUrl) ?? this.#workerUrl, { updateViaCache: "none" }) ?? null;
		} catch {
			return false;
		}
		if (this.#registration) {
			this.#registration.waiting && this.#offerVersion();
			this.#watchVersion();
			this.#registration.addEventListener("updatefound", () => this.#watchVersion());
			// an installed application stays open for days, and with nobody signed in no connection comes back
			addEventListener("visibilitychange", ({ target }) => target.visibilityState === "visible" && this.look());
		}
		return this.#registration !== null;
	}

	#watchVersion() {
		const newWorker = this.#registration.installing;
		// the first worker of a browser brings nothing new
		this.#registration.active && newWorker?.addEventListener("statechange", () => newWorker.state === "installed" && this.#offerVersion());
	}

	/** Looks for a new version, as at a return of the connection. */
	async look() {
		await this.#registration?.update().catch(() => {});
	}

	/** Starts the version that waits, and loads the page anew once it runs. What a person typed is asked about before. */
	startVersion() {
		const waitingWorker = this.#registration?.waiting;
		if (!waitingWorker) {
			// another window has started it already
			this.#reloadPage();
			return;
		}
		waitingWorker.addEventListener("statechange", () => waitingWorker.state === "activated" && this.#reloadPage());
		waitingWorker.postMessage("take-over");
	}

	/** Drops the worker and every version it kept. The next load of the page brings the files anew. */
	async drop() {
		const cacheNames = await this.#cacheStore?.keys() ?? [];
		await Promise.all([this.#registration?.unregister(), ...cacheNames.filter((cacheName) => cacheName.startsWith(`${this.#filesName}-files:`)).map((cacheName) => this.#cacheStore.delete(cacheName))]);
	}
}

/** The install of an application. The offer of the browser is held until a person asks for it. `onInstalled()` is called once it was made. */
export class InstallOffer {
	#browser;
	#heldOffer = null;
	#isInstalled = false;

	constructor({ onInstalled = () => {}, browser = navigator } = {}) {
		this.#browser = browser;
		addEventListener("beforeinstallprompt", (offerEvent) => {
			offerEvent.preventDefault();
			this.#heldOffer = offerEvent;
		});
		addEventListener("appinstalled", () => {
			this.#isInstalled = true;
			onInstalled();
		});
	}

	/** Whether the page runs in a browser that does not have it as an application yet, as far as the browser says. */
	get isPossible() {
		return !this.#isInstalled && matchMedia("(display-mode: browser)").matches;
	}

	/** Lets the browser ask, and gives null. With no offer it gives the word of the steps that a person takes by hand: `ios`, `mac` or `other`. */
	async ask() {
		const askedOffer = this.#heldOffer;
		if (askedOffer) {
			// it serves once
			this.#heldOffer = null;
			await askedOffer.prompt();
			return null;
		}
		const { userAgent: agentText, maxTouchPoints: touchCount } = this.#browser;
		// an iPad says that it is a Mac, and a Mac has no touch
		if (/iPhone|iPad/.test(agentText) || (/Macintosh/.test(agentText) && touchCount > 1)) {
			return "ios";
		}
		return /Macintosh.*Version\/\S+ Safari/.test(agentText) ? "mac" : "other";
	}
}

/** Shows `readCount()` on the icon of the installed application at each change of the lists, and nothing once nobody is signed in. Not every browser has the count, and one may refuse it. */
export function followCount({ transport, serviceLists, readCount, browser = navigator }) {
	const showCount = (shownCount) => browser.setAppBadge?.(shownCount).catch(() => {});
	serviceLists.addEventListener("change", () => showCount(readCount()));
	transport.addEventListener("account", () => showCount(0));
}

// The whole of it.

/**
 * An application: one call makes the parts above and joins them. Each part stands on it for what an application adds, and also works without it. See docs/application.md for every option.
 * `openHome(sessionData)` opens the first screen of a person in a role, once, and not at a return of the connection. `openGuest(accountData)` opens the one for nobody signed in. The rows are in `serviceLists` by then.
 */
export class Application {
	/** Whose screens are open, or null while nobody is signed in. */
	#shownAccount = null;
	#sessionData = null;

	constructor({
		storagePrefix, plane, service: serviceOptions, lists: listRules = {}, readAccount, openHome, openGuest, signIn: signInOptions, addresses: addressOpeners, openUnknown,
		commands: ownCommands = {}, questions: commandQuestions = {}, messages: messageHandlers = {}, views: viewOptions, viewFields = {}, lastLists: lastListOptions, files: fileOptions, install: installOptions,
		hasUnsent = () => false, tellRefusal = (refusedError) => plane.openDialog("error", { detail: refusedError.message })
	}) {
		this.keptValues = new KeptValues(storagePrefix);
		this.taskRunner = new TaskRunner();
		this.unsentGuard = new UnsentGuard({ plane, hasUnsent });
		this.serviceLists = new ServiceLists(listRules);
		this.features = new FeatureSet();
		const transport = this.transport = new FrameTransport(serviceOptions);
		this.personSession = new PersonSession({ transport, channelName: `${storagePrefix}session`, keptValues: this.keptValues, readAccount });
		this.messageRouter = new MessageRouter({ transport, serviceLists: this.serviceLists, openScreen: () => plane.view });
		Object.entries(messageHandlers).forEach(([messageName, messageHandler]) => this.messageRouter.onMessage(messageName, messageHandler));
		viewOptions && new ServiceViews({ transport, router: this.messageRouter, plane, isBusy: hasUnsent, tellRefusal, ...viewOptions });
		this.viewState = new ViewState({ storagePrefix: `${storagePrefix}view.`, viewFields, messageRouter: this.messageRouter, tellRefusal });
		const lastLists = lastListOptions && new KeptLists({ transport, serviceLists: this.serviceLists, keptValues: this.keptValues, ...lastListOptions });
		if (fileOptions) {
			const { reloadPage = () => location.reload(), ...workerOptions } = fileOptions;
			this.keptFiles = new KeptFiles({ offerVersion: () => plane.showLine("new-version", { level: "info", command: "new-version" }), ...workerOptions, reloadPage: () => { this.unsentGuard.release(); reloadPage(); } });
		}
		new ConnectionGuide({ transport, plane, isOccupied: () => this.#shownAccount !== null || hasUnsent(), onConnect: () => this.keptFiles?.look(), openKept: () => lastLists?.open() ?? false });
		const visitValues = new KeptValues(storagePrefix, "visit");
		if (addressOpeners) {
			this.addressBook = new AddressBook({ visitValues, openFirst: () => openHome(this.#sessionData), openUnknown });
			Object.entries(addressOpeners).forEach(([addressKind, openAddress]) => this.addressBook.registerAddress(addressKind, openAddress));
		}
		// how the sign-in at a provider ended that brought the browser here, until it is told
		let tripResult = null;
		if (signInOptions) {
			const { showStep, steps: ownSteps, keepTime = "visit", openKey = async () => null, leaveFor, askAlive } = signInOptions;
			const providerTrip = new ProviderTrip({ visitValues, addressBook: this.addressBook, serviceUrl: serviceOptions.url, keepTime, askAlive });
			tripResult = providerTrip.takeReturn();
			this.signInFlow = new StepFlow({
				steps: {
					// a provider takes the page away, and the address comes back with it
					...signInSteps({ transport, keepTime, openKey, leaveFor: leaveFor ? (wayName) => { this.addressBook?.keep(); return leaveFor(wayName); } : (wayName) => providerTrip.leave(wayName) }),
					...ownSteps
				},
				firstStep: "ways",
				showStep
			});
		}
		// the address of a refused sign-in stands in the same place, and is off by now
		this.addressBook?.takeKept();
		transport.addEventListener("account", ({ detail: accountData }) => {
			this.#shownAccount = null;
			plane.clearBalloons();
			this.taskRunner.cancel();
			this.features.take([]);
			this.addressBook?.close();
			this.viewState.leavePerson();
			this.serviceLists.load({});
			openGuest(accountData);
			// it comes again after each break of the connection
			if (this.signInFlow?.step === null) {
				const { resultWord, ...resultValues } = tripResult ?? {};
				tripResult = null;
				this.signInFlow.open(resultWord, resultValues);
			} else {
				this.signInFlow?.show();
			}
		});
		transport.addEventListener("session", ({ detail: sessionData }) => {
			this.signInFlow?.end();
			this.#sessionData = sessionData;
			// another role has other rows and other rights, so it starts as another person does
			const sessionAccount = readAccount(sessionData), isOther = this.#shownAccount !== sessionAccount || this.personSession.askedRole !== null;
			this.#shownAccount !== null && this.#shownAccount !== sessionAccount && this.viewState.leavePerson();
			this.#shownAccount = sessionAccount;
			isOther && this.taskRunner.cancel();
			this.serviceLists.load(sessionData);
			this.features.take(sessionData.features);
			isOther && (this.addressBook ? this.addressBook.open() : openHome(sessionData));
			// somebody is signed in all the same: an expired try is over, and a refused one is told
			const { resultWord, ...resultValues } = tripResult ?? {};
			tripResult = null;
			resultWord === "refused" && signInOptions.showStep(resultWord, { ...resultValues, isSignedIn: true });
		});
		const { readSteps: readInstallSteps, ...offerOptions } = installOptions ?? {};
		if (installOptions) {
			this.installOffer = new InstallOffer(offerOptions);
		}
		this.commandBus = followCommands(plane, {
			"sign-in": () => this.signInFlow?.show(),
			"sign-out": () => this.unsentGuard.leave(() => this.personSession.signOut()),
			retry: () => transport.open(),
			...pageCommands({ plane, unsentGuard: this.unsentGuard, keptFiles: this.keptFiles, installOffer: this.installOffer, readInstallSteps }),
			...askedCommands(plane, ownCommands, commandQuestions)
		}, tellRefusal);
	}

	start() {
		this.keptFiles?.start();
		this.transport.open();
	}
}
