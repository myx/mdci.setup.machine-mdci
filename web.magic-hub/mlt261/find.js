// One field that finds in several kinds of things. See docs/controls.md, "A search".

import { buttonNode } from "./buttons.js";
import { clearNode } from "./clear.js";
import { itemNode } from "./items.js";
import { el, setText } from "./markup.js";
import { syncList } from "./sync-list.js";

/** The service is asked with so many letters, and once the typing has rested so long, in milliseconds. */
export const ASKED_LENGTH = 3, TYPING_REST = 350;

/** A row is made anew at each search, so it is told by what it shows. */
const rowStamp = (rowData) => JSON.stringify(rowData, (partName, partValue) => partValue instanceof Element ? partValue.outerHTML : partValue);

export class FindBox {
	#inputNode;
	#listNode;
	#groupList;
	#tellText;
	#findText = "";
	#onlyId = "";
	#restTimer = 0;
	#countNode = el("i", { class: "count", role: "status" });

	constructor(fieldNode, listNode, { label: findLabel, groups: findGroups, onText: tellText = () => {} }) {
		this.#inputNode = fieldNode.querySelector("input");
		this.#listNode = listNode;
		this.#groupList = findGroups.map((groupData) => ({ groupData, foundRows: [], hasMore: false, isBusy: false, faultText: "", askNumber: 0 }));
		this.#tellText = tellText;
		this.#inputNode.setAttribute("aria-label", findLabel);
		this.#inputNode.addEventListener("input", () => this.#takeText());
		fieldNode.append(this.#countNode, clearNode(this.#inputNode));
		for (const keyNode of [this.#inputNode, listNode]) {
			keyNode.addEventListener("keydown", (keyEvent) => this.#onKeyDown(keyEvent));
		}
		this.#draw();
	}

	/** Search for these words, as if they were typed. */
	find(findText) {
		this.#inputNode.value = findText;
		this.#takeText();
	}

	/** Look again through what is at hand, after a change of it. With `isAskedAnew` what a service found goes, and it is asked again, as for another role. */
	refresh({ isAskedAnew = false } = {}) {
		if (isAskedAnew) {
			this.#groupList.forEach((findGroup) => findGroup.groupData.isRemote && Object.assign(findGroup, { foundRows: [], hasMore: false }));
			this.#askAnew();
		}
		this.#findAtHand();
		this.#draw();
	}

	#takeText() {
		const typedText = this.#inputNode.value.trim();
		if (typedText === this.#findText) {
			return;
		}
		this.#findText = typedText;
		this.#onlyId = typedText && this.#onlyId;
		this.#askAnew();
		this.refresh();
		this.#tellText(typedText);
	}

	#askAnew() {
		clearTimeout(this.#restTimer);
		const askedGroups = this.#groupList.filter(({ groupData }) => groupData.isRemote), isAsking = this.#findText.length >= ASKED_LENGTH;
		for (const findGroup of askedGroups) {
			// an answer to the words before is dropped, and its finds stand until the next one comes
			findGroup.askNumber += 1;
			Object.assign(findGroup, { isBusy: isAsking, faultText: "" }, !isAsking && { foundRows: [], hasMore: false });
		}
		if (isAsking) {
			this.#restTimer = setTimeout(() => askedGroups.forEach((findGroup) => this.#askGroup(findGroup)), TYPING_REST);
		}
	}

	#findAtHand() {
		for (const findGroup of this.#groupList) {
			if (!findGroup.groupData.isRemote) {
				findGroup.foundRows = this.#findText ? findGroup.groupData.find(this.#findText) : [];
			}
		}
	}

	async #askGroup(findGroup) {
		findGroup.askNumber += 1;
		const { askNumber, groupData } = findGroup, askedText = this.#findText;
		Object.assign(findGroup, { isBusy: true, faultText: "" });
		this.#draw();
		let groupAnswer;
		try {
			const foundPage = await groupData.find(askedText);
			groupAnswer = { foundRows: foundPage.rows ?? foundPage, hasMore: Boolean(foundPage.hasMore) };
		} catch (findError) {
			groupAnswer = { foundRows: [], hasMore: false, faultText: findError.message };
		}
		if (askNumber !== findGroup.askNumber) {
			return;
		}
		Object.assign(findGroup, groupAnswer, { isBusy: false });
		this.#draw();
		if (!groupData.findMore || groupAnswer.faultText !== undefined) {
			return;
		}
		try {
			const morePage = await groupData.findMore(askedText, groupAnswer.foundRows);
			if (askNumber === findGroup.askNumber) {
				const rowById = new Map(groupAnswer.foundRows.map((rowData) => [rowData.id, rowData]));
				(morePage.rows ?? morePage).forEach((rowData) => rowById.has(rowData.id) || rowById.set(rowData.id, rowData));
				Object.assign(findGroup, { foundRows: [...rowById.values()], hasMore: findGroup.hasMore || Boolean(morePage.hasMore) });
				this.#draw();
			}
		} catch {
			// the first finds stand, and the person was told that the search has ended
		}
	}

	#draw() {
		const shownItems = [];
		let foundCount = 0, hasMoreFinds = false, isWaiting = false;
		// a chosen kind keeps its head with no find under it, because its head is the way back
		for (const findGroup of this.#findText ? this.#groupList.filter(({ groupData }) => !this.#onlyId || this.#onlyId === groupData.id) : []) {
			const { groupData, foundRows, hasMore, isBusy, faultText } = findGroup, countText = foundRows.length ? `${foundRows.length}${hasMore ? "+" : ""}` : "";
			foundCount += foundRows.length;
			hasMoreFinds ||= hasMore;
			isWaiting ||= isBusy || Boolean(faultText);
			if (this.#onlyId || foundRows.length || isBusy || faultText) {
				shownItems.push({ itemKey: `head ${groupData.id}`, itemStamp: [countText, isBusy, this.#onlyId].join(), buildItem: () => this.#buildHead(findGroup, countText) });
				faultText && shownItems.push({ itemKey: `fault ${groupData.id}`, itemStamp: faultText, buildItem: () => this.#buildFault(findGroup) });
				shownItems.push(...foundRows.map((rowData) => ({ itemKey: `find ${groupData.id} ${rowData.id}`, itemStamp: rowStamp(rowData), buildItem: () => itemNode({ ...rowData, isRow: true }) })));
			}
		}
		this.#findText && !foundCount && !isWaiting && shownItems.push({ itemKey: "none", itemStamp: "", buildItem: () => el("p", { class: "find-none" }) });
		syncList(this.#listNode, shownItems, { key: ({ itemKey }) => itemKey, stamp: ({ itemStamp }) => itemStamp, build: ({ buildItem }) => buildItem() });
		this.#listNode.hidden = !this.#findText;
		setText(this.#countNode, this.#findText && `${foundCount}${hasMoreFinds ? "+" : ""}`);
	}

	#buildHead({ groupData, isBusy }, countText) {
		const headButton = el("button", { type: "button", class: "fold", "aria-pressed": String(this.#onlyId === groupData.id) }, el("span", { class: groupData.label ? null : `find-${groupData.id}` }, groupData.label));
		headButton.mltClick = () => {
			this.#onlyId = this.#onlyId ? "" : groupData.id;
			this.#draw();
		};
		return el("index-header", { "data-i": groupData.icon, "aria-busy": isBusy && "true" }, headButton, countText && el("small", null, countText));
	}

	#buildFault(findGroup) {
		const retryButton = buttonNode("retry", null, { look: "command" });
		retryButton.mltClick = () => {
			// the pressed button goes away
			this.#inputNode.focus();
			this.#askGroup(findGroup);
		};
		return el("find-fault", { role: "alert" }, el("span", null, findGroup.faultText), retryButton);
	}

	#onKeyDown(keyEvent) {
		const stepCount = { ArrowDown: 1, ArrowUp: -1 }[keyEvent.key];
		if (!stepCount || keyEvent.isComposing) {
			return;
		}
		const walkedNodes = [this.#inputNode, ...this.#listNode.querySelectorAll(":scope > button.tile:not([inert])")], nextNode = walkedNodes[walkedNodes.indexOf(keyEvent.target.closest(".tile, input")) + stepCount];
		keyEvent.preventDefault();
		nextNode?.focus();
	}
}
