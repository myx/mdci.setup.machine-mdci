// The look/language mechanism is a stylesheet swap: one <link> changes, nothing re-renders.
// Document-level, so it is not on Plane -- two planes share one document.

/**
 * One swappable `<link rel="stylesheet">`, addressed by name.
 * A consumer supplies its own names and its own name-to-href mapping, which is the
 * extension point: adding a look or a language is adding a stylesheet, never a code change.
 */
export class StyleChannel {
	#linkId;
	#hrefOf;
	#nameRecords;
	#fallbackName;
	#currentName = null;
	#lastSwap = Promise.resolve();

	constructor({ id: linkId, href: hrefOf, names: nameList, fallback: fallbackName = null }) {
		if (!linkId || typeof hrefOf !== "function") {
			throw new TypeError("mlt: StyleChannel needs { id, href(name), names }");
		}
		this.#linkId = linkId;
		this.#hrefOf = hrefOf;
		this.#nameRecords = new Map();
		this.#fallbackName = fallbackName;
		for (const nameEntry of nameList || []) {
			this.define(nameEntry);
		}
	}

	get id() {
		return this.#linkId;
	}

	get current() {
		return this.#currentName;
	}

	get names() {
		return [...this.#nameRecords.keys()];
	}

	/**
	 * Declare a name. `{ name, use }` aliases one name onto another, so a consumer can
	 * map "handheld" onto "simple" without shipping a second stylesheet.
	 */
	define(nameEntry) {
		const nameRecord = typeof nameEntry === "string" ? { name: nameEntry } : nameEntry;
		if (!nameRecord || !nameRecord.name) {
			throw new TypeError("mlt: StyleChannel.define needs a name");
		}
		this.#nameRecords.set(nameRecord.name, nameRecord);
		return this;
	}

	/** The name this one resolves to, following one `use` alias, or null when unknown. */
	resolve(wantedName) {
		const nameRecord = this.#nameRecords.get(wantedName);
		if (nameRecord === undefined) {
			return null;
		}
		return nameRecord.use && this.#nameRecords.has(nameRecord.use) ? nameRecord.use : nameRecord.name;
	}

	/**
	 * Swap the stylesheet. Resolves once the new sheet has loaded, and only then removes
	 * the old one, so the swap never flashes an unstyled frame. Swaps wait for each other, so the last one asked for holds.
	 */
	apply(wantedName) {
		const resolvedName = this.resolve(wantedName) || this.resolve(this.#fallbackName);
		if (resolvedName === null) {
			throw new Error(
				`mlt: ${this.#linkId}: unknown name '${wantedName}' (known: ${this.names.join(", ")})`
			);
		}
		this.#lastSwap = this.#lastSwap.catch(() => {}).then(() => new Promise((resolveApply, rejectApply) => {
			const sheetHref = this.#hrefOf(resolvedName);
			const oldLink = document.getElementById(this.#linkId);
			if (oldLink && oldLink.getAttribute("href") === sheetHref) {
				this.#currentName = resolvedName;
				resolveApply(resolvedName);
				return;
			}
			const newLink = document.createElement("link");
			newLink.rel = "stylesheet";
			newLink.id = oldLink ? `${this.#linkId}-pending` : this.#linkId;
			newLink.href = sheetHref;
			newLink.addEventListener("load", () => {
				if (oldLink) {
					oldLink.remove();
					newLink.id = this.#linkId;
				}
				this.#currentName = resolvedName;
				resolveApply(resolvedName);
			}, { once: true });
			newLink.addEventListener("error", () => {
				newLink.remove();
				rejectApply(new Error(`mlt: ${this.#linkId}: failed to load ${sheetHref}`));
			}, { once: true });
			(oldLink ? oldLink.parentNode : document.head).insertBefore(
				newLink,
				oldLink ? oldLink.nextSibling : null
			);
		}));
		return this.#lastSwap;
	}
}

/**
 * The look channel. `mlt261` ships one reference look; a consumer declares whatever it
 * ships and gets the swap for free -- adding a look is adding a stylesheet.
 */
export function looks({ id: linkId = "mltLookCss", base: basePath = "", names: nameList = ["normal"], fallback: fallbackName = "normal" } = {}) {
	return new StyleChannel({
		id: linkId,
		fallback: fallbackName,
		href: (lookName) => `${basePath}mlt-look-${lookName}.css`,
		names: [...nameList, { name: "default", use: fallbackName }]
	});
}

/** The language channel. Chrome text only -- data text never comes from a stylesheet. */
export function languages({ id: linkId = "mltLanguageCss", base: basePath = "", names: nameList = ["en"], fallback: fallbackName = "en" } = {}) {
	const languageChannel = new StyleChannel({
		id: linkId,
		fallback: fallbackName,
		href: (languageName) => `${basePath}mlt-lang-${languageName}.css`,
		names: nameList
	});
	languageChannel.applyPreferred = function applyPreferred() {
		for (const languageTag of navigator.languages || [navigator.language]) {
			const knownName = this.resolve(languageTag) || this.resolve(languageTag.split("-")[0]);
			if (knownName !== null) {
				document.documentElement.lang = knownName;
				return this.apply(knownName);
			}
		}
		document.documentElement.lang = fallbackName;
		return this.apply(fallbackName);
	};
	return languageChannel;
}
