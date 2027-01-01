// A list whose rows are chosen and put in order by a person. See docs/controls.md, "Rows chosen and put in order".

import { buttonNode } from "./buttons.js";
import { dragNode } from "./drag.js";
import { itemNode } from "./items.js";
import { el, replaceChildren, setText } from "./markup.js";
import { syncList } from "./sync-list.js";

/** The IDs with one of them before another, or last where that one is null or not there. */
function placeBefore(idList, movedId, beforeId) {
	if (!idList.includes(movedId)) {
		return idList;
	}
	const placedIds = idList.filter((listedId) => listedId !== movedId), beforeIndex = placedIds.indexOf(beforeId);
	placedIds.splice(beforeIndex < 0 ? placedIds.length : beforeIndex, 0, movedId);
	return placedIds;
}

export class ItemList {
	#moveItem;
	#actNodes;
	#itemById = new Map();
	#orderedIds = [];
	/** Before which item each one goes while its move is not answered. */
	#wantedPlaces = new Map();
	/** Why the last move of an item was refused. */
	#refusalTexts = new Map();
	#pickedIds = new Set();
	#pickedStamp = "[]";
	#rowsNode = el("index-list");
	#placeNode = el("item-place", { role: "status" });
	#pickedCount = el("picked-count");
	#pickedActs = el("picked-acts");
	#pickedBar = el("picked-bar", { hidden: true }, this.#pickedCount, this.#pickedActs);
	#allBox = el("input", { type: "checkbox" });
	#buildRow;

	/** The list comes into `hostNode`. `actNodes(items)` gives the buttons for the chosen ones, `moveItem(item, beforeId)` moves one, and `menuNode(item)` is a button for the menu of one. */
	constructor(hostNode, { label: listLabel, actNodes = null, moveItem = null, menuNode = null }) {
		this.#moveItem = moveItem;
		this.#actNodes = actNodes;
		this.#buildRow = (itemData) => el("item-row", { "data-item": itemData.id },
			actNodes && el("label", { class: "row-pick" }, el("input", { type: "checkbox", "aria-label": itemData.name })), itemNode({ ...itemData, isRow: true }),
			(moveItem || menuNode) && el("item-bar", null, menuNode?.(itemData), ...moveItem ? [["move-earlier", "Shift+ArrowUp Shift+Home"], ["move-later", "Shift+ArrowDown Shift+End"]].map(([buttonName, keyNames]) => {
				const moveButton = buttonNode(buttonName, null, { look: "command" });
				moveButton.setAttribute("aria-keyshortcuts", keyNames);
				return moveButton;
			}) : [], moveItem && el("drag-handle", { "data-i": "drag", "aria-hidden": "true" })));
		const clearButton = buttonNode("clear", null);
		clearButton.addEventListener("click", () => this.unpick());
		this.#pickedBar.append(clearButton);
		this.#allBox.addEventListener("change", () => {
			this.#pickedIds = new Set(this.#allBox.checked ? this.#orderedIds : []);
			this.#showPicked();
		});
		this.#rowsNode.addEventListener("change", ({ target: pickBox }) => {
			if (pickBox.matches(".row-pick > input")) {
				this.#pickedIds[pickBox.checked ? "add" : "delete"](pickBox.closest("item-row").dataset.item);
				this.#showPicked();
			}
		});
		moveItem && this.#listenMoves();
		hostNode.append(el("item-list", { role: "group", "aria-label": listLabel }, actNodes && el("label", { class: "pick-all" }, this.#allBox), actNodes && this.#pickedBar, this.#rowsNode, this.#placeNode));
	}

	/** The items a person chose, in the order they stand. */
	get pickedItems() {
		return this.#shownIds().filter((itemId) => this.#pickedIds.has(itemId)).map((itemId) => this.#itemById.get(itemId));
	}

	unpick() {
		this.#pickedIds.clear();
		this.#showPicked();
	}

	/** Shows these items in the order given. One whose move is not answered stays where it goes. */
	show(itemList) {
		this.#itemById = new Map(itemList.map((itemData) => [itemData.id, itemData]));
		this.#orderedIds = [...this.#itemById.keys()];
		this.#draw();
	}

	#listenMoves() {
		this.#rowsNode.addEventListener("click", ({ target: clickedNode }) => {
			const moveButton = clickedNode.closest(".button-move-earlier, .button-move-later");
			if (moveButton) {
				const { item: itemId } = moveButton.closest("item-row").dataset;
				this.#startMove(itemId, this.#shownIds().indexOf(itemId) + (moveButton.classList.contains("button-move-later") ? 1 : -1));
			}
		});
		this.#rowsNode.addEventListener("keydown", (keyEvent) => {
			const itemId = keyEvent.target.closest("item-row")?.dataset.item, shownIds = this.#shownIds(), ownIndex = shownIds.indexOf(itemId);
			const wantedIndex = keyEvent.shiftKey && { ArrowUp: ownIndex - 1, ArrowDown: ownIndex + 1, Home: 0, End: shownIds.length - 1 }[keyEvent.key];
			if (ownIndex >= 0 && typeof wantedIndex === "number") {
				keyEvent.preventDefault();
				this.#startMove(itemId, wantedIndex);
			}
		});
		this.#rowsNode.addEventListener("pointerdown", (pressEvent) => {
			const draggedRow = pressEvent.button === 0 && pressEvent.target.closest("drag-handle")?.closest("item-row");
			draggedRow && dragNode(pressEvent, draggedRow, {
				findTarget: (pointedNode) => {
					const pointedRow = pointedNode.closest("item-row:not([inert])");
					return pointedRow?.parentNode === this.#rowsNode && pointedRow !== draggedRow ? pointedRow : null;
				},
				// it takes the place of the other, which gives way to the side that it came from
				markOf: (targetRow) => draggedRow.compareDocumentPosition(targetRow) & Node.DOCUMENT_POSITION_FOLLOWING ? "drop-after" : "drop-before",
				dropOn: (targetRow) => this.#startMove(draggedRow.dataset.item, this.#shownIds().indexOf(targetRow.dataset.item))
			});
		});
	}

	#shownIds() {
		return [...this.#wantedPlaces].reduce((idList, [movedId, beforeId]) => placeBefore(idList, movedId, beforeId), this.#orderedIds);
	}

	/** A place that is wanted while the move before is not answered is asked for after that answer. */
	async #startMove(itemId, placeIndex) {
		const shownIds = this.#shownIds();
		if (placeIndex < 0 || placeIndex >= shownIds.length || shownIds[placeIndex] === itemId) {
			return;
		}
		const isAsked = this.#wantedPlaces.delete(itemId);
		this.#refusalTexts.delete(itemId);
		this.#wantedPlaces.set(itemId, shownIds.filter((shownId) => shownId !== itemId)[placeIndex] ?? null);
		this.#draw();
		setText(this.#placeNode, `${placeIndex + 1} / ${shownIds.length}`);
		if (isAsked) {
			return;
		}
		try {
			for (let sentId; sentId !== this.#wantedPlaces.get(itemId);) {
				sentId = this.#wantedPlaces.get(itemId);
				if (await this.#moveItem(this.#itemById.get(itemId), sentId) === false) {
					break;
				}
				this.#orderedIds = placeBefore(this.#orderedIds, itemId, sentId);
			}
		} catch (moveError) {
			this.#refusalTexts.set(itemId, moveError.detail ?? moveError.message);
		}
		this.#wantedPlaces.delete(itemId);
		this.#draw();
	}

	#draw() {
		const shownIds = this.#shownIds();
		syncList(this.#rowsNode, shownIds.map((itemId) => this.#itemById.get(itemId)), { stamp: JSON.stringify, build: this.#buildRow });
		for (const rowNode of this.#rowsNode.querySelectorAll(":scope > item-row:not([inert])")) {
			const { item: itemId } = rowNode.dataset, refusalNode = rowNode.querySelector(":scope > item-refusal"), refusalText = this.#refusalTexts.get(itemId);
			this.#wantedPlaces.has(itemId) ? rowNode.setAttribute("aria-busy", "true") : rowNode.removeAttribute("aria-busy");
			if (refusalNode?.textContent !== refusalText) {
				refusalNode?.remove();
				refusalText && rowNode.append(el("item-refusal", { role: "alert" }, refusalText));
			}
			for (const [buttonName, endId] of this.#moveItem ? [["earlier", shownIds[0]], ["later", shownIds.at(-1)]] : []) {
				const moveButton = rowNode.querySelector(`.button-move-${buttonName}`);
				itemId === endId ? moveButton.setAttribute("aria-disabled", "true") : moveButton.removeAttribute("aria-disabled");
			}
		}
		// an act never reaches an item that is gone
		this.#pickedIds = new Set(this.#orderedIds.filter((itemId) => this.#pickedIds.has(itemId)));
		this.#showPicked();
	}

	#showPicked() {
		if (!this.#actNodes) {
			return;
		}
		for (const rowNode of this.#rowsNode.querySelectorAll(":scope > item-row:not([inert])")) {
			const isPicked = this.#pickedIds.has(rowNode.dataset.item);
			rowNode.classList.toggle("picked", isPicked);
			rowNode.querySelector(".row-pick > input").checked = isPicked;
		}
		const { pickedItems } = this, pickedStamp = JSON.stringify(pickedItems);
		this.#allBox.checked = pickedItems.length > 0 && pickedItems.length === this.#orderedIds.length;
		this.#allBox.indeterminate = pickedItems.length > 0 && !this.#allBox.checked;
		pickedItems.length === 0 && this.#pickedBar.contains(document.activeElement) && this.#allBox.focus();
		this.#pickedBar.hidden = pickedItems.length === 0;
		// the buttons keep their focus while nothing that they act on changed
		if (pickedStamp !== this.#pickedStamp) {
			this.#pickedStamp = pickedStamp;
			setText(this.#pickedCount, pickedItems.length);
			replaceChildren(this.#pickedActs, ...pickedItems.length > 0 ? this.#actNodes(pickedItems) : []);
		}
	}
}
