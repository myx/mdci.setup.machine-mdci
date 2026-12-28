// The controls of the known kinds of field. See README, "A control of your own", for what a control is.

import { el, openTab, replaceChildren } from "../mlt261/markup.js";
import { momentDate, optionId, optionName, valueNode } from "../mlt261/values.js";
import { FieldGroup } from "./field-group.js";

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
	code: createShownControl,
	bytes: createShownControl,
	period: createShownControl,
	list: createShownControl,

	text: (fieldData) => createTextControl(el("input", { type: "text", autocomplete: "off" }), fieldData),

	password: (fieldData) => createTextControl(el("input", { type: "password", autocomplete: "off" }), fieldData),

	long: (fieldData) => createTextControl(el("textarea", { rows: 4 }), fieldData),

	number(fieldData) {
		const inputNode = el("input", { type: "number", step: "any" });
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
				return inputNode.valueAsNumber < fieldData.min ? "low" : inputNode.valueAsNumber > fieldData.max ? "high" : "";
			}
		};
	},

	flag() {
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
		const selectNode = el("select", null, el("option", { value: "" }), ...fieldData.options.map((optionData) => el("option", { value: optionId(optionData) }, optionName(optionData))));
		return {
			node: selectNode,
			read: () => selectNode.value || null,
			write(newValue) {
				// a value that is no option any more leaves the field empty, to be chosen again
				selectNode.value = newValue ?? "";
			}
		};
	},

	several(fieldData) {
		const inputNodes = fieldData.options.map((optionData) => el("input", { type: "checkbox", value: optionId(optionData) }));
		return {
			node: el("form-options", null, ...fieldData.options.map((optionData, optionIndex) => el("label", null, inputNodes[optionIndex], optionName(optionData)))),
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

	/** A list of rows, each with the fields of `fieldData.fields`. */
	rows(fieldData, formTools) {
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
			// every row is checked, so each wrong field is marked at once
			fault: () => ([...rowGroups.values()].filter((rowGroup) => !rowGroup.check()).length > 0 ? "inside" : "")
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
			await navigator.clipboard.writeText(copyNode.firstElementChild.textContent);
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
