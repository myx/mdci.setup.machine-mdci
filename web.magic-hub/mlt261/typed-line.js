// The line under a conversation or an output: what is typed in it goes to the application. See docs/controls.md, "A conversation".

import { buttonNode } from "./buttons.js";
import { el, setText } from "./markup.js";

/** Adds the line to the end of `viewNode`. A text stays in `fieldNode` until it is sent, and a failure is said below it. */
export function addTypedLine(viewNode, fieldNode, { name: lineName, button: buttonName, onSend: sendText, onType: tellText = () => {}, onSent: followSent }) {
	const hasManyLines = fieldNode.localName === "textarea", sendButton = buttonNode(buttonName, null, { look: "command" }), faultNode = el("p", { role: "alert" });
	const followText = () => {
		if (hasManyLines) {
			// for a browser with no `field-sizing`
			fieldNode.rows = Math.min(8, fieldNode.value.split("\n").length);
		}
		fieldNode.value.trim() ? sendButton.removeAttribute("aria-disabled") : sendButton.setAttribute("aria-disabled", "true");
	};
	const sendLine = async () => {
		const sentText = fieldNode.value;
		if (!sentText.trim() || sendButton.hasAttribute("aria-busy")) {
			return;
		}
		sendButton.setAttribute("aria-busy", "true");
		setText(faultNode, "");
		try {
			await sendText(sentText);
			// what was typed meanwhile is not sent yet
			if (fieldNode.value === sentText) {
				fieldNode.value = "";
				followText();
				tellText("");
			}
			followSent();
			if (document.activeElement.contains(viewNode) || viewNode.contains(document.activeElement)) {
				fieldNode.focus({ preventScroll: true });
			}
		} catch (sendError) {
			setText(faultNode, sendError.message);
		}
		sendButton.removeAttribute("aria-busy");
	};
	sendButton.mltClick = sendLine;
	fieldNode.addEventListener("input", () => {
		followText();
		tellText(fieldNode.value);
	});
	fieldNode.addEventListener("keydown", (keyEvent) => {
		// the keyboard of a phone has no other key for a new line
		if (keyEvent.key === "Enter" && !keyEvent.isComposing && !(hasManyLines && (keyEvent.shiftKey || matchMedia("(pointer: coarse)").matches))) {
			keyEvent.preventDefault();
			sendLine();
		}
	});
	followText();
	viewNode.append(el("talk-line", null, el("label", { class: `label-${lineName}` }, fieldNode), sendButton), faultNode);
}
