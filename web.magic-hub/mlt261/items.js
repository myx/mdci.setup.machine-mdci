// An item as it is shown and opened, the same everywhere. See README, "One item, one box".

import { el } from "./markup.js";

/** The one box of an item. With a `command` it is a button of a list, else it stands in a menu or in a box, to be read. */
export function itemNode({ icon: iconName, name: shownName, lines: shownLines = [], state: stateName, count: shownCount, command: commandName, argument: commandArgument, group: groupName, isPressed }) {
	return el(commandName ? "button" : "pane-block", commandName
		? { type: "button", class: "tile", "data-i": iconName, "data-arg": commandArgument, "data-group": groupName, "mlt-click": commandName, "aria-pressed": isPressed === undefined ? null : String(isPressed) }
		: { "data-i": iconName },
		el("b", null, shownName), shownLines.filter(Boolean).map((shownLine) => el("span", null, shownLine)),
		stateName ? el("i", { class: "state", "data-state": stateName }) : null, shownCount ? el("i", { class: "count" }, shownCount) : null);
}

/** The entries that open an item: here, in a tab beside, and by its address. Each menu shows these, and only those that are possible. */
export const openEntries = ({ argument: itemArgument, isOpenable = false, address: itemAddress = "" }) => [
	isOpenable && { id: "open", icon: "open", argument: itemArgument },
	itemAddress && { id: "open-tab", icon: "open", argument: itemArgument },
	itemAddress && { id: "open-address", icon: "link", argument: itemArgument }
].filter(Boolean);
