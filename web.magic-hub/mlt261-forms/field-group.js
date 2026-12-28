// The fields that stand together: those of a form, or those of one row in a list of rows. See README.

import { el } from "../mlt261/markup.js";
import { optionId } from "../mlt261/values.js";
import { FIELD_KINDS } from "./field-kinds.js";

let lastNumber = 0;

/** What the service refused and no field shows, a line a text: the path of names, then the text. */
export const faultLines = (faultPath, faultValue) => typeof faultValue === "object" && faultValue !== null
	? Object.entries(faultValue).flatMap(([innerName, innerValue]) => faultLines(`${faultPath}.${innerName}`, innerValue))
	: [`${faultPath}: ${faultValue}`];

export class FieldGroup {
	/** The element of each visible field, by its name. The form places them. */
	nodes = new Map();

	#fieldEntries = new Map();

	/** `formTools` holds `controls` and `records` of the form. `startValues` go before the defaults of the fields. */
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
		const labelNode = el("label", { id: `${fieldId}-label`, for: fieldId, class: fieldData.label ? null : `label-${fieldData.name}` }, fieldData.label);
		const errorNode = el("form-error", { id: `${fieldId}-error`, role: "alert" });
		fieldControl.node.id = fieldId;
		fieldControl.node.setAttribute("aria-labelledby", labelNode.id);
		const unitNode = fieldData.unit && el("form-unit", { id: `${fieldId}-unit` }, fieldData.unit);
		fieldControl.node.setAttribute("aria-describedby", `${unitNode ? `${unitNode.id} ` : ""}${fieldId}-hint ${errorNode.id}`);
		if (fieldControl.node.matches("input, select, textarea")) {
			fieldData.required && fieldControl.node.setAttribute("aria-required", "true");
		} else {
			fieldControl.node.setAttribute("role", "group");
		}
		if (fieldData.readOnly) {
			for (const partNode of [fieldControl.node, ...fieldControl.node.querySelectorAll("*")]) {
				if (partNode.matches("textarea, input:not([type=checkbox], [type=radio], [type=file])")) {
					partNode.readOnly = true;
				} else if (partNode.matches("input, select, button")) {
					partNode.disabled = true;
				}
			}
		}
		const rowNode = el("form-row", { "data-kind": fieldData.kind, class: fieldData.required ? "required" : null }, labelNode, fieldControl.node, unitNode, el("form-hint", { id: `${fieldId}-hint` }, fieldData.hint), errorNode);
		rowNode.addEventListener("input", () => {
			this.#markField(fieldData.name, "");
			this.#showFields();
		});
		this.nodes.set(fieldData.name, rowNode);
		return errorNode;
	}

	/** A field with `when` is shown while the field it names is shown and has one of the values. That field is declared before it. */
	#showFields() {
		for (const fieldEntry of this.#fieldEntries.values()) {
			const showRule = fieldEntry.fieldData.when;
			const askedEntry = showRule && this.#fieldEntries.get(showRule.field);
			fieldEntry.isShown = !showRule || (askedEntry?.isShown === true && showRule.is.includes(this.#readField(askedEntry)));
			if (fieldEntry.fieldControl) {
				this.nodes.get(fieldEntry.fieldData.name).hidden = !fieldEntry.isShown;
			}
		}
	}

	#readField({ fieldData, startValue, fieldControl }) {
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
			const isOnScreen = fieldEntry?.isShown && this.nodes.has(fieldName);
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
