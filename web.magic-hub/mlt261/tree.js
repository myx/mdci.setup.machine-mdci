// Things that stand inside one another, as a list that folds. See docs/controls.md, "A tree".

import { itemNode } from "./items.js";
import { el } from "./markup.js";
import { syncList } from "./sync-list.js";

export class TreeList {
	#treeNode;
	#openIds;
	#readEntries;
	#topEntries = [];
	#isAllOpen = false;
	#shownRows = [];
	#rowNodes = new Map();
	/** What was read for the branches that are open, `{ entryList, isBusy }` by the ID of the branch. */
	#readBranches = new Map();
	#tabNode = null;

	constructor(treeNode, { label: treeLabel, openIds = new Set(), readEntries = null }) {
		this.#treeNode = treeNode;
		this.#openIds = openIds;
		this.#readEntries = readEntries;
		treeNode.setAttribute("role", "tree");
		treeNode.setAttribute("aria-label", treeLabel);
		treeNode.addEventListener("focusin", ({ target: focusedNode }) => {
			const rowNode = focusedNode.closest("tree-row");
			// a press gives the focus to the box in the row, and the keys work on the row
			if (rowNode === focusedNode) {
				this.#tabNode = rowNode;
				this.#placeTab();
			} else {
				rowNode?.focus({ preventScroll: true });
			}
		});
		treeNode.addEventListener("keydown", (keyEvent) => this.#onKeyDown(keyEvent));
	}

	/** Show these entries, `{ id, name, …, entries, hasEntries }`. With `isAllOpen` every branch at hand is open, and what the person opened is not forgotten. */
	show(topEntries, { isAllOpen = false } = {}) {
		this.#topEntries = topEntries;
		this.#isAllOpen = isAllOpen;
		this.#draw();
	}

	#draw() {
		const shownRows = [], openReads = new Map();
		const addRows = (entryList, rowLevel) => entryList.forEach((entryData, entryIndex) => {
			const isBranch = Boolean(entryData.entries ?? entryData.hasEntries), isOpen = isBranch && (this.#openIds.has(entryData.id) || this.#isAllOpen && Boolean(entryData.entries));
			const branchRead = isOpen && !entryData.entries ? this.#readBranches.get(entryData.id) ?? this.#startRead(entryData) : null;
			shownRows.push({ entryData, rowLevel, rowPlace: entryIndex + 1, rowCount: entryList.length, isBranch, isOpen, isBusy: branchRead?.isBusy });
			branchRead && openReads.set(entryData.id, branchRead);
			isOpen && addRows(entryData.entries ?? branchRead.entryList, rowLevel + 1);
		});
		addRows(this.#topEntries, 1);
		// a folded branch is read again when it opens
		this.#readBranches = openReads;
		this.#shownRows = shownRows;
		syncList(this.#treeNode, shownRows.map(({ entryData }) => entryData), { build: (entryData) => this.#buildRow(entryData) });
		this.#rowNodes = new Map(shownRows.map(({ entryData }) => [entryData.id, this.#rowNodes.get(entryData.id)]));
		for (const { entryData, rowLevel, rowPlace, rowCount, isBranch, isOpen, isBusy } of shownRows) {
			const rowNode = this.#rowNodes.get(entryData.id);
			rowNode.style.setProperty("--lt-level", rowLevel);
			rowNode.setAttribute("aria-level", rowLevel);
			rowNode.setAttribute("aria-posinset", rowPlace);
			rowNode.setAttribute("aria-setsize", rowCount);
			isBranch && rowNode.setAttribute("aria-expanded", isOpen);
			isBusy ? rowNode.firstElementChild.setAttribute("aria-busy", "true") : rowNode.firstElementChild.removeAttribute("aria-busy");
		}
		this.#placeTab();
	}

	#buildRow(entryData) {
		const isBranch = Boolean(entryData.entries ?? entryData.hasEntries), turnBranch = () => this.#turnBranch(entryData.id);
		const tileNode = itemNode({ ...entryData, command: entryData.command ?? (isBranch || entryData.retryId ? "tree-turn" : undefined), isRow: true });
		tileNode.tabIndex = -1;
		if (isBranch) {
			const arrowNode = el("menu-arrow");
			arrowNode.mltClick = turnBranch;
			tileNode.append(arrowNode);
		}
		if (!entryData.command) {
			tileNode.mltClick = isBranch ? turnBranch : entryData.retryId && (() => {
				this.#readBranches.delete(entryData.retryId);
				this.#draw();
			});
		}
		const rowNode = el("tree-row", { role: "treeitem", tabindex: "-1", "aria-selected": entryData.isPressed === undefined ? null : String(entryData.isPressed) }, tileNode);
		this.#rowNodes.set(entryData.id, rowNode);
		return rowNode;
	}

	#turnBranch(branchId) {
		this.#openIds.delete(branchId) || this.#openIds.add(branchId);
		this.#draw();
	}

	#startRead(entryData) {
		const branchRead = { entryList: [], isBusy: true };
		this.#readEntries(entryData).catch((readError) => [{ id: `${entryData.id} failed`, icon: "retry", name: readError.message, retryId: entryData.id }]).then((entryList) => {
			Object.assign(branchRead, { entryList, isBusy: false });
			this.#readBranches.get(entryData.id) === branchRead && this.#draw();
		});
		return branchRead;
	}

	/** Tab comes to one row: that of the last focus, else the chosen one, else the first. */
	#placeTab() {
		const rowNodes = this.#shownRows.map(({ entryData }) => this.#rowNodes.get(entryData.id));
		const tabNode = rowNodes.includes(this.#tabNode) ? this.#tabNode : rowNodes[Math.max(0, this.#shownRows.findIndex(({ entryData }) => entryData.isPressed))];
		rowNodes.forEach((rowNode) => { rowNode.tabIndex = rowNode === tabNode ? 0 : -1; });
	}

	#onKeyDown(keyEvent) {
		const rowIndex = this.#shownRows.findIndex(({ entryData }) => this.#rowNodes.get(entryData.id) === keyEvent.target);
		if (rowIndex < 0 || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey) {
			return;
		}
		const { entryData, rowLevel, isBranch, isOpen } = this.#shownRows[rowIndex], [insideKey, outsideKey] = getComputedStyle(this.#treeNode).direction === "rtl" ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
		let nextIndex = { ArrowDown: rowIndex + 1, ArrowUp: rowIndex - 1, Home: 0, End: this.#shownRows.length - 1 }[keyEvent.key];
		if (keyEvent.key === "Enter" || keyEvent.key === " ") {
			// one that is only read has no button
			keyEvent.target.querySelector(":scope > button")?.click();
		} else if (keyEvent.key === insideKey) {
			isBranch && !isOpen ? this.#turnBranch(entryData.id) : nextIndex = this.#shownRows[rowIndex + 1]?.rowLevel > rowLevel ? rowIndex + 1 : rowIndex;
		} else if (keyEvent.key === outsideKey) {
			isOpen ? this.#turnBranch(entryData.id) : nextIndex = this.#shownRows.findLastIndex((shownRow, shownIndex) => shownIndex < rowIndex && shownRow.rowLevel < rowLevel);
		} else if (nextIndex === undefined) {
			return;
		}
		keyEvent.preventDefault();
		this.#shownRows[nextIndex] && this.#rowNodes.get(this.#shownRows[nextIndex].entryData.id).focus();
	}
}
