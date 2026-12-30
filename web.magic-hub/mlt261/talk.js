// What was said, in its order, with a line to write in. See docs/controls.md, "A conversation".

import { buttonNode } from "./buttons.js";
import { EndList } from "./end-list.js";
import { el, setText } from "./markup.js";
import { syncList } from "./sync-list.js";
import { momentNode, textNodes } from "./values.js";

/** A message with more letters or more lines than these folds. */
const FOLD_LENGTH = 1200, FOLD_LINES = 16;

export class TalkView {
	#talkNode;
	#listNode;
	#drawText;
	#endList;
	/** The long messages that a person opened. */
	#openIds = new Set();

	constructor(talkNode, { label: talkLabel, onSend: sendText = null, onType: tellText = () => {}, typedText = "", drawText = (messageData) => textNodes(messageData.text) }) {
		this.#talkNode = talkNode;
		this.#drawText = drawText;
		this.#listNode = el("talk-list", { role: "log", "aria-label": talkLabel, tabindex: "0" });
		this.#endList = new EndList(talkNode, this.#listNode);
		sendText && this.#addLine(sendText, tellText, typedText);
	}

	/** Show these messages, the oldest first: `{ id, writer, moment, state, text, isOwn }`. */
	show(messageList) {
		const listNode = this.#listNode;
		this.#endList.show(messageList.at(-1)?.id, (seenId) => {
			const seenIndex = messageList.findIndex(({ id: messageId }) => messageId === seenId);
			return seenIndex < 0 ? 0 : messageList.length - 1 - seenIndex;
		}, () => syncList(listNode, messageList, { build: (messageData) => {
			const messageText = String(messageData.text ?? ""), messageNode = el("talk-message", { class: messageData.isOwn && "own" },
				el("talk-head", null, el("b", null, messageData.writer), messageData.moment && momentNode(messageData.moment), messageData.state && el("i", { class: "state", "data-state": messageData.state })),
				el("talk-text", null, this.#drawText(messageData)));
			if (!this.#openIds.has(messageData.id) && (messageText.length > FOLD_LENGTH || messageText.split("\n").length > FOLD_LINES)) {
				const openButton = buttonNode("show-more", null, { look: "command" });
				openButton.mltClick = () => {
					this.#openIds.add(messageData.id);
					messageNode.classList.remove("folded");
					openButton.remove();
					// the pressed button is gone, and the list takes the keys that scroll
					listNode.focus({ preventScroll: true });
				};
				messageNode.classList.add("folded");
				messageNode.append(openButton);
			}
			return messageNode;
		} }));
	}

	#addLine(sendText, tellText, typedText) {
		const fieldNode = el("textarea", { rows: "1", placeholder: " " }), sendButton = buttonNode("send", null, { look: "command" }), faultNode = el("p", { role: "alert" });
		const followText = () => {
			// for a browser with no `field-sizing`
			fieldNode.rows = Math.min(8, fieldNode.value.split("\n").length);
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
				this.#endList.goToEnd();
				if (document.activeElement === document.body || this.#talkNode.contains(document.activeElement)) {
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
			if (keyEvent.key === "Enter" && !keyEvent.shiftKey && !keyEvent.isComposing && !matchMedia("(pointer: coarse)").matches) {
				keyEvent.preventDefault();
				sendLine();
			}
		});
		fieldNode.value = typedText;
		followText();
		this.#talkNode.append(el("talk-line", null, el("label", { class: "label-message" }, fieldNode), sendButton), faultNode);
	}
}
