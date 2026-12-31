// The strip of what comes: routines and tasks on one line of time, with now marked, and a list of the next ones. See docs/strip.md.

import { stateLine } from "../mlt261/board.js";
import { el } from "../mlt261/markup.js";
import { momentDate, pageLanguage, valueNode } from "../mlt261/values.js";
import { roundPlace } from "./chart-forms.js";
import { spanText, timeMarks } from "./chart-view.js";
import { orderPlace } from "./states.js";

const HOUR_TIME = 3600000, MINUTE_TIME = 60000;
/** Eight days have room on one line. */
const MOST_HOURS = 192;
/** Moments closer than this, in percent of the line, share one mark, and so do things that last. */
const CLOSE_PLACE = 4;
/** So many of the next ones stand open. */
const MOST_NEXT = 6;

/** The block `day-strip`. `menuNodeOf(itemId, menuItems)` gives the commands of one row. */
export function dayStripNode(givenData, menuNodeOf) {
	const hostNode = el("strip-body"), headNode = el("chart-head"), nowNode = el("strip-now", { "aria-hidden": "true" }), lineNode = el("strip-line"), hoursNode = el("chart-marks", { "aria-hidden": "true" }), rowsNode = el("strip-rows", { role: "list" });
	const foldOf = (foldName) => {
		const countNode = el("small"), moreNode = el("strip-more", { role: "list" });
		return { countNode, moreNode, foldNode: el("details", { class: foldName }, el("summary", null, countNode), moreNode) };
	};
	const earlierFold = foldOf("strip-earlier"), laterFold = foldOf("strip-later"), rowById = new Map();
	let stripNow = null, markByKey = new Map(), pointedKey = null, minuteTimer = 0;

	const timeText = (shownTime) => new Date(shownTime).toLocaleString(pageLanguage(), stripNow.isLong ? { weekday: "short", hour: "numeric", minute: "2-digit" } : { timeStyle: "short" });
	const showHead = () => {
		const pointedItems = markByKey.get(pointedKey)?.markItems;
		headNode.replaceChildren(...pointedItems ? pointedItems.map(({ itemName, startTime, stateName }) => el("span", null, timeText(startTime), " ", el("b", null, itemName), " ", stateName && valueNode(stateName, { kind: "state" }))) : [el("span", null, stripNow.wholeName)]);
	};
	const pointMark = (markKey) => {
		pointedKey = markKey;
		showHead();
	};
	/** Runs the first command of a thing alone in its mark, or goes to its row in the list. */
	const pressMark = (markKey) => {
		const { markItems } = markByKey.get(markKey), { rowNode, menuNode } = rowById.get(markItems[0].itemId), commandNode = markItems.length === 1 && menuNode?.querySelector("button, a"), foldNode = rowNode.closest("details");
		if (commandNode) {
			commandNode.click();
			return;
		}
		foldNode && (foldNode.open = true);
		rowNode.focus();
	};
	/** One mark, new or drawn before, by the things it stands for. */
	const filledMark = ({ markItems, startPlace, endPlace }) => {
		const markKey = JSON.stringify(markItems.map(({ itemId }) => itemId)), [{ stateName }] = [...markItems].sort((oneItem, otherItem) => orderPlace(oneItem.stateName) - orderPlace(otherItem.stateName));
		const markNode = markByKey.get(markKey)?.markNode ?? el("button", { type: "button", onPointerenter: () => pointMark(markKey), onFocus: () => pointMark(markKey), onPointerleave: () => pointMark(null), onBlur: () => pointMark(null), onClick: () => pressMark(markKey) });
		stateName ? markNode.dataset.state = stateName : delete markNode.dataset.state;
		markNode.className = `strip-mark${endPlace > startPlace ? " strip-lasting" : ""}${markItems.some(({ isOverdue }) => isOverdue) ? " overdue" : ""}`;
		markNode.setAttribute("aria-label", markItems.map(({ itemName, startTime }) => `${timeText(startTime)} ${itemName}`).join(", "));
		markNode.textContent = markItems.length > 1 ? markItems.length : "";
		Object.assign(markNode.style, { insetInlineStart: `${roundPlace(startPlace)}%`, inlineSize: endPlace > startPlace ? `${roundPlace(endPlace - startPlace)}%` : "" });
		return [markKey, { markNode, markItems }];
	};
	/** One row, new or drawn before. Its commands stay while they are the same. */
	const filledRow = ({ itemId, itemName, startTime, stateName, isOverdue, noteText, menuItems }) => {
		const menuText = JSON.stringify(menuItems), drawnRow = rowById.get(itemId), menuNode = drawnRow && drawnRow.menuText === menuText ? drawnRow.menuNode : menuItems && menuNodeOf(itemId, menuItems);
		const rowNode = drawnRow?.rowNode ?? el("strip-row", { role: "listitem", tabindex: "-1", onClick: ({ target: pressedNode }) => {
			pressedNode.closest("button, a, summary") || rowById.get(itemId).menuNode?.querySelector("button, a")?.click();
		} });
		rowById.set(itemId, { rowNode, menuNode, menuText });
		rowNode.classList.toggle("has-press", Boolean(menuNode));
		rowNode.classList.toggle("overdue", isOverdue);
		[...rowNode.children].forEach((partNode) => { partNode !== menuNode && partNode.remove(); });
		rowNode.prepend(...[el("strip-when", null, timeText(startTime)), el("b", null, itemName), stateName && valueNode(stateName, { kind: "state" }), noteText && el("small", null, noteText)].filter(Boolean));
		menuNode && !menuNode.isConnected && rowNode.append(menuNode);
		return rowNode;
	};
	/** Draws all of it as it stands now, and again with each minute while it is on the page. */
	const drawNow = () => {
		const { firstTime, lastTime, itemList } = stripNow, nowTime = Date.now(), focusedNode = hostNode.contains(document.activeElement) && document.activeElement, placeAt = (askedTime) => (Math.min(lastTime, askedTime) - firstTime) / (lastTime - firstTime) * 100;
		const shownItems = itemList.map((shownItem) => ({ ...shownItem, isOverdue: ["waiting", "queued"].includes(shownItem.stateName) && shownItem.startTime < nowTime }));
		const stripMarks = [], lastMarks = {}, isOver = ({ endTime, stateName, isOverdue }) => endTime <= nowTime && stateName !== "running" && !isOverdue;
		for (const shownItem of shownItems) {
			const startPlace = placeAt(Math.max(firstTime, shownItem.startTime)), endPlace = placeAt(shownItem.endTime), markKind = endPlace > startPlace ? "lasting" : "moment", lastMark = lastMarks[markKind];
			if (lastMark && startPlace - lastMark.startPlace < CLOSE_PLACE) {
				lastMark.markItems.push(shownItem);
				lastMark.endPlace = Math.max(lastMark.endPlace, endPlace);
			} else {
				stripMarks.push(lastMarks[markKind] = { markItems: [shownItem], startPlace, endPlace });
			}
		}
		markByKey = new Map(stripMarks.map(filledMark));
		nowNode.hidden = nowTime < firstTime || nowTime >= lastTime;
		nowNode.style.insetInlineStart = `${roundPlace(placeAt(nowTime))}%`;
		lineNode.replaceChildren(...[...markByKey.values()].map(({ markNode }) => markNode), nowNode);
		const nextRows = shownItems.filter((shownItem) => !isOver(shownItem)).map(filledRow);
		rowsNode.replaceChildren(...nextRows.slice(0, MOST_NEXT), ...shownItems.length === 0 ? [stateLine("empty")] : []);
		for (const [{ foldNode, countNode, moreNode }, foldRows] of [[laterFold, nextRows.slice(MOST_NEXT)], [earlierFold, shownItems.filter(isOver).map(filledRow).reverse()]]) {
			foldNode.hidden = foldRows.length === 0;
			countNode.textContent = foldRows.length;
			moreNode.replaceChildren(...foldRows);
		}
		focusedNode && focusedNode !== document.activeElement && focusedNode.isConnected && focusedNode.focus({ preventScroll: true });
		showHead();
		clearTimeout(minuteTimer);
		minuteTimer = setTimeout(() => hostNode.isConnected && drawNow(), MINUTE_TIME - nowTime % MINUTE_TIME);
	};
	const knownTime = (givenMoment) => {
		const momentTime = momentDate(givenMoment).getTime();
		if (Number.isNaN(momentTime)) {
			throw new RangeError(`${givenMoment} is no moment`);
		}
		return momentTime;
	};
	hostNode.mltUpdate = ({ from: fromMoment, until: untilMoment, items: givenItems, label: stripLabel }) => {
		try {
			const todayDate = new Date(Date.now()), midnightTime = (dayCount) => new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + dayCount).getTime();
			const firstTime = fromMoment === undefined ? midnightTime(0) : knownTime(fromMoment), lastTime = untilMoment === undefined ? midnightTime(1) : knownTime(untilMoment), hourCount = Math.ceil((lastTime - firstTime) / HOUR_TIME);
			if (!(hourCount > 0 && hourCount <= MOST_HOURS)) {
				throw new RangeError(`A strip has from one hour to ${MOST_HOURS}, not ${hourCount}`);
			}
			const hourDates = Array.from({ length: hourCount }, (emptySlot, hourIndex) => new Date(firstTime + hourIndex * HOUR_TIME));
			const itemList = givenItems.map(({ id: itemId, name: itemName = itemId, at: startMoment, until: endMoment, state: stateName, note: noteText, menu: menuItems }) => ({ itemId, itemName, stateName, noteText, menuItems, startTime: knownTime(startMoment), endTime: knownTime(endMoment ?? startMoment) }))
				.filter(({ startTime, endTime }) => startTime < lastTime && endTime >= firstTime).sort((oneItem, otherItem) => oneItem.startTime - otherItem.startTime);
			stripNow = { firstTime, lastTime, itemList, isLong: hourCount > 25, wholeName: spanText(hourDates, false, "hour") };
			const keptIds = new Set(itemList.map(({ itemId }) => itemId));
			[...rowById.keys()].forEach((itemId) => { keptIds.has(itemId) || rowById.delete(itemId); });
			stripLabel ? rowsNode.setAttribute("aria-label", stripLabel) : rowsNode.removeAttribute("aria-label");
			hoursNode.replaceChildren(...timeMarks(hourDates, false, "hour"));
			drawNow();
			rowsNode.parentNode === hostNode || hostNode.replaceChildren(headNode, lineNode, hoursNode, rowsNode, laterFold.foldNode, earlierFold.foldNode);
		} catch (stripError) {
			clearTimeout(minuteTimer);
			hostNode.replaceChildren(el("p", { role: "alert" }, stripError.message));
		}
		return true;
	};
	hostNode.mltUpdate(givenData);
	return hostNode;
}
