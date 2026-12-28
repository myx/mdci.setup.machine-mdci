// The box that gives an address. See README, "A box with an address".

import { ScreenModal } from "../mlt261/screens.js";
import { FIELD_KINDS } from "./field-kinds.js";

/** A modal with a link to press and a button that copies it, after the text of the box. The page writes the words and the commands. */
export class ScreenLink extends ScreenModal {
	constructor(templateSet, linkAddress, templateName) {
		super(templateSet, templateName);
		const linkControl = FIELD_KINDS.copy();
		linkControl.write(linkAddress);
		this.screen.querySelector("view-text").after(linkControl.node);
		this.focusNode = linkControl.node.firstElementChild;
	}
}
