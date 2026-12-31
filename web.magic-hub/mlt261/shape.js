// The shape of what is still being read. See docs/controls.md, "What is still being read".

import { el } from "./markup.js";

/** How many parts each shape has where nothing is said. */
const PART_COUNTS = { chart: 12, figures: 3, items: 3, table: 3, text: 3 };

/** A quick answer comes before this, and shows no shape. */
const SHAPE_WAIT = 300;

/** Its room is kept from the start, so nothing moves when it shows. `count` is the number of its rows or items. */
export function shapeNode(givenShape, { count: partCount, columns: columnCount = 3 } = {}) {
	const shapeName = Object.hasOwn(PART_COUNTS, givenShape) ? givenShape : "text", isTable = shapeName === "table";
	const waitNode = el("wait-shape", { "data-shape": shapeName, role: "status", style: isTable && { "grid-template-columns": `repeat(${columnCount}, minmax(0, 1fr))` } },
		Array.from({ length: (partCount ?? PART_COUNTS[shapeName]) * (isTable ? columnCount : 1) }, () => el("wait-part", { "aria-hidden": "true" })));
	setTimeout(() => {
		waitNode.classList.add("shown");
		// a reader hears only what comes after the element
		waitNode.append(el("wait-word"));
	}, SHAPE_WAIT);
	return waitNode;
}
