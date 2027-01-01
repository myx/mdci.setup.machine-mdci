// Single numbers of now, large: each with the line of its last time and its change against the time before. See docs/blocks.md.

import { el } from "../mlt261/markup.js";
import { pageLanguage, valueNode } from "../mlt261/values.js";
import { roundPlace, svgNode } from "./chart-forms.js";

/** A smaller change would be written as 0: a part of the figure before, and points of a share. */
const LEAST_PART = .0005, LEAST_POINTS = .05;
/** A text of more letters than this is no figure to the eye. */
const MOST_LETTERS = 12;

/** The small line, from its least figure below to its greatest on top. What is not known is a gap, and one figure alone between gaps is a dot. */
function lineNode(lastValues) {
	const [leastFigure, greatestFigure] = [Math.min, Math.max].map((outerOf) => lastValues.reduce((outerSoFar, oneFigure) => oneFigure === null ? outerSoFar : outerOf(outerSoFar ?? oneFigure, oneFigure), null));
	const pointPlaces = lastValues.map((oneFigure, figureIndex) => oneFigure !== null && `${roundPlace(figureIndex / (lastValues.length - 1) * 100)} ${greatestFigure === leastFigure ? 12 : roundPlace(22 - (oneFigure - leastFigure) / (greatestFigure - leastFigure) * 20)}`);
	return svgNode("svg", { viewBox: "0 0 100 24", preserveAspectRatio: "none", "aria-hidden": "true" },
		svgNode("path", { d: pointPlaces.map((pointPlace, pointIndex) => !pointPlace ? "" : pointPlaces[pointIndex - 1] ? `L${pointPlace}` : `M${pointPlace}h0`).join("") }),
		...pointPlaces.at(-1) ? [svgNode("path", { class: "figure-now", d: `M${pointPlaces.at(-1)}h0` })] : []);
}

/** The change against the time before: in percent, in points for a share, and as it is from nothing. Only `moreIs` says whether it is good. */
function changeNode(figureData) {
	const { value: shownValue, kind: valueKind, compareWith: { value: pastValue } = {}, moreIs } = figureData, isMoney = valueKind === "money";
	const [nowFigure, pastFigure] = [shownValue, pastValue].map((oneValue) => isMoney ? oneValue?.amount : oneValue);
	if (!Number.isFinite(nowFigure) || !Number.isFinite(pastFigure)) {
		return null;
	}
	const changeFigure = nowFigure - pastFigure, isMore = changeFigure > 0, isShare = valueKind === "percent";
	if (changeFigure === 0 || Math.abs(changeFigure) < (isShare ? LEAST_POINTS : Math.abs(pastFigure) * LEAST_PART)) {
		return el("dd", { class: "figure-change", "data-change": "same" }, el("i"));
	}
	const writeChange = (plainFigure, writeAs) => plainFigure.toLocaleString(pageLanguage(), { signDisplay: "exceptZero", maximumFractionDigits: 1, ...writeAs });
	return el("dd", { class: "figure-change", "data-change": ["good", "bad"].includes(moreIs) ? isMore === (moreIs === "good") ? "better" : "worse" : isMore ? "more" : "less" },
		el("span", null, isShare ? writeChange(changeFigure) : pastFigure !== 0 ? writeChange(changeFigure / Math.abs(pastFigure), { style: "percent" }) : [isMore ? "+" : "-", valueNode(isMoney ? { ...shownValue, amount: Math.abs(changeFigure) } : Math.abs(changeFigure), figureData)]),
		isShare && el("span", { class: "figure-points" }), el("i"));
}

/** The block `figures`. `menuNodeOf(figureData, figureIndex)` gives the commands of one. */
export function figuresNode(givenData, menuNodeOf) {
	/** Fills one figure, new or drawn before. Its commands stay, and so does the focus on them. */
	const fillFigure = (figureNode, figureData) => {
		const { state: stateName, value: shownValue = null, lastValues = [], compareWith, isOld, countedAt, problem: problemText } = figureData, levelName = problemText ? "check-failed" : shownValue === null ? "check-unknown" : isOld && "check-warning";
		const levelNode = levelName && valueNode(levelName, { kind: "state" });
		levelNode && levelNode.classList.add("figure-level", ...problemText ? ["not-read"] : []);
		figureNode.className = shownValue === null ? "not-known" : isOld || problemText ? "old" : "";
		stateName ? figureNode.dataset.state = stateName : delete figureNode.dataset.state;
		figureNode.querySelectorAll(":scope > :not(.figure-menu)").forEach((partNode) => partNode.remove());
		const valuePart = el("dd", null, shownValue === null ? "–" : valueNode(shownValue, figureData));
		// a word is no figure, whatever its kind
		valuePart.toggleAttribute("data-text", typeof shownValue === "string" && !figureData.kind && shownValue.length > MOST_LETTERS || /\p{L}/u.test(valuePart.textContent) && !/\p{N}/u.test(valuePart.textContent));
		figureNode.prepend(...[
			el("dt", null, figureData.name), valuePart, levelNode && el("dd", { class: "figure-state" }, levelNode), problemText && el("dd", { class: "figure-problem" }, problemText), changeNode(figureData),
			compareWith?.name && Number.isFinite(compareWith.value?.amount ?? compareWith.value) && el("dd", { class: "figure-before" }, compareWith.name, " ", valueNode(compareWith.value, figureData)),
			lastValues.filter((oneFigure) => oneFigure !== null).length > 1 && el("dd", { class: "figure-line" }, lineNode(lastValues)),
			countedAt && el("dd", { class: "figure-counted" }, valueNode(countedAt, { kind: "moment" })),
			figureData.note && el("dd", { class: "note" }, figureData.note)
		].filter(Boolean));
	};
	// what cannot change in place: another figure, other commands
	const fixedPart = (someData) => JSON.stringify(someData.items.map(({ id: figureId, name: figureName, menu: figureMenu }) => [figureId ?? [figureName].flat().map((namePart) => namePart?.outerHTML ?? namePart), figureMenu])), drawnPart = fixedPart(givenData);
	const figureNodes = givenData.items.map((figureData, figureIndex) => {
		const figureNode = el("div", null, figureData.menu && el("dd", { class: "figure-menu" }, menuNodeOf(figureData, figureIndex)));
		fillFigure(figureNode, figureData);
		return figureNode;
	});
	const listNode = el("dl", null, ...figureNodes);
	listNode.mltUpdate = (nextData) => {
		if (fixedPart(nextData) !== drawnPart) {
			return false;
		}
		nextData.items.forEach((figureData, figureIndex) => fillFigure(figureNodes[figureIndex], figureData));
		return true;
	};
	return listNode;
}
