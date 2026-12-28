// The controls of the known kinds of field. See README, "A control of your own", for what a control is.

import { el, openTab, replaceChildren } from "../mlt261/markup.js";
import { CLOCK_SHAPE, DAY_SHAPE, MAIL_SHAPE, PHONE_SHAPE, momentDate, optionId, optionName, valueNode } from "../mlt261/values.js";
import { FieldGroup, faultLines } from "./field-group.js";

let choiceNumber = 0;

/** One option to tick or to pick: the input, the name, and the hint or the reason why it cannot be chosen. */
function createOptionLabel(inputNode, optionData, isShort = false) {
	const noteText = optionData.refusal || optionData.hint;
	inputNode.disabled = Boolean(optionData.refusal);
	return el("label", null, inputNode,
		el("option-name", { "data-icon": optionData.icon, title: isShort && optionData.shortName ? optionName(optionData) : null }, isShort && optionData.shortName || optionName(optionData)),
		noteText ? el("small", null, noteText) : null);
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

/** Native radios of one name, so the arrow keys work with no code; tabs are the same ones, drawn by the stylesheet. */
function createRadioControl(optionList, showsAs, isRequired) {
	choiceNumber += 1;
	const inputNodes = [];
	const choiceNode = el("form-choice", { "data-shows": showsAs }, optionList.map((optionData) => {
		const inputNode = el("input", { type: "radio", name: `mlt-choice-${choiceNumber}`, value: optionId(optionData), required: isRequired });
		inputNodes.push(inputNode);
		return createOptionLabel(inputNode, optionData, showsAs === "tabs");
	}));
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
		const showsAs = fieldData.shows ?? (fieldData.options.length <= 7 && fieldData.options.some((optionData) => optionData.hint || optionData.fields) ? "radio" : "menu");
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
		const radioControl = createRadioControl(fieldData.required ? fieldData.options : ["", ...fieldData.options], showsAs, fieldData.required);
		fieldData.required || radioControl.node.firstElementChild.classList.add("option-none");
		return radioControl;
	},

	several(fieldData) {
		const inputNodes = fieldData.options.map((optionData) => el("input", { type: "checkbox", value: optionId(optionData) }));
		return {
			node: el("form-options", null, ...fieldData.options.map((optionData, optionIndex) => createOptionLabel(inputNodes[optionIndex], optionData))),
			read: () => inputNodes.filter((inputNode) => inputNode.checked).map((inputNode) => inputNode.value),
			write(newValue) {
				for (const inputNode of inputNodes) {
					inputNode.checked = (newValue ?? []).map(String).includes(inputNode.value);
				}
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
				addRow({}).querySelector("input, select, textarea")?.focus();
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
