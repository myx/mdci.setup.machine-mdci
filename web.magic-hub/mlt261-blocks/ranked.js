// The greatest few of a kind, each with its figure and a bar behind it, and the Rest. See docs/ranked.md.

import { el } from "../mlt261/markup.js";
import { valueNode } from "../mlt261/values.js";
import { chartFigures } from "./chart-figures.js";
import { roundPlace } from "./chart-forms.js";
import { rowName } from "./chart-view.js";

/** So many members of the Rest are listed. */
const MOST_LISTED = 100;

/** The rows in their order: the named ones by size, the Rest, and those not known. */
function readyRows({ items: itemList, leftOut: leftOutItems, measure: { addsUp: addsWhen = "always" } = {}, maxNamed }) {
	const wrongItem = itemList.find(({ value: itemFigure }) => itemFigure !== null && !(Number.isFinite(itemFigure) && itemFigure >= 0));
	if (wrongItem) {
		throw new TypeError(`The value of ${wrongItem.id} is a number from zero up, or null`);
	}
	const knownItems = itemList.filter(({ value: itemFigure }) => itemFigure !== null), unknownRows = itemList.filter(({ value: itemFigure }) => itemFigure === null).map(({ id: itemId, name: itemName }) => ({ rowId: itemId, shownName: itemName, figures: [null] }));
	const { sourceRows } = knownItems.length === 0 && !leftOutItems ? { sourceRows: [] } : chartFigures({
		measure: { addsUp: addsWhen }, categories: [{ id: "now" }], sources: knownItems.map(({ id: itemId, name: itemName, value: itemFigure }) => ({ id: itemId, name: itemName, values: [itemFigure] })),
		leftOut: leftOutItems && { sources: { count: leftOutItems.count, values: [leftOutItems.value ?? null] } }, maxNamed
	});
	return [...sourceRows, ...unknownRows];
}

/** The block `ranked`. `menuNodeOf(itemId, menuItems)` gives the commands of one row. */
export function rankedNode(givenData, menuNodeOf) {
	const listNode = el("ranked-list", { role: "list" }), drawnRows = new Map();
	listNode.mltUpdate = (blockData) => {
		try {
			const shownRows = readyRows(blockData), rowMeasure = { kind: "number", ...blockData.measure }, menuById = new Map(blockData.items.map(({ id: itemId, menu: menuItems }) => [itemId, menuItems]));
			const greatestFigure = shownRows.reduce((greatestSoFar, { figures: [rowFigure] }) => Math.max(greatestSoFar, rowFigure ?? 0), 0), focusedNode = listNode.contains(document.activeElement) && document.activeElement;
			const rowNodes = shownRows.map(({ memberRows, figures: [rowFigure], ...rowFacts }) => {
				// the Rest has no ID, and a service may give any text as one
				const rowKey = rowFacts.isRest ? null : rowFacts.rowId, menuItems = menuById.get(rowKey), menuText = JSON.stringify(menuItems), drawnRow = drawnRows.get(rowKey);
				const menuNode = drawnRow && drawnRow.menuText === menuText ? drawnRow.menuNode : menuItems && menuNodeOf(rowKey, menuItems), barNode = drawnRow?.barNode ?? el("i");
				const rowNode = drawnRow?.rowNode ?? el("ranked-row", { role: "listitem", onClick: ({ target: pressedNode }) => {
					pressedNode.closest("button, a, details") || drawnRows.get(rowKey).menuNode?.querySelector("button, a")?.click();
				} }, barNode);
				drawnRows.set(rowKey, { rowNode, barNode, menuNode, menuText });
				barNode.style.inlineSize = rowFigure === null ? "" : `${roundPlace(rowFigure / (greatestFigure || 1) * 100)}%`;
				rowNode.classList.toggle("has-press", Boolean(menuNode));
				const isOpen = rowNode.querySelector("details")?.open;
				[...rowNode.children].forEach((partNode) => { partNode !== barNode && partNode !== menuNode && partNode.remove(); });
				barNode.after(...[
					rowName(rowFacts), el("b", null, rowFigure === null ? "–" : valueNode(rowFigure, rowMeasure)),
					memberRows?.length > 0 && el("details", { open: isOpen }, el("summary", { class: "more-items" }), el("rest-parts", { role: "list" }, ...memberRows.slice(0, MOST_LISTED).map(({ figures: [memberFigure], ...memberFacts }) => el("div", { role: "listitem" }, rowName(memberFacts), el("b", null, valueNode(memberFigure, rowMeasure))))))
				].filter(Boolean));
				menuNode && menuNode.parentNode !== rowNode && rowNode.append(menuNode);
				return rowNode;
			});
			listNode.replaceChildren(...rowNodes);
			const shownNodes = new Set(rowNodes);
			[...drawnRows].forEach(([rowKey, { rowNode }]) => { shownNodes.has(rowNode) || drawnRows.delete(rowKey); });
			// a row that moves loses the focus for a moment
			focusedNode && focusedNode !== document.activeElement && focusedNode.isConnected && focusedNode.focus({ preventScroll: true });
		} catch (rankedError) {
			listNode.replaceChildren(el("p", { role: "alert" }, rankedError.message));
		}
		return true;
	};
	listNode.mltUpdate(givenData);
	return listNode;
}
