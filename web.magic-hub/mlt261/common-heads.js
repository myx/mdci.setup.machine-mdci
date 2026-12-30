// The heads that several columns of a table share. See docs/controls.md, "A table of records".

import { el } from "./markup.js";

/** The line over the heads: columns side by side with one `group` stand under one head. Null where no column has any. The counts are the columns before and after those declared. */
export function commonHeads(columnList, leadCount, tailCount) {
	if (!columnList.some(({ group: groupName }) => groupName)) {
		return null;
	}
	const headList = [];
	for (const groupName of [...new Array(leadCount).fill(""), ...columnList.map(({ group: columnGroup }) => columnGroup ?? ""), ...new Array(tailCount).fill("")]) {
		if (headList.at(-1)?.groupName === groupName) {
			headList.at(-1).columnCount += 1;
		} else {
			headList.push({ groupName, columnCount: 1 });
		}
	}
	return el("tr", { class: "common-heads" }, ...headList.map(({ groupName, columnCount }) => groupName ? el("th", { scope: "colgroup", colspan: String(columnCount) }, groupName) : el("td", { colspan: String(columnCount) })));
}
