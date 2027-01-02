// What a reader keeps of a drawn block: all its content, with no control or live binding.

const CONTROL_SELECTOR = "chart-ask, chart-ways, bars-groupings, calendar-views, tab-list, view-commands, block-items, form-commands";
const BINDING_NAMES = ["mlt-click", "mlt-input", "mlt-enter", "mlt-enter-click", "tabindex", "contenteditable"];
const PRESSED_NAMES = ["aria-pressed", "aria-expanded", "aria-selected", "aria-controls"];

/** A button with a mark or a label stays as a plain mark; one that only carries a command goes. */
function plainButton(buttonNode) {
	const hasShownContent = [...buttonNode.childNodes].some((childNode) => childNode.nodeType === Node.TEXT_NODE ? childNode.data.trim() !== "" : childNode.nodeType === Node.ELEMENT_NODE);
	if (!hasShownContent && !buttonNode.hasAttribute("aria-label")) {
		buttonNode.remove();
		return;
	}
	const plainNode = buttonNode.ownerDocument.createElement("span");
	for (const attributeName of buttonNode.getAttributeNames()) {
		if (["type", "disabled", "name", "value", "form", "autofocus", "role", ...PRESSED_NAMES].includes(attributeName)) {
			continue;
		}
		plainNode.setAttribute(attributeName, buttonNode.getAttribute(attributeName));
	}
	plainNode.append(...buttonNode.childNodes);
	buttonNode.replaceWith(plainNode);
}

/** A clone loses every listener, and its controls, folds and bindings are taken out. */
export function readerStatic(drawnBlock) {
	const readerNode = drawnBlock.cloneNode(true);
	readerNode.querySelectorAll(CONTROL_SELECTOR).forEach((controlNode) => controlNode.remove());
	[...readerNode.querySelectorAll("details")].reverse().forEach((detailNode) => {
		detailNode.querySelector(":scope > summary")?.remove();
		detailNode.replaceWith(...detailNode.childNodes);
	});
	[...readerNode.querySelectorAll("button")].forEach(plainButton);
	readerNode.querySelectorAll("input, select, textarea, form").forEach((controlNode) => controlNode.remove());
	readerNode.querySelectorAll(BINDING_NAMES.map((name) => `[${name}]`).join(", ")).forEach((boundNode) => {
		BINDING_NAMES.forEach((name) => boundNode.removeAttribute(name));
	});
	readerNode.querySelectorAll(PRESSED_NAMES.map((name) => `[${name}]`).join(", ")).forEach((boundNode) => {
		PRESSED_NAMES.forEach((name) => boundNode.removeAttribute(name));
	});
	return readerNode;
}
