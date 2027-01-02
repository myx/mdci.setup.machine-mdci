// A place of a component that accepts another component.

import { replaceChildren } from "./markup.js";

export class Container {
	#node;

	constructor(node) {
		this.#node = node;
	}

	/** Replace what the container holds with one component, or with none. */
	setContent(contentNode) {
		replaceChildren(this.#node, ...contentNode === null || contentNode === undefined ? [] : [contentNode.node ?? contentNode]);
		return this;
	}
}
