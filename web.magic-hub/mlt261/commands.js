// The one set of commands of an application, each declared once with what it fits. See docs/commands.md, "The set of commands".

import { buttonNode } from "./buttons.js";
import { el } from "./markup.js";

const commandSet = new Map();

/** Adds commands to the set, `{ <id>: { kinds, fits, refusal, … } }`. They are offered in the order of their first declaration. An ID that is there takes the new one. */
export function addCommands(commandsById) {
	for (const [commandId, commandRules] of Object.entries(commandsById)) {
		if (!commandRules.kinds?.length) {
			throw new Error(`mlt: the command '${commandId}' needs the kinds it fits`);
		}
		commandSet.set(commandId, commandRules);
	}
}

/** The commands of a subject `{ kind, argument, … }` as the entries of a menu. What is asked of the subject gets it whole. */
export const commandEntries = (subjectData) => [...commandSet]
	.filter(([, { kinds: fitKinds, fits: fitsSubject }]) => fitKinds.includes(subjectData.kind) && (!fitsSubject || fitsSubject(subjectData)))
	.map(([commandId, { command: commandName, icon: iconName, label: labelText, isAsking, isDanger, refusal: readRefusal, value: readValue, isPressed: readPressed }]) => ({
		id: commandId, argument: subjectData.argument, command: commandName, icon: iconName, label: labelText, isAsking, isDanger,
		refusal: readRefusal?.(subjectData), value: readValue?.(subjectData), isPressed: readPressed?.(subjectData)
	}));

/** An entry of a menu as a button of a box or of the head of a screen. */
export function entryButton(entryData) {
	const commandNode = buttonNode(entryData.id, entryData.refusal ? null : entryData.command ?? entryData.id, { argument: entryData.argument, look: entryData.isDanger ? "danger" : "", isPressed: entryData.isPressed });
	entryData.icon && commandNode.setAttribute("data-i", entryData.icon);
	entryData.label && commandNode.append(el("menu-label", null, entryData.label));
	if (entryData.refusal) {
		const refusalNode = el("menu-refusal", null, entryData.refusal);
		commandNode.append(refusalNode);
		commandNode.setAttribute("aria-disabled", "true");
		commandNode.dataset.hint = refusalNode.textContent;
	} else if (entryData.isAsking) {
		commandNode.setAttribute("aria-haspopup", "dialog");
	}
	return commandNode;
}

/** The same commands as buttons. */
export const commandButtons = (subjectData) => commandEntries(subjectData).map(entryButton);
