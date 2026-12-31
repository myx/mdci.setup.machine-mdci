// How grave a thing is: one set of levels for dialogs, lists, notes, texts and lines of a log. See docs/controls.md, "Levels".

import { el } from "./markup.js";

/** The picture of each level, from the least to the gravest. `danger` is an act that cannot be undone, or that reaches others. */
export const LEVEL_ICONS = { info: "info", done: "check", warn: "warn", error: "error", danger: "danger" };

/** Its word stands in the stylesheet of the language. A screen reader reads it, and that of danger is seen too. */
export const levelNode = (levelName) => el("problem-level", { class: `level-${levelName}` });

/** Gives an element the colour, the picture and the word of a level. A level nobody knows leaves it as it is. */
export function setLevel(markedNode, levelName, hasPicture = true) {
	if (Object.hasOwn(LEVEL_ICONS, levelName)) {
		markedNode.dataset.level = levelName;
		if (hasPicture) {
			markedNode.dataset.i = LEVEL_ICONS[levelName];
		}
		markedNode.prepend(levelNode(levelName));
	}
	return markedNode;
}
