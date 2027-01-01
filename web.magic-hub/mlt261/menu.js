// The context pane as a stack of menus, all shown at once, each described as plain data. See docs/commands.md, "Menus".

import { buttonIcon } from "./buttons.js";
import { el } from "./markup.js";
import { isKeptWritten } from "./values.js";

/** So many menus start unfolded. The height of a row, in letters, says whether the screen has room for more or fewer. */
const OPEN_PLACES = 3, ROW_LETTERS = 2.75;

/** The words of an entry: a text of the application's data, or a class the stylesheet of the language gives words to. */
const labelProps = (entryData) => ({ class: entryData.label ? null : `menu-word menu-${entryData.id}` });

/** The picture before a title. One with no `icon` has that of its `id`, and a name with no picture shows the neutral one, so no title stands bare. */
const titleIcon = (titleData) => titleData.icon ?? buttonIcon(titleData.id) ?? titleData.id;

/** What an element of the pane stands for. One with no key of its own, as a block, is known by its place. */
const standsFor = (menuNode) => `${menuNode.nodeName} ${menuNode.dataset?.menu ?? menuNode.dataset?.menuKey ?? menuNode.firstElementChild?.dataset.menuKey ?? ""}`;

/** Make the nodes in `hostNode` match `wantedNodes`. A node that stands for the same thing stays, so a hover, a focus and a movement go on. */
function mergeNodes(hostNode, wantedNodes) {
	let placeNode = hostNode.firstChild;
	for (const wantedNode of wantedNodes) {
		let keptNode = placeNode;
		while (keptNode && standsFor(keptNode) !== standsFor(wantedNode)) {
			keptNode = keptNode.nextSibling;
		}
		if (!keptNode) {
			hostNode.insertBefore(wantedNode, placeNode);
			continue;
		}
		while (placeNode !== keptNode) {
			placeNode = placeNode.nextSibling;
			placeNode.previousSibling.remove();
		}
		placeNode = keptNode.nextSibling;
		if (keptNode.isEqualNode(wantedNode)) {
			continue;
		}
		if (isKeptWritten(keptNode) || isKeptWritten(wantedNode)) {
			keptNode.replaceWith(wantedNode);
			continue;
		}
		if (keptNode.nodeType === Node.TEXT_NODE) {
			keptNode.nodeValue = wantedNode.nodeValue;
			continue;
		}
		for (const attributeName of keptNode.getAttributeNames()) {
			// the mark of a press that waits is the plane’s
			wantedNode.hasAttribute(attributeName) || attributeName === "aria-busy" || keptNode.removeAttribute(attributeName);
		}
		for (const attributeName of wantedNode.getAttributeNames()) {
			keptNode.setAttribute(attributeName, wantedNode.getAttribute(attributeName));
		}
		// a slider that was pulled no longer follows its attribute
		if (keptNode.type === "range") {
			keptNode.value = wantedNode.value;
		}
		mergeNodes(keptNode, [...wantedNode.childNodes]);
	}
	while (placeNode) {
		const goneNode = placeNode;
		placeNode = placeNode.nextSibling;
		goneNode.remove();
	}
}

export class MenuStack {
	#hostNode;
	#openKeys;
	#foldedIds = new Set();
	#keepOpen;
	#readMenus = () => [];
	#cardReaders = [];
	#shownSubjects = [];
	#drawnText = null;
	#onResize = () => { this.#hostNode.isConnected ? this.draw() : removeEventListener("resize", this.#onResize); };

	/**
	 * `hostNode` is the element that holds the menus, as the `contextBody` of a Plane.
	 * `openKeys` are the entries and menus changed from how they start, as `keepOpen(openKeys)` was given them. The application keeps them where it wants.
	 */
	constructor(hostNode, { openKeys = [], keepOpen = () => {} } = {}) {
		this.#hostNode = hostNode;
		this.#openKeys = new Set(openKeys);
		this.#keepOpen = keepOpen;
		hostNode.addEventListener("click", (clickEvent) => {
			const keyNode = clickEvent.target.closest("[data-menu-toggle]");
			if (keyNode) {
				this.#turnEntry(keyNode.dataset.menuToggle);
			} else if (clickEvent.target.closest("[data-menu-back]")) {
				this.back();
			}
		});
		hostNode.addEventListener("keydown", (keyEvent) => this.#onKeyDown(keyEvent));
		hostNode.addEventListener("input", ({ target: gaugeNode }) => {
			if (gaugeNode.dataset.menuGauge) {
				gaugeNode.parentNode.querySelector("menu-value").textContent = gaugeNode.value + gaugeNode.dataset.unit;
				gaugeNode.setAttribute("aria-valuetext", gaugeNode.value + gaugeNode.dataset.unit);
			}
		});
		hostNode.addEventListener("change", ({ target: gaugeNode }) => {
			gaugeNode.dataset.menuGauge && gaugeNode.dispatchEvent(new CustomEvent("mlt:command", { bubbles: true, cancelable: true, detail: { command: gaugeNode.dataset.menuGauge, target: gaugeNode, data: { text: gaugeNode.value } } }));
		});
	}

	/** How many cards stand over the stack. */
	get depth() {
		return this.#cardReaders.length;
	}

	/** `readMenus` returns the menus as they are now, the nearest first. It is asked again at every `draw`. */
	show(readMenus) {
		this.#readMenus = readMenus;
		this.#cardReaders = [];
		addEventListener("resize", this.#onResize);
		this.draw();
	}

	/** One menu over the whole pane, with a way back. `readCard` returns it, or null once it is gone. */
	openCard(readCard) {
		this.#cardReaders.push(readCard);
		this.draw();
		this.#hostNode.scrollTop = 0;
	}

	back() {
		this.#cardReaders.pop();
		this.draw();
	}

	/** Open an entry by its key, as `account/language`, and unfold its menu. */
	open(entryKey) {
		const [menuId] = entryKey.split("/", 1);
		this.#foldedIds.has(menuId) && this.#toggleEntry(menuId);
		entryKey === menuId || this.#openKeys.has(entryKey) || this.#toggleEntry(entryKey);
	}

	/** Bring the pane up to date. Nothing is touched where nothing changed. The focus stays, and the scroll too, until a menu has a subject that was not shown before. */
	draw() {
		let cardMenu = null;
		while (this.#cardReaders.length > 0 && !cardMenu) {
			cardMenu = this.#cardReaders.at(-1)();
			cardMenu || this.#cardReaders.pop();
		}
		const shownMenus = cardMenu ? [cardMenu] : this.#readMenus().filter(Boolean);
		if (!cardMenu) {
			const newSubjects = shownMenus.map((menuData) => menuData.subject).filter((menuSubject) => menuSubject !== undefined);
			if (newSubjects.some((menuSubject) => !this.#shownSubjects.includes(menuSubject))) {
				this.#hostNode.scrollTop = 0;
			}
			this.#shownSubjects = newSubjects;
			this.#foldByPlace(shownMenus);
		}
		const menuNodes = shownMenus.map((menuData) => this.#buildMenu(menuData, cardMenu !== null));
		const drawnText = menuNodes.map((menuNode) => menuNode.outerHTML).join("");
		if (drawnText === this.#drawnText) {
			return;
		}
		this.#drawnText = drawnText;
		const focusedKey = this.#hostNode.contains(document.activeElement) ? document.activeElement.dataset.menuKey : undefined;
		mergeNodes(this.#hostNode, menuNodes);
		if (focusedKey !== undefined) {
			this.#findKey(focusedKey)?.focus({ preventScroll: true });
		}
	}

	#findKey(entryKey) {
		return this.#hostNode.querySelector(`[data-menu-key="${CSS.escape(entryKey)}"]`);
	}

	/** Which menus are folded. In the kept keys, `id` is one that the person folded, and `+id` one that the person unfolded. */
	#foldByPlace(shownMenus) {
		const rowRoom = innerHeight / (parseFloat(getComputedStyle(this.#hostNode).fontSize) * ROW_LETTERS), keptCount = this.#openKeys.size;
		let menuPlace = 0, rowCount = 0, isFull = false;
		this.#foldedIds.clear();
		for (const { id: menuId, hasNoHead, about: aboutNode, facts: menuFacts = [], blocks: menuBlocks = [] } of shownMenus) {
			const menuRows = (hasNoHead ? 0 : 1) + (aboutNode ? 2 : 0) + menuFacts.filter(Boolean).length + menuBlocks.flat().filter(Boolean).length;
			if (!hasNoHead) {
				// one of the first starts on the screen, and a later one fits whole
				isFull ||= menuPlace > 0 && (menuPlace < OPEN_PLACES ? rowCount >= rowRoom : rowCount + menuRows > rowRoom);
				menuPlace += 1;
				this.#openKeys.delete(isFull ? menuId : `+${menuId}`);
				this.#openKeys.has(isFull ? `+${menuId}` : menuId) === isFull || this.#foldedIds.add(menuId);
			}
			rowCount += menuRows;
		}
		this.#openKeys.size === keptCount || this.#keepOpen([...this.#openKeys]);
	}

	#toggleEntry(entryKey) {
		this.#openKeys.delete(entryKey) || this.#openKeys.delete(`+${entryKey}`) || this.#openKeys.add(this.#foldedIds.has(entryKey) ? `+${entryKey}` : entryKey);
		this.#keepOpen([...this.#openKeys]);
		this.draw();
	}

	/** A person folds or unfolds. What is unfolded comes into view, just far enough, and where it does not fit its head stands at the top. */
	#turnEntry(entryKey) {
		this.#toggleEntry(entryKey);
		const keyNode = this.#findKey(entryKey);
		if (keyNode?.getAttribute("aria-expanded") !== "true") {
			return;
		}
		// the next change of the menu takes the class away, so what comes later does not move
		keyNode.closest("menu-head")?.parentNode.classList.add("unfolding");
		const turnedNode = keyNode.closest("menu-branch, menu-section"), turnedBox = turnedNode.getBoundingClientRect(), hostBox = this.#hostNode.getBoundingClientRect(), hostStyle = getComputedStyle(this.#hostNode);
		// the head of a menu stays at the top while its rows go by, so a branch begins under it
		const headHeight = turnedNode.localName === "menu-branch" ? turnedNode.closest("menu-section").querySelector("menu-head")?.offsetHeight ?? 0 : 0;
		// a pane scrolls by whole pixels
		const scrollStep = Math.min(Math.ceil(turnedBox.bottom - hostBox.bottom + parseFloat(hostStyle.paddingBottom)), Math.floor(turnedBox.top - hostBox.top - parseFloat(hostStyle.paddingTop) - headHeight));
		scrollStep > 0 && this.#hostNode.scrollBy({ top: scrollStep, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
	}

	#buildMenu(menuData, isCard) {
		const isFolded = !isCard && this.#foldedIds.has(menuData.id), headProps = { ...labelProps(menuData), "data-icon": titleIcon(menuData) };
		const titleNode = isCard
			? el("menu-title", headProps, menuData.label)
			: el("button", { type: "button", ...headProps, "data-menu-key": menuData.id, "data-menu-toggle": menuData.id, "aria-expanded": String(!isFolded) }, menuData.label, el("menu-arrow"));
		return el("menu-section", { "data-menu": menuData.id },
			menuData.hasNoHead ? null : el("menu-head", null,
				isCard ? el("button", { type: "button", class: "button-back", "data-i": buttonIcon("back"), "data-menu-key": "back", "data-menu-back": true }) : null,
				titleNode,
				menuData.clearCommand && !isCard ? el("button", { type: "button", class: "button-clear", "data-i": buttonIcon("clear"), "data-menu-key": `${menuData.id}/clear`, "mlt-click": menuData.clearCommand }) : null),
			...(isFolded ? [] : [
				menuData.about,
				menuData.facts?.some(Boolean) ? el("dl", { class: "card menu-facts" }, ...menuData.facts.filter(Boolean).map((factData) => el("div", { class: factData.isLong ? "long" : null },
					factData.id || factData.label ? el("dt", labelProps(factData), factData.label) : null, el("dd", null, factData.value)))) : null,
				...(menuData.blocks ?? []).map((blockEntries) => blockEntries.filter(Boolean)).filter((blockEntries) => blockEntries.length > 0)
					// choices that each have a picture stand alone, and others share one box
					.map((blockEntries) => el("menu-block", { class: blockEntries.every(({ isChosen, icon: iconName }) => isChosen !== undefined && iconName) ? "choice-cards" : null }, ...blockEntries.map((entryData) => this.#buildEntry(entryData, menuData.id))))
			]));
	}

	#buildEntry(entryData, parentKey) {
		if (entryData.isHeading) {
			return el("menu-heading", { ...labelProps(entryData), "data-icon": titleIcon(entryData) }, entryData.label);
		}
		if (entryData.isNote) {
			return el("menu-note", labelProps(entryData), entryData.label);
		}
		const entryKey = `${parentKey}/${entryData.id}${entryData.argument === undefined ? "" : `:${entryData.argument}`}`;
		if (entryData.isGauge) {
			const { value: gaugeValue, unit: unitText = "" } = entryData;
			return el("label", { class: `menu-gauge${entryData.label ? "" : ` menu-word menu-${entryData.id}`}`, "data-icon": entryData.icon }, entryData.label ? el("menu-label", null, entryData.label) : null, el("menu-value", null, gaugeValue + unitText),
				el("input", { type: "range", min: entryData.min, max: entryData.max, step: entryData.step, value: gaugeValue, "aria-valuetext": gaugeValue + unitText, "data-unit": unitText, "data-menu-key": entryKey, "data-menu-gauge": entryData.command ?? entryData.id }));
		}
		const isOpen = entryData.entries !== undefined && this.#openKeys.has(entryKey), pictureName = entryData.icon ?? (entryData.label ? null : buttonIcon(entryData.id));
		const buttonNode = el("button", {
			type: "button",
			class: [entryData.label ? "" : `menu-word menu-${entryData.id}`, entryData.isDanger ? "danger" : ""].filter(Boolean).join(" ") || null,
			"data-menu-key": entryKey,
			"data-icon": entryData.isChosen === undefined ? pictureName : null,
			"data-arg": entryData.argument,
			"mlt-click": entryData.entries === undefined && !entryData.refusal ? entryData.command ?? entryData.id : null,
			"aria-disabled": entryData.refusal ? "true" : null,
			"data-menu-toggle": entryData.entries === undefined ? null : entryKey,
			"aria-expanded": entryData.entries === undefined ? null : String(isOpen),
			"aria-pressed": entryData.isPressed === undefined ? null : String(entryData.isPressed),
			"aria-haspopup": entryData.isAsking && !entryData.refusal ? "dialog" : null,
			role: entryData.isChosen === undefined ? null : "radio",
			"aria-checked": entryData.isChosen === undefined ? null : String(entryData.isChosen)
		// the ring of a choice stands where the picture of another entry is
		}, entryData.isChosen !== undefined && pictureName ? el("menu-picture", { "data-icon": pictureName }) : null, entryData.isAsking ? el("menu-words", null, entryData.label ? el("menu-label", null, entryData.label) : el("span", labelProps(entryData)), el("menu-asks", null, "…")) : entryData.label ? el("menu-label", null, entryData.label) : null, entryData.value ? el("menu-value", null, entryData.value) : null, entryData.sample ? el("menu-sample", { "data-look": entryData.sample }) : null, entryData.refusal ? el("menu-refusal", null, entryData.refusal) : null, entryData.entries === undefined ? null : el("menu-arrow"));
		if (entryData.entries === undefined) {
			return buttonNode;
		}
		// what is not open is not asked for, so a long branch costs nothing until then
		return el("menu-branch", null, buttonNode, isOpen ? el("menu-entries", null, ...entryData.entries().filter(Boolean).map((innerData) => this.#buildEntry(innerData, entryKey))) : null);
	}

	/** Up and down go through what is shown, Home and End to its ends, right opens, left closes or goes to the entry above. */
	#onKeyDown(keyEvent) {
		const focusedNode = keyEvent.target.closest("[data-menu-key]");
		const isPulled = focusedNode?.type === "range" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(keyEvent.key);
		if (!focusedNode || isPulled || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey) {
			return;
		}
		const isOpen = focusedNode.getAttribute("aria-expanded");
		if (["ArrowDown", "ArrowUp", "Home", "End"].includes(keyEvent.key)) {
			const keyNodes = [...this.#hostNode.querySelectorAll("[data-menu-key]")], focusedIndex = keyNodes.indexOf(focusedNode);
			keyNodes[{ ArrowDown: focusedIndex + 1, ArrowUp: focusedIndex - 1, Home: 0, End: keyNodes.length - 1 }[keyEvent.key]]?.focus();
		} else if ((keyEvent.key === "ArrowRight" && isOpen === "false") || (keyEvent.key === "ArrowLeft" && isOpen === "true")) {
			this.#turnEntry(focusedNode.dataset.menuToggle);
		} else if (keyEvent.key === "ArrowLeft") {
			focusedNode.closest("menu-entries")?.parentNode.firstElementChild.focus();
		} else {
			return;
		}
		keyEvent.preventDefault();
	}
}
