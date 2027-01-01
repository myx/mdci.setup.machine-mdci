// The figures of a rig as panels of the Dashboard. The service names each panel and figure and gives it an English label, which stands where the Hub has no word of its own.

import { el, valueNode } from "./mlt261/index.js";

/** The panels whose word is `panel-<name>`, each with its figures whose word is `figure-<panel>-<name>`. */
const WORDED_FIGURES = {
	services: ["schedule-thread", "comms-reader", "comms-outbox", "planned-maintenance", "starts-held"],
	sessions: ["sessions-running", "sessions-waiting", "sessions-unclosed", "sessions-paused", "agents-working", "agents-waiting", "control-alive", "control-gone", "deaths-unanswered", "usage-limit", "provider-refusal", "sessions-refused", "refusals-total"],
	pending: ["open", "asker-gone", "human-owner", "oldest-age"],
	tokens: ["running", "running-sessions", "running-average", "finished-today", "finished-today-sessions", "finished-today-average", "not-whole"],
	"top-sessions": [],
	"token-trend": [],
	team: ["members", "startable", "running"],
	"team-data": ["mode", "present", "size", "audit-items", "audit-month", "audit-newest", "vault-items", "vault-newest"],
	loop: ["main-loop-outcome", "main-loop-age", "main-loop-failures"],
	machine: ["load-1", "load-5", "load-15", "processors", "memory-used", "memory-free", "uptime"],
	disk: [],
	testing: ["waiting", "oldest-age"]
};
/** The list of the Hub that holds what a panel counts. */
const PANEL_MODES = { sessions: "sessions", pending: "questions", team: "people", loop: "runs" };
/** The panels that say in words of the Hub that there is nothing to count yet. */
const EMPTY_PANELS = ["sessions", "pending"];
/** The values that are a word, each with its word `value-<value>`. */
const WORDED_VALUES = ["runs", "stopped", "not-started", "unknown", "no-end"];
const valueWord = (valueText) => WORDED_VALUES.includes(valueText) ? wordNode(`value-${valueText}`) : valueText;
const UNIT_KINDS = { bytes: "bytes", seconds: "period" };
const TOKEN_FIGURE_NAMES = ["running", "running-average", "finished-today", "finished-today-average"];

const wordNode = (wordKey) => el("span", { "data-t": wordKey });

/** The name of a figure. That of a volume and that of a state of the board are two words each. */
function figureName(panelName, { name: figureKey, label: figureLabel }) {
	const [, volumeName, volumeFact] = panelName === "disk" && figureKey.match(/^(workspace|temp|team-data)-(size|used|free)$/) || [];
	const wordKeys = volumeName ? [`volume-${volumeName}`, `figure-disk-${volumeFact}`]
		: panelName === "team-data" && /^board-(?:running|pending|review|blocked|backlog|parked)$/.test(figureKey) ? ["figure-team-data-board", figureKey]
		: WORDED_FIGURES[panelName]?.includes(figureKey) ? [`figure-${panelName}-${figureKey}`] : [];
	return wordKeys.length ? wordKeys.flatMap((wordKey, wordIndex) => [wordIndex > 0 && " ", wordNode(wordKey)]).filter(Boolean) : figureLabel;
}

/** What the service judged of the figures: whether it judged any, and those that are not well, the worst first, each as a row of the Dashboard. */
export function panelAlarms(panelRows) {
	const judgedRows = panelRows.flatMap((panelRow) => panelRow.figures.filter(({ level: levelName }) => ["ok", "warn", "bad"].includes(levelName)).map((figureData) => ({ ...figureData, panel: panelRow.name, panelLabel: panelRow.label })));
	const alarmsOf = (levelName) => judgedRows.filter((judgedRow) => judgedRow.level === levelName);
	return { isJudged: judgedRows.length > 0, alarms: [...alarmsOf("bad"), ...alarmsOf("warn")] };
}
/** An alarm as an item: the figure, how grave it is, its value, and the panel that a press leads to. */
export const alarmItem = (alarmRow) => ({
	icon: alarmRow.level === "bad" ? "danger" : "warn", name: el("span", null, ...[figureName(alarmRow.panel, alarmRow)].flat()), command: "show-panel", argument: alarmRow.panel,
	lines: [[wordNode(`level-${alarmRow.level}`), ": ", Number.isFinite(Number(alarmRow.value)) && alarmRow.value !== "" ? valueNode(Number(alarmRow.value), { kind: UNIT_KINDS[alarmRow.unit] ?? "number" }) : valueWord(alarmRow.value), alarmRow.share !== null && [", ", valueNode(alarmRow.share, { kind: "percent" })]], Object.hasOwn(WORDED_FIGURES, alarmRow.panel) ? wordNode(`panel-${alarmRow.panel}`) : alarmRow.panelLabel]
});

/** The name of a chart in its own view, where what it counts and by what are chosen. */
export const chartTitle = ({ name: chartName, label: chartLabel }) => chartName === "token-trend" ? wordNode("chart-token-trend") : chartLabel;

/** The chart of a panel as a block. A run with no member, routine or preset has "-" in its place. */
export function chartRecord({ name: chartName, label: chartLabel, chart: chartData }) {
	return {
		...chartData, kind: "chart", id: chartName, label: chartLabel,
		...chartData.sources && { sources: chartData.sources.map((sourceData) => ({ ...sourceData, name: sourceData.name || "–" })) },
		...chartData.askFields && { askFields: chartData.askFields.map((fieldData) => fieldData.isDimension ? {
			...fieldData,
			label: ["member", "routine", "preset"].includes(fieldData.name) ? wordNode(`chart-by-${fieldData.name}`) : fieldData.name,
			options: fieldData.options.map((optionText) => ({ id: optionText, name: optionText === "-" ? "–" : optionText }))
		} : fieldData.name === "measure" ? {
			...fieldData, options: fieldData.options.map((optionText) => ({ id: optionText, name: ({ tokens: wordNode("chart-tokens"), runs: wordNode("runs") })[optionText] ?? optionText }))
		} : fieldData) }
	};
}

/** One panel of the service as a panel of the board, whose blocks are its chart, the sessions with the most tokens as a ranked list, or its gauges, then its other figures, and last its facts in words. `canOpen(modeName)` says whether the person has that list, and `canOpenCharts` whether a chart opens in its own view. */
export function panelRecord(panelRow, canOpen, canOpenCharts) {
	const { name: panelName, words: emptyWords, figures: panelFigures, chart: panelChart } = panelRow;
	const hasLimit = ({ limit: limitCount }) => Number.isFinite(limitCount), gaugeRows = panelFigures.filter(hasLimit), isNumber = ({ value: valueText }) => valueText === "" || Number.isFinite(Number(valueText)), plainRows = panelFigures.filter((figureData) => !hasLimit(figureData) && isNumber(figureData)), wordRows = panelFigures.filter((figureData) => !hasLimit(figureData) && !isNumber(figureData));
	const othersOf = (figureKey) => Number(panelFigures.find((figureData) => figureData.name === figureKey)?.value ?? 0);
	return {
		id: panelName,
		title: Object.hasOwn(WORDED_FIGURES, panelName) ? wordNode(`panel-${panelName}`) : panelRow.label,
		...!panelFigures.length && !panelChart && { state: "empty", reason: EMPTY_PANELS.includes(panelName) ? wordNode(`s-none-${panelName}`) : emptyWords },
		...canOpen(PANEL_MODES[panelName]) && { command: "mode", argument: PANEL_MODES[panelName] },
		...panelChart && canOpenCharts && { command: "open-chart", argument: panelName },
		stopped: panelName === "services" ? panelFigures.filter(({ name: figureKey, value: figureValue }) => ["schedule-thread", "comms-reader"].includes(figureKey) && ["stopped", "not-started"].includes(figureValue)).map(({ name: figureKey }) => figureKey) : [],
		// what a person hides in its own view stays on the Dashboard, so the two have an ID each
		blocks: panelChart ? [{ ...chartRecord(panelRow), id: `panel/${panelName}`, isFixed: true }] : panelName === "top-sessions" && panelFigures.length ? [{
			kind: "ranked", measure: { kind: "number", isCompact: true }, items: panelFigures.filter(({ name: figureKey }) => figureKey.startsWith("top-")).map(({ name: placeName, label: sessionName, value: tokenCount }) => ({ id: placeName, name: sessionName, value: Number(tokenCount) })),
			leftOut: othersOf("rest") && { value: othersOf("rest"), count: othersOf("rest-sessions") }
		}] : [gaugeRows.length > 0 && { kind: "gauges", drawAs: "bars", items: gaugeRows.map((figureData) => {
			const { name: gaugeName, value: valueText, unit: unitName, limit: limitCount, warnFrom, badFrom } = figureData;
			return { id: gaugeName, name: figureName(panelName, figureData), value: Number(valueText), limit: limitCount, warnFrom, badFrom, measure: { kind: UNIT_KINDS[unitName] ?? "number" } };
		}) }, plainRows.length > 0 && { kind: "figures", items: plainRows.map((figureData) => {
			const { value: valueText, unit: unitName, level: levelName, share: shareCount } = figureData;
			const noteNodes = [levelName === "warn" || levelName === "bad" ? el("span", { "data-i": "warn" }, wordNode(`level-${levelName}`)) : null, shareCount === null ? null : valueNode(shareCount, { kind: "percent" })].filter((noteNode) => noteNode !== null);
			const isCompact = panelName === "tokens" && TOKEN_FIGURE_NAMES.includes(figureData.name);
			return {
				name: figureName(panelName, figureData),
				value: valueText === "" ? "–" : Number(valueText),
				kind: isCompact ? "number" : UNIT_KINDS[unitName],
				isCompact,
				state: levelName,
				note: noteNodes.length === 2 ? [noteNodes[0], " ", noteNodes[1]] : noteNodes[0]
			};
		}) }, wordRows.length > 0 && { kind: "record", fields: wordRows.map((figureData) => ({
			label: el("span", null, ...[figureName(panelName, figureData)].flat()), kind: "choice", options: [{ id: figureData.value, name: valueWord(figureData.value) }], value: figureData.value,
			hint: ["warn", "bad"].includes(figureData.level) && el("span", { "data-i": "warn" }, wordNode(`level-${figureData.level}`))
		})) }].filter(Boolean)
	};
}
