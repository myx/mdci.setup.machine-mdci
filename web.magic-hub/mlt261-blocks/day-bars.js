// Bars by day, stacked by what a person chooses. See docs/blocks.md, "Bars by day".

import { el, replaceChildren } from "../mlt261/markup.js";
import { optionId, optionName, valueNode } from "../mlt261/values.js";

/** So many colours are told apart. With more things the smallest stand together. */
const SERIES_COLOURS = 8;
const DAY_TIME = 86400000;
/** Days with nothing have their place, unless the days lie further apart than this. */
const FILLED_DAYS = 400;

export function dayBarsNodes({ rows: barRows, groupings: groupingList, measure: amountField = {}, label: chartLabel }) {
	if (barRows.length === 0) {
		return el("bars-none");
	}
	const dayNode = (dayText) => valueNode(dayText, { kind: "day" }), seriesName = ({ seriesKey, shownName }) => el("span", { class: seriesKey === "other" ? "series-other" : shownName === "" ? "series-none" : null }, shownName);
	const momentNode = el("bars-moment", { role: "status" }), scaleNode = el("bars-scale", { "aria-hidden": "true" }), linesNode = el("bars-lines", { "aria-hidden": "true" }), plotNode = el("bars-plot", { tabindex: "0", role: "group", "aria-label": chartLabel }), edgesNode = el("bars-edges", { "aria-hidden": "true" }), legendNode = el("bars-legend"), tablePlace = el("details", null, el("summary", { class: "as-table" }));
	let shownGrouping, pointedIndex = -1;
	/** The numbers of one day, or of all with -1. */
	const showDay = (dayIndex) => {
		const { seriesList, dayList } = shownGrouping, shownDay = dayList[dayIndex];
		plotNode.children[pointedIndex]?.classList.remove("pointed");
		plotNode.children[dayIndex]?.classList.add("pointed");
		pointedIndex = dayIndex;
		replaceChildren(momentNode, shownDay || dayList.length === 1 ? dayNode(dayList[Math.max(0, dayIndex)].dayText) : [dayNode(dayList[0].dayText), " – ", dayNode(dayList.at(-1).dayText)]);
		replaceChildren(legendNode, el("ul", null, ...seriesList.map((seriesData, seriesIndex) => el("li", null, el("i", { "data-series": seriesData.seriesKey }), seriesName(seriesData),
			el("b", null, valueNode(shownDay ? shownDay.amounts[seriesIndex] : dayList.reduce((amountSum, { amounts }) => amountSum + amounts[seriesIndex], 0), amountField))))));
	};
	/** Adds the rows up by one grouping, and draws them. */
	const showGrouping = ({ name: groupingName, options: optionList }) => {
		const totalById = new Map(), amountsByDay = new Map(), nameById = new Map((optionList ?? []).map((optionData) => [optionId(optionData), optionName(optionData)]));
		for (const barRow of barRows) {
			const seriesId = String(barRow[groupingName] ?? "");
			totalById.set(seriesId, (totalById.get(seriesId) ?? 0) + barRow.value);
			amountsByDay.has(barRow.day) || amountsByDay.set(barRow.day, new Map());
			amountsByDay.get(barRow.day).set(seriesId, (amountsByDay.get(barRow.day).get(seriesId) ?? 0) + barRow.value);
		}
		const knownIds = [...new Set([...nameById.keys(), ...totalById.keys()])], presentIds = knownIds.filter((seriesId) => totalById.has(seriesId));
		const shownIds = new Set(presentIds.length <= SERIES_COLOURS ? presentIds : [...presentIds].sort((oneId, otherId) => totalById.get(otherId) - totalById.get(oneId)).slice(0, SERIES_COLOURS - 1));
		// the place among the options gives the colour, so it stays with its thing while another has nothing
		const seriesList = (knownIds.length <= SERIES_COLOURS ? knownIds : presentIds.filter((seriesId) => shownIds.has(seriesId)))
			.map((seriesId, seriesIndex) => ({ seriesKey: String(seriesIndex + 1), shownName: nameById.get(seriesId) ?? seriesId, memberIds: [seriesId] })).filter(({ memberIds: [seriesId] }) => totalById.has(seriesId));
		shownIds.size < presentIds.length && seriesList.push({ seriesKey: "other", shownName: "", memberIds: presentIds.filter((seriesId) => !shownIds.has(seriesId)) });
		const knownDays = [...amountsByDay.keys()].sort(), firstTime = Date.parse(knownDays[0]), dayCount = (Date.parse(knownDays.at(-1)) - firstTime) / DAY_TIME + 1;
		const dayList = (dayCount <= FILLED_DAYS ? Array.from({ length: dayCount }, (emptySlot, dayIndex) => new Date(firstTime + dayIndex * DAY_TIME).toISOString().slice(0, 10)) : knownDays).map((dayText) => {
			const amounts = seriesList.map(({ memberIds }) => memberIds.reduce((amountSum, seriesId) => amountSum + (amountsByDay.get(dayText)?.get(seriesId) ?? 0), 0));
			return { dayText, amounts, daySum: amounts.reduce((amountSum, dayAmount) => amountSum + dayAmount, 0) };
		});
		shownGrouping = { seriesList, dayList };
		const greatestSum = Math.max(...dayList.map(({ daySum }) => daySum)), roughStep = greatestSum / 3, tenPower = 10 ** Math.floor(Math.log10(roughStep || 1));
		const scaleStep = [1, 2, 5, 10].map((stepFactor) => stepFactor * tenPower).find((knownStep) => knownStep >= roughStep), stepCount = Math.max(1, Math.ceil(greatestSum / scaleStep)), scaleEnd = scaleStep * stepCount;
		replaceChildren(scaleNode, ...Array.from({ length: stepCount + 1 }, (emptySlot, stepIndex) => el("span", null, valueNode(scaleStep * (stepCount - stepIndex), { ...amountField, unit: undefined }))));
		replaceChildren(linesNode, ...Array.from({ length: stepCount + 1 }, () => el("i")));
		replaceChildren(plotNode, ...dayList.map(({ amounts }) => el("bars-day", null, ...amounts.map((dayAmount, seriesIndex) => dayAmount > 0 && el("i", { "data-series": seriesList[seriesIndex].seriesKey, style: { "block-size": `${Number((dayAmount / scaleEnd * 100).toFixed(4))}%` } })))));
		replaceChildren(edgesNode, dayNode(dayList[0].dayText), dayList.length > 1 && dayNode(dayList.at(-1).dayText));
		showDay(-1);
		tablePlace.querySelector("bars-table")?.remove();
		tablePlace.append(el("bars-table", null, el("table", null,
			el("thead", null, el("tr", null, el("th"), ...seriesList.map((seriesData) => el("th", { scope: "col" }, seriesName(seriesData))), el("th", { scope: "col" }, el("span", { class: "series-sum" })))),
			el("tbody", null, ...dayList.map(({ dayText, amounts, daySum }) => daySum > 0 && el("tr", null, el("th", { scope: "row" }, dayNode(dayText)),
				...[...amounts, daySum].map((shownAmount) => el("td", null, shownAmount > 0 && valueNode(shownAmount, amountField)))))))));
	};
	plotNode.addEventListener("pointerover", ({ target: pointedNode }) => {
		const pointedDay = pointedNode.closest("bars-day");
		pointedDay && showDay([...plotNode.children].indexOf(pointedDay));
	});
	plotNode.addEventListener("pointerleave", () => showDay(-1));
	plotNode.addEventListener("blur", () => showDay(-1));
	plotNode.addEventListener("keydown", (keyEvent) => {
		const lastIndex = shownGrouping.dayList.length - 1, nextIndex = { ArrowRight: Math.min(lastIndex, pointedIndex + 1), ArrowLeft: Math.max(0, pointedIndex - 1), Home: 0, End: lastIndex }[keyEvent.key];
		if (nextIndex !== undefined) {
			keyEvent.preventDefault();
			showDay(nextIndex);
		}
	});
	const groupingButtons = groupingList.length > 1 ? groupingList.map((groupingData, groupingIndex) => el("button", { type: "button", class: "command", "aria-pressed": String(groupingIndex === 0), onClick({ currentTarget: pressedButton }) {
		groupingButtons.forEach((groupingButton) => groupingButton.setAttribute("aria-pressed", String(groupingButton === pressedButton)));
		showGrouping(groupingData);
	} }, groupingData.label ?? groupingData.name)) : [];
	showGrouping(groupingList[0]);
	return [groupingButtons.length > 0 && el("bars-groupings", null, ...groupingButtons), momentNode, el("bars-frame", null, scaleNode, linesNode, plotNode, edgesNode), legendNode, tablePlace];
}
