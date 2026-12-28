// Back of the browser, and the key of a phone, close what lies on top, a step at a time.

/**
 * Keeps a step of the history for each thing that can be closed. The address does not change.
 * `readDepth()` answers how many such things are open now.
 * `stepBack()` closes the one on top, and answers false where it stays open, as a form with typed text does.
 * A thing closed by hand leaves its step: the next one opened takes it, and Back passes over it.
 */
export class BackSteps {
	#readDepth;
	#stepBack;
	#keptDepth = history.state?.mltDepth ?? 0;
	#keptAddress = location.href;

	constructor({ readDepth, stepBack, signal }) {
		this.#readDepth = readDepth;
		this.#stepBack = stepBack;
		addEventListener("popstate", this.#onMove.bind(this), { signal });
	}

	/** To be called when something was opened or closed. */
	update() {
		// history.go() is not used here: it would undo a reload or a new address that comes right after a close
		for (const shownDepth = this.#readDepth(); this.#keptDepth < shownDepth;) {
			this.#keptDepth += 1;
			history.pushState({ ...history.state, mltDepth: this.#keptDepth }, "");
		}
		this.#keptAddress = location.href;
	}

	#onMove() {
		const leftDepth = this.#keptDepth, leftAddress = this.#keptAddress;
		this.#keptDepth = history.state?.mltDepth ?? 0;
		this.#keptAddress = location.href;
		// another address is the application's to open, and a step forward closes nothing
		if (leftAddress !== this.#keptAddress || this.#keptDepth >= leftDepth) {
			return;
		}
		if (this.#readDepth() <= this.#keptDepth) {
			history.back();
			return;
		}
		while (this.#readDepth() > this.#keptDepth && this.#stepBack()) {
			// each turn closes one thing
		}
		this.update();
	}
}
