// How a value is written for a person, by the kind of its field. Views, tables and forms write it here.

import { isKnownPoint, linePlot, linePoints } from "./line-plot.js";
import { el, frag, safeUrl } from "./markup.js";
import { phoneFormat, plainPhone } from "./phone-groups.js";
import { pictureNode } from "./picture.js";

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"];
export const PERIOD_UNITS = [["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
const STAMP_PATTERN = /(\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z| ?[+-]\d\d:?\d\d))/;

export const pageLanguage = () => document.documentElement.lang || undefined;
const unitText = (unitName, unitCount) => unitCount.toLocaleString(pageLanguage(), { style: "unit", unit: unitName, unitDisplay: "short", maximumFractionDigits: 1 });
const geoFlagNode = (geoCode) => /^[A-Za-z]{2}$/.test(geoCode)
	? el("span", { class: "value-geo", title: geoCode, role: "img", "aria-label": geoCode }, String.fromCodePoint(...[...geoCode.toUpperCase()].map((codeLetter) => 0x1F1E6 + codeLetter.charCodeAt(0) - 65)))
	: null;

/** The short name of a unit in the language of the page. */
export const unitName = (knownName) => new Intl.NumberFormat(pageLanguage(), { style: "unit", unit: knownName, unitDisplay: "short" }).formatToParts(1).find(({ type: partType }) => partType === "unit").value;

/** The text of a field with a `format`, with nothing but the characters it takes. */
export function plainOfFormat(typedText, { format: { characters: takenCharacters = "\\p{L}\\p{N}", isUpper } }) {
	return (isUpper ? typedText.toUpperCase() : typedText).replace(new RegExp(`[^${takenCharacters}]`, "gu"), "");
}

/** A plain text in the groups of its format. The size of the last group goes on to the end. */
export function formatText(plainText, { groups: groupSizes, separator: groupSeparator = " " }) {
	const shownGroups = [];
	for (let textPlace = 0; textPlace < plainText.length; textPlace += groupSizes[shownGroups.length - 1] ?? groupSizes.at(-1)) {
		shownGroups.push(plainText.slice(textPlace, textPlace + (groupSizes[shownGroups.length] ?? groupSizes.at(-1))));
	}
	return shownGroups.join(groupSeparator);
}

const dayName = (dayIndex) => new Date(Date.UTC(2024, 0, 1 + dayIndex)).toLocaleDateString(pageLanguage(), { weekday: "long", timeZone: "UTC" });
/** The names of the days from Monday to Sunday, in the language of the page. */
export const dayNames = () => Array.from({ length: 7 }, (emptySlot, dayIndex) => dayName(dayIndex));

export const clockMinutes = (clockText) => Number(clockText.slice(0, 2)) * 60 + Number(clockText.slice(3));

/** The bars of the seven days of a `week`, each `[start, size]` in hundredths of a day. Hours that end at or before their beginning go on in the next day. */
export function weekBars(hourList) {
	const dayBars = Array.from({ length: 7 }, () => []);
	for (const { day: dayNumber, from: startClock, to: endClock } of hourList) {
		const startPart = clockMinutes(startClock) / 14.4, endPart = clockMinutes(endClock) / 14.4, isOverNight = endPart <= startPart;
		dayBars[dayNumber - 1].push([startPart, (isOverNight ? 100 : endPart) - startPart]);
		isOverNight && endPart > 0 && dayBars[dayNumber % 7].push([0, endPart]);
	}
	return dayBars;
}

export const barNodes = (dayBars) => dayBars.map(([barStart, barSize]) => el("i", { style: { "inset-inline-start": `${barStart}%`, "inline-size": `${barSize}%` } }));

/** An address of the net with its mask, such as `192.0.2.0/24` or `2001:db8::/32`. */
export function isNetwork(networkText) {
	const [, hostText, maskText] = /^([\da-f:.]+)\/(0|[1-9]\d{0,2})$/i.exec(networkText) ?? [];
	if (!hostText?.includes(":")) {
		return hostText !== undefined && maskText <= 32 && /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?!$)|$)){4}$/.test(hostText);
	}
	try {
		return maskText <= 128 && new URL(`http://[${hostText}]/`).hostname !== "";
	} catch {
		return false;
	}
}

/** How a day, a month, a clock, a mail and a phone are written, as their controls and their writers take them. */
export const DAY_SHAPE = /^\d{4}-\d\d-\d\d$/;
export const MONTH_SHAPE = /^\d{4}-(?:0[1-9]|1[0-2])$/;
export const CLOCK_SHAPE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const MAIL_SHAPE = /^[^\s@]+@[^\s@]+$/;
export const PHONE_SHAPE = /^(?=(?:\D*\d){3})[\d +().-]+$/;
/** An address that a link takes, whole and with its scheme. */
export const LINK_SHAPE = /^(?:https?:\/\/[^\s/?#]+\S*|(?:mailto|tel):[^\s?]+\S*)$/i;

/** An option is a text, or a record with `id` and `name`. One with no name shows its id. A name is a text, an element, or a list of both. */
export const optionId = (optionData) => String(optionData?.id ?? optionData?.value ?? optionData);
const shownOptionName = (optionData) => optionData?.title ?? optionData?.titleShort ?? optionData?.name;
export const hasNodeName = (optionData) => typeof shownOptionName(optionData) === "object" && shownOptionName(optionData) !== null;
/** The name as it is shown. An element is copied, so an option may be drawn many times. */
export const nameNodes = (optionData) => [shownOptionName(optionData) ?? optionId(optionData)].flat().map((namePart) => namePart instanceof Node ? namePart.cloneNode(true) : String(namePart));
/** The name as a text. An element whose words stand in a stylesheet has none, and gives the id. */
export const optionName = (optionData) => hasNodeName(optionData) ? nameNodes(optionData).map((namePart) => namePart.textContent ?? namePart).join("") || optionId(optionData) : String(shownOptionName(optionData) ?? optionId(optionData));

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

/** How each time and each number is written, so that it follows the language of the page while it stands there. */
const languageWriters = new WeakMap();
let languageWatch = null;

/** Whether a node is written again by itself. One that shows another value from then on is replaced, never changed in place. */
export const isKeptWritten = (shownNode) => languageWriters.has(shownNode);

/** Writes a node now, and again after each change of the language. */
function keepWritten(writtenNode, writeNode) {
	writeNode();
	languageWriters.set(writtenNode, writeNode);
	if (languageWatch === null) {
		languageWatch = new MutationObserver(() => {
			const nodeWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
			while (nodeWalker.nextNode()) {
				languageWriters.get(nodeWalker.currentNode)?.();
			}
		});
		languageWatch.observe(document.documentElement, { attributeFilter: ["lang"] });
	}
	return writtenNode;
}

/** A text with no element around it, so no layout, no style and no copied text knows of it. */
function writtenText(readText) {
	const madeText = document.createTextNode("");
	return keepWritten(madeText, () => { madeText.data = readText(); });
}

function writtenTime(timeStamp, readText) {
	const madeNode = el("time", { datetime: timeStamp });
	return keepWritten(madeNode, () => { madeNode.textContent = readText(); });
}

/** A moment in the time of the browser, with the original on hover. What is no date stays its text. */
export function momentNode(momentValue) {
	const shownDate = momentDate(momentValue);
	if (Number.isNaN(shownDate.getTime())) {
		return String(momentValue);
	}
	const momentIso = shownDate.toISOString(), madeNode = writtenTime(momentIso, () => momentText(momentValue));
	madeNode.title = typeof momentValue === "string" ? momentValue : momentIso;
	return madeNode;
}

/** A text as texts and moments, one for each full timestamp with a zone. */
export const textNodes = (shownText) => String(shownText).split(STAMP_PATTERN).map((textPart, partIndex) => partIndex % 2 === 1 ? momentNode(textPart) : textPart);

const plainText = (shownValue) => typeof shownValue?.time === "number" ? writtenText(() => momentText(shownValue))
	: typeof shownValue === "number" ? writtenText(() => shownValue.toLocaleString(pageLanguage())) : String(shownValue);

const fieldOption = (chosenValue, fieldData) => fieldData.options?.find((optionData) => optionId(optionData) === optionId(chosenValue));

function choiceText(chosenId, fieldData) {
	const chosenOption = fieldOption(chosenId, fieldData);
	return chosenOption === undefined ? plainText(chosenId) : hasNodeName(chosenOption) ? frag(nameNodes(chosenOption)) : optionName(chosenOption);
}

/** Short marks, each whole on hover. With `commandName` each is a button that raises it with its text. The blanks between them keep the words apart for a search and a screen reader. */
export function tagsNode(tagList, commandName = null) {
	return el("value-tags", null, ...tagList.flatMap((tagText) => [
		commandName ? el("button", { type: "button", class: "value-tag", title: tagText, "mlt-click": commandName, "data-arg": tagText }, tagText) : el("value-tag", { title: tagText }, tagText),
		" "
	]));
}

/** One value in place of a list is a list of one. */
function listText(listValues, fieldData) {
	if (typeof listValues === "string" && fieldData.separator !== undefined) {
		listValues = fieldData.separator === "" ? [] : listValues.split(fieldData.separator);
		listValues.at(-1) === "" && listValues.pop();
	}
	const shownParts = [listValues].flat().map((listValue) => choiceText(listValue, fieldData));
	return shownParts.some((shownPart) => shownPart instanceof Node) ? frag(shownParts.flatMap((shownPart, partIndex) => partIndex > 0 ? [", ", shownPart] : shownPart)) : shownParts.join(", ");
}

/** A person or a team by name: that of the option, else the one the value carries, else the value. */
const partyNode = (iconName, partyValue, fieldData) => el("value-name", { "data-icon": iconName }, nameNodes(fieldOption(partyValue, fieldData) ?? partyValue));

function bytesText(byteCount) {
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
	const wholeSeconds = Math.round(secondCount);
	if (wholeSeconds < 60) {
		return unitText("second", secondCount);
	}
	const firstIndex = PERIOD_UNITS.findIndex(([, unitSeconds]) => wholeSeconds >= unitSeconds);
	const [[firstUnit, firstSeconds], [nextUnit, nextSeconds]] = PERIOD_UNITS.slice(firstIndex, firstIndex + 2);
	const nextCount = Math.floor(wholeSeconds % firstSeconds / nextSeconds);
	return `${unitText(firstUnit, Math.floor(wholeSeconds / firstSeconds))}${nextCount > 0 ? ` ${unitText(nextUnit, nextCount)}` : ""}`;
}

/** The values that count, each with its moment. One that left the page is dropped at the next count, and with none left nothing runs. */
const countedNodes = new Map();
let countTimer = null;

function writeCount(timeNode, momentTime) {
	const secondCount = Math.round((Date.now() - momentTime) / 1000), countText = periodText(Math.abs(secondCount));
	timeNode.classList.toggle("to-come", secondCount < 0);
	timeNode.textContent === countText || (timeNode.textContent = countText);
}

function countOn() {
	for (const [timeNode, momentTime] of countedNodes) {
		timeNode.isConnected ? writeCount(timeNode, momentTime) : countedNodes.delete(timeNode);
	}
	if (countedNodes.size === 0) {
		clearInterval(countTimer);
		countTimer = null;
	}
}

const VALUE_WRITERS = {
	/** What is done of the total. With no total the end is not known. */
	progress(progressValue) {
		const { done: doneCount, total: totalCount } = progressValue;
		if (!Number.isFinite(doneCount)) {
			return plainText(progressValue);
		}
		const isEndKnown = Number.isFinite(totalCount);
		return el("progress-line", null,
			el("progress-bar", { role: "progressbar", "aria-valuenow": isEndKnown && String(doneCount), "aria-valuemax": isEndKnown && String(totalCount) },
				isEndKnown && el("i", { style: { "inline-size": `${totalCount > 0 ? Math.min(100, doneCount / totalCount * 100) : 0}%` } })),
			el("span", null, isEndKnown ? `${doneCount}/${totalCount}` : String(doneCount)));
	},
	moment: momentNode,
	// a day and a clock are read and written as UTC, so no time zone shifts them
	day(dayValue) {
		const shownDate = new Date(`${dayValue}T00:00:00Z`);
		// a day that its month does not have is refused or rolled over by the browser
		return DAY_SHAPE.test(dayValue) && !Number.isNaN(shownDate.getTime()) && shownDate.toISOString().startsWith(dayValue)
			? writtenTime(dayValue, () => shownDate.toLocaleDateString(pageLanguage(), { dateStyle: "medium", timeZone: "UTC" }))
			: String(dayValue);
	},
	month: (monthValue) => MONTH_SHAPE.test(monthValue)
		? writtenTime(monthValue, () => new Date(`${monthValue}-01T00:00:00Z`).toLocaleDateString(pageLanguage(), { month: "long", year: "numeric", timeZone: "UTC" }))
		: String(monthValue),
	/** An end that is not there is left open. */
	span: ({ from: spanStart, to: spanEnd }, fieldData) => el("value-span", null, valueNode(spanStart, { kind: fieldData.of ?? "day" }), " – ", valueNode(spanEnd, { kind: fieldData.of ?? "day" })),
	money: (moneyValue) => typeof moneyValue.amount !== "number" || !moneyValue.currency ? plainText(moneyValue.amount ?? moneyValue)
		: writtenText(() => moneyValue.amount.toLocaleString(pageLanguage(), { style: "currency", currency: moneyValue.currency })),
	percent: (percentValue) => typeof percentValue !== "number" ? plainText(percentValue)
		: writtenText(() => (percentValue / 100).toLocaleString(pageLanguage(), { style: "percent", maximumFractionDigits: 2 })),
	string: (shownText, fieldData) => fieldData.format ? formatText(plainOfFormat(String(shownText), fieldData), fieldData.format) : typeof shownText.time === "number" ? momentNode(shownText) : plainText(shownText),
	text: (shownText, fieldData) => fieldData.format ? formatText(plainOfFormat(String(shownText), fieldData), fieldData.format) : typeof shownText.time === "number" ? momentNode(shownText) : plainText(shownText),
	clock: (clockValue) => CLOCK_SHAPE.test(clockValue)
		? writtenTime(clockValue, () => new Date(`1970-01-01T${clockValue}Z`).toLocaleTimeString(pageLanguage(), { timeStyle: "short", timeZone: "UTC" }))
		: String(clockValue),
	// what would add a header or a part to the address is encoded
	mail: (mailValue) => MAIL_SHAPE.test(mailValue) ? linkNode(`mailto:${String(mailValue).replace(/[%?#&]/g, encodeURIComponent)}`, String(mailValue)) : String(mailValue),
	phone(phoneValue, { isGrouped }) {
		const phoneText = String(phoneValue), plainNumber = plainPhone(phoneText);
		return PHONE_SHAPE.test(phoneText) ? linkNode(`tel:${plainNumber}`, isGrouped ? formatText(plainNumber, phoneFormat(plainNumber)) : phoneText) : phoneText;
	},
	number(shownNumber, fieldData) {
		if (typeof shownNumber !== "number") {
			return valueNode(shownNumber);
		}
		if (fieldData.digits === undefined) {
			const compactText = shownNumber.toLocaleString(pageLanguage(), { notation: "compact", maximumSignificantDigits: 3 }), exactText = shownNumber.toLocaleString(pageLanguage());
			if (compactText === exactText) {
				return writtenText(() => [compactText, fieldData.unit].filter(Boolean).join(" "));
			}
			const compactNode = el("span");
			return keepWritten(compactNode, () => {
				compactNode.textContent = [compactText, fieldData.unit].filter(Boolean).join(" ");
				compactNode.title = [exactText, fieldData.unit].filter(Boolean).join(" ");
			});
		}
		return writtenText(() => [shownNumber.toLocaleString(pageLanguage(), { minimumFractionDigits: fieldData.digits, maximumFractionDigits: fieldData.digits }), fieldData.unit].filter(Boolean).join(" "));
	},
	map: (shownMap) => typeof shownMap !== "object" ? plainText(shownMap)
		: el("dl", null, Object.entries(shownMap).map(([entryName, entryText]) => [el("dt", null, entryName), el("dd", null, entryText)])),
	week(hourList) {
		const dayHours = Array.from({ length: 7 }, () => []);
		for (const { day: dayNumber, from: startClock, to: endClock } of hourList) {
			dayHours[dayNumber - 1].push(el("span", null, valueNode(startClock, { kind: "clock" }), " – ", valueNode(endClock, { kind: "clock" })));
		}
		return el("value-week", null, ...weekBars(hourList).map((dayBars, dayIndex) => el("week-day", null, el("b", null, writtenText(() => dayName(dayIndex))),
			el("week-bar", { "aria-hidden": "true" }, ...barNodes(dayBars)),
			el("week-hours", null, ...dayHours[dayIndex]))));
	},
	/** A small line with its last amount. Its ends in time and in amount are said to a screen reader and in the hint. */
	line(givenPoints, { of: momentKind = "day", measure: amountField }) {
		if (!Array.isArray(givenPoints)) {
			return plainText(givenPoints);
		}
		const pointList = linePoints(givenPoints, momentKind), lastPoint = pointList.filter(isKnownPoint).at(-1);
		if (!lastPoint) {
			return "";
		}
		const { plotNode, leastValue, greatestValue, markPoint } = linePlot(pointList);
		const endsText = (endValues, fieldData) => [...new Set(endValues)].map((endValue) => el("span", null, valueNode(endValue, fieldData)).textContent).join(" – ");
		markPoint(lastPoint);
		plotNode.title = `${endsText([pointList[0].pointMoment, pointList.at(-1).pointMoment], { kind: momentKind })}: ${endsText([leastValue, greatestValue], amountField)}`;
		plotNode.setAttribute("role", "img");
		plotNode.setAttribute("aria-label", plotNode.title);
		return el("value-line", null, plotNode, el("span", null, valueNode(lastPoint.pointValue, amountField)));
	},
	flag: (isSet, fieldData) => isSet.until ? el("value-flag", null, valueNode(momentDate(isSet.until) > Date.now(), { ...fieldData, hasEnd: false }), momentNode(isSet.until)) : el("input", { type: "checkbox", disabled: true, checked: isSet === true, "aria-label": fieldData.label ?? fieldData.name }),
	choice: choiceText,
	record: choiceText,
	several: listText,
	list: listText,
	// data of a service can name no command, so its tags are marks alone
	tags: (tagList) => tagsNode([tagList].flat()),
	person: (partyValue, fieldData) => partyNode("person", partyValue, fieldData),
	team: (partyValue, fieldData) => partyNode("group", partyValue, fieldData),
	// the name is the title and the accessible name, so nothing is said by the picture alone
	icon(iconValue, fieldData) {
		const chosenOption = fieldOption(iconValue, fieldData), shownName = optionName(chosenOption ?? iconValue);
		return el("value-icon", { "data-icon": chosenOption?.icon ?? iconValue, role: "img", title: shownName, "aria-label": shownName });
	},
	image(imageValue, fieldData) {
		const imageAddress = String(imageValue.address ?? imageValue);
		return pictureNode(imageAddress, imageValue.text ?? "") ?? String(imageValue.text || imageAddress);
	},
	link(linkValue) {
		const madeNode = linkNode(linkValue.address ?? linkValue, linkValue.name ?? linkValue.address ?? linkValue);
		if (linkValue.icon) {
			madeNode.dataset.icon = linkValue.icon;
		}
		return madeNode;
	},
	code: (codeText, fieldData) => el("code", { "data-language": fieldData.language }, codeText),
	bytes: (byteCount) => typeof byteCount !== "number" ? String(byteCount) : writtenText(() => bytesText(byteCount)),
	geo(geoValue) {
		const geoCode = String(geoValue ?? ""), geoFlag = geoFlagNode(geoCode);
		return geoFlag ?? (geoCode === "" || geoCode === "**" ? "??" : geoCode);
	},
	"geo-row"(geoValue) {
		const geoCode = String(geoValue ?? ""), geoFlag = geoFlagNode(geoCode);
		return geoFlag ? el("span", { class: "value-geo-row" }, geoCode, " ", geoFlag) : geoCode === "" || geoCode === "**" ? "??" : geoCode;
	},
	period: (secondCount) => typeof secondCount !== "number" ? String(secondCount) : writtenText(() => periodText(secondCount)),
	/** How long ago a moment was, or how long until it comes, counted on each second. */
	elapsed(momentValue) {
		const countedNode = momentNode(momentValue);
		if (typeof countedNode === "string") {
			return countedNode;
		}
		const momentTime = momentDate(momentValue).getTime();
		countedNodes.set(countedNode, momentTime);
		countTimer ??= setInterval(countOn, 1000);
		return keepWritten(countedNode, () => {
			// a screen reader and the hint give the moment itself
			countedNode.title = momentText(momentValue);
			writeCount(countedNode, momentTime);
		});
	},
	/** The mark of a state. Its words come from the stylesheet of the language. That of a check has a picture too, so none is told by its colour alone. */
	state: (stateValue) => el("i", { class: "state", "data-state": stateValue, "data-i": { "check-well": "check", "check-warning": "warn", "check-failed": "close", "check-unknown": "question", added: "add", changed: "edit", removed: "remove" }[stateValue] }),
	password: () => "••••••"
};

/** Field names of the ae3 layout vocabulary, on their way to an MLT kind. */
export const AE3_VARIANT_KINDS = { boolean: "flag", date: "day", decimal: "number", integer: "number", email: "mail", username: "person", groupname: "team", price: "money", select: "choice", radio: "choice", bytes: "bytes", period: "period", link: "link", code: "code", "xml-source-code": "code", icon: "icon", map: "map", geo: "geo", "geo-row": "geo-row", "split-list": "list", list: "list", number: "number" };
export const AE3_TYPE_KINDS = { boolean: "flag", number: "number", date: "day", select: "choice", link: "link", url: "link", string: "string", text: "text", editor: "text", hidden: "string" };

const formattedPartNode = (formattedPart, fieldData) => formattedPart?.layout === "formatted" ? valueNode(formattedPart, fieldData) : formattedPart instanceof Node ? formattedPart : String(formattedPart);

/** The value as a text or an element. `fieldData` is the declaration a form takes. A kind with no writer gives a plain text. */
export function valueNode(shownValue, fieldData = {}) {
	if (shownValue?.layout === "formatted" && shownValue.variant === "icon") return valueNode(shownValue.icon ?? shownValue.value, { ...fieldData, ...shownValue, kind: "icon" });
	if (shownValue?.layout === "formatted" && shownValue.variant === "link") {
		const linkParts = [shownValue.value ?? shownValue.default ?? shownValue.title ?? shownValue.href ?? ""].flat();
		return linkNode(shownValue.href ?? shownValue.address ?? shownValue.url ?? "", ...linkParts.map((linkPart) => formattedPartNode(linkPart, fieldData)));
	}
	if (shownValue?.layout === "formatted" && shownValue.variant === "sequence") {
		const sequenceParts = Array.isArray(shownValue.sequence) ? shownValue.sequence : shownValue.sequence?.[shownValue.elementName] ?? Object.values(shownValue.sequence ?? {}).flat();
		return frag(...(sequenceParts ?? []).map((sequencePart) => formattedPartNode(sequencePart, fieldData)));
	}
	if (shownValue?.layout === "formatted" && shownValue.variant === "document-url") return valueNode(shownValue.value ?? shownValue.default ?? "", { ...fieldData, ...shownValue });
	if (shownValue?.layout === "formatted") {
		const formattedKind = AE3_VARIANT_KINDS[shownValue.variant];
		if (formattedKind !== undefined) return valueNode(shownValue.value ?? shownValue.default ?? "", { ...fieldData, ...shownValue, kind: formattedKind });
	}
	if (fieldData.variant === "document-url") {
		const referredValue = fieldData.field === "." ? shownValue : fieldData.field ? shownValue?.[fieldData.field] : shownValue?.url ?? shownValue?.src ?? shownValue;
		const documentAddress = String(fieldData.href ?? fieldData.url ?? `${fieldData.prefix ?? ""}${referredValue ?? ""}`);
		return linkNode(documentAddress, documentAddress);
	}
	const fieldKind = fieldData.kind ?? AE3_VARIANT_KINDS[fieldData.variant] ?? AE3_TYPE_KINDS[fieldData.type] ?? fieldData.variant ?? fieldData.type;
	const shownField = fieldKind === fieldData.kind && (fieldData.label !== undefined || fieldData.title === undefined) ? fieldData : { ...fieldData, kind: fieldKind, label: fieldData.label ?? fieldData.title };
	// a secret is there or not there, whatever a service sends. An open flag with no answer is said in words, never drawn as an empty box.
	return fieldKind === "secret" ? el("span", { class: shownValue ? "secret-there" : "secret-missing" })
		: shownValue === null || shownValue === undefined ? (fieldKind === "flag" && fieldData.isOpen ? el("span", { class: "flag-unanswered" }) : "")
		: shownValue instanceof Node ? shownValue
		: Object.hasOwn(VALUE_WRITERS, fieldKind) ? VALUE_WRITERS[fieldKind](shownValue, shownField)
		: typeof shownValue.time === "number" ? momentNode(shownValue) : plainText(shownValue);
}
