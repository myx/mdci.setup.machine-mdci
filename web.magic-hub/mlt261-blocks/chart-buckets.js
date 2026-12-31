// Brings what a service sent into the buckets of a chart: figures taken at uneven moments, and groups in an order of their own. See docs/charts.md.

import { el } from "../mlt261/markup.js";
import { dayNames, momentDate, valueNode } from "../mlt261/values.js";

export const LENGTH_SECONDS = { minute: 60, hour: 3600 };

const MOST_BUCKETS = 5000;

/** Equal buckets in place of the moments at which figures were taken. A figure holds until the next one is taken, and each bucket has the average by that time, or a gap where none held. */
function evenFigures({ measure: { addsUp: addsWhen }, moments: takenMoments, takenUntil, eachLasts: stretchLength, sources: sourceList, leftOut: leftOutData, overallValues, isLastUnfinished }) {
	const bucketTime = 1000 * (LENGTH_SECONDS[stretchLength] ?? stretchLength), takenTimes = takenMoments.map((takenMoment) => momentDate(takenMoment).getTime()), endTime = takenUntil === undefined ? NaN : momentDate(takenUntil).getTime();
	if (addsWhen === "always") {
		throw new TypeError("Uneven moments are for a measure that is not added over time");
	}
	if ([...sourceList, leftOutData?.sources].some((sentSource) => sentSource?.counts)) {
		throw new TypeError("Uneven moments have no counts, as a figure counts by the time it held");
	}
	// where a day begins only the service knows, by the time zone of the person
	if (!(bucketTime > 0)) {
		throw new TypeError(`Uneven moments go into buckets of minute, hour or a number of seconds, not ${stretchLength}`);
	}
	if (!takenTimes.every((takenTime, takenIndex) => takenIndex === 0 ? !Number.isNaN(takenTime) : takenTime > takenTimes[takenIndex - 1])) {
		throw new RangeError("Uneven moments stand from the first to the last");
	}
	if (!(endTime >= takenTimes.at(-1))) {
		throw new RangeError("Uneven moments need takenUntil, not before the last one");
	}
	// an hour begins with the clock of the person, also where the zone is half an hour off
	const zoneShift = -60000 * new Date(takenTimes[0]).getTimezoneOffset(), startTime = Math.floor((takenTimes[0] + zoneShift) / bucketTime) * bucketTime - zoneShift, bucketCount = Math.max(1, Math.ceil((endTime - startTime) / bucketTime));
	if (bucketCount > MOST_BUCKETS) {
		throw new RangeError(`${bucketCount} buckets are too many, ${MOST_BUCKETS} at most`);
	}
	const evenList = (figureList, ownerName) => {
		if (figureList.length !== takenTimes.length) {
			throw new RangeError(`${ownerName} has ${figureList.length} values for ${takenTimes.length} moments`);
		}
		const heldSums = Array(bucketCount).fill(0), heldTimes = Array(bucketCount).fill(0);
		figureList.forEach((oneFigure, takenIndex) => {
			const untilTime = takenTimes[takenIndex + 1] ?? endTime;
			let fromTime = takenTimes[takenIndex];
			while (oneFigure !== null && fromTime < untilTime) {
				const bucketIndex = Math.floor((fromTime - startTime) / bucketTime), heldUntil = Math.min(untilTime, startTime + (bucketIndex + 1) * bucketTime);
				heldSums[bucketIndex] += oneFigure * (heldUntil - fromTime);
				heldTimes[bucketIndex] += heldUntil - fromTime;
				fromTime = heldUntil;
			}
		});
		return heldSums.map((heldSum, bucketIndex) => heldTimes[bucketIndex] > 0 ? heldSum / heldTimes[bucketIndex] : null);
	};
	return {
		// written as a service writes them, so charts of the same time find each other's moments
		moments: Array.from({ length: bucketCount }, (emptySlot, bucketIndex) => new Date(startTime + bucketIndex * bucketTime).toISOString().replace(".000Z", "Z")),
		sources: sourceList.map((sentSource) => ({ ...sentSource, values: evenList(sentSource.values, sentSource.id) })),
		overallValues: overallValues && evenList(overallValues, "overallValues"),
		leftOut: leftOutData?.sources?.values ? { ...leftOutData, sources: { ...leftOutData.sources, values: evenList(leftOutData.sources.values, "leftOut.sources") } } : leftOutData,
		isLastUnfinished: isLastUnfinished ?? startTime + bucketCount * bucketTime > endTime
	};
}

/** The groups that have an order of their own: the hours of a day, the days of a week from Monday, or ranges of equal width, the last one open. */
function orderedGroups(groupKind, groupCount) {
	if (groupKind === "weekdays") {
		return dayNames().map((dayName, dayIndex) => ({ id: dayIndex + 1, name: dayName }));
	}
	const nameOf = (...valueAndField) => el("span", null, valueNode(...valueAndField)).textContent;
	if (groupKind === "hours") {
		const hourName = (hourNumber) => nameOf(`${String(hourNumber % 24).padStart(2, "0")}:00`, { kind: "clock" });
		return Array.from({ length: 24 }, (emptySlot, hourNumber) => ({ id: hourNumber, name: hourName(hourNumber), endName: hourName(hourNumber + 1) }));
	}
	if (typeof groupKind !== "object") {
		throw new TypeError(`categories is a list, hours, weekdays or ranges, not ${groupKind}`);
	}
	const { startsAt: firstEdge, eachSpans: rangeWidth, ...edgeField } = groupKind;
	if (!Number.isFinite(firstEdge) || !(rangeWidth > 0)) {
		throw new TypeError("Ranges need startsAt, and eachSpans above zero");
	}
	return Array.from({ length: groupCount }, (emptySlot, rangeIndex) => {
		const lowEdge = firstEdge + rangeIndex * rangeWidth, rangeField = { kind: "number", ...edgeField };
		if (rangeIndex === groupCount - 1) {
			return { id: lowEdge, name: `≥ ${nameOf(lowEdge, rangeField)}`, isOpen: true };
		}
		const plainField = { ...rangeField, unit: undefined }, startName = nameOf(lowEdge, plainField), endName = nameOf(lowEdge + rangeWidth, rangeField);
		return { id: lowEdge, name: `${startName} – ${endName}`, shortName: `${startName} – ${nameOf(lowEdge + rangeWidth, plainField)}`, startName, endName };
	});
}

/** What a stretch of groups is called, from the start of the first to the end of the last. */
export const groupSpan = ({ name: firstName, startName = firstName }, { name: lastName, endName = lastName, isOpen }) => isOpen ? `≥ ${startName}` : `${startName} – ${endName}`;

/** The data of a stretch of groups alone, by the IDs of its ends, or undefined where one is not there. With the last one before the first it goes round the end. */
export function cutGroups(blockData, stretchEnds) {
	const { categories: groupList, sources: sourceList, leftOut: leftOutData, overallValues } = blockData, [firstIndex, lastIndex] = stretchEnds.map((endId) => groupList.findIndex(({ id: groupId }) => groupId === endId));
	if (firstIndex === -1 || lastIndex === -1) {
		return undefined;
	}
	// a list of another length is left as it is, so that it is found wrong
	const cutList = (givenList) => givenList?.length !== groupList.length ? givenList : firstIndex <= lastIndex ? givenList.slice(firstIndex, lastIndex + 1) : [...givenList.slice(firstIndex), ...givenList.slice(0, lastIndex + 1)];
	// how many different things a stretch has is known to nobody here
	const cutSource = (sentSource) => ({ ...sentSource, values: cutList(sentSource.values), counts: cutList(sentSource.counts), total: undefined });
	return { ...blockData, categories: cutList(groupList), sources: sourceList.map(cutSource), overallValues: cutList(overallValues), overallTotal: undefined, leftOut: leftOutData?.sources ? { ...leftOutData, sources: cutSource(leftOutData.sources) } : leftOutData };
}

/** The data of a chart with equal buckets and with a list of groups, whatever way the service sent them. */
export function readyBuckets(blockData) {
	const { isUneven, categories: groupKind, categoryOrder, drawAs, sources: sourceList, compareWith } = blockData, isOrdered = groupKind !== undefined && !Array.isArray(groupKind);
	if (isOrdered && categoryOrder === "greatestFirst") {
		throw new TypeError("hours, weekdays and ranges keep their order");
	}
	return {
		...blockData,
		...isUneven && evenFigures(blockData),
		...isOrdered && { categories: orderedGroups(groupKind, sourceList[0]?.values.length ?? 0), drawAs: drawAs ?? "columns" },
		...compareWith?.isUneven && { compareWith: { ...compareWith, ...evenFigures({ measure: blockData.measure, eachLasts: blockData.eachLasts, ...compareWith }) } }
	};
}
