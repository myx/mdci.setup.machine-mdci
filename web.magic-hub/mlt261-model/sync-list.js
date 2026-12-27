// A list on screen that follows a list of items, and touches only the rows that changed. See README.

/** What each row was drawn from: `{ rowKey, rowStamp }`. A child with no entry is not a row of a list and is left alone. */
const drawnRows = new WeakMap();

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
		if (document.activeElement === focusedNode) {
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
 * - `stamp(item)` is what the row is drawn from. A row whose stamp is the same is not touched. By default it is the item itself, as a record of the Model.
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
	const oldNodes = new Map();
	for (const childNode of [...listNode.children]) {
		const drawnRow = drawnRows.get(childNode);
		if (drawnRow === undefined) {
			continue;
		}
		if (wantedKeys.has(drawnRow.rowKey)) {
			oldNodes.set(drawnRow.rowKey, childNode);
		} else {
			childNode.remove();
		}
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
		if (rowNode === undefined) {
			rowNode = buildRow(itemData);
		} else if (drawnRows.get(rowNode).rowStamp !== rowStamp) {
			if (updateRow === null) {
				const newNode = buildRow(itemData);
				drawnRows.set(newNode, { rowKey, rowStamp });
				rowNode.replaceWith(newNode);
				expectedNode = rowNode === expectedNode ? newNode : expectedNode;
				rowNode = newNode;
			} else {
				updateRow(rowNode, itemData);
			}
		}
		drawnRows.set(rowNode, { rowKey, rowStamp });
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
}
