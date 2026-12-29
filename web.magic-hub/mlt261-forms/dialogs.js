// The basic dialogs of an interface, each known by its ID. See README, "Dialogs".

import { buttonNode } from "../mlt261/buttons.js";
import { copyNode } from "../mlt261/copy.js";
import { el } from "../mlt261/markup.js";
import { ScreenModal } from "../mlt261/screens.js";
import { Form } from "./form.js";

/** What each has where the data says nothing. One with no command has the button OK alone, which closes it. */
const BASIC_DIALOGS = {
	"message": { kind: "info" },
	"error": { kind: "error" },
	"confirm": { icon: "question", commands: ["confirm"] },
	"confirm-word": { icon: "question", commands: ["confirm"], needsWord: true },
	"ask-value": { icon: "question", commands: ["ok"] },
	"link": { icon: "link" },
	"leave": { kind: "alert", commands: ["leave"] },
	"sign-in-ways": { icon: "key" },
	"sign-in-address": { icon: "key", fields: [{ name: "address", kind: "mail", required: true, autocomplete: "username" }], commands: ["sign-in"] },
	"sign-in-code": { icon: "key", fields: [{ name: "code", kind: "text", required: true, autocomplete: "one-time-code" }], commands: ["sign-in"] },
	"sign-in-password": { icon: "key", fields: [{ name: "address", kind: "mail", required: true, autocomplete: "username" }, { name: "password", kind: "password", required: true, autocomplete: "current-password" }], commands: ["sign-in"] },
	"new-version": { kind: "info", commands: ["new-version"] },
	"install": { icon: "install" },
	"offline": { kind: "alert", commands: ["retry"] },
	"connecting": { kind: "info" },
	"expired": { kind: "alert", commands: ["sign-in"] },
	"refused": { kind: "error" },
	"obsolete": { kind: "alert", commands: ["refresh"] }
};
const KIND_ICON = { alert: "warn", error: "warn", danger: "warn", info: "info", success: "check" };

class ScreenDialog extends ScreenModal {
	/** What the person did: `{ command, values, result }`, or nothing where the box was closed. */
	answer;

	#giveAnswer;
	#failAnswer;
	#dialogForm = null;
	#startNode = null;
	#askedCommand = null;
	#isSending = false;

	constructor(templateSet, dialogId, dialogRow, dialogData, formOptions) {
		super(templateSet, templateSet.has(`dialog-${dialogId}`) ? `dialog-${dialogId}` : undefined);
		const {
			kind: dialogKind = dialogData.icon ? undefined : dialogRow.kind, icon: iconName = dialogData.kind ? KIND_ICON[dialogKind] : dialogRow.icon ?? KIND_ICON[dialogKind],
			title: titleText, text: bodyText, about: aboutNodes = [], detail: detailText, link: linkAddress,
			formId = dialogId, fields: addedFields = [], values: startValues, commands: commandNames = dialogRow.commands ?? [],
			word: neededWord, plan: planName, askPlan, blocks: readBlocks, send: sendValues
		} = dialogData;
		if (dialogRow.needsWord && !neededWord) {
			throw new Error(`mlt: the dialog '${dialogId}' needs a word`);
		}
		this.answer = new Promise((giveAnswer, failAnswer) => {
			this.#giveAnswer = giveAnswer;
			this.#failAnswer = failAnswer;
		});
		const formFields = [...dialogRow.fields ?? [], ...addedFields], shownNodes = [aboutNodes].flat().filter(Boolean), linkNode = linkAddress ? copyNode(linkAddress) : null;
		let commandsNode = el("view-commands", null, buttonNode("ok", "close", { look: "main" }));
		if (commandNames.length > 0) {
			this.#dialogForm = new Form({ id: formId, fields: formFields, commands: commandNames.map((commandName) => ({ name: commandName, isDanger: dialogKind === "danger", word: neededWord, plan: planName })) }, {
				templates: templateSet, ...formOptions, blocks: readBlocks, values: startValues, plan: askPlan,
				send: async (commandName, formValues) => {
					this.#isSending = true;
					try {
						this.#giveAnswer({ command: commandName, values: formValues, result: await sendValues?.(formValues, commandName) });
					} catch (sendError) {
						// a box closed meanwhile shows no refusal
						this.status === "active" || this.#failAnswer(sendError);
						throw sendError;
					} finally {
						this.#isSending = false;
					}
					this.status === "active" && this.plane.closeModal();
				}
			});
			commandsNode = this.#dialogForm.node;
			commandsNode.querySelector("form-commands").prepend(buttonNode("cancel", "close"));
			// with nothing to fill in first, the word and the plan are there at once
			this.#askedCommand = (neededWord || planName) && formFields.length === 0 ? commandNames[0] : null;
		}
		// one that cannot be undone starts on Cancel, so a stray Enter key does nothing
		this.#startNode = linkNode ? linkNode.firstElementChild : this.#dialogForm && dialogKind !== "danger" ? null : commandsNode.querySelector(":is(form-commands, view-commands) > button");
		if (dialogKind) {
			this.screen.dataset.kind = dialogKind;
		} else {
			this.screen.dataset.tone = iconName;
		}
		this.screen.querySelector("header-body")?.append(titleText instanceof Node ? titleText : el("b", { class: titleText ? null : `dialog-${dialogId}` }, titleText));
		this.screen.querySelector(".button-close")?.setAttribute("mlt-click", "close");
		const bodyNode = this.screen.querySelector("modal-body");
		bodyNode.querySelector("view-image")?.setAttribute("data-i", iconName);
		// the places are found before the first is filled, because what comes from the application may hold such names too
		const bodyParts = [
			["view-text", [bodyText instanceof Node ? bodyText : el("view-text", { class: bodyText || shownNodes.length > 0 ? null : dialogId }, bodyText), ...shownNodes, ...linkNode ? [linkNode] : []]],
			["view-detail", detailText ? [el("view-detail", null, el("details", null, el("summary", { class: "more-detail" }), el("p", null, detailText)))] : []],
			["view-commands", [commandsNode]]
		].map(([placeName, partNodes]) => [bodyNode.querySelector(placeName), partNodes]);
		for (const [placeNode, partNodes] of bodyParts) {
			placeNode ? placeNode.replaceWith(...partNodes) : bodyNode.append(...partNodes);
		}
		if (dialogId === "message" && !this.#dialogForm && !linkNode && shownNodes.length === 0) {
			// a press that ends the selecting of a text closes nothing
			this.screen.addEventListener("click", () => {
				this.status === "active" && getSelection().isCollapsed && this.plane.closeModal();
			});
		}
	}

	get name() {
		return "screen-dialog";
	}

	/** Whether something is typed that no command has taken. */
	get isTouched() {
		return this.#dialogForm !== null && this.#dialogForm.isTouched;
	}

	onEnter() {
		super.onEnter();
		// a long one starts on its text, so that the keys scroll it
		const isLong = this.#startNode && this.body.scrollHeight > this.body.clientHeight;
		if (isLong) {
			this.body.tabIndex = -1;
		}
		(isLong ? this.body : this.#startNode ?? this.#dialogForm).focus();
		this.#askedCommand && this.#dialogForm.submit(this.#askedCommand);
	}

	/** Escape and a press beside the box throw away nothing typed. The buttons of the box do. */
	onEvent(commandName) {
		if (commandName === "close" || commandName === "click-button-close") {
			commandName === "click-button-close" && this.isTouched || this.plane.closeModal();
			return true;
		}
		return undefined;
	}

	onDestroy() {
		super.onDestroy();
		this.#isSending || this.#giveAnswer();
	}
}

/** The basic dialogs for `addDialogs` of a plane. `formOptions` are those of a form that hold for each: `controls` and `records`. */
export const basicDialogs = (formOptions = {}) => Object.fromEntries(Object.entries(BASIC_DIALOGS).map(([dialogId, dialogRow]) => [dialogId, (dialogPlane, dialogData) =>
	dialogPlane.enter(new ScreenDialog(dialogPlane.templates, dialogId, dialogRow, dialogData, formOptions)).answer
]));
