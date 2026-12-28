// Plane owns the screen stack and walks it. Screens know nothing about their siblings.
// It does no layout: no measuring, no positioning, no getBoundingClientRect. Layout is CSS.

import { ScreenInitial } from "./screens.js";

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

	constructor(rootElement, { templates: templateSet, contextTemplate = null } = {}) {
		if (!rootElement) {
			throw new TypeError("mlt: Plane needs its root element");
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

		if (rootElement.mltInitialHTML === undefined) {
			rootElement.mltInitialHTML = rootElement.innerHTML;
		}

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
		}

		const planeSignal = this.#abortController.signal;
		rootElement.addEventListener("click", this.#onClick.bind(this), { capture: true, signal: planeSignal });
		rootElement.addEventListener("keydown", this.#onKeyDown.bind(this), { capture: true, signal: planeSignal });
	}

	/** Passed to anything registering listeners that must die with this plane. */
	get signal() {
		return this.#abortController.signal;
	}

	/** Remove every listener this plane registered and drop its stack. */
	destroy() {
		this.#abortController.abort();
		while (this.view) {
			const leavingScreen = this.view;
			this.view = leavingScreen.parent || null;
			leavingScreen.dispose();
		}
		this.screen = null;
		return this;
	}

	/**
	 * Enter a screen. Every current view whose priority is at or below the entering
	 * screen's is destroyed first -- this walk is the plane's, not the screen's.
	 */
	enter(enteringScreen) {
		enteringScreen.plane = this;
		enteringScreen.create();

		while (this.view && this.view.priority <= enteringScreen.priority) {
			if (this.view === enteringScreen) {
				enteringScreen.activate(this);
				this.checkContext();
				return enteringScreen;
			}
			const leavingScreen = this.view;
			this.view = leavingScreen.parent || null;
			leavingScreen.dispose();
		}

		if (enteringScreen.parent === null) {
			enteringScreen.parent = this.view;
		}
		enteringScreen.insert(this);
		if (enteringScreen.isView) {
			this.view && this.view.leave();
			this.view = enteringScreen;
		}
		enteringScreen.activate(this);
		this.checkContext();
		return enteringScreen;
	}

	/** Reset the plane to the markup the server sent. */
	reset() {
		this.destroy();
		this.element.innerHTML = this.element.mltInitialHTML;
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

	/** Whether CSS is currently showing the context pane. The stylesheet decides, not JS. */
	contextShown() {
		const contextSize = getComputedStyle(this.element)
			.getPropertyValue("--lt-right-context-sz")
			.trim();
		return contextSize !== "" && contextSize !== "0" ? contextSize : false;
	}

	checkContext() {
		this.contextClass("-lt-element-focused", this.focusedElement);
		return this;
	}

	/**
	 * Raise a command. The active screen gets first refusal; returning true stops it there.
	 * Otherwise it leaves as a bubbling `mlt:command` event -- the consumer's seam.
	 */
	command(commandName, targetNode = null, commandData = undefined) {
		if (!commandName) {
			return false;
		}
		const activeScreen = this.view;
		if (activeScreen && activeScreen.onEvent && activeScreen.onEvent(commandName, commandData, targetNode) === true) {
			return true;
		}
		return this.element.dispatchEvent(new CustomEvent("mlt:command", {
			detail: { command: commandName, target: targetNode, data: commandData },
			bubbles: true,
			cancelable: true
		}));
	}

	/** Listen for commands raised on this plane. Torn down with the plane. */
	onCommand(commandHandler) {
		this.element.addEventListener("mlt:command", commandHandler, { signal: this.signal });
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
		// Empty space: only with no box open, outside the context pane, and not at the end of selecting a text.
		if (this.screen === this.view && !(this.context && this.context.contains(userEvent.target)) && getSelection().isCollapsed) {
			this.command(this.element.getAttribute("mlt-click-empty"), this.element);
		}
	}

	#onKeyDown(keyEvent) {
		if (keyEvent.defaultPrevented) {
			return;
		}
		if (keyEvent.key === "Escape") {
			this.command("click-button-close", keyEvent.target);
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
