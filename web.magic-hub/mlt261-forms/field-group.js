// The fields that stand together: those of a form, or those of one row in a list of rows. See docs/fields.md.

import { buttonIcon, buttonNode } from "../mlt261/buttons.js";
import { el, replaceChildren } from "../mlt261/markup.js";
import { optionId } from "../mlt261/values.js";
import { FIELD_KINDS, fieldKindIcon } from "./field-kinds.js";

let lastNumber = 0;

/** What the service refused and no field shows, a line a text: the path of names, then the text. */
export const faultLines = (faultPath, faultValue) => typeof faultValue === "object" && faultValue !== null
	? Object.entries(faultValue).flatMap(([innerName, innerValue]) => faultLines(`${faultPath}.${innerName}`, innerValue))
	: [`${faultPath}: ${faultValue}`];

export class FieldGroup {
	/** The element of each visible field, by its name. The form places them. */
	nodes = new Map();

	#fieldEntries = new Map();

	/** `formTools` holds `controls`, `records`, `find`, `findChosen` and `blocks` of the form. `startValues` go before the defaults of the fields. */
	constructor(fieldList, formTools, startValues = {}) {
		const takenFields = [...fieldList];
		for (const [fieldIndex, fieldData] of takenFields.entries()) {
			if (this.#fieldEntries.has(fieldData.name)) {
				throw new Error(`mlt: two fields have the name '${fieldData.name}'`);
			}
			// the fields an option brings are taken in right after their choice, by this same walk
			if (fieldData.kind === "choice") {
				takenFields.splice(fieldIndex + 1, 0, ...(fieldData.options ?? []).flatMap((optionData) => (optionData.fields ?? []).map((broughtData) =>
					// the id as the choice reads it, and as a read-only one keeps it
					({ when: { field: fieldData.name, is: [optionId(optionData), optionData.id ?? optionData] }, ...broughtData }))));
			}
			const startValue = startValues[fieldData.name] ?? fieldData.value ?? null;
			if (fieldData.hidden) {
				this.#fieldEntries.set(fieldData.name, { fieldData, startValue });
				continue;
			}
			// a block is no control, so no control of the application replaces it
			if (fieldData.kind === "block") {
				if (!formTools.blocks) {
					throw new Error(`mlt: the field '${fieldData.name}' is of the kind 'block', and the form has no blocks`);
				}
				this.#fieldEntries.set(fieldData.name, { fieldData });
				this.#buildBlock(fieldData, formTools.blocks);
				continue;
			}
			const createControl = formTools.controls.byName?.[fieldData.name] ?? formTools.controls.byKind?.[fieldData.kind] ?? FIELD_KINDS[fieldData.kind];
			if (createControl === undefined) {
				throw new Error(`mlt: the field '${fieldData.name}' is of an unknown kind '${fieldData.kind}'`);
			}
			const fieldControl = createControl(fieldData, formTools);
			fieldControl.write(startValue);
			this.#fieldEntries.set(fieldData.name, { fieldData, startValue, fieldControl, errorNode: this.#buildRow(fieldData, fieldControl) });
		}
		this.#showFields();
	}

	/** The element of a field: label, control, hint and error. Returns the element of the error. */
	#buildRow(fieldData, fieldControl) {
		lastNumber += 1;
		const fieldId = `mlt-field-${lastNumber}`;
		const labelNode = el("label", { id: `${fieldId}-label`, for: fieldId, class: fieldData.label ? null : `label-${fieldData.name}`, "data-icon": fieldData.icon ?? fieldKindIcon(fieldData.kind) }, fieldData.label);
		const errorNode = el("form-error", { id: `${fieldId}-error`, role: "alert" });
		fieldControl.node.id = fieldId;
		fieldControl.node.setAttribute("aria-labelledby", labelNode.id);
		const unitText = fieldData.kind === "percent" ? "%" : fieldData.unit, unitNode = unitText && el("form-unit", { id: `${fieldId}-unit` }, unitText);
		fieldControl.node.setAttribute("aria-describedby", `${unitNode ? `${unitNode.id} ` : ""}${fieldId}-hint ${errorNode.id}`);
		if (fieldControl.node.matches("input, select, textarea")) {
			fieldData.required && fieldControl.node.setAttribute("aria-required", "true");
		} else {
			fieldControl.node.setAttribute("role", "group");
		}
		if (fieldData.readOnly) {
			for (const partNode of [fieldControl.node, ...fieldControl.node.querySelectorAll("*")]) {
				// the buttons and inputs of a block are its own, and change no value
				if (fieldControl.node.contains(partNode.closest("form-block"))) {
					continue;
				}
				if (partNode.matches("textarea, input:not([type=checkbox], [type=radio], [type=file])")) {
					partNode.readOnly = true;
				} else if (partNode.matches("input, select, button")) {
					partNode.disabled = true;
				}
			}
		}
		if (fieldData.hasGo) {
			// the stylesheet sees by the placeholder whether something is typed
			fieldControl.node.placeholder ||= " ";
		}
		const rowNode = el("form-row", { "data-kind": fieldData.kind, class: fieldData.required ? "required" : null }, labelNode, fieldControl.node, fieldData.hasGo && el("button", { type: "submit", class: "button-go", "data-i": buttonIcon("go") }), unitNode, el("form-hint", { id: `${fieldId}-hint` }, fieldData.hint), errorNode);
		rowNode.addEventListener("input", (inputEvent) => {
			// a list and a group may hold a block, and typing there changes no field
			if (rowNode.contains(inputEvent.target.closest("form-block"))) {
				return;
			}
			this.#markField(fieldData.name, "");
			this.#showFields();
		});
		// a control that learns later that its value is wrong
		rowNode.addEventListener("control-fault", (faultEvent) => {
			faultEvent.stopPropagation();
			this.#markField(fieldData.name, fieldControl.fault());
		});
		this.nodes.set(fieldData.name, rowNode);
		return errorNode;
	}

	/** The row of a `block` field: its label, and what `blocks` of the application gives for it, at once or when it comes into view. */
	#buildBlock(fieldData, readBlocks) {
		lastNumber += 1;
		const labelNode = fieldData.label ? el("label", { id: `mlt-field-${lastNumber}-label` }, fieldData.label) : null;
		const blockNode = el("form-block", labelNode && { role: "group", "aria-labelledby": labelNode.id });
		const rowNode = el("form-row", { "data-kind": "block" }, labelNode, blockNode);
		const showBlock = async () => {
			// the line of a failure goes first, so its retry cannot be pressed twice
			replaceChildren(blockNode);
			try {
				let shownContent = readBlocks(fieldData);
				// what is given at once is shown at once: an `await` would put it off by a turn
				if (typeof shownContent?.then === "function") {
					rowNode.setAttribute("aria-busy", "true");
					shownContent = await shownContent;
				}
				replaceChildren(blockNode, shownContent);
			} catch (readError) {
				const retryNode = buttonNode("retry", null, { look: "command" });
				retryNode.addEventListener("click", () => {
					// the pressed button goes away, so the block holds the focus while it is read again
					blockNode.tabIndex = -1;
					blockNode.focus();
					showBlock();
				});
				replaceChildren(blockNode, el("p", { role: "alert" }, readError.detail ?? readError.message, retryNode));
				// only a press puts the focus on the block, and it may have moved on since
				if (document.activeElement === blockNode) {
					retryNode.focus();
				}
			}
			rowNode.removeAttribute("aria-busy");
		};
		if (fieldData.address) {
			// a row that `when` hides is in no view, so it is read only once it is shown
			const viewObserver = new IntersectionObserver((viewEntries) => {
				if (viewEntries.some((viewEntry) => viewEntry.isIntersecting)) {
					viewObserver.disconnect();
					showBlock();
				}
			});
			viewObserver.observe(rowNode);
		} else {
			showBlock();
		}
		this.nodes.set(fieldData.name, rowNode);
	}

	/** A field with `when` is shown while the field it names is shown and has one of the values. That field is declared before it. */
	#showFields() {
		for (const fieldEntry of this.#fieldEntries.values()) {
			const showRule = fieldEntry.fieldData.when;
			const askedEntry = showRule && this.#fieldEntries.get(showRule.field);
			fieldEntry.isShown = !showRule || (askedEntry?.isShown === true && showRule.is.includes(this.#readField(askedEntry)));
			if (this.nodes.has(fieldEntry.fieldData.name)) {
				this.nodes.get(fieldEntry.fieldData.name).hidden = !fieldEntry.isShown;
			}
		}
	}

	#readField({ fieldData, startValue, fieldControl }) {
		// a block is no value, whatever its declaration or the start values say
		if (fieldData.kind === "block") {
			return undefined;
		}
		return fieldData.hidden || fieldData.readOnly ? startValue : fieldControl.read();
	}

	/** `faultCode` is a word of the stylesheet of the language, `faultText` a text of the service. Both empty: the field is right. */
	#markField(fieldName, faultCode, faultText = "") {
		const { fieldControl, errorNode } = this.#fieldEntries.get(fieldName);
		errorNode.className = faultCode;
		errorNode.textContent = faultText;
		fieldControl.node.setAttribute("aria-invalid", String(faultCode !== "" || faultText !== ""));
	}

	/** The values by field name. A field that is not shown has none. */
	values() {
		const groupValues = {};
		for (const [fieldName, fieldEntry] of this.#fieldEntries) {
			const fieldValue = fieldEntry.isShown ? this.#readField(fieldEntry) : undefined;
			if (fieldValue !== undefined) {
				groupValues[fieldName] = fieldValue;
			}
		}
		return groupValues;
	}

	/** Mark every wrong field at itself. `knownFaults` holds the codes that the holder of this group found, by field name. Returns whether all are right. */
	check(knownFaults = {}) {
		let isRight = true;
		for (const [fieldName, { fieldData, fieldControl, isShown }] of this.#fieldEntries) {
			if (!isShown || !fieldControl || fieldData.readOnly) {
				continue;
			}
			const fieldValue = fieldControl.read();
			// `false` answers an open flag, and leaves a plain one empty
			const isEmpty = fieldValue === null || (fieldValue === false && !fieldData.isOpen) || (typeof fieldValue === "string" && fieldValue.trim() === "") || (Array.isArray(fieldValue) && fieldValue.length === 0) || (fieldData.kind === "map" && Object.keys(fieldValue).length === 0);
			const faultCode = knownFaults[fieldName] || fieldControl.fault?.() || (fieldData.required && isEmpty ? "required" : "");
			this.#markField(fieldName, faultCode);
			isRight = isRight && faultCode === "";
		}
		return isRight;
	}

	/**
	 * Show what the service refused, at the fields it names. A record in place of a text names the fields inside one.
	 * Returns the texts of the fields that are not on screen.
	 */
	refuse(faultTexts) {
		const otherTexts = [];
		for (const [fieldName, faultText] of Object.entries(faultTexts)) {
			const fieldEntry = this.#fieldEntries.get(fieldName);
			// a block and a hidden field have no control, so no place for a text
			const isOnScreen = fieldEntry?.isShown && fieldEntry.fieldControl;
			const isRecord = typeof faultText === "object" && faultText !== null;
			if (isOnScreen && !isRecord) {
				this.#markField(fieldName, "", faultText);
			} else if (isOnScreen && fieldEntry.fieldControl.refuse) {
				otherTexts.push(...fieldEntry.fieldControl.refuse(faultText).map((faultLine) => `${fieldName}.${faultLine}`));
			} else {
				otherTexts.push(...faultLines(fieldName, faultText));
			}
		}
		return otherTexts;
	}
}
