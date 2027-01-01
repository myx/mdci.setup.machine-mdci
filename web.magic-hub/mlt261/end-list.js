// A list that grows at its end: it follows the end while a person is there, and stays where a person reads.

import { buttonNode } from "./buttons.js";
import { el, setText } from "./markup.js";
import "./size-watch.js";

/** So near to its end a list counts as being there. A browser rounds its sizes. */
const END_ROOM = 2;

export class EndList {
	#listNode;
	#newestButton = buttonNode("newest", null, { look: "command" });
	#newestCount = el("i", { class: "count" });
	/** The last row that a person saw at the end of the list. */
	#seenId;
	#lastId;

	/** The list and the button that leads to its end come into `hostNode`. */
	constructor(hostNode, listNode) {
		this.#listNode = listNode;
		listNode.addEventListener("scroll", () => this.#isAtEnd() && this.#noteEnd());
		this.#newestButton.append(this.#newestCount);
		this.#newestButton.hidden = true;
		this.#newestButton.mltClick = () => this.goToEnd();
		hostNode.append(listNode, this.#newestButton);
		// what grows beside the list takes its room from it
		let shownHeight = 0;
		listNode.sizeObserver = new ResizeObserver(() => {
			const wasAtEnd = listNode.scrollHeight - listNode.scrollTop - shownHeight < END_ROOM;
			shownHeight = listNode.clientHeight;
			if (wasAtEnd) {
				listNode.scrollTop = listNode.scrollHeight;
				// the button gives its room to the list, and a size changed while sizes are told is an error of the page
				setTimeout(() => this.#isAtEnd() && this.#noteEnd());
			}
		});
		listNode.sizeObserver.observe(listNode);
	}

	/** Change the rows by `drawRows()`. `lastId` names the last one after it, and `countAfter(seenId)` says how many follow the one that was seen. */
	show(lastId, countAfter, drawRows) {
		const listNode = this.#listNode, wasAtEnd = this.#lastId === undefined || this.#isAtEnd(), listTop = listNode.getBoundingClientRect().top;
		const readRows = wasAtEnd ? [] : [...listNode.children].map((rowNode) => ({ rowNode, rowBox: rowNode.getBoundingClientRect() })).filter(({ rowBox }) => rowBox.bottom > listTop);
		drawRows();
		this.#lastId = lastId;
		if (wasAtEnd) {
			this.goToEnd();
			return;
		}
		// what is being read stays where it is, whatever came or went before it
		const keptRow = readRows.find(({ rowNode }) => rowNode.isConnected);
		if (keptRow) {
			listNode.scrollTop += keptRow.rowNode.getBoundingClientRect().top - keptRow.rowBox.top;
		}
		const newCount = countAfter(this.#seenId);
		setText(this.#newestCount, newCount);
		this.#newestButton.hidden = newCount === 0;
	}

	goToEnd() {
		// the button that goes gives its room to the list, so it goes first
		this.#noteEnd();
		this.#listNode.scrollTop = this.#listNode.scrollHeight;
	}

	#isAtEnd() {
		return this.#listNode.scrollHeight - this.#listNode.scrollTop - this.#listNode.clientHeight < END_ROOM;
	}

	#noteEnd() {
		this.#seenId = this.#lastId;
		document.activeElement === this.#newestButton && this.#listNode.focus({ preventScroll: true });
		this.#newestButton.hidden = true;
	}
}
