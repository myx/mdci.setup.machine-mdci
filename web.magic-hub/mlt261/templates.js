// Templates are adopted from the page the server already sent. There is deliberately no
// remote loader: event attributes of fetched markup would run once its nodes are adopted.

/**
 * Named `<template>` elements, adopted from a document.
 * Ids are `<prefix><name>`; the prefix keeps library names out of a consumer's id space.
 */
export class TemplateSet {
	#idPrefix;
	#templateNodes = new Map();

	constructor({ prefix: idPrefix = "mlt-" } = {}) {
		this.#idPrefix = idPrefix;
	}

	get prefix() {
		return this.#idPrefix;
	}

	get size() {
		return this.#templateNodes.size;
	}

	get names() {
		return [...this.#templateNodes.keys()].sort();
	}

	/**
	 * Register every prefixed `<template>` found under `rootNode`. Returns how many were added.
	 * Call it again with another root to extend the set; later definitions win.
	 */
	adopt(rootNode = document) {
		let addedCount = 0;
		for (const templateNode of rootNode.querySelectorAll("template[id]")) {
			if (!templateNode.id.startsWith(this.#idPrefix)) {
				continue;
			}
			this.#templateNodes.set(templateNode.id.slice(this.#idPrefix.length), templateNode);
			addedCount += 1;
		}
		return addedCount;
	}

	/** Register one template under an explicit name, bypassing the id convention. */
	define(templateName, templateNode) {
		if (!(templateNode instanceof HTMLTemplateElement)) {
			throw new TypeError(`mlt: template '${templateName}' must be an HTMLTemplateElement`);
		}
		this.#templateNodes.set(templateName, templateNode);
		return this;
	}

	has(templateName) {
		return this.#templateNodes.has(templateName);
	}

	/** Throw unless every named template is present -- a consumer's own start-up check. */
	require(...templateNames) {
		const missingNames = templateNames.filter((templateName) => !this.#templateNodes.has(templateName));
		if (missingNames.length > 0) {
			throw new Error(
				`mlt: missing template(s) ${missingNames.join(", ")} ` +
				`-- expected <template id="${this.#idPrefix}${missingNames[0]}"> in the page`
			);
		}
		return this;
	}

	/** A fresh DocumentFragment for `templateName`. */
	fragment(templateName) {
		const templateNode = this.#templateNodes.get(templateName);
		if (templateNode === undefined) {
			throw new Error(
				`mlt: no template '${templateName}' (adopted: ${this.names.join(", ") || "none"})`
			);
		}
		return document.importNode(templateNode.content, true);
	}

	/** The first element of a fresh clone of `templateName` -- the common case. */
	get(templateName) {
		const firstElement = this.fragment(templateName).firstElementChild;
		if (firstElement === null) {
			throw new Error(`mlt: template '${templateName}' holds no element`);
		}
		return firstElement;
	}
}
