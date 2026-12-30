// A panel at a thing, and the button with a menu in it. See docs/commands.md, "A button with a menu, and a panel".

import { buttonNode } from "./buttons.js";
import { el } from "./markup.js";
import { MenuStack } from "./menu.js";
import { moveNode } from "./motion.js";
import { placeAt } from "./place.js";

/** What closes the open panel of a node. */
const panelClosers = new WeakMap();

/**
 * Opens a panel under a node, or over it where there is more room. For a node that has its panel open, closes it.
 * It closes by a press on a command in it, a press or the focus elsewhere, and Escape. One with `isStaying` stays until its node, Escape in it or the function returned closes it.
 */
export function openPanel(anchorNode, panelContent, { isStaying = false } = {}) {
	if (panelClosers.has(anchorNode)) {
		return panelClosers.get(anchorNode)();
	}
	const panelNode = el("drop-panel", { popover: "manual" }, panelContent), panelLife = new AbortController();
	const isWithin = (eventNode) => eventNode instanceof Node && (panelNode.contains(eventNode) || anchorNode.contains(eventNode));
	const closePanel = () => {
		if (panelLife.signal.aborted) {
			return;
		}
		panelLife.abort();
		panelClosers.delete(anchorNode);
		anchorNode.setAttribute("aria-expanded", "false");
		panelNode.contains(document.activeElement) && anchorNode.focus({ preventScroll: true });
		panelNode.inert = true;
		moveNode(panelNode, "ui-disappear", () => panelNode.remove());
	};
	const hearWindow = (eventName, eventHandler) => window.addEventListener(eventName, eventHandler, { capture: true, signal: panelLife.signal });

	panelClosers.set(anchorNode, closePanel);
	anchorNode.setAttribute("aria-expanded", "true");
	// it goes with the screen that it belongs to
	(anchorNode.closest("screen, modal-screen, context-screen, plane") ?? anchorNode.parentNode).append(panelNode);
	panelNode.showPopover();
	placeAt(panelNode, anchorNode);
	moveNode(panelNode, "ui-appear");
	panelNode.querySelector("button, input, select, textarea, a[href]")?.focus({ preventScroll: true });

	["scroll", "resize"].forEach((eventName) => hearWindow(eventName, ({ target: scrolledNode }) => { scrolledNode instanceof Node && panelNode.contains(scrolledNode) || placeAt(panelNode, anchorNode); }));
	hearWindow("keydown", (keyEvent) => {
		// the plane takes Escape on its way down, so an open panel takes it before that
		if (keyEvent.key === "Escape" && (!isStaying || isWithin(keyEvent.target))) {
			keyEvent.preventDefault();
			closePanel();
		}
	});
	if (!isStaying) {
		["pointerdown", "focusin"].forEach((eventName) => hearWindow(eventName, ({ target: eventNode }) => { isWithin(eventNode) || closePanel(); }));
		hearWindow("click", ({ target: pressedNode }) => {
			panelNode.contains(pressedNode) && pressedNode.closest("button, a")?.matches(":not([data-menu-toggle], [data-menu-back], [aria-disabled=\"true\"])") && closePanel();
		});
	}
	return closePanel;
}

/** A button of the set with a menu under it. `readBlocks` gives the blocks of entries, as of a menu, and is asked at each opening. */
export function menuButton(buttonName, readBlocks, buttonOptions) {
	const menuNode = buttonNode(buttonName, null, buttonOptions);
	menuNode.setAttribute("aria-expanded", "false");
	menuNode.append(el("menu-arrow"));
	menuNode.mltClick = () => {
		const hostNode = el("panel-body");
		new MenuStack(hostNode).show(() => [{ id: buttonName, hasNoHead: true, blocks: readBlocks() }]);
		openPanel(menuNode, hostNode);
	};
	return menuNode;
}
