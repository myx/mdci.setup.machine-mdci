// The place of what stands at a thing: under it, or over it where there is more room, and inside the window.

/** `placedNode` is `position: fixed` and in sight. */
export function placeAt(placedNode, anchorNode) {
	const anchorBox = anchorNode.getBoundingClientRect(), { clientWidth: windowWidth, clientHeight: windowHeight } = document.documentElement;
	// from the corner, because it is narrower where less room is left beside it
	Object.assign(placedNode.style, { top: "0", left: "0", maxBlockSize: "" });
	// not offsetWidth, which is rounded
	const { width: placedWidth, height: placedHeight } = placedNode.getBoundingClientRect(), roomUnder = windowHeight - anchorBox.bottom, isOver = placedHeight > roomUnder && anchorBox.top > roomUnder;
	placedNode.style.maxBlockSize = `${isOver ? anchorBox.top : roomUnder}px`;
	placedNode.style.top = `${isOver ? Math.max(0, anchorBox.top - placedHeight) : anchorBox.bottom}px`;
	const startLeft = anchorNode.matches(":dir(rtl)") ? anchorBox.right - placedWidth : anchorBox.left;
	placedNode.style.left = `${Math.max(0, Math.min(startLeft, windowWidth - placedWidth))}px`;
}
