// A list on screen that follows a list of items, and touches only the rows that changed. See docs/controls.md, "A list that follows its data".

import { moveNode } from "./motion.js";

/** What each row was drawn from: `{ rowKey, rowStamp, rowLanguage }`. A child with no entry is not a row of a list and is left alone. */
const drawnRows = new WeakMap();

/** The lists that were drawn before. What comes into one the first time does not move. */
const drawnLists = new WeakSet();

/** With more rows than this at once, none moves. */
const MOVING_ROWS = 20;

/** Remember the focused element of a list. The function returned gives the focus back where it was lost. A field keeps its own selection. */
function holdFocus(listNode) {
	const focusedNode = document.activeElement;
	if (focusedNode === null || focusedNode === listNode || !listNode.contains(focusedNode)) {
		return () => {};
	}
	let rowNode = focusedNode;
	while (rowNode.parentNode !== listNode) {
		rowNode = rowNode.parentNode;
	}
	const rowKey = drawnRows.get(rowNode)?.rowKey;
	const nodeIndex = [rowNode, ...rowNode.querySelectorAll("*")].indexOf(focusedNode);
	return () => {
		// a list inside a row has given its own focus back already
		if (document.activeElement !== listNode && listNode.contains(document.activeElement)) {
			return;
		}
		let returnNode = focusedNode;
		if (!focusedNode.isConnected) {
			const newRow = [...listNode.children].find((childNode) => drawnRows.has(childNode) && drawnRows.get(childNode).rowKey === rowKey);
			returnNode = newRow && [newRow, ...newRow.querySelectorAll("*")][nodeIndex];
		}
		returnNode?.focus({ preventScroll: true });
	};
}

/**
 * Make the rows of `listNode` match `itemList`, in its order.
 *
 * - `key(item)` names a row. By default it is `item.id`.
 * - `stamp(item)` is what the row is drawn from. A row whose stamp is the same is not touched, unless the page has another language now. By default it is the item itself, as a record of the Model.
 * - `build(item)` returns the element of a row.
 * - `update(rowNode, item)` changes a row in place. Without it a changed row is built again, and what was typed in it is lost.
 */
export function syncList(listNode, itemList, { key: keyOf = (itemData) => itemData.id, stamp: stampOf = (itemData) => itemData, build: buildRow, update: updateRow = null }) {
	const wantedKeys = new Set();
	for (const itemData of itemList) {
		const rowKey = keyOf(itemData);
		if (wantedKeys.has(rowKey)) {
			throw new Error(`mlt: two rows of one list have the key '${rowKey}'`);
		}
		wantedKeys.add(rowKey);
	}
	const returnFocus = holdFocus(listNode);
	const oldNodes = new Map(), goneNodes = [], newNodes = [], changedNodes = [], rowLanguage = document.documentElement.lang;
	for (const childNode of [...listNode.children]) {
		const drawnRow = drawnRows.get(childNode);
		if (drawnRow === undefined) {
			continue;
		}
		if (wantedKeys.has(drawnRow.rowKey)) {
			oldNodes.set(drawnRow.rowKey, childNode);
		} else {
			goneNodes.push(childNode);
		}
	}
	const isMoving = drawnLists.has(listNode) && goneNodes.length + itemList.length - oldNodes.size <= MOVING_ROWS;
	drawnLists.add(listNode);
	for (const goneNode of goneNodes) {
		// it is no row any more, and leaves when its motion is over
		drawnRows.delete(goneNode);
		goneNode.inert = true;
		isMoving ? moveNode(goneNode, "ui-row-out", () => goneNode.remove()) : goneNode.remove();
	}
	const nextRow = (fromNode) => {
		let foundNode = fromNode;
		while (foundNode !== null && !drawnRows.has(foundNode)) {
			foundNode = foundNode.nextElementSibling;
		}
		return foundNode;
	};
	let expectedNode = nextRow(listNode.firstElementChild);
	for (const itemData of itemList) {
		const rowKey = keyOf(itemData);
		const rowStamp = stampOf(itemData);
		let rowNode = oldNodes.get(rowKey);
		const drawnRow = drawnRows.get(rowNode);
		if (rowNode === undefined) {
			rowNode = buildRow(itemData);
			newNodes.push(rowNode);
		} else if (drawnRow.rowStamp !== rowStamp || drawnRow.rowLanguage !== rowLanguage) {
			if (updateRow === null) {
				const newNode = buildRow(itemData);
				drawnRows.set(newNode, { rowKey, rowStamp, rowLanguage });
				rowNode.replaceWith(newNode);
				expectedNode = rowNode === expectedNode ? newNode : expectedNode;
				rowNode = newNode;
			} else {
				updateRow(rowNode, itemData);
			}
			drawnRow.rowStamp !== rowStamp && changedNodes.push(rowNode);
		}
		drawnRows.set(rowNode, { rowKey, rowStamp, rowLanguage });
		if (rowNode === expectedNode) {
			expectedNode = nextRow(rowNode.nextElementSibling);
		} else if (rowNode.parentNode === listNode && typeof listNode.moveBefore === "function") {
			// moves the row whole: its focus, its scroll and its animations stay
			listNode.moveBefore(rowNode, expectedNode);
		} else {
			listNode.insertBefore(rowNode, expectedNode);
		}
	}
	returnFocus();
	isMoving && newNodes.forEach((newNode) => moveNode(newNode, "ui-row-in"));
	changedNodes.length <= MOVING_ROWS && changedNodes.forEach((changedNode) => moveNode(changedNode, "ui-row-light"));
}
