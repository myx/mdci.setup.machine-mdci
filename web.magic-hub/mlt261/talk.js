// What was said, in its order, with a line to write in. See docs/controls.md, "A conversation".

import { buttonNode } from "./buttons.js";
import { EndList } from "./end-list.js";
import { el } from "./markup.js";
import { syncList } from "./sync-list.js";
import { addTypedLine } from "./typed-line.js";
import { momentNode, textNodes } from "./values.js";

/** A message with more letters or more lines than these folds. */
const FOLD_LENGTH = 1200, FOLD_LINES = 16;

export class TalkView {
	#listNode;
	#drawText;
	#endList;
	/** The long messages that a person opened. */
	#openIds = new Set();

	constructor(talkNode, { label: talkLabel, onSend: sendText = null, onType: tellText = () => {}, typedText = "", drawText = (messageData) => textNodes(messageData.text) }) {
		this.#drawText = drawText;
		this.#listNode = el("talk-list", { role: "log", "aria-label": talkLabel, tabindex: "0" });
		this.#endList = new EndList(talkNode, this.#listNode);
		if (sendText) {
			const fieldNode = el("textarea", { rows: "1", placeholder: " " });
			fieldNode.value = typedText;
			addTypedLine(talkNode, fieldNode, { name: "message", button: "send", onSend: sendText, onType: tellText, onSent: () => this.#endList.goToEnd() });
		}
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
}
