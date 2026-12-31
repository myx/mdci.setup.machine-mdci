// Bars by day, stacked by what a person chooses: a chart of the days, whose sources are the things of one grouping. See docs/blocks.md, "Bars by day".

import { el } from "../mlt261/markup.js";
import { optionId, optionName } from "../mlt261/values.js";
import { chartNodes, isWithheld, keepColour, MOST_COLOURS } from "./chart-view.js";

const DAY_TIME = 86400000;
/** Days with nothing have their place, unless the days lie further apart than this. */
const FILLED_DAYS = 400;

/** The rows added up by day and by one grouping, as the data of a chart. An answer with no rows says only how it stands. */
function groupedChart({ rows: barRows, groupings: groupingList, measure: amountField, ...chartFields }, { name: groupingName, options: optionList = [] }) {
	if (!barRows) {
		return chartFields;
	}
	const amountsById = new Map(), nameById = new Map(optionList.map((optionData) => [optionId(optionData), optionName(optionData)])), knownDays = [...new Set(barRows.map(({ day: rowDay }) => rowDay))].sort();
	const firstTime = Date.parse(knownDays[0]), dayCount = (Date.parse(knownDays.at(-1)) - firstTime) / DAY_TIME + 1;
	const dayList = dayCount <= FILLED_DAYS ? Array.from({ length: dayCount }, (emptySlot, dayIndex) => new Date(firstTime + dayIndex * DAY_TIME).toISOString().slice(0, 10)) : knownDays, placeByDay = new Map(dayList.map((dayText, dayIndex) => [dayText, dayIndex]));
	for (const barRow of barRows) {
		const thingId = String(barRow[groupingName] ?? "");
		amountsById.has(thingId) || amountsById.set(thingId, dayList.map(() => 0));
		amountsById.get(thingId)[placeByDay.get(barRow.day)] += barRow.value;
	}
	// the place among the options gives the colour, so it is the same on every page
	[...nameById.keys()].slice(0, MOST_COLOURS).forEach((thingId, optionIndex) => keepColour(thingId, String(optionIndex + 1)));
	return { ...chartFields, measure: { kind: "number", ...amountField, addsUp: "always" }, eachLasts: "day", moments: dayList, sources: [...amountsById].map(([thingId, dayAmounts]) => ({ id: thingId, name: nameById.get(thingId), values: dayAmounts })) };
}

/** What the buttons of the groupings say, as one text. */
const switchText = (groupingList) => JSON.stringify(groupingList.map(({ name: groupingName, label: groupingLabel }) => [groupingName, groupingLabel]));

export function dayBarsNodes(givenData, blockPath, { chartCommand }) {
	const groupingList = givenData.groupings;
	let barsData = givenData, [shownGrouping] = groupingList;
	// the application knows no grouping of these bars, so nothing is asked of it but the way to look
	const chartParts = chartNodes(groupedChart(givenData, shownGrouping), blockPath, { chartCommand }), bodyNode = chartParts.at(-1), updateChart = bodyNode.mltUpdate;
	bodyNode.mltUpdate = (nextData) => {
		// the chart draws itself again with data of its own
		if (nextData.sources) {
			return updateChart(nextData);
		}
		if (nextData.groupings && switchText(nextData.groupings) !== switchText(groupingList)) {
			return false;
		}
		// options may be new, under the same names
		shownGrouping = nextData.groupings?.find(({ name: groupingName }) => groupingName === shownGrouping.name) ?? shownGrouping;
		barsData = nextData.rows ? nextData : { ...barsData, ...nextData, reason: nextData.reason, rows: isWithheld(nextData) ? undefined : barsData.rows };
		return updateChart(groupedChart(barsData, shownGrouping));
	};
	const groupingButtons = groupingList.length > 1 ? groupingList.map(({ name: groupingName, label: groupingLabel }) => el("button", { type: "button", class: "command", "aria-pressed": String(groupingName === shownGrouping.name), onClick({ currentTarget: pressedButton }) {
		groupingButtons.forEach((groupingButton) => groupingButton.setAttribute("aria-pressed", String(groupingButton === pressedButton)));
		shownGrouping = (barsData.groupings ?? groupingList).find(({ name: knownName }) => knownName === groupingName);
		updateChart(groupedChart(barsData, shownGrouping));
	} }, groupingLabel ?? groupingName)) : [];
	return [groupingButtons.length > 0 && el("bars-groupings", null, ...groupingButtons), ...chartParts];
}
