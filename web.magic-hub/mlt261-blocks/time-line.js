// A small line of one measure over time. See docs/blocks.md, "A line over time".

import { isKnownPoint, linePlot, linePoints } from "../mlt261/line-plot.js";
import { el, replaceChildren } from "../mlt261/markup.js";
import { valueNode } from "../mlt261/values.js";
import { tellSameTime } from "./chart-view.js";

export function timeLineNodes({ points: givenPoints, of: momentKind = "day", measure: amountField = {}, label: lineLabel }) {
	const pointList = linePoints(givenPoints, momentKind), knownPoints = pointList.filter(isKnownPoint);
	if (knownPoints.length === 0) {
		return el("line-none");
	}
	const { plotNode, markPoint } = linePlot(pointList, { tabindex: "0", role: "group", "aria-label": lineLabel });
	const momentOf = ({ pointMoment }) => valueNode(pointMoment, { kind: momentKind }), lastIndex = knownPoints.length - 1;
	const momentNode = el("line-moment"), amountNode = el("line-value"), headNode = el("line-head", { role: "status" }, amountNode, momentNode);
	let shownIndex = -1, toldMoment;
	const showPoint = (pointIndex) => {
		if (pointIndex === shownIndex) {
			return;
		}
		shownIndex = pointIndex;
		const shownPoint = knownPoints[pointIndex];
		replaceChildren(momentNode, momentOf(shownPoint));
		replaceChildren(amountNode, valueNode(shownPoint.pointValue, amountField));
		markPoint(shownPoint);
	};
	/** Shows a point, or the last one with none, here and at the same day in the charts of the page. */
	const pointHere = (pointIndex) => {
		const sharedMoment = knownPoints[pointIndex]?.pointMoment;
		headNode.removeAttribute("aria-live");
		showPoint(pointIndex ?? lastIndex);
		if (momentKind === "day" && sharedMoment !== toldMoment) {
			toldMoment = sharedMoment;
			tellSameTime(plotNode, "chart-moment", { stretchLength: "day", sharedMoment });
		}
	};
	momentKind === "day" && plotNode.addEventListener("chart-moment", ({ detail: { stretchLength, sharedMoment } }) => {
		if (stretchLength === "day") {
			const sharedIndex = knownPoints.findIndex(({ pointMoment }) => pointMoment === sharedMoment);
			// a line that only follows is not read aloud
			headNode.setAttribute("aria-live", "off");
			showPoint(sharedIndex < 0 ? lastIndex : sharedIndex);
		}
	});
	plotNode.addEventListener("pointermove", ({ clientX: pointerPlace }) => {
		const plotBox = plotNode.getBoundingClientRect(), placeAcross = (pointerPlace - plotBox.left) / plotBox.width * 100;
		const nextIndex = knownPoints.findIndex((linePoint) => linePoint.placeAcross >= placeAcross);
		pointHere(nextIndex < 0 ? lastIndex : nextIndex > 0 && placeAcross - knownPoints[nextIndex - 1].placeAcross < knownPoints[nextIndex].placeAcross - placeAcross ? nextIndex - 1 : nextIndex);
	});
	plotNode.addEventListener("pointerleave", () => pointHere());
	plotNode.addEventListener("blur", () => pointHere());
	plotNode.addEventListener("keydown", (keyEvent) => {
		const nextIndex = { ArrowRight: Math.min(lastIndex, shownIndex + 1), ArrowLeft: Math.max(0, shownIndex - 1), Home: 0, End: lastIndex }[keyEvent.key];
		if (nextIndex !== undefined) {
			keyEvent.preventDefault();
			pointHere(nextIndex);
		}
	});
	showPoint(lastIndex);
	return [headNode, plotNode, el("line-edges", { "aria-hidden": "true" }, momentOf(pointList[0]), pointList.length > 1 && momentOf(pointList.at(-1))),
		// the picture is to see, and the table is to hear
		el("line-table", null, el("table", { "aria-label": lineLabel }, el("tbody", null, ...pointList.map((linePoint) => el("tr", null, el("th", { scope: "row" }, momentOf(linePoint)), el("td", null, valueNode(linePoint.pointValue, amountField)))))))];
}
