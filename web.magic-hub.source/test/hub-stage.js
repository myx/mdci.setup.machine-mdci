// The Hub in a frame, for the check pages: it is opened anew for every case, and clicked as a person does.
// A case fails where a script of the Hub throws, where a box is left open, or where what it clicks is not there.

const testReport = document.getElementById("testReport");
const testStage = document.getElementById("testStage");
const WAIT_LIMIT = 4000;

export function assertEqual(actualValue, expectedValue, checkedMatter) {
	const [actualText, expectedText] = [JSON.stringify(actualValue), JSON.stringify(expectedValue)];
	if (actualText !== expectedText) {
		throw new Error(`${checkedMatter}: expected ${expectedText}, got ${actualText}`);
	}
}

/** Puts a frame on the stage with its page loaded. WebKit now and then never tells that it has loaded, so the page is asked for again. */
export async function loadFrame(frameNode, pageAddress) {
	for (let askNumber = 1; askNumber <= 3; askNumber += 1) {
		frameNode.src = `${pageAddress}?ask=${askNumber}`;
		testStage.replaceChildren(frameNode);
		const isLoaded = await new Promise((resolve) => {
			frameNode.addEventListener("load", () => resolve(true), { once: true });
			setTimeout(resolve, 2000, false);
		});
		if (isLoaded) {
			return;
		}
	}
	throw new Error(`${pageAddress} never loaded`);
}

/** One opened Hub. `frameWindow` is the window its scripts run in. */
class HubStage {
	scriptErrors = [];
	/** What the Hub asked to run again and again. A case runs it by hand, so no case waits for a clock. */
	repeatedBodies = [];

	#frameNode = document.createElement("iframe");

	/**
	 * `addressTail` follows `index.html`, as `?api=/api` or `#manage:s1`. `keptValues` are in the browser's storage before the start.
	 * `prepareWindow(frameWindow)` puts stand-ins in place before any script of the Hub runs. `changePage(pageText)` gives the page as another prepare writes it.
	 */
	async open({ addressTail = "", keptValues = {}, prepareWindow = () => {}, changePage = (pageText) => pageText } = {}) {
		await loadFrame(this.#frameNode, "hub-blank.htm");
		localStorage.clear();
		sessionStorage.clear();
		for (const [keptName, keptValue] of Object.entries({ "portal.lang": "en", ...keptValues })) {
			localStorage.setItem(keptName, keptValue);
		}
		const { frameWindow } = this;
		frameWindow.addEventListener("error", (errorEvent) => this.scriptErrors.push(errorEvent.message || `not loaded: ${errorEvent.target.src ?? errorEvent.target.href}`), true);
		frameWindow.addEventListener("unhandledrejection", (rejectEvent) => this.scriptErrors.push(`unhandled: ${rejectEvent.reason}`));
		frameWindow.setInterval = (repeatedBody) => this.repeatedBodies.push(repeatedBody);
		prepareWindow(frameWindow);
		// a step of its own: the one before it belongs to the frame of an earlier case
		frameWindow.history.pushState(null, "", `../index.html${addressTail}`);
		// the page itself is what is checked, so its own markup is put in, and its scripts are made anew to run
		const pageDocument = new DOMParser().parseFromString(changePage(await (await fetch("../index.html")).text()), "text/html");
		const frameDocument = frameWindow.document;
		frameDocument.head.append(...[...pageDocument.head.childNodes].map((pageNode) => frameDocument.importNode(pageNode, true)));
		for (const pageNode of [...pageDocument.body.childNodes]) {
			if (pageNode.nodeName === "SCRIPT") {
				const scriptNode = frameDocument.createElement("script");
				scriptNode.type = pageNode.type;
				scriptNode.src = pageNode.getAttribute("src");
				frameDocument.body.append(scriptNode);
			} else {
				frameDocument.body.append(frameDocument.importNode(pageNode, true));
			}
		}
	}

	get frameWindow() {
		return this.#frameNode.contentWindow;
	}

	/** Waits until `readAnswer()` gives something true, and gives it back. */
	async until(readAnswer, awaitedMatter) {
		const lastMoment = Date.now() + WAIT_LIMIT;
		while (Date.now() < lastMoment && this.scriptErrors.length === 0) {
			const foundAnswer = readAnswer();
			if (foundAnswer) {
				return foundAnswer;
			}
			await new Promise((resolve) => setTimeout(resolve, 15));
		}
		throw new Error(`${awaitedMatter}: never came. ${this.scriptErrors.join("; ")}`);
	}

	findAll(nodeSelector) {
		return [...this.frameWindow.document.querySelectorAll(nodeSelector)];
	}

	find(nodeSelector) {
		return this.until(() => this.findAll(nodeSelector)[0], nodeSelector);
	}

	absent(nodeSelector) {
		return this.until(() => this.findAll(nodeSelector).length === 0, `${nodeSelector} gone`);
	}

	/** The words of the nodes. The line of the organisation stands before those of a foot, drawn by the style. */
	texts(nodeSelector) {
		const lineOf = (foundNode) => foundNode.localName === "screen-foot" ? this.frameWindow.getComputedStyle(foundNode, "::before").content.replace(/^"|"$|^(?:none|normal)$/gu, "").replace(/\\(["\\])/gu, "$1") : "";
		return this.findAll(nodeSelector).map((foundNode) => lineOf(foundNode) + foundNode.textContent);
	}

	/** Waits until the texts of the nodes are these. A failure shows what stood there instead. */
	async showTexts(nodeSelector, expectedTexts) {
		const expectedText = JSON.stringify(expectedTexts);
		await this.until(() => JSON.stringify(this.texts(nodeSelector)) === expectedText, nodeSelector).catch((waitError) => {
			throw new Error(`${waitError.message} Expected ${expectedText}, got ${JSON.stringify(this.texts(nodeSelector))}`);
		});
	}

	/** Presses a node. Whatever stands on the page at that moment has its words, and each button its picture. */
	async press(nodeSelector) {
		const pressedNode = await this.find(nodeSelector);
		const lacksOf = (nodeSelector, partName, styleName) => this.findAll(nodeSelector).filter((shownNode) => this.frameWindow.getComputedStyle(shownNode, partName)[styleName] === "none").map((shownNode) => `${styleName} of ${shownNode.dataset.t ?? shownNode.className}`);
		// the stylesheets may still be on their way
		const bareNames = () => [...lacksOf(".menu-word, [data-t], [class*=button-]", "::after", "content"), ...lacksOf("button:is(.menu-word:not([role=radio]), [class*=button-])", "::before", "maskImage")];
		await this.until(() => bareNames().length === 0, "words and pictures").catch((waitError) => { throw new Error(`${waitError.message} Missing: ${bareNames().join(", ")}`); });
		pressedNode.click();
	}

	/** An entry of the menu pane by its key, as `account/language`. */
	async pressEntry(entryKey) {
		await this.findEntry(entryKey);
		return this.press(`context-body [data-menu-key="${entryKey}"]`);
	}

	/** An entry of the pane. Where its menu is folded, for want of room, it is unfolded first, as a person does. */
	async findEntry(entryKey) {
		const entrySelector = `context-body [data-menu-key="${entryKey}"]`, foldedSelector = `context-body [data-menu-toggle="${entryKey.split("/", 1)[0]}"][aria-expanded=false]`;
		const foundNode = await this.find(`${entrySelector}, ${foldedSelector}`);
		if (foundNode.dataset.menuKey === entryKey) {
			return foundNode;
		}
		await this.press(foldedSelector);
		return this.find(entrySelector);
	}

	/** Takes another role, as a person does: by the entry of the pane, then in the card of the roles. */
	async actIn(roleKey) {
		await this.pressEntry("top/acting");
		await this.pressEntry(`roles/${roleKey}`);
	}

	/** The keys of the entries of one menu, without the name of the menu. */
	entryKeys(menuName) {
		return this.findAll(`context-body [data-menu="${menuName}"] menu-block [data-menu-key]`).map((entryNode) => entryNode.dataset.menuKey.slice(menuName.length + 1));
	}

	async type(nodeSelector, typedText) {
		const inputNode = await this.find(nodeSelector);
		inputNode.focus();
		inputNode.value = typedText;
		inputNode.dispatchEvent(new this.frameWindow.Event("input", { bubbles: true }));
	}

	async pressKey(nodeSelector, keyName) {
		(await this.find(nodeSelector)).dispatchEvent(new this.frameWindow.KeyboardEvent("keydown", { key: keyName, bubbles: true, cancelable: true }));
	}

	/** Presses the button of the open box that does its work, and waits until the box is gone. */
	async confirmBox(commandName) {
		await this.press(`modal-screen button.button-${commandName}`);
		await this.absent("modal-screen");
	}
}

/** Runs the cases, each on a stage of its own, and reports as `run-tests.py` reads it. `?case=<text>` runs only those with the text in their name. */
export async function runCases(testCases) {
	let failedCount = 0;
	for (const [caseName, caseBody] of Object.entries(testCases).filter(([caseName]) => caseName.includes(new URLSearchParams(location.search).get("case") ?? ""))) {
		const hubStage = new HubStage();
		let failureText = "";
		try {
			await caseBody(hubStage);
			assertEqual(hubStage.scriptErrors, [], "script errors");
			hubStage.frameWindow && assertEqual(hubStage.texts("modal-screen"), [], "boxes left open");
		} catch (caughtError) {
			failedCount += 1;
			failureText = `: ${caughtError.message}`;
		}
		const reportItem = document.createElement("li");
		reportItem.textContent = `${failureText ? "FAIL" : "PASS"} ${caseName}${failureText}`;
		testReport.append(reportItem);
	}
	testStage.replaceChildren();
	localStorage.clear();
	document.documentElement.dataset.testResult = failedCount ? "fail" : "pass";
}
