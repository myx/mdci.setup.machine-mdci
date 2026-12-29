// The box that gives an address. See README, "A box with an address".

import { copyNode } from "../mlt261/copy.js";
import { ScreenModal } from "../mlt261/screens.js";

/** A modal with a link to press and a button that copies it, after the text of the box. The page writes the words and the commands. */
export class ScreenLink extends ScreenModal {
	constructor(templateSet, linkAddress, templateName) {
		super(templateSet, templateName);
		const linkCopy = copyNode(linkAddress);
		this.screen.querySelector("view-text").after(linkCopy);
		this.focusNode = linkCopy.firstElementChild;
	}
}
