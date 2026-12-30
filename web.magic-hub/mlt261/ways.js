// The ways of a sign-in, each a button by its ID. See docs/controls.md, "The ways of a sign-in".

import { el } from "./markup.js";
import { syncList } from "./sync-list.js";

/** Shows these ways in `listNode`, each `{ id, name, icon, state, reason }`. A press raises the command with the ID. One that is waiting or not ready cannot be pressed, and a refused one can be tried again. */
export const showWays = (listNode, wayList, { command: commandName = "sign-in" } = {}) => syncList(listNode, wayList, {
	build({ id: wayId, name: wayName, icon: iconName = "key", state: wayState, reason: refusalReason }) {
		const isClosed = wayState === "waiting" || wayState === "unready";
		return el("button", {
			type: "button", class: `provider button-way-${wayId}`, "data-i": iconName, "data-state": wayState,
			"mlt-click": !isClosed && commandName, "data-arg": !isClosed && wayId, "aria-disabled": isClosed && "true", "aria-busy": wayState === "waiting" && "true"
		}, wayName, refusalReason && el("small", null, refusalReason));
	}
});
