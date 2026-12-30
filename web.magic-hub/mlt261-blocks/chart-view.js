// A chart drawn from the one shape of data: its scale, its marks of time, its legend and its table around a form. See docs/charts.md.

import { clearNode } from "../mlt261/clear.js";
import { copyNode } from "../mlt261/copy.js";
import { el, raiseState, replaceChildren } from "../mlt261/markup.js";
import { DAY_SHAPE, momentDate, pageLanguage, valueNode } from "../mlt261/values.js";
import { addFigures, chartFigures } from "./chart-figures.js";
import { CHART_FORMS, roundPlace } from "./chart-forms.js";

/** So many colours stand apart. A source past them joins the rest. */
const MOST_COLOURS = 9;
/** The colour each source got first on this page, by its ID. The oldest is forgotten past the bound. */
const COLOUR_BY_SOURCE = new Map();
const MOST_REMEMBERED = 1000;
/** What a person chose in each chart, by the ID of its block, so that a chart drawn anew stands as it was left. The oldest is forgotten past the bound. */
const CHOICE_BY_CHART = new Map();
const LENGTH_SECONDS = { minute: 60, hour: 3600 };
/** Steps that a clock knows. Longer ones are counted in days. */
const CLOCK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800];
/** So many marks of time have room under a chart on a phone. */
const MOST_MARKS = 5;
/** So many buckets have room for a bar each. */
const MOST_BARS = 400;
/** So many members of a rest are listed, and with more than a few there is a search. */
const MOST_MEMBERS = 100;
const FEW_MEMBERS = 10;
/** So many lines have their names at their ends, so far apart in percent of the plot that none lies on another. */
const MOST_ENDS = 4;
const END_DISTANCE = 10;
/** So many sources have a column in the table, or bars side by side. */
const MOST_COLUMNS = 6;
/** Where a mark may stand, the closest first. */
const MARK_RULES = [
	() => true, ...[5, 10, 15, 30, 60].map((minuteStep) => ({ minuteCount }) => minuteCount % minuteStep === 0), ...[2, 3, 6, 12, 24].map((hourStep) => ({ minuteCount }) => minuteCount % (hourStep * 60) === 0),
	({ minuteCount, weekDay }) => minuteCount === 0 && weekDay === 1, ...[1, 3, 6, 12, 60, 120].map((monthStep) => ({ minuteCount, monthDay, monthCount }) => minuteCount === 0 && monthDay === 1 && monthCount % monthStep === 0)
];

/** A word under the plot, in the middle of its bucket, and inside the plot at both ends. */
function markNode(bucketIndex, bucketCount, ...markNodes) {
	return el("span", { style: { "--lt-place": roundPlace((bucketIndex + .5) / bucketCount * 100) } }, ...markNodes);
}

/** Round numbers from the least to the greatest or just past them: the closest steps that need five spaces at most. */
function scaleSteps(leastFigure, greatestFigure, leastStep, isPeriod) {
	const roughStep = (greatestFigure - leastFigure || Math.abs(greatestFigure) || 1) / 5, stepUnit = isPeriod && roughStep > 86400 ? 86400 : 1, tenPower = stepUnit * 10 ** Math.floor(Math.log10(roughStep / stepUnit));
	// a sum such as .1 + .2 is a little off, and must not open a step of its own
	const stepEnds = (knownStep) => [Math.floor(Number((leastFigure / knownStep).toPrecision(12))), Math.ceil(Number((greatestFigure / knownStep).toPrecision(12)))];
	const scaleStep = (isPeriod && roughStep <= 86400 ? CLOCK_STEPS : [1, 2, 5, 10, 20].map((stepFactor) => stepFactor * tenPower)).map((knownStep) => Math.max(leastStep, knownStep)).find((knownStep) => {
		const [firstStep, lastStep] = stepEnds(knownStep);
		return lastStep - firstStep <= 5;
	});
	const [firstStep, lastStep] = stepEnds(scaleStep);
	return Array.from({ length: Math.max(1, lastStep - firstStep) + 1 }, (emptySlot, stepIndex) => Number(((firstStep + stepIndex) * scaleStep).toPrecision(12)));
}

/** The marks of time under the plot: at round places of the calendar where these are few, or else evenly. */
function timeMarks(startDates, isDateOnly, stretchLength) {
	// a date with no time is the same day everywhere, any other is where the person is
	const partList = startDates.map((startDate) => isDateOnly
		? { monthDay: startDate.getUTCDate(), weekDay: startDate.getUTCDay(), monthCount: startDate.getUTCFullYear() * 12 + startDate.getUTCMonth(), minuteCount: 0 }
		: { monthDay: startDate.getDate(), weekDay: startDate.getDay(), monthCount: startDate.getFullYear() * 12 + startDate.getMonth(), minuteCount: startDate.getHours() * 60 + startDate.getMinutes() });
	const bucketIndexes = [...startDates.keys()];
	const markedIndexes = MARK_RULES.map((markRule) => bucketIndexes.filter((bucketIndex) => markRule(partList[bucketIndex]))).find(({ length: markCount }) => markCount >= 3 && markCount <= MOST_MARKS)
		?? bucketIndexes.filter((bucketIndex) => bucketIndex % Math.ceil(startDates.length / 4) === 0);
	const isByMonth = stretchLength === "month" || (startDates.length > 1 && markedIndexes.every((bucketIndex) => partList[bucketIndex].monthDay === 1 && partList[bucketIndex].minuteCount === 0));
	return markedIndexes.map((bucketIndex) => {
		const { minuteCount, monthCount } = partList[bucketIndex];
		return markNode(bucketIndex, startDates.length, startDates[bucketIndex].toLocaleString(pageLanguage(), {
			timeZone: isDateOnly ? "UTC" : undefined,
			...isByMonth ? monthCount % 12 === 0 ? { year: "numeric" } : { month: "short" } : isDateOnly || minuteCount === 0 ? { day: "numeric", month: "short" } : { timeStyle: "short" }
		}));
	});
}

/** Where each event stands, counted in buckets from the first start. One outside the time is left out. */
function eventPlaces(eventList, startDates, isDateOnly, stretchLength) {
	const startTimes = startDates.map((startDate) => startDate.getTime()), lastStart = startDates.at(-1);
	const endTimes = [...startTimes.slice(1), stretchLength === "month" ? Date.UTC(lastStart.getUTCFullYear(), lastStart.getUTCMonth() + 1) : lastStart.getTime() + 1000 * (stretchLength === "week" ? 7 * 86400 : stretchLength === "day" ? 86400 : LENGTH_SECONDS[stretchLength] ?? stretchLength ?? 0)];
	const timedEvents = eventList.map((eventData) => {
		const eventDate = momentDate(eventData.moment);
		// a bucket of days is the same day everywhere, so the event takes the day it has where the person is, at noon
		return { eventData, eventTime: !isDateOnly ? eventDate.getTime() : DAY_SHAPE.test(eventData.moment) ? eventDate.getTime() + 43200000 : Date.UTC(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate(), 12) };
	}).filter(({ eventTime }) => eventTime >= startTimes[0] && eventTime < endTimes.at(-1)).sort((oneEvent, otherEvent) => oneEvent.eventTime - otherEvent.eventTime);
	let bucketIndex = 0;
	return timedEvents.map(({ eventData, eventTime }) => {
		while (endTimes[bucketIndex] <= eventTime) {
			bucketIndex += 1;
		}
		return { eventData, bucketIndex, bucketPlace: bucketIndex + (eventTime - startTimes[bucketIndex]) / (endTimes[bucketIndex] - startTimes[bucketIndex]) };
	});
}

/** From the first start to the last end, as the language of the page writes a span. Whole days have no time. */
function spanText(startDates, isDateOnly, stretchLength) {
	const lastEnd = new Date(startDates.at(-1).getTime() + (stretchLength === "week" ? 6 * 86400 : isDateOnly ? 0 : LENGTH_SECONDS[stretchLength] ?? stretchLength ?? 0) * 1000);
	const isWholeDays = !isDateOnly && lastEnd > startDates[0] && [startDates[0], lastEnd].every((endDate) => endDate.getHours() + endDate.getMinutes() === 0);
	return new Intl.DateTimeFormat(pageLanguage(), {
		timeZone: isDateOnly ? "UTC" : undefined, year: "numeric", month: "short",
		...stretchLength === "month" ? {} : { day: "numeric" }, ...isDateOnly || isWholeDays ? {} : { hour: "numeric", minute: "2-digit" }
	}).formatRange(startDates[0], isWholeDays ? new Date(lastEnd - 1) : lastEnd);
}

/** The colour of each row, `other` for the rest. Those with a colour of their own go first, and the others take what is free. */
function rowColours(sourceRows) {
	const freeColours = new Set(Array.from({ length: MOST_COLOURS }, (emptySlot, colourIndex) => String(colourIndex + 1)));
	const keptColours = sourceRows.map(({ isRest, rowId }) => isRest ? "other" : freeColours.delete(COLOUR_BY_SOURCE.get(rowId)) ? COLOUR_BY_SOURCE.get(rowId) : null);
	return keptColours.map((keptColour, rowIndex) => {
		if (keptColour) {
			return keptColour;
		}
		const [firstFree] = freeColours, { rowId } = sourceRows[rowIndex];
		freeColours.delete(firstFree);
		if (!COLOUR_BY_SOURCE.has(rowId)) {
			COLOUR_BY_SOURCE.set(rowId, firstFree);
			COLOUR_BY_SOURCE.size > MOST_REMEMBERED && COLOUR_BY_SOURCE.delete(COLOUR_BY_SOURCE.keys().next().value);
		}
		return firstFree;
	});
}

const rowName = ({ isRest, isAll, shownName, rowId, rowCount }) => isRest ? el("span", { class: isAll ? "chart-rest all" : "chart-rest" }, el("small", null, valueNode(rowCount, { kind: "number" }))) : el("span", null, shownName ?? rowId);

/** A cell of CSV. A text that a spreadsheet would run as a formula begins with an apostrophe. */
function csvCell(cellValue) {
	const cellText = typeof cellValue === "string" ? cellValue.replace(/^(?=[=+\-@\t\r])/, "'") : String(cellValue ?? "");
	return /[",\r\n]/.test(cellText) ? `"${cellText.replaceAll('"', '""')}"` : cellText;
}

/** Draws the chart as the service and the person ask. Gives the ways that fit it, the one that is drawn, whether it has a share, and its nodes. `drawAgain` draws all of it after a change of who is named. */
function drawnChoice(blockData, chartChoice, drawAgain) {
	const { measure: givenMeasure, label: chartLabel, moments: momentList, eachLasts: stretchLength, isLastUnfinished, pieBy = momentList ? "source" : "category", limitLines = [], events: eventList = [], compareWith } = blockData;
	const isTrend = momentList !== undefined, usualForm = isTrend && givenMeasure.addsUp !== "always" ? "lines" : "bars", addedForms = Object.keys(CHART_FORMS).filter((formId) => CHART_FORMS[formId].isTrend === isTrend);
	const knownForms = [...isTrend ? ["bars", "lines", "areas", "pie"] : ["bars", "columns", "pie"], ...addedForms], sentForm = blockData.drawAs ?? usualForm;
	if (!knownForms.includes(sentForm)) {
		throw new TypeError(`The drawAs of this chart is ${knownForms.join(", ")}, not ${sentForm}`);
	}
	const drawAs = knownForms.includes(chartChoice.drawAs) ? chartChoice.drawAs : sentForm, isPieAsked = drawAs === "pie";
	if (!(isTrend ? ["source"] : ["source", "category"]).includes(pieBy)) {
		throw new TypeError(`This chart has no pieBy ${pieBy}`);
	}
	if (!limitLines.every(({ value: limitFigure }) => Number.isFinite(limitFigure))) {
		throw new TypeError("The value of each of the limitLines is a number");
	}
	const mostNamed = Math.min(blockData.maxNamed ?? MOST_COLOURS, !isTrend && givenMeasure.addsUp === "never" ? MOST_COLUMNS : MOST_COLOURS), pinnedSources = chartChoice.pinnedSources ?? blockData.pinnedSources ?? [];
	const { sourceRows, bucketRows, grandTotal } = chartFigures({
		...blockData, pinnedSources, maxNamed: mostNamed, smallAgainst: isPieAsked || drawAs === "areas" || (drawAs === "bars" && momentList?.length > MOST_BARS) ? "whole" : "greatest",
		...isPieAsked && pieBy === "category" && blockData.categories?.length > MOST_COLOURS && { categoryOrder: "greatestFirst" }
	});
	const measureField = { kind: "number", ...givenMeasure }, isAdded = measureField.addsUp !== "never", isLatest = isTrend && measureField.addsUp !== "always", knownFigures = sourceRows.flatMap(({ figures }) => figures).filter((oneFigure) => oneFigure !== null);
	if (knownFigures.length === 0) {
		return { offeredWays: [], shownNodes: [el("bars-none")] };
	}
	const hasNegative = knownFigures.some((oneFigure) => oneFigure < 0), hasPie = isAdded && !hasNegative && grandTotal > 0, isPie = isPieAsked && hasPie, hasSeveral = sourceRows.length > 1, hasBars = !isTrend || bucketRows.length <= MOST_BARS;
	const fittingForms = addedForms.filter((formId) => CHART_FORMS[formId].fits?.({ isAdded, hasNegative, sourceCount: sourceRows.length, bucketCount: bucketRows.length }) ?? true);
	const addedForm = fittingForms.find((formId) => formId === drawAs), shownForm = isPieAsked || (addedForms.includes(drawAs) && !addedForm) ? usualForm : drawAs;
	const formName = isPie ? "pie" : addedForm ? addedForm : !isTrend ? shownForm === "columns" && (isAdded || sourceRows.length === 1) ? "standing" : "lying" : !isAdded ? "lines" : shownForm === "bars" || (shownForm === "areas" && hasNegative) ? hasBars ? "standing" : hasNegative ? "lines" : "areas" : shownForm;
	// the legend of lines and bars over time stands as they end
	isTrend && (formName === "lines" || formName === "standing") && sourceRows.sort((oneRow, otherRow) => {
		const [oneFigure, otherFigure] = [oneRow, otherRow].map(({ isRest, figures }) => isRest ? -Infinity : figures.at(-1) ?? -Number.MAX_VALUE);
		return oneFigure === otherFigure ? 0 : otherFigure > oneFigure ? 1 : -1;
	});
	const isLying = formName === "lying", isStacked = formName !== "lines" && (!addedForm || CHART_FORMS[addedForm].isStacked === true) && (isAdded || sourceRows.length === 1), canShare = isAdded && !hasNegative && hasSeveral, isPart = isAdded && !hasNegative && (chartChoice.isPartOfWhole ?? blockData.isPartOfWhole) === true;
	const hasColumns = blockData.drawAs === "columns" && (isAdded || !hasSeveral);
	const offeredWays = [
		...isTrend ? isAdded ? [...hasBars ? ["bars"] : [], ...hasNegative ? [] : ["areas"], "lines"] : ["lines"] : hasColumns ? ["columns", "bars"] : ["bars"],
		...fittingForms,
		...hasPie && (hasSeveral || !isTrend) ? ["pie"] : [],
		// lying bars that are not stacked say all their figures themselves
		...isTrend || hasColumns || (isAdded && hasSeveral) ? ["table"] : []
	];
	// lying bars say each of their figures themselves, unless they are stacked
	const canPoint = !isPie && (!isLying || (isStacked && sourceRows.length > 1));
	const figureNode = (shownFigure, figureField = measureField) => valueNode(measureField.kind === "money" ? { amount: shownFigure, currency: measureField.currency } : shownFigure, figureField);
	const isDateOnly = isTrend && ["day", "week", "month"].includes(stretchLength), startDates = isTrend ? momentList.map(momentDate) : [];
	const bucketName = (bucketRow) => !isTrend ? rowName(bucketRow) : stretchLength === "month" ? valueNode(bucketRow.rowId.slice(0, 7), { kind: "month" }) : valueNode(bucketRow.rowId, { kind: isDateOnly ? "day" : "moment" });
	/** The time before, by place: a bucket that it lacks is a gap, and one too many is left out. */
	const beforeRows = isTrend && compareWith && chartFigures({ measure: givenMeasure, ...compareWith, maxNamed: Infinity }), beforeFigures = ({ figures }) => bucketRows.map((emptySlot, bucketIndex) => figures[bucketIndex] ?? null);
	const wholeFigure = ({ figures, rowTotal }) => rowTotal ?? (figures.length === 1 ? figures[0] : null);
	const placeByMoment = new Map(isTrend ? bucketRows.map(({ rowId }, bucketIndex) => [rowId, bucketIndex]) : []), wholeEnd = bucketRows.length - 1;
	const keptEnds = isTrend && chartChoice.stretchEnds?.map((keptMoment) => placeByMoment.get(keptMoment));
	// the stretch that is drawn counts in the whole time, what is pointed at or being chosen counts in the stretch
	let [firstShown, lastShown] = keptEnds && !keptEnds.includes(undefined) ? keptEnds : [0, wholeEnd];
	if (chartChoice.drawAs === "table" && offeredWays.includes("table")) {
		const allFigures = bucketRows.map(({ rowTotal }) => rowTotal), hasFoot = isAdded && !isLatest && bucketRows.length > 1;
		const columnsOf = (columnLimit) => [...chartFigures({ ...blockData, pinnedSources, maxNamed: columnLimit }).sourceRows.map((sourceRow) => ({ headNode: rowName(sourceRow), figures: sourceRow.figures })), ...hasSeveral && allFigures.some((oneFigure) => oneFigure !== null) ? [{ headNode: el("span", { class: isAdded ? "series-sum" : "series-together" }), figures: allFigures }] : [], ...beforeRows ? [{ headNode: el("span", null, compareWith.name), figures: beforeFigures({ figures: beforeRows.bucketRows.map(wholeFigure) }) }] : []];
		const columnList = columnsOf(Math.min(blockData.maxNamed ?? MOST_COLUMNS, MOST_COLUMNS));
		const tableRows = bucketRows.map((bucketRow, bucketIndex) => ({ headNode: bucketName(bucketRow), figures: columnList.map(({ figures }) => figures[bucketIndex]), isAside: bucketIndex < firstShown || bucketIndex > lastShown }));
		const footFigures = (someColumns) => someColumns.map(({ figures }) => addFigures(figures.slice(firstShown, lastShown + 1))), footRow = { headNode: el("span", { class: "series-sum" }), figures: footFigures(columnList) };
		const rowNode = ({ headNode, figures, isAside }) => el("tr", { class: isAside && "aside" }, el("th", { scope: "row" }, headNode), ...figures.map((oneFigure) => el("td", null, oneFigure !== null && figureNode(oneFigure))));
		/** The text of a head, with the word that the language of the page puts before it. */
		const headText = ({ headNode }) => [getComputedStyle(headNode, "::before").content.match(/^"(.*)"$/u)?.[1], headNode.textContent].filter(Boolean).join(" ");
		/** Every source has a column in the copy. Its heads stand in the table while they are read, as only there they have their words. */
		const csvText = () => {
			const everyColumn = columnsOf(Infinity), cornerNode = tableNode.querySelector("th");
			cornerNode.append(...everyColumn.map(({ headNode }) => headNode));
			const headTexts = everyColumn.map(headText);
			cornerNode.replaceChildren();
			return [
				["", ...headTexts],
				// a moment keeps its zone, so it is the same everywhere
				...tableRows.map((tableRow, bucketIndex) => [!isTrend ? headText(tableRow) : typeof momentList[bucketIndex] === "string" ? momentList[bucketIndex] : startDates[bucketIndex].toISOString(), ...everyColumn.map(({ figures }) => figures[bucketIndex])]),
				...hasFoot ? [[headText(footRow), ...footFigures(everyColumn)]] : []
			].map((csvRow) => csvRow.map(csvCell).join(",")).join("\r\n");
		};
		const tableNode = el("table", { "aria-label": chartLabel },
			el("thead", null, el("tr", null, el("th"), ...columnList.map(({ headNode }) => el("th", { scope: "col" }, headNode)))),
			el("tbody", null, ...tableRows.map(rowNode)), hasFoot && el("tfoot", null, rowNode(footRow)));
		return { offeredWays, shownWay: "table", shownNodes: [copyNode(csvText, el("bars-table", null, tableNode), "copy-table")] };
	}
	const scaleField = isPart ? { kind: "percent" } : measureField, leastStep = measureField.digits !== undefined ? 10 ** -measureField.digits : knownFigures.every(Number.isInteger) ? 1 : 0, isMoney = scaleField.kind === "money" && scaleField.currency;
	const stepNode = (scaleFigure) => isMoney || scaleField.kind === "number" ? el("span", null, scaleFigure.toLocaleString(pageLanguage(), { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 2, ...isMoney && { style: "currency", currency: isMoney } })) : el("span", null, isPart ? valueNode(scaleFigure, scaleField) : figureNode(scaleFigure, { ...measureField, unit: undefined }));
	const seriesKeys = rowColours(sourceRows), isByCategory = isPie && pieBy === "category", partRows = isByCategory ? bucketRows : sourceRows, partKeys = isByCategory ? rowColours(bucketRows) : seriesKeys;
	const hiddenIds = isByCategory ? chartChoice.hiddenCategories : chartChoice.hiddenSources, hiddenKeys = new Set(partKeys.filter((partKey, partIndex) => hiddenIds.has(partRows[partIndex].rowId))), canStretch = isTrend && !isPie;
	const shownLimits = isPie || isLying || isPart ? [] : limitLines, placedEvents = canStretch ? eventPlaces(eventList, startDates, isDateOnly, stretchLength) : [];
	const hasBefore = beforeRows && canStretch && !isPart;
	let drawnChart, pointedIndex = -1, chosenEnds = null;
	/** The figure of one row over some buckets: the sum of an amount, the latest of any other. */
	const stretchFigure = ({ figures }, firstIndex, lastIndex) => isLatest ? figures[lastIndex] : addFigures(figures.slice(firstIndex, lastIndex + 1));
	/** The figure of all rows together over some buckets. That of a ratio comes from the service, for moments alone. */
	const stretchTotal = (someBuckets) => !isAdded && !isTrend ? null : isLatest ? someBuckets.at(-1).rowTotal : addFigures(someBuckets.map(({ rowTotal }) => rowTotal));

	const factNames = isPie || sourceRows.length < 2 ? [] : !isTrend ? isAdded && !hasNegative && grandTotal > 0 ? ["share"] : [] : bucketRows.length < 2 ? [] : [...isLatest ? [] : ["latest"], "least", ...isAdded ? ["average"] : [], "greatest"];
	/** What the legend says of one row beside its figure. A bucket that is not over is no least and in no average, and only the service could average a ratio. */
	const factsOf = ({ figures, rowTotal }, partKey) => {
		if (!isTrend) {
			return { share: hiddenKeys.has(partKey) || !(drawnChart.shownTotal > 0) ? null : Math.round((rowTotal ?? 0) / drawnChart.shownTotal * 1000) / 10 };
		}
		const stretchFigures = figures.slice(firstShown, lastShown + 1), overFigures = (isLastUnfinished && lastShown === wholeEnd ? stretchFigures.slice(0, -1) : stretchFigures).filter((oneFigure) => oneFigure !== null);
		const averageFigure = overFigures.length === 0 ? null : addFigures(overFigures) / overFigures.length, endOf = (figureList, chooseEnd) => figureList.reduce((bestSoFar, oneFigure) => oneFigure === null ? bestSoFar : bestSoFar === null ? oneFigure : chooseEnd(bestSoFar, oneFigure), null);
		return { latest: stretchFigures.at(-1), least: endOf(overFigures, Math.min), average: averageFigure === null ? null : Math.abs(averageFigure) >= 100 ? Math.round(averageFigure) : Number(averageFigure.toPrecision(3)), greatest: endOf(stretchFigures, Math.max) };
	};

	/** Puts all but one part aside, or none with null. */
	const showPart = (partKey) => {
		const isAside = (seriesKey) => partKey !== null && !hiddenKeys.has(partKey) && seriesKey !== partKey;
		for (const markNode of placeNode.querySelectorAll("[data-series]")) {
			markNode.classList.toggle("aside", isAside(markNode.dataset.series));
		}
		legendButtons.forEach((partButton, partIndex) => partButton.classList.toggle("aside", isAside(partKeys[partIndex])));
	};

	/** The figures of one bucket on top and in the legend, of a stretch with a last one, or of all with -1. */
	const showBucket = (bucketIndex, lastIndex = bucketIndex) => {
		const { shownBuckets, extentRows, shownTotal, scalePlace, beforeTotals } = drawnChart, isAll = bucketIndex === -1, isStretch = lastIndex !== bucketIndex, shownBucket = isStretch ? undefined : shownBuckets[bucketIndex];
		const firstFigure = firstShown + Math.max(0, bucketIndex), lastFigure = isAll ? lastShown : firstShown + lastIndex;
		if (isAll !== (pointedIndex === -1)) {
			// shorter words and figures must not move what stands below and beside them
			const heldSizes = [[headNode, "min-block-size", "height"], ...legendButtons.map((partButton) => [partButton.querySelector("b"), "min-inline-size", "width"])].map(([heldNode, styleName, boxSide]) => [heldNode, styleName, isAll ? "" : `${heldNode.getBoundingClientRect()[boxSide]}px`]);
			heldSizes.forEach(([heldNode, styleName, heldSize]) => heldNode.style.setProperty(styleName, heldSize));
		}
		placeNode.querySelector("chart-cursor, chart-chosen")?.remove();
		isStretch && placeNode.append(el("chart-chosen", { style: { "inset-inline-start": `${roundPlace(bucketIndex / shownBuckets.length * 100)}%`, "inline-size": `${roundPlace((lastIndex - bucketIndex + 1) / shownBuckets.length * 100)}%` } }));
		if (placeNode.firstElementChild?.matches("svg")) {
			shownBucket && placeNode.append(el("chart-cursor", { style: { "inset-inline-start": `${roundPlace((bucketIndex + .5) / shownBuckets.length * 100)}%` } }, ...extentRows.map((sourceExtents, sourceIndex) => sourceExtents[bucketIndex]
				&& el("i", { "data-series": drawnChart.seriesKeys[sourceIndex], style: { "inset-block-end": `${roundPlace(scalePlace(sourceExtents[bucketIndex][1]))}%` } }))));
		} else if (canPoint) {
			const bucketNodes = isLying ? placeNode.querySelector("tbody").children : placeNode.children;
			bucketNodes[pointedIndex]?.classList.remove("pointed");
			shownBucket && bucketNodes[bucketIndex]?.classList.add("pointed");
		}
		pointedIndex = bucketIndex;
		headsNode && headsNode.firstElementChild.classList.toggle("aside", !isAll);
		const pointedEvents = shownBucket ? placedEvents.filter(({ bucketIndex: eventBucket }) => eventBucket === firstFigure) : [];
		for (const eventNode of placeNode.querySelectorAll("chart-event")) {
			eventNode.classList.toggle("pointed", Boolean(shownBucket) && Number(eventNode.dataset.bucket) === firstFigure);
		}
		const isOneFigure = shownBucket?.figures.length === 1, headFigure = shownBucket ? shownBucket.rowTotal ?? (isOneFigure ? shownBucket.figures[0] : null) : isStretch ? stretchTotal(shownBuckets.slice(bucketIndex, lastIndex + 1)) : shownTotal;
		const pastFigures = beforeTotals?.slice(Math.max(0, bucketIndex), isAll ? undefined : lastIndex + 1), pastFigure = pastFigures && (isLatest || !isAdded ? pastFigures.at(-1) : addFigures(pastFigures));
		// a bucket that is not over, and a time with a gap, would make a change that is none
		const canCompare = pastFigure > 0 && headFigure !== null && isAdded && (isLatest || !pastFigures.includes(null)) && !(isLastUnfinished && lastFigure === wholeEnd);
		if (hasBefore) {
			replaceChildren(beforeNode, el("i", { "data-series": "before" }), el("span", null, compareWith.name), shownBucket && beforeRows.bucketRows[firstFigure] && el("small", null, bucketName(beforeRows.bucketRows[firstFigure])), el("b", null, pastFigure === null ? "–" : figureNode(pastFigure)));
		}
		headNode && replaceChildren(headNode, shownBucket ? el("span", null, bucketName(shownBucket)) : isTrend && el("span", null, spanText(startDates.slice(firstFigure, lastFigure + 1), isDateOnly, stretchLength)),
			...pointedEvents.map(({ eventData }) => el("small", { "data-state": eventData.state }, eventData.name)),
			canCompare && el("small", { class: "since-before" }, ((headFigure - pastFigure) / pastFigure).toLocaleString(pageLanguage(), { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 })),
			(headFigure !== null || isOneFigure || (shownBucket && isAdded)) && el("b", null, headFigure === null ? "–" : figureNode(headFigure)));
		legendButtons.forEach((partButton, partIndex) => {
			const { figures, rowTotal } = partRows[partIndex], legendFigure = isTrend ? stretchFigure(partRows[partIndex], firstFigure, lastFigure) : shownBucket ? figures[bucketIndex] : rowTotal, sumNode = partButton.querySelector("b");
			sumNode && replaceChildren(sumNode, legendFigure === null ? "–" : figureNode(legendFigure));
			isPie && replaceChildren(partButton.lastElementChild, hiddenKeys.has(partKeys[partIndex]) ? "–" : valueNode(shownTotal > 0 ? Math.round((legendFigure ?? 0) / shownTotal * 1000) / 10 : 0, { kind: "percent" }));
		});
	};

	/** Draws what is not hidden, on a scale of its own. */
	const showParts = () => {
		const isShown = (partRow, partIndex) => !hiddenKeys.has(partKeys[partIndex]), shownSources = isByCategory ? sourceRows : sourceRows.filter(isShown);
		const stretchRows = bucketRows.slice(firstShown, lastShown + 1), namedBuckets = stretchRows.map((bucketRow, bucketIndex) => {
			const figures = shownSources.map((sourceRow) => sourceRow.figures[firstShown + bucketIndex]);
			return { ...bucketRow, figures, rowTotal: isAdded ? addFigures(figures) : hiddenKeys.size === 0 ? bucketRow.rowTotal : null };
		});
		const shownBuckets = isByCategory ? namedBuckets.filter(isShown) : namedBuckets, upSums = stretchRows.map(() => 0), downSums = stretchRows.map(() => 0);
		/** Where each figure begins and ends on the scale. A stack grows away from zero both ways. */
		const extentRows = shownSources.map(({ figures }) => figures.slice(firstShown, lastShown + 1).map((oneFigure, bucketIndex) => {
			const { rowTotal: bucketTotal } = namedBuckets[bucketIndex], shownFigure = oneFigure === null || !isPart ? oneFigure : bucketTotal > 0 ? oneFigure / bucketTotal * 100 : null;
			if (shownFigure === null || !isStacked) {
				return shownFigure === null ? null : [formName === "lines" ? shownFigure : 0, shownFigure];
			}
			const sideSums = shownFigure < 0 ? downSums : upSums, stackStart = sideSums[bucketIndex];
			sideSums[bucketIndex] += shownFigure;
			return [stackStart, sideSums[bucketIndex]];
		}));
		const pastRows = hasBefore ? beforeRows.sourceRows : [], shownIds = new Set(shownSources.map(({ rowId }) => rowId)), pastById = new Map(pastRows.map((pastRow) => [pastRow.rowId, pastRow]));
		// what the rest is made of has no name here, so it is what no other source is
		const isRestShown = shownSources.at(-1)?.isRest || !sourceRows.at(-1).isRest, namedIds = new Set(sourceRows.map(({ rowId }) => rowId)), countedRows = pastRows.filter(({ rowId, isRest }) => shownIds.has(rowId) || (isRestShown && (isRest || !namedIds.has(rowId))));
		const pastTotals = hasBefore && (hiddenKeys.size === 0 ? beforeRows.bucketRows.map(wholeFigure) : bucketRows.map((emptySlot, bucketIndex) => isAdded ? addFigures(countedRows.map(({ figures }) => figures[bucketIndex] ?? null)) : null));
		const beforeTotals = pastTotals && beforeFigures({ figures: pastTotals }).slice(firstShown, lastShown + 1);
		const beforeExtents = !hasBefore ? [] : (formName === "lines" ? shownSources.map(({ rowId, isRest }) => isRest || !pastById.has(rowId) ? null : beforeFigures(pastById.get(rowId)).slice(firstShown, lastShown + 1)) : [beforeTotals]).map((figureList) => (figureList ?? []).map((oneFigure) => oneFigure === null ? null : [oneFigure, oneFigure]));
		// not by spreading, as a long time has more figures than a call takes
		const [leastFigure, greatestFigure] = [...extentRows.flat(2), ...beforeExtents.flat(2), ...shownLimits.map(({ value: limitFigure }) => limitFigure)].reduce(([leastSoFar, greatestSoFar], oneFigure) => oneFigure === null ? [leastSoFar, greatestSoFar] : [Math.min(leastSoFar ?? oneFigure, oneFigure), Math.max(greatestSoFar ?? oneFigure, oneFigure)], formName === "lines" ? [null, null] : [0, isPart ? 100 : 0]);
		// a lying bar says its figure beside it, so it has no steps and takes the whole width
		const scaleList = isLying ? [leastFigure, greatestFigure === leastFigure ? 1 : greatestFigure] : isPart && isStacked ? [0, 25, 50, 75, 100] : scaleSteps(leastFigure ?? 0, greatestFigure ?? 0, isPart ? 0 : leastStep, scaleField.kind === "period");
		const scalePlace = (scaleFigure) => (scaleFigure - scaleList[0]) / (scaleList.at(-1) - scaleList[0]) * 100;
		drawnChart = {
			shownBuckets, extentRows, scalePlace, seriesKeys: isByCategory ? seriesKeys : seriesKeys.filter((seriesKey) => !hiddenKeys.has(seriesKey)),
			shownTotal: stretchTotal(shownBuckets), beforeTotals: beforeTotals || undefined
		};
		replaceChildren(scaleNode, ...scaleList.map(stepNode).reverse());
		replaceChildren(linesNode, ...scaleList.map((scaleFigure) => el("i", { class: scaleFigure === 0 && "zero", style: { "inset-block-end": `${roundPlace(scalePlace(scaleFigure))}%` } })));
		replaceChildren(marksNode, ...isTrend ? timeMarks(startDates.slice(firstShown, lastShown + 1), isDateOnly, stretchLength) : bucketRows.flatMap((bucketRow, bucketIndex) => bucketIndex % markStep === 0 ? [markNode(bucketIndex, bucketRows.length, rowName(bucketRow))] : []));
		replaceChildren(placeNode, CHART_FORMS[formName].draw({ ...drawnChart, chartLabel, formName, isLastUnfinished: isLastUnfinished && lastShown === wholeEnd, isStacked, rowName, figureNode, partRows: partRows.filter(isShown).map((partRow) => isTrend ? { ...partRow, rowTotal: stretchFigure(partRow, firstShown, lastShown) } : partRow), partKeys: partKeys.filter((partKey) => !hiddenKeys.has(partKey)) }));
		factNames.length > 0 && legendButtons.forEach((partButton, partIndex) => {
			const partFacts = factsOf(partRows[partIndex], partKeys[partIndex]);
			for (const factName of factNames) {
				const factFigure = partFacts[factName] ?? null;
				replaceChildren(partButton.parentNode.querySelector(`.part-fact.${factName}`), factFigure === null ? "–" : factName === "share" ? valueNode(factFigure, { kind: "percent" }) : figureNode(factFigure));
			}
		});
		if (endsNode) {
			const endRows = shownSources.map((sourceRow, sourceIndex) => ({ sourceRow, seriesKey: drawnChart.seriesKeys[sourceIndex], endExtent: extentRows[sourceIndex].findLast(Boolean) })).filter(({ endExtent }) => endExtent)
				.map((endRow) => ({ ...endRow, endPlace: scalePlace(endRow.endExtent[1]) })).sort((oneEnd, otherEnd) => otherEnd.endPlace - oneEnd.endPlace);
			endRows.forEach((endRow, endIndex) => { endRow.endPlace = Math.min(endRow.endPlace, endIndex === 0 ? 100 : endRows[endIndex - 1].endPlace - END_DISTANCE); });
			// what was moved below the plot comes back up, and moves the ones above it
			endRows.reduceRight((leastPlace, endRow) => {
				endRow.endPlace = Math.max(endRow.endPlace, leastPlace);
				return endRow.endPlace + END_DISTANCE;
			}, 0);
			replaceChildren(endsNode, ...endRows.map(({ sourceRow, seriesKey, endPlace }) => el("span", { style: { "inset-block-end": `${roundPlace(endPlace)}%` } }, el("i", { "data-series": seriesKey }), rowName(sourceRow))));
		}
		if (hasBefore) {
			const beforeKeys = formName === "lines" ? drawnChart.seriesKeys : ["before"], pathsNode = CHART_FORMS.lines.draw({ extentRows: beforeExtents, seriesKeys: beforeKeys, scalePlace, formName: "lines" });
			pathsNode.classList.add("time-before");
			placeNode.append(pathsNode);
		}
		placeNode.append(
			...shownLimits.map(({ name: limitName, value: limitFigure, state: limitState }) => el("chart-limit", { "data-state": limitState, class: scalePlace(limitFigure) > 90 && "under", style: { "inset-block-end": `${roundPlace(scalePlace(limitFigure))}%` } }, el("span", null, limitName && `${limitName} `, figureNode(limitFigure)))),
			...placedEvents.filter(({ bucketIndex: eventBucket }) => eventBucket >= firstShown && eventBucket <= lastShown)
				.map(({ eventData, bucketIndex: eventBucket, bucketPlace }) => el("chart-event", { "data-state": eventData.state, "data-bucket": eventBucket, style: { "inset-inline-start": `${roundPlace((bucketPlace - firstShown) / stretchRows.length * 100)}%` } }))
		);
		showPart(null);
		showBucket(pointedIndex);
		const greatestOf = (someRows, figureOf, isLeast = false) => someRows.map((someRow) => ({ someRow, rowFigure: figureOf(someRow) })).filter(({ rowFigure }) => rowFigure !== null)
			.reduce((bestSoFar, nextRow) => bestSoFar && (isLeast ? bestSoFar.rowFigure <= nextRow.rowFigure : bestSoFar.rowFigure >= nextRow.rowFigure) ? bestSoFar : nextRow, null);
		const namedParts = partRows.filter((partRow, partIndex) => !partRow.isRest && isShown(partRow, partIndex));
		const factRows = [
			namedParts.length > 1 && ["greatest-part", rowName, greatestOf(namedParts, (partRow) => isTrend ? stretchFigure(partRow, firstShown, lastShown) : partRow.rowTotal)],
			...!isPie && shownBuckets.length > 1 ? [["highest-bucket", bucketName, greatestOf(shownBuckets, wholeFigure)], ["lowest-bucket", bucketName, greatestOf(shownBuckets, wholeFigure, true)]] : []
		];
		replaceChildren(sentenceNode, ...factRows.map((factRow) => factRow && factRow[2] && el("span", { class: factRow[0] }, factRow[1](factRow[2].someRow), " ", figureNode(factRow[2].rowFigure))));
	};

	/** Tells every other chart of the page whose buckets are as long. */
	const tellOthers = (eventName, eventDetail) => {
		for (const otherPlace of isTrend ? placeNode.getRootNode().querySelectorAll("chart-plot, chart-disc") : []) {
			otherPlace === placeNode || otherPlace.dispatchEvent(new CustomEvent(eventName, { detail: { stretchLength, ...eventDetail } }));
		}
	};
	/** Points here, and at the same moment in the other charts. */
	const pointBucket = (bucketIndex) => {
		chosenEnds = null;
		headNode.removeAttribute("aria-live");
		showBucket(bucketIndex);
		tellOthers("chart-moment", { sharedMoment: drawnChart.shownBuckets[bucketIndex]?.rowId });
	};
	/** Marks the stretch from one end to the other, in any order. One bucket alone is only pointed at. */
	const chooseStretch = (startIndex, endIndex) => {
		if (startIndex === endIndex) {
			pointBucket(startIndex);
			return;
		}
		chosenEnds ?? pointBucket(-1);
		chosenEnds = [startIndex, endIndex];
		showBucket(Math.min(startIndex, endIndex), Math.max(startIndex, endIndex));
	};
	/** Draws the buckets from the first to the last alone. */
	const drawStretch = (firstIndex, lastIndex) => {
		showBucket(-1);
		firstShown = firstIndex;
		lastShown = lastIndex;
		wholeButton.hidden = firstShown === 0 && lastShown === wholeEnd;
		chartChoice.stretchEnds = wholeButton.hidden ? null : [bucketRows[firstShown].rowId, bucketRows[lastShown].rowId];
		showParts();
		restFills.forEach((fillRest) => fillRest());
	};
	/** Draws a stretch here and what the other charts have of it, or the whole time with no ends. */
	const drawEverywhere = (stretchEnds) => {
		pointBucket(-1);
		const [firstIndex, lastIndex] = stretchEnds ? stretchEnds.map((endIndex) => firstShown + endIndex).sort((firstEnd, secondEnd) => firstEnd - secondEnd) : [0, wholeEnd];
		drawStretch(firstIndex, lastIndex);
		tellOthers("chart-stretch", { sharedMoments: stretchEnds && bucketRows.slice(firstIndex, lastIndex + 1).map(({ rowId }) => rowId) });
	};
	const stopPointing = () => isPie ? showPart(null) : pointBucket(-1);
	const bucketAt = (pointerPlace) => {
		const { left: placeLeft, width: placeWidth } = placeNode.getBoundingClientRect(), { length: shownCount } = drawnChart.shownBuckets;
		return Math.max(0, Math.min(shownCount - 1, Math.floor((pointerPlace - placeLeft) / placeWidth * shownCount)));
	};
	const followPointer = ({ target: pointedNode, clientX: pointerPlace }) => {
		if (isPie) {
			showPart(pointedNode.dataset.series ?? null);
			return;
		}
		// between two rows the last one stays
		const nextIndex = isLying ? pointedNode.closest("tr")?.rowIndex ?? pointedIndex : bucketAt(pointerPlace);
		chosenEnds || nextIndex === pointedIndex || pointBucket(nextIndex);
	};
	/** The ends that each pressed pointer holds: a mouse holds both, a finger holds one. */
	const heldEnds = new Map();
	let heldListeners;
	const letGo = () => {
		heldEnds.clear();
		heldListeners?.abort();
	};
	const moveHeld = ({ pointerId, clientX: pointerPlace }) => {
		const pointerEnds = heldEnds.get(pointerId);
		if (pointerEnds) {
			pointerEnds[pointerEnds.length - 1] = bucketAt(pointerPlace);
			const [startIndex, endIndex] = [...heldEnds.values()].flat();
			endIndex === undefined || (startIndex === endIndex && !chosenEnds) || chooseStretch(startIndex, endIndex);
		}
	};
	const holdPointer = (pointerEvent) => {
		const { pointerId, pointerType, button: pressedButton, clientX: pointerPlace } = pointerEvent;
		if (!canStretch || pressedButton !== 0) {
			return;
		}
		if (heldEnds.size === 0) {
			// on the document, as a pointer that is held may leave the plot
			heldListeners = new AbortController();
			const { signal } = heldListeners;
			document.addEventListener("pointermove", moveHeld, { signal });
			document.addEventListener("pointercancel", letGo, { signal });
			document.addEventListener("pointerup", ({ pointerId: endedId, pointerType: endedType, target: endedNode }) => {
				if (chosenEnds) {
					letGo();
					drawEverywhere(chosenEnds);
					return;
				}
				heldEnds.delete(endedId);
				heldEnds.size === 0 && letGo();
				endedType === "touch" || placeNode.contains(endedNode) || stopPointing();
			}, { signal });
		}
		heldEnds.set(pointerId, pointerType === "touch" ? [bucketAt(pointerPlace)] : [bucketAt(pointerPlace), bucketAt(pointerPlace)]);
		moveHeld(pointerEvent);
	};
	const pointerListeners = (isPie || canPoint) && {
		onPointermove: followPointer, onPointercancel: stopPointing,
		onPointerdown(pointerEvent) {
			followPointer(pointerEvent);
			holdPointer(pointerEvent);
		},
		onPointerleave({ pointerType }) {
			// a finger hides what it points at, so the figures stay when it goes, until it touches something else
			pointerType === "touch" ? document.addEventListener("pointerdown", ({ target: touchedNode }) => placeNode.contains(touchedNode) || stopPointing(), { once: true }) : heldEnds.size > 0 || stopPointing();
		}
	};
	const keyListeners = canPoint && {
		tabindex: "0", role: "group", "aria-label": chartLabel, onBlur: stopPointing,
		onKeydown(keyEvent) {
			const lastIndex = drawnChart.shownBuckets.length - 1, hereIndex = chosenEnds?.[1] ?? pointedIndex, [backKey, nextKey] = isLying ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
			const nextIndex = { [backKey]: hereIndex === -1 ? lastIndex : Math.max(0, hereIndex - 1), [nextKey]: Math.min(lastIndex, hereIndex + 1), Enter: chosenEnds ? hereIndex : undefined, Home: 0, End: lastIndex, Escape: -1 }[keyEvent.key];
			// with a modifier the key is of the browser, and Escape with nothing pointed at is of the box around
			if (nextIndex === undefined || nextIndex === -1 && pointedIndex === -1 || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey) {
				return;
			}
			keyEvent.preventDefault();
			keyEvent.stopPropagation();
			if (keyEvent.key === "Enter") {
				drawEverywhere(chosenEnds);
			} else if (canStretch && keyEvent.shiftKey && hereIndex !== -1 && nextIndex !== -1) {
				chooseStretch(chosenEnds?.[0] ?? hereIndex, nextIndex);
			} else {
				pointBucket(nextIndex);
			}
		}
	};
	const headNode = (isTrend || isAdded || canPoint) && el("chart-head", { role: "status" }), sentenceNode = el("chart-sentence"), scaleNode = el("chart-scale", { "aria-hidden": "true" }), linesNode = el("chart-lines", { "aria-hidden": "true" }), marksNode = el("chart-marks", { "aria-hidden": "true" }), markStep = Math.ceil(bucketRows.length / MOST_MARKS);
	const wholeButton = el("button", { type: "button", class: "whole-time", onClick() {
		drawEverywhere(null);
		// the button is gone now, and the focus must not go with it
		(isPie ? legendButtons[0] : placeNode).focus({ preventScroll: true });
	} });
	const placeNode = el(isPie ? "chart-disc" : isLying ? "chart-rows" : "chart-plot", { class: formName, ...pointerListeners, ...keyListeners });
	/** Draws what `hiddenKeys` leaves, and remembers it. */
	const showHidden = () => {
		// a chart of nothing says nothing, so with the last one all come back
		hiddenKeys.size === partKeys.length && hiddenKeys.clear();
		legendButtons.forEach((partButton, partIndex) => {
			const isHidden = hiddenKeys.has(partKeys[partIndex]);
			hiddenIds[isHidden ? "add" : "delete"](partRows[partIndex].rowId);
			partButton.setAttribute("aria-pressed", String(!isHidden));
			partButton.parentNode.querySelector(".show-alone")?.classList.toggle("all", !isHidden && hiddenKeys.size === partKeys.length - 1);
		});
		showParts();
	};
	wholeButton.hidden = firstShown === 0 && lastShown === wholeEnd;
	isTrend && placeNode.addEventListener("chart-moment", ({ detail: { stretchLength: otherLength, sharedMoment } }) => {
		if (otherLength !== stretchLength) {
			return;
		}
		// a chart that only follows is not read aloud
		headNode.setAttribute("aria-live", "off");
		const sharedIndex = (placeByMoment.get(sharedMoment) ?? -1) - firstShown;
		showBucket(drawnChart.shownBuckets[sharedIndex] ? sharedIndex : -1);
	});
	isTrend && placeNode.addEventListener("chart-stretch", ({ detail: { stretchLength: otherLength, sharedMoments } }) => {
		const knownIndexes = sharedMoments ? sharedMoments.map((sharedMoment) => placeByMoment.get(sharedMoment)).filter((knownIndex) => knownIndex !== undefined) : [0, wholeEnd];
		if (otherLength === stretchLength && knownIndexes.length > 0) {
			headNode.setAttribute("aria-live", "off");
			drawStretch(knownIndexes[0], knownIndexes.at(-1));
		}
	});
	const legendButtons = isPie || sourceRows.length > 1 ? partRows.map((partRow, partIndex) => {
		const partKey = partKeys[partIndex], leavePart = () => showPart(null);
		return el("button", {
			type: "button", class: "show-part", "aria-pressed": "true", onPointerleave: leavePart, onBlur: leavePart,
			onPointerenter: ({ pointerType }) => pointerType === "touch" || showPart(partKey),
			onFocus: ({ currentTarget: focusedButton }) => focusedButton.matches(":focus-visible") && showPart(partKey),
			onClick() {
				hiddenKeys.delete(partKey) || hiddenKeys.add(partKey);
				showHidden();
			}
		}, el("i", { "data-series": partKey }), rowName(partRow), (isTrend || isAdded) && el("b"), isPie && el("small"));
	}) : [];
	const endsNode = formName === "lines" && sourceRows.length > 1 && sourceRows.length <= MOST_ENDS && el("chart-ends", { "aria-hidden": "true" });
	const headsNode = factNames.length > 0 && el("li", { class: "legend-heads", "aria-hidden": "true" }, el("span", { class: `part-fact ${isLatest ? "latest" : "total"}` }), ...factNames.map((factName) => el("span", { class: `part-fact ${factName}` })));
	const beforeNode = hasBefore && el("li", { class: "before-entry" });
	/** Keeps a source among the named ones, or lets it go. Past the limit the one that was pinned first goes. */
	const pinButton = (rowId, isPinned) => el("button", { type: "button", class: "pin-source", "aria-pressed": String(isPinned), onClick() {
		chartChoice.pinnedSources = isPinned ? pinnedSources.filter((pinnedId) => pinnedId !== rowId) : [...pinnedSources, rowId].slice(-mostNamed);
		drawAgain();
	} });
	const legendNode = (legendButtons.length > 0 || hasBefore) && el("chart-legend", { style: { "--lt-facts": factNames.length } }, el("ul", null, headsNode, ...legendButtons.map((partButton, partIndex) => el("li", null, partButton, ...factNames.map((factName) => el("span", { class: `part-fact ${factName}` })), partKeys.length > 1 && el("button", { type: "button", class: "show-alone", onClick({ currentTarget: aloneButton }) {
		const wasAlone = aloneButton.matches(".all");
		hiddenKeys.clear();
		wasAlone || partKeys.forEach((partKey, keyIndex) => keyIndex === partIndex || hiddenKeys.add(partKey));
		showHidden();
	} }), !blockData.isFixed && !isByCategory && pinnedSources.includes(partRows[partIndex].rowId) && pinButton(partRows[partIndex].rowId, true))), beforeNode));
	const restFills = [];
	/** What a rest is made of, built when a person opens it. */
	const restNode = (restRow) => {
		const { isRest, isAll, memberRows, rowCount } = restRow, canPin = !blockData.isFixed && restRow === sourceRows.at(-1);
		if (!isRest || memberRows.length === 0) {
			return null;
		}
		const listNode = el("ul"), noneNode = el("p", { class: "find-none", hidden: true }), findNode = memberRows.length > FEW_MEMBERS && el("input", { type: "search", onInput: () => fillList() });
		const fillList = () => {
			const findText = findNode ? findNode.value.trim().toLowerCase() : "", foundRows = findText ? memberRows.filter(({ shownName, rowId }) => String(shownName ?? rowId).toLowerCase().includes(findText)) : memberRows;
			// what the service left out has no name to be found by
			const uncounted = (findText ? foundRows.length : rowCount) - Math.min(foundRows.length, MOST_MEMBERS);
			noneNode.hidden = foundRows.length > 0;
			replaceChildren(listNode, ...[...foundRows.slice(0, MOST_MEMBERS), ...uncounted > 0 ? [{ isRest, rowCount: uncounted }] : []].map((memberRow) => {
				const memberFigure = memberRow.isRest ? null : isTrend ? stretchFigure(memberRow, firstShown, lastShown) : memberRow.rowTotal;
				return el("li", null, rowName(memberRow), memberFigure !== null && el("b", null, figureNode(memberFigure)), canPin && !memberRow.isRest && pinButton(memberRow.rowId, false));
			}));
		};
		restFills.push(() => listNode.firstChild && fillList());
		return el("details", { class: "rest-members", onToggle: () => listNode.firstChild || fillList() }, el("summary", null, rowName({ isRest, isAll, rowCount })), findNode && el("label", { class: "find-member" }, el("search-field", { "data-i": "search" }, findNode, clearNode(findNode))), listNode, noneNode);
	};
	showHidden();
	/** Points at the bucket of an ID here and in the other charts, with nothing read aloud. */
	const pointAgain = (rowId) => {
		showBucket(drawnChart.shownBuckets.findIndex((shownBucket) => shownBucket.rowId === rowId));
		headNode.setAttribute("aria-live", "off");
		tellOthers("chart-moment", { sharedMoment: drawnChart.shownBuckets[pointedIndex]?.rowId });
	};
	return { letGo, pointAgain, pointedRow: () => drawnChart.shownBuckets[pointedIndex]?.rowId, offeredWays, canShare: canShare && !isPie, isPart, shownWay: isPie ? "pie" : formName === "standing" ? isTrend ? "bars" : "columns" : isLying ? "bars" : formName, shownNodes: [
		isTrend ? el("chart-top", null, wholeButton, headNode) : headNode,
		// lying bars say their figures as a table does
		!isLying && sentenceNode,
		...isPie ? [el("chart-pie", null, placeNode, legendNode), restNode(partRows.at(-1))] : [
			isLying ? placeNode : el("chart-frame", null, scaleNode, linesNode, placeNode, endsNode, marksNode),
			restNode(bucketRows.at(-1)), legendNode, restNode(sourceRows.at(-1))
		]
	] };
}

/** The chart under the ways to look at it. What a service sent wrong stands in its place, and the blocks around it stay. */
export function chartNodes(givenData, blockPath, blockTools) {
	const chartChoice = CHOICE_BY_CHART.get(givenData.id) ?? { hiddenSources: new Set(), hiddenCategories: new Set(), pinnedSources: null, stretchEnds: null }, bodyNode = el("chart-body");
	if (givenData.id !== undefined && !CHOICE_BY_CHART.has(givenData.id)) {
		CHOICE_BY_CHART.set(givenData.id, chartChoice);
		CHOICE_BY_CHART.size > MOST_REMEMBERED && CHOICE_BY_CHART.delete(CHOICE_BY_CHART.keys().next().value);
	}
	let blockData = givenData, drawnNow;
	const askedShare = () => (chartChoice.isPartOfWhole ?? blockData.isPartOfWhole) === true;
	const waysNode = el("chart-ways", { role: "group", "aria-label": givenData.label, "mlt-input": blockTools.chartCommand, onClick({ target: pressedNode }) {
		const pressedWay = pressedNode.closest("button")?.dataset.way;
		pressedWay && (pressedWay === "share" ? chooseWay(drawnNow.shownWay, !askedShare()) : chooseWay(pressedWay, askedShare()));
	} });
	const showDrawn = () => {
		try {
			drawnNow = drawnChoice(blockData, chartChoice, () => bodyNode.mltUpdate(blockData));
		} catch (chartError) {
			drawnNow = { offeredWays: [], shownNodes: [el("p", { role: "alert" }, chartError.message)] };
		}
		const { offeredWays, canShare, isPart, shownWay, shownNodes } = drawnNow, wayNames = offeredWays.length > 1 || canShare ? [...offeredWays, "share"] : [];
		replaceChildren(bodyNode, ...shownNodes);
		// the buttons stay where the ways do, and the focus with them
		if ([...waysNode.children].map(({ dataset }) => dataset.way).join() !== wayNames.join()) {
			replaceChildren(waysNode, ...wayNames.map((wayName) => el("button", { type: "button", "data-way": wayName })));
		}
		for (const wayButton of waysNode.children) {
			const { way: wayName } = wayButton.dataset;
			wayButton.setAttribute("aria-pressed", String(wayName === "share" ? isPart === true : wayName === shownWay));
			wayButton.hidden = wayName === "share" && !canShare;
		}
	};
	/** A way that is chosen by a person or from outside is told on the bus, once. */
	const chooseWay = (wayName, isShare) => {
		if (wayName === drawnNow.shownWay && isShare === (drawnNow.isPart === true)) {
			return undefined;
		}
		Object.assign(chartChoice, { drawAs: wayName, isPartOfWhole: isShare });
		showDrawn();
		return !blockTools.chartCommand || raiseState(waysNode, { chart: blockPath, drawAs: wayName, isPartOfWhole: isShare });
	};
	waysNode.mltInput = ({ chart: askedPath, drawAs: askedWay = drawnNow.shownWay, isPartOfWhole: isShareAsked = askedShare() }) => askedPath === blockPath && drawnNow.offeredWays.includes(askedWay) ? chooseWay(askedWay, isShareAsked) : undefined;
	/** Draws newer figures in the same place. What is pointed at, opened, scrolled or has the focus stays so. */
	bodyNode.mltUpdate = (nextData) => {
		const pointedRow = drawnNow.pointedRow?.(), openList = [...bodyNode.querySelectorAll("details")].map(({ open: isOpen }) => isOpen), { scrollTop: tableTop, scrollLeft: tableLeft } = bodyNode.querySelector("bars-table") ?? {}, findTexts = [...bodyNode.querySelectorAll("details input")].map(({ value: findText }) => findText);
		const { activeElement: focusedNode } = bodyNode.getRootNode(), isInside = bodyNode.contains(focusedNode);
		const seriesOf = (partNode) => partNode?.querySelector("[data-series]")?.dataset.series, focusedPart = isInside ? seriesOf(focusedNode.closest("li")) : undefined, focusedPath = isInside && [focusedNode.localName, ...focusedNode.classList[0] ? [CSS.escape(focusedNode.classList[0])] : []].join(".");
		drawnNow.letGo?.();
		blockData = nextData;
		nextData.label && waysNode.setAttribute("aria-label", nextData.label);
		showDrawn();
		pointedRow === undefined || drawnNow.pointAgain?.(pointedRow);
		bodyNode.querySelectorAll("details").forEach((detailNode, detailIndex) => { detailNode.open = openList[detailIndex] === true; });
		bodyNode.querySelectorAll("details input").forEach((findNode, findIndex) => {
			if (findTexts[findIndex]) {
				findNode.value = findTexts[findIndex];
				findNode.dispatchEvent(new Event("input", { bubbles: true }));
			}
		});
		tableTop === undefined || bodyNode.querySelector("bars-table")?.scrollTo(tableLeft, tableTop);
		isInside && ([...bodyNode.querySelectorAll(focusedPath)].find((nextNode) => seriesOf(nextNode.closest("li")) === focusedPart) ?? bodyNode.querySelector("summary, .show-part, [tabindex]"))?.focus({ preventScroll: true });
	};
	showDrawn();
	return [!givenData.isFixed && waysNode, bodyNode];
}
