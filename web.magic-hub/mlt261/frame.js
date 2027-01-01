// The page of another address inside this one. See docs/controls.md, "A page in a frame".

import { buttonNode } from "./buttons.js";
import { el } from "./markup.js";

/** A frame that says that it waits until its page is there. `frameTitle` is its name for a screen reader, and `sandbox` the rights of its page. */
export function frameNode(pageAddress, frameTitle, { command: commandName, sandbox: givenRights } = {}) {
	const innerFrame = el("iframe", { src: pageAddress, title: frameTitle, referrerpolicy: "no-referrer", sandbox: givenRights }), outerFrame = el("view-frame", { "data-i": "connect", "aria-busy": "true" }, innerFrame, commandName && buttonNode("menu", commandName));
	innerFrame.addEventListener("load", () => outerFrame.removeAttribute("aria-busy"));
	return outerFrame;
}
