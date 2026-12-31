// The parts whose size the library watches. A part takes its observer as `sizeObserver`, and is watched while it is in the page and its screen is shown.

const WATCHED_PARTS = ["board-panel", "side-split", "item-calendar", "output-list", "talk-list"];

/** WebKit now and then raises an error on the page for a watched part that has left it, so each stops being watched as it leaves. */
class WatchedPart extends HTMLElement {
	connectedCallback() {
		this.sizeObserver?.observe(this);
	}

	disconnectedCallback() {
		this.sizeObserver?.unobserve(this);
	}
}

// a page may load the library from two places
for (const partName of WATCHED_PARTS) {
	customElements.get(partName) || customElements.define(partName, class extends WatchedPart {});
}

/** A kept screen is hidden and stays in the page, and WebKit raises the same error for its parts. */
export function watchParts(keptScreen, isShown) {
	for (const watchedPart of keptScreen.querySelectorAll(WATCHED_PARTS.join())) {
		watchedPart.sizeObserver?.[isShown ? "observe" : "unobserve"](watchedPart);
	}
}
