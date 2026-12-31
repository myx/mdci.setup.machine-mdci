// The buttons that a tool of a project declares, and the items of its answers that name them. See docs/commands.md, "The buttons of a tool".

import { pageLanguage } from "./values.js";

/** Takes the buttons that a tool declares, and gives the reader of the items of its answers. It makes an entry of each, for a menu or for `entryButton`, and `null` of one whose button nobody declared. No entry has a command: the application gives that. */
export function toolItemReader(declaredButtons = []) {
	const buttonById = new Map(), unknownIds = new Set();
	for (const declaredButton of declaredButtons) {
		const { id: buttonId, words: buttonWords, asks: askingLevel } = declaredButton;
		if (!buttonWords?.en) {
			throw new Error(`mlt: the button '${buttonId}' of a tool needs its words in English`);
		}
		if (askingLevel !== undefined && askingLevel !== "warn" && askingLevel !== "danger") {
			throw new Error(`mlt: the button '${buttonId}' of a tool asks with 'warn' or 'danger', not '${askingLevel}'`);
		}
		buttonById.set(buttonId, declaredButton);
	}
	return ({ button: buttonId, name: itemName, icon: itemIcon, call: itemCall, plan: itemPlan, isDanger, fields, text, values, about, word, refusal }) => {
		if (buttonId === undefined) {
			return { label: itemName, icon: itemIcon, call: itemCall, values, asks: isDanger ? "danger" : undefined, isAsking: Boolean(isDanger || word || itemPlan || fields?.length), isDanger: Boolean(isDanger), word, plan: itemPlan, about, refusal, fields, text };
		}
		if (!buttonById.has(buttonId)) {
			unknownIds.has(buttonId) || console.warn(`mlt: an answer names the button '${buttonId}', which its tool does not declare`);
			unknownIds.add(buttonId);
			return null;
		}
		const { words: buttonWords, icon, call = buttonId, asks, plan } = buttonById.get(buttonId);
		return { label: buttonWords[pageLanguage()?.split("-")[0]] ?? buttonWords.en, icon, call, values, asks, isAsking: Boolean(asks || word || plan), isDanger: asks === "danger", word, plan, about, refusal };
	};
}
