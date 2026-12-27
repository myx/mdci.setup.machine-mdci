// How a value is written for a person, by the kind of its field. Views, tables and forms write it here.

import { el } from "./markup.js";

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
const PERIOD_UNITS = [["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];

const pageLanguage = () => document.documentElement.lang || undefined;
const unitText = (unitName, unitCount) => unitCount.toLocaleString(pageLanguage(), { style: "unit", unit: unitName, unitDisplay: "short", maximumFractionDigits: 1 });

/** An option is a text, or a record with `id` and `name`. */
export const optionId = (optionData) => String(optionData?.id ?? optionData);
export const optionName = (optionData) => String(optionData?.name ?? optionData);

/** A moment is `{ time }` or a number, both in seconds since 1970, or a text such as `2026-05-04T09:30:00.000Z`. */
export function momentDate(momentValue) {
	const momentTime = momentValue?.time ?? momentValue;
	return new Date(typeof momentTime === "number" ? momentTime * 1000 : momentTime);
}

/** Only a full address leaves the page as a link. A relative one belongs to the place the text came from, so its name is shown with the address beside it. */
export function linkNode(linkAddress, ...linkNodes) {
	return /^(?:https|mailto|tel):/i.test(linkAddress)
		? el("a", { href: linkAddress, target: "_blank", rel: "noopener noreferrer" }, ...linkNodes)
		: el("span", { title: linkAddress }, ...linkNodes);
}

function momentText(momentValue) {
	const shownDate = momentDate(momentValue);
	return Number.isNaN(shownDate.getTime()) ? String(momentValue) : shownDate.toLocaleString(pageLanguage(), { dateStyle: "medium", timeStyle: "short" });
}

const plainText = (shownValue) => typeof shownValue?.time === "number" ? momentText(shownValue)
	: typeof shownValue === "number" ? shownValue.toLocaleString(pageLanguage()) : String(shownValue);

function choiceText(chosenId, fieldData) {
	const chosenOption = fieldData.options?.find((optionData) => optionId(optionData) === String(chosenId));
	return chosenOption === undefined ? plainText(chosenId) : optionName(chosenOption);
}

const listText = (listValues, fieldData) => listValues.map((listValue) => choiceText(listValue, fieldData)).join(", ");

function bytesText(byteCount) {
	if (typeof byteCount !== "number") {
		return String(byteCount);
	}
	let unitCount = byteCount, unitIndex = 0;
	// what would be rounded up to 1,000 already belongs to the next unit
	while (Math.abs(unitCount) >= 999.95 && unitIndex < BYTE_UNITS.length - 1) {
		unitCount /= 1000;
		unitIndex += 1;
	}
	return unitText(BYTE_UNITS[unitIndex], unitCount);
}

/** Seconds in the greatest unit that fits, and the one after it. */
function periodText(secondCount) {
	if (typeof secondCount !== "number") {
		return String(secondCount);
	}
	const wholeSeconds = Math.round(secondCount);
	if (wholeSeconds < 60) {
		return unitText("second", secondCount);
	}
	const firstIndex = PERIOD_UNITS.findIndex(([, unitSeconds]) => wholeSeconds >= unitSeconds);
	const [[firstUnit, firstSeconds], [nextUnit, nextSeconds]] = PERIOD_UNITS.slice(firstIndex, firstIndex + 2);
	const nextCount = Math.floor(wholeSeconds % firstSeconds / nextSeconds);
	return `${unitText(firstUnit, Math.floor(wholeSeconds / firstSeconds))}${nextCount > 0 ? ` ${unitText(nextUnit, nextCount)}` : ""}`;
}

const VALUE_WRITERS = {
	moment: momentText,
	flag: (isSet, fieldData) => el("input", { type: "checkbox", disabled: true, checked: isSet === true, "aria-label": fieldData.label ?? fieldData.name }),
	choice: choiceText,
	record: choiceText,
	several: listText,
	list: listText,
	link: (linkValue) => linkNode(linkValue.address ?? linkValue, linkValue.name ?? linkValue.address ?? linkValue),
	code: (codeText) => el("code", null, codeText),
	bytes: bytesText,
	period: periodText,
	password: () => "••••••"
};

/** The value as a text or an element. `fieldData` is the declaration a form takes. A kind with no writer gives a plain text. */
export function valueNode(shownValue, fieldData = {}) {
	return shownValue === null || shownValue === undefined ? ""
		: Object.hasOwn(VALUE_WRITERS, fieldData.kind) ? VALUE_WRITERS[fieldData.kind](shownValue, fieldData) : plainText(shownValue);
}
