// A form built from its declaration, on a template of the application where there is one. See docs/forms.md.

import { buttonIcon } from "../mlt261/buttons.js";
import { el } from "../mlt261/markup.js";
import { FieldGroup } from "./field-group.js";

const formById = new Map();

/** Adds forms by their IDs, `{ <id>: { icon, fields, commands } }`, the commands by their names. An ID that is there takes the new one. */
export function addForms(formsById) {
	for (const [formId, formParts] of Object.entries(formsById)) {
		formById.set(formId, formParts);
	}
}

export const formOf = (formId) => formById.get(formId);

addForms({
	"sign-in-address": { fields: [{ name: "address", kind: "mail", required: true, autocomplete: "username" }], commands: ["sign-in"] },
	"sign-in-code": { fields: [{ name: "code", kind: "string", required: true, autocomplete: "one-time-code" }], commands: ["sign-in"] },
	"sign-in-password": { fields: [{ name: "address", kind: "mail", required: true, autocomplete: "username" }, { name: "password", kind: "password", required: true, autocomplete: "current-password" }], commands: ["sign-in"] }
});

export class Form {
	/** The `<form>`, for the application to put on screen. */
	node;

	#fieldGroup;
	#messageNode = el("form-message", { role: "alert" });
	#commandList;
	#sendValues;
	#askPlan;
	/** What stands before a command that asks first: `{ commandName, reviewNode, wordGroup }`. */
	#openReview = null;
	#changeCount = 0;
	#formState = "open";
	#isTouched = false;

	/**
	 * `formData` is `{ id, title, fields, commands }`, as the service gives it. What it leaves out comes from the form added under that ID.
	 * `send(commandName, formValues)` does the work and returns a promise. It rejects with an Error that may carry `fields`: a text by field name.
	 * `plan(planName, formValues)` gives what to show before a command that names a plan: an element or a list, or a promise of it.
	 * `values` start the fields, as those of an earlier run. `templates` is a TemplateSet: `form-<id>` in it replaces the layout.
	 * `controls` is `{ byName, byKind }`, and `records(collectionName)` gives the options of a field of the kind `record`.
	 * `find(fieldData, findText)` asks the service for the options of a field with `isRemote`, and gives a promise of them, or of `{ rows, hasMore }`. A third argument `{ from }` counts the rows read so far.
	 * `findChosen(fieldData, chosenIds)` gives a promise of the options of these IDs, for chosen ones that came with no name. One it leaves out is there no more.
	 * `blocks(fieldData)` gives what a field of the kind `block` shows: an element or a list, or a promise of it.
	 */
	constructor(givenData, { send: sendValues, plan: askPlan, values: startValues = {}, templates: templateSet = null, controls: ownControls = {}, records: readRecords = () => [], find: findOptions, findChosen: findChosenOptions, blocks: readBlocks }) {
		const formData = { ...formOf(givenData.id), ...givenData };
		if (!formData.fields) {
			throw new Error(`mlt: no form '${formData.id}', and it brings no fields`);
		}
		this.#sendValues = sendValues;
		this.#askPlan = askPlan;
		this.#commandList = (formData.commands ?? ["confirm"]).map((commandData) => typeof commandData === "string" ? { name: commandData } : commandData);
		this.#fieldGroup = new FieldGroup(formData.fields, { controls: ownControls, records: readRecords, find: findOptions, findChosen: findChosenOptions, blocks: readBlocks }, startValues);
		const commandNodes = this.#commandList.map((commandData) =>
			el("button", { type: "submit", value: commandData.name, "data-icon": commandData.icon ?? (commandData.label ? null : buttonIcon(commandData.name)), class: [commandData.label ? "" : `button-${commandData.name}`, commandData.isDanger ? "danger" : ""].filter(Boolean).join(" ") || null }, commandData.label));
		const freeNodes = new Map([
			...[...this.#fieldGroup.nodes].map(([fieldName, rowNode]) => [`form-field ${fieldName}`, rowNode]),
			["form-message", this.#messageNode],
			["form-commands", el("form-commands", null, ...commandNodes)]
		]);
		const titleNode = formData.title ? el("form-title", null, formData.title) : null;
		this.node = el("form", { novalidate: true, autocomplete: "off", "data-form": formData.id });
		if (templateSet?.has(`form-${formData.id}`)) {
			this.node.append(templateSet.get(`form-${formData.id}`));
			for (const placeNode of this.node.querySelectorAll("form-field, form-message, form-commands")) {
				const placeKey = placeNode.matches("form-field") ? `form-field ${placeNode.getAttribute("name")}` : placeNode.localName;
				placeNode.replaceWith(...(freeNodes.has(placeKey) ? [freeNodes.get(placeKey)] : []));
				freeNodes.delete(placeKey);
			}
			const titlePlace = this.node.querySelector("form-title");
			titlePlace?.replaceWith(...(titleNode ? [titleNode] : []));
		} else if (titleNode) {
			this.node.append(titleNode);
		}
		// a field the template does not name follows after it, so a new field is never lost
		this.node.append(...freeNodes.values());
		this.node.addEventListener("keydown", (keyEvent) => {
			// Enter in an input of a block would send this form. An input of a form inside the block is that form's own.
			if (keyEvent.key === "Enter" && keyEvent.target.matches("input:not([type=button], [type=reset], [type=file])") && keyEvent.target.form === this.node && this.node.contains(keyEvent.target.closest("form-block"))) {
				keyEvent.preventDefault();
			}
		});
		this.node.addEventListener("input", (inputEvent) => {
			// what a block holds is no field; a block around this whole form is another matter
			if (this.node.contains(inputEvent.target.closest("form-block"))) {
				return;
			}
			this.#isTouched = true;
			// a plan holds for the values it was made of
			if (!inputEvent.target.closest("form-review")) {
				this.#changeCount += 1;
				this.#closeReview();
			}
		});
		this.node.addEventListener("submit", (submitEvent) => {
			submitEvent.preventDefault();
			this.submit(submitEvent.submitter?.value || commandNodes[0].value);
		});
	}

	/** `open`, `busy` while a command is under way, `sent` once one has succeeded. */
	get state() {
		return this.#formState;
	}

	/** Whether something is typed that no command has taken yet. A page asks it before it reloads. */
	get isTouched() {
		return this.#isTouched;
	}

	values() {
		return this.#fieldGroup.values();
	}

	/** Focus the first wrong field, or the first field where none is wrong. */
	focus() {
		const openNodes = [...this.node.querySelectorAll("input:not([readonly], [disabled]), select:not([disabled]), textarea:not([readonly])")]
			// of a table: never the box for all, and a chosen row that cannot be taken gives way to the first that can
			// and never an input of a block
			.filter((inputNode) => !inputNode.closest("form-row[hidden]") && !this.node.contains(inputNode.closest("form-block")) && !inputNode.matches("form-choice:not([data-shows=table]):has(:checked) input:not(:checked), thead input, [data-shows=table]:has(.row-pick > :checked:enabled) .row-pick > input:not(:checked)"));
		// the nearest mark is the one of the field itself: a list of rows is marked too where one of its fields is wrong
		(openNodes.find((inputNode) => inputNode.closest("[aria-invalid]")?.getAttribute("aria-invalid") === "true") ?? openNodes[0] ?? this.node.querySelector("form-commands button[type=submit]"))?.focus();
	}

	/**
	 * Check the fields and run a command. Resolves to `{ isSent, result }`.
	 * A command with a `word` or a `plan` shows them at the first call, and runs at the next one.
	 * Nothing runs while a command is under way or after one has succeeded, so one click too many starts nothing twice.
	 * After a refusal or a broken connection everything typed stays, and the person may send it again.
	 */
	async submit(commandName) {
		if (this.#formState !== "open") {
			return { isSent: false };
		}
		this.#messageNode.textContent = "";
		if (!this.#fieldGroup.check()) {
			this.focus();
			return { isSent: false };
		}
		const commandData = this.#commandList.find((knownCommand) => knownCommand.name === commandName);
		const isReviewed = this.#openReview?.commandName === commandName;
		if (isReviewed && !this.#openReview.wordGroup.check()) {
			this.focus();
			return { isSent: false };
		}
		this.#setState("busy");
		try {
			if (!isReviewed && (commandData?.word || commandData?.plan)) {
				await this.#showReview(commandData);
				return { isSent: false };
			}
			const sendResult = await this.#sendValues(commandName, this.values());
			this.#isTouched = false;
			this.#setState("sent");
			return { isSent: true, result: sendResult };
		} catch (sendError) {
			this.#setState("open");
			this.#closeReview();
			const otherTexts = this.#fieldGroup.refuse(sendError.fields ?? {});
			this.#messageNode.textContent = (sendError.fields ? [...otherTexts, sendError.detail].filter(Boolean) : [sendError.detail ?? sendError.message]).join("\n");
			sendError.fields && this.focus();
			return { isSent: false };
		}
	}

	async #showReview({ name: commandName, word: neededWord, plan: planName }) {
		const askedCount = this.#changeCount, planNodes = planName ? await this.#askPlan(planName, this.values()) : null;
		this.#setState("open");
		if (askedCount !== this.#changeCount) {
			return;
		}
		this.#closeReview();
		const wordGroup = new FieldGroup(neededWord ? [{ name: "word", kind: "string", required: true, hint: neededWord, pattern: neededWord.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&") }] : [], { controls: {} });
		const reviewNode = el("form-review", { tabindex: "-1" }, planNodes, ...wordGroup.nodes.values());
		// the Enter key would run the first command of the form
		reviewNode.addEventListener("keydown", (keyEvent) => {
			if (keyEvent.key === "Enter" && keyEvent.target.matches("input")) {
				keyEvent.preventDefault();
				this.submit(commandName);
			}
		});
		this.node.querySelector("form-commands").before(reviewNode);
		this.#openReview = { commandName, reviewNode, wordGroup };
		(reviewNode.querySelector("form-row input") ?? reviewNode).focus();
	}

	#closeReview() {
		this.#openReview?.reviewNode.remove();
		this.#openReview = null;
	}

	#setState(newState) {
		this.#formState = newState;
		this.node.dataset.state = newState;
		this.node.setAttribute("aria-busy", String(newState === "busy"));
		// not `disabled`, which would drop the focus from the button just pressed
		for (const commandNode of this.node.querySelectorAll("button[type=submit]")) {
			commandNode.setAttribute("aria-disabled", String(newState !== "open"));
		}
	}
}
