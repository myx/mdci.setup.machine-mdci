// A text with the button that copies it. See docs/controls.md, "A link, and a text to copy".

import { buttonNode } from "./buttons.js";
import { el, openTab } from "./markup.js";
import { linkNode } from "./values.js";

/** An address is a link as everywhere. The press opens its tab, and where the browser blocks that the address is copied. `ownNode` shows the text in another way, and is never a link. `copiedText` may be a function that gives the text at the press. */
export function copyNode(copiedText, ownNode = null, buttonName = "copy") {
	const shownText = String(copiedText ?? ""), linkedNode = ownNode ?? linkNode(shownText, shownText.replace(/^(?:mailto|tel):([^?]*).*$/i, "$1"));
	const textNode = ownNode || linkedNode.localName === "a" ? linkedNode : el("span", null, shownText);
	const copyButton = buttonNode(buttonName, null, { look: "command" });
	const madeNode = el("value-copy", null, textNode, copyButton);
	madeNode.addEventListener("click", async (clickEvent) => {
		const isLink = textNode.target === "_blank" && textNode.contains(clickEvent.target);
		if (!isLink && clickEvent.target !== copyButton || isLink && (clickEvent.metaKey || clickEvent.ctrlKey || clickEvent.shiftKey || clickEvent.altKey)) {
			return;
		}
		clickEvent.preventDefault();
		if (isLink && openTab(textNode.href)) {
			return;
		}
		// selected first, so a person can still copy it where the clipboard is refused
		getSelection().selectAllChildren(textNode);
		try {
			// a page with no clipboard throws here too
			await navigator.clipboard.writeText(typeof copiedText === "function" ? copiedText() : textNode.textContent);
		} catch {
			copyButton.dataset.i = "copy";
			madeNode.classList.remove("copied", "blocked");
			madeNode.classList.add("refused");
			return;
		}
		madeNode.classList.remove("refused");
		copyButton.dataset.i = "check";
		madeNode.classList.add("copied");
		madeNode.classList.toggle("blocked", isLink);
	});
	return madeNode;
}
