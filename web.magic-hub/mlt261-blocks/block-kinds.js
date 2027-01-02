// The kinds of block a result is made of. Each function gets the block, its path and the tools of the application, and gives an element.

import { buttonNode } from "../mlt261/buttons.js";
import { commandButtons } from "../mlt261/commands.js";
import { commonHeads } from "../mlt261/common-heads.js";
import { copyNode } from "../mlt261/copy.js";
import { ItemCalendar } from "../mlt261/item-calendar.js";
import { itemNode, stepNode } from "../mlt261/items.js";
import { setLevel } from "../mlt261/levels.js";
import { el, frag, raiseState, safeUrl } from "../mlt261/markup.js";
import { Container } from "../mlt261/container.js";
import { openPanel } from "../mlt261/panel.js";
import { PartFinder } from "../mlt261/part-finder.js";
import { shapeNode } from "../mlt261/shape.js";
import { AE3_TYPE_KINDS, AE3_VARIANT_KINDS, linkNode, valueNode } from "../mlt261/values.js";
import { ZOOM_NAMES } from "../mlt261/zoom.js";
import { CHART_FORMS } from "./chart-forms.js";
import { chartNodes } from "./chart-view.js";
import { compareNodes } from "./compare.js";
import { dayBarsNodes } from "./day-bars.js";
import { dayStripNode } from "./day-strip.js";
import { figuresNode } from "./figures.js";
import { gaugesNode } from "./gauges.js";
import { heatCalendarNode } from "./heat-calendar.js";
import { markdownNodes } from "./markdown.js";
import { partsNode } from "./parts.js";
import { rankedNode } from "./ranked.js";
import { readerStatic } from "./reader.js";
import { stateBandsNode } from "./state-bands.js";
import { statesNode } from "./states.js";
import { timeLineNodes } from "./time-line.js";

// a detail in words longer than this folds by itself
const DETAIL_LENGTH = 300;

/** What can have happened to a thing, in the order it is shown. */
const CHANGE_NAMES = ["removed", "changed", "added"];

/** What a find inside a text marks. An item, a quote or a cell with parts inside it counts for its own words alone. */
const TEXT_PARTS = "h3, h4, h5, h6, p, li, th, td, pre";

let choiceNumber = 0, tabsNumber = 0;

function goToPart(partNode) {
	partNode.scrollIntoView();
	partNode.focus({ preventScroll: true });
}

/** Leads to the heading of a text by its key, as a link in the text does. Says whether it is there. */
export function showPart(textNode, partKey) {
	const headingNode = textNode.querySelector(`[data-part="${CSS.escape(partKey)}"]`);
	headingNode && goToPart(headingNode);
	return headingNode !== null;
}

const fieldLabel = (fieldData) => fieldData.titleShort ?? fieldData.label ?? fieldData.title ?? fieldData.name;
/** The whole name as a hint, where a short one stands. */
const labelTitle = (fieldData) => fieldData.titleShort && (fieldData.label ?? fieldData.title ?? fieldData.name);

const AE3_LAYOUT_KINDS = { "data-view": "record", view: "record", "data-table": "table", "data-list": "table", "data-form": "form", form: "form", "select-view": "select", message: "message" };
const ae3Field = (fieldData) => {
	if (!fieldData || Array.isArray(fieldData)) return fieldData;
	const optionList = fieldData.options ?? fieldData.option;
	const fieldKind = fieldData.kind ?? AE3_VARIANT_KINDS[fieldData.variant] ?? AE3_TYPE_KINDS[fieldData.type];
	return { ...fieldData,
		...fieldData.name === undefined && fieldData.id !== undefined && { name: fieldData.id },
		...fieldData.label === undefined && fieldData.title !== undefined && { label: fieldData.title },
		...fieldKind !== undefined && { kind: fieldKind },
		...fieldData.type === "hidden" && { hidden: true },
		...optionList && Array.isArray(optionList) && { options: optionList.map((optionData) => optionData && typeof optionData === "object" ? { ...optionData, id: optionData.id ?? optionData.value, name: optionData.name ?? optionData.title, ...optionData.icon === undefined && fieldData.icon !== undefined && { icon: fieldData.icon } } : optionData) } };
};
const ae3LayoutData = (blockData) => {
	const kind = AE3_LAYOUT_KINDS[blockData.layout];
	if (kind === undefined) return blockData;
	if (blockData.prefix || blockData.suffix) {
		const { prefix, suffix, ...mainData } = blockData;
		return { kind: "list", zoom: blockData.zoom, items: [prefix && ae3LayoutData(prefix), ae3LayoutData(mainData), suffix && ae3LayoutData(suffix)].filter(Boolean) };
	}
	const fieldList = Array.isArray(blockData.fields) ? blockData.fields : blockData.fields?.field;
	const submitSource = blockData.submit ?? (Array.isArray(blockData.fields) ? undefined : blockData.fields?.submit);
	const submitList = submitSource === undefined ? [] : Array.isArray(submitSource) ? submitSource : [submitSource];
	return { ...blockData, kind, title: blockData.title ?? blockData.attributes?.title,
		...fieldList && Array.isArray(fieldList) && { fields: fieldList.map((fieldData) => {
			const mappedField = ae3Field(fieldData);
			return kind === "form" && mappedField && !Array.isArray(mappedField) && mappedField.kind === undefined ? { ...mappedField, kind: "string" } : mappedField;
		}) },
		...blockData.columns && Array.isArray(blockData.columns) && { columns: blockData.columns.map(ae3Field) },
		...blockData.layout === "view" && blockData.values === undefined && { values: blockData },
		...kind === "select" && blockData.options && { options: blockData.options.map((optionData) => optionData.layout && !optionData.block ? { ...optionData, name: optionData.name ?? optionData.title, block: { ...optionData, title: undefined } } : { ...optionData, name: optionData.name ?? optionData.title }) },
		...submitList.length > 0 && { commands: submitList.map((commandData) => ({ ...commandData, name: commandData.name ?? commandData.title, label: commandData.label ?? commandData.title })) },
		...kind === "message" && { text: blockData.text ?? blockData.message } };
};

/** What stands in the place of a value: a block of its own where the value has a `kind`, which in a map is a name like any other, a table for the rows of a field, or the value as its field writes it. That one is a link where another field holds its address. */
function placedNode(shownValue, fieldData, valuePath, blockTools, linkAddress) {
	if (shownValue?.layout === "formatted" && shownValue.variant === "view") return blockNode({ kind: "record", fields: shownValue.fields?.field ?? shownValue.fields ?? [], values: shownValue.value ?? shownValue.values ?? {} }, valuePath, blockTools);
	if (shownValue?.layout === "formatted" && shownValue.variant === "rows" && (shownValue.columns || shownValue.fields)) return blockNode({ kind: "table", columns: (shownValue.columns ?? shownValue.fields?.field ?? shownValue.fields).map(ae3Field), rows: shownValue.value ?? shownValue.rows ?? [] }, valuePath, blockTools);
	if (shownValue?.layout === "formatted" && shownValue.variant === "list" && (shownValue.columns || shownValue.fields)) return blockNode({ kind: "table", columns: (shownValue.columns ?? shownValue.fields?.field ?? shownValue.fields).map(ae3Field), rows: shownValue.value ?? shownValue.rows ?? [] }, valuePath, blockTools);
	return shownValue?.kind && fieldData.kind !== "map" ? blockNode(shownValue, valuePath, blockTools)
		: fieldData.kind === "rows" ? blockNode({ kind: "table", columns: fieldData.fields, rows: (shownValue ?? []).map((rowValues) => ({ cells: rowValues })) }, valuePath, blockTools)
		: fieldData.kind === "group" ? blockNode({ kind: "record", fields: fieldData.fields, values: shownValue ?? {} }, valuePath, blockTools)
		: fieldData.variant === "view" ? blockNode({ kind: "record", fields: fieldData.fields?.field ?? fieldData.fields ?? [], values: shownValue ?? {} }, valuePath, blockTools)
		: fieldData.variant === "list" && fieldData.columns ? blockNode({ kind: "table", columns: fieldData.columns.map(ae3Field), rows: shownValue ?? [] }, valuePath, blockTools)
		: fieldData.variant === "rows" && (fieldData.columns || fieldData.fields) ? blockNode({ kind: "table", columns: (fieldData.columns ?? fieldData.fields?.field ?? fieldData.fields).map(ae3Field), rows: shownValue ?? [] }, valuePath, blockTools)
		: linkAddress ? linkNode(linkAddress, valueNode(shownValue ?? linkAddress, fieldData))
		: valueNode(shownValue, fieldData);
}

/** The language in which the application wrote the buttons of each bar. */
const barLanguages = new WeakMap();

/** The buttons of a menu or of a bar, with those marked `isMore` folded. Null where the application gives none. */
function itemsNode(itemList, listPath, blockTools) {
	if (blockTools.isReader) return null;
	// data that names a subject gets what the application offers for it, and can name no command itself
	if (!Array.isArray(itemList)) {
		const setButtons = commandButtons(itemList);
		return setButtons.length > 0 ? el("view-commands", null, ...setButtons) : null;
	}
	const shownNodes = [], foldedNodes = [];
	itemList.forEach((menuItem, itemIndex) => {
		const menuNode = blockTools.itemNode(menuItem, `${listPath}/${itemIndex}`);
		if (menuNode) {
			(menuItem.isMore ? foldedNodes : shownNodes).push(menuNode);
		}
	});
	if (shownNodes.length + foldedNodes.length === 0) {
		return null;
	}
	const itemsBar = el("block-items", null, ...shownNodes, foldedNodes.length > 0 && el("details", null, el("summary", { class: "more-items" }), el("block-items", null, ...foldedNodes)));
	barLanguages.set(itemsBar, document.documentElement.lang);
	return itemsBar;
}

export const BLOCK_KINDS = {
	text: (blockData) => setLevel(el("p", null, blockData.text), blockData.level),

	message(blockData, blockPath, blockTools) {
		const detailNode = blockData.detail?.kind ? blockNode(blockData.detail, `${blockPath}/detail`, blockTools) : blockData.detail && el("p", null, blockData.detail);
		return [setLevel(el("p", { role: "status" },
			(blockData.icon || blockData.reason || blockData.code) && el("message-head", { "data-icon": blockData.icon }, blockData.reason && el("b", null, blockData.reason), blockData.code && el("code", null, blockData.code)),
			blockData.text), blockData.level, !blockData.icon),
		detailNode && (blockData.isFolded ?? blockData.detail.length > DETAIL_LENGTH) ? el("details", null, el("summary", { class: "more-detail" }), detailNode) : detailNode];
	},

	/** With `hasContents` its headings stand beside it, each a way to its place, and with `findLabel` a find over it. */
	markdown(blockData, blockPath, blockTools) {
		const bodyNode = el("text-body", null, ...markdownNodes(blockData.text)), partNodes = new Map();
		if (blockData.hasContents) {
			for (const headingNode of bodyNode.querySelectorAll(":scope > :is(h3, h4, h5, h6)")) {
				// the keys that a link in a text of Markdown already uses
				const wordsKey = headingNode.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
				let partKey = wordsKey;
				for (let sameCount = 1; partNodes.has(partKey); sameCount += 1) {
					partKey = `${wordsKey}-${sameCount}`;
				}
				partNodes.set(partKey, headingNode);
				headingNode.dataset.part = partKey;
				headingNode.tabIndex = -1;
			}
		}
		const partWay = (partKey, wayProps, ...wayWords) => {
			const partAddress = blockTools.partAddress?.(partKey);
			return el(partAddress ? "a" : "button", { ...wayProps, href: partAddress, type: partAddress ? null : "button", onClick(clickEvent) {
				if (!(clickEvent.metaKey || clickEvent.ctrlKey || clickEvent.shiftKey || clickEvent.altKey)) {
					clickEvent.preventDefault();
					goToPart(partNodes.get(partKey));
				}
			} }, ...wayWords);
		};
		for (const nameNode of bodyNode.querySelectorAll('span[title^="#"]')) {
			const partKey = nameNode.title.slice(1).toLowerCase();
			partNodes.has(partKey) && nameNode.replaceWith(partWay(partKey, { class: "part-link" }, ...nameNode.childNodes));
		}
		const textFinder = blockData.findLabel && new PartFinder(blockData.findLabel, {
			readParts: () => bodyNode.querySelectorAll(TEXT_PARTS),
			partText: (partNode) => [...partNode.childNodes].filter((innerNode) => !innerNode.matches?.(`${TEXT_PARTS}, ul, ol, blockquote, block-table, value-copy`)).map((innerNode) => innerNode.textContent).join(""),
			goToPart: (partNode) => partNode.scrollIntoView({ block: "nearest" })
		});
		return partNodes.size < 2 && !textFinder ? [...bodyNode.childNodes] : el("text-parts", null,
			textFinder && textFinder.node,
			partNodes.size > 1 && el("nav", null, el("ol", null, ...[...partNodes].map(([partKey, headingNode]) => el("li", { class: headingNode.localName }, partWay(partKey, null, headingNode.textContent))))),
			bodyNode);
	},

	/** A field is a pair of name and value, or a declaration as a form takes it, with its value in `values`. One with `isExtra` stands folded, after the others. */
	record(blockData, blockPath, blockTools) {
		const shownNodes = [], extraNodes = [];
		blockData.fields.forEach((fieldEntry, fieldIndex) => {
			const [fieldData, fieldValue] = Array.isArray(fieldEntry) ? [{ label: fieldEntry[0] }, fieldEntry[1]] : [fieldEntry, blockData.values?.[fieldEntry.name] ?? fieldEntry.value];
			const valueContent = !fieldData.hidden && placedNode(fieldValue, fieldData, `${blockPath}/${fieldIndex}`, blockTools, fieldData.addressFrom && blockData.values?.[fieldData.addressFrom]);
			if (!fieldData.hidden && (valueContent || !fieldValue?.kind)) {
				(fieldData.isExtra ? extraNodes : shownNodes).push(
					el("dt", { "data-icon": fieldData.icon, title: labelTitle(fieldData), class: fieldData.isMarked && "marked" }, fieldLabel(fieldData)),
					el("dd", { "data-field": fieldData.name }, valueContent, fieldData.hint && el("small", null, fieldData.hint)));
			}
		});
		return [el("dl", null, ...shownNodes), extraNodes.length > 0 && el("details", null, el("summary", { class: "all-fields" }), el("dl", null, ...extraNodes))];
	},

	/** With `hasCopy` the address itself is shown, beside the button that copies it. */
	link: (blockData, blockPath, blockTools) => {
		const linkValueNode = valueNode(blockData, { kind: "link" });
		return [
			blockTools.isReader || blockData.hasCopy === false ? linkValueNode
				: blockData.hasCopy === true ? [blockData.name && el("b", { "data-icon": blockData.icon }, blockData.name), copyNode(blockData.address)]
					: copyNode(blockData.address, linkValueNode),
			blockData.hint && el("small", null, blockData.hint)
		];
	},

	/** Plays an address of the `filmHosts` of the application, and loads nothing before the press. Any other address, and a film that does not play, is a link. */
	video(blockData, blockPath, blockTools) {
		const filmLink = valueNode(blockData, { kind: "link" });
		return blockTools.filmHosts?.includes(new URL(safeUrl(blockData.address) ?? "about:blank", document.baseURI).host)
			? el("video", { src: blockData.address, poster: blockData.poster, controls: true, preload: "none", playsinline: true, "aria-label": blockData.name, onError({ currentTarget: filmNode }) {
				const hadFocus = document.activeElement === filmNode;
				filmNode.replaceWith(filmLink);
				hadFocus && filmLink.focus();
			} })
			: filmLink;
	},

	/** One value alone, as a field writes it. */
	value: (blockData, blockPath, blockTools) => el("block-value", null, placedNode(blockData.value, blockData.field ?? {}, `${blockPath}/value`, blockTools)),

	/** An item is a value or a block of its own. What is over `maxShown` folds. */
	list({ items: listItems, isNumbered, maxShown = Infinity }, blockPath, blockTools) {
		const listTag = isNumbered ? "ol" : "ul", itemNodes = listItems.map((listItem, itemIndex) => {
			const itemContent = placedNode(listItem, {}, `${blockPath}/${itemIndex}`, blockTools);
			return itemContent && el("li", null, itemContent);
		}).filter(Boolean), shownList = el(listTag, null, ...itemNodes.slice(0, maxShown)), foldedNodes = itemNodes.slice(maxShown);
		return foldedNodes.length === 0 ? shownList
			: frag([shownList, el("details", null, el("summary", { class: "more-items", "data-count": foldedNodes.length }), el(listTag, { start: isNumbered && maxShown + 1 }, ...foldedNodes))]);
	},

	/** What changed, the removed first, each with its `lines` below it. What is over `maxShown` folds, but never one that is removed. */
	changes({ items: changeItems, maxShown = Infinity }) {
		const rowGroups = [...CHANGE_NAMES.map((changeName) => changeItems.filter(({ change }) => change === changeName)), changeItems.filter(({ change }) => !CHANGE_NAMES.includes(change))];
		const rowNodes = rowGroups.flat().map(({ name: changedName, change: changeName, lines: moreLines = [] }) => el("li", null,
			el("b", null, changeName === "removed" ? el("del", null, changedName) : changedName),
			CHANGE_NAMES.includes(changeName) && valueNode(changeName, { kind: "state" }),
			...moreLines.map((moreLine) => el("small", null, moreLine))));
		const openCount = Math.max(maxShown, rowGroups[0].length), foldedNodes = rowNodes.slice(openCount);
		return [el("ul", { class: "changes" }, ...rowNodes.slice(0, openCount)),
			foldedNodes.length > 0 && el("details", null, el("summary", { class: "more-items", "data-count": foldedNodes.length }), el("ul", { class: "changes" }, ...foldedNodes))];
	},

	steps: (blockData) => el("ol", { class: "steps" }, ...blockData.items.map(stepNode)),

	/** A column is a name, or a declaration as a form takes it. A row is a list of cells, or `{ cells, menu }`, where `cells` may name the columns. The cell of a column of the kind `command` is an item as in a menu. */
	table(blockData, blockPath, blockTools) {
		const menuNodes = blockTools.isReader ? blockData.rows.map(() => null) : blockData.rows.map((tableRow, rowIndex) => (tableRow.menu?.length ? blockTools.menuNode(`${blockPath}/${rowIndex}`, tableRow) : null)), hasMenus = menuNodes.some(Boolean), columnList = blockData.columns?.map((columnData) => typeof columnData === "object" ? columnData : { label: columnData });
		// where the address of a column stands in its row
		const addressPlaces = columnList?.map((columnData) => columnData.addressFrom ? columnList.findIndex((otherColumn) => otherColumn.name === columnData.addressFrom) : -1);
		const drawCell = (cellValue, columnData, cellPath, linkAddress) => !columnData.hidden && el("td", { "data-column": fieldLabel(columnData), "data-common-head": columnData.group, "data-kind": columnData.kind }, columnData.kind === "command"
			? cellValue && (blockTools.isReader ? itemNode({ ...(cellValue !== null && typeof cellValue === "object" ? cellValue : { name: cellValue }), command: undefined, isRow: true }) : blockTools.itemNode(cellValue, cellPath))
			: placedNode(cellValue, columnData, cellPath, blockTools, linkAddress));
		const tableNode = el("block-table", null, el("table", null,
			columnList && el("thead", null, commonHeads(columnList.filter(({ hidden: isHidden }) => !isHidden), Number(Boolean(blockData.hasNumbers)), Number(hasMenus)),
				el("tr", null, blockData.hasNumbers && el("td"), ...columnList.map((columnData) => !columnData.hidden && el("th", { "data-kind": columnData.kind, title: labelTitle(columnData) }, columnData.icon ? el("span", { "data-icon": columnData.icon }, fieldLabel(columnData)) : fieldLabel(columnData))), hasMenus && el("th"))),
			el("tbody", null, ...blockData.rows.map((tableRow, rowIndex) => {
				const rowCells = tableRow.cells ?? tableRow, cellValues = Array.isArray(rowCells) ? rowCells : columnList.map((columnData) => columnData.name === "." ? rowCells : rowCells[columnData.name]);
				return el("tr", null, blockData.hasNumbers && el("td", { class: "row-number" }, String(rowIndex + 1)),
					...cellValues.map((cellValue, cellIndex) => drawCell(cellValue, columnList?.[cellIndex] ?? {}, `${blockPath}/${rowIndex}/${cellIndex}`, cellValues[addressPlaces?.[cellIndex]])),
					hasMenus && el("td", { class: "row-menu" }, menuNodes[rowIndex]));
			}))));
		tableNode.cell = (rowIndex, columnIndex) => {
			const cellNode = tableNode.querySelectorAll("tbody > tr")[rowIndex]?.querySelectorAll("td[data-column]")[columnIndex];
			return cellNode ? new Container(cellNode) : null;
		};
		return tableNode;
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
			return innerNode && el("details", { name: detailName, open: offerData.isOpen }, el("summary", { "data-icon": offerData.icon }, offerData.name), innerNode);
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
					pageData, pagePath: `${blockPath}/${pageIndex}`, isRead: !pageData.address,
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
				openedPage.pageNode.replaceChildren(shapeNode("text"));
				try {
					openedPage.pageNode.replaceChildren(...(await blockTools.readBlocks(openedPage.pageData.address, openedPage.pageData.values ?? {})).filter(Boolean));
				} catch (readError) {
					openedPage.isRead = false;
					openedPage.pageNode.replaceChildren(el("p", { role: "alert" }, readError.message));
				}
				openedPage.pageNode.removeAttribute("aria-busy");
			}
		};
		/** One that is opened by a person or from outside is told on the bus, once. */
		const turnPage = (openedPage) => {
			const isOther = openedPage.tabNode.getAttribute("aria-selected") !== "true";
			openPage(openedPage);
			return isOther ? !blockTools.pageCommand || raiseState(tabList, { page: openedPage.pagePath }) : undefined;
		};
		const tabList = el("tab-list", {
			role: "tablist", "mlt-input": blockTools.pageCommand,
			onClick: ({ target }) => {
				const pressedPage = tabPages.find(({ tabNode }) => tabNode.contains(target));
				if (pressedPage) {
					pressedPage.tabNode.focus();
					turnPage(pressedPage);
				}
			},
			onKeydown(keyEvent) {
				const openIndex = tabPages.findIndex(({ tabNode }) => tabNode === keyEvent.target), stepForward = getComputedStyle(tabList).direction === "rtl" ? -1 : 1;
				const nextIndex = { ArrowRight: openIndex + stepForward, ArrowLeft: openIndex - stepForward, Home: 0, End: tabPages.length - 1 }[keyEvent.key];
				if (nextIndex !== undefined) {
					keyEvent.preventDefault();
					const nextPage = tabPages[(nextIndex + tabPages.length) % tabPages.length];
					nextPage.tabNode.focus();
					turnPage(nextPage);
				}
			}
		}, ...tabPages.map(({ tabNode }) => tabNode));
		tabList.mltInput = ({ page: askedPath }) => {
			const askedPage = tabPages.find(({ pagePath }) => pagePath === askedPath);
			return askedPage && turnPage(askedPage);
		};
		openPage(tabPages.find(({ pageData }) => pageData.isOpen) ?? tabPages[0]);
		return [tabList, ...tabPages.map(({ pageNode }) => pageNode)];
	},

	/** Blocks side by side, `columnCount` at most. The width of the place decides how many stand in a row. */
	columns(blockData, blockPath, blockTools) {
		const innerNodes = blockData.blocks.map((innerBlock, blockIndex) => blockNode(innerBlock, `${blockPath}/${blockIndex}`, blockTools)).filter(Boolean);
		return innerNodes.length > 0 ? el("block-columns", { style: { "--lt-columns": blockData.columnCount ?? 2 } }, ...innerNodes) : null;
	},

	figures: (blockData, blockPath, blockTools) => figuresNode(blockData, (figureData, figureIndex) => itemsNode(figureData.menu, `${blockPath}/${figureIndex}`, blockTools)),

	gauges: (blockData, blockPath, blockTools) => gaugesNode(blockData, (gaugeData, gaugeIndex) => itemsNode(gaugeData.menu, `${blockPath}/${gaugeIndex}`, blockTools)),

	parts: (blockData, blockPath, blockTools) => partsNode(blockData, (partId, menuItems) => itemsNode(menuItems, `${blockPath}/${partId}`, blockTools)),

	states: (blockData, blockPath, blockTools) => statesNode(blockData, (itemId, menuItems) => itemsNode(menuItems, `${blockPath}/${itemId}`, blockTools)),

	"heat-calendar": heatCalendarNode,
	"day-strip": (blockData, blockPath, blockTools) => dayStripNode(blockData, (itemId, menuItems) => itemsNode(menuItems, `${blockPath}/${itemId}`, blockTools)),
	"state-bands": (blockData, blockPath, blockTools) => stateBandsNode(blockData, (itemId, menuItems) => itemsNode(menuItems, `${blockPath}/${itemId}`, blockTools)),
	ranked: (blockData, blockPath, blockTools) => rankedNode(blockData, (itemId, menuItems) => itemsNode(menuItems, `${blockPath}/${itemId}`, blockTools)),

	/** One thing or person whole: the box of an item as its head, what can be done, the facts of a `record`, and `pages` behind tabs. The head raises no command, whatever an answer says. */
	card: (blockData, blockPath, blockTools) => [
		itemNode({ ...blockData.item, command: null }),
		blockData.menu && itemsNode(blockData.menu, `${blockPath}/menu`, blockTools),
		blockData.fields && blockNode({ kind: "record", fields: blockData.fields, values: blockData.values }, `${blockPath}/facts`, blockTools),
		blockData.pages && blockNode({ kind: "tabs", pages: blockData.pages }, `${blockPath}/pages`, blockTools)
	],

	/** Each value with its source. One that differs from its `default` is marked and says the default, and only there an item with `isReset` is offered. */
	settings: (blockData, blockPath, blockTools) => el("setting-list", { role: "list" }, ...blockData.items.map((settingData, settingIndex) => {
		const isChanged = settingData.default !== undefined && settingData.kind !== "secret" && JSON.stringify(settingData.value) !== JSON.stringify(settingData.default);
		return el("setting-row", { role: "listitem", class: isChanged && "changed" },
			el("b", { "data-icon": settingData.icon }, fieldLabel(settingData)),
			el("setting-value", null, valueNode(settingData.value, settingData)),
			settingData.source && el("setting-source", null, settingData.source),
			isChanged && el("setting-default", null, valueNode(settingData.default, settingData)),
			settingData.hint && el("small", null, settingData.hint),
			settingData.menu && itemsNode(settingData.menu.filter((menuItem) => isChanged || !menuItem.isReset), `${blockPath}/${settingIndex}`, blockTools));
	})),

	/** Its `entries`, or those of an `address`, which is asked for each span. A press raises the command that the application names, whatever an answer says. */
	calendar(blockData, blockPath, blockTools) {
		if (blockData.address && !blockTools.readEntries) {
			return null;
		}
		const hostNode = el("block-calendar", { "mlt-input": blockTools.entriesCommand }), itemCalendar = new ItemCalendar(hostNode, {
			label: blockData.label, zone: blockData.zone, view: blockData.view,
			readEntries: async (askedSpan) => (blockData.address ? await blockTools.readEntries(blockData.address, { ...blockData.values, ...askedSpan }) : blockData.entries).map((entryData) => ({ ...entryData, command: blockTools.entryCommand, argument: entryData.argument ?? entryData.id })),
			menuNode: (entryData) => entryData.menu?.length ? blockTools.menuNode(`${blockPath}/${entryData.id}`, entryData) : null
		});
		hostNode.mltInput = () => { itemCalendar.refresh(); };
		itemCalendar.open({ day: blockData.day });
		return hostNode;
	},

	compare: (blockData, blockPath, blockTools) => compareNodes(blockData, blockTools),

	"day-bars": dayBarsNodes,

	line: timeLineNodes,

	/** The figures of `chartNodes`, or their state while there are none. With `items` one measure over several names, from zero up. The value stands beside each bar, so the chart is its own table. */
	chart(blockData, blockPath, blockTools) {
		if (!blockData.items) {
			return chartNodes(blockData, blockPath, blockTools);
		}
		const greatestValue = Math.max(...blockData.items.map((barData) => barData.value)) || 1;
		// each bar may have a kind and a label of its own, so the whole item stands for its figure
		return el("chart-rows", null, CHART_FORMS.lying.draw({
			chartLabel: blockData.label, shownBuckets: blockData.items.map((barData) => ({ barName: barData.name, figures: [barData] })), extentRows: [blockData.items.map((barData) => [0, barData.value])], seriesKeys: ["1"],
			scalePlace: (barValue) => barValue / greatestValue * 100, rowName: ({ barName }) => barName, figureNode: (barData) => barData.label ?? valueNode(barData.value, barData)
		}));
	}
};

/** Adds kinds of block for every answer, `{ <kind>: (blockData, blockPath, blockTools) => element }`. A kind that is there takes the new one. */
export const addBlockKinds = (drawByKind) => { Object.assign(BLOCK_KINDS, drawByKind); };

/** The title of a block. That of a fixed chart is a button, which opens the chart in a view of its own. */
const titleNode = ({ kind: blockKind, sources: sourceList, isFixed, title: blockTitle }, { openCommand }) => openCommand && isFixed && blockKind === "chart" && sourceList
	? el("button", { type: "button", class: "open-chart", onClick: ({ currentTarget: titleButton }) => { titleButton.closest("view-block").querySelector(":scope > chart-body").mltOpen(); } }, blockTitle)
	: blockTitle;

/** One block on screen: the drawing of the application for its `id`, then for its kind, then the one here. A kind nobody knows shows the text it carries, so a newer service stays readable. The bar of its `commands` stands below, and the button of its `help` beside the title. Null where there is neither content nor bar. */
export function blockNode(blockData, blockPath, blockTools) {
	blockData = ae3LayoutData(blockData);
	if (blockTools.isReader && blockData.kind === "menu") return null;
	if (blockTools.isReader && blockData.kind === "tabs") return blockNode({ kind: "columns", title: blockData.title, blocks: blockData.pages.filter((pageData) => pageData.block).map((pageData) => pageData.block), zoom: blockData.zoom }, blockPath, blockTools);
	if (blockTools.isReader && blockData.kind === "select") return blockNode({ kind: "columns", title: blockData.title, blocks: blockData.options.filter((optionData) => optionData.block).map((optionData) => optionData.block), zoom: blockData.zoom }, blockPath, blockTools);
	if (blockTools.isReader && blockData.kind === "form") {
		const formFields = blockData.fields ?? [];
		blockData = { ...blockData, kind: "record", fields: formFields, values: blockData.values ?? Object.fromEntries(formFields.filter((fieldData) => fieldData && !Array.isArray(fieldData) && fieldData.name !== undefined).map((fieldData) => [fieldData.name, fieldData.value])) };
	}
	if (blockData.zoom !== undefined && !ZOOM_NAMES.includes(blockData.zoom)) {
		throw new TypeError(`The zoom of a block is ${ZOOM_NAMES.join(", ")}, not ${blockData.zoom}`);
	}
	const { byId = {}, byKind } = blockTools.drawings ?? {}, kindTable = { ...BLOCK_KINDS, ...byKind };
	const drawNode = Object.hasOwn(byId, blockData.id) ? byId[blockData.id] : Object.hasOwn(kindTable, blockData.kind) ? kindTable[blockData.kind] : BLOCK_KINDS.text;
	const drawnContent = drawNode(blockData, blockPath, blockTools), commandBar = !blockTools.isReader && blockData.commands && itemsNode(blockData.commands, `${blockPath}/commands`, blockTools);
	const helpButton = !blockTools.isReader && blockData.help && buttonNode("help");
	if (helpButton) {
		helpButton.setAttribute("aria-expanded", "false");
		helpButton.addEventListener("click", () => {
			const helpNode = el("block-help", { tabindex: "-1" }, blockNode(blockData.help.kind ? blockData.help : { kind: "text", text: blockData.help }, `${blockPath}/help`, blockTools));
			openPanel(helpButton, helpNode);
			// with the focus in it a screen reader reads it, and Escape gives the focus back
			helpNode.contains(document.activeElement) || helpNode.focus({ preventScroll: true });
		});
	}
	let drawnBlock = (commandBar || drawnContent) && el("view-block", { "data-kind": blockData.kind, "data-id": blockData.id, "data-zoom": blockData.zoom }, blockData.title ? el("h2", null, titleNode(blockData, blockTools), helpButton) : helpButton, drawnContent, commandBar);
	if (drawnBlock && blockTools.isReader) {
		drawnBlock = readerStatic(drawnBlock);
	}
	if (drawnBlock) {
		drawnBlock.mltUpdate = (nextBlockData) => updateBlock(drawnBlock, nextBlockData, blockPath, blockTools);
		blockData.kind === "table" && (drawnBlock.cell = (rowIndex, columnIndex) => drawnBlock.querySelector(":scope > block-table")?.cell(rowIndex, columnIndex) ?? null);
		blockData.kind === "columns" && (drawnBlock.column = (columnIndex) => {
			const columnNode = drawnBlock.querySelectorAll(":scope > block-columns > view-block")[columnIndex];
			return columnNode ? new Container(columnNode) : null;
		});
		blockData.kind === "tabs" && (drawnBlock.page = (pageIndex) => {
			const pageNode = drawnBlock.querySelectorAll(":scope > tab-page")[pageIndex];
			return pageNode ? new Container(pageNode) : null;
		});
		blockData.kind === "select" && (drawnBlock.option = (optionIndex) => {
			const optionNode = drawnBlock.querySelectorAll(":scope > details > view-block")[optionIndex];
			return optionNode ? new Container(optionNode) : null;
		});
		blockData.kind === "card" && (drawnBlock.page = (pageIndex) => {
			const pageNode = drawnBlock.querySelector(':scope > view-block[data-kind="tabs"]')?.querySelectorAll(":scope > tab-page")[pageIndex];
			return pageNode ? new Container(pageNode) : null;
		});
		blockData.kind === "list" && (drawnBlock.item = (itemIndex) => {
			const itemNode = drawnBlock.querySelectorAll(":scope > ul > li, :scope > ol > li, :scope > details > ul > li, :scope > details > ol > li")[itemIndex];
			return itemNode ? new Container(itemNode) : null;
		});
		blockData.kind === "record" && (drawnBlock.field = (fieldName) => {
			const fieldNode = [...drawnBlock.querySelectorAll(":scope > dl > dd[data-field], :scope > details > dl > dd[data-field]")].find((shownNode) => shownNode.dataset.field === fieldName);
			return fieldNode ? new Container(fieldNode) : null;
		});
	}
	return drawnBlock;
}

/** The part of a block that takes newer data where it stands, by the kind of the block. */
const MOVED_PARTS = { chart: "chart-body", "day-bars": "chart-body", "day-strip": "strip-body", figures: "dl", gauges: "gauge-list", "heat-calendar": "heat-body", parts: "parts-list", ranked: "ranked-list", "state-bands": "bands-body", states: "states-list" };

/** Draws a block that stands with newer data. Under the same title the kinds of `MOVED_PARTS` change in their place, a chart under another title too, and any other content is built again. So is one with buttons in another language than the page has now. */
export function updateBlock(drawnBlock, blockData, blockPath, blockTools) {
	const movedNode = [...drawnBlock.children].find(({ localName }) => localName === MOVED_PARTS[blockData.kind]);
	const headNode = drawnBlock.querySelector(":scope > h2"), isSameTitle = (headNode?.textContent ?? "") === (blockData.title ?? "");
	const itemsBar = drawnBlock.querySelector("block-items"), hasOldWords = itemsBar !== null && barLanguages.get(itemsBar) !== document.documentElement.lang;
	if (!hasOldWords && movedNode?.mltUpdate && (blockData.kind !== "chart" || !blockData.items) && (isSameTitle || (blockData.kind === "chart" && headNode && blockData.title)) && movedNode.mltUpdate(blockData) !== false) {
		if (!isSameTitle) {
			(headNode.querySelector(".open-chart") ?? headNode).firstChild.data = blockData.title;
		}
		return;
	}
	const nextBlock = blockNode(blockData, blockPath, blockTools);
	if (drawnBlock.querySelector(":scope > details[open] > .more-items")) {
		nextBlock?.querySelector(":scope > details:has(> .more-items)")?.setAttribute("open", "");
	}
	drawnBlock.replaceChildren(...nextBlock?.childNodes ?? []);
	for (const [dataName, dataText] of [["data-kind", blockData.kind], ["data-id", blockData.id]]) {
		dataText === undefined ? drawnBlock.removeAttribute(dataName) : drawnBlock.setAttribute(dataName, dataText);
	}
}
