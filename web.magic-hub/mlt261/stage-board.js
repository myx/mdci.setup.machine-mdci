// A planning board: a column for each stage, and the cards that move between them. See docs/controls.md, "A planning board".

import { buttonNode } from "./buttons.js";
import { dragNode } from "./drag.js";
import { itemNode } from "./items.js";
import { el, setText } from "./markup.js";
import { openPanel } from "./panel.js";
import { syncList } from "./sync-list.js";

export class StageBoard {
	#boardNode;
	#stageList;
	#movesOf;
	#moveCard;
	#menuNode;
	#cardList = [];
	/** The stage each card goes to while its move is not answered. */
	#movingStages = new Map();
	/** Why the last move of a card was refused. */
	#refusalTexts = new Map();

	/** The board comes into `hostNode`. `movesOf(card)` gives the IDs of the stages a card may go to, and `moveCard(card, stageId)` moves it. */
	constructor(hostNode, { label: boardLabel, stages: stageList, movesOf = ({ stage: ownStage }) => stageList.map(({ id: stageId }) => stageId).filter((stageId) => stageId !== ownStage), moveCard, menuNode = null }) {
		this.#stageList = stageList;
		this.#movesOf = movesOf;
		this.#moveCard = moveCard;
		this.#menuNode = menuNode;
		this.#boardNode = el("stage-board", { role: "group", "aria-label": boardLabel },
			el("stage-tabs", null, ...stageList.map(({ id: stageId, name: stageName }) => el("button", { type: "button", "data-stage": stageId, onClick: () => this.#chooseStage(stageId) }, el("span", null, stageName), el("stage-count")))),
			el("stage-columns", null, ...stageList.map(({ id: stageId, name: stageName }) => el("stage-column", { "data-stage": stageId, role: "group", "aria-label": stageName }, el("stage-head", null, el("b", null, stageName), el("stage-count")), el("stage-cards")))));
		this.#boardNode.addEventListener("keydown", (keyEvent) => {
			const stageStep = keyEvent.shiftKey && { ArrowLeft: -1, ArrowRight: 1 }[keyEvent.key], cardId = keyEvent.target.closest("stage-card")?.dataset.card;
			if (!stageStep || cardId === undefined) {
				return;
			}
			const cardData = this.#cardList.find(({ id: knownId }) => knownId === cardId), allowedStages = new Set(this.#movesOf(cardData)), stageForward = this.#boardNode.matches(":dir(rtl)") ? -stageStep : stageStep;
			const ownIndex = stageList.findIndex(({ id: stageId }) => stageId === cardData.stage);
			const nextStage = (stageForward > 0 ? stageList.slice(ownIndex + 1) : stageList.slice(0, ownIndex).reverse()).find(({ id: stageId }) => allowedStages.has(stageId));
			if (nextStage) {
				keyEvent.preventDefault();
				this.#startMove(cardData, nextStage.id);
			}
		});
		this.#boardNode.addEventListener("pointerdown", (pressEvent) => {
			const draggedCard = pressEvent.button === 0 && pressEvent.target.closest("drag-handle")?.closest("stage-card");
			if (!draggedCard) {
				return;
			}
			const cardData = this.#cardList.find(({ id: cardId }) => cardId === draggedCard.dataset.card), allowedStages = new Set(this.#movesOf(cardData));
			const takingNodes = [...this.#boardNode.querySelectorAll("[data-stage]")].filter((stageNode) => allowedStages.has(stageNode.dataset.stage));
			takingNodes.forEach((stageNode) => stageNode.classList.add("can-drop"));
			dragNode(pressEvent, draggedCard, {
				findTarget: (pointedNode) => takingNodes.find((stageNode) => stageNode.contains(pointedNode)) ?? null,
				markOf: () => "drop-here",
				dropOn: (stageNode) => this.#startMove(cardData, stageNode.dataset.stage),
				endDrag: () => takingNodes.forEach((stageNode) => stageNode.classList.remove("can-drop"))
			});
		});
		hostNode.append(this.#boardNode);
		this.#chooseStage(stageList[0].id);
	}

	/** Shows these cards, each in its stage and in the order given. One whose move is not answered stays where it goes. */
	show(cardList) {
		this.#cardList = cardList;
		this.#draw();
	}

	/** Where there is room for one column, it is that of this stage. */
	#chooseStage(chosenId) {
		for (const stageNode of this.#boardNode.querySelectorAll("[data-stage]")) {
			const isChosen = stageNode.dataset.stage === chosenId;
			stageNode.localName === "button" ? stageNode.setAttribute("aria-pressed", String(isChosen)) : stageNode.classList.toggle("chosen", isChosen);
		}
	}

	async #startMove(cardData, stageId) {
		const { id: cardId } = cardData;
		if (this.#movingStages.has(cardId)) {
			return;
		}
		this.#refusalTexts.delete(cardId);
		this.#movingStages.set(cardId, stageId);
		this.#draw(cardId);
		try {
			if (await this.#moveCard(cardData, stageId) !== false) {
				this.#cardList = this.#cardList.map((knownCard) => knownCard.id === cardId ? { ...knownCard, stage: stageId } : knownCard);
			}
		} catch (moveError) {
			this.#refusalTexts.set(cardId, moveError.message);
		}
		this.#movingStages.delete(cardId);
		this.#draw(cardId);
	}

	/** Draws what changed. The focus goes along with the card that moves. */
	#draw(movedId) {
		const isFocused = movedId !== undefined && document.activeElement.closest("stage-card")?.dataset.card === movedId;
		const cardsByStage = new Map(this.#stageList.map(({ id: stageId }) => [stageId, []]));
		for (const cardData of this.#cardList) {
			const { id: cardId } = cardData, isMoving = this.#movingStages.has(cardId);
			cardsByStage.get(isMoving ? this.#movingStages.get(cardId) : cardData.stage)?.push({ id: cardId, cardData, isMoving, refusalText: this.#refusalTexts.get(cardId), canMove: this.#movesOf(cardData).length > 0 });
		}
		for (const stageNode of this.#boardNode.querySelectorAll("[data-stage]")) {
			const stageCards = cardsByStage.get(stageNode.dataset.stage);
			setText(stageNode.querySelector("stage-count"), stageCards.length);
			stageNode.localName === "stage-column" && syncList(stageNode.lastElementChild, stageCards, {
				stamp: JSON.stringify,
				build: ({ id: cardId, cardData, isMoving, refusalText, canMove }) => {
					const moveButton = canMove && buttonNode("move-to", null);
					if (moveButton) {
						moveButton.setAttribute("aria-haspopup", "menu");
						moveButton.setAttribute("aria-keyshortcuts", "Shift+ArrowLeft Shift+ArrowRight");
						isMoving && moveButton.setAttribute("aria-disabled", "true");
						moveButton.addEventListener("click", () => {
							const allowedStages = new Set(this.#movesOf(cardData));
							isMoving || openPanel(moveButton, el("panel-body", null, el("menu-block", null, ...this.#stageList.filter(({ id: stageId }) => allowedStages.has(stageId)).map(({ id: stageId, name: stageName }) =>
								el("button", { type: "button", onClick: () => this.#startMove(cardData, stageId) }, el("menu-label", null, stageName))))));
						});
					}
					return el("stage-card", { "data-card": cardId, "aria-busy": isMoving && "true" }, itemNode(cardData), refusalText && el("stage-refusal", { role: "alert" }, refusalText),
						(moveButton || this.#menuNode) && el("stage-bar", null, this.#menuNode?.(cardData), moveButton, moveButton && !isMoving && el("drag-handle", { "data-i": "drag", "aria-hidden": "true" })));
				}
			});
		}
		if (isFocused) {
			const cardButton = [...this.#boardNode.querySelectorAll("stage-card:not([inert])")].find((cardNode) => cardNode.dataset.card === movedId)?.querySelector("button");
			(cardButton?.checkVisibility() ? cardButton : this.#boardNode.querySelector("stage-tabs > [aria-pressed=true]")).focus({ preventScroll: true });
		}
	}
}
