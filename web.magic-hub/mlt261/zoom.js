// The presentation context of a place: a component and its own declarations choose how the same data stands.

export const ZOOM_NAMES = ["window", "document", "row", "column", "cell", "compact", "wide", "screen"];

/** The zoom in force at a node: the closest `data-zoom` above it, else `window`. */
export function zoomOf(shownNode, fallback = "window") {
	const zoomName = shownNode?.closest?.("[data-zoom]")?.getAttribute("data-zoom");
	return ZOOM_NAMES.includes(zoomName) ? zoomName : fallback;
}
