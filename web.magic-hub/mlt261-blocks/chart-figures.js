// The arithmetic of a chart, with no drawing: who is named, what stands in the rest, and what may be added. See docs/charts.md.

/** What is not known adds nothing, and with nothing known there is no sum. */
export const addFigures = (figureList) => figureList.reduce((figureSum, oneFigure) => oneFigure === null ? figureSum : (figureSum ?? 0) + oneFigure, null);

/** One average of several, each weighed by how many it counts. */
export function averageFigures(figureList, countList) {
	const countSum = figureList.reduce((sumSoFar, oneFigure, figureIndex) => oneFigure === null ? sumSoFar : sumSoFar + countList[figureIndex], 0);
	return countSum > 0 ? figureList.reduce((figureSum, oneFigure, figureIndex) => oneFigure === null ? figureSum : figureSum + oneFigure * countList[figureIndex], 0) / countSum : null;
}

/** A source below one part in so many of the greatest one, or of the whole, cannot be seen. */
const SMALLEST_PART = 25;

/** So many steps of one palette can be told apart. */
export const MOST_STEPS = 7;

/** The first rows by rank, or as given with no `rankOf`. All others, and `leftOutRow` of the service, become one rest at the end. With `pinnedIds` those rows are named first, and the small ones never. */
function foldRows(givenRows, leftOutRow, rowLimit, rankOf, isAdded, totalOf, { pinnedIds, isAgainstWhole } = {}) {
	// a source with nothing to show takes no name from another. For a measure that is never added, 0 is something, such as no errors
	const filledRows = pinnedIds && rowLimit < Infinity ? givenRows.filter(({ rowId, figures }) => pinnedIds.has(rowId) || figures.some((oneFigure) => isAdded ? oneFigure : oneFigure !== null)) : givenRows;
	const totalRows = (filledRows.length > 0 ? filledRows : givenRows).map((givenRow) => ({ ...givenRow, rowTotal: totalOf(givenRow) }));
	const orderedRows = rankOf ? totalRows.map((totalRow) => ({ totalRow, rankFigure: rankOf(totalRow) ?? -Infinity })).sort((oneRank, otherRank) => oneRank.rankFigure === otherRank.rankFigure ? 0 : otherRank.rankFigure - oneRank.rankFigure).map(({ totalRow }) => totalRow) : totalRows;
	const rowSizes = totalRows.map(({ rowTotal }) => Math.abs(rowTotal ?? 0)), seenAgainst = !pinnedIds || !isAdded || rowLimit === Infinity ? 0 : isAgainstWhole ? addFigures([...rowSizes, Math.abs((leftOutRow && totalOf(leftOutRow)) ?? 0)]) : rowSizes.reduce((greatestSize, rowSize) => Math.max(greatestSize, rowSize), 0);
	const smallRows = new Set(orderedRows.filter(({ rowTotal }) => rowTotal !== null && Math.abs(rowTotal) * SMALLEST_PART < seenAgainst));
	// one small row alone would only change its name for another
	smallRows.size === 1 && smallRows.clear();
	const namedRows = new Set(orderedRows.filter(({ rowId }) => pinnedIds?.has(rowId)).slice(0, rowLimit));
	for (const orderedRow of orderedRows) {
		namedRows.size < rowLimit && !smallRows.has(orderedRow) && namedRows.add(orderedRow);
	}
	const shownRows = orderedRows.filter((orderedRow) => namedRows.has(orderedRow)), memberRows = orderedRows.filter((orderedRow) => !namedRows.has(orderedRow)), leftOutCount = leftOutRow?.count ?? 0;
	if (memberRows.length + leftOutCount === 0) {
		return orderedRows;
	}
	const addedRows = leftOutRow ? [...memberRows, leftOutRow] : memberRows;
	const restRow = {
		isRest: true, isAll: shownRows.length === 0, rowCount: memberRows.length + leftOutCount, leftOutCount, memberRows, givenTotal: memberRows.length === 0 ? leftOutRow.givenTotal : undefined,
		figures: addedRows[0].figures.map((emptySlot, figureIndex) => {
			const joinedFigures = addedRows.map(({ figures }) => figures[figureIndex]);
			return isAdded ? addFigures(joinedFigures) : addedRows[0].counts ? averageFigures(joinedFigures, addedRows.map(({ counts }) => counts[figureIndex])) : memberRows.length === 0 ? joinedFigures[0] : null;
		}),
		counts: addedRows[0].counts?.map((emptySlot, figureIndex) => addFigures(addedRows.map(({ counts }) => counts[figureIndex])))
	};
	return [...shownRows, { ...restRow, rowTotal: totalOf(restRow) }];
}

/** The rows of a chart by source and by bucket. `null` is not known. Data that does not fit is an error. */
export function chartFigures({ measure: { addsUp: addsWhen }, moments: momentList, categories: categoryList, categoryOrder = "asGiven", sources: sourceList, leftOut: { sources: leftOutSources, categories: leftOutCategories } = {}, overallValues, overallTotal, maxNamed: rowLimit = 9, pinnedSources: pinnedList = [], smallAgainst = "greatest", rankBy: rankName, palette: paletteName }) {
	const isTrend = momentList !== undefined, isAdded = addsWhen !== "never", isAddedAcross = addsWhen === "always" || (isAdded && !isTrend);
	if (isTrend === (categoryList !== undefined)) {
		throw new TypeError("A chart has moments or categories, and never both");
	}
	if (!["always", "notOverTime", "never"].includes(addsWhen)) {
		throw new TypeError(`The addsUp of a measure is always, notOverTime or never, not ${addsWhen}`);
	}
	if (![undefined, ...isAddedAcross ? ["sum"] : [], ...isTrend ? ["latest"] : []].includes(rankName)) {
		throw new TypeError(`This chart has no rankBy ${rankName}`);
	}
	if (!["asGiven", "greatestFirst"].includes(categoryOrder)) {
		throw new TypeError(`The categoryOrder is asGiven or greatestFirst, not ${categoryOrder}`);
	}
	if (![undefined, "scale", "split", "states"].includes(paletteName)) {
		throw new TypeError(`The palette of a chart is scale, split or states, not ${paletteName}`);
	}
	if (paletteName && paletteName !== "states" && sourceList.length > MOST_STEPS) {
		throw new RangeError(`A palette ${paletteName} has ${MOST_STEPS} steps at most, not ${sourceList.length}`);
	}
	const isCounted = [...sourceList, leftOutSources].some((sentSource) => sentSource?.counts), hasTotals = overallTotal !== undefined || [...sourceList, leftOutSources].some((sentSource) => sentSource?.total !== undefined);
	if (isAdded && (isCounted || hasTotals)) {
		throw new TypeError("counts, total and overallTotal are for a measure that never adds up");
	}
	if (isCounted && hasTotals) {
		throw new TypeError("A chart has counts or totals, and never both");
	}
	if (leftOutCategories && (isTrend || ((isAdded || isCounted) && leftOutCategories.values.length !== sourceList.length))) {
		throw new RangeError("leftOut.categories is for a chart of categories, with one value for each source");
	}
	const bucketHeads = isTrend ? momentList.map((bucketMoment) => ({ rowId: bucketMoment })) : categoryList.map(({ id: categoryId, name: categoryName, shortName, state: categoryState = paletteName === "states" ? categoryId : undefined }) => ({ rowId: categoryId, shownName: categoryName, shortName, sourceState: categoryState }));
	/** The figures a service sent for each bucket. They stand by place, so one missing would move all others. */
	const checkedFigures = (figureList, ownerName) => {
		if (figureList.length !== bucketHeads.length) {
			throw new RangeError(`${ownerName} has ${figureList.length} values for ${bucketHeads.length} buckets`);
		}
		return figureList;
	};
	/** How many stand behind each figure, and none behind one that is not known. */
	const checkedCounts = (countList, figureList, ownerName) => {
		if (!countList) {
			throw new RangeError(`${ownerName} has no counts`);
		}
		return figureList.map((oneFigure, figureIndex) => {
			if (oneFigure !== null && !(Number.isFinite(countList[figureIndex]) && countList[figureIndex] >= 0)) {
				throw new RangeError(`counts of ${ownerName} lacks the count of a known value`);
			}
			return oneFigure === null ? 0 : countList[figureIndex];
		});
	};
	const sourceFigures = sourceList.map(({ id: sourceId, values: figureList }) => checkedFigures(figureList, sourceId));
	(isAdded || isCounted ? leftOutSources : leftOutSources?.values) && sourceFigures.push(checkedFigures(leftOutSources.values, "leftOut.sources"));
	overallValues && checkedFigures(overallValues, "overallValues");
	const sourceCounts = isCounted && [...sourceList, ...leftOutSources ? [{ ...leftOutSources, id: "leftOut.sources" }] : []].map(({ id: sourceId, counts: countList }, sourceIndex) => checkedCounts(countList && checkedFigures(countList, `counts of ${sourceId}`), sourceFigures[sourceIndex], sourceId));
	const leftOutFigures = leftOutCategories && (isAdded || isCounted ? [...leftOutCategories.values, ...leftOutSources ? [leftOutSources.inLeftOutCategories ?? null] : []] : sourceFigures.map(() => null));
	const bucketRows = foldRows(
		bucketHeads.map((bucketHead, bucketIndex) => ({ ...bucketHead, figures: sourceFigures.map((figureList) => figureList[bucketIndex]), counts: sourceCounts ? sourceCounts.map((countList) => countList[bucketIndex]) : undefined, overallFigure: overallValues?.[bucketIndex] ?? null })),
		leftOutCategories && { count: leftOutCategories.count, figures: leftOutFigures, counts: isCounted ? checkedCounts(leftOutCategories.counts, leftOutFigures, "leftOut.categories") : undefined },
		categoryOrder === "greatestFirst" ? rowLimit : Infinity,
		categoryOrder === "greatestFirst" && (({ figures, rowTotal }) => rowTotal ?? (!isAdded && sourceList.length === 1 ? figures[0] : null)),
		isAdded, ({ figures, counts, overallFigure = null }) => isAdded ? addFigures(figures) : overallFigure ?? (counts ? averageFigures(figures, counts) : null)
	);
	const foldedFigures = (sourceIndex) => bucketRows.map(({ figures }) => figures[sourceIndex]), foldedCounts = (sourceIndex) => isCounted ? bucketRows.map(({ counts }) => counts[sourceIndex]) : undefined;
	const totalOf = ({ figures, counts, givenTotal = null }) => isAddedAcross ? addFigures(figures) : isAdded ? figures.at(-1) ?? null : counts ? averageFigures(figures, counts) : givenTotal;
	const sourceRows = foldRows(
		sourceList.map(({ id: sourceId, name: sourceName, state: sourceState = paletteName === "states" ? sourceId : undefined, total: givenTotal }, sourceIndex) => ({ rowId: sourceId, shownName: sourceName, sourceState, givenTotal, figures: foldedFigures(sourceIndex), counts: foldedCounts(sourceIndex) })),
		leftOutSources && { count: leftOutSources.count, givenTotal: leftOutSources.total, figures: isAdded || leftOutSources.values ? foldedFigures(sourceList.length) : bucketRows.map(() => null), counts: foldedCounts(sourceList.length) },
		// steps have an order of their own, so none is ranked, folded or left out
		paletteName ? Infinity : rowLimit,
		!paletteName && (({ figures, rowTotal }) => isTrend && (rankName === "latest" || !isAddedAcross) ? figures.at(-1) : rowTotal ?? (!isAdded && figures.length === 1 ? figures[0] : null)),
		isAdded, totalOf, { pinnedIds: new Set(pinnedList), isAgainstWhole: smallAgainst === "whole" }
	);
	return { chartType: isTrend ? "trend" : "distribution", sourceRows, bucketRows, grandTotal: totalOf({ figures: bucketRows.map(({ rowTotal }) => rowTotal), counts: isCounted ? bucketRows.map(({ counts }) => addFigures(counts)) : undefined, givenTotal: overallTotal }) };
}
