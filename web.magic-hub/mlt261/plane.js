// Plane owns the screen stack and walks it. Screens know nothing about their siblings.
// It does no layout: no measuring, no positioning, no getBoundingClientRect. Layout is CSS.

import { BalloonStack } from "./balloon.js";
import { buttonNode } from "./buttons.js";
import { hearHints } from "./hint.js";
import { setLevel } from "./levels.js";
import { el } from "./markup.js";
import { moveNode } from "./motion.js";
import { ScreenInitial, ScreenNamed } from "./screens.js";
import { watchParts } from "./size-watch.js";

/** The states that every application has. Each is a screen with a picture, the words of its name and the button that leads on. */
const BASIC_STATES = {
	connecting: { icon: "connect" },
	offline: { icon: "offline", buttons: ["retry"] },
	error: { icon: "warn", buttons: ["retry"] },
	unknown: { icon: "question" },
	obsolete: { icon: "warn", buttons: ["refresh"] }
};

/** What a plane raised itself. Any other `mlt:command` comes from an element of the application, or from a person at the console. */
const raisedEvents = new WeakSet();

const INTERACTIVE_TAGS = new Set(["BUTTON", "LABEL", "INPUT", "SELECT", "TEXTAREA", "A", "SUMMARY"]);

/** Derive a command name from an empty `mlt-click`, as `click-<name>`. */
function derivedCommand(commandNode) {
	const nodeName = commandNode.mltName || commandNode.getAttribute("name") || commandNode.classList[0];
	return nodeName ? `click-${nodeName}` : null;
}

function commandOf(commandNode) {
	if (commandNode.mltClick) {
		return commandNode.mltClick;
	}
	if (!commandNode.getAttribute) {
		return null;
	}
	const clickCommand = commandNode.getAttribute("mlt-click");
	if (clickCommand) {
		return clickCommand;
	}
	return commandNode.hasAttribute("mlt-click") ? derivedCommand(commandNode) : null;
}

/**
 * A plane is one interaction root holding one stack of screens.
 * Every screen it enters receives the plane through `activate`, never through a constructor.
 */
export class Plane {
	#abortController = new AbortController();
	#waitingNode = null;
	#noteNode;
	#noteTimer = 0;
	#balloonStack;
	#shadeNode = null;
	/** Whether the pane lay over the page when it was looked at last. */
	#wasOver = false;
	#paneOpener = null;
	// the kept screens, in the order they were opened
	#windowScreens = new Set();
	#dialogMakers = new Map();
	#stateMakers = new Map(Object.entries(BASIC_STATES).map(([stateName, stateParts]) => [stateName, () => this.enter(new ScreenNamed(this.templates, stateName, stateParts))]));
	#lineNode = el("net-line", { class: "connection", role: "status" }, el("span"), buttonNode("retry", "retry"));
	#lineStack = el("line-stack", { role: "status", "aria-atomic": "false" });

	/** `contextOver` lets the pane of the menus lie over the page: "always", or "narrow" for a pane that stands beside the page where there is room for both. */
	constructor(rootElement, { templates: templateSet, contextTemplate = null, contextOver = null } = {}) {
		if (!rootElement) {
			throw new TypeError("mlt: Plane needs its root element");
		}
		// `mlt-check.js` has told the person, and nothing of the application starts behind those words
		if (document.documentElement.dataset.browser === "obsolete") {
			throw new Error("mlt: this browser is too old for the page");
		}
		if (!templateSet) {
			throw new TypeError("mlt: Plane needs a TemplateSet");
		}
		this.element = rootElement;
		this.templates = templateSet;
		this.view = null;
		this.screen = null;
		this.context = null;
		this.contextBody = null;

		rootElement.mltInitialNodes ??= [...rootElement.childNodes].map((initialNode) => initialNode.cloneNode(true));

		const firstElement = rootElement.firstElementChild;
		if (firstElement) {
			this.view = new ScreenInitial(firstElement);
			this.view.plane = this;
			this.screen = this.view;
		}

		if (contextTemplate && templateSet.has(contextTemplate)) {
			this.context = templateSet.get(contextTemplate);
			this.contextBody = this.context.querySelector("context-body");
			rootElement.append(this.context);
			if (contextOver) {
				rootElement.dataset.contextOver = contextOver;
				this.context.tabIndex = -1;
				this.#shadeNode = rootElement.appendChild(el("pane-shade", { role: "button" }));
				const closeButton = buttonNode("close");
				this.#shadeNode.mltClick = closeButton.mltClick = () => this.closeContext();
				this.context.querySelector(":scope > menu-head")?.append(el("menu-title", { class: "menu-pane", "data-icon": "menu" }), closeButton);
				// a window that turns puts the pane beside the page, and never lets one that stood there fall over it
				// put off, because a size changed while sizes are told is an error of the page
				const sizeObserver = new ResizeObserver(() => setTimeout(() => this.isContextOver && !this.#wasOver ? this.closeContext() : this.checkContext()));
				sizeObserver.observe(rootElement);
				this.signal.addEventListener("abort", () => sizeObserver.disconnect());
			}
		}

		// all stand there from the start, because a screen reader hears only a change of what it knows
		this.#noteNode = document.createElement("plane-note");
		this.#noteNode.setAttribute("role", "status");
		const planeSignal = this.#abortController.signal;
		this.#balloonStack = new BalloonStack(planeSignal);
		rootElement.append(this.#lineNode, this.#lineStack, this.#noteNode, this.#balloonStack.node);

		// a key still held from the act itself does not take away what the act has just said
		["pointerdown", "keydown"].forEach((eventName) => document.addEventListener(eventName, ({ repeat: isHeld }) => { isHeld || this.#noteNode.replaceChildren(); }, { capture: true, signal: planeSignal }));
		hearHints(rootElement, planeSignal);
		rootElement.addEventListener("click", this.#onClick.bind(this), { capture: true, signal: planeSignal });
		rootElement.addEventListener("keydown", this.#onKeyDown.bind(this), { capture: true, signal: planeSignal });
		rootElement.addEventListener("input", ({ target: typedNode }) => {
			const inputCommand = typedNode.getAttribute("mlt-input");
			inputCommand && this.command(inputCommand, typedNode, { text: typedNode.value });
		}, { signal: planeSignal });
		// before every `onCommand`, so what comes from outside goes the way of any command
		rootElement.addEventListener("mlt:command", (commandEvent) => {
			if (!raisedEvents.has(commandEvent)) {
				const { command: commandName, target: targetNode, data: commandData } = commandEvent.detail;
				commandEvent.stopImmediatePropagation();
				this.command(commandName, targetNode ?? (commandEvent.target === rootElement ? null : commandEvent.target), commandData) || commandEvent.preventDefault();
			}
		}, { signal: planeSignal });
	}

	/** Passed to anything registering listeners that must die with this plane. */
	get signal() {
		return this.#abortController.signal;
	}

	/** The open windows, `{ screen, isShown }`: every screen with `isKept` that was entered and not let go, in the order they were opened. */
	get windows() {
		return [...this.#windowScreens].map((windowScreen) => ({ screen: windowScreen, isShown: windowScreen.status !== "initial" }));
	}

	/** Listen for a window that is opened, shown, put out of sight or let go. The `detail` of the event has the `windows`. Torn down with the plane. */
	onWindows(windowsHandler) {
		this.element.addEventListener("mlt:windows", windowsHandler, { signal: this.signal });
		return this;
	}

	#tellWindows() {
		this.element.dispatchEvent(new CustomEvent("mlt:windows", { detail: { windows: this.windows } }));
	}

	/** Remove every listener this plane registered and drop its stack. */
	destroy() {
		this.#balloonStack.clear();
		this.#balloonStack.node.remove();
		this.#abortController.abort();
		clearTimeout(this.#noteTimer);
		this.#noteNode.remove();
		this.#lineNode.remove();
		this.#lineStack.remove();
		this.element.style.removeProperty("--lt-lines");
		this.#shadeNode?.remove();
		while (this.view) {
			const leavingScreen = this.view;
			this.view = leavingScreen.parent || null;
			leavingScreen.dispose();
		}
		this.screen = null;
		this.#windowScreens.clear();
		return this;
	}

	/**
	 * Enter a screen. Every current view whose priority is at or below the entering
	 * screen's is destroyed first -- this walk is the plane's, not the screen's.
	 */
	enter(enteringScreen) {
		enteringScreen.isModal || enteringScreen.isBlocker || this.isContextOver && this.closeContext();
		enteringScreen.plane = this;
		enteringScreen.create();
		let isWindowMoved = enteringScreen.isKept;

		while (this.view && this.view.priority <= enteringScreen.priority) {
			if (this.view === enteringScreen) {
				enteringScreen.activate(this);
				this.checkContext();
				return enteringScreen;
			}
			const leavingScreen = this.view;
			this.view = leavingScreen.parent || null;
			leavingScreen.dispose();
			isWindowMoved ||= leavingScreen.isKept;
		}

		if (enteringScreen.parent === null) {
			enteringScreen.parent = this.view;
		}
		// it may still be on its way out
		enteringScreen.screen.classList.remove("ui-hide", "ui-disappear");
		enteringScreen.isKept && enteringScreen.screen.isConnected ? watchParts(enteringScreen.screen, true) : enteringScreen.insert(this);
		moveNode(enteringScreen.screen, "ui-appear");
		if (enteringScreen.isView) {
			this.view && this.view.leave(enteringScreen);
			this.view = enteringScreen;
		}
		enteringScreen.activate(this);
		this.checkContext();
		if (enteringScreen.isKept) {
			this.#windowScreens.add(enteringScreen);
			enteringScreen.onRelease = () => this.#windowScreens.delete(enteringScreen) && this.#tellWindows();
		}
		isWindowMoved && this.#tellWindows();
		return enteringScreen;
	}

	/** Take off the box on top, with the layer below it. What it stood on is the view again. */
	closeModal() {
		while (this.view && (this.view.isModal || this.view.isBlocker)) {
			const leavingScreen = this.view;
			this.view = leavingScreen.parent || null;
			leavingScreen.dispose();
		}
		this.view && this.view.activate(this);
		return this.checkContext();
	}

	/** Adds dialogs by their IDs, `{ <id>: (plane, dialogData) => <a promise of what the person did> }`. An ID that is there takes the new one. */
	addDialogs(makersById) {
		for (const [dialogId, dialogMaker] of Object.entries(makersById)) {
			this.#dialogMakers.set(dialogId, dialogMaker);
		}
		return this;
	}

	get dialogIds() {
		return [...this.#dialogMakers.keys()];
	}

	/** Opens a dialog by its ID. Resolves to what the person did, and to nothing where the box was closed. */
	async openDialog(dialogId, dialogData = {}) {
		if (!this.#dialogMakers.has(dialogId)) {
			throw new Error(`mlt: no dialog '${dialogId}'`);
		}
		return this.#dialogMakers.get(dialogId)(this, dialogData);
	}

	/** Adds the screens of a state by their names, `{ <name>: (plane) => <enters its screen> }`. A name that is there, those of the library among them, takes the new one. */
	addStates(makersByName) {
		for (const [stateName, stateMaker] of Object.entries(makersByName)) {
			this.#stateMakers.set(stateName, stateMaker);
		}
		return this;
	}

	get stateNames() {
		return [...this.#stateMakers.keys()];
	}

	openState(stateName) {
		if (!this.#stateMakers.has(stateName)) {
			throw new Error(`mlt: no state '${stateName}'`);
		}
		this.#stateMakers.get(stateName)(this);
		return this;
	}

	/** Puts the word of the connection on the plane as `data-net`. While it is `offline` or `connecting` a line says so, unless the screen does. */
	showConnection(stateWord) {
		this.element.dataset.net = stateWord;
		return this;
	}

	/** Shows a line at the foot of every screen until it is closed, with the button of one command. The words of `lineId` stand in the stylesheet of the language, and `text` is data. The same `lineId` again takes the place of its line. Gives what closes it. */
	showLine(lineId, { text: lineText, level: levelName, command: commandName, argument: commandArgument } = {}) {
		const lineNode = setLevel(el("net-line", { class: lineId }, el("span", null, lineText), commandName && buttonNode(commandName, commandName, { argument: commandArgument })), levelName);
		const sameLine = [...this.#lineStack.children].find(({ className: shownId }) => shownId === lineId);
		sameLine ? sameLine.replaceWith(lineNode) : this.#lineStack.append(lineNode);
		this.element.style.setProperty("--lt-lines", this.#lineStack.childElementCount);
		return () => {
			const hadFocus = lineNode.contains(document.activeElement);
			lineNode.remove();
			this.element.style.setProperty("--lt-lines", this.#lineStack.childElementCount);
			hadFocus && this.view?.screen.focus({ preventScroll: true });
		};
	}

	/** Gives every `screen-foot` the line of the organisation, a plain text. An empty one takes it away. */
	showFootLine(footText) {
		const footLine = footText?.replace(/[\s\p{Cc}]+/gu, " ").trim();
		this.element.style.setProperty("--ui-foot-line", footLine ? JSON.stringify(footLine) : "");
		return this;
	}

	/** Reset the plane to the markup the server sent. */
	reset() {
		this.destroy();
		this.element.replaceChildren(...this.element.mltInitialNodes.map((initialNode) => initialNode.cloneNode(true)));
		return this;
	}

	get focusedElement() {
		return (this.screen && this.screen.focusedElement) || null;
	}

	focusElement(focusNode = null) {
		this.screen && this.screen.focusElement && this.screen.focusElement(focusNode);
		return this;
	}

	/** Toggle a class on the context pane and its body at once. Returns the state applied. */
	contextClass(className, isActive) {
		for (const contextNode of [this.context, this.contextBody]) {
			contextNode && contextNode.classList.toggle(className, Boolean(isActive));
		}
		return Boolean(isActive);
	}

	/** Whether the pane is open and lies over the page, which is dimmed and out of reach then. */
	get isContextOver() {
		return Boolean(this.#shadeNode && this.context.classList.contains("-lt-open") && getComputedStyle(this.#shadeNode).display !== "none");
	}

	/** Opens the pane. One that lies over the page takes the focus. */
	openContext() {
		const isOverBefore = this.isContextOver;
		this.contextClass("-lt-open", true);
		if (this.isContextOver && !isOverBefore) {
			this.#paneOpener = document.activeElement;
			this.screen === this.view && this.context.focus({ preventScroll: true });
		}
		return this.checkContext();
	}

	/** Closes the pane, and gives the focus back to what had it. */
	closeContext() {
		const isFocusInside = this.context?.contains(document.activeElement);
		this.contextClass("-lt-open", false);
		this.checkContext();
		isFocusInside && this.#paneOpener?.focus({ preventScroll: true });
		this.#paneOpener = null;
		return this;
	}

	/** Whether CSS is currently showing the context pane. The stylesheet decides, not JS. */
	contextShown() {
		const contextSize = getComputedStyle(this.context ?? this.element)
			.getPropertyValue("--lt-right-context-sz")
			.trim();
		return contextSize !== "" && contextSize !== "0" ? contextSize : false;
	}

	checkContext() {
		this.contextClass("-lt-element-focused", this.focusedElement);
		if (this.#shadeNode) {
			this.#wasOver = this.isContextOver;
			const isPageHeld = this.#wasOver || Boolean(this.view && (this.view.isModal || this.view.isBlocker));
			for (const pageScreen of this.element.querySelectorAll(":scope > screen")) {
				pageScreen.inert = isPageHeld;
			}
		}
		return this;
	}

	/**
	 * Raise a command. The active screen gets first refusal; returning true stops it there.
	 * Otherwise it leaves as a bubbling `mlt:command` event -- the consumer's seam.
	 * A text for a field whose `mlt-input` has this name goes into that field, which then raises the command.
	 */
	command(commandName, targetNode = null, commandData = undefined) {
		if (!commandName) {
			return false;
		}
		// a part of that name takes it and raises the command itself, and one that has nothing to change lets it pass
		for (const partNode of commandData && typeof commandData === "object" ? this.element.querySelectorAll(`[mlt-input="${CSS.escape(commandName)}"]`) : []) {
			if (partNode === targetNode) {
				continue;
			}
			const partAnswer = partNode.mltInput?.(commandData);
			if (partAnswer !== undefined) {
				return partAnswer;
			}
			if (!partNode.mltInput && typeof commandData.text === "string" && partNode.value !== commandData.text) {
				partNode.value = commandData.text;
				return partNode.dispatchEvent(new InputEvent("input", { bubbles: true }));
			}
		}
		const activeScreen = this.view;
		if (activeScreen && activeScreen.onEvent && activeScreen.onEvent(commandName, commandData, targetNode) === true) {
			return true;
		}
		const raisedEvent = new CustomEvent("mlt:command", {
			detail: { command: commandName, target: targetNode, data: commandData },
			bubbles: true,
			cancelable: true
		});
		raisedEvents.add(raisedEvent);
		return this.element.dispatchEvent(raisedEvent);
	}

	/** Listen for commands raised on this plane. Torn down with the plane. */
	onCommand(commandHandler) {
		this.element.addEventListener("mlt:command", commandHandler, { signal: this.signal });
		return this;
	}

	/** Mark the node pressed until the promise of its command settles. The same press, made again at once, raises nothing meanwhile. */
	waitFor(pressedNode, answerPromise) {
		if (!pressedNode || pressedNode === this.element) {
			return this;
		}
		this.#waitingNode = pressedNode;
		pressedNode.mltAnswer = answerPromise;
		pressedNode.setAttribute("aria-busy", "true");
		const releaseNode = () => {
			// a later press of the same node still waits
			if (pressedNode.mltAnswer !== answerPromise) {
				return;
			}
			pressedNode.mltAnswer = null;
			pressedNode.removeAttribute("aria-busy");
			if (this.#waitingNode === pressedNode) {
				this.#waitingNode = null;
			}
		};
		answerPromise.then(releaseNode, releaseNode);
		return this;
	}

	/** Say shortly that something is done, for the eye and for a screen reader. Nodes or texts. A new one takes the place of the last, and a press or a key takes it away. */
	say(...noteParts) {
		clearTimeout(this.#noteTimer);
		this.#noteNode.replaceChildren(...noteParts);
		this.#noteTimer = setTimeout(() => this.#noteNode.replaceChildren(), 4000);
		return this;
	}

	/** Tells a news that needs no answer, `{ text, level }`: a text or a node, of the level `info`, `warn`, `error` or `done`. `actNode` is one button. Gives what takes it away. */
	showBalloon(balloonData, actNode) {
		return this.#balloonStack.show(balloonData, actNode);
	}

	/** Takes all balloons away, as at a sign-out. */
	clearBalloons() {
		this.#balloonStack.clear();
		return this;
	}

	#applyClickFocus(clickedNode) {
		if (!clickedNode.classList.contains("-lt-click-focus")) {
			if (this.screen === this.view) {
				this.focusElement(null);
			}
			return true;
		}
		for (let focusNode = clickedNode; focusNode && focusNode !== this.element; focusNode = focusNode.parentElement) {
			if (focusNode.classList.contains("-lt-click-focus-element")) {
				if (this.focusedElement === focusNode) {
					if (this.screen !== this.view) {
						return false;
					}
					this.focusElement(null);
					return true;
				}
				this.focusElement(focusNode);
				return true;
			}
			if (focusNode.classList.contains("-lt-screen-events")) {
				break;
			}
		}
		return true;
	}

	#onClick(userEvent) {
		for (let clickedNode = userEvent.mltClickTarget || userEvent.target; clickedNode && clickedNode !== this.element; clickedNode = clickedNode.parentElement) {
			const clickAction = commandOf(clickedNode);
			if (clickAction) {
				if (clickedNode === this.#waitingNode) {
					userEvent.preventDefault();
					userEvent.stopPropagation();
					return;
				}
				this.#waitingNode = null;
				if (!this.#applyClickFocus(clickedNode)) {
					continue;
				}
				if (typeof clickAction === "function") {
					clickAction.call(clickedNode, userEvent);
				} else {
					this.command(clickAction, clickedNode);
				}
				this.checkContext();
				if (clickedNode.tagName === "LABEL") {
					return;
				}
				userEvent.preventDefault();
				userEvent.stopPropagation();
				return;
			}
			if (clickedNode.classList.contains("-lt-screen-events")) {
				this.focusElement(null);
				this.checkContext();
				userEvent.preventDefault();
				userEvent.stopPropagation();
				break;
			}
			if (INTERACTIVE_TAGS.has(clickedNode.tagName)) {
				return;
			}
		}
		// Empty space: only with no box open, outside the context pane and what lies over the page, and not at the end of selecting a text.
		if (this.screen === this.view && !userEvent.target.closest("[popover]") && !(this.context && this.context.contains(userEvent.target)) && getSelection().isCollapsed) {
			this.command(this.element.getAttribute("mlt-click-empty"), this.element);
		}
	}

	#onKeyDown(keyEvent) {
		if (keyEvent.defaultPrevented) {
			return;
		}
		if (keyEvent.key === "Escape") {
			if (this.screen === this.view && this.isContextOver) {
				this.closeContext();
			} else {
				this.command("click-button-close", keyEvent.target);
			}
			keyEvent.preventDefault();
			keyEvent.stopPropagation();
			return;
		}
		if (keyEvent.key !== "Enter") {
			return;
		}
		for (let enteredNode = keyEvent.target; enteredNode && enteredNode !== this.element; enteredNode = enteredNode.parentElement) {
			const enterAction = enteredNode.mltEnter || (enteredNode.getAttribute && enteredNode.getAttribute("mlt-enter"));
			if (enterAction) {
				if (typeof enterAction === "function") {
					enterAction.call(enteredNode, keyEvent);
				} else {
					this.command(enterAction, enteredNode);
				}
				keyEvent.preventDefault();
				keyEvent.stopPropagation();
				return;
			}
			const clickSelector = enteredNode.mltEnterClick || (enteredNode.getAttribute && enteredNode.getAttribute("mlt-enter-click"));
			if (clickSelector && enteredNode.parentElement) {
				const clickTarget = enteredNode.parentElement.querySelector(clickSelector);
				if (clickTarget) {
					enteredNode.blur && enteredNode.blur();
					clickTarget.focus && clickTarget.focus();
					keyEvent.mltClickTarget = clickTarget;
					this.#onClick(keyEvent);
					return;
				}
			}
			if (commandOf(enteredNode) || INTERACTIVE_TAGS.has(enteredNode.tagName)) {
				return;
			}
		}
	}
}
