// A side beside the content of a screen, at any edge, with an edge to pull. See docs/controls.md, "A side beside the content".

import { buttonNode } from "./buttons.js";
import { followPointer } from "./drag.js";
import { el } from "./markup.js";
import "./size-watch.js";

/** The size of a side and one step of the keys, in percent of the whole. */
const LEAST_SIZE = 15, GREATEST_SIZE = 70, SIZE_STEP = 5;

export class SidePane {
	#sideNode;
	#edgeNode;
	#sideSize;
	#onSize;
	#onToggle;
	#openerNode = null;
	#wasOver = false;
	#openLife = null;

	/** What stands in `hostNode` goes into `contentNode`. The application fills `bodyNode`. */
	constructor(hostNode, { label: sideLabel, edge: edgeName = "end", size: sideSize = 30, onSize = () => {}, onToggle = () => {} }) {
		const isAcross = edgeName === "start" || edgeName === "end", closeButton = buttonNode("close");
		this.#onSize = onSize;
		this.#onToggle = onToggle;
		this.contentNode = el("side-content", null, ...hostNode.childNodes);
		this.bodyNode = el("side-body");
		this.#edgeNode = el("side-edge", { role: "separator", tabindex: "0", "aria-label": sideLabel, "aria-orientation": isAcross ? "vertical" : "horizontal", "aria-valuemin": String(LEAST_SIZE), "aria-valuemax": String(GREATEST_SIZE) });
		this.#sideNode = el("side-pane", { role: "region", "aria-label": sideLabel, hidden: true }, this.#edgeNode, el("side-head", null, el("b", null, sideLabel), closeButton), this.bodyNode);
		const shadeNode = el("side-shade"), isFirst = edgeName === "start" || edgeName === "top", splitNode = el("side-split", { "data-edge": edgeName }, ...isFirst ? [this.#sideNode, this.contentNode] : [this.contentNode, this.#sideNode], shadeNode);
		this.#resize(sideSize);
		hostNode.append(splitNode);
		/** Whether the side stands at the left or at the top, so that it grows as its edge goes right or down. */
		const growsOn = () => isAcross ? isFirst === (getComputedStyle(splitNode).direction === "ltr") : isFirst;
		closeButton.addEventListener("click", () => this.close());
		shadeNode.addEventListener("click", () => this.close());
		this.#edgeNode.addEventListener("keydown", (keyEvent) => {
			const sizeStep = growsOn() ? SIZE_STEP : -SIZE_STEP, newSize = { Home: LEAST_SIZE, End: GREATEST_SIZE, [isAcross ? "ArrowRight" : "ArrowDown"]: this.#sideSize + sizeStep, [isAcross ? "ArrowLeft" : "ArrowUp"]: this.#sideSize - sizeStep }[keyEvent.key];
			if (newSize !== undefined) {
				keyEvent.preventDefault();
				this.#resize(newSize) && this.#onSize(this.#sideSize);
			}
		});
		this.#edgeNode.addEventListener("pointerdown", (pressEvent) => {
			if (pressEvent.button !== 0) {
				return;
			}
			const splitBox = splitNode.getBoundingClientRect(), sizeBefore = this.#sideSize, sideGrowsOn = growsOn();
			this.#edgeNode.classList.add("pulled");
			followPointer(pressEvent, {
				movePointer: ({ clientX: pointerAcross, clientY: pointerDown }) => {
					const pointedPart = (isAcross ? (pointerAcross - splitBox.left) / splitBox.width : (pointerDown - splitBox.top) / splitBox.height) * 100;
					this.#resize(sideGrowsOn ? pointedPart : 100 - pointedPart);
				},
				endPointer: (isDone) => {
					this.#edgeNode.classList.remove("pulled");
					isDone ? this.#sideSize !== sizeBefore && this.#onSize(this.#sideSize) : this.#resize(sizeBefore);
				}
			});
		});
		// one that stood beside the content never falls over it as the window gets narrow
		// put off, because a size changed while sizes are told is an error of the page
		splitNode.sizeObserver = new ResizeObserver(() => setTimeout(() => {
			if (this.isOpen && this.isOver && !this.#wasOver) {
				this.close();
			}
			this.#holdContent();
		}));
		splitNode.sizeObserver.observe(splitNode);
	}

	get isOpen() {
		return !this.#sideNode.hidden;
	}

	/** Whether the open side lies over the content. The stylesheet decides it by the width. */
	get isOver() {
		return getComputedStyle(this.#sideNode).position === "absolute";
	}

	open() {
		if (this.isOpen) {
			return;
		}
		this.#sideNode.hidden = false;
		this.#openerNode = document.activeElement;
		this.#openLife = new AbortController();
		// the plane takes Escape on its way down, so the side hears it before that, and after what is open in it, which hears it at the window
		document.addEventListener("keydown", (keyEvent) => {
			// a side that went with its screen is held by nothing else
			this.#sideNode.isConnected || this.#openLife.abort();
			if (keyEvent.key === "Escape" && !keyEvent.defaultPrevented && this.isOver && this.#sideNode.parentNode.contains(keyEvent.target)) {
				keyEvent.preventDefault();
				this.close();
			}
		}, { capture: true, signal: this.#openLife.signal });
		this.#holdContent();
		this.#wasOver && this.#sideNode.querySelector(".button-close").focus();
		this.#onToggle(true);
	}

	close() {
		if (!this.isOpen) {
			return;
		}
		const hadFocus = this.#sideNode.contains(document.activeElement);
		this.#openLife.abort();
		this.#sideNode.hidden = true;
		this.#holdContent();
		hadFocus && this.#openerNode?.focus();
		this.#onToggle(false);
	}

	/** Under a side that lies over it the content takes no press and no focus. */
	#holdContent() {
		this.#wasOver = this.isOver;
		this.contentNode.inert = this.isOpen && this.#wasOver;
	}

	/** Gives whether the size is another one. */
	#resize(newSize) {
		const sizeBefore = this.#sideSize;
		this.#sideSize = Math.min(GREATEST_SIZE, Math.max(LEAST_SIZE, Math.round(newSize * 10) / 10));
		this.#sideNode.style.setProperty("--lt-side-size", `${this.#sideSize}%`);
		this.#edgeNode.setAttribute("aria-valuenow", String(this.#sideSize));
		return this.#sideSize !== sizeBefore;
	}
}
