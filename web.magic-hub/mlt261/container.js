// A place of a component that accepts another component.

import { replaceChildren } from "./markup.js";

export class Container {
	#node;
	#keptNodes;

	constructor(node, keptNodes = []) {
		this.#node = node;
		this.#keptNodes = keptNodes;
	}

	/** Replace what the container holds with one component, or with none. */
	setContent(contentNode) {
		replaceChildren(this.#node, ...contentNode === null || contentNode === undefined ? [] : [contentNode.node ?? contentNode], ...this.#keptNodes);
		return this;
	}
}
