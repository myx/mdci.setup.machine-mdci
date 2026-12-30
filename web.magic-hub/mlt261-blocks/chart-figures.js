// The arithmetic of a chart, with no drawing: who is named, what stands in the rest, and what may be added. See docs/charts.md.

/** What is not known adds nothing, and with nothing known there is no sum. */
export const addFigures = (figureList) => figureList.reduce((figureSum, oneFigure) => oneFigure === null ? figureSum : (figureSum ?? 0) + oneFigure, null);

/** A source below one part in so many of the greatest one, or of the whole, cannot be seen. */
const SMALLEST_PART = 25;

/** The first rows by rank, or as given with no `rankOf`. All others, and `leftOutRow` of the service, become one rest at the end. With `pinnedIds` those rows are named first, and the small ones never. */
function foldRows(givenRows, leftOutRow, rowLimit, rankOf, isAdded, totalOf, { pinnedIds, isAgainstWhole } = {}) {
	const totalRows = givenRows.map((givenRow) => ({ ...givenRow, rowTotal: totalOf(givenRow) }));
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
	const restRow = { isRest: true, isAll: shownRows.length === 0, rowCount: memberRows.length + leftOutCount, leftOutCount, memberRows, figures: addedRows[0].figures.map((emptySlot, figureIndex) => isAdded ? addFigures(addedRows.map(({ figures }) => figures[figureIndex])) : null) };
	return [...shownRows, { ...restRow, rowTotal: totalOf(restRow) }];
}

/** The rows of a chart by source and by bucket. `null` is not known. Data that does not fit is an error. */
export function chartFigures({ measure: { addsUp: addsWhen }, moments: momentList, categories: categoryList, categoryOrder = "asGiven", sources: sourceList, leftOut: { sources: leftOutSources, categories: leftOutCategories } = {}, overallValues, maxNamed: rowLimit = 9, pinnedSources: pinnedList = [], smallAgainst = "greatest", rankBy: rankName }) {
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
	if (leftOutCategories && (isTrend || (isAdded && leftOutCategories.values.length !== sourceList.length))) {
		throw new RangeError("leftOut.categories is for a chart of categories, with one value for each source");
	}
	const bucketHeads = isTrend ? momentList.map((bucketMoment) => ({ rowId: bucketMoment })) : categoryList.map(({ id: categoryId, name: categoryName }) => ({ rowId: categoryId, shownName: categoryName }));
	/** The figures a service sent for each bucket. They stand by place, so one missing would move all others. */
	const checkedFigures = (figureList, ownerName) => {
		if (figureList.length !== bucketHeads.length) {
			throw new RangeError(`${ownerName} has ${figureList.length} values for ${bucketHeads.length} buckets`);
		}
		return figureList;
	};
	const sourceFigures = sourceList.map(({ id: sourceId, values: figureList }) => checkedFigures(figureList, sourceId));
	leftOutSources && isAdded && sourceFigures.push(checkedFigures(leftOutSources.values, "leftOut.sources"));
	overallValues && checkedFigures(overallValues, "overallValues");
	const bucketRows = foldRows(
		bucketHeads.map((bucketHead, bucketIndex) => ({ ...bucketHead, figures: sourceFigures.map((figureList) => figureList[bucketIndex]), overallFigure: overallValues?.[bucketIndex] ?? null })),
		leftOutCategories && { count: leftOutCategories.count, figures: isAdded ? [...leftOutCategories.values, ...leftOutSources ? [leftOutSources.inLeftOutCategories ?? null] : []] : sourceFigures.map(() => null) },
		categoryOrder === "greatestFirst" ? rowLimit : Infinity,
		categoryOrder === "greatestFirst" && (({ figures, rowTotal }) => rowTotal ?? (!isAdded && figures.length === 1 ? figures[0] : null)),
		isAdded, ({ figures, overallFigure = null }) => isAdded ? addFigures(figures) : overallFigure
	);
	const foldedFigures = (sourceIndex) => bucketRows.map(({ figures }) => figures[sourceIndex]), totalOf = (figureList) => isAddedAcross ? addFigures(figureList) : isAdded ? figureList.at(-1) ?? null : null;
	const sourceRows = foldRows(
		sourceList.map(({ id: sourceId, name: sourceName, state: sourceState }, sourceIndex) => ({ rowId: sourceId, shownName: sourceName, sourceState, figures: foldedFigures(sourceIndex) })),
		leftOutSources && { count: leftOutSources.count, figures: isAdded ? foldedFigures(sourceList.length) : bucketRows.map(() => null) },
		rowLimit,
		({ figures, rowTotal }) => isTrend && (rankName === "latest" || !isAddedAcross) ? figures.at(-1) : rowTotal ?? (!isAdded && figures.length === 1 ? figures[0] : null),
		isAdded, ({ figures }) => totalOf(figures), { pinnedIds: new Set(pinnedList), isAgainstWhole: smallAgainst === "whole" }
	);
	return { chartType: isTrend ? "trend" : "distribution", sourceRows, bucketRows, grandTotal: totalOf(bucketRows.map(({ rowTotal }) => rowTotal)) };
}
