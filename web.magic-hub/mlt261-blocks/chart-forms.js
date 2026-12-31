// The forms of a chart. Each takes what `chartNodes` prepared, and gives the marks alone. See docs/charts.md.

import { el } from "../mlt261/markup.js";

const SVG_SPACE = "http://www.w3.org/2000/svg";
/** A row of more buckets is drawn from some of them: of so many columns of the plot, each the least, the greatest and a gap. */
const MOST_POINTS = 1500, PLOT_COLUMNS = 500;

export const roundPlace = (placeNumber) => Number(placeNumber.toFixed(4));

export function svgNode(tagName, nodeAttributes, ...innerNodes) {
	const madeNode = document.createElementNS(SVG_SPACE, tagName);
	for (const [attributeName, attributeValue] of Object.entries(nodeAttributes)) {
		attributeValue && madeNode.setAttribute(attributeName, attributeValue);
	}
	madeNode.append(...innerNodes);
	return madeNode;
}

/** The parts of one bar, from zero away. The last one on each side has the round end. */
const partNodes = ({ extentRows, seriesKeys, scalePlace }, bucketIndex, startStyle, sizeStyle) => {
	const partExtents = extentRows.map((sourceExtents) => sourceExtents[bucketIndex]), [upEnd, downEnd] = [Math.max, Math.min].map((outerOf) => partExtents.reduce((outerSoFar, oneExtent) => oneExtent ? outerOf(outerSoFar, oneExtent[1]) : outerSoFar, 0));
	return partExtents.map((oneExtent, sourceIndex) => {
		const [partStart, partEnd] = oneExtent ?? [0, 0], [lowPlace, highPlace] = [Math.min(partStart, partEnd), Math.max(partStart, partEnd)].map(scalePlace), isBelow = partEnd < partStart;
		return partStart !== partEnd && el("i", {
			"data-series": seriesKeys[sourceIndex], class: [isBelow && "below", partEnd === (isBelow ? downEnd : upEnd) && "outer"].filter(Boolean).join(" "),
			style: { [startStyle]: `${roundPlace(lowPlace)}%`, [sizeStyle]: `${roundPlace(highPlace - lowPlace)}%` }
		});
	});
};

/** The outline of one row, `{ placeAcross, placeStart, placeEnd }` for each bucket, or null where it breaks. */
function pathText(placeList, isArea) {
	const partTexts = [], halfWidth = 25 / placeList.length;
	let placeRun = [];
	for (const onePlace of [...placeList, null]) {
		if (onePlace) {
			placeRun.push(onePlace);
			continue;
		}
		if (placeRun.length > 0) {
			// an area of one bucket alone gets a width of its own, and a line of one is closed, so that it is drawn as a dot
			const areaRun = placeRun.length === 1 && isArea ? [-halfWidth, halfWidth].map((sideStep) => ({ ...placeRun[0], placeAcross: placeRun[0].placeAcross + sideStep })) : placeRun;
			const outlineText = [...areaRun.map(({ placeAcross, placeEnd }) => [placeAcross, placeEnd]), ...isArea ? areaRun.map(({ placeAcross, placeStart }) => [placeAcross, placeStart]).reverse() : []]
				.map(([placeAcross, placeUp]) => `${roundPlace(placeAcross)} ${roundPlace(100 - placeUp)}`).join("L");
			partTexts.push(`M${outlineText}${isArea || placeRun.length === 1 ? "Z" : ""}`);
		}
		placeRun = [];
	}
	return partTexts.join("");
}

const standingBars = (drawnChart) => drawnChart.shownBuckets.map(({ figures }, bucketIndex) => el("chart-bucket", {
	class: figures.every((oneFigure) => oneFigure === null) ? "unknown" : drawnChart.isLastUnfinished && bucketIndex === drawnChart.shownBuckets.length - 1 && "unfinished"
}, ...partNodes(drawnChart, bucketIndex, "inset-block-end", "block-size")));

/** The buckets to draw some rows from, in their order. The first one and the last two always stay. */
function keptBuckets(extentRows) {
	const { length: bucketCount } = extentRows[0];
	if (bucketCount <= MOST_POINTS) {
		return [...extentRows[0].keys()];
	}
	const keptIndexes = new Set([0, bucketCount - 2, bucketCount - 1]);
	for (const sourceExtents of extentRows) {
		let columnIndex = -1, leastIndex, greatestIndex;
		sourceExtents.forEach((oneExtent, bucketIndex) => {
			const nextColumn = Math.floor(bucketIndex / bucketCount * PLOT_COLUMNS);
			if (nextColumn !== columnIndex) {
				[leastIndex, greatestIndex].forEach((keptIndex) => keptIndex === undefined || keptIndexes.add(keptIndex));
				columnIndex = nextColumn;
				leastIndex = greatestIndex = undefined;
			}
			if (!oneExtent) {
				keptIndexes.add(bucketIndex);
				return;
			}
			leastIndex = leastIndex === undefined || oneExtent[1] < sourceExtents[leastIndex][1] ? bucketIndex : leastIndex;
			greatestIndex = greatestIndex === undefined || oneExtent[1] > sourceExtents[greatestIndex][1] ? bucketIndex : greatestIndex;
		});
		[leastIndex, greatestIndex].forEach((keptIndex) => keptIndex === undefined || keptIndexes.add(keptIndex));
	}
	return [...keptIndexes].sort((oneIndex, otherIndex) => oneIndex - otherIndex);
}

const drawnPaths = ({ extentRows, seriesKeys, scalePlace, isLastUnfinished, formName }, sharedBuckets = formName === "areas" && extentRows.length > 0 ? keptBuckets(extentRows) : undefined) => svgNode("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none" }, ...extentRows.flatMap((sourceExtents, sourceIndex) => {
	// areas lie on each other, so they turn at the same buckets
	const placeList = (sharedBuckets ?? keptBuckets([sourceExtents])).map((bucketIndex) => [sourceExtents[bucketIndex], bucketIndex]).map(([oneExtent, bucketIndex]) => oneExtent && { placeAcross: (bucketIndex + .5) / sourceExtents.length * 100, placeStart: scalePlace(oneExtent[0]), placeEnd: scalePlace(oneExtent[1]) }), lastIndex = placeList.length - 1;
	return (isLastUnfinished ? [[null, placeList.map((onePlace, bucketIndex) => bucketIndex === lastIndex ? null : onePlace)], ["unfinished", placeList.map((onePlace, bucketIndex) => bucketIndex >= lastIndex - 1 ? onePlace : null)]] : [[null, placeList]])
		.map(([pathClass, pathPlaces]) => [pathClass, pathText(pathPlaces, formName === "areas")]).filter(([pathClass, outlineText]) => outlineText)
		.map(([pathClass, outlineText]) => svgNode("path", { d: outlineText, "data-series": seriesKeys[sourceIndex], class: pathClass }));
}));

/** One row a category: its name, its bar, and its figure, so the chart is its own table. What is not added has a bar for each source. */
const lyingBars = (drawnChart) => {
	const { chartLabel, shownBuckets, extentRows, isStacked, rowName, figureNode } = drawnChart;
	// laid out as a grid, a table keeps its meaning by its roles
	return el("table", { role: "table", "aria-label": chartLabel }, el("tbody", { role: "rowgroup" }, ...shownBuckets.map((bucketRow, bucketIndex) => {
		const barParts = isStacked ? [partNodes(drawnChart, bucketIndex, "inset-inline-start", "inline-size")]
			: extentRows.map((sourceExtents, sourceIndex) => partNodes({ ...drawnChart, extentRows: [sourceExtents], seriesKeys: [drawnChart.seriesKeys[sourceIndex]] }, bucketIndex, "inset-inline-start", "inline-size"));
		return el("tr", { role: "row" }, el("th", { role: "rowheader", scope: "row" }, rowName(bucketRow)),
			el("td", { role: "cell" }, ...barParts.map((trackParts) => el("chart-track", null, ...trackParts))),
			el("td", { role: "cell" }, ...(isStacked ? [bucketRow.rowTotal ?? (bucketRow.figures.length === 1 ? bucketRow.figures[0] : null)] : bucketRow.figures).map((shownFigure) => el("span", null, shownFigure === null ? "–" : figureNode(shownFigure)))));
	})));
};

/** The first part begins at the top, and the parts go round as a clock does. */
const pieSlices = ({ chartLabel, partRows, partKeys, shownTotal }) => {
	let figureSum = 0;
	const edgePoint = () => [Math.sin, (partAngle) => -Math.cos(partAngle)].map((sideOf) => roundPlace(50 + 50 * sideOf(figureSum / shownTotal * 2 * Math.PI))).join(" ");
	return svgNode("svg", { viewBox: "0 0 100 100", role: "img", "aria-label": chartLabel }, ...partRows.map(({ rowTotal }, partIndex) => {
		const startPoint = edgePoint();
		figureSum += rowTotal ?? 0;
		// an arc that ends where it began is none, so a whole circle is made of two
		return rowTotal > 0 && svgNode("path", { "data-series": partKeys[partIndex], d: rowTotal === shownTotal ? "M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z" : `M50 50L${startPoint}A50 50 0 ${rowTotal > shownTotal / 2 ? 1 : 0} 1 ${edgePoint()}Z` });
	}).filter(Boolean));
};

export const CHART_FORMS = { standing: { draw: standingBars }, lines: { draw: drawnPaths }, areas: { draw: drawnPaths }, lying: { draw: lyingBars }, pie: { draw: pieSlices } };

/** Adds forms by their ID, `{ draw, isTrend, isStacked, fits }`, each in the place of one with that ID. */
export const addChartForms = (formsById) => { Object.assign(CHART_FORMS, formsById); };
