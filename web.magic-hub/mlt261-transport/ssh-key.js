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
export async function useStore(storeName, accessMode, makeRequest) {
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
