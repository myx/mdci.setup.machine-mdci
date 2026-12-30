// The kinds of field that write while a person types, or are typed in several parts. See docs/fields.md.

import { buttonNode } from "../mlt261/buttons.js";
import { followPointer } from "../mlt261/drag.js";
import { el, replaceChildren } from "../mlt261/markup.js";
import { openPanel } from "../mlt261/panel.js";
import { phoneFormat, plainPhone } from "../mlt261/phone-groups.js";
import { MONTH_SHAPE, PERIOD_UNITS, PHONE_SHAPE, barNodes, clockMinutes, dayNames, formatText, isNetwork, plainOfFormat, unitName, valueNode, weekBars } from "../mlt261/values.js";
import { FIELD_KINDS, createShapedControl, createShownControl, textFault } from "./field-kinds.js";

/** Hours are drawn by quarters of an hour. */
const DRAWN_MINUTES = 15;

/** Keeps the text of an input as `writeText` gives it, with the caret behind the character it stood behind. `readPlain` gives the text that is sent. */
function keepWritten(inputNode, readPlain, writeText) {
	let writtenText = "";
	const showWritten = (plainText) => {
		writtenText = writeText(plainText);
		inputNode.value = writtenText;
	};
	const takeTyped = (inputEvent) => {
		// what an input method is composing is its own until it is done
		if (inputEvent.isComposing) {
			return;
		}
		const typedText = inputNode.value, plainBefore = readPlain(typedText.slice(0, inputNode.selectionStart)).length, isSame = readPlain(typedText) === readPlain(writtenText);
		showWritten(readPlain(typedText));
		let caretPlace = 0;
		for (let plainCount = 0; plainCount < plainBefore && caretPlace < writtenText.length; caretPlace += 1) {
			plainCount += readPlain(writtenText[caretPlace]).length;
		}
		// a separator that is deleted forward comes back, so the caret steps over it
		if (isSame && inputEvent.inputType === "deleteContentForward") {
			while (caretPlace < writtenText.length && readPlain(writtenText[caretPlace]) === "") {
				caretPlace += 1;
			}
		}
		inputNode.setSelectionRange(caretPlace, caretPlace);
	};
	inputNode.addEventListener("input", takeTyped);
	inputNode.addEventListener("compositionend", takeTyped);
	return showWritten;
}

/** A text that stands in groups while it is typed. */
export function createFormatControl(inputNode, fieldData) {
	const readPlain = (typedText) => plainOfFormat(typedText, fieldData).slice(0, fieldData.max);
	const showWritten = keepWritten(inputNode, readPlain, (plainText) => formatText(plainText, fieldData.format));
	return {
		node: inputNode,
		read: () => readPlain(inputNode.value),
		write: (newValue) => showWritten(readPlain(String(newValue ?? ""))),
		fault: () => textFault(readPlain(inputNode.value), fieldData)
	};
}

export const TYPED_KINDS = {
	/** With `isGrouped` the number stands in the groups of its country while it is typed. */
	phone(fieldData) {
		const inputNode = el("input", { type: "tel", autocomplete: "off" }), shapedControl = createShapedControl(inputNode, fieldData, PHONE_SHAPE);
		if (!fieldData.isGrouped) {
			return shapedControl;
		}
		const showWritten = keepWritten(inputNode, plainPhone, (plainNumber) => formatText(plainNumber, phoneFormat(plainNumber)));
		return {
			...shapedControl,
			read: () => plainPhone(inputNode.value) || null,
			write: (newValue) => showWritten(plainPhone(String(newValue ?? ""))),
			fault: () => textFault(plainPhone(inputNode.value), fieldData) || (inputNode.value !== "" && !PHONE_SHAPE.test(inputNode.value) ? "wrong" : "")
		};
	},

	/** A code for one use. With `isSending` it sends the form once it is complete. */
	passcode({ length: codeLength = 6, isSending }) {
		const inputNode = el("input", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", spellcheck: "false" });
		const readPlain = (typedText) => typedText.replace(/\D/g, "").slice(0, codeLength), showWritten = keepWritten(inputNode, readPlain, String);
		isSending && inputNode.addEventListener("input", () => {
			// after the form has heard of the change, which would close what it asks
			inputNode.value.length === codeLength && setTimeout(() => inputNode.form?.requestSubmit());
		});
		return {
			node: inputNode,
			read: () => inputNode.value || null,
			write: (newValue) => showWritten(readPlain(String(newValue ?? ""))),
			fault: () => (inputNode.value !== "" && inputNode.value.length < codeLength ? "wrong" : "")
		};
	},

	/** The value is a list of `{ day, from, to }`, the days from 1 for Monday. Each day is typed as rows, and drawn along its bar. */
	week(fieldData, formTools) {
		// the names of the two fields are the week's own, so the words of their labels reach no field of a service
		const dayControls = dayNames().map((shownName) => ({ shownName, barNode: el("week-bar", { "aria-hidden": "true" }), hoursNode: el("week-hours"), copyButton: buttonNode("other-days", null, { look: "command" }), rowsControl: FIELD_KINDS.rows({ fields: ["weekFrom", "weekTo"].map((fieldName) => ({ name: fieldName, kind: "clock", required: true })) }, formTools) }));
		const readWeek = () => dayControls.flatMap(({ rowsControl }, dayIndex) => rowsControl.read().map(({ weekFrom, weekTo }) => ({ day: dayIndex + 1, from: weekFrom, to: weekTo })));
		const drawBars = () => {
			const wholeHours = readWeek().filter(({ from: startClock, to: endClock }) => startClock && endClock), dayBars = weekBars(wholeHours), filledDays = new Set(wholeHours.map(({ day: dayNumber }) => dayNumber));
			dayControls.forEach(({ barNode, copyButton }, dayIndex) => {
				replaceChildren(barNode, ...barNodes(dayBars[dayIndex]));
				copyButton.hidden = !filledDays.has(dayIndex + 1);
			});
		};
		const clockOf = (dayMinutes) => [Math.floor(dayMinutes / 60) % 24, dayMinutes % 60].map((clockPart) => String(clockPart).padStart(2, "0")).join(":");
		for (const [ownIndex, { barNode, hoursNode, copyButton, rowsControl }] of dayControls.entries()) {
			copyButton.setAttribute("aria-expanded", "false");
			copyButton.addEventListener("click", () => {
				const daysControl = FIELD_KINDS.several({ options: dayControls.map(({ shownName }, dayIndex) => ({ id: String(dayIndex), name: shownName })).toSpliced(ownIndex, 1) }, formTools), takeButton = buttonNode("take-hours", null, { look: "command" });
				takeButton.addEventListener("click", () => {
					const takenDays = daysControl.read(), ownHours = rowsControl.read().filter(({ weekFrom, weekTo }) => weekFrom && weekTo);
					takenDays.forEach((dayIndex) => dayControls[dayIndex].rowsControl.write(ownHours));
					takenDays.length > 0 && rowsControl.node.dispatchEvent(new Event("input", { bubbles: true }));
				});
				// outside a screen the panel stands in the form, which would hear a chosen day as typed
				const keepEvent = (choiceEvent) => choiceEvent.stopPropagation();
				openPanel(copyButton, el("panel-body", { class: "week-days", onInput: keepEvent, onChange: keepEvent }, daysControl.node, takeButton));
			});
			barNode.addEventListener("pointerdown", (pressEvent) => {
				if (pressEvent.button !== 0 || rowsControl.node.querySelector(":scope > button").disabled) {
					return;
				}
				const minuteAt = ({ clientX: pointerAcross }) => {
					const { left: barLeft, right: barRight, width: barWidth } = barNode.getBoundingClientRect(), barPart = (barNode.matches(":dir(rtl)") ? barRight - pointerAcross : pointerAcross - barLeft) / barWidth;
					return Math.max(0, Math.min(1440, Math.round(barPart * 1440 / DRAWN_MINUTES) * DRAWN_MINUTES));
				};
				const pressMinute = minuteAt(pressEvent), drawnBar = el("i", { class: "drawn" });
				let startMinute = pressMinute, endMinute = pressMinute;
				barNode.append(drawnBar);
				followPointer(pressEvent, {
					movePointer(moveEvent) {
						const pointedMinute = minuteAt(moveEvent);
						startMinute = Math.min(pressMinute, pointedMinute);
						endMinute = Math.max(pressMinute, pointedMinute);
						Object.assign(drawnBar.style, { insetInlineStart: `${startMinute / 14.4}%`, inlineSize: `${(endMinute - startMinute) / 14.4}%` });
						replaceChildren(hoursNode, el("span", null, valueNode(clockOf(startMinute), { kind: "clock" }), " – ", valueNode(clockOf(endMinute), { kind: "clock" })));
					},
					endPointer(isDone) {
						drawnBar.remove();
						hoursNode.replaceChildren();
						if (!isDone || startMinute === endMinute) {
							return;
						}
						// hours that meet the drawn ones become one with them, in one pass from the earliest
						const keptRows = [], dayRows = rowsControl.read().map((rowData) => ({ rowData, rowStart: rowData.weekFrom ? clockMinutes(rowData.weekFrom) : 1440 })).sort((oneRow, otherRow) => oneRow.rowStart - otherRow.rowStart);
						for (const { rowData, rowStart } of dayRows) {
							const { weekFrom, weekTo } = rowData, typedEnd = weekFrom && weekTo && clockMinutes(weekTo), rowEnd = typedEnd <= rowStart ? typedEnd + 1440 : typedEnd;
							if (weekFrom && weekTo && rowStart <= endMinute && rowEnd >= startMinute) {
								startMinute = Math.min(startMinute, rowStart);
								endMinute = Math.min(Math.max(endMinute, rowEnd), startMinute + 1440);
							} else {
								keptRows.push({ rowData, rowStart });
							}
						}
						const drawnRow = { rowData: { weekFrom: clockOf(startMinute), weekTo: clockOf(endMinute) }, rowStart: startMinute };
						rowsControl.write([...keptRows, drawnRow].sort((oneRow, otherRow) => oneRow.rowStart - otherRow.rowStart).map(({ rowData }) => rowData));
						rowsControl.node.dispatchEvent(new Event("input", { bubbles: true }));
					}
				});
			});
		}
		return {
			node: el("form-week", { onInput: drawBars }, ...dayControls.map(({ shownName, barNode, hoursNode, copyButton, rowsControl }) => el("week-day", null, el("b", null, shownName), barNode, hoursNode, rowsControl.node, copyButton))),
			read: readWeek,
			write(newValue) {
				dayControls.forEach(({ rowsControl }, dayIndex) => rowsControl.write((newValue ?? []).filter(({ day: dayNumber }) => dayNumber === dayIndex + 1).map(({ from: weekFrom, to: weekTo }) => ({ weekFrom, weekTo }))));
				drawBars();
			},
			// every day is checked, so each wrong field is marked at once
			fault: () => (dayControls.filter(({ rowsControl }) => rowsControl.fault() !== "").length > 0 ? "inside" : "")
		};
	},

	month: (fieldData) => createShapedControl(el("input", { type: "month", placeholder: "YYYY-MM" }), fieldData, MONTH_SHAPE),

	/** The value is `{ from, to }`, or null with neither. `of` is the kind of both ends. */
	span(fieldData, formTools) {
		const [fromControl, toControl] = ["from", "to"].map(() => FIELD_KINDS[fieldData.of ?? "day"](fieldData, formTools));
		const showLimit = () => { toControl.node.min = fromControl.node.value; };
		fromControl.node.addEventListener("input", showLimit);
		return {
			node: el("form-span", null, el("label", { class: "span-from" }, fromControl.node), el("label", { class: "span-to" }, toControl.node)),
			read() {
				const spanEnds = { from: fromControl.read(), to: toControl.read() };
				return spanEnds.from === null && spanEnds.to === null ? null : spanEnds;
			},
			write(newValue) {
				fromControl.write(newValue?.from ?? null);
				toControl.write(newValue?.to ?? null);
				showLimit();
			},
			fault() {
				const fromValue = fromControl.read(), toValue = toControl.read();
				return fromControl.fault() || toControl.fault()
					|| (fromValue !== null && toValue !== null ? (toValue < fromValue ? "order" : "") : fromValue === toValue || fieldData.isOpen ? "" : "required");
			}
		};
	},

	/** Seconds, typed in `units` from the greatest to the least. What came is sent as it came until a person types. */
	period(fieldData) {
		if (!fieldData.isTyped) {
			return createShownControl(fieldData);
		}
		const { units: unitNames = ["hour", "minute"], min: leastPeriod, max: greatestPeriod } = fieldData;
		const unitParts = PERIOD_UNITS.filter(([knownName]) => unitNames.includes(knownName)).map(([knownName, unitSeconds]) => ({ unitSeconds, shownName: unitName(knownName), inputNode: el("input", { type: "number", min: 0, step: 1, inputmode: "numeric" }) }));
		const periodNode = el("form-period", null, ...unitParts.map(({ shownName, inputNode }) => el("label", null, inputNode, shownName)));
		let keptValue = null;
		const readPeriod = () => keptValue ?? (unitParts.every(({ inputNode }) => inputNode.value === "") ? null : unitParts.reduce((secondCount, { unitSeconds, inputNode }) => secondCount + unitSeconds * Number(inputNode.value), 0));
		periodNode.addEventListener("input", () => { keptValue = null; });
		return {
			node: periodNode,
			read: readPeriod,
			write(newValue) {
				keptValue = newValue ?? null;
				let restSeconds = keptValue;
				for (const { unitSeconds, inputNode } of unitParts) {
					inputNode.value = keptValue === null ? "" : Math.floor(restSeconds / unitSeconds);
					restSeconds %= unitSeconds;
				}
			},
			fault() {
				const secondCount = readPeriod();
				return unitParts.some(({ inputNode }) => !inputNode.validity.valid) ? "wrong"
					: secondCount === null ? "" : secondCount < leastPeriod ? "low" : secondCount > greatestPeriod ? "high" : "";
			}
		};
	},

	/** The value is `{ amount, currency }`, or null with no amount. A currency that is not offered is chosen anew, never changed by itself. */
	money(fieldData, formTools) {
		const amountControl = FIELD_KINDS.number(fieldData, formTools), currencyNode = el("select", null, ...fieldData.currencies.map((currencyCode) => el("option", { value: currencyCode }, currencyCode)));
		const readMoney = () => {
			const typedAmount = amountControl.read();
			return typedAmount === null ? null : { amount: typedAmount, currency: currencyNode.value || null };
		};
		return {
			node: el("form-money", null, el("label", { class: "money-amount" }, amountControl.node), el("label", { class: "money-currency" }, currencyNode)),
			read: readMoney,
			write(newValue) {
				amountControl.write(newValue?.amount ?? null);
				currencyNode.value = newValue?.currency ?? fieldData.currencies[0];
			},
			fault() {
				const typedMoney = readMoney();
				return amountControl.fault() || (typedMoney === null ? "" : typedMoney.currency === null
					// a part less than the least coin
					|| Number(typedMoney.amount.toFixed(new Intl.NumberFormat("en", { style: "currency", currency: typedMoney.currency }).resolvedOptions().maximumFractionDigits)) !== typedMoney.amount ? "wrong" : "");
			}
		};
	},

	/** An address of either version with its mask, as one text. */
	network() {
		const inputNode = el("input", { type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "192.0.2.0/24" }), readNetwork = () => inputNode.value.trim() || null;
		return {
			node: inputNode,
			read: readNetwork,
			write(newValue) {
				inputNode.value = newValue ?? "";
			},
			fault: () => (readNetwork() === null || isNetwork(readNetwork()) ? "" : "wrong")
		};
	}
};
