// No module-level mutable state and no ambient plane: a screen receives its Plane in activate().
// The priority stack walk itself lives in Plane, which is the object that owns the stack.

import { buttonNode } from "./buttons.js";
import { ApplicationLayout } from "./layout.js";
import { moveNode } from "./motion.js";
import { watchParts } from "./size-watch.js";

/** Priority bands. A screen entering destroys every current view whose priority is <= its own. */
export const PRIORITY = Object.freeze({
	MODAL: 1000,
	BLOCKER: 2000,
	FOCUSER: 3000,
	VIEW: 3100,
	INITIAL: 9999
});

/**
 * Lifecycle: initial -> ready -> active. `create`/`leave`/`destroy` are callable by anyone;
 * `activate`/`dispose` are called by Plane as it walks the stack and are not a consumer API.
 */
export class ScreenAbstract {
	status = "initial";
	plane = null;
	parent = null;
	screen = null;
	/** true keeps the screen in the page, out of sight, when another takes its place: a frame that leaves the page starts anew. */
	isKept = false;
	/** Set by the plane that keeps the screen as a window: what it does once the screen is let go. */
	onRelease = null;
	_focusedElement = null;

	get priority() {
		return 0;
	}

	/** false keeps a screen off the view stack (a focuser decorates the view it sits on). */
	get isView() {
		return true;
	}

	get isBlocker() {
		return false;
	}

	get isModal() {
		return false;
	}

	get name() {
		return "screen-abstract";
	}

	/** Whether the screen took a message `{ command, arguments }` that the service pushed. Overridden by one that shows what comes piece by piece. */
	takeMessage() {
		return false;
	}

	/** When non-null, only the named command elements stay visible. */
	get viewElements() {
		return null;
	}

	create() {
		if (this.status === "initial") {
			this.status = "ready";
			this.onCreate();
		}
		return this;
	}

	/** Convenience: the plane owns the walk, so this forwards rather than implementing it. */
	enter(ownerPlane) {
		if (!ownerPlane) {
			throw new TypeError(`mlt: ${this} cannot enter without a Plane`);
		}
		return ownerPlane.enter(this);
	}

	leave() {
		if (this.status === "active") {
			this.status = "ready";
			this.onLeave();
		}
		return this;
	}

	destroy() {
		if (this.status === "active") {
			this.status = "ready";
			this.onLeave();
		}
		if (this.status === "ready") {
			this.status = "initial";
			this.onDestroy();
		}
		return this;
	}

	/** Called by Plane. Attaches this screen's element; overridden where placement differs. */
	insert(ownerPlane) {
		ownerPlane.element.append(this.screen);
	}

	/** Called by Plane once this screen is placed and is the current view. */
	activate(ownerPlane) {
		this.plane = ownerPlane;
		if (this.status === "initial") {
			this.status = "ready";
			this.onCreate();
		}
		if (this.status !== "active") {
			this.status = "active";
			this.onEnter();
		}
		return this;
	}

	/** Called by Plane when the stack walk pops this screen off. */
	dispose() {
		this.destroy();
		this.plane = null;
		return this;
	}

	onCreate() {
		if (!this.screen) {
			return;
		}
		const allowedNames = this.viewElements;
		for (const namedNode of this.screen.querySelectorAll("view-commands > button, header-side > button, view-text > span[name]")) {
			namedNode.mltName = namedNode.mltName || namedNode.getAttribute("name") || namedNode.classList[0];
			if (allowedNames && !allowedNames[namedNode.mltName]) {
				namedNode.classList.add("ui-hide");
			}
		}
	}

	onEnter() {}

	onEvent(commandName) {
		return undefined;
	}

	onLeave() {}

	onDestroy() {
		this.screen && moveNode(this.screen, "ui-disappear", () => {
			// it may have been entered again meanwhile
			if (this.status === "initial") {
				if (this.isKept) {
					this.screen.classList.add("ui-hide");
					watchParts(this.screen, false);
				} else {
					this.screen.remove();
				}
			}
		});
	}

	/** A kept screen goes for good: at once where it is out of sight, else when it is left. */
	release() {
		this.isKept = false;
		this.status === "initial" && this.screen.remove();
		this.onRelease?.();
	}

	get focusedElement() {
		return this._focusedElement || null;
	}

	focusElement(focusNode = null) {
		this._focusedElement = focusNode;
		return this;
	}

	toString() {
		return `${this.constructor.name}(${this.name}, ${this.status})`;
	}
}

/** Decorates the screen below it with a focus ring; never becomes the view itself. */
export class ScreenFocuser extends ScreenAbstract {
	focused = null;

	constructor(templateSet) {
		super();
		this.screen = templateSet.get("focus-plane");
	}

	get priority() {
		return PRIORITY.FOCUSER;
	}

	get isView() {
		return false;
	}

	get name() {
		return "focuser";
	}

	insert(ownerPlane) {
		(this.parent ? this.parent.screen : ownerPlane.element).append(this.screen);
	}

	onCreate() {
		super.onCreate();
		this.screen.addEventListener("click", () => {
			this.parent && this.parent.focusElement(null);
			this.plane && this.plane.checkContext();
		}, { capture: true, signal: this.plane && this.plane.signal });
	}

	onEnter() {
		this.checkFocused();
	}

	onDestroy() {
		super.onDestroy();
		this.focused && this.focused.classList.remove("ui-focused", "-lt-focused");
		this.focused = null;
	}

	checkFocused() {
		const wantedElement = this.parent ? this.parent.focusedElement : null;
		if (wantedElement === this.focused) {
			return;
		}
		this.focused && this.focused.classList.remove("ui-focused", "-lt-focused");
		this.focused = wantedElement;
		this.focused && this.focused.classList.add("ui-focused", "-lt-focused");
	}
}

/** The dimmed layer a modal sits on. Swallows interaction with whatever is underneath. */
export class ScreenBlocker extends ScreenAbstract {
	focused = null;

	constructor(templateSet) {
		super();
		this.screen = templateSet.get("modal-plane");
	}

	get priority() {
		return PRIORITY.BLOCKER;
	}

	get isBlocker() {
		return true;
	}

	get name() {
		return "blocker";
	}

	onCreate() {
		super.onCreate();
		this.checkFocused();
	}

	onEnter() {
		this.checkFocused();
	}

	onDestroy() {
		super.onDestroy();
		this.focused && this.focused.classList.remove("ui-exclusive");
		this.focused = null;
	}

	checkFocused() {
		const wantedElement = this.plane ? this.plane.focusedElement : null;
		if (wantedElement === this.focused) {
			return;
		}
		this.focused && this.focused.classList.remove("ui-exclusive");
		this.screen.classList.toggle("ui-blocker-focused", Boolean(wantedElement));
		this.screen.classList.toggle("ui-blocker-exclusive", Boolean(wantedElement));
		this.focused = wantedElement;
		this.focused && this.focused.classList.add("ui-exclusive");
	}
}

/** A modal. Reuses the blocker below it when there is one, otherwise raises its own. */
export class ScreenModal extends ScreenAbstract {
	// for the ID of a title: the box before this one may still be in the page
	static #boxCount = 0;
	blocker = null;
	head = null;
	body = null;
	#openerNode = null;
	#heldNodes = [];

	constructor(templateSet, templateName = "modal-center-box") {
		super();
		this.templates = templateSet;
		this.screen = templateSet.get(templateName);
	}

	get priority() {
		return PRIORITY.MODAL;
	}

	get isModal() {
		return true;
	}

	get name() {
		return "screen-modal";
	}

	insert(ownerPlane) {
		const lowerScreen = this.parent;
		// noted before the layer comes: the plane holds the page from then on, and what this box does not hold it cannot let go
		this.#openerNode = document.activeElement;
		this.#heldNodes = [...ownerPlane.element.children].filter((besideNode) => !(lowerScreen?.isBlocker && besideNode === lowerScreen.screen) && besideNode.localName !== "balloon-stack" && !besideNode.inert);
		if (lowerScreen && lowerScreen.isBlocker) {
			this.blocker = lowerScreen;
			lowerScreen.checkFocused();
		} else {
			const newBlocker = new ScreenBlocker(this.templates);
			newBlocker.parent = lowerScreen;
			this.blocker = newBlocker;
			this.parent = newBlocker;
			ownerPlane.enter(newBlocker);
		}
		super.insert(ownerPlane);
		for (const heldNode of this.#heldNodes) {
			heldNode.inert = true;
		}
	}

	onCreate() {
		super.onCreate();
		this.head = this.screen.querySelector("modal-head");
		this.body = this.screen.querySelector("modal-body");
		for (const modalNode of [this.screen, this.head]) {
			modalNode && modalNode.classList.add(this.name);
		}
		this.screen.setAttribute("role", "dialog");
		this.screen.setAttribute("aria-modal", "true");
		const titleNode = this.head?.querySelector("header-body");
		if (titleNode) {
			ScreenModal.#boxCount += 1;
			titleNode.id = `mlt-box-title-${ScreenModal.#boxCount}`;
			this.screen.setAttribute("aria-labelledby", titleNode.id);
		}
		// A press on its empty part leaves the focus in the box, so Escape is still heard.
		this.screen.tabIndex = -1;
	}

	onEnter() {
		this.screen.focus();
	}

	onDestroy() {
		super.onDestroy();
		this.screen.inert = true;
		for (const heldNode of this.#heldNodes) {
			heldNode.inert = false;
		}
		this.#openerNode && this.#openerNode.focus({ preventScroll: true });
		this.#openerNode = null;
		this.#heldNodes = [];
	}
}

/** A full-height screen that becomes the plane's current screen. */
export class ScreenFullView extends ScreenAbstract {
	get priority() {
		return PRIORITY.VIEW;
	}

	get name() {
		throw new Error("mlt: ScreenFullView subclasses must override 'name'");
	}

	onCreate() {
		super.onCreate();
		this.layout = new ApplicationLayout(this.screen);
		document.body.classList.add(`screen-${this.name}`);
	}

	onEnter() {
		this.plane.screen = this;
		if (this.screen) {
			this.screen.classList.add("-lt-screen-events");
			this.screen.tabIndex = -1;
			// after a box the focus is back where it was, in this screen or in the pane beside it
			const focusedNode = document.activeElement;
			(focusedNode === document.body || (focusedNode?.closest("screen") ?? this.screen) !== this.screen) && this.screen.focus({ preventScroll: true });
		}
	}

	onDestroy() {
		super.onDestroy();
		document.body.classList.remove(`screen-${this.name}`);
		if (this.plane && this.plane.screen === this) {
			this.plane.screen = this.parent;
		}
	}
}

/** A screen of a picture, a text and buttons, out of the template `screen-plain`. Its words stand in the stylesheet of the language, by its name. */
export class ScreenNamed extends ScreenFullView {
	#screenName;

	constructor(templateSet, screenName, { icon: iconName = null, buttons: buttonNames = [] } = {}) {
		super();
		this.#screenName = screenName;
		this.screen = templateSet.get("screen-plain");
		this.screen.classList.add(screenName);
		this.screen.querySelector("view-text").classList.add(screenName);
		const imageNode = this.screen.querySelector("view-image");
		iconName ? imageNode?.setAttribute("data-i", iconName) : imageNode?.remove();
		this.screen.querySelector("view-commands").append(...buttonNames.map((buttonName) => buttonNode(buttonName, buttonName)));
	}

	get name() {
		return this.#screenName;
	}
}

/** Wraps markup already in the page, so first paint is the server's HTML rather than a blank plane. */
export class ScreenInitial extends ScreenFullView {
	constructor(screenElement) {
		super();
		if (!screenElement) {
			throw new TypeError("mlt: ScreenInitial requires the element already in the page");
		}
		this.screen = screenElement;
		this.status = "ready";
	}

	get priority() {
		return PRIORITY.INITIAL;
	}

	get name() {
		return "initial";
	}

	insert() {}

	activate(ownerPlane) {
		this.plane = ownerPlane;
		this.status = "active";
		this.screen.classList.remove("ui-inactive", "ui-disappear");
		return this;
	}

	/** It is seen under a box, and under a screen until that one covers it. */
	leave(enteringScreen) {
		this.status = "ready";
		enteringScreen.isModal || enteringScreen.isBlocker || moveNode(this.screen, "ui-disappear", () => this.status === "ready" && this.screen.classList.add("ui-inactive"));
		return this;
	}

	onDestroy() {
		this.screen.classList.add("ui-inactive");
	}
}
