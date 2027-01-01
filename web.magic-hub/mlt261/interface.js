// The menu of the settings that belong to this browser and to no person. See docs/commands.md, "The menu of the interface".

const SIZE_RANGE = { min: 80, max: 150, step: 10 };

/**
 * Gives the function that makes the menu, for the list of a `MenuStack`, and brings back what was chosen before. Its `refresh()` follows a change of what the application gives, and its promise `ready` is for the choices of the start.
 * `language` and `look` are `{ channels, labels }`, and `look` and `side` may have `everyone()`. `keptValues` has `get(name, fallback)` and `set(name, text)`.
 */
export function interfaceMenu(menuPlane, { language: languageOptions = {}, look: lookOptions = {}, side: sideOptions = {}, keptValues, keptNames = {}, drawMenu, onApplied = () => {}, blocks: ownBlocks = [] }) {
	const rootNode = document.documentElement, { channels: languageChannels = [], labels: languageLabels = {} } = languageOptions, languageNames = Object.keys(languageLabels);
	const swapSheets = (sheetChannels, sheetName) => Promise.all(sheetChannels.map((sheetChannel) => sheetChannel.apply(sheetName)));
	// an application may open and close looks while the page stands
	const lookLabels = () => (typeof lookOptions.labels === "function" ? lookOptions.labels() : lookOptions.labels) ?? {};
	// `take("")` is for a person who chose nothing, where nothing is set for everyone either
	const settingRules = {
		"interface-language": {
			keptName: "language", isOffered: (languageName) => languageNames.length > 0 && (languageName === "browser" || languageName === "system" || languageNames.includes(languageName)),
			async take(languageName) {
				const wantedTags = languageName === "system" ? [Intl.DateTimeFormat().resolvedOptions().locale] : languageName === "browser" ? navigator.languages : [languageName];
				const shownName = wantedTags.flatMap((languageTag) => [languageTag, languageTag.split("-")[0]]).find((languageTag) => languageNames.includes(languageTag)) ?? languageNames[0];
				await swapSheets(languageChannels, shownName);
				rootNode.lang = shownName;
			}
		},
		"interface-look": {
			keptName: "look", everyone: lookOptions.everyone, isOffered: (lookName) => Object.hasOwn(lookLabels(), lookName),
			take: (lookName) => swapSheets(lookOptions.channels, lookName || Object.keys(lookLabels())[0])
		},
		"interface-side": {
			keptName: "menu-side", everyone: sideOptions.everyone, isOffered: (sideName) => sideName === "start" || sideName === "end",
			take: (sideName) => rootNode.style.setProperty("--lt-pane-start", { start: "1", end: "0" }[sideName] ?? "")
		},
		"interface-size": {
			keptName: "text-size", isOffered: (sizeText) => Number(sizeText) >= SIZE_RANGE.min && Number(sizeText) <= SIZE_RANGE.max,
			take: (sizeText) => rootNode.style.setProperty("--lt-text-size", sizeText && String(sizeText / 100))
		}
	};
	const chosenTexts = new Map(Object.entries(settingRules).map(([settingName, { keptName }]) => [settingName, keptValues.get(keptNames[keptName] ?? keptName)]));
	// the page itself has the start of all but the language
	const takenTexts = new Map([["interface-look", ""], ["interface-side", ""], ["interface-size", ""], ...languageNames.length > 0 ? [] : [["interface-language", ""]]]);
	const ownText = (settingName) => settingRules[settingName].isOffered(chosenTexts.get(settingName)) ? chosenTexts.get(settingName) : settingName === "interface-language" && languageNames.length > 0 ? "browser" : "";
	const applySetting = async (settingName) => {
		const appliedText = ownText(settingName) || (settingRules[settingName].everyone?.() ?? "");
		if (takenTexts.get(settingName) !== appliedText) {
			// noted before it has come, so that a way back meanwhile is a change too
			takenTexts.set(settingName, appliedText);
			try {
				await settingRules[settingName].take(appliedText);
			} catch (takeError) {
				takenTexts.delete(settingName);
				throw takeError;
			}
			onApplied({ setting: settingRules[settingName].keptName, text: appliedText });
		}
	};
	const applySettings = () => Promise.all(Object.keys(settingRules).map(applySetting));
	const startDone = applySettings();

	menuPlane.onCommand(async (commandEvent) => {
		const { command: settingName, target: pressedNode, data: commandData } = commandEvent.detail;
		if (!Object.hasOwn(settingRules, settingName)) {
			return;
		}
		// an application may close its box at a command it does not know
		commandEvent.stopImmediatePropagation();
		const { keptName, everyone: commonName, isOffered } = settingRules[settingName], wantedText = commandData?.text ?? pressedNode?.dataset.arg;
		if (!isOffered(wantedText) && !(commonName && wantedText === "")) {
			return;
		}
		chosenTexts.set(settingName, wantedText);
		drawMenu();
		try {
			await applySetting(settingName);
			keptValues.set(keptNames[keptName] ?? keptName, wantedText);
		} catch (takeError) {
			// some sheets of a language may have come and others not, so all go back to the last choice that came whole
			if (chosenTexts.get(settingName) === wantedText) {
				chosenTexts.set(settingName, keptValues.get(keptNames[keptName] ?? keptName));
				applySetting(settingName);
			}
			throw takeError;
		} finally {
			drawMenu();
		}
	});

	/** What everyone has comes first, where something is set for everyone. A choice with no label has its word from the stylesheet. With `readIcon` each has a picture of its own, and needs no title above. */
	const choiceEntries = (settingName, choiceLabels, startText, readIcon = () => undefined) => {
		const ownName = ownText(settingName), hasEveryone = settingRules[settingName].everyone !== undefined;
		return [
			hasEveryone && { id: `${settingName}-everyone`, command: settingName, argument: "", icon: readIcon("everyone"), sample: settingName === "interface-look" && settingRules[settingName].everyone(), isChosen: ownName === "" },
			...Object.entries(choiceLabels).map(([choiceName, choiceLabel]) => ({ id: choiceLabel ? settingName : `${settingName}-${choiceName}`, command: settingName, argument: choiceName, label: choiceLabel, icon: readIcon(choiceName), sample: settingName === "interface-look" && choiceName, isChosen: choiceName === (ownName || (hasEveryone ? "" : startText)) }))
		];
	};
	const readMenu = () => {
		const shownLooks = lookLabels();
		return {
			id: "interface", icon: "translate",
			blocks: [
				...languageNames.length > 1 ? [choiceEntries("interface-language", languageLabels, "", () => "language"), choiceEntries("interface-language", { browser: null, system: null }, "", () => "automatic")] : [],
				Object.keys(shownLooks).length > 1 || lookOptions.everyone ? [{ id: "interface-looks", isHeading: true, icon: "palette" }, ...choiceEntries("interface-look", shownLooks, Object.keys(shownLooks)[0])] : [],
				choiceEntries("interface-side", { end: null, start: null }, getComputedStyle(rootNode).getPropertyValue("--lt-pane-start").trim() === "1" ? "start" : "end", (sideName) => ({ everyone: "everyone", end: "side-end", start: "side-start" })[sideName]),
				[{ id: "interface-size", isGauge: true, icon: "letters", value: Number(ownText("interface-size") || 100), unit: "%", ...SIZE_RANGE }],
				...ownBlocks
			]
		};
	};
	return Object.assign(readMenu, { refresh: applySettings, ready: startDone });
}
