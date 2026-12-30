// Two authoring paths, deliberately different: `html` for static chrome, el/text for data. See docs/page.md, "Build elements".

const PARSED_TEMPLATES = new WeakMap();

let trustedPolicy = null, parsedText = null;

/** The one Trusted Types policy of the library, where the browser has them. It lets through only the text that `html` parses at that moment. */
export function installTrustedTypes(policyName = "mlt-chrome") {
	if (trustedPolicy || typeof self.trustedTypes === "undefined") {
		return trustedPolicy;
	}
	trustedPolicy = self.trustedTypes.createPolicy(policyName, {
		createHTML(sourceText) {
			if (sourceText !== parsedText) {
				throw new TypeError("mlt: createHTML is not a public path; use html`` or el()");
			}
			return sourceText;
		}
	});
	return trustedPolicy;
}

/**
 * Static-only tagged template for library-authored chrome.
 * Any interpolation throws: that keeps the invariant greppable (`no ${ inside html``).
 */
export function html(templateStrings, ...insertedValues) {
	if (insertedValues.length > 0) {
		throw new TypeError(
			"mlt: html`` takes no interpolation -- build data-bearing DOM with el()/text() instead"
		);
	}
	if (!Array.isArray(templateStrings) || !Array.isArray(templateStrings.raw)) {
		throw new TypeError("mlt: html`` is a tag function, call it as html`<x></x>`");
	}
	let parsedTemplate = PARSED_TEMPLATES.get(templateStrings);
	if (parsedTemplate === undefined) {
		parsedTemplate = document.createElement("template");
		installTrustedTypes();
		parsedText = templateStrings.raw[0];
		parsedTemplate.innerHTML = trustedPolicy ? trustedPolicy.createHTML(parsedText) : parsedText;
		parsedText = null;
		PARSED_TEMPLATES.set(templateStrings, parsedTemplate);
	}
	return document.importNode(parsedTemplate.content, true);
}

/** A Text node. No markup context exists here, so nothing needs escaping. */
export function text(shownValue) {
	return document.createTextNode(shownValue === null || shownValue === undefined ? "" : String(shownValue));
}

/** Replace a node's content with one text node. The only supported way to show data text. */
export function setText(targetNode, shownValue) {
	targetNode.textContent = shownValue === null || shownValue === undefined ? "" : String(shownValue);
	return targetNode;
}

function appendChild(targetNode, childContent) {
	if (childContent === null || childContent === undefined || childContent === false) {
		return;
	}
	if (Array.isArray(childContent)) {
		for (const childPart of childContent) {
			appendChild(targetNode, childPart);
		}
		return;
	}
	targetNode.append(childContent instanceof Node ? childContent : text(childContent));
}

const URL_ATTRIBUTES = new Set(["href", "src", "action", "formaction", "poster", "xlink:href"]);
const SAFE_SCHEMES = new Set(["https:", "mailto:", "tel:"]);

/**
 * Reject javascript:/data: before they reach a URL-bearing attribute.
 * Relative values resolve against the document and are kept, also on a page served by http:.
 */
export function safeUrl(addressValue) {
	const addressText = String(addressValue === null || addressValue === undefined ? "" : addressValue).trim();
	if (addressText === "") {
		return null;
	}
	let parsedUrl;
	try {
		parsedUrl = new URL(addressText, document.baseURI);
	} catch {
		return null;
	}
	return SAFE_SCHEMES.has(parsedUrl.protocol) || parsedUrl.protocol === "http:" && parsedUrl.origin === location.origin ? parsedUrl.href : null;
}

/** Opens a tab at the press of a person, and says whether the browser did. With `noopener` a browser would never say it. */
export function openTab(tabAddress) {
	const openedTab = window.open(tabAddress, "_blank");
	if (!openedTab) {
		return false;
	}
	openedTab.opener = null;
	return true;
}

/**
 * Build an element. Attributes go through setAttribute, children through text nodes --
 * there is no markup context anywhere in this function, by construction.
 */
export function el(tagName, nodeProps = null, ...childList) {
	const madeNode = document.createElement(tagName);
	if (nodeProps) {
		for (const [propName, propValue] of Object.entries(nodeProps)) {
			if (propValue === null || propValue === undefined || propValue === false) {
				continue;
			}
			if (propName === "class") {
				madeNode.className = String(propValue);
			} else if (propName === "dataset") {
				Object.assign(madeNode.dataset, propValue);
			} else if (propName === "style" && typeof propValue === "object") {
				for (const [styleName, styleValue] of Object.entries(propValue)) {
					madeNode.style.setProperty(styleName, String(styleValue));
				}
			} else if (propName.startsWith("on") && typeof propValue === "function") {
				madeNode.addEventListener(propName.slice(2).toLowerCase(), propValue);
			} else if (URL_ATTRIBUTES.has(propName)) {
				const safeAddress = safeUrl(propValue);
				if (safeAddress !== null) {
					madeNode.setAttribute(propName, safeAddress);
				}
			} else if (propValue === true) {
				madeNode.setAttribute(propName, "");
			} else {
				madeNode.setAttribute(propName, String(propValue));
			}
		}
	}
	for (const childContent of childList) {
		appendChild(madeNode, childContent);
	}
	return madeNode;
}

/** A DocumentFragment holding the given children. */
export function frag(...childList) {
	const madeFragment = document.createDocumentFragment();
	for (const childContent of childList) {
		appendChild(madeFragment, childContent);
	}
	return madeFragment;
}

/** Replace a node's children in one operation. */
export function replaceChildren(targetNode, ...childList) {
	targetNode.replaceChildren();
	for (const childContent of childList) {
		appendChild(targetNode, childContent);
	}
	return targetNode;
}

/** Remove a node from its parent, tolerating a detached or null node. */
export function removeNode(targetNode) {
	targetNode && targetNode.remove();
	return targetNode;
}

/** A part with a state says on the bus what it is now, under the name in its `mlt-input`. The answer is false where it was refused. */
export const raiseState = (partNode, stateData) => partNode.dispatchEvent(new CustomEvent("mlt:command", { bubbles: true, cancelable: true, detail: { command: partNode.getAttribute("mlt-input"), data: stateData } }));
