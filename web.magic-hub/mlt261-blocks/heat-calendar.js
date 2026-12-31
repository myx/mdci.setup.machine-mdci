// The calendar of heat: days by weeks, or hours by the days of the week, in one scale of one colour. See docs/heat.md.

import { el, raiseState } from "../mlt261/markup.js";
import { dayNames, pageLanguage, valueNode } from "../mlt261/values.js";
import { momentName, spanText, tellSameTime } from "./chart-view.js";

const DAY_TIME = 86400000;
/** A year of days, with a part of a week at both ends. */
const MOST_WEEKS = 54;
/** The steps of the colour scale, as the palette has them. */
const SCALE_STEPS = 7;

const clockName = (hourNumber) => valueNode(`${String(hourNumber).padStart(2, "0")}:00`, { kind: "clock" });

/** The cells of days, each in the column of its week. */
function dayCells({ moments: momentList, values: figureList }) {
	const dayTimes = momentList.map((dayText) => /^\d{4}-\d\d-\d\d$/.test(dayText) ? Date.parse(dayText) : NaN), wrongIndex = dayTimes.findIndex(Number.isNaN);
	if (wrongIndex !== -1) {
		throw new RangeError(`${momentList[wrongIndex]} is no day`);
	}
	if (dayTimes.length === 0 || dayTimes.length !== figureList?.length) {
		throw new RangeError(`${figureList?.length ?? 0} values for ${dayTimes.length} days`);
	}
	const rowOf = (dayTime) => (new Date(dayTime).getUTCDay() + 6) % 7, firstTime = Math.min(...dayTimes), mondayTime = firstTime - rowOf(firstTime) * DAY_TIME, columnCount = Math.floor((Math.max(...dayTimes) - mondayTime) / DAY_TIME / 7) + 1;
	if (columnCount > MOST_WEEKS) {
		throw new RangeError(`${columnCount} weeks are too many, ${MOST_WEEKS} at most`);
	}
	return { columnCount, heatCells: dayTimes.map((dayTime, dayIndex) => ({ rowIndex: rowOf(dayTime), columnIndex: Math.floor((dayTime - mondayTime) / DAY_TIME / 7), oneFigure: figureList[dayIndex], markParts: { moment: momentList[dayIndex] }, cellName: () => momentName(momentList[dayIndex], "day") })) };
}

/** The cells of 24 hours for each day from Monday to Sunday. */
function hourCells(weekHours) {
	if (weekHours.length !== 7 || weekHours.some(({ length: hourCount }) => hourCount !== 24)) {
		throw new RangeError("weekHours is seven days of 24 hours");
	}
	const shownNames = dayNames();
	return { columnCount: 24, heatCells: weekHours.flatMap((hourFigures, rowIndex) => hourFigures.map((oneFigure, columnIndex) => ({ rowIndex, columnIndex, oneFigure, markParts: { weekday: rowIndex + 1, hour: columnIndex }, cellName: () => el("span", null, shownNames[rowIndex], ", ", clockName(columnIndex)) }))) };
}

/** The names over the columns: each month over its first week, or every sixth hour. On a phone every other month of a long time has its name. */
function columnHeads(heatCells, columnCount, isDays) {
	if (!isDays) {
		return [0, 6, 12, 18].map((hourNumber) => el("th", { colspan: 6 }, clockName(hourNumber)));
	}
	const monthByColumn = [];
	for (const { columnIndex, markParts: { moment: dayText } } of heatCells) {
		monthByColumn[columnIndex] ??= dayText.slice(0, 7);
	}
	let monthCount = 0;
	const isStart = (columnIndex) => monthByColumn[columnIndex] !== undefined && monthByColumn[columnIndex] !== monthByColumn[columnIndex - 1];
	// a name is wider than a narrow column, so it stands only where the next one leaves it room
	return Array.from({ length: columnCount }, (emptySlot, columnIndex) => el("th", null, isStart(columnIndex) && (columnCount < 9 || columnIndex < columnCount - 1 && ![1, 2].some((columnStep) => isStart(columnIndex + columnStep)))
		? el("span", { class: columnCount > 26 && monthCount++ % 2 === 1 ? "heat-between" : null }, new Date(`${monthByColumn[columnIndex]}-01`).toLocaleDateString(pageLanguage(), { month: "short", timeZone: "UTC" })) : null));
}

/** The block `heat-calendar`. With `markCommand` a press on a cell asks for what stands behind it. */
export function heatCalendarNode(givenData, blockPath, { markCommand }) {
	const headNode = el("chart-head"), scaleNode = el("heat-scale", { "aria-hidden": "true" }), sentenceNode = el("chart-sentence"), hostNode = el("heat-body", { "mlt-input": markCommand });
	let heatNow = null, pointedIndex = -1, isFirstTouch = false;

	const figureNode = (oneFigure, { currency: currencyCode, ...measureField } = heatNow.measure) => oneFigure === null ? "—" : valueNode(measureField.kind === "money" ? { amount: oneFigure, currency: currencyCode } : oneFigure, measureField);
	const showCell = (cellIndex) => {
		heatNow.cellNodes[pointedIndex]?.classList.remove("pointed");
		pointedIndex = heatNow.heatCells[cellIndex] ? cellIndex : -1;
		heatNow.cellNodes[pointedIndex]?.classList.add("pointed");
		const { oneFigure, cellName } = heatNow.heatCells[pointedIndex] ?? {};
		headNode.replaceChildren(el("span", null, cellName ? cellName() : heatNow.wholeName), ...cellName ? [el("b", null, figureNode(oneFigure))] : []);
	};
	const pointCell = (cellIndex) => {
		if (cellIndex !== pointedIndex) {
			headNode.setAttribute("aria-live", "polite");
			showCell(cellIndex);
			heatNow.isDays && tellSameTime(gridNode, "chart-moment", { stretchLength: "day", sharedMoment: heatNow.heatCells[pointedIndex]?.markParts.moment });
		}
	};
	const openCell = () => markCommand && pointedIndex !== -1 && raiseState(hostNode, { chart: heatNow.heatName, askedFor: {}, ...heatNow.heatCells[pointedIndex].markParts });
	const indexAt = ({ target: pointedNode }) => Number(pointedNode.closest("td[data-cell]")?.dataset.cell ?? -1);
	const gridNode = el("heat-grid", {
		tabindex: "0", role: "group", onBlur: () => pointCell(-1), onPointercancel: () => pointCell(-1), onPointermove: (pointerEvent) => pointCell(indexAt(pointerEvent)),
		onPointerdown(pointerEvent) {
			// a finger has no way to point before it presses
			isFirstTouch = pointerEvent.pointerType === "touch" && indexAt(pointerEvent) !== pointedIndex;
			pointCell(indexAt(pointerEvent));
		},
		onPointerleave({ pointerType }) {
			pointerType === "touch" ? document.addEventListener("pointerdown", ({ target: touchedNode }) => gridNode.contains(touchedNode) || pointCell(-1), { once: true }) : pointCell(-1);
		},
		onClick: (clickEvent) => !isFirstTouch && indexAt(clickEvent) !== -1 && indexAt(clickEvent) === pointedIndex && openCell(),
		onKeydown(keyEvent) {
			const { indexByPlace, heatCells } = heatNow, [rowStep, columnStep] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[keyEvent.key] ?? [], isPointing = pointedIndex !== -1;
			const nextIndex = rowStep !== undefined ? isPointing ? indexByPlace.get(`${heatCells[pointedIndex].rowIndex + rowStep} ${heatCells[pointedIndex].columnIndex + columnStep}`) ?? pointedIndex : 0
				: { Home: 0, End: heatCells.length - 1, Enter: isPointing && markCommand ? pointedIndex : undefined, Escape: isPointing ? -1 : undefined }[keyEvent.key];
			if (nextIndex !== undefined && !keyEvent.altKey && !keyEvent.ctrlKey && !keyEvent.metaKey) {
				keyEvent.preventDefault();
				keyEvent.key === "Enter" ? openCell() : pointCell(nextIndex);
			}
		}
	});
	gridNode.addEventListener("chart-moment", ({ detail: { stretchLength, sharedMoment } }) => {
		if (heatNow.isDays && stretchLength === "day") {
			// what only follows is not read aloud
			headNode.setAttribute("aria-live", "off");
			showCell(heatNow.heatCells.findIndex(({ markParts }) => markParts.moment === sharedMoment));
		}
	});
	hostNode.mltUpdate = (blockData) => {
		try {
			const { id: blockId, label: heatLabel, measure: heatMeasure, weekHours, moments: momentList, isLastUnfinished } = blockData, isDays = Boolean(momentList);
			if (isDays === Boolean(weekHours)) {
				throw new TypeError("A calendar of heat has either moments with values, or weekHours");
			}
			const { columnCount, heatCells } = isDays ? dayCells(blockData) : hourCells(weekHours), knownCells = heatCells.filter(({ oneFigure }) => oneFigure !== null);
			if (!knownCells.every(({ oneFigure }) => oneFigure >= 0)) {
				throw new RangeError("The scale of a calendar of heat begins at zero");
			}
			const keptParts = JSON.stringify(heatNow?.heatCells[pointedIndex]?.markParts), greatestCell = knownCells.reduce((foundCell, heatCell) => foundCell && foundCell.oneFigure >= heatCell.oneFigure ? foundCell : heatCell, null), greatestFigure = greatestCell?.oneFigure ?? 0;
			const indexByPlace = new Map(heatCells.map(({ rowIndex, columnIndex }, cellIndex) => [`${rowIndex} ${columnIndex}`, cellIndex])), shownNames = dayNames();
			heatNow = { isDays, heatCells, indexByPlace, measure: { kind: "number", ...heatMeasure }, heatName: blockId ?? blockPath, cellNodes: [], wholeName: isDays ? spanText([momentList[0], momentList.at(-1)].map((dayText) => new Date(dayText)), true, "day") : `${shownNames[0]} – ${shownNames[6]}` };
			const cellNode = (rowIndex, columnIndex) => {
				const cellIndex = indexByPlace.get(`${rowIndex} ${columnIndex}`);
				if (cellIndex === undefined) {
					return el("td");
				}
				const { oneFigure, cellName } = heatCells[cellIndex];
				return heatNow.cellNodes[cellIndex] = el("td", {
					"data-cell": cellIndex, "data-series": oneFigure > 0 ? `scale-${Math.min(SCALE_STEPS, Math.ceil(oneFigure / greatestFigure * SCALE_STEPS))}` : null,
					class: [oneFigure === null && "heat-gap", oneFigure === 0 && "heat-zero", isLastUnfinished && cellIndex === heatCells.length - 1 && "heat-unfinished"].filter(Boolean).join(" ") || null
				}, el("small", null, cellName(), ": ", figureNode(oneFigure)));
			};
			heatLabel ? gridNode.setAttribute("aria-label", heatLabel) : gridNode.removeAttribute("aria-label");
			gridNode.classList.toggle("has-press", Boolean(markCommand));
			gridNode.style.setProperty("--lt-columns", columnCount);
			gridNode.replaceChildren(el("table", null,
				el("thead", null, el("tr", null, el("th"), ...columnHeads(heatCells, columnCount, isDays))),
				el("tbody", null, ...shownNames.map((dayName, rowIndex) => el("tr", null, el("th", { scope: "row", "aria-label": dayName }, new Date(Date.UTC(2024, 0, 1 + rowIndex)).toLocaleDateString(pageLanguage(), { weekday: "short", timeZone: "UTC" })), ...Array.from({ length: columnCount }, (emptySlot, columnIndex) => cellNode(rowIndex, columnIndex)))))
			));
			scaleNode.replaceChildren(...greatestFigure > 0 ? [figureNode(0), el("i", { class: "heat-zero" }), ...Array.from({ length: SCALE_STEPS }, (emptySlot, stepIndex) => el("i", { "data-series": `scale-${stepIndex + 1}` })), figureNode(greatestFigure)] : []);
			sentenceNode.replaceChildren(...greatestCell ? [el("span", { class: "highest-bucket" }, greatestCell.cellName(), " ", figureNode(greatestFigure))] : []);
			pointedIndex = -1;
			showCell(keptParts === undefined ? -1 : heatCells.findIndex(({ markParts }) => JSON.stringify(markParts) === keptParts));
			gridNode.parentNode === hostNode || hostNode.replaceChildren(headNode, sentenceNode, gridNode, scaleNode);
		} catch (heatError) {
			hostNode.replaceChildren(el("p", { role: "alert" }, heatError.message));
		}
		return true;
	};
	hostNode.mltUpdate(givenData);
	return hostNode;
}
