// A long list in sections that fold. See docs/controls.md, "Sections that fold".

import { el, raiseState, replaceChildren } from "./markup.js";
import { syncList } from "./sync-list.js";
import { valueNode } from "./values.js";

export class SectionList {
	#listNode;
	#closedIds;
	#rowCalls;
	#sectionById = new Map();

	/** `closedIds` is the Set of the closed sections, which the application keeps. `build(item)` gives the element of a row, and `update(rowNode, item)` changes one in place, as in `syncList`. `command` is its name on the bus. */
	constructor(listNode, { closedIds = new Set(), command: commandName, ...rowCalls }) {
		this.#listNode = listNode;
		this.#closedIds = closedIds;
		this.#rowCalls = rowCalls;
		if (commandName) {
			listNode.setAttribute("mlt-input", commandName);
			listNode.mltInput = ({ id: sectionId, isOpen }) => {
				const sectionNode = [...listNode.children].find((childNode) => !childNode.inert && childNode.dataset.section === String(sectionId));
				// the ID as the application gave it, since a number and its text are two keys of a Set
				return sectionNode && this.#turnSection(sectionNode, [...this.#sectionById.keys()].find((knownId) => String(knownId) === String(sectionId)), Boolean(isOpen));
			};
		}
	}

	/** Shows these sections, each `{ id, name, count, progress, items }`. */
	show(sectionList) {
		this.#sectionById = new Map(sectionList.map((sectionData) => [sectionData.id, sectionData]));
		const updateSection = (sectionNode, { id: sectionId, name: shownName, count: shownCount, progress: shownProgress }) => {
			replaceChildren(sectionNode.firstElementChild, el("b", null, shownName), shownProgress && valueNode(shownProgress, { kind: "progress" }), shownCount ? el("i", { class: "count" }, shownCount) : null);
			this.#drawRows(sectionNode, sectionId);
			return sectionNode;
		};
		syncList(this.#listNode, sectionList, {
			build: (sectionData) => {
				const sectionNode = el("details", { "data-section": sectionData.id, open: !this.#closedIds.has(sectionData.id) }, el("summary"), el("index-list"));
				sectionNode.addEventListener("toggle", () => this.#turnSection(sectionNode, sectionData.id, sectionNode.open) ?? this.#drawRows(sectionNode, sectionData.id));
				return updateSection(sectionNode, sectionData);
			},
			update: updateSection
		});
	}

	/** The browser tells of each fold later, also of one that was made here, so what stands already is not told again. */
	#turnSection(sectionNode, sectionId, isOpen) {
		if (this.#closedIds.has(sectionId) !== isOpen) {
			return undefined;
		}
		isOpen ? this.#closedIds.delete(sectionId) : this.#closedIds.add(sectionId);
		sectionNode.open = isOpen;
		this.#drawRows(sectionNode, sectionId);
		return this.#listNode.hasAttribute("mlt-input") ? raiseState(this.#listNode, { id: sectionId, isOpen }) : true;
	}

	/** The rows of a closed section wait until it opens, so a long list costs what is seen of it. */
	#drawRows(sectionNode, sectionId) {
		const sectionData = this.#sectionById.get(sectionId);
		sectionNode.open && sectionData && syncList(sectionNode.lastElementChild, sectionData.items, this.#rowCalls);
	}
}
