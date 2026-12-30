// Lines that grow at their end, as a task writes them. See docs/controls.md, "An output".

import { EndList } from "./end-list.js";
import { el, setText } from "./markup.js";
import { PartFinder } from "./part-finder.js";

/** So many lines stand in the page, the last ones. */
const SHOWN_LINES = 2000;

export class OutputView {
	#listNode;
	#endList;
	/** The number of the first line that stands in the list. */
	#firstNumber = 0;
	#lineFinder = null;

	/** `buttons` stand in the bar while the output is running, as the one that stops it. */
	constructor(outputNode, { label: outputLabel, findLabel = "", buttons: runButtons = [] }) {
		this.#listNode = el("output-list", { role: "log", "aria-label": outputLabel, tabindex: "0" });
		if (findLabel) {
			this.#lineFinder = new PartFinder(findLabel, {
				readParts: () => this.#listNode.children,
				goToPart: (lineNode) => { this.#listNode.scrollTop = lineNode.offsetTop - this.#listNode.clientHeight / 2; }
			});
		}
		if (findLabel || runButtons.length > 0) {
			outputNode.append(el("output-bar", null, this.#lineFinder?.node, ...runButtons));
		}
		this.#endList = new EndList(outputNode, this.#listNode);
	}

	get isRunning() {
		return this.#listNode.hasAttribute("aria-busy");
	}

	/** Whether more lines are to come. */
	set isRunning(isTaskRunning) {
		isTaskRunning ? this.#listNode.setAttribute("aria-busy", "true") : this.#listNode.removeAttribute("aria-busy");
	}

	/** Show the last of these lines. `givenNumber` is the number of the first one given, where older lines are not kept any more. */
	show(givenLines, givenNumber = 0) {
		const textLines = givenLines.slice(-SHOWN_LINES), firstNumber = givenNumber + givenLines.length - textLines.length;
		const lineNodes = this.#listNode.children, lastNumber = firstNumber + textLines.length - 1;
		this.#endList.show(lastNumber, (seenNumber) => Math.max(0, lastNumber - seenNumber), () => {
			if (firstNumber < this.#firstNumber || firstNumber > this.#firstNumber + lineNodes.length) {
				this.#listNode.replaceChildren();
				this.#firstNumber = firstNumber;
			}
			for (; this.#firstNumber < firstNumber; this.#firstNumber += 1) {
				lineNodes[0].remove();
			}
			while (lineNodes.length > textLines.length) {
				this.#listNode.lastElementChild.remove();
			}
			// the last line may have been a part of one
			const changedNodes = lineNodes.length > 0 ? [setText(this.#listNode.lastElementChild, textLines[lineNodes.length - 1])] : [];
			const addedNodes = textLines.slice(lineNodes.length).map((lineText) => el("output-line", null, lineText));
			this.#listNode.append(...addedNodes);
			[...changedNodes, ...addedNodes].forEach((lineNode) => this.#lineFinder?.markPart(lineNode));
			this.#listNode.classList.toggle("cut", firstNumber > 0);
		});
		this.#lineFinder?.countFound();
	}
}
