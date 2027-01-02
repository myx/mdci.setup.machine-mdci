// The basic dialogs of an interface, each known by its ID. See docs/dialogs.md.

import { buttonNode } from "../mlt261/buttons.js";
import { copyNode } from "../mlt261/copy.js";
import { LEVEL_ICONS, levelNode } from "../mlt261/levels.js";
import { el } from "../mlt261/markup.js";
import { ScreenModal } from "../mlt261/screens.js";
import { Form, formOf } from "./form.js";

/** What each has where the data says nothing. One with no command has the button OK alone, which closes it. */
const BASIC_DIALOGS = {
	"message": { kind: "info" },
	"error": { kind: "error" },
	"confirm": { icon: "question", commands: ["confirm"] },
	"confirm-word": { icon: "question", commands: ["confirm"], needsWord: true },
	"ask-value": { icon: "question", commands: ["ok"] },
	"link": { icon: "link" },
	"link-blocked": { icon: "link" },
	"leave": { kind: "alert", commands: ["leave"] },
	"sign-in-ways": { icon: "key" },
	"sign-in-address": { icon: "key" },
	"sign-in-code": { icon: "key" },
	"sign-in-password": { icon: "key" },
	"new-version": { kind: "info", commands: ["new-version"] },
	"install": { icon: "install" },
	"offline": { kind: "alert", commands: ["retry"] },
	"connecting": { kind: "info" },
	"expired": { kind: "alert", commands: ["sign-in"] },
	"refused": { kind: "error" },
	"obsolete": { kind: "alert", commands: ["refresh"] }
};
/** The level that each kind of a box tells. */
const KIND_LEVEL = { alert: "warn", error: "error", danger: "danger", info: "info", success: "done" };

class ScreenDialog extends ScreenModal {
	/** What the person did: `{ command, values, result }`, or nothing where the box was closed. */
	answer;

	#giveAnswer;
	#failAnswer;
	#dialogForm = null;
	#startNode = null;
	#askedCommand = null;
	#isSending = false;
	/** The question before typed text is dropped, and where the person was typing. Empty while nothing is asked. */
	#askNodes = [];
	#typedNode = null;

	constructor(templateSet, dialogId, dialogRow, dialogData, formOptions) {
		super(templateSet, templateSet.has(`dialog-${dialogId}`) ? `dialog-${dialogId}` : undefined);
		// a form that was added under its ID brings its picture, its fields and its commands
		const knownForm = formOf(dialogData.formId ?? dialogId);
		const {
			kind: dialogKind = dialogData.icon ? undefined : dialogRow.kind, icon: iconName = dialogData.kind ? LEVEL_ICONS[KIND_LEVEL[dialogKind]] : knownForm?.icon ?? dialogRow.icon ?? LEVEL_ICONS[KIND_LEVEL[dialogKind]],
			title: titleText, titleShort: titleShortText, text: bodyText, about: aboutNodes = [], detail: detailText, link: linkAddress,
			formId = dialogId, fields: addedFields = [], values: startValues, commands: commandNames = knownForm?.commands ?? dialogRow.commands ?? [],
			word: neededWord, plan: planName, askPlan, blocks: readBlocks, send: sendValues
		} = dialogData;
		const dialogTitle = titleShortText ?? titleText;
		if (dialogRow.needsWord && !neededWord) {
			throw new Error(`mlt: the dialog '${dialogId}' needs a word`);
		}
		this.answer = new Promise((giveAnswer, failAnswer) => {
			this.#giveAnswer = giveAnswer;
			this.#failAnswer = failAnswer;
		});
		const formFields = [...knownForm?.fields ?? [], ...addedFields], shownNodes = [aboutNodes].flat().filter(Boolean), linkNode = linkAddress ? copyNode(linkAddress) : null;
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
			// who types on or sends has answered the question
			["input", "submit"].forEach((eventName) => commandsNode.addEventListener(eventName, () => this.#dropQuestion()));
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
		this.screen.querySelector("header-body")?.append(dialogTitle instanceof Node ? dialogTitle : el("b", { class: dialogTitle ? null : `dialog-${knownForm ? formId : dialogId}` }, dialogTitle));
		this.screen.querySelector(".button-close")?.setAttribute("mlt-click", "close");
		const bodyNode = this.screen.querySelector("modal-body");
		bodyNode.querySelector("view-image")?.setAttribute("data-i", iconName);
		// the places are found before the first is filled, because what comes from the application may hold such names too
		const bodyParts = [
			["view-text", [...dialogKind ? [levelNode(KIND_LEVEL[dialogKind])] : [], bodyText instanceof Node ? bodyText : el("view-text", { class: bodyText || shownNodes.length > 0 ? null : dialogId }, bodyText), ...shownNodes, ...linkNode ? [linkNode] : []]],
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

	#dropQuestion() {
		this.#askNodes.forEach((askNode) => askNode.remove());
		this.#askNodes = [];
		this.screen.querySelector("form-commands").classList.remove("ui-hide");
	}

	/** With something typed only Cancel closes at once. Escape, the head and a press beside the box ask first, and the same again goes back to the text. */
	onEvent(commandName, commandData, targetNode) {
		if (!["close", "click-button-close", "keep-typed", "drop-typed"].includes(commandName)) {
			return undefined;
		}
		if (this.#isSending && commandName === "click-button-close" && this.isTouched) {
			return true;
		}
		if (commandName === "drop-typed" || this.#isSending || !this.isTouched || targetNode?.matches(".button-cancel")) {
			this.plane.closeModal();
		} else if (this.#askNodes.length > 0) {
			this.#dropQuestion();
			(this.#typedNode ?? this.#dialogForm).focus();
		} else {
			const formCommands = this.screen.querySelector("form-commands");
			this.#typedNode = this.#dialogForm.node.contains(document.activeElement) ? document.activeElement : null;
			this.#askNodes = [el("view-text", { class: "leave", role: "alert" }), el("view-commands", null, buttonNode("back", "keep-typed", { look: "main" }), buttonNode("leave", "drop-typed", { look: "danger" }))];
			formCommands.classList.add("ui-hide");
			formCommands.after(...this.#askNodes);
			this.#askNodes[1].firstElementChild.focus();
		}
		return true;
	}

	onDestroy() {
		super.onDestroy();
		this.#isSending || this.#giveAnswer();
	}
}

/** The basic dialogs for `addDialogs` of a plane. `formOptions` are those of a form that hold for each: `controls`, `records`, `find` and `findChosen`. */
export const basicDialogs = (formOptions = {}) => Object.fromEntries(Object.entries(BASIC_DIALOGS).map(([dialogId, dialogRow]) => [dialogId, (dialogPlane, dialogData) =>
	dialogPlane.enter(new ScreenDialog(dialogPlane.templates, dialogId, dialogRow, dialogData, formOptions)).answer
]));
