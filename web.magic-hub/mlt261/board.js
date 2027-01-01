// A panel that says one thing at a glance, and the board of them that a person arranges. See docs/controls.md, "Panels and their board".

import { buttonNode } from "./buttons.js";
import { dragNode } from "./drag.js";
import { el } from "./markup.js";
import "./size-watch.js";
import { syncList } from "./sync-list.js";
import { valueNode } from "./values.js";

/** What is known of a content that was asked for. With no state it is read and current. */
const ANSWER_STATES = new Set(["loading", "old", "cut", "failed", "refused", "empty"]);

/** The line that says the state of a content and why, or null for a state nobody knows. */
export const stateLine = (stateName, stateReason) => ANSWER_STATES.has(stateName) ? el("panel-state", { class: `panel-${stateName}` }, stateReason) : null;

/** One panel. With a `command` a press anywhere on it opens what it counts, but for what can be pressed inside it. */
export function panelNode({ id: panelId, title: panelTitle, moment: readMoment, state: givenState, reason: stateReason, command: commandName, argument: commandArgument }, ...contentNodes) {
	const lineNode = stateLine(givenState, stateReason), panelState = lineNode && givenState, titleNode = el("b", null, panelTitle);
	return el("board-panel", { "data-panel": panelId, "data-state": panelState, "aria-busy": panelState === "loading" && "true" },
		el("panel-head", null,
			commandName ? el("button", { type: "button", "mlt-click": commandName, "data-arg": commandArgument }, titleNode) : titleNode,
			readMoment && valueNode(readMoment, { kind: "elapsed" })),
		lineNode,
		contentNodes.length > 0 && el("panel-body", { onClick({ currentTarget: bodyNode, target: clickedNode }) {
			// a figure that answers the pointer lies above the button of the title, so its press is handed on
			commandName && !clickedNode.closest("a, button, input, select, textarea, summary") && bodyNode.parentNode.querySelector(":scope > panel-head > button").click();
		} }, ...contentNodes));
}

/** Panels in the order a person gave them. `arrangement` is `{ order, hidden }`, two lists of IDs, as `onArrange` told it before. */
export class PanelBoard {
	#boardNode;
	#panelOrder;
	#hiddenPanels;
	#onArrange;
	#drawContent;
	#panelList = [];
	#heightObserver;

	constructor(boardNode, { arrangement: { order: panelOrder = [], hidden: hiddenPanels = [] } = {}, onArrange = () => {}, drawContent }) {
		this.#boardNode = boardNode;
		this.#panelOrder = panelOrder;
		this.#hiddenPanels = new Set(hiddenPanels);
		this.#onArrange = onArrange;
		this.#drawContent = drawContent;
		// a size changed while sizes are told is an error of the page, and a page with no window gives no animation frame
		this.#heightObserver = new ResizeObserver((sizeEntries) => setTimeout(() => this.#packPanels(sizeEntries.map(({ target: boardPanel }) => boardPanel))));
		boardNode.addEventListener("click", ({ target: clickedNode }) => {
			const pressedButton = clickedNode.closest("panel-bar > button");
			if (!pressedButton || pressedButton.hasAttribute("aria-disabled")) {
				return;
			}
			const boardPanel = pressedButton.closest("board-panel"), panelId = boardPanel.dataset.panel;
			if (pressedButton.classList.contains("button-hide")) {
				this.#hiddenPanels.delete(panelId) || this.#hiddenPanels.add(panelId);
			} else {
				// it changes places with its neighbour on the board, so one that is not there today keeps its own
				const otherId = (pressedButton.classList.contains("button-move-later") ? boardPanel.nextElementSibling : boardPanel.previousElementSibling).dataset.panel;
				const ownPlace = this.#panelOrder.indexOf(panelId), otherPlace = this.#panelOrder.indexOf(otherId);
				this.#panelOrder[ownPlace] = otherId;
				this.#panelOrder[otherPlace] = panelId;
			}
			this.#draw();
			this.#onArrange({ order: [...this.#panelOrder], hidden: [...this.#hiddenPanels] });
		});
		boardNode.addEventListener("pointerdown", (pressEvent) => {
			const draggedPanel = pressEvent.button === 0 && pressEvent.target.closest("drag-handle")?.closest("board-panel");
			if (!draggedPanel) {
				return;
			}
			const isAfter = (targetPanel) => Boolean(draggedPanel.compareDocumentPosition(targetPanel) & Node.DOCUMENT_POSITION_FOLLOWING);
			dragNode(pressEvent, draggedPanel, {
				findTarget(pointedNode) {
					const pointedPanel = pointedNode.closest("board-panel");
					return pointedPanel?.parentNode === boardNode && pointedPanel !== draggedPanel ? pointedPanel : null;
				},
				// it takes the place of the other, which gives way to the side that it came from
				markOf: (targetPanel) => isAfter(targetPanel) ? "drop-after" : "drop-before",
				dropOn: (targetPanel) => {
					const panelId = draggedPanel.dataset.panel;
					this.#panelOrder = this.#panelOrder.filter((orderedId) => orderedId !== panelId);
					this.#panelOrder.splice(this.#panelOrder.indexOf(targetPanel.dataset.panel) + (isAfter(targetPanel) ? 1 : 0), 0, panelId);
					this.#draw();
					this.#onArrange({ order: [...this.#panelOrder], hidden: [...this.#hiddenPanels] });
				}
			});
		});
	}

	get isArranging() {
		return this.#boardNode.classList.contains("arranging");
	}

	/** While a board is arranged each panel has its buttons, and the hidden ones are there to be brought back. */
	set isArranging(shallArrange) {
		this.#boardNode.classList.toggle("arranging", shallArrange);
	}

	/** Shows these panels. One is drawn anew where its record is another object. */
	show(panelList) {
		this.#panelList = panelList;
		// a panel that the person has not placed yet comes last
		this.#panelOrder = [...new Set([...this.#panelOrder, ...panelList.map(({ id: panelId }) => panelId)])];
		this.#draw();
	}

	isHidden(panelId) {
		return this.#hiddenPanels.has(panelId);
	}

	/** Shows one hidden panel again in its place, as its button does while the board is arranged. */
	bringBack(panelId) {
		if (this.#hiddenPanels.delete(panelId)) {
			this.#draw();
			this.#onArrange({ order: [...this.#panelOrder], hidden: [...this.#hiddenPanels] });
		}
	}

	/** A panel takes as many thin rows as it is high, so the next one stands right below it. */
	#packPanels(changedPanels) {
		// one that is not shown has no height, and keeps the rows it had
		const panelGap = parseFloat(getComputedStyle(this.#boardNode).columnGap) || 0, panelHeights = changedPanels.map((boardPanel) => [boardPanel, boardPanel.offsetHeight]).filter(([boardPanel, panelHeight]) => panelHeight > 0);
		for (const [boardPanel, panelHeight] of panelHeights) {
			boardPanel.style.setProperty("--panel-rows", Math.ceil(panelHeight + panelGap));
		}
		panelHeights.length > 0 && this.#boardNode.classList.add("packed");
	}

	#draw() {
		const madePanels = [];
		const panelById = new Map(this.#panelList.map((panelData) => [panelData.id, panelData])), shownPanels = this.#panelOrder.filter((panelId) => panelById.has(panelId));
		syncList(this.#boardNode, shownPanels.map((panelId) => panelById.get(panelId)), {
			build: (panelData) => {
				const madeNode = panelNode(panelData, ...[this.#drawContent(panelData)].flat().filter(Boolean));
				madeNode.append(el("panel-bar", null, ...["move-earlier", "move-later", "hide"].map((buttonName) => buttonNode(buttonName, null, { look: "command" })), el("drag-handle", { "data-i": "drag", "aria-hidden": "true" })));
				madeNode.sizeObserver = this.#heightObserver;
				madePanels.push(madeNode);
				return madeNode;
			}
		});
		for (const boardPanel of this.#boardNode.querySelectorAll(":scope > board-panel")) {
			const panelId = boardPanel.dataset.panel, isHidden = this.#hiddenPanels.has(panelId), [earlierButton, laterButton, hideButton] = boardPanel.lastElementChild.children;
			boardPanel.classList.toggle("hidden-panel", isHidden);
			hideButton.setAttribute("aria-pressed", String(isHidden));
			for (const [moveButton, endPanel] of [[earlierButton, shownPanels[0]], [laterButton, shownPanels.at(-1)]]) {
				panelId === endPanel ? moveButton.setAttribute("aria-disabled", "true") : moveButton.removeAttribute("aria-disabled");
			}
		}
		madePanels.length > 0 && this.#packPanels(madePanels);
	}
}
