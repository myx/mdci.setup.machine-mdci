// Values of now against their limits, as arcs or as straight bars. See docs/gauges.md.

import { el } from "../mlt261/markup.js";
import { DAY_SHAPE, momentDate, valueNode } from "../mlt261/values.js";
import { roundPlace, svgNode } from "./chart-forms.js";

const ARC_PATH = "M10 50A40 40 0 0 1 90 50";

/** The last number given to a name that a meter points to, so its ID is the only one in the page. */
let lastNumber = 0;

/** What an application drew itself, one element or a list. Its words may come from the stylesheet, so no text can be read from it. */
const isDrawn = (shownName) => typeof shownName === "object" && shownName !== null;

const knownFigure = (someFigure) => typeof someFigure === "number" && Number.isFinite(someFigure);

/** The scale with its fill and its marks. A screen reader gets it as a meter, with the value in words. */
function scaleNode(gaugeData, isArc, valueText, markPlaces, nameId) {
	const { value: gaugeValue, limit: gaugeLimit } = gaugeData, isKnown = knownFigure(gaugeValue), fillPlace = isKnown ? roundPlace(Math.min(100, Math.max(0, gaugeValue / gaugeLimit * 100))) : 0;
	const meterFacts = { role: "meter", "aria-label": !isDrawn(gaugeData.name) && gaugeData.name, "aria-labelledby": isDrawn(gaugeData.name) && nameId, "aria-describedby": isDrawn(gaugeData.limitName) && `${nameId}-limit`, "aria-valuemin": isKnown && 0, "aria-valuemax": isKnown && gaugeLimit, "aria-valuenow": isKnown && Math.min(gaugeLimit, Math.max(0, gaugeValue)), "aria-valuetext": valueText };
	// el() leaves out what is false, and 0 is a figure
	const meterNode = el("gauge-scale", Object.fromEntries(Object.entries(meterFacts).map(([factName, factValue]) => [factName, factValue === 0 ? "0" : factValue])));
	if (!isArc) {
		meterNode.append(el("i", { class: "gauge-fill", style: { "inline-size": `${fillPlace}%` } }), ...markPlaces.map(([stateName, markPlace]) => el("i", { class: "gauge-mark", "data-state": stateName, style: { "inset-inline-start": `${roundPlace(markPlace)}%` } })));
		return meterNode;
	}
	const fillNode = svgNode("path", { class: "gauge-fill", d: ARC_PATH, pathLength: 100 });
	fillNode.style.strokeDasharray = `${fillPlace}, 100`;
	meterNode.append(svgNode("svg", { viewBox: "0 0 100 56", "aria-hidden": "true" }, svgNode("path", { class: "gauge-track", d: ARC_PATH }), fillNode, ...markPlaces.map(([stateName, markPlace]) => {
		const [acrossPart, upPart] = [-Math.cos(markPlace / 100 * Math.PI), Math.sin(markPlace / 100 * Math.PI)];
		return svgNode("path", { class: "gauge-mark", "data-state": stateName, d: `M${[34, 46].map((markRadius) => `${roundPlace(50 + acrossPart * markRadius)} ${roundPlace(50 - upPart * markRadius)}`).join("L")}` });
	})));
	return meterNode;
}

/** One gauge: its scale, and its text. Without a limit there is nothing to measure against, so it says so in its place. */
function gaugeParts(gaugeData, isArc, blockMeasure, nameId) {
	const { value: gaugeValue, limit: gaugeLimit, limitName, warnFrom, badFrom, badEnd = "high", problem: problemText } = gaugeData, gaugeMeasure = gaugeData.measure ?? blockMeasure ?? { kind: "number" };
	const isKnown = knownFigure(gaugeValue), isLow = badEnd === "low", calledName = isDrawn(gaugeData.name) ? gaugeData.id : gaugeData.name;
	if (isKnown && !(gaugeLimit > 0)) {
		throw new TypeError(`The gauge ${calledName} has no limit above zero. Show it as a figure`);
	}
	if (!["high", "low"].includes(badEnd)) {
		throw new TypeError(`The badEnd of the gauge ${calledName} is high or low, not ${badEnd}`);
	}
	// a day is over at its end
	const { reachedAt } = gaugeData, isDay = DAY_SHAPE.test(reachedAt), reachedTime = reachedAt && momentDate(reachedAt).getTime() + (isDay ? 86400000 : 0);
	if (Number.isNaN(reachedTime)) {
		throw new TypeError(`The reachedAt of the gauge ${calledName} is a moment or null, not ${reachedAt}`);
	}
	const isForecast = isKnown && (isLow ? gaugeValue > 0 : gaugeValue < gaugeLimit) && (reachedAt === null || reachedTime > Date.now());
	const isReached = (levelFrom) => knownFigure(levelFrom) && (isLow ? gaugeValue <= levelFrom : gaugeValue >= levelFrom), levelMarks = [["check-warning", warnFrom], ["check-failed", badFrom]].filter(([, levelFrom]) => knownFigure(levelFrom));
	const stateName = problemText ? "check-failed" : !isKnown ? "check-unknown" : levelMarks.length === 0 ? null : isReached(badFrom) ? "check-failed" : isReached(warnFrom) ? "check-warning" : "check-well";
	const isShareAlone = gaugeMeasure.kind === "percent" && gaugeLimit === 100, hasLimit = !isShareAlone && (Boolean(limitName) || knownFigure(gaugeLimit));
	const valuePart = el("b", null, isKnown ? valueNode(gaugeValue, hasLimit ? { ...gaugeMeasure, unit: undefined } : gaugeMeasure) : "–"), limitPart = hasLimit && el("span", { class: limitName ? "gauge-limit named" : "gauge-limit", id: isDrawn(limitName) && `${nameId}-limit` }, limitName ?? valueNode(gaugeLimit, gaugeMeasure));
	const sharePart = isKnown && !isShareAlone && el("gauge-share", null, valueNode(Math.round(gaugeValue / gaugeLimit * 100), { kind: "percent" }));
	const levelNode = stateName && valueNode(stateName, { kind: "state" });
	levelNode && levelNode.classList.add("gauge-level", ...isLow ? ["low"] : [], ...problemText ? ["not-read"] : []);
	// a level that begins past the limit has no place on the scale, so the next of them is said
	const isMarked = ([, levelFrom]) => levelFrom < gaugeLimit, nextMark = isKnown && levelMarks.find((levelMark) => !isMarked(levelMark) && !isReached(levelMark[1]));
	return {
		itemClass: !isKnown ? "not-known" : gaugeData.isOld || problemText ? "old" : null, stateName,
		meterNode: scaleNode(gaugeData, isArc, isKnown ? `${valuePart.textContent}${limitPart && !isDrawn(limitName) ? ` / ${limitPart.textContent}` : ""}${sharePart ? `, ${sharePart.textContent}` : ""}` : "–", levelMarks.filter(isMarked).map(([markState, levelFrom]) => [markState, levelFrom / gaugeLimit * 100]), nameId),
		textNode: el("gauge-text", null, el("gauge-name", { id: isDrawn(gaugeData.name) && nameId }, gaugeData.name), el("gauge-value", null, valuePart, limitPart), sharePart, levelNode,
			nextMark && el("small", { class: "gauge-from", "data-state": nextMark[0] }, valueNode(nextMark[1], gaugeMeasure)),
			isForecast && el("small", { class: `gauge-forecast${isLow ? " low" : ""}${reachedAt ? "" : " none"}` }, reachedAt && valueNode(reachedAt, { kind: isDay ? "day" : "moment" })),
			problemText && el("small", { class: "gauge-problem" }, problemText),
			gaugeData.isOld && gaugeData.countedAt && el("small", { class: "gauge-counted" }, valueNode({ time: Date.parse(gaugeData.countedAt) / 1000 })))
	};
}

/** The block `gauges`. One alone is an arc and several are bars, unless `drawAs` says it. `menuNodeOf(gaugeData, gaugeIndex)` gives the commands of one. */
export function gaugesNode(givenData, menuNodeOf) {
	const formOf = ({ drawAs, items: gaugeList }) => drawAs ?? (gaugeList.length === 1 ? "arcs" : "bars"), listForm = formOf(givenData);
	if (!["arcs", "bars"].includes(listForm)) {
		throw new TypeError(`Gauges are drawn as arcs or bars, not ${listForm}`);
	}
	/** Puts the parts of one item in place of those before. Its commands stay. */
	const replaceParts = (itemNode, ...partNodes) => {
		itemNode.querySelectorAll(":scope > :is(gauge-scale, gauge-text, [role=alert])").forEach((partNode) => partNode.remove());
		itemNode.prepend(...partNodes);
	};
	/** Fills one item, new or drawn before. The fill stays the same element, so it moves to its new place. */
	const fillItem = (itemNode, gaugeData, blockMeasure, nameId) => {
		let nextParts;
		try {
			nextParts = gaugeParts(gaugeData, listForm === "arcs", blockMeasure, nameId);
		} catch (gaugeError) {
			replaceParts(itemNode, el("p", { role: "alert" }, gaugeError.message));
			return;
		}
		const { itemClass, stateName, meterNode, textNode } = nextParts, fillNode = itemNode.querySelector(".gauge-fill");
		itemNode.className = itemClass ?? "";
		stateName ? itemNode.dataset.state = stateName : delete itemNode.dataset.state;
		if (!fillNode) {
			replaceParts(itemNode, meterNode, textNode);
			return;
		}
		const drawnMeter = itemNode.querySelector("gauge-scale");
		for (const factName of ["aria-label", "aria-labelledby", "aria-describedby", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) {
			meterNode.hasAttribute(factName) ? drawnMeter.setAttribute(factName, meterNode.getAttribute(factName)) : drawnMeter.removeAttribute(factName);
		}
		fillNode.style.cssText = meterNode.querySelector(".gauge-fill").style.cssText;
		drawnMeter.querySelectorAll(".gauge-mark").forEach((markNode) => markNode.remove());
		fillNode.after(...meterNode.querySelectorAll(".gauge-mark"));
		itemNode.querySelector("gauge-text").replaceWith(textNode);
	};
	// what cannot move in place: another form, another gauge, other commands
	const fixedPart = (someData) => JSON.stringify([formOf(someData), someData.items.map(({ id: gaugeId, name: gaugeName, menu: gaugeMenu }) => [gaugeId ?? [gaugeName].flat().map((namePart) => namePart?.outerHTML ?? namePart), gaugeMenu])]), drawnPart = fixedPart(givenData);
	const nameIds = givenData.items.map(() => `gauge-name-${lastNumber += 1}`), itemNodes = givenData.items.map((gaugeData, gaugeIndex) => {
		const itemNode = el("gauge-item", { role: "listitem" }), menuNode = gaugeData.menu && menuNodeOf(gaugeData, gaugeIndex);
		fillItem(itemNode, gaugeData, givenData.measure, nameIds[gaugeIndex]);
		menuNode && itemNode.append(menuNode);
		return itemNode;
	});
	const listNode = el("gauge-list", { class: listForm, role: "list" }, ...itemNodes);
	listNode.mltUpdate = (nextData) => {
		if (fixedPart(nextData) !== drawnPart) {
			return false;
		}
		nextData.items.forEach((gaugeData, gaugeIndex) => fillItem(itemNodes[gaugeIndex], gaugeData, nextData.measure, nameIds[gaugeIndex]));
		return true;
	};
	return listNode;
}
