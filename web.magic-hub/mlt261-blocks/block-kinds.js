// The kinds of block a result is made of. Each function gets the block, its path and the tools of the application, and gives an element.

import { copyNode } from "../mlt261/copy.js";
import { el } from "../mlt261/markup.js";
import { linkNode, valueNode } from "../mlt261/values.js";
import { markdownNodes } from "./markdown.js";

// a detail in words longer than this folds by itself
const DETAIL_LENGTH = 300;

let choiceNumber = 0, tabsNumber = 0;

const fieldLabel = (fieldData) => fieldData.shortLabel ?? fieldData.label ?? fieldData.name;
/** The whole name as a hint, where a short one stands. */
const labelTitle = (fieldData) => fieldData.shortLabel && (fieldData.label ?? fieldData.name);

/** What stands in the place of a value: a block of its own where the value has a `kind`, which in a map is a name like any other, a table for the rows of a field, or the value as its field writes it. That one is a link where another field holds its address. */
function placedNode(shownValue, fieldData, valuePath, blockTools, linkAddress) {
	return shownValue?.kind && fieldData.kind !== "map" ? blockNode(shownValue, valuePath, blockTools)
		: fieldData.kind === "rows" ? blockNode({ kind: "table", columns: fieldData.fields, rows: (shownValue ?? []).map((rowValues) => ({ cells: rowValues })) }, valuePath, blockTools)
		: linkAddress ? linkNode(linkAddress, valueNode(shownValue ?? linkAddress, fieldData))
		: valueNode(shownValue, fieldData);
}

/** The buttons of a menu or of a bar, with those marked `isMore` folded. Null where the application gives none. */
function itemsNode(itemList, listPath, blockTools) {
	const shownNodes = [], foldedNodes = [];
	itemList.forEach((menuItem, itemIndex) => {
		const itemNode = blockTools.itemNode(menuItem, `${listPath}/${itemIndex}`);
		if (itemNode) {
			(menuItem.isMore ? foldedNodes : shownNodes).push(itemNode);
		}
	});
	return shownNodes.length + foldedNodes.length > 0 ? el("block-items", null, ...shownNodes,
		foldedNodes.length > 0 && el("details", null, el("summary", { class: "more-items" }), el("block-items", null, ...foldedNodes))) : null;
}

export const BLOCK_KINDS = {
	text: (blockData) => el("p", { "data-level": blockData.level }, blockData.text),

	message(blockData, blockPath, blockTools) {
		const detailNode = blockData.detail?.kind ? blockNode(blockData.detail, `${blockPath}/detail`, blockTools) : blockData.detail && el("p", null, blockData.detail);
		return [el("p", { "data-level": blockData.level, role: "status" },
			(blockData.icon || blockData.reason || blockData.code) && el("message-head", { "data-icon": blockData.icon }, blockData.reason && el("b", null, blockData.reason), blockData.code && el("code", null, blockData.code)),
			blockData.text),
		detailNode && (blockData.isFolded ?? blockData.detail.length > DETAIL_LENGTH) ? el("details", null, el("summary", { class: "more-detail" }), detailNode) : detailNode];
	},

	markdown: (blockData) => markdownNodes(blockData.text),

	/** A field is a pair of name and value, or a declaration as a form takes it, with its value in `values`. One with `isExtra` stands folded, after the others. */
	record(blockData, blockPath, blockTools) {
		const shownNodes = [], extraNodes = [];
		blockData.fields.forEach((fieldEntry, fieldIndex) => {
			const [fieldData, fieldValue] = Array.isArray(fieldEntry) ? [{ label: fieldEntry[0] }, fieldEntry[1]] : [fieldEntry, blockData.values?.[fieldEntry.name] ?? fieldEntry.value];
			const valueContent = !fieldData.hidden && placedNode(fieldValue, fieldData, `${blockPath}/${fieldIndex}`, blockTools, fieldData.addressFrom && blockData.values?.[fieldData.addressFrom]);
			if (!fieldData.hidden && (valueContent || !fieldValue?.kind)) {
				(fieldData.isExtra ? extraNodes : shownNodes).push(
					el("dt", { "data-icon": fieldData.icon, title: labelTitle(fieldData), class: fieldData.isMarked && "marked" }, fieldLabel(fieldData)),
					el("dd", null, valueContent, fieldData.hint && el("small", null, fieldData.hint)));
			}
		});
		return [el("dl", null, ...shownNodes), extraNodes.length > 0 && el("details", null, el("summary", { class: "all-fields" }), el("dl", null, ...extraNodes))];
	},

	/** With `hasCopy` the address itself is shown, beside the button that copies it. */
	link: (blockData) => [blockData.hasCopy ? [blockData.name && el("b", { "data-icon": blockData.icon }, blockData.name), copyNode(blockData.address)] : valueNode(blockData, { kind: "link" }),
		blockData.hint && el("small", null, blockData.hint)],

	/** One value alone, as a field writes it. */
	value: (blockData, blockPath, blockTools) => el("block-value", null, placedNode(blockData.value, blockData.field ?? {}, `${blockPath}/value`, blockTools)),

	/** An item is a value or a block of its own. */
	list: (blockData, blockPath, blockTools) => el(blockData.isNumbered ? "ol" : "ul", null, ...blockData.items.map((listItem, itemIndex) => {
		const itemContent = placedNode(listItem, {}, `${blockPath}/${itemIndex}`, blockTools);
		return itemContent && el("li", null, itemContent);
	})),

	/** A column is a name, or a declaration as a form takes it. A row is a list of cells, or `{ cells, menu }`, where `cells` may name the columns. */
	table(blockData, blockPath, blockTools) {
		const menuNodes = blockData.rows.map((tableRow, rowIndex) => (tableRow.menu?.length ? blockTools.menuNode(`${blockPath}/${rowIndex}`, tableRow) : null)), hasMenus = menuNodes.some(Boolean), columnList = blockData.columns?.map((columnData) => typeof columnData === "object" ? columnData : { label: columnData });
		// where the address of a column stands in its row
		const addressPlaces = columnList?.map((columnData) => columnData.addressFrom ? columnList.findIndex((otherColumn) => otherColumn.name === columnData.addressFrom) : -1);
		const drawCell = (cellValue, columnData, cellPath, linkAddress) => !columnData.hidden && el("td", { "data-column": fieldLabel(columnData), "data-kind": columnData.kind }, placedNode(cellValue, columnData, cellPath, blockTools, linkAddress));
		return el("block-table", null, el("table", null,
			columnList && el("thead", null, el("tr", null, ...columnList.map((columnData) => !columnData.hidden && el("th", { "data-kind": columnData.kind, title: labelTitle(columnData) }, fieldLabel(columnData))), hasMenus && el("th"))),
			el("tbody", null, ...blockData.rows.map((tableRow, rowIndex) => {
				const rowCells = tableRow.cells ?? tableRow, cellValues = Array.isArray(rowCells) ? rowCells : columnList.map((columnData) => rowCells[columnData.name]);
				return el("tr", null,
					...cellValues.map((cellValue, cellIndex) => drawCell(cellValue, columnList?.[cellIndex] ?? {}, `${blockPath}/${rowIndex}/${cellIndex}`, cellValues[addressPlaces?.[cellIndex]])),
					hasMenus && el("td", { class: "row-menu" }, menuNodes[rowIndex]));
			}))));
	},

	menu: (blockData, blockPath, blockTools) => itemsNode(blockData.items, blockPath, blockTools),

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

	/** Pages behind tabs, one shown. A page holds a block, or an `address` that is read when the page is first opened, and again after a failure. */
	tabs(blockData, blockPath, blockTools) {
		tabsNumber += 1;
		const tabPages = [];
		blockData.pages.forEach((pageData, pageIndex) => {
			const innerNode = !pageData.address && blockNode(pageData.block, `${blockPath}/${pageIndex}`, blockTools), tabId = `mlt-tab-${tabsNumber}-${pageIndex}`;
			if (innerNode || (pageData.address && blockTools.readBlocks)) {
				tabPages.push({
					pageData, isRead: !pageData.address,
					tabNode: el("button", { type: "button", role: "tab", id: tabId, "aria-controls": `${tabId}-page`, "data-icon": pageData.icon }, pageData.name),
					pageNode: el("tab-page", { role: "tabpanel", id: `${tabId}-page`, "aria-labelledby": tabId, tabindex: "0" }, innerNode)
				});
			}
		});
		if (tabPages.length === 0) {
			return null;
		}
		const openPage = async (openedPage) => {
			for (const { tabNode, pageNode } of tabPages) {
				const isOpened = tabNode === openedPage.tabNode;
				tabNode.setAttribute("aria-selected", isOpened);
				tabNode.tabIndex = isOpened ? 0 : -1;
				pageNode.hidden = !isOpened;
			}
			if (!openedPage.isRead) {
				openedPage.isRead = true;
				openedPage.pageNode.setAttribute("aria-busy", "true");
				try {
					openedPage.pageNode.replaceChildren(...(await blockTools.readBlocks(openedPage.pageData.address, openedPage.pageData.values ?? {})).filter(Boolean));
				} catch (readError) {
					openedPage.isRead = false;
					openedPage.pageNode.replaceChildren(el("p", { role: "alert" }, readError.message));
				}
				openedPage.pageNode.removeAttribute("aria-busy");
			}
		};
		const tabList = el("tab-list", {
			role: "tablist",
			onClick: ({ target }) => {
				const pressedPage = tabPages.find(({ tabNode }) => tabNode.contains(target));
				if (pressedPage) {
					pressedPage.tabNode.focus();
					openPage(pressedPage);
				}
			},
			onKeydown(keyEvent) {
				const openIndex = tabPages.findIndex(({ tabNode }) => tabNode === keyEvent.target), stepForward = getComputedStyle(tabList).direction === "rtl" ? -1 : 1;
				const nextIndex = { ArrowRight: openIndex + stepForward, ArrowLeft: openIndex - stepForward, Home: 0, End: tabPages.length - 1 }[keyEvent.key];
				if (nextIndex !== undefined) {
					keyEvent.preventDefault();
					const nextPage = tabPages[(nextIndex + tabPages.length) % tabPages.length];
					nextPage.tabNode.focus();
					openPage(nextPage);
				}
			}
		}, ...tabPages.map(({ tabNode }) => tabNode));
		openPage(tabPages.find(({ pageData }) => pageData.isOpen) ?? tabPages[0]);
		return [tabList, ...tabPages.map(({ pageNode }) => pageNode)];
	},

	/** Blocks side by side, `columnCount` at most. The width of the place decides how many stand in a row. */
	columns(blockData, blockPath, blockTools) {
		const innerNodes = blockData.blocks.map((innerBlock, blockIndex) => blockNode(innerBlock, `${blockPath}/${blockIndex}`, blockTools)).filter(Boolean);
		return innerNodes.length > 0 ? el("block-columns", { style: { "--lt-columns": blockData.columnCount ?? 2 } }, ...innerNodes) : null;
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

/** Adds kinds of block for every answer, `{ <kind>: (blockData, blockPath, blockTools) => element }`. A kind that is there takes the new one. */
export const addBlockKinds = (drawByKind) => { Object.assign(BLOCK_KINDS, drawByKind); };

/** One block on screen: the drawing of the application for its `id`, then for its kind, then the one here. A kind nobody knows shows the text it carries, so a newer service stays readable. The bar of its `commands` stands below. Null where neither is there. */
export function blockNode(blockData, blockPath, blockTools) {
	const { byId = {}, byKind } = blockTools.drawings ?? {}, kindTable = { ...BLOCK_KINDS, ...byKind };
	const drawNode = Object.hasOwn(byId, blockData.id) ? byId[blockData.id] : Object.hasOwn(kindTable, blockData.kind) ? kindTable[blockData.kind] : BLOCK_KINDS.text;
	const drawnContent = drawNode(blockData, blockPath, blockTools), commandBar = blockData.commands && itemsNode(blockData.commands, `${blockPath}/commands`, blockTools);
	return (commandBar || drawnContent) && el("view-block", { "data-kind": blockData.kind, "data-id": blockData.id }, blockData.title && el("h2", null, blockData.title), drawnContent, commandBar);
}
