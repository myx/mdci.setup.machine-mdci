// What fills a whole, such as a disk: its parts in one bar, with the rest and what is free. See docs/parts.md.

import { el } from "../mlt261/markup.js";
import { valueNode } from "../mlt261/values.js";
import { addFigures, chartFigures } from "./chart-figures.js";
import { roundPlace } from "./chart-forms.js";
import { rowColours, rowName } from "./chart-view.js";

/** So many parts have a colour of their own, and so many of the rest are listed. */
const MOST_PARTS = 9, MOST_LISTED = 100;

/** The parts in their order: the named ones by size, the rest, those not known, and what is free. */
function readyParts({ parts: partList, whole: wholeFigure, leftOut: leftOutParts, maxNamed = MOST_PARTS, palette: paletteName }) {
	const wrongPart = partList.find(({ value: partFigure }) => partFigure !== null && !(Number.isFinite(partFigure) && partFigure >= 0));
	if (wrongPart) {
		throw new TypeError(`The value of the part ${wrongPart.id} is a number from zero up, or null`);
	}
	if (wholeFigure !== undefined && !(wholeFigure > 0)) {
		throw new TypeError(`The whole of the parts is a number above zero, not ${wholeFigure}`);
	}
	const knownParts = partList.filter(({ value: partFigure }) => partFigure !== null), unknownRows = partList.filter(({ value: partFigure }) => partFigure === null).map(({ id: partId, name: partName, state: partState }) => ({ rowId: partId, shownName: partName, sourceState: partState, rowTotal: null }));
	const { sourceRows } = knownParts.length + (leftOutParts ? 1 : 0) === 0 ? { sourceRows: [] } : chartFigures({
		measure: { addsUp: "always" }, categories: [{ id: "now" }], sources: knownParts.map(({ value: partFigure, ...partFacts }) => ({ ...partFacts, values: [partFigure] })),
		leftOut: leftOutParts && { sources: { count: leftOutParts.count, values: [leftOutParts.value] } }, maxNamed: Math.min(maxNamed, MOST_PARTS), smallAgainst: "whole", palette: paletteName
	});
	const usedFigure = addFigures(sourceRows.map(({ rowTotal }) => rowTotal)), seriesKeys = rowColours(sourceRows, paletteName), freeFigure = wholeFigure - (usedFigure ?? 0);
	return {
		usedFigure, wholeFigure: wholeFigure ?? usedFigure, barFigure: Math.max(wholeFigure ?? 0, usedFigure ?? 0),
		partRows: [...sourceRows.map((sourceRow, rowIndex) => ({ ...sourceRow, seriesKey: seriesKeys[rowIndex] })), ...unknownRows, ...unknownRows.length === 0 && freeFigure > 0 ? [{ isFree: true, rowTotal: freeFigure }] : []],
		// with a part not known, what is left of the whole may be that part
		unknownFigure: unknownRows.length > 0 && freeFigure > 0 ? freeFigure : 0
	};
}

/** The block `parts`. `menuNodeOf(partId, menuItems)` gives the commands of one part. */
export function partsNode(givenData, menuNodeOf) {
	const listNode = el("parts-list");
	let rowParts = [], drawnOrder = null;
	listNode.mltUpdate = (blockData) => {
		try {
			const { partRows, usedFigure, wholeFigure, barFigure, unknownFigure } = readyParts(blockData), { measure: partMeasure = { kind: "number" } } = blockData;
			const menuById = new Map(blockData.parts.map(({ id: partId, menu: partMenu }) => [partId, partMenu]));
			const nextOrder = JSON.stringify(partRows.map(({ rowId, isFree, isRest }) => [rowId, isFree, isRest, menuById.get(rowId)])), isMoved = nextOrder === drawnOrder;
			if (!isMoved) {
				rowParts = partRows.map(({ rowId, rowTotal }) => {
					const menuNode = menuById.get(rowId) && menuNodeOf(rowId, menuById.get(rowId)), barNode = rowTotal !== null && el("i", { class: menuNode && "has-press", onClick: menuNode && (() => { menuNode.querySelector("button, a")?.click(); }) });
					return { barNode, menuNode, rowNode: el("part-row", { role: "listitem" }, menuNode) };
				});
				drawnOrder = nextOrder;
			}
			partRows.forEach(({ rowTotal, seriesKey, isFree, isRest, memberRows, ...rowFacts }, rowIndex) => {
				const { barNode, menuNode, rowNode } = rowParts[rowIndex], keyNode = el("i", { "data-series": seriesKey, class: isFree ? "part-free" : rowTotal === null && "not-known" });
				if (barNode) {
					seriesKey ? barNode.dataset.series = seriesKey : barNode.classList.add("part-free");
					barNode.style.flexGrow = roundPlace(rowTotal / (barFigure || 1) * 100);
				}
				// the list of the rest stays open under newer figures
				const isOpen = rowNode.querySelector("details")?.open;
				[...rowNode.children].forEach((partNode) => { partNode !== menuNode && partNode.remove(); });
				rowNode.prepend(...[
					keyNode, isFree ? el("span", { class: "part-name free" }) : el("span", { class: "part-name" }, rowName({ ...rowFacts, isRest })), el("b", null, rowTotal === null ? "–" : valueNode(rowTotal, partMeasure)),
					rowTotal !== null && wholeFigure > 0 && el("small", { class: "part-share" }, valueNode(Math.round(rowTotal / wholeFigure * 1000) / 10, { kind: "percent" })),
					memberRows?.length > 0 && el("details", { open: isOpen }, el("summary", { class: "more-items" }), el("rest-parts", { role: "list" }, ...memberRows.slice(0, MOST_LISTED).map((memberRow) => el("div", { role: "listitem" }, rowName(memberRow), el("b", null, valueNode(memberRow.rowTotal, partMeasure))))))
				].filter(Boolean));
			});
			const headNode = el("parts-head", null, el("b", null, usedFigure === null ? "–" : valueNode(usedFigure, partMeasure)), blockData.whole !== undefined && el("span", { class: "gauge-limit" }, valueNode(blockData.whole, partMeasure)));
			const addedNodes = [unknownFigure > 0 && el("i", { class: "not-known", style: { "flex-grow": roundPlace(unknownFigure / barFigure * 100) } }), barFigure > wholeFigure && el("i", { class: "whole-mark", style: { "inset-inline-start": `${roundPlace(wholeFigure / barFigure * 100)}%` } })].filter(Boolean);
			if (isMoved) {
				listNode.querySelector("parts-head").replaceWith(headNode);
				listNode.querySelectorAll("parts-bar > :is(.not-known, .whole-mark)").forEach((addedNode) => addedNode.remove());
				listNode.querySelector("parts-bar").append(...addedNodes);
				return true;
			}
			listNode.replaceChildren(headNode, el("parts-bar", { "aria-hidden": "true" }, ...rowParts.map(({ barNode }) => barNode), ...addedNodes), el("parts-legend", { role: "list" }, ...rowParts.map(({ rowNode }) => rowNode)));
		} catch (partsError) {
			drawnOrder = null;
			listNode.replaceChildren(el("p", { role: "alert" }, partsError.message));
		}
		return true;
	};
	listNode.mltUpdate(givenData);
	return listNode;
}
