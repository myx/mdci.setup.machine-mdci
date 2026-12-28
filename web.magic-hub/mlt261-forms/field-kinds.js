// The controls of the known kinds of field. See README, "A control of your own", for what a control is.

import { el, openTab, replaceChildren } from "../mlt261/markup.js";
import { CLOCK_SHAPE, DAY_SHAPE, MAIL_SHAPE, PHONE_SHAPE, momentDate, optionId, optionName, valueNode } from "../mlt261/values.js";
import { FieldGroup, faultLines } from "./field-group.js";

let choiceNumber = 0;

/** What an option shows: its name with its icon, and the hint or the reason why it cannot be chosen. */
function createOptionParts(optionData, isShort = false) {
	const noteText = optionData.refusal || optionData.hint;
	return [
		el("option-name", { "data-icon": optionData.icon, title: isShort && optionData.shortName ? optionName(optionData) : null }, isShort && optionData.shortName || optionName(optionData)),
		noteText ? el("small", null, noteText) : null
	];
}

/** One option to tick or to pick: the input, then what the option shows. */
function createOptionLabel(inputNode, optionData, isShort) {
	inputNode.disabled = Boolean(optionData.refusal);
	return el("label", null, inputNode, createOptionParts(optionData, isShort));
}

/** A text as the search compares it: case and accents left out. */
const foldText = (plainText) => plainText.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether a `choice` or `several` is found by typing: asked for, or too long for its other shapes. */
const takesSearch = (fieldData) => !fieldData.columns && (fieldData.shows ?? (fieldData.options.length > 20 ? "search" : null)) === "search";

/** One control for `choice` and `several`: typed words narrow the list that stands under the input. See README, "Options found by typing". */
function createSearchControl(fieldData, isSeveral) {
	choiceNumber += 1;
	const listName = `mlt-choice-${choiceNumber}`, entryByNode = new WeakMap(), entryById = new Map();
	const inputNode = el("input", { type: "text", role: "combobox", "aria-expanded": "false", "aria-controls": listName, "aria-autocomplete": "list", "aria-required": fieldData.required ? "true" : null, autocomplete: "off", spellcheck: "false" });
	// an empty text stands for no choice, as among the radios
	const entryList = (isSeveral || fieldData.required ? fieldData.options : ["", ...fieldData.options]).map((optionData, optionIndex) => {
		const isNone = !isSeveral && optionData === "";
		const itemNode = el("list-option", { role: "option", id: `${listName}-${optionIndex}`, class: isNone ? "option-none" : null, "aria-disabled": optionData.refusal ? "true" : null },
			isNone ? el("option-name") : createOptionParts(optionData));
		const optionEntry = {
			itemNode,
			optionData,
			takenId: isNone ? null : optionId(optionData),
			foldedText: isNone ? "" : foldText([optionName(optionData), optionData.shortName, optionData.hint, optionId(optionData)].join(" "))
		};
		entryByNode.set(itemNode, optionEntry);
		entryById.set(optionEntry.takenId, optionEntry);
		return optionEntry;
	});
	// no stop of the Tab key, which a list that scrolls is in some browsers
	const listNode = el("option-list", { role: "listbox", id: listName, tabindex: "-1", "aria-multiselectable": isSeveral ? "true" : null, hidden: true }, entryList.map((optionEntry) => optionEntry.itemNode));
	const noneNode = el("search-none", { hidden: true });
	const searchNode = el("form-search", null, inputNode, listNode, noneNode);
	// in the order of the presses, which the chosen buttons keep
	const takenIds = new Set();
	let activeEntry = null, isOpen = false;

	const readValue = () => isSeveral
		? entryList.filter((optionEntry) => takenIds.has(optionEntry.takenId)).map((optionEntry) => optionEntry.takenId)
		: takenIds.values().next().value ?? null;
	const openEntries = () => entryList.filter((optionEntry) => !optionEntry.itemNode.hidden && !optionEntry.optionData.refusal);
	const markActive = (nextEntry) => {
		activeEntry?.itemNode.classList.remove("active-option");
		activeEntry = nextEntry;
		if (!nextEntry) {
			inputNode.removeAttribute("aria-activedescendant");
			return;
		}
		nextEntry.itemNode.classList.add("active-option");
		inputNode.setAttribute("aria-activedescendant", nextEntry.itemNode.id);
		nextEntry.itemNode.scrollIntoView({ block: "nearest" });
	};
	const showFitting = (typedText) => {
		const typedWords = foldText(typedText).split(/\s+/);
		let shownCount = 0;
		for (const { itemNode, foldedText } of entryList) {
			itemNode.hidden = !typedWords.every((typedWord) => foldedText.includes(typedWord));
			shownCount += !itemNode.hidden;
		}
		listNode.hidden = shownCount === 0;
		noneNode.hidden = shownCount > 0;
	};
	const showTaken = () => {
		for (const { itemNode, takenId } of entryList) {
			itemNode.setAttribute("aria-selected", String(takenId === null ? takenIds.size === 0 : takenIds.has(takenId)));
		}
		if (!isSeveral) {
			return;
		}
		for (const chosenNode of searchNode.querySelectorAll(":scope > button")) {
			chosenNode.remove();
		}
		for (const takenId of takenIds) {
			const optionEntry = entryById.get(takenId);
			if (!optionEntry.chosenNode) {
				optionEntry.chosenNode = el("button", { type: "button", class: "chosen-option", disabled: Boolean(optionEntry.optionData.refusal) }, optionName(optionEntry.optionData));
				entryByNode.set(optionEntry.chosenNode, optionEntry);
			}
			inputNode.before(optionEntry.chosenNode);
		}
	};
	// the text of a choice is selected, so typing replaces it
	const restoreText = () => {
		const chosenEntry = isSeveral ? undefined : entryById.get(readValue());
		inputNode.value = chosenEntry?.takenId ? optionName(chosenEntry.optionData) : "";
		inputNode === document.activeElement && inputNode.select();
	};
	// the plane takes Escape on its way down, so an open list takes it before that, at the window
	const takeEscape = (keyEvent) => {
		if (keyEvent.key === "Escape" && keyEvent.composedPath().includes(searchNode)) {
			keyEvent.preventDefault();
			keyEvent.stopPropagation();
			closeList();
			restoreText();
		}
	};
	const openList = (typedText) => {
		isOpen = true;
		inputNode.setAttribute("aria-expanded", "true");
		showFitting(typedText);
		isSeveral || entryById.get(readValue())?.itemNode.scrollIntoView({ block: "nearest" });
		window.addEventListener("keydown", takeEscape, true);
	};
	const closeList = () => {
		isOpen = false;
		inputNode.setAttribute("aria-expanded", "false");
		listNode.hidden = true;
		noneNode.hidden = true;
		markActive(null);
		window.removeEventListener("keydown", takeEscape, true);
	};
	const takeEntry = (optionEntry) => {
		if (!optionEntry || optionEntry.optionData.refusal) {
			return;
		}
		const { takenId } = optionEntry, isSame = !isSeveral && takenId === readValue();
		if (isSeveral) {
			takenIds.delete(takenId) || takenIds.add(takenId);
		} else {
			takenIds.clear();
			takenId === null || takenIds.add(takenId);
		}
		showTaken();
		if (!isSeveral) {
			closeList();
		} else if (isOpen) {
			showFitting("");
		}
		restoreText();
		if (!isSame) {
			// a CustomEvent, to tell a change of the value from the typing of the person
			inputNode.dispatchEvent(new CustomEvent("input", { bubbles: true }));
			inputNode.dispatchEvent(new CustomEvent("change", { bubbles: true }));
		}
	};

	searchNode.addEventListener("focusin", (focusEvent) => {
		if (focusEvent.target !== inputNode) {
			return;
		}
		// the field names and describes the control only after it is made
		for (const attributeName of ["aria-labelledby", "aria-describedby"]) {
			inputNode.setAttribute(attributeName, searchNode.getAttribute(attributeName));
		}
		listNode.setAttribute("aria-labelledby", searchNode.getAttribute("aria-labelledby"));
		inputNode.select();
	});
	searchNode.addEventListener("focusout", (focusEvent) => {
		if (!searchNode.contains(focusEvent.relatedTarget)) {
			closeList();
			restoreText();
		}
	});
	searchNode.addEventListener("input", (inputEvent) => {
		if (inputEvent instanceof CustomEvent) {
			return;
		}
		// typed words are no value, so the form hears nothing of them
		inputEvent.stopPropagation();
		if (isOpen) {
			showFitting(inputNode.value);
		} else {
			openList(inputNode.value);
		}
		markActive(openEntries()[0] ?? null);
	});
	searchNode.addEventListener("change", (changeEvent) => {
		changeEvent instanceof CustomEvent || changeEvent.stopPropagation();
	});
	searchNode.addEventListener("click", (clickEvent) => {
		if (clickEvent.target === inputNode) {
			if (!isOpen && !inputNode.readOnly) {
				openList("");
				inputNode.select();
			}
			return;
		}
		const pressedNode = clickEvent.target.closest("list-option, button");
		if (pressedNode) {
			takeEntry(entryByNode.get(pressedNode));
			inputNode.focus();
		}
	});
	// the input keeps the focus at a press on the list
	listNode.addEventListener("mousedown", (pressEvent) => pressEvent.preventDefault());
	searchNode.addEventListener("keydown", (keyEvent) => {
		// a key that an input method is composing with is its own
		if (keyEvent.target !== inputNode || keyEvent.isComposing || inputNode.readOnly) {
			return;
		}
		if (keyEvent.key === "ArrowDown" || keyEvent.key === "ArrowUp") {
			keyEvent.preventDefault();
			if (!isOpen) {
				openList("");
				return;
			}
			const shownEntries = openEntries(), activeIndex = shownEntries.indexOf(activeEntry);
			const nextIndex = keyEvent.key === "ArrowDown" ? (activeIndex + 1) % shownEntries.length : (activeIndex > 0 ? activeIndex : shownEntries.length) - 1;
			markActive(shownEntries[nextIndex] ?? null);
		} else if (keyEvent.key === "Enter" && isOpen) {
			keyEvent.preventDefault();
			const shownEntries = openEntries();
			takeEntry(activeEntry ?? (shownEntries.length === 1 ? shownEntries[0] : null));
		} else if (keyEvent.key === "Backspace" && isOpen && isSeveral && inputNode.value === "") {
			takeEntry(entryById.get([...takenIds].pop()));
		}
	});

	return {
		node: searchNode,
		read: readValue,
		write(newValue) {
			const wantedIds = new Set((isSeveral ? newValue ?? [] : [newValue ?? ""]).map(String));
			takenIds.clear();
			// a value that is no option any more is left out
			for (const { takenId } of entryList) {
				wantedIds.has(takenId) && takenIds.add(takenId);
			}
			showTaken();
			restoreText();
		}
	};
}

function createTextControl(inputNode, fieldData) {
	return {
		node: inputNode,
		read: () => inputNode.value,
		write(newValue) {
			inputNode.value = newValue ?? "";
		},
		fault() {
			if (inputNode.value === "") {
				return "";
			}
			if (fieldData.max !== undefined && inputNode.value.length > fieldData.max) {
				return "long";
			}
			return fieldData.pattern !== undefined && !new RegExp(`^(?:${fieldData.pattern})$`, "u").test(inputNode.value) ? "wrong" : "";
		}
	};
}

/** A control of one text that is `null` where empty, and wrong where it is not written in the shape of its kind. */
function createShapedControl(inputNode, fieldData, valueShape) {
	const textControl = createTextControl(inputNode, fieldData);
	return {
		...textControl,
		read: () => inputNode.value || null,
		// what a person has typed only in part is no value, and only `badInput` tells of it
		fault: () => (inputNode.validity.badInput ? "wrong" : textControl.fault() || (inputNode.value !== "" && !valueShape.test(inputNode.value) ? "wrong" : ""))
	};
}

/** The options as rows of a table, by columns as a `table` block takes them, each input in the first cell of its row. `allNode` is the box for all, which `showAll` ticks by the rows. */
function createOptionTable(columnList, optionList, inputNodes, allNode) {
	const shownColumns = columnList.map((columnData, columnIndex) => {
		const columnFields = typeof columnData === "object" ? columnData : { label: columnData };
		return { ...columnFields, label: columnFields.label ?? columnFields.name, columnIndex };
	}).filter((columnData) => !columnData.hidden);
	const tableNode = el("table", null,
		el("thead", null, el("tr", null,
			el("th", { class: "row-pick" }, allNode && el("label", { class: "option-all" }, allNode, el("option-name"))),
			shownColumns.map((columnData) => el("th", { "data-kind": columnData.kind }, columnData.label)))),
		el("tbody", null, optionList.map((optionData, optionIndex) => {
			const inputNode = inputNodes[optionIndex];
			// the row of no choice: its word comes from the stylesheet of the language, and names its radio
			if (optionData === "") {
				inputNode.setAttribute("aria-labelledby", `${inputNode.name}-none`);
				return el("tr", null, el("td", { class: "row-pick" }, inputNode),
					el("td", { colspan: shownColumns.length }, el("label", { class: "option-none" }, el("option-name", { id: `${inputNode.name}-none` }))));
			}
			const noteText = optionData.refusal || optionData.hint, rowCells = optionData.cells ?? [optionData.name ?? optionId(optionData)];
			const cellNodes = shownColumns.map((columnData, cellIndex) => {
				const cellContent = valueNode(Array.isArray(rowCells) ? rowCells[columnData.columnIndex] : rowCells[columnData.name], columnData);
				return el("td", { "data-column": columnData.label, "data-kind": columnData.kind },
					cellIndex === 0 ? [el("option-name", null, cellContent), noteText ? el("small", null, noteText) : null] : cellContent);
			});
			inputNode.disabled = Boolean(optionData.refusal);
			inputNode.setAttribute("aria-label", optionData.name ?? cellNodes[0]?.firstElementChild.textContent ?? "");
			return el("tr", null, el("td", { class: "row-pick" }, inputNode), cellNodes);
		})));
	const showAll = () => {
		if (!allNode) {
			return;
		}
		let openCount = 0, takenCount = 0;
		for (const inputNode of inputNodes) {
			if (!inputNode.disabled) {
				openCount += 1;
				takenCount += inputNode.checked;
			}
		}
		allNode.checked = takenCount > 0 && takenCount === openCount;
		allNode.indeterminate = takenCount > 0 && takenCount < openCount;
	};
	tableNode.addEventListener("click", (clickEvent) => {
		if (clickEvent.target === allNode) {
			for (const inputNode of inputNodes) {
				inputNode.disabled || (inputNode.checked = allNode.checked);
			}
		} else if (!clickEvent.target.matches("input")) {
			// a link and a button in a cell do their own work alone
			const pressedPart = clickEvent.target.closest("a, button, tbody > tr");
			pressedPart?.matches("tr") && pressedPart.querySelector("input").click();
			return;
		}
		showAll();
	});
	return { tableNode, showAll };
}

/** Native radios of one name, so the arrow keys work with no code; tabs and the rows of a table are the same ones, drawn by the stylesheet. */
function createRadioControl(optionList, showsAs, isRequired, columnList) {
	choiceNumber += 1;
	const inputNodes = optionList.map((optionData) => el("input", { type: "radio", name: `mlt-choice-${choiceNumber}`, value: optionId(optionData), required: isRequired }));
	const choiceNode = el("form-choice", { "data-shows": showsAs }, columnList
		? createOptionTable(columnList, optionList, inputNodes).tableNode
		: optionList.map((optionData, optionIndex) => createOptionLabel(inputNodes[optionIndex], optionData, showsAs === "tabs")));
	return {
		node: choiceNode,
		read: () => inputNodes.find((inputNode) => inputNode.checked)?.value || null,
		write(newValue) {
			for (const inputNode of inputNodes) {
				inputNode.checked = inputNode.value === String(newValue ?? "");
			}
		}
	};
}

/** For a kind that nobody types: the value is shown as a view shows it, and sent as it came. */
function createShownControl(fieldData) {
	const shownNode = el("form-value");
	let keptValue = null;
	return {
		node: shownNode,
		read: () => keptValue,
		write(newValue) {
			keptValue = newValue ?? null;
			replaceChildren(shownNode, valueNode(keptValue, fieldData));
		}
	};
}

export const FIELD_KINDS = {
	link: createShownControl,
	image: createShownControl,
	bytes: createShownControl,
	period: createShownControl,
	list: createShownControl,

	text: (fieldData) => createTextControl(el("input", { type: "text", autocomplete: "off" }), fieldData),

	password: (fieldData) => createTextControl(el("input", { type: "password", autocomplete: "off" }), fieldData),

	long: (fieldData) => createTextControl(el("textarea", { rows: 4 }), fieldData),

	/** Typed only where the field says `isTyped`, else shown. */
	code(fieldData) {
		if (!fieldData.isTyped) {
			return createShownControl(fieldData);
		}
		const codeNode = el("textarea", { rows: 8, wrap: "off", spellcheck: "false", autocomplete: "off", autocapitalize: "off", "data-language": fieldData.language });
		return { ...createTextControl(codeNode, fieldData), read: () => codeNode.value || null };
	},

	day: (fieldData) => createShapedControl(el("input", { type: "date" }), fieldData, DAY_SHAPE),

	clock: (fieldData) => createShapedControl(el("input", { type: "time" }), fieldData, CLOCK_SHAPE),

	mail: (fieldData) => createShapedControl(el("input", { type: "email", inputmode: "email", autocomplete: "off" }), fieldData, MAIL_SHAPE),

	phone: (fieldData) => createShapedControl(el("input", { type: "tel", autocomplete: "off" }), fieldData, PHONE_SHAPE),

	number(fieldData) {
		// with a step the browser counts it from the min of the input, or from 0
		const inputNode = el("input", { type: "number", step: fieldData.step ?? "any", min: fieldData.step === undefined ? null : fieldData.min });
		return {
			node: inputNode,
			read: () => (inputNode.value === "" ? null : inputNode.valueAsNumber),
			write(newValue) {
				inputNode.value = newValue ?? "";
			},
			fault() {
				if (inputNode.validity.badInput) {
					return "wrong";
				}
				if (inputNode.value === "") {
					return "";
				}
				return inputNode.valueAsNumber < fieldData.min ? "low" : inputNode.valueAsNumber > fieldData.max ? "high" : inputNode.validity.stepMismatch ? "wrong" : "";
			}
		};
	},

	flag(fieldData) {
		if (fieldData.isOpen) {
			const radioControl = createRadioControl([{ id: true, name: "" }, { id: false, name: "" }], "radio", fieldData.required);
			// the words Yes and No come from the stylesheet of the language
			radioControl.node.firstElementChild.classList.add("option-yes");
			radioControl.node.lastElementChild.classList.add("option-no");
			return {
				...radioControl,
				read() {
					const chosenText = radioControl.read();
					return chosenText === null ? null : chosenText === "true";
				}
			};
		}
		const inputNode = el("input", { type: "checkbox" });
		return {
			node: inputNode,
			read: () => inputNode.checked,
			write(newValue) {
				inputNode.checked = newValue === true;
			}
		};
	},

	choice(fieldData) {
		if (takesSearch(fieldData)) {
			return createSearchControl(fieldData, false);
		}
		const showsAs = fieldData.columns ? "table" : fieldData.shows ?? (fieldData.options.length <= 7 && fieldData.options.some((optionData) => optionData.hint || optionData.fields) ? "radio" : "menu");
		if (showsAs === "menu") {
			const selectNode = el("select", null, el("option", { value: "" }), ...fieldData.options.map((optionData) =>
				el("option", { value: optionId(optionData), title: optionData.hint, disabled: Boolean(optionData.refusal) }, optionData.refusal ? `${optionName(optionData)} (${optionData.refusal})` : optionName(optionData))));
			return {
				node: selectNode,
				read: () => selectNode.value || null,
				write(newValue) {
					// a value that is no option any more leaves the field empty, to be chosen again
					selectNode.value = newValue ?? "";
				}
			};
		}
		const radioControl = createRadioControl(fieldData.required ? fieldData.options : ["", ...fieldData.options], showsAs, fieldData.required, fieldData.columns);
		fieldData.required || fieldData.columns || radioControl.node.firstElementChild.classList.add("option-none");
		return radioControl;
	},

	several(fieldData) {
		if (takesSearch(fieldData)) {
			return createSearchControl(fieldData, true);
		}
		const inputNodes = fieldData.options.map((optionData) => el("input", { type: "checkbox", value: optionId(optionData) }));
		const optionTable = fieldData.columns && createOptionTable(fieldData.columns, fieldData.options, inputNodes, el("input", { type: "checkbox" }));
		return {
			node: optionTable
				? el("form-options", { "data-shows": "table" }, optionTable.tableNode)
				: el("form-options", null, ...fieldData.options.map((optionData, optionIndex) => createOptionLabel(inputNodes[optionIndex], optionData))),
			read: () => inputNodes.filter((inputNode) => inputNode.checked).map((inputNode) => inputNode.value),
			write(newValue) {
				const takenIds = new Set((newValue ?? []).map(String));
				for (const inputNode of inputNodes) {
					inputNode.checked = takenIds.has(inputNode.value);
				}
				optionTable?.showAll();
			}
		};
	},

	/** The person sees local time. The value is UTC, as `2026-05-04T09:30:00.000Z`. */
	moment() {
		const inputNode = el("input", { type: "datetime-local" });
		return {
			node: inputNode,
			read: () => (inputNode.value === "" ? null : new Date(inputNode.value).toISOString()),
			write(newValue) {
				if (!newValue) {
					inputNode.value = "";
					return;
				}
				const shownDate = momentDate(newValue);
				inputNode.value = new Date(shownDate.getTime() - shownDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
			},
			fault: () => (inputNode.validity.badInput ? "wrong" : "")
		};
	},

	/** The value is `#rrggbb`, or null. A native picker cannot be empty, so the code beside it holds the value. */
	colour() {
		const pickerNode = el("input", { type: "color", tabindex: "-1", "aria-hidden": "true" });
		const codeNode = el("input", { type: "text", autocomplete: "off", spellcheck: "false", placeholder: "#rrggbb" });
		const readCode = () => {
			const shortMatch = /^#([\da-f])([\da-f])([\da-f])$/i.exec(codeNode.value.trim());
			return (shortMatch ? `#${shortMatch.slice(1).map((hexDigit) => hexDigit + hexDigit).join("")}` : codeNode.value.trim()).toLowerCase();
		};
		const isColour = () => /^#[\da-f]{6}$/.test(readCode());
		pickerNode.addEventListener("input", () => { codeNode.value = pickerNode.value; });
		codeNode.addEventListener("input", () => { isColour() && (pickerNode.value = readCode()); });
		return {
			node: el("form-colour", null, pickerNode, codeNode),
			read: () => readCode() || null,
			write(newValue) {
				codeNode.value = newValue ?? "";
				isColour() && (pickerNode.value = readCode());
			},
			fault: () => (readCode() === "" || isColour() ? "" : "wrong")
		};
	},

	/** The value is a File, or null. A browser lets no script fill it, so `write` does nothing. */
	file() {
		const inputNode = el("input", { type: "file" });
		return { node: inputNode, read: () => inputNode.files[0] ?? null, write() {} };
	},

	/** One record of the collection the field names. The application gives the records. */
	record: (fieldData, formTools) => FIELD_KINDS.choice({ ...fieldData, options: formTools.records(fieldData.collection) }),

	/** A record of `people`, or of the collection the field names. */
	person: (fieldData, formTools) => FIELD_KINDS.record({ ...fieldData, collection: fieldData.collection ?? "people" }, formTools),

	/** A record of `groups`, or of the collection the field names. */
	team: (fieldData, formTools) => FIELD_KINDS.record({ ...fieldData, collection: fieldData.collection ?? "groups" }, formTools),

	/** Radios over the options, each drawn by its icon: its `icon`, or its `id`. */
	icon: (fieldData) => FIELD_KINDS.choice({
		...fieldData,
		shows: "radio",
		options: fieldData.options.map((optionData) => ({ ...(typeof optionData === "object" ? optionData : { id: optionData, name: optionData }), icon: optionData.icon ?? optionId(optionData) }))
	}),

	/** A list of rows, each with the fields of `fieldData.fields`. `findFaults` gets the values of all rows and gives the faults that only they together show. */
	rows(fieldData, formTools, findFaults) {
		const listNode = el("form-list");
		const rowGroups = new Map();
		const addRow = (rowValues) => {
			const rowGroup = new FieldGroup(fieldData.fields, formTools, rowValues);
			const rowNode = el("form-item", null, ...rowGroup.nodes.values(), el("button", { type: "button", class: "button-remove command" }));
			rowGroups.set(rowNode, rowGroup);
			listNode.append(rowNode);
			return rowNode;
		};
		const rowsNode = el("form-rows", null, listNode, el("button", { type: "button", class: "button-add command" }));
		rowsNode.addEventListener("click", (clickEvent) => {
			const buttonNode = clickEvent.target.closest("button");
			if (buttonNode?.parentNode === rowsNode) {
				const addedNode = addRow({});
				// never an input of a block of the row; a block around the whole list is another matter
				[...addedNode.querySelectorAll("input, select, textarea")].find((inputNode) => !addedNode.contains(inputNode.closest("form-block")))?.focus();
			} else if (buttonNode?.matches(".button-remove") && rowGroups.delete(buttonNode.parentNode)) {
				buttonNode.parentNode.remove();
				rowsNode.lastElementChild.focus();
			} else {
				return;
			}
			rowsNode.dispatchEvent(new Event("input", { bubbles: true }));
		});
		return {
			node: rowsNode,
			read: () => [...rowGroups.values()].map((rowGroup) => rowGroup.values()),
			write(newValue) {
				rowGroups.clear();
				listNode.replaceChildren();
				(newValue ?? []).forEach(addRow);
			},
			fault() {
				const shownGroups = [...rowGroups.values()];
				const foundFaults = findFaults?.(shownGroups.map((rowGroup) => rowGroup.values())) ?? [];
				// every row is checked, so each wrong field is marked at once
				return shownGroups.filter((rowGroup, rowIndex) => !rowGroup.check(foundFaults[rowIndex])).length > 0 ? "inside" : "";
			},
			// by the number of the row, from 0
			refuse(faultTexts) {
				const shownGroups = [...rowGroups.values()];
				return Object.entries(faultTexts).flatMap(([rowNumber, rowTexts]) => shownGroups[rowNumber] && typeof rowTexts === "object" && rowTexts !== null
					? shownGroups[rowNumber].refuse(rowTexts).map((faultLine) => `${rowNumber}.${faultLine}`)
					: faultLines(rowNumber, rowTexts));
			}
		};
	},

	/** Names with values, typed as rows. The value is a record of texts by name. */
	map(fieldData, formTools) {
		// the names of the two fields are the map's own, so the words of their labels reach no field of a service
		const rowsControl = FIELD_KINDS.rows({ ...fieldData, fields: [{ name: "mapName", kind: "text" }, { name: "mapValue", kind: "text" }] }, formTools, (rowList) => {
			const takenNames = new Set();
			return rowList.map(({ mapName, mapValue }) => {
				const isWrong = mapName === "" ? mapValue !== "" : takenNames.has(mapName);
				takenNames.add(mapName);
				return isWrong ? { mapName: "wrong" } : {};
			});
		});
		return {
			node: rowsControl.node,
			fault: rowsControl.fault,
			// `Object.fromEntries` and `Object.entries` keep `__proto__` a name like any other
			read: () => Object.fromEntries(rowsControl.read().filter(({ mapName }) => mapName !== "").map(({ mapName, mapValue }) => [mapName, mapValue])),
			write(newValue) {
				rowsControl.write(Object.entries(newValue ?? {}).map(([mapName, mapValue]) => ({ mapName, mapValue })));
			}
		};
	},

	/** Fields of its own, to any depth. The value is a record by their names. */
	group(fieldData, formTools) {
		const groupNode = el("form-group");
		let innerGroup;
		return {
			node: groupNode,
			read: () => innerGroup.values(),
			write(newValue) {
				innerGroup = new FieldGroup(fieldData.fields, formTools, newValue ?? {});
				replaceChildren(groupNode, ...innerGroup.nodes.values());
			},
			fault: () => (innerGroup.check() ? "" : "inside"),
			refuse: (faultTexts) => innerGroup.refuse(faultTexts)
		};
	},

	/** A text to copy. An address is a link too, and is copied where the browser blocks its tab. It is no value of the form. */
	copy() {
		const copyButton = el("button", { type: "button", class: "button-copy command", "data-i": "copy" });
		const copyNode = el("form-copy", null, el("a"), copyButton);
		copyNode.addEventListener("click", async (clickEvent) => {
			const isLink = clickEvent.target.closest("a[href]") !== null;
			if (!isLink && clickEvent.target !== copyButton || isLink && (clickEvent.metaKey || clickEvent.ctrlKey || clickEvent.shiftKey || clickEvent.altKey)) {
				return;
			}
			clickEvent.preventDefault();
			if (isLink && openTab(copyNode.firstElementChild.href)) {
				return;
			}
			// selected first, so a person can still copy it where the clipboard is refused
			getSelection().selectAllChildren(copyNode.firstElementChild);
			try {
				// a page with no clipboard throws here too
				await navigator.clipboard.writeText(copyNode.firstElementChild.textContent);
			} catch {
				copyButton.dataset.i = "copy";
				copyNode.classList.remove("copied", "blocked");
				copyNode.classList.add("refused");
				return;
			}
			copyNode.classList.remove("refused");
			copyButton.dataset.i = "check";
			copyNode.classList.add("copied");
			copyNode.classList.toggle("blocked", isLink);
		});
		return {
			node: copyNode,
			read: () => undefined,
			write(newValue) {
				copyNode.firstElementChild.replaceWith(el("a", { href: /^https?:/.test(newValue) ? newValue : null, target: "_blank", rel: "noopener" }, newValue ?? ""));
			}
		};
	}
};
