// News that needs no answer, over any screen and any open box. See docs/controls.md, "A balloon".

import { buttonNode } from "./buttons.js";
import { el } from "./markup.js";
import { moveNode } from "./motion.js";

/** The picture of each level. */
const BALLOON_ICONS = { info: "info", warn: "warn", error: "stop", done: "check" };

/** How long a balloon stands at least, and for each of its letters, in milliseconds. */
const STAND_TIME = 5000, LETTER_TIME = 60;

/** How many stand at once. The next ones wait for a place. */
const SHOWN_COUNT = 3;

/** The balloons of one plane. None of them takes the focus or a key. */
export class BalloonStack {
	// it stands there from the start, because a screen reader hears only a change of what it knows
	node = el("balloon-stack", { popover: "manual", role: "status", "aria-atomic": "false" });
	/** What is told, by what it says, in the order it came. */
	#openBalloons = new Map();
	#isPointed = false;
	#isFocused = false;
	#focusedBefore = null;

	constructor(planeSignal) {
		const hearStack = (eventName, eventHandler) => this.node.addEventListener(eventName, eventHandler, { signal: planeSignal });
		hearStack("pointerenter", () => { this.#isPointed = true; this.#setTimers(); });
		hearStack("pointerleave", () => { this.#isPointed = false; this.#setTimers(); });
		hearStack("focusin", ({ relatedTarget: leftNode }) => {
			this.#focusedBefore = this.node.contains(leftNode) ? this.#focusedBefore : leftNode;
			this.#isFocused = true;
			this.#setTimers();
		});
		hearStack("focusout", ({ relatedTarget: nextNode }) => { this.#isFocused = this.node.contains(nextNode); this.#setTimers(); });
		// the plane takes a press and Escape on their way down, so a balloon hears them before that
		window.addEventListener("click", ({ target: pressedNode }) => { this.node.contains(pressedNode) && pressedNode.closest("button, a") && this.#balloonOf(pressedNode)?.closeBalloon(); }, { capture: true, signal: planeSignal });
		window.addEventListener("keydown", (keyEvent) => {
			if (keyEvent.key === "Escape" && this.node.contains(keyEvent.target)) {
				keyEvent.preventDefault();
				this.#balloonOf(keyEvent.target)?.closeBalloon();
			}
		}, { capture: true, signal: planeSignal });
	}

	#balloonOf(innerNode) {
		const pressedBalloon = innerNode.closest("balloon-note");
		return [...this.#openBalloons.values()].find(({ balloonNode }) => balloonNode === pressedBalloon);
	}

	/** The first ones stand, each for its time. While the pointer or the focus is in the stack nothing goes, and after that each has its time anew. */
	#setTimers() {
		[...this.#openBalloons.values()].slice(0, SHOWN_COUNT).forEach((openBalloon) => {
			openBalloon.balloonNode.hidden = false;
			if (this.#isPointed || this.#isFocused) {
				clearTimeout(openBalloon.goTimer);
				openBalloon.goTimer = 0;
			} else {
				openBalloon.goTimer ||= setTimeout(openBalloon.closeBalloon, STAND_TIME + LETTER_TIME * openBalloon.balloonNode.textContent.length);
			}
		});
	}

	/** Tells a text or a node, with one button at most. Gives what takes it away. */
	show({ text: toldText, level: givenLevel }, actNode = null) {
		const toldLevel = Object.hasOwn(BALLOON_ICONS, givenLevel) ? givenLevel : "info", textNode = el("balloon-text", null, toldText);
		// two functions may do different things under the same words
		const balloonKey = typeof actNode?.mltClick === "function" ? actNode : [toldLevel, textNode.innerHTML, actNode?.outerHTML].join("\n"), sameBalloon = this.#openBalloons.get(balloonKey);
		if (sameBalloon) {
			sameBalloon.toldCount += 1;
			sameBalloon.countNode.textContent = sameBalloon.toldCount;
			sameBalloon.countNode.hidden = false;
			clearTimeout(sameBalloon.goTimer);
			sameBalloon.goTimer = 0;
			this.#setTimers();
			return sameBalloon.closeBalloon;
		}
		const countNode = el("i", { class: "count", hidden: true });
		const balloonNode = el("balloon-note", { "data-level": toldLevel, "data-i": BALLOON_ICONS[toldLevel], hidden: true }, el("problem-level", { class: `level-${toldLevel}` }), textNode, countNode, actNode, buttonNode("close"));
		const closeBalloon = () => {
			const goneBalloon = this.#openBalloons.get(balloonKey);
			if (goneBalloon?.balloonNode !== balloonNode) {
				return;
			}
			clearTimeout(goneBalloon.goTimer);
			this.#openBalloons.delete(balloonKey);
			balloonNode.contains(document.activeElement) && this.#focusedBefore?.focus({ preventScroll: true });
			// a focus that ends with its node tells of no leave either
			this.#isFocused = this.node.contains(document.activeElement) && !balloonNode.contains(document.activeElement);
			balloonNode.inert = true;
			// a pointer over what is taken away tells of no leave
			this.#isPointed &&= this.#openBalloons.size > 0;
			moveNode(balloonNode, "ui-disappear", () => balloonNode.remove());
			this.#setTimers();
		};
		this.#openBalloons.set(balloonKey, { balloonNode, countNode, closeBalloon, toldCount: 1, goTimer: 0 });
		this.node.matches(":popover-open") || this.node.showPopover();
		this.node.append(balloonNode);
		this.#setTimers();
		moveNode(balloonNode, "ui-appear");
		return closeBalloon;
	}

	clear() {
		// from the last to the first, so none that waits comes up meanwhile
		[...this.#openBalloons.values()].reverse().forEach(({ closeBalloon }) => closeBalloon());
	}
}
