// The regions of a full screen: its menu, its content and its status.

import { Container } from "./container.js";

/** The menu, content and status containers of a full screen, marked with stable `data-layout-region` names for CSS. */
export class ApplicationLayout {
	constructor(screenNode) {
		const regionNodes = {
			menu: screenNode.querySelector(":scope > screen-head > header-side"),
			content: screenNode.querySelector(":scope > screen-body"),
			status: screenNode.querySelector(":scope > screen-body > screen-foot")
		};
		for (const [regionName, regionNode] of Object.entries(regionNodes)) {
			if (!regionNode) {
				continue;
			}
			regionNode.dataset.layoutRegion = regionName;
			this[regionName] = new Container(regionNode, regionName === "content" && regionNodes.status ? [regionNodes.status] : []);
		}
	}
}
