// A key of this browser and this origin. Its private half cannot be exported, so a copy of the page's data signs nothing.

import { SshKey, packParts, useStore } from "./ssh-key.js";

const KEY_TYPE = "ssh-ed25519";

export class BrowserKey extends SshKey {
	#privateKey;

	constructor(privateKey, publicBlob) {
		super(KEY_TYPE, publicBlob);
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
		return new BrowserKey(keyPair.privateKey, packParts(KEY_TYPE, rawKey));
	}

	async signBytes(signedBytes) {
		return packParts(KEY_TYPE, new Uint8Array(await crypto.subtle.sign("Ed25519", this.#privateKey, signedBytes)));
	}
}
