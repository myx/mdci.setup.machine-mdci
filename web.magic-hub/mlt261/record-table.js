// A table for work over many records. See docs/controls.md, "A table of records".

import { buttonNode } from "./buttons.js";
import { clearNode } from "./clear.js";
import { commonHeads } from "./common-heads.js";
import { isKnownPoint, linePoints } from "./line-plot.js";
import { el, raiseState, replaceChildren, setText } from "./markup.js";
import { syncList } from "./sync-list.js";
import { nameOption } from "./option-words.js";
import { momentDate, optionId, optionName, valueNode } from "./values.js";

/** The service is asked once the typing has rested so long, in milliseconds. */
const TYPING_REST = 350;

export class RecordTable {
	#columnList;
	#readPage;
	#menuNode;
	#actNodes;
	#hasNumbers;
	#rowOrder;
	#rowList = [];
	#filterValues = new Map();
	#filterFields = new Map();
	#pickedIds = new Set();
	#shownRows = [];
	#hasMore = false;
	#totalCount;
	/** Whether every row is at hand, so that nothing has to be asked for an order or a filter. */
	#isWhole = true;
	#askNumber = 0;
	#restTimer = 0;
	#tableNode = el("record-table");
	#bodyNode = el("tbody");
	#countNode = el("record-count", { role: "status" });
	#noneNode = el("p", { class: "find-none", hidden: true });
	#moreButton = buttonNode("show-more", null, { look: "command" });
	#pickedBar = el("picked-bar", { hidden: true });
	#pickedCount = el("picked-count");
	#pickedActs = el("picked-acts");
	#pickedStamp = "[]";
	#allBox = el("input", { type: "checkbox" });
	#orderChoice;

	/** The table comes into `hostNode`. `readPage({ order, filters, from, count })` answers `{ rows, hasMore, total }`. `command` is its name on the bus. */
	constructor(hostNode, { label: tableLabel, command: commandName, columns: givenColumns, order: firstOrder = null, readPage = null, menuNode = null, actNodes = null, hasNumbers = false }) {
		this.#columnList = givenColumns.filter(({ hidden: isHidden }) => !isHidden);
		this.#rowOrder = firstOrder;
		this.#readPage = readPage;
		this.#menuNode = menuNode;
		this.#actNodes = actNodes;
		this.#hasNumbers = hasNumbers;
		const sortColumns = this.#columnList.filter(({ canSort }) => canSort);
		this.#orderChoice = el("select", { onChange: () => this.#orderBy({ by: this.#orderChoice.value, isDown: false }) }, ...sortColumns.map((columnData) => el("option", { value: columnData.name }, columnData.label ?? columnData.name)));
		const turnButton = buttonNode("turn-order", null), clearButton = buttonNode("clear", null);
		turnButton.addEventListener("click", () => this.#rowOrder && this.#orderBy({ ...this.#rowOrder, isDown: !this.#rowOrder.isDown }));
		clearButton.addEventListener("click", () => this.unpick());
		this.#moreButton.addEventListener("click", () => this.#moreButton.getAttribute("aria-disabled") || this.#askRows({ from: this.#rowList.length }));
		this.#allBox.addEventListener("change", () => {
			this.#pickedIds = new Set(this.#allBox.checked ? this.#shownRows.map(({ id: rowId }) => rowId) : []);
			this.#showPicked();
		});
		const filterNodes = this.#columnList.filter(({ canFilter }) => canFilter).map(({ name: columnName, label: columnLabel = columnName, options: columnOptions }) => {
			const takeFilter = (filterValue, restTime) => {
				filterValue === "" ? this.#filterValues.delete(columnName) : this.#filterValues.set(columnName, filterValue);
				this.#draw();
				this.#tellView();
				clearTimeout(this.#restTimer);
				if (!this.#isWhole) {
					restTime > 0 ? this.#restTimer = setTimeout(() => this.#askRows({ from: 0 }), restTime) : this.#askRows({ from: 0 });
				}
			};
			// the choice of nothing has the name of the column, so the field says what it is about
			if (columnOptions) {
				const choiceNode = el("select", { "aria-label": columnLabel, onChange: () => takeFilter(choiceNode.value, 0) },
					el("option", { value: "" }, columnLabel), ...columnOptions.map((optionData) => nameOption(el("option", { value: optionId(optionData) }), optionData)));
				this.#filterFields.set(columnName, choiceNode);
				return el("record-filter", null, choiceNode);
			}
			const filterNode = el("input", { type: "search", "aria-label": columnLabel, placeholder: columnLabel, onInput: () => {
				const typedText = filterNode.value.trim();
				typedText !== (this.#filterValues.get(columnName) ?? "") && takeFilter(typedText, TYPING_REST);
			} });
			this.#filterFields.set(columnName, filterNode);
			return el("search-field", { "data-i": "search" }, filterNode, clearNode(filterNode));
		});
		this.#pickedBar.append(this.#pickedCount, this.#pickedActs, clearButton);
		this.#tableNode.append(
			el("record-bar", null, actNodes && el("label", { class: "pick-all" }, this.#allBox), ...filterNodes,
				sortColumns.length > 0 && el("record-order", null, el("label", { class: "label-order" }, this.#orderChoice), turnButton), this.#countNode),
			this.#pickedBar,
			el("record-rows", null, el("table", { "aria-label": tableLabel },
				el("thead", null, commonHeads(this.#columnList, Number(Boolean(actNodes)) + Number(hasNumbers), Number(Boolean(menuNode))),
					el("tr", null, actNodes && el("td"), hasNumbers && el("td"), ...this.#columnList.map((columnData) => {
						const headLabel = columnData.label ?? columnData.name, headNode = columnData.icon ? el("span", { "data-icon": columnData.icon }, headLabel) : headLabel;
						return el("th", { scope: "col", "data-kind": columnData.kind },
							columnData.canSort ? el("button", { type: "button", onClick: () => this.#orderBy({ by: columnData.name, isDown: this.#rowOrder?.by === columnData.name && !this.#rowOrder.isDown }) }, headNode) : headNode);
					}), menuNode && el("td"))),
				this.#bodyNode)),
			this.#noneNode, this.#moreButton);
		if (commandName) {
			this.#tableNode.setAttribute("mlt-input", commandName);
			this.#tableNode.mltInput = (viewData) => this.#takeView(viewData);
		}
		hostNode.append(this.#tableNode);
		this.#draw();
	}

	/** The rows a person picked, in the order they stand. */
	get pickedRows() {
		return this.#shownRows.filter(({ id: rowId }) => this.#pickedIds.has(rowId));
	}

	unpick() {
		this.#pickedIds.clear();
		this.#showPicked();
	}

	/** The rows at hand, as the service gave them. With `hasMore` they are a part, and an order or a filter is asked for. */
	show(givenRows, { hasMore = false, total: totalCount } = {}) {
		this.#dropAsk();
		this.#takeRows(givenRows, { hasMore, total: totalCount }, this.#filterValues.size > 0 && !this.#isWhole);
	}

	/** Read the rows again, as many as there are, for the order and the filters that stand. */
	refresh() {
		return this.#askRows({ from: 0, ...this.#rowList.length > 0 && { count: this.#rowList.length } });
	}

	#takeRows(givenRows, { hasMore = false, total: totalCount }, isFiltered) {
		this.#rowList = givenRows;
		this.#hasMore = Boolean(hasMore);
		this.#totalCount = totalCount;
		this.#isWhole = !isFiltered && !hasMore;
		this.#draw();
	}

	#dropAsk() {
		clearTimeout(this.#restTimer);
		this.#askNumber += 1;
		this.#tableNode.querySelector("record-fault")?.remove();
		this.#tableNode.removeAttribute("aria-busy");
		this.#moreButton.removeAttribute("aria-disabled");
	}

	async #askRows(rowRange) {
		if (!this.#readPage) {
			return;
		}
		this.#dropAsk();
		const { from: firstIndex } = rowRange, askNumber = this.#askNumber, askedFilters = this.#isWhole && this.#rowList.length > 0 ? {} : Object.fromEntries(this.#filterValues), knownRows = this.#rowList;
		this.#tableNode.setAttribute("aria-busy", "true");
		this.#moreButton.setAttribute("aria-disabled", "true");
		try {
			const rowPage = await this.#readPage({ order: this.#rowOrder, filters: askedFilters, ...rowRange });
			if (askNumber === this.#askNumber) {
				const knownIds = new Set(firstIndex > 0 ? knownRows.map(({ id: rowId }) => rowId) : []), isMorePressed = document.activeElement === this.#moreButton;
				this.#dropAsk();
				this.#takeRows([...firstIndex > 0 ? knownRows : [], ...rowPage.rows.filter(({ id: rowId }) => !knownIds.has(rowId))], rowPage, Object.keys(askedFilters).length > 0);
				// the pressed button is gone, so the next key goes from the last of the rows before into the new ones
				isMorePressed && this.#moreButton.hidden && this.#holdFocus(this.#bodyNode.children[knownRows.length - 1] ?? this.#tableNode);
			}
		} catch (askError) {
			if (askNumber === this.#askNumber) {
				this.#dropAsk();
				const retryButton = buttonNode("retry", null, { look: "command" });
				retryButton.addEventListener("click", () => {
					this.#holdFocus(this.#tableNode);
					this.#askRows(rowRange);
				});
				this.#tableNode.querySelector("record-rows").before(el("record-fault", { role: "alert" }, el("span", null, askError.message), retryButton));
				document.activeElement === this.#tableNode && retryButton.focus();
			}
		}
	}

	/** Gives the focus to a part that no key reaches, in place of a button that goes away. */
	#holdFocus(heldNode) {
		heldNode.tabIndex = -1;
		heldNode.focus({ preventScroll: true });
	}

	#tellView() {
		return this.#tableNode.hasAttribute("mlt-input") ? raiseState(this.#tableNode, { order: this.#rowOrder, filters: Object.fromEntries(this.#filterValues) }) : true;
	}

	/** An order and filters from outside. One that is not given stays, and a column that has none is passed over. */
	#takeView({ order: givenOrder, filters: givenFilters }) {
		const isTurned = givenOrder && this.#columnList.some(({ name: columnName, canSort }) => canSort && columnName === givenOrder.by) && (givenOrder.by !== this.#rowOrder?.by || Boolean(givenOrder.isDown) !== Boolean(this.#rowOrder.isDown));
		const changedFilters = givenFilters ? [...this.#filterFields].map(([columnName, fieldNode]) => {
			const filterValue = Object.hasOwn(givenFilters, columnName) ? String(givenFilters[columnName] ?? "").trim() : "";
			// a choice takes only what it offers
			return { columnName, fieldNode, filterValue: !fieldNode.options || [...fieldNode.options].some(({ value: offeredValue }) => offeredValue === filterValue) ? filterValue : "" };
		}).filter(({ columnName, filterValue }) => filterValue !== (this.#filterValues.get(columnName) ?? "")) : [];
		if (!isTurned && changedFilters.length === 0) {
			return undefined;
		}
		if (isTurned) {
			this.#rowOrder = { by: givenOrder.by, isDown: Boolean(givenOrder.isDown) };
		}
		for (const { columnName, fieldNode, filterValue } of changedFilters) {
			fieldNode.value = filterValue;
			filterValue === "" ? this.#filterValues.delete(columnName) : this.#filterValues.set(columnName, filterValue);
		}
		this.#draw();
		this.#isWhole || this.#askRows({ from: 0 });
		return this.#tellView();
	}

	#orderBy(newOrder) {
		this.#rowOrder = newOrder;
		this.#draw();
		this.#tellView();
		this.#isWhole || this.#askRows({ from: 0 });
	}

	/** The rows at hand by the order and the filters. What the service ordered and found stands as it came. */
	#draw() {
		this.#shownRows = this.#rowList;
		if (this.#isWhole) {
			const columnByName = new Map(this.#columnList.map((columnData) => [columnData.name, columnData])), orderColumn = this.#rowOrder && columnByName.get(this.#rowOrder.by);
			const filterList = [...this.#filterValues].map(([columnName, filterValue]) => ({ columnData: columnByName.get(columnName), filterValue, foundText: filterValue.toLowerCase() }));
			this.#shownRows = this.#rowList.filter(({ cells: rowCells }) => filterList.every(({ columnData, filterValue, foundText }) => columnData.options
				? [rowCells[columnData.name] ?? []].flat().some((cellValue) => optionId(cellValue) === filterValue)
				: el("p", null, valueNode(rowCells[columnData.name], columnData)).textContent.toLowerCase().includes(foundText)));
			if (orderColumn) {
				const { name: orderName, kind: orderKind, options: orderOptions } = orderColumn, nameById = new Map(orderOptions?.map((optionData) => [optionId(optionData), optionName(optionData)]));
				const textOrder = new Intl.Collator(document.documentElement.lang || undefined, { numeric: true }), turnedSign = this.#rowOrder.isDown ? -1 : 1;
				this.#shownRows = this.#shownRows.map((rowData) => {
					const cellValue = rowData.cells[orderName];
					// a number or a text, and null for none
					return { rowData, sortValue: cellValue === null || cellValue === undefined || cellValue === "" ? null
						: orderOptions ? nameById.get(optionId(cellValue)) ?? optionName(cellValue)
						: orderKind === "moment" || orderKind === "elapsed" || typeof cellValue.time === "number" ? momentDate(cellValue).getTime()
						: orderKind === "line" && Array.isArray(cellValue) ? linePoints(cellValue, orderColumn.of).filter(isKnownPoint).at(-1)?.pointValue ?? null
						: typeof cellValue === "object" ? cellValue.amount ?? cellValue.done ?? optionName(cellValue)
						: typeof cellValue === "string" ? cellValue : Number(cellValue) };
				}).sort(({ sortValue: oneValue }, { sortValue: otherValue }) => oneValue === null || otherValue === null ? (oneValue === null) - (otherValue === null)
					: turnedSign * (typeof oneValue === "number" && typeof otherValue === "number" ? oneValue - otherValue : textOrder.compare(oneValue, otherValue))).map(({ rowData }) => rowData);
			}
		}
		[...this.#tableNode.querySelectorAll('th[scope="col"]')].forEach((headNode, columnIndex) => {
			this.#rowOrder?.by === this.#columnList[columnIndex].name ? headNode.setAttribute("aria-sort", this.#rowOrder.isDown ? "descending" : "ascending") : headNode.removeAttribute("aria-sort");
		});
		this.#orderChoice.value = this.#rowOrder?.by ?? "";
		const openIndex = this.#columnList.findIndex(({ actNode }) => !actNode);
		syncList(this.#bodyNode, this.#shownRows, { stamp: JSON.stringify, build: (rowData) => {
			const { id: rowId, cells: rowCells, isMarked, command: commandName, argument: commandArgument } = rowData, cellNodes = this.#columnList.map((columnData, columnIndex) => {
				const shownValue = columnData.actNode ? columnData.actNode(rowData) : valueNode(rowCells[columnData.name], columnData);
				return el("td", { "data-column": columnData.label ?? columnData.name, "data-common-head": columnData.group, "data-kind": columnData.kind }, columnIndex === openIndex && commandName ? el("button", { type: "button", "mlt-click": commandName, "data-arg": commandArgument }, shownValue) : shownValue);
			});
			return el("tr", { "data-row": rowId, "aria-current": isMarked && "true" },
				this.#actNodes && el("td", { class: "row-pick" }, el("input", { type: "checkbox", "aria-label": cellNodes[openIndex]?.textContent, onChange: ({ target: pickBox }) => {
					pickBox.checked ? this.#pickedIds.add(rowId) : this.#pickedIds.delete(rowId);
					this.#showPicked();
				} })), this.#hasNumbers && el("td", { class: "row-number" }), ...cellNodes, this.#menuNode && el("td", { class: "row-menu" }, this.#menuNode(rowData)));
		} });
		if (this.#hasNumbers) {
			let rowNumber = 0;
			for (const rowNode of this.#bodyNode.children) {
				rowNode.inert || setText(rowNode.querySelector(".row-number"), rowNumber += 1);
			}
		}
		const shownCount = this.#shownRows.length;
		setText(this.#countNode, !this.#hasMore ? shownCount : this.#totalCount === undefined ? `${shownCount}+` : `${shownCount} / ${this.#totalCount}`);
		this.#noneNode.hidden = shownCount > 0;
		this.#moreButton.hidden = !this.#hasMore || !this.#readPage;
		// an act never reaches a row that nobody sees
		this.#pickedIds = new Set(this.pickedRows.map(({ id: rowId }) => rowId));
		this.#showPicked();
	}

	#showPicked() {
		if (!this.#actNodes) {
			return;
		}
		for (const rowNode of this.#bodyNode.children) {
			const isPicked = !rowNode.inert && this.#pickedIds.has(rowNode.dataset.row);
			rowNode.classList.toggle("picked", isPicked);
			rowNode.querySelector(".row-pick > input").checked = isPicked;
		}
		const { size: pickedCount } = this.#pickedIds;
		this.#allBox.checked = pickedCount > 0 && pickedCount === this.#shownRows.length;
		this.#allBox.indeterminate = pickedCount > 0 && pickedCount < this.#shownRows.length;
		pickedCount === 0 && this.#pickedBar.contains(document.activeElement) && this.#allBox.focus();
		this.#pickedBar.hidden = pickedCount === 0;
		const { pickedRows } = this, pickedStamp = JSON.stringify(pickedRows);
		// the buttons keep their focus while nothing that they act on changed
		if (pickedStamp !== this.#pickedStamp) {
			this.#pickedStamp = pickedStamp;
			setText(this.#pickedCount, pickedCount);
			replaceChildren(this.#pickedActs, ...pickedCount > 0 ? this.#actNodes(pickedRows) : []);
		}
	}
}
