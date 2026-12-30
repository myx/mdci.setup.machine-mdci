// The find inside something long: it marks the parts that have the text, counts them and steps through them.

import { clearNode } from "./clear.js";
import { el, setText } from "./markup.js";

/** `readParts()` gives the parts in their order, and `partText(partNode)` the text of one. `goToPart(partNode)` brings one into sight. */
export class PartFinder {
	#findText = "";
	#readParts;
	#partText;
	#goToPart;
	#countNode = el("i", { class: "count", role: "status" });

	constructor(findLabel, { readParts, partText = (partNode) => partNode.textContent, goToPart }) {
		this.#readParts = readParts;
		this.#partText = partText;
		this.#goToPart = goToPart;
		const findNode = el("input", { type: "search", "aria-label": findLabel });
		findNode.addEventListener("input", () => {
			this.#findText = findNode.value.trim().toLowerCase();
			for (const partNode of this.#readParts()) {
				partNode.removeAttribute("aria-current");
				this.markPart(partNode);
			}
			this.countFound();
		});
		findNode.addEventListener("keydown", (keyEvent) => {
			if (keyEvent.key === "Enter" && !keyEvent.isComposing) {
				keyEvent.preventDefault();
				this.#stepFound(keyEvent.shiftKey ? -1 : 1);
			}
		});
		this.node = el("search-field", { "data-i": "search" }, findNode, this.#countNode, clearNode(findNode));
	}

	/** Marks a part that is new or has another text. Call `countFound()` after the last one. */
	markPart(partNode) {
		partNode.classList.toggle("found", this.#findText !== "" && this.#partText(partNode).toLowerCase().includes(this.#findText));
	}

	countFound() {
		const foundNodes = this.#foundParts(), currentIndex = foundNodes.findIndex((partNode) => partNode.hasAttribute("aria-current"));
		setText(this.#countNode, this.#findText && (currentIndex < 0 ? foundNodes.length : `${currentIndex + 1}/${foundNodes.length}`));
	}

	#foundParts() {
		return this.#findText ? [...this.#readParts()].filter((partNode) => partNode.classList.contains("found")) : [];
	}

	#stepFound(stepForward) {
		const foundNodes = this.#foundParts();
		if (foundNodes.length > 0) {
			const currentIndex = foundNodes.findIndex((partNode) => partNode.hasAttribute("aria-current"));
			const nextNode = foundNodes[currentIndex < 0 && stepForward < 0 ? foundNodes.length - 1 : (currentIndex + stepForward + foundNodes.length) % foundNodes.length];
			foundNodes[currentIndex]?.removeAttribute("aria-current");
			nextNode.setAttribute("aria-current", "true");
			this.#goToPart(nextNode);
			this.countFound();
		}
	}
}
