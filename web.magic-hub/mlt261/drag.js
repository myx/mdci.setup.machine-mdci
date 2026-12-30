// A pointer that holds something until it lets go: a thing dragged to the place of another, or hours drawn along a bar.

/** Follows the pointer from a `pointerdown`. `movePointer(event)` hears where it is. `endPointer(isDone)` is called once, and `isDone` is false where it is given up, as by Escape. */
export function followPointer(pressEvent, { movePointer, endPointer }) {
	pressEvent.preventDefault();
	const pointerLife = new AbortController(), listenOptions = { signal: pointerLife.signal, capture: true };
	const stopPointer = (isDone) => {
		pointerLife.abort();
		endPointer(isDone);
	};
	window.addEventListener("pointermove", movePointer, listenOptions);
	window.addEventListener("pointerup", () => stopPointer(true), listenOptions);
	window.addEventListener("pointercancel", () => stopPointer(false), listenOptions);
	window.addEventListener("keydown", (keyEvent) => {
		if (keyEvent.key === "Escape") {
			keyEvent.stopImmediatePropagation();
			keyEvent.preventDefault();
			stopPointer(false);
		}
	}, listenOptions);
}

/**
 * Drags a thing from a `pointerdown`. `findTarget(pointedNode)` gives what it may be dropped on there, or null, and `markOf(targetNode)` the class that has meanwhile.
 * `dropOn(targetNode)` is called once, and not where the drag is given up. `endDrag()` is called in every case, before it.
 */
export function dragNode(pressEvent, draggedNode, { findTarget, markOf, dropOn, endDrag = () => {} }) {
	let targetNode = null, targetMark = "";
	const markTarget = (newTarget) => {
		targetNode?.classList.remove(targetMark);
		targetNode = newTarget;
		targetMark = newTarget ? markOf(newTarget) : "";
		targetNode?.classList.add(targetMark);
	};
	draggedNode.classList.add("dragged");
	followPointer(pressEvent, {
		movePointer({ clientX: pointerAcross, clientY: pointerDown }) {
			const pointedNode = document.elementFromPoint(pointerAcross, pointerDown);
			markTarget(pointedNode && findTarget(pointedNode));
			// a target that is seen in part comes into view, so a long board goes along
			targetNode?.scrollIntoView({ block: "nearest", inline: "nearest" });
		},
		endPointer(isDone) {
			const droppedTarget = targetNode;
			draggedNode.classList.remove("dragged");
			markTarget(null);
			endDrag();
			isDone && droppedTarget && dropOn(droppedTarget);
		}
	});
}
