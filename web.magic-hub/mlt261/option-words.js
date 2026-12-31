// The words of an option whose name is an element, for a place that takes text alone. They may stand in the stylesheet of the language. See docs/fields.md, "A name that is an element".

import { el } from "./markup.js";
import { hasNodeName, nameNodes, optionId, optionName } from "./values.js";

/** Those in the page. A stylesheet that loads may change the words of each. */
const shownNames = new Set();

/** What a stylesheet writes at `placeName` of an element. A picture has an address there, which is no word. */
const writtenWords = (shownNode, placeName) => [...getComputedStyle(shownNode, placeName).content.replace(/url\("[^"]*"\)/gu, "").matchAll(/"((?:[^"\\]|\\.)*)"/gu)].map(([, quotedText]) => quotedText.replace(/\\(.)/gu, "$1")).join("");

const readWords = (shownNode) => shownNode.nodeType === Node.TEXT_NODE ? shownNode.data
	: shownNode.nodeType === Node.ELEMENT_NODE ? writtenWords(shownNode, "::before") + [...shownNode.childNodes].map(readWords).join("") + writtenWords(shownNode, "::after") : "";

/** Holds the name, and raises `words` with the text of it as it comes into the page and after each stylesheet. */
class OptionWords extends HTMLElement {
	connectedCallback() {
		shownNames.add(this);
		this.tellWords();
	}

	disconnectedCallback() {
		shownNames.delete(this);
	}

	tellWords() {
		this.dispatchEvent(new CustomEvent("words", { detail: readWords(this).trim() }));
	}
}

// a page may load the library from two places
customElements.get("option-words") || customElements.define("option-words", OptionWords);

// a load does not bubble, and is heard on its way down. Whoever swaps the sheets takes the old one out after that.
document.addEventListener("load", ({ target: loadedNode }) => {
	loadedNode.localName === "link" && setTimeout(() => {
		// WebKit keeps the old words of what is not drawn, and a new copy has none. All are copied before any is read, so the styles are worked out once.
		shownNames.forEach((shownName) => shownName.replaceChildren(...[...shownName.childNodes].map((namePart) => namePart.cloneNode(true))));
		shownNames.forEach((shownName) => shownName.tellWords());
	});
}, true);

/** The name of an option as an element that tells `hearWords(shownText)` its words, or the id while there are none. */
export const wordsNode = (optionData, hearWords) => el("option-words", { onWords: ({ detail: shownText }) => hearWords(shownText || optionId(optionData)) }, nameNodes(optionData));

/** Gives an `option` of a menu its name, with `noteText` behind it. */
export function nameOption(menuOption, optionData, noteText = "") {
	hasNodeName(optionData) ? menuOption.append(wordsNode(optionData, (shownText) => { menuOption.label = shownText + noteText; })) : menuOption.append(optionName(optionData) + noteText);
	return menuOption;
}
