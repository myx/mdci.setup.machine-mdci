// A grid of states: a small tile for each host, service or check, the worst first. See docs/states.md.

import { el } from "../mlt261/markup.js";
import { valueNode } from "../mlt261/values.js";

/** The worst first. A state that is not here stands where the null is. */
const STATE_ORDER = ["failed", "check-failed", "suspended", "check-warning", "waiting", "queued", "check-unknown", null, "running", "done", "check-well"];

/** So many of one state have a tile each. More fold into one. */
const MOST_TILES = 12;

/** The place of a state in that order. */
export const orderPlace = (stateName) => STATE_ORDER.indexOf(STATE_ORDER.includes(stateName) ? stateName : null);

const countNodes = (stateName, tileCount) => [valueNode(stateName, { kind: "state" }), el("b", null, valueNode(tileCount, { kind: "number" }))];

/** The block `states`. `menuNodeOf(itemId, menuItems)` gives the commands of one tile. */
export function statesNode(givenData, menuNodeOf) {
	const listNode = el("states-list"), tileById = new Map();
	/** One tile, new or drawn before. Its commands stay while they are the same. */
	const filledTile = ({ id: itemId, name: itemName, state: stateName = "check-unknown", note: noteText, menu: menuItems }) => {
		const menuText = JSON.stringify(menuItems), drawnTile = tileById.get(itemId), menuNode = drawnTile && drawnTile.menuText === menuText ? drawnTile.menuNode : menuItems && menuNodeOf(itemId, menuItems);
		const tileNode = drawnTile?.tileNode ?? el("state-tile", { role: "listitem", onClick: ({ target: pressedNode }) => {
			pressedNode.closest("button, a") || tileById.get(itemId).menuNode?.querySelector("button, a")?.click();
		} });
		tileById.set(itemId, { tileNode, menuNode, menuText });
		tileNode.classList.toggle("has-press", Boolean(menuNode));
		[...tileNode.children].forEach((partNode) => { partNode !== menuNode && partNode.remove(); });
		tileNode.prepend(el("b", null, itemName ?? itemId), valueNode(stateName, { kind: "state" }), ...noteText ? [el("small", null, noteText)] : []);
		menuNode && !menuNode.isConnected && tileNode.append(menuNode);
		return tileNode;
	};
	listNode.mltUpdate = ({ items: itemList, maxShown = MOST_TILES }) => {
		try {
			if (!(Number.isInteger(maxShown) && maxShown > 0)) {
				throw new TypeError(`The maxShown of states is a whole number above zero, not ${maxShown}`);
			}
			const itemsByState = new Map();
			for (const itemData of itemList) {
				const { state: stateName = "check-unknown" } = itemData;
				itemsByState.has(stateName) ? itemsByState.get(stateName).push(itemData) : itemsByState.set(stateName, [itemData]);
			}
			const stateGroups = [...itemsByState].sort(([oneState], [otherState]) => orderPlace(oneState) - orderPlace(otherState));
			const openStates = new Set([...listNode.querySelectorAll("details[open]")].map((foldNode) => foldNode.dataset.fold)), focusedNode = listNode.contains(document.activeElement) && document.activeElement;
			const keptIds = new Set(itemList.map(({ id: itemId }) => itemId));
			[...tileById.keys()].forEach((itemId) => { keptIds.has(itemId) || tileById.delete(itemId); });
			listNode.replaceChildren(
				el("states-counts", { role: "list" }, ...stateGroups.map(([stateName, { length: tileCount }]) => el("span", { role: "listitem" }, ...countNodes(stateName, tileCount)))),
				el("states-grid", { role: "list" }, ...stateGroups.flatMap(([stateName, groupItems]) => groupItems.length <= maxShown ? groupItems.map(filledTile)
					: [el("details", { role: "listitem", "data-fold": stateName, open: openStates.has(stateName) }, el("summary", null, ...countNodes(stateName, groupItems.length)), el("states-grid", { role: "list" }, ...groupItems.map(filledTile)))])));
			// a tile that moves loses the focus for a moment
			focusedNode && focusedNode !== document.activeElement && focusedNode.isConnected && focusedNode.focus({ preventScroll: true });
		} catch (statesError) {
			listNode.replaceChildren(el("p", { role: "alert" }, statesError.message));
		}
		return true;
	};
	listNode.mltUpdate(givenData);
	return listNode;
}
