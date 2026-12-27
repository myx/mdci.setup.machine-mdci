// A passkey, as the key type OpenSSH has for security keys. It signs the same proof as a browser's key, and `ssh-keygen -Y verify` checks it, the host it was made for included.

import { SshKey, packParts, useStore } from "./ssh-key.js";

const KEY_TYPE = "sk-ecdsa-sha2-nistp256@openssh.com";

export class Passkey extends SshKey {
	#credentialId;
	#credentialStore;

	constructor(keptData, credentialStore) {
		super(KEY_TYPE, keptData.publicBlob);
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
		const keptData = { credentialId: rawId, publicBlob: packParts(KEY_TYPE, "nistp256", publicPoint, location.hostname) };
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
			...packParts(`webauthn-${KEY_TYPE}`, numberPair),
			...dataBytes.slice(32, 37),
			...packParts(location.origin, new Uint8Array(signResponse.clientDataJSON), dataBytes.slice(37))
		);
	}
}
