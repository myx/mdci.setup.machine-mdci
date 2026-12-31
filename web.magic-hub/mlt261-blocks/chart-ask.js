// The controls of a chart: what a person may ask its service for. Loaded with the first chart that has some. See docs/charts.md, "Controls".

import { FieldGroup } from "../mlt261-forms/field-group.js";
import { FIELD_KINDS } from "../mlt261-forms/field-kinds.js";
import { el, replaceChildren } from "../mlt261/markup.js";
import { DAY_SHAPE, optionId, pageLanguage } from "../mlt261/values.js";

const UNIT_SECONDS = { year: 31536000, month: 2592000, week: 604800, day: 86400, hour: 3600, minute: 60 };
/** The parts of an ISO length, in the order of the units above. */
const SPAN_SHAPE = /^P(?=.)(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?=.)(?:(\d+)H)?(?:(\d+)M)?)?$/u;
/** A trend is drawn of so many buckets. */
const LEAST_BUCKETS = 2, MOST_BUCKETS = 400;

/** What a length of time is made of: `[["day", 7]]` of `P7D`, of `week` and of a number of seconds alike. */
function lengthParts(lengthText) {
	if (Object.hasOwn(UNIT_SECONDS, lengthText)) {
		return [[lengthText, 1]];
	}
	if (Number(lengthText) > 0) {
		const [unitName, unitSeconds] = Object.entries(UNIT_SECONDS).find(([, someSeconds]) => lengthText % someSeconds === 0) ?? ["second", 1];
		return [[unitName, lengthText / unitSeconds]];
	}
	const spanMatch = SPAN_SHAPE.exec(lengthText);
	if (!spanMatch) {
		throw new TypeError(`${lengthText} is no length of time`);
	}
	return Object.keys(UNIT_SECONDS).map((unitName, unitIndex) => [unitName, Number(spanMatch[unitIndex + 1] ?? 0)]).filter(([, unitCount]) => unitCount > 0);
}

const lengthSeconds = (lengthText) => lengthParts(lengthText).reduce((secondsSum, [unitName, unitCount]) => secondsSum + unitCount * (UNIT_SECONDS[unitName] ?? 1), 0);

/** The options of a length of time, each with a name in the language of the page where the service gave none. */
const lengthOptions = (optionList) => optionList.map((optionData) => optionData.name ? optionData : {
	id: optionId(optionData),
	name: lengthParts(optionId(optionData)).map(([unitName, unitCount]) => unitCount.toLocaleString(pageLanguage(), { style: "unit", unit: unitName, unitDisplay: "long" })).join(" ")
});

/** A day on the calendar of the person, so many days ago. */
const dayBefore = (dayCount) => {
	const shownDate = new Date();
	shownDate.setDate(shownDate.getDate() - dayCount);
	return [shownDate.getFullYear(), shownDate.getMonth() + 1, shownDate.getDate()].map((datePart) => String(datePart).padStart(2, "0")).join("-");
};

/** A stretch of time that moves, as `P7D`, or two dates that both count, as `2026-05-01/2026-05-31`. */
function createSpanControl({ options: spanOptions = [], takesDates }, formTools) {
	const choiceControl = FIELD_KINDS.choice({ shows: "tabs", required: true, options: [...lengthOptions(spanOptions), ...takesDates ? [{ id: "dates", name: "" }] : []] }, formTools);
	const datesControl = FIELD_KINDS.span({ of: "day" }, formTools);
	takesDates && choiceControl.node.lastElementChild.classList.add("span-dates");
	let movingSpan = spanOptions.length > 0 ? optionId(spanOptions[0]) : "P7D";
	choiceControl.node.addEventListener("input", () => {
		const chosenSpan = choiceControl.read(), isDated = chosenSpan === "dates";
		if (isDated && datesControl.node.hidden) {
			datesControl.write({ from: dayBefore(Math.max(1, Math.ceil(lengthSeconds(movingSpan) / UNIT_SECONDS.day)) - 1), to: dayBefore(0) });
		}
		movingSpan = isDated ? movingSpan : chosenSpan;
		datesControl.node.hidden = !isDated;
	});
	return {
		node: el("chart-span", null, choiceControl.node, datesControl.node),
		read() {
			const chosenSpan = choiceControl.read(), { from: firstDay, to: lastDay } = chosenSpan === "dates" && datesControl.read() || {};
			return chosenSpan !== "dates" ? chosenSpan : firstDay && lastDay ? `${firstDay}/${lastDay}` : null;
		},
		write(newValue) {
			const [firstDay, lastDay] = String(newValue ?? "").split("/");
			movingSpan = lastDay || !newValue ? movingSpan : newValue;
			choiceControl.write(lastDay ? "dates" : newValue);
			datesControl.write(lastDay ? { from: firstDay, to: lastDay } : null);
			datesControl.node.hidden = !lastDay;
		},
		fault: () => choiceControl.read() === "dates" ? datesControl.fault() : ""
	};
}

/** A value as it is compared: nothing chosen is nothing, and a list has no order. */
const plainText = (fieldValue) => JSON.stringify(Array.isArray(fieldValue) ? fieldValue.length > 0 ? fieldValue.map(String).sort() : null : fieldValue === false ? null : fieldValue ?? null);

/** Whether a choice or a time can be what was asked. An address may name one that is not offered. */
const isOffered = ({ kind: fieldKind, options: optionList = [], takesDates }, askedValue) => !["choice", "timeSpan"].includes(fieldKind) || optionList.some((optionData) => optionId(optionData) === String(askedValue)) || (takesDates === true && String(askedValue).split("/").length === 2 && String(askedValue).split("/").every((dayText) => DAY_SHAPE.test(dayText)));

/**
 * Fills `hostNode` with the controls of `fieldList`, as `askedFor` has them. `tellParts(askedParts)` hears each change that is right:
 * the value of each field that differs from its start, `undefined` for each that does not.
 */
export function fillControls(hostNode, fieldList, askedFor, tellParts) {
	const lengthData = fieldList.find(({ name: fieldName }) => fieldName === "eachLasts"), startJoined = fieldList.filter(({ isJoined }) => isJoined).map(({ name: fieldName }) => fieldName);
	const fieldGroup = new FieldGroup(fieldList.flatMap((fieldData) => [
		fieldData === lengthData ? { ...fieldData, shows: "menu", options: lengthOptions(fieldData.options) } : fieldData,
		...fieldData.isDimension ? [{ name: `join-${fieldData.name}`, kind: "flag", label: el("span", { class: "join-dimension" }), value: (askedFor.joined ?? startJoined).includes(fieldData.name) }] : []
	]), { controls: { byKind: { timeSpan: createSpanControl } }, records: () => [] }, Object.fromEntries(fieldList.filter((fieldData) => fieldData.name in askedFor && isOffered(fieldData, askedFor[fieldData.name])).map(({ name: fieldName }) => [fieldName, askedFor[fieldName]])));
	// what has a start is never without a value
	fieldList.filter(({ value: startValue }) => startValue !== undefined).forEach(({ name: fieldName }) => fieldGroup.nodes.get(fieldName)?.querySelector(":scope > select > [value='']")?.remove());
	const lengthNode = lengthData && fieldGroup.nodes.get("eachLasts").querySelector("select"), lengthNodes = lengthNode && [...lengthNode.options];
	/** Leaves the lengths that make a chart of the time. One that does not any more gives way to the nearest. */
	const fitLengths = (spanText) => {
		const [firstDay, lastDay] = spanText.split("/"), spanSeconds = lastDay ? (Date.parse(lastDay) - Date.parse(firstDay)) / 1000 + UNIT_SECONDS.day : lengthSeconds(spanText);
		const fittingNodes = lengthNodes.filter(({ value: lengthId }) => lengthId && spanSeconds / lengthSeconds(lengthId) >= LEAST_BUCKETS && spanSeconds / lengthSeconds(lengthId) <= MOST_BUCKETS);
		if (fittingNodes.length > 0) {
			const chosenLength = lengthNode.value, lengthDistance = ({ value: lengthId }) => Math.abs(Math.log(lengthSeconds(lengthId) / lengthSeconds(chosenLength)));
			replaceChildren(lengthNode, ...fittingNodes);
			lengthNode.value = fittingNodes.some(({ value: lengthId }) => lengthId === chosenLength) || !chosenLength ? chosenLength : fittingNodes.reduce((nearestNode, someNode) => lengthDistance(someNode) < lengthDistance(nearestNode) ? someNode : nearestNode).value;
		}
	};
	const hearChange = ({ type: eventName, target: changedNode }) => {
		// what is typed is asked for once it is done
		if (eventName === "input" && changedNode.matches("input:not([type=checkbox], [type=radio]), textarea")) {
			return;
		}
		const { timeSpan: spanText } = fieldGroup.values();
		// one date of two is no mistake yet
		if (spanText === null || !fieldGroup.check()) {
			return;
		}
		lengthNode && spanText && fitLengths(spanText);
		const groupValues = fieldGroup.values(), joinedNames = fieldList.filter(({ isDimension, name: fieldName }) => isDimension && groupValues[`join-${fieldName}`]).map(({ name: fieldName }) => fieldName);
		tellParts({
			...Object.fromEntries(fieldList.map(({ name: fieldName, value: startValue }) => [fieldName, !(fieldName in groupValues) || plainText(groupValues[fieldName]) === plainText(startValue) ? undefined : groupValues[fieldName]])),
			joined: plainText(joinedNames) === plainText(startJoined) ? undefined : joinedNames
		});
	};
	const { activeElement: focusedNode } = hostNode.getRootNode(), focusedRow = hostNode.contains(focusedNode) && focusedNode.closest("form-row");
	const rowIndex = focusedRow ? [...hostNode.querySelectorAll("form-row")].indexOf(focusedRow) : -1, partIndex = focusedRow ? [...focusedRow.querySelectorAll("*")].indexOf(focusedNode) : -1;
	const controlsNode = el("div", { onInput: hearChange, onChange: hearChange }, ...fieldList.map(({ name: fieldName, isDimension }) => isDimension ? el("chart-dimension", null, fieldGroup.nodes.get(fieldName), fieldGroup.nodes.get(`join-${fieldName}`)) : fieldGroup.nodes.get(fieldName))), { timeSpan: startSpan } = fieldGroup.values();
	lengthNode && startSpan && fitLengths(startSpan);
	replaceChildren(hostNode, controlsNode);
	focusedRow && controlsNode.querySelectorAll("form-row")[rowIndex]?.querySelectorAll("*")[partIndex]?.focus({ preventScroll: true });
}
