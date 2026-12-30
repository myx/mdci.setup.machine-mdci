// A line of one measure over time, for a block and for a cell of a table. See docs/values.md, "A small line".

import { el } from "./markup.js";
import { momentDate } from "./values.js";

const SVG_SPACE = "http://www.w3.org/2000/svg";

export const isKnownPoint = ({ pointValue }) => pointValue !== null && pointValue !== undefined;

/** The points by time. One whose moment is no date is left out. */
export const linePoints = (givenPoints, momentKind = "day") => givenPoints.map(({ moment: pointMoment, value: pointValue }) => ({ pointMoment, pointValue, pointTime: momentKind === "day" ? Date.parse(pointMoment) : momentDate(pointMoment).getTime() }))
	.filter(({ pointTime }) => !Number.isNaN(pointTime)).sort((onePoint, otherPoint) => onePoint.pointTime - otherPoint.pointTime);

/** Draws the points, and gives each known one its place in percent. At least one is known. */
export function linePlot(pointList, plotAttributes) {
	const knownValues = pointList.filter(isKnownPoint).map(({ pointValue }) => pointValue), leastValue = Math.min(...knownValues), greatestValue = Math.max(...knownValues), firstTime = pointList[0].pointTime, timeLength = pointList.at(-1).pointTime - firstTime;
	let pathText = "", segmentLength = 0;
	for (const linePoint of [...pointList, { pointValue: null }]) {
		if (!isKnownPoint(linePoint)) {
			// a point alone between two gaps is closed, so that it is drawn as a dot
			pathText += segmentLength === 1 ? "Z" : "";
			segmentLength = 0;
			continue;
		}
		linePoint.placeAcross = timeLength > 0 ? Number(((linePoint.pointTime - firstTime) / timeLength * 100).toFixed(3)) : 50;
		linePoint.placeDown = greatestValue > leastValue ? Number(((greatestValue - linePoint.pointValue) / (greatestValue - leastValue) * 100).toFixed(3)) : 50;
		pathText += `${segmentLength === 0 ? "M" : "L"}${linePoint.placeAcross} ${linePoint.placeDown}`;
		segmentLength += 1;
	}
	const pathNode = document.createElementNS(SVG_SPACE, "path"), drawingNode = document.createElementNS(SVG_SPACE, "svg"), markNode = el("i");
	pathNode.setAttribute("d", pathText);
	drawingNode.setAttribute("viewBox", "0 0 100 100");
	drawingNode.setAttribute("preserveAspectRatio", "none");
	drawingNode.setAttribute("aria-hidden", "true");
	drawingNode.append(pathNode);
	return { plotNode: el("line-plot", plotAttributes, drawingNode, markNode), leastValue, greatestValue, markPoint({ placeAcross, placeDown }) {
		markNode.style.insetInlineStart = `${placeAcross}%`;
		markNode.style.insetBlockStart = `${placeDown}%`;
	} };
}
