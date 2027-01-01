// States over time: a row for each thing, and a band of time with the states it had. See docs/states.md, "States over time".

import { el } from "../mlt261/markup.js";
import { momentDate, valueNode } from "../mlt261/values.js";
import { LENGTH_SECONDS } from "./chart-buckets.js";
import { roundPlace } from "./chart-forms.js";
import { momentName, spanText, tellSameTime, timeMarks } from "./chart-view.js";
import { orderPlace } from "./states.js";

/** So many rows stand open. The others fold under their number. */
const MOST_ROWS = 12;
/** So many parts a band is drawn with. With more, the worst state of each place stands for it. */
const MOST_PARTS = 300;
/** So many changes are listed. */
const MOST_LISTED = 100;

const worstOf = (oneState, otherState) => otherState === undefined || orderPlace(oneState) < orderPlace(otherState) ? oneState : otherState;

function knownTime(momentValue) {
	const momentTime = momentDate(momentValue).getTime();
	if (Number.isNaN(momentTime)) {
		throw new RangeError(`${momentValue} is no moment`);
	}
	return momentTime;
}

/** Where each bucket starts, and the end of the last. A bucket with a date alone begins at midnight where the person is. */
function bucketTimes(momentList, stretchLength) {
	if (!(momentList?.length > 0)) {
		throw new TypeError("The states over time need moments");
	}
	const isDateOnly = ["day", "week", "month"].includes(stretchLength), lastTime = knownTime(momentList.at(-1));
	const midnightOf = (dateText, addedMonths = 0, addedDays = 0) => {
		const [yearNumber, monthNumber, dayNumber] = dateText.split("-").map(Number);
		return new Date(yearNumber, monthNumber - 1 + addedMonths, dayNumber + addedDays).getTime();
	};
	return [...momentList.map((bucketMoment) => isDateOnly ? midnightOf(bucketMoment) : knownTime(bucketMoment)), isDateOnly
		? midnightOf(momentList.at(-1), stretchLength === "month" ? 1 : 0, { day: 1, week: 7 }[stretchLength] ?? 0)
		: lastTime + (LENGTH_SECONDS[stretchLength] ?? stretchLength) * 1000];
}

/** The place of a time on the axis, counted in buckets: 2.5 is the middle of the third. */
function axisPlace(edgeTimes, askedTime) {
	if (askedTime <= edgeTimes[0]) {
		return 0;
	}
	let lowIndex = 0, highIndex = edgeTimes.length - 1;
	if (askedTime >= edgeTimes[highIndex]) {
		return highIndex;
	}
	while (highIndex - lowIndex > 1) {
		const middleIndex = (lowIndex + highIndex) >> 1;
		edgeTimes[middleIndex] <= askedTime ? lowIndex = middleIndex : highIndex = middleIndex;
	}
	return lowIndex + (askedTime - edgeTimes[lowIndex]) / (edgeTimes[highIndex] - edgeTimes[lowIndex]);
}

/** The states a thing had in the time shown, each until the next change, and the worst one of each bucket. */
function heldStates(changeList, edgeTimes, knownUntil) {
	const heldSpans = changeList.map(({ at: changeMoment, state: stateName, note: noteText }) => ({ changeMoment, stateName, noteText, fromTime: knownTime(changeMoment) })).sort((oneSpan, otherSpan) => oneSpan.fromTime - otherSpan.fromTime)
		.map((heldSpan, spanIndex, sortedSpans) => ({ ...heldSpan, untilTime: Math.min(knownUntil, sortedSpans[spanIndex + 1]?.fromTime ?? knownUntil) }))
		.filter(({ stateName, fromTime, untilTime }) => (stateName ?? null) !== null && untilTime > fromTime && untilTime > edgeTimes[0] && fromTime < edgeTimes.at(-1))
		.map((heldSpan) => ({ ...heldSpan, fromPlace: axisPlace(edgeTimes, heldSpan.fromTime), untilPlace: axisPlace(edgeTimes, heldSpan.untilTime) }));
	const bucketStates = [];
	for (const { stateName, fromPlace, untilPlace } of heldSpans) {
		for (let bucketIndex = Math.floor(fromPlace); bucketIndex < untilPlace; bucketIndex += 1) {
			bucketStates[bucketIndex] = worstOf(stateName, bucketStates[bucketIndex]);
		}
	}
	return { heldSpans, bucketStates };
}

/** The parts of a band between two places of the axis, few enough to draw. */
function drawnParts(heldSpans, firstPlace, lastPlace) {
	const seenSpans = heldSpans.filter(({ fromPlace, untilPlace }) => untilPlace > firstPlace && fromPlace < lastPlace).map(({ stateName, fromPlace, untilPlace }) => ({ stateName, fromPlace: Math.max(firstPlace, fromPlace), untilPlace: Math.min(lastPlace, untilPlace) }));
	let bandParts = seenSpans;
	if (seenSpans.length > MOST_PARTS) {
		const slotLength = (lastPlace - firstPlace) / MOST_PARTS, slotStates = [];
		for (const { stateName, fromPlace, untilPlace } of seenSpans) {
			for (let slotIndex = Math.floor((fromPlace - firstPlace) / slotLength); slotIndex < Math.min(MOST_PARTS, (untilPlace - firstPlace) / slotLength); slotIndex += 1) {
				slotStates[slotIndex] = worstOf(stateName, slotStates[slotIndex]);
			}
		}
		bandParts = [];
		slotStates.forEach((stateName, slotIndex) => { bandParts.push({ stateName, fromPlace: firstPlace + slotIndex * slotLength, untilPlace: firstPlace + (slotIndex + 1) * slotLength }); });
	}
	return bandParts.reduce((joinedParts, bandPart) => {
		const lastPart = joinedParts.at(-1);
		lastPart?.stateName === bandPart.stateName && bandPart.fromPlace - lastPart.untilPlace < 1e-6 ? lastPart.untilPlace = bandPart.untilPlace : joinedParts.push({ ...bandPart });
		return joinedParts;
	}, []);
}

/** The block `state-bands`. `menuNodeOf(itemId, menuItems)` gives the commands of one row. */
export function stateBandsNode(givenData, menuNodeOf) {
	const headNode = el("chart-head"), marksNode = el("chart-marks", { "aria-hidden": "true" }), hostNode = el("bands-body"), rowById = new Map();
	let bandsNow = null, pointedIndex = -1, sharedStretch = null;

	/** Says one bucket in every row, or with -1 the last state of the time shown. */
	const showBucket = (bucketIndex) => {
		const { bandRows, momentList, stretchLength, startDates, isDateOnly, firstShown, lastShown } = bandsNow, isPointed = bucketIndex >= firstShown && bucketIndex <= lastShown;
		pointedIndex = isPointed ? bucketIndex : -1;
		rowsNode.classList.toggle("pointed", isPointed);
		isPointed && rowsNode.style.setProperty("--lt-place", (bucketIndex - firstShown) / (lastShown - firstShown + 1) * 100);
		rowsNode.style.setProperty("--lt-room", 100 / (lastShown - firstShown + 1));
		headNode.replaceChildren(el("span", null, isPointed ? momentName(momentList[bucketIndex], stretchLength) : spanText(startDates.slice(firstShown, lastShown + 1), isDateOnly, stretchLength)));
		for (const bandRow of bandRows) {
			const stateNode = valueNode((isPointed ? bandRow.bucketStates[bucketIndex] : bandRow.lastState) ?? "check-unknown", { kind: "state" });
			bandRow.stateNode.replaceWith(stateNode);
			bandRow.stateNode = stateNode;
		}
	};
	const pointBucket = (bucketIndex) => {
		headNode.setAttribute("aria-live", "polite");
		showBucket(bucketIndex);
		tellSameTime(rowsNode, "chart-moment", { stretchLength: bandsNow.stretchLength, sharedMoment: bandsNow.momentList[pointedIndex] });
	};
	const stopPointing = () => pointedIndex === -1 || pointBucket(-1);
	const followPointer = ({ clientX: pointerPlace }) => {
		const { firstShown, lastShown } = bandsNow, { left: leftEdge, width: lineWidth } = rowsNode.querySelector("band-line")?.getBoundingClientRect() ?? {}, linePart = (pointerPlace - leftEdge) / lineWidth;
		linePart >= 0 && linePart < 1 ? pointBucket(firstShown + Math.floor(linePart * (lastShown - firstShown + 1))) : stopPointing();
	};
	const rowsNode = el("band-rows", {
		tabindex: "0", role: "list", onPointermove: followPointer, onPointerdown: followPointer, onPointercancel: stopPointing, onBlur: stopPointing,
		onPointerleave({ pointerType }) {
			// a finger hides what it points at, so the states stay when it goes, until it touches something else
			pointerType === "touch" ? document.addEventListener("pointerdown", ({ target: touchedNode }) => rowsNode.contains(touchedNode) || stopPointing(), { once: true }) : stopPointing();
		},
		onKeydown(keyEvent) {
			const { firstShown, lastShown } = bandsNow, hereIndex = pointedIndex === -1 ? lastShown + 1 : pointedIndex;
			const nextIndex = { ArrowLeft: Math.max(firstShown, hereIndex - 1), ArrowRight: Math.min(lastShown, pointedIndex === -1 ? firstShown : hereIndex + 1), Home: firstShown, End: lastShown, Escape: pointedIndex === -1 ? undefined : -1 }[keyEvent.key];
			if (nextIndex !== undefined && keyEvent.target === rowsNode && !keyEvent.altKey && !keyEvent.ctrlKey && !keyEvent.metaKey) {
				keyEvent.preventDefault();
				pointBucket(nextIndex);
			}
		}
	});
	/** Draws the stretch that the charts of the same time show, or the whole time. */
	const drawStretch = () => {
		const { bandRows, momentList, startDates, isDateOnly, stretchLength, edgeTimes, knownUntil } = bandsNow, sharedIndexes = sharedStretch ? momentList.flatMap((bucketMoment, bucketIndex) => sharedStretch.has(bucketMoment) ? [bucketIndex] : []) : [];
		const firstShown = sharedIndexes[0] ?? 0, lastShown = sharedIndexes.at(-1) ?? momentList.length - 1, lastPlace = lastShown + 1, knownPlace = Math.min(lastPlace, axisPlace(edgeTimes, knownUntil));
		Object.assign(bandsNow, { firstShown, lastShown });
		for (const bandRow of bandRows) {
			const bandParts = drawnParts(bandRow.heldSpans, firstShown, lastPlace), placeOf = (partPlace) => partPlace / (lastPlace - firstShown) * 100;
			bandRow.lastState = bandParts.at(-1)?.untilPlace >= knownPlace - 1e-6 ? bandParts.at(-1).stateName : undefined;
			bandRow.lineNode.replaceChildren(...bandParts.map(({ stateName, fromPlace, untilPlace }) => el("i", { "data-state": stateName, style: { "inset-inline-start": `${roundPlace(placeOf(fromPlace - firstShown))}%`, "inline-size": `${roundPlace(placeOf(untilPlace - fromPlace))}%` } })));
		}
		marksNode.replaceChildren(...timeMarks(startDates.slice(firstShown, lastShown + 1), isDateOnly, stretchLength));
	};
	rowsNode.addEventListener("chart-moment", ({ detail: { stretchLength, sharedMoment } }) => {
		if (stretchLength === bandsNow.stretchLength) {
			// what only follows is not read aloud
			headNode.setAttribute("aria-live", "off");
			showBucket(sharedMoment === undefined ? -1 : bandsNow.momentList.indexOf(sharedMoment));
		}
	});
	rowsNode.addEventListener("chart-stretch", ({ detail: { stretchLength, sharedMoments } }) => {
		if (stretchLength === bandsNow.stretchLength) {
			headNode.setAttribute("aria-live", "off");
			sharedStretch = sharedMoments ? new Set(sharedMoments) : null;
			drawStretch();
			showBucket(-1);
		}
	});

	const changesNode = el("details", { class: "all-changes", onToggle: () => fillChanges() }, el("summary"));
	/** The latest first. It is built when a person opens it. */
	const fillChanges = () => {
		const shownChanges = !changesNode.open ? [] : bandsNow.bandRows.flatMap(({ itemName, heldSpans }) => heldSpans.map((heldSpan) => ({ ...heldSpan, itemName }))).sort((oneSpan, otherSpan) => otherSpan.fromTime - oneSpan.fromTime).slice(0, MOST_LISTED);
		// the line that opens it stays where it is, with its focus
		changesNode.querySelector("ul")?.remove();
		shownChanges.length > 0 && changesNode.append(el("ul", null, ...shownChanges.map(({ itemName, stateName, changeMoment, fromTime, untilTime, noteText }) => el("li", null,
			el("b", null, itemName), valueNode(stateName, { kind: "state" }), valueNode(changeMoment, { kind: "moment" }), el("span", null, valueNode(Math.round((untilTime - fromTime) / 1000), { kind: "period" })), noteText && el("small", null, noteText)
		))));
	};

	/** One row, new or drawn before. Its commands stay while they are the same. */
	const filledRow = ({ id: itemId, name: itemName = itemId, changes: changeList = [], menu: menuItems }) => {
		const menuText = JSON.stringify(menuItems), drawnRow = rowById.get(itemId), menuNode = drawnRow && drawnRow.menuText === menuText ? drawnRow.menuNode : menuItems && menuNodeOf(itemId, menuItems);
		const rowNode = drawnRow?.rowNode ?? el("band-row", { role: "listitem", onClick: ({ target: pressedNode }) => {
			pressedNode.closest("button, a, summary") || rowById.get(itemId).menuNode?.querySelector("button, a")?.click();
		} });
		const bandRow = { itemName, rowNode, menuNode, menuText, lineNode: el("band-line", { "aria-hidden": "true" }), stateNode: el("i"), ...heldStates(changeList, bandsNow.edgeTimes, bandsNow.knownUntil) };
		rowById.set(itemId, bandRow);
		rowNode.classList.toggle("has-press", Boolean(menuNode));
		[...rowNode.children].forEach((partNode) => { partNode !== menuNode && partNode.remove(); });
		rowNode.prepend(el("b", null, itemName), bandRow.lineNode, bandRow.stateNode);
		menuNode && !menuNode.isConnected && rowNode.append(menuNode);
		return bandRow;
	};
	hostNode.mltUpdate = ({ items: itemList, moments: momentList, eachLasts: stretchLength, countedAt, label: bandsLabel, maxShown = MOST_ROWS }) => {
		try {
			if (!(Number.isInteger(maxShown) && maxShown > 0)) {
				throw new TypeError(`The maxShown of states over time is a whole number above zero, not ${maxShown}`);
			}
			const edgeTimes = bucketTimes(momentList, stretchLength), pointedMoment = bandsNow?.momentList[pointedIndex], isMoreOpen = rowsNode.querySelector(".more-bands")?.open === true, focusedNode = hostNode.contains(document.activeElement) && document.activeElement;
			bandsNow = { momentList, stretchLength, edgeTimes, isDateOnly: ["day", "week", "month"].includes(stretchLength), startDates: momentList.map(momentDate), knownUntil: countedAt === undefined ? Date.now() : knownTime(countedAt) };
			const keptIds = new Set(itemList.map(({ id: itemId }) => itemId));
			[...rowById.keys()].forEach((itemId) => { keptIds.has(itemId) || rowById.delete(itemId); });
			bandsNow.bandRows = itemList.map(filledRow);
			const rowNodes = bandsNow.bandRows.map(({ rowNode }) => rowNode), moreNodes = rowNodes.slice(maxShown);
			bandsLabel ? rowsNode.setAttribute("aria-label", bandsLabel) : rowsNode.removeAttribute("aria-label");
			rowsNode.replaceChildren(...rowNodes.slice(0, maxShown), ...moreNodes.length > 0 ? [el("details", { class: "more-bands", role: "listitem", open: isMoreOpen }, el("summary", null, el("span", { class: "chart-rest" }, el("small", null, moreNodes.length))), el("bands-more", { role: "list" }, ...moreNodes))] : []);
			drawStretch();
			showBucket(pointedMoment === undefined ? -1 : momentList.indexOf(pointedMoment));
			fillChanges();
			rowsNode.parentNode === hostNode || hostNode.replaceChildren(headNode, rowsNode, marksNode, changesNode);
			focusedNode && focusedNode !== document.activeElement && focusedNode.isConnected && focusedNode.focus({ preventScroll: true });
		} catch (bandsError) {
			hostNode.replaceChildren(el("p", { role: "alert" }, bandsError.message));
		}
		return true;
	};
	hostNode.mltUpdate(givenData);
	return hostNode;
}
