// An item as it is shown and opened, the same everywhere. See docs/controls.md, "An item".

import { LEVEL_ICONS, setLevel } from "./levels.js";
import { el, safeUrl } from "./markup.js";
import { momentNode, valueNode } from "./values.js";

/** The picture of each state of a step. A state that is not here is still to do. */
const STEP_ICONS = { done: "check", now: "run", failed: "warn", skipped: "next" };

/** The one box of an item. With a `command` it is a button of a list, else it stands in a menu or in a box, to be read. With `isRow` one to read stands in a list, beside those that are pressed. */
export function itemNode({ icon: iconName, picture: pictureAddress, name: shownName, lines: shownLines = [], state: stateName, count: shownCount, progress: shownProgress, checked: checkMoment, tags: shownTags, command: commandName, argument: commandArgument, group: groupName, isPressed, isRow }) {
	// a picture that does not come gives its place back to the one of the kind
	const pictureNode = safeUrl(pictureAddress) && el("img", { src: pictureAddress, alt: "", decoding: "async", referrerpolicy: "no-referrer", onError: () => pictureNode.remove() });
	return el(commandName ? "button" : isRow ? "div" : "pane-block", commandName
		? { type: "button", class: "tile", "data-i": iconName, "data-arg": commandArgument, "data-group": groupName, "mlt-click": commandName, "aria-pressed": isPressed === undefined ? null : String(isPressed) }
		: { class: isRow && "tile", "data-i": iconName },
		pictureNode, el("b", null, shownName), shownLines.filter(Boolean).map((shownLine) => shownLine.icon ? el("span", { "data-i": shownLine.icon }, shownLine.text) : el("span", null, shownLine)), shownProgress && el("span", null, valueNode(shownProgress, { kind: "progress" })),
		shownTags?.length > 0 && el("span", null, valueNode(shownTags, { kind: "tags" })),
		checkMoment && el("span", null, el("check-age", null, valueNode(checkMoment, { kind: "elapsed" }))),
		stateName ? valueNode(stateName, { kind: "state" }) : null, shownCount ? el("i", { class: "count" }, shownCount) : null);
}

/** The head of a group in a list. With a `command` its name is a button, and `isOpen` says whether the group is unfolded. `buttons` stand at its end. */
export function listHeadNode({ icon: iconName, name: shownName, count: shownCount, command: commandName, argument: commandArgument, isOpen, buttons: shownButtons = [] }) {
	const nameNode = el("span", null, shownName);
	return el("index-header", { "data-i": iconName },
		commandName ? el("button", { type: "button", class: "fold", "data-arg": commandArgument, "mlt-click": commandName, "aria-expanded": String(Boolean(isOpen)) }, el("menu-arrow"), nameNode) : nameNode,
		shownCount === undefined ? null : el("small", null, shownCount), ...shownButtons);
}

/** One row of a list of problems, with its cause and what to do next. With a `command` a press anywhere on it opens it, but for the buttons of `actNodes`. */
export function problemNode({ name: shownName, level: givenLevel, cause: causeText, next: nextText, moment: problemMoment, command: commandName, argument: commandArgument }, ...actNodes) {
	const nameNode = el("b", null, shownName);
	return setLevel(el("problem-row", null,
		commandName ? el("button", { type: "button", "mlt-click": commandName, "data-arg": commandArgument }, nameNode) : nameNode,
		problemMoment && momentNode(problemMoment), causeText && el("problem-cause", null, causeText), nextText && el("problem-next", null, nextText),
		actNodes.length > 0 && el("problem-acts", null, ...actNodes)), Object.hasOwn(LEVEL_ICONS, givenLevel) ? givenLevel : "warn");
}

/** What stands in a place with nothing in it: what comes there, and the buttons of the first step. A list hides it while it has a row. */
export const emptyNode = ({ icon: iconName, name: shownName, text: placeText }, ...actNodes) => el("empty-place", { "data-i": iconName },
	el("b", null, shownName), placeText && el("empty-text", null, placeText), actNodes.length > 0 && el("problem-acts", null, ...actNodes));

/** The line of places from the outermost to the one that is shown, which is the last and cannot be pressed. */
export const pathNode = (pathLabel, placeList) => el("nav", { class: "path-line", "aria-label": pathLabel }, el("ol", null, ...placeList.map(({ name: placeName, icon: iconName, command: commandName, argument: commandArgument }, placeIndex) =>
	el("li", null, placeIndex === placeList.length - 1
		? el("b", { "aria-current": "page", "data-i": iconName }, placeName)
		: el("button", { type: "button", "mlt-click": commandName, "data-arg": commandArgument, "data-i": iconName }, placeName)))));

/** One step of `ol.steps`: `{ name, state, hint, moment, reason, parts }`. The parts, such as hosts, are steps too. They tell the state where none is given, and are listed where they differ or say more. */
export function stepNode({ name: stepName, state: givenState, hint: stepHint, moment: stepMoment, reason: stepReason, parts: stepParts = [] }) {
	const partStates = new Set(stepParts.map(({ state: partState }) => Object.hasOwn(STEP_ICONS, partState) ? partState : "to-do"));
	const toldState = givenState ?? (partStates.has("failed") ? "failed" : partStates.has("now") || partStates.has("done") && partStates.has("to-do") ? "now" : ["to-do", "done", "skipped"].find((stateName) => partStates.has(stateName)));
	const stepState = Object.hasOwn(STEP_ICONS, toldState) ? toldState : "to-do";
	return el("li", { class: stepState, "data-i": STEP_ICONS[stepState] ?? "to-do", "aria-current": stepState === "now" && "step" },
		el("step-state", { class: `step-${stepState}` }), el("b", null, stepName), stepMoment && momentNode(stepMoment), stepHint && el("small", null, stepHint), stepReason && el("step-reason", null, stepReason),
		(partStates.size > 1 || stepParts.some((partData) => partData.reason || partData.hint)) && el("ul", { class: "steps step-parts" }, ...stepParts.map(stepNode)));
}

/** The entries that open an item: here, and by its address. An address is a text, or `true` where the service makes it on request. One that no tab opens is only shown, so a menu never has both. */
export const openEntries = ({ argument: itemArgument, isOpenable = false, address: itemAddress = "" }) => [
	isOpenable && { id: "open", argument: itemArgument },
	itemAddress && { id: itemAddress === true || /^https?:/iu.test(itemAddress) ? "open-tab" : "open-address", argument: itemArgument }
].filter(Boolean);
