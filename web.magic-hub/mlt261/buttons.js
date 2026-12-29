// The one set of buttons of an interface. See README, "One set of buttons".

import { el } from "./markup.js";

const iconOfButton = new Map();

/** Adds buttons to the set, `{ <icon>: [<name>, …] }`. A name that is there takes the new icon. */
export function addButtons(namesByIcon) {
	for (const [iconName, buttonNames] of Object.entries(namesByIcon)) {
		buttonNames.forEach((buttonName) => iconOfButton.set(buttonName, iconName));
	}
}

addButtons({
	add: ["add"], back: ["back"], check: ["confirm", "ok"], close: ["cancel", "clear", "close"], copy: ["copy"], install: ["install"], key: ["sign-in"], link: ["open-address"],
	logout: ["leave"], menu: ["menu"], more: ["show-more"], open: ["open", "open-tab"], remove: ["remove"], retry: ["new-version", "refresh", "retry"]
});

export const buttonIcon = (buttonName) => iconOfButton.get(buttonName);

/** A button of the set. Its icon comes with the name, and its words from the stylesheet of the language. */
export function buttonNode(buttonName, commandName, { argument: commandArgument, look: buttonLook, isPressed } = {}) {
	return el("button", {
		type: "button", class: `button-${buttonName}${buttonLook ? ` ${buttonLook}` : ""}`, "data-i": buttonIcon(buttonName),
		"data-arg": commandArgument, "mlt-click": commandName, "aria-pressed": isPressed === undefined ? null : String(isPressed)
	});
}
