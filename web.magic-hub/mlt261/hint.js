// A hint at a thing: by the pointer, by a key and by a long press. See docs/controls.md, "A hint".

import { el } from "./markup.js";
import { placeAt } from "./place.js";

const HINTED_THINGS = "[data-hint], button[data-i]";

/** How long the pointer rests, or the finger presses, until the hint comes. */
const HINT_WAIT = 500;

/** How long the pointer may be on its way from the thing to its hint. */
const LEAVE_WAIT = 150;

/** How far a finger may slip in a long press, in pixels. */
const PRESS_SLIP = 10;

let planeCount = 0;

/** Shows the hints of all things under `rootElement`. It has to hear a press before the plane does, because a long press is none. */
export function hearHints(rootElement, hearSignal) {
	const hintId = `mlt-hint-${planeCount += 1}`;
	let hintNode = null, hintedNode = null, hintLife = null, hintTimer = 0, aimedNode = null, pressPlace = null, isByKey = false, isKept = false, isPressTaken = false;

	const closeHint = () => {
		clearTimeout(hintTimer);
		if (hintNode) {
			hintLife.abort();
			hintNode.remove();
			const otherIds = hintedNode.getAttribute("aria-describedby").split(" ").filter((describingId) => describingId !== hintId).join(" ");
			otherIds ? hintedNode.setAttribute("aria-describedby", otherIds) : hintedNode.removeAttribute("aria-describedby");
			hintNode = hintedNode = null;
		}
	};
	/** `isKeptOpen` is for the hint of the focus, which the pointer does not end. Gives whether there is one to show. */
	const openHint = (thingNode, isKeptOpen) => {
		closeHint();
		const wordStyle = getComputedStyle(thingNode, "::after");
		// a picture has its word in the stylesheet of the language, with no size
		const hintText = thingNode.dataset.hint || (parseFloat(wordStyle.fontSize) === 0 ? wordStyle.content.match(/^"(.*)"$/u)?.[1] : "");
		if (!hintText || !thingNode.isConnected || thingNode.innerText.includes(hintText)) {
			return false;
		}
		hintedNode = thingNode;
		isKept = isKeptOpen;
		hintNode = el("hint-note", { popover: "manual", role: "tooltip", id: hintId }, hintText);
		thingNode.setAttribute("aria-describedby", [thingNode.getAttribute("aria-describedby"), hintId].filter(Boolean).join(" "));
		(thingNode.closest("screen, modal-screen, context-screen") ?? rootElement).append(hintNode);
		hintNode.showPopover();
		placeAt(hintNode, thingNode);
		hintLife = new AbortController();
		const whileShown = { capture: true, signal: hintLife.signal };
		["scroll", "resize"].forEach((eventName) => window.addEventListener(eventName, () => placeAt(hintNode, hintedNode), whileShown));
		window.addEventListener("keydown", (keyEvent) => {
			if (keyEvent.key === "Escape") {
				keyEvent.preventDefault();
				closeHint();
			}
		}, whileShown);
		return true;
	};
	const hearRoot = (eventName, eventHandler) => rootElement.addEventListener(eventName, eventHandler, { capture: true, signal: hearSignal });

	hearRoot("pointerover", ({ target: enteredNode, pointerType }) => {
		if (pointerType === "touch") {
			return;
		}
		const thingNode = enteredNode.closest(HINTED_THINGS);
		if (hintNode?.contains(enteredNode)) {
			clearTimeout(hintTimer);
			aimedNode = hintNode;
		} else if (thingNode !== aimedNode) {
			clearTimeout(hintTimer);
			aimedNode = thingNode;
			if (thingNode !== hintedNode) {
				hintTimer = setTimeout(() => thingNode ? openHint(thingNode, false) : isKept || closeHint(), thingNode ? HINT_WAIT : LEAVE_WAIT);
			}
		}
	});
	rootElement.addEventListener("pointerleave", () => {
		aimedNode = null;
		clearTimeout(hintTimer);
		isKept || closeHint();
	}, { signal: hearSignal });
	hearRoot("pointerdown", ({ target: pressedNode, pointerType, clientX, clientY }) => {
		isByKey = isPressTaken = false;
		pressPlace = pointerType === "touch" ? { clientX, clientY } : null;
		if (hintNode?.contains(pressedNode)) {
			return;
		}
		closeHint();
		const thingNode = pressPlace && pressedNode.closest(HINTED_THINGS);
		if (thingNode) {
			hintTimer = setTimeout(() => { isPressTaken = openHint(thingNode, false); }, HINT_WAIT);
		}
	});
	hearRoot("pointermove", ({ clientX, clientY }) => {
		pressPlace && !hintNode && Math.hypot(clientX - pressPlace.clientX, clientY - pressPlace.clientY) > PRESS_SLIP && clearTimeout(hintTimer);
	});
	["pointerup", "pointercancel"].forEach((eventName) => hearRoot(eventName, () => { pressPlace && clearTimeout(hintTimer); }));
	hearRoot("contextmenu", (menuEvent) => {
		const thingNode = pressPlace && menuEvent.target.closest(HINTED_THINGS);
		if (thingNode && (thingNode === hintedNode || openHint(thingNode, false))) {
			menuEvent.preventDefault();
			isPressTaken = true;
		}
	});
	hearRoot("click", (pressEvent) => {
		if (isPressTaken || hintNode?.contains(pressEvent.target)) {
			isPressTaken = false;
			pressEvent.preventDefault();
			pressEvent.stopImmediatePropagation();
		} else {
			closeHint();
		}
	});
	// the key that brings the focus into the page is pressed outside of the plane
	window.addEventListener("keydown", () => { isByKey = true; isPressTaken = false; }, { capture: true, signal: hearSignal });
	hearRoot("focusin", ({ target: focusedNode }) => { isByKey && focusedNode.matches(HINTED_THINGS) && openHint(focusedNode, true); });
	hearRoot("focusout", () => { isKept && closeHint(); });
	hearSignal.addEventListener("abort", closeHint);
}
