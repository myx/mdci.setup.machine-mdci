// How a value is written for a person, by the kind of its field. Views, tables and forms write it here.

import { el, safeUrl } from "./markup.js";

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
const PERIOD_UNITS = [["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
const STAMP_PATTERN = /(\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z| ?[+-]\d\d:?\d\d))/;
// the addresses a picture is loaded from: an SVG in a `data:` address is none of them
const IMAGE_SHAPE = /^(?:https:\/\/|blob:|data:image\/(?!svg)[a-z0-9.+-]+[;,])/i;

const pageLanguage = () => document.documentElement.lang || undefined;
const unitText = (unitName, unitCount) => unitCount.toLocaleString(pageLanguage(), { style: "unit", unit: unitName, unitDisplay: "short", maximumFractionDigits: 1 });

/** How a day, a clock, a mail and a phone are written, as their controls and their writers take them. */
export const DAY_SHAPE = /^\d{4}-\d\d-\d\d$/;
export const CLOCK_SHAPE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const MAIL_SHAPE = /^[^\s@]+@[^\s@]+$/;
export const PHONE_SHAPE = /^(?=(?:\D*\d){3})[\d +().-]+$/;

/** An option is a text, or a record with `id` and `name`. One with no name shows its id. */
export const optionId = (optionData) => String(optionData?.id ?? optionData);
export const optionName = (optionData) => String(optionData?.name ?? optionId(optionData));

/** A moment is `{ time }` or a number, both in seconds since 1970, or a text such as `2026-05-04T09:30:00.000Z` or `2026-05-04 11:30 +0200`. */
export function momentDate(momentValue) {
	const momentTime = momentValue?.time ?? momentValue;
	if (typeof momentTime !== "string") {
		return new Date(typeof momentTime === "number" ? momentTime * 1000 : momentTime);
	}
	// WebKit refuses a space before the time or the zone, and a zone with no colon
	return new Date(momentTime.replace(/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d(?::\d\d(?:\.\d+)?)?) ?(Z|[+-]\d\d:?\d\d)$/,
		(wholeText, dayText, clockText, zoneText) => `${dayText}T${clockText}${zoneText.replace(/^([+-]\d\d)(\d\d)$/, "$1:$2")}`));
}

/** The one link. Only a full address is one. A web address opens in a tab beside the page, which no link leads away. A relative one belongs to the place the text came from, so its name is shown with the address beside it. */
export function linkNode(linkAddress, ...linkNodes) {
	return /^(?:https?|mailto|tel):/i.test(linkAddress) && safeUrl(linkAddress)
		? el("a", { href: linkAddress, target: /^http/i.test(linkAddress) ? "_blank" : null, rel: "noreferrer" }, ...linkNodes)
		: el("span", { title: linkAddress }, ...linkNodes);
}

function momentText(momentValue) {
	const shownDate = momentDate(momentValue);
	return Number.isNaN(shownDate.getTime()) ? String(momentValue) : shownDate.toLocaleString(pageLanguage(), { dateStyle: "medium", timeStyle: "short" });
}

/** A moment in the time of the browser, with the original on hover. What is no date stays its text. */
export function momentNode(momentValue) {
	const shownDate = momentDate(momentValue);
	if (Number.isNaN(shownDate.getTime())) {
		return String(momentValue);
	}
	const momentIso = shownDate.toISOString();
	return el("time", { datetime: momentIso, title: typeof momentValue === "string" ? momentValue : momentIso }, momentText(momentValue));
}

/** A text as texts and moments, one for each full timestamp with a zone. */
export const textNodes = (shownText) => String(shownText).split(STAMP_PATTERN).map((textPart, partIndex) => partIndex % 2 === 1 ? momentNode(textPart) : textPart);

const plainText = (shownValue) => typeof shownValue?.time === "number" ? momentText(shownValue)
	: typeof shownValue === "number" ? shownValue.toLocaleString(pageLanguage()) : String(shownValue);

const fieldOption = (chosenValue, fieldData) => fieldData.options?.find((optionData) => optionId(optionData) === optionId(chosenValue));

function choiceText(chosenId, fieldData) {
	const chosenOption = fieldOption(chosenId, fieldData);
	return chosenOption === undefined ? plainText(chosenId) : optionName(chosenOption);
}

const listText = (listValues, fieldData) => listValues.map((listValue) => choiceText(listValue, fieldData)).join(", ");

/** A person or a team by name: that of the option, else the one the value carries, else the value. */
const partyNode = (iconName, partyValue, fieldData) => el("value-name", { "data-icon": iconName }, optionName(fieldOption(partyValue, fieldData) ?? partyValue.name ?? optionId(partyValue)));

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
	moment: momentNode,
	// a day and a clock are read and written as UTC, so no time zone shifts them
	day(dayValue) {
		const shownDate = new Date(`${dayValue}T00:00:00Z`);
		// a day that its month does not have is refused or rolled over by the browser
		return DAY_SHAPE.test(dayValue) && !Number.isNaN(shownDate.getTime()) && shownDate.toISOString().startsWith(dayValue)
			? el("time", { datetime: dayValue }, shownDate.toLocaleDateString(pageLanguage(), { dateStyle: "medium", timeZone: "UTC" }))
			: String(dayValue);
	},
	clock: (clockValue) => CLOCK_SHAPE.test(clockValue)
		? el("time", { datetime: clockValue }, new Date(`1970-01-01T${clockValue}Z`).toLocaleTimeString(pageLanguage(), { timeStyle: "short", timeZone: "UTC" }))
		: String(clockValue),
	// what would add a header or a part to the address is encoded
	mail: (mailValue) => MAIL_SHAPE.test(mailValue) ? linkNode(`mailto:${String(mailValue).replace(/[%?#&]/g, encodeURIComponent)}`, String(mailValue)) : String(mailValue),
	phone(phoneValue) {
		const phoneText = String(phoneValue);
		return PHONE_SHAPE.test(phoneText) ? linkNode(`tel:${/^\D*\+/.test(phoneText) ? "+" : ""}${phoneText.replace(/\D/g, "")}`, phoneText) : phoneText;
	},
	number: (shownNumber, fieldData) => typeof shownNumber !== "number" ? valueNode(shownNumber)
		: [shownNumber.toLocaleString(pageLanguage(), { minimumFractionDigits: fieldData.digits, maximumFractionDigits: fieldData.digits }), fieldData.unit].filter(Boolean).join(" "),
	map: (shownMap) => typeof shownMap !== "object" ? plainText(shownMap)
		: el("dl", null, Object.entries(shownMap).map(([entryName, entryText]) => [el("dt", null, entryName), el("dd", null, entryText)])),
	flag: (isSet, fieldData) => el("input", { type: "checkbox", disabled: true, checked: isSet === true, "aria-label": fieldData.label ?? fieldData.name }),
	choice: choiceText,
	record: choiceText,
	several: listText,
	list: listText,
	person: (partyValue, fieldData) => partyNode("person", partyValue, fieldData),
	team: (partyValue, fieldData) => partyNode("group", partyValue, fieldData),
	// the name is the title and the accessible name, so nothing is said by the picture alone
	icon(iconValue, fieldData) {
		const chosenOption = fieldOption(iconValue, fieldData), shownName = optionName(chosenOption ?? iconValue);
		return el("value-icon", { "data-icon": chosenOption?.icon ?? iconValue, role: "img", title: shownName, "aria-label": shownName });
	},
	image(imageValue, fieldData) {
		const imageAddress = String(imageValue.address ?? imageValue);
		if (!IMAGE_SHAPE.test(imageAddress)) {
			return String(imageValue.text || imageAddress);
		}
		// the address is set here, since `el` keeps no `data:` or `blob:` address, and after `loading`, which holds only so
		return Object.assign(el("img", { alt: imageValue.text ?? "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" }), { src: imageAddress });
	},
	link(linkValue) {
		const madeNode = linkNode(linkValue.address ?? linkValue, linkValue.name ?? linkValue.address ?? linkValue);
		if (linkValue.icon) {
			madeNode.dataset.icon = linkValue.icon;
		}
		return madeNode;
	},
	code: (codeText, fieldData) => el("code", { "data-language": fieldData.language }, codeText),
	bytes: bytesText,
	period: periodText,
	password: () => "••••••"
};

/** The value as a text or an element. `fieldData` is the declaration a form takes. A kind with no writer gives a plain text. */
export function valueNode(shownValue, fieldData = {}) {
	// an open flag with no answer is said in words of the language, never drawn as an empty box
	return shownValue === null || shownValue === undefined ? (fieldData.kind === "flag" && fieldData.isOpen ? el("span", { class: "flag-unanswered" }) : "")
		: Object.hasOwn(VALUE_WRITERS, fieldData.kind) ? VALUE_WRITERS[fieldData.kind](shownValue, fieldData)
		: typeof shownValue.time === "number" ? momentNode(shownValue) : plainText(shownValue);
}
