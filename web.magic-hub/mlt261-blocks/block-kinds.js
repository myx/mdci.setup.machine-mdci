// The kinds of block a result is made of. Each function gets the block, its path and the tools of the application, and gives an element.

import { el } from "../mlt261/markup.js";
import { valueNode } from "../mlt261/values.js";
import { markdownNodes } from "./markdown.js";

let choiceNumber = 0;

const fieldLabel = (fieldData) => fieldData.label ?? fieldData.name;

/** What stands in the place of a value: a block of its own where the value has a `kind`, which in a map is a name like any other, a table for the rows of a field, or the value as its field writes it. */
function placedNode(shownValue, fieldData, valuePath, blockTools) {
	return shownValue?.kind && fieldData.kind !== "map" ? blockNode(shownValue, valuePath, blockTools)
		: fieldData.kind === "rows" ? blockNode({ kind: "table", columns: fieldData.fields, rows: (shownValue ?? []).map((rowValues) => ({ cells: rowValues })) }, valuePath, blockTools)
		: valueNode(shownValue, fieldData);
}

export const BLOCK_KINDS = {
	text: (blockData) => el("p", { "data-level": blockData.level }, blockData.text),

	message: (blockData, blockPath, blockTools) => [el("p", { "data-level": blockData.level, role: "status" }, blockData.text),
		blockData.detail?.kind ? blockNode(blockData.detail, `${blockPath}/detail`, blockTools) : blockData.detail && el("p", null, blockData.detail)],

	markdown: (blockData) => markdownNodes(blockData.text),

	/** A field is a pair of name and value, or a declaration as a form takes it, with its value in `values`. */
	record: (blockData, blockPath, blockTools) => el("dl", null, ...blockData.fields.map((fieldEntry, fieldIndex) => {
		const [fieldData, fieldValue] = Array.isArray(fieldEntry) ? [{ label: fieldEntry[0] }, fieldEntry[1]] : [fieldEntry, blockData.values?.[fieldEntry.name] ?? fieldEntry.value];
		const valueContent = !fieldData.hidden && placedNode(fieldValue, fieldData, `${blockPath}/${fieldIndex}`, blockTools);
		return !fieldData.hidden && (valueContent || !fieldValue?.kind) && [el("dt", null, fieldLabel(fieldData)), el("dd", null, valueContent)];
	})),

	/** A column is a name, or a declaration as a form takes it. A row is a list of cells, or `{ cells, menu }`, where `cells` may name the columns. */
	table(blockData, blockPath, blockTools) {
		const menuNodes = blockData.rows.map((tableRow, rowIndex) => (tableRow.menu?.length ? blockTools.menuNode(`${blockPath}/${rowIndex}`, tableRow) : null)), hasMenus = menuNodes.some(Boolean), columnList = blockData.columns?.map((columnData) => typeof columnData === "object" ? columnData : { label: columnData });
		const drawCell = (cellValue, columnData, cellPath) => !columnData.hidden && el("td", { "data-column": fieldLabel(columnData), "data-kind": columnData.kind }, placedNode(cellValue, columnData, cellPath, blockTools));
		return el("block-table", null, el("table", null,
			columnList && el("thead", null, el("tr", null, ...columnList.map((columnData) => !columnData.hidden && el("th", { "data-kind": columnData.kind }, fieldLabel(columnData))), hasMenus && el("th"))),
			el("tbody", null, ...blockData.rows.map((tableRow, rowIndex) => {
				const rowCells = tableRow.cells ?? tableRow, cellValues = Array.isArray(rowCells) ? rowCells : columnList.map((columnData) => rowCells[columnData.name]);
				return el("tr", null,
					...cellValues.map((cellValue, cellIndex) => drawCell(cellValue, columnList?.[cellIndex] ?? {}, `${blockPath}/${rowIndex}/${cellIndex}`)),
					hasMenus && el("td", { class: "row-menu" }, menuNodes[rowIndex]));
			}))));
	},

	menu(blockData, blockPath, blockTools) {
		const itemNodes = blockData.items.map((menuItem, itemIndex) => blockTools.itemNode(menuItem, `${blockPath}/${itemIndex}`));
		return itemNodes.some(Boolean) ? el("block-items", null, ...itemNodes) : null;
	},

	/** With no name it does not fold. */
	form(blockData, blockPath, blockTools) {
		const formNode = blockTools.formNode(blockData, blockPath);
		return formNode && blockData.name ? el("details", { open: !blockData.isFolded }, el("summary", null, blockData.name), formNode) : formNode;
	},

	/** Several offers, each a block. The browser closes the open one as a person opens another. */
	select(blockData, blockPath, blockTools) {
		choiceNumber += 1;
		const detailName = `mlt-select-${choiceNumber}`, offerNodes = blockData.options.map((offerData, offerIndex) => {
			const innerNode = blockNode(offerData.block, `${blockPath}/${offerIndex}`, blockTools);
			return innerNode && el("details", { name: detailName, open: offerData.isOpen }, el("summary", null, offerData.name), innerNode);
		});
		return offerNodes.some(Boolean) ? offerNodes : null;
	},

	figures: (blockData) => el("dl", null, ...blockData.items.map((figureData) => el("div", { "data-state": figureData.state },
		el("dt", null, figureData.name), el("dd", null, valueNode(figureData.value, figureData)), figureData.note && el("dd", { class: "note" }, figureData.note)))),

	/** One measure over several names, from zero up. The value stands beside each bar, so the chart is its own table. */
	chart(blockData) {
		const greatestValue = Math.max(...blockData.items.map((barData) => barData.value));
		return el("table", null, el("tbody", null, ...blockData.items.map((barData) => el("tr", null,
			el("th", { scope: "row" }, barData.name),
			el("td", null, el("chart-bar", { style: { "inline-size": `${greatestValue > 0 ? barData.value / greatestValue * 100 : 0}%` } })),
			el("td", null, barData.label ?? valueNode(barData.value, barData))))));
	}
};

/** One block on screen: the drawing of the application for its `id`, then for its kind, then the one here. A kind nobody knows shows the text it carries, so a newer service stays readable. Null where the drawing gives null. */
export function blockNode(blockData, blockPath, blockTools) {
	const { byId = {}, byKind } = blockTools.drawings ?? {}, kindTable = { ...BLOCK_KINDS, ...byKind };
	const drawNode = Object.hasOwn(byId, blockData.id) ? byId[blockData.id] : Object.hasOwn(kindTable, blockData.kind) ? kindTable[blockData.kind] : BLOCK_KINDS.text;
	const drawnContent = drawNode(blockData, blockPath, blockTools);
	return drawnContent && el("view-block", { "data-kind": blockData.kind, "data-id": blockData.id }, blockData.title && el("h2", null, blockData.title), drawnContent);
}
