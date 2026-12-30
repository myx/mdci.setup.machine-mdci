// A menu that shows each screen without causing it. See docs/page.md, "A menu for a tester".

const SIZE_QUERIES = ["(pointer: coarse)", "(hover: hover)", "(prefers-color-scheme: dark)", "(prefers-contrast: more)", "(prefers-reduced-motion: reduce)", "(forced-colors: active)", "(display-mode: standalone)"];

/** Gives the function that makes the menu, for the list of a `MenuStack`. `dialogs` has what a dialog needs, by its ID, `drawPage()` shows the page again, and `blocks` are entries of the application. */
export function testerMenu(testedPlane, { dialogs: dialogData = {}, drawPage, blocks: ownBlocks = [] } = {}) {
	const testCalls = {
		"test-state": (testedName) => testedPlane.openState(testedName),
		"test-dialog": (testedName) => testedPlane.openDialog(testedName, dialogData[testedName]),
		"test-net": (testedName) => testedPlane.showConnection(testedName),
		"test-page": drawPage
	};
	testedPlane.onCommand((commandEvent) => {
		const { command: commandName, target: pressedNode } = commandEvent.detail;
		if (Object.hasOwn(testCalls, commandName)) {
			// an application may close its box at a command it does not know
			commandEvent.stopImmediatePropagation();
			testCalls[commandName]?.(pressedNode?.dataset.arg);
		}
	});
	const nameEntries = (commandName, testedNames) => () => testedNames.map((testedName) => ({ id: commandName, argument: testedName, label: testedName }));
	return () => ({
		id: "tester", icon: "to-do",
		facts: [
			{ id: "test-size", value: `${testedPlane.element.clientWidth} × ${testedPlane.element.clientHeight}` },
			{ id: "test-holds", isLong: true, value: SIZE_QUERIES.filter((sizeQuery) => matchMedia(sizeQuery).matches).join(" ") }
		],
		blocks: [[
			{ id: "test-states", icon: "info", entries: nameEntries("test-state", testedPlane.stateNames) },
			{ id: "test-dialogs", icon: "question", entries: nameEntries("test-dialog", testedPlane.dialogIds) },
			{ id: "test-connection", icon: "connect", entries: nameEntries("test-net", ["ready", "connecting", "offline"]) },
			drawPage && { id: "test-page", icon: "back" }
		], ...ownBlocks]
	});
}
