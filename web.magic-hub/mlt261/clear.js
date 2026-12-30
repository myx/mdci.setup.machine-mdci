// The cross that empties a search. See docs/controls.md, "A search".

import { buttonNode } from "./buttons.js";

/** The stylesheet shows it only while there is a text, and tells that by the placeholder, so a text set by code counts too. */
export function clearNode(inputNode) {
	const crossNode = buttonNode("clear", null);
	inputNode.placeholder ||= " ";
	crossNode.addEventListener("click", () => {
		inputNode.value = "";
		inputNode.dispatchEvent(new InputEvent("input", { bubbles: true }));
		inputNode.focus();
	});
	return crossNode;
}
