// The one set of buttons of an interface. See docs/commands.md, "The set of buttons".

import { el } from "./markup.js";

const iconOfButton = new Map();

/** Adds buttons to the set, `{ <icon>: [<name>, …] }`. A name that is there takes the new icon. */
export function addButtons(namesByIcon) {
	for (const [iconName, buttonNames] of Object.entries(namesByIcon)) {
		buttonNames.forEach((buttonName) => iconOfButton.set(buttonName, iconName));
	}
}

addButtons({
	add: ["add"], back: ["back", "calendar-back", "move-earlier"], check: ["confirm", "ok", "take-hours"], close: ["cancel", "clear", "close", "hide"], copy: ["copy", "copy-table", "other-days"], install: ["install"], key: ["sign-in"], link: ["open-address"],
	logout: ["leave"], menu: ["menu"], more: ["show-more"], newest: ["newest"], next: ["calendar-on", "go", "move-later", "move-to", "next-gone"], open: ["open"], question: ["help"], "open-tab": ["open-tab"], remove: ["remove"], reset: ["reset"], run: ["run"], retry: ["new-version", "refresh", "retry"], save: ["save"], send: ["send"], stop: ["stop"], turn: ["turn-order"]
});

export const buttonIcon = (buttonName) => iconOfButton.get(buttonName);

/** A button of the set. Its icon comes with the name, and its words from the stylesheet of the language. */
export function buttonNode(buttonName, commandName, { argument: commandArgument, look: buttonLook, isPressed } = {}) {
	return el("button", {
		type: "button", class: `button-${buttonName}${buttonLook ? ` ${buttonLook}` : ""}`, "data-i": buttonIcon(buttonName),
		"data-arg": commandArgument, "mlt-click": commandName, "aria-pressed": isPressed === undefined ? null : String(isPressed)
	});
}
