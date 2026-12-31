// The figures of a rig as panels of the Dashboard. The service names each panel and figure and gives it an English label, which stands where the Hub has no word of its own.

import { el, valueNode } from "./mlt261/index.js";

/** The panels whose word is `panel-<name>`, each with its figures whose word is `figure-<panel>-<name>`. */
const WORDED_FIGURES = {
	sessions: ["sessions-running", "sessions-waiting", "sessions-unclosed", "sessions-paused", "agents-working", "agents-waiting", "control-alive", "control-gone", "deaths-unanswered", "usage-limit", "provider-refusal", "sessions-refused", "refusals-total"],
	pending: ["open", "asker-gone", "human-owner", "oldest-age"],
	tokens: ["running", "running-sessions", "running-average", "finished-today", "finished-today-sessions", "finished-today-average", "not-whole"],
	"top-sessions": [],
	"token-trend": [],
	team: ["members", "startable", "running"],
	"team-data": ["root", "mode", "present", "size", "audit-items", "audit-month", "audit-newest", "vault-items", "vault-newest"],
	loop: ["main-loop-outcome", "main-loop-age", "main-loop-failures"],
	machine: ["load-1", "load-5", "load-15", "processors", "memory-used", "memory-free", "uptime"],
	disk: [],
	testing: ["waiting", "oldest-age"]
};
/** The list of the Hub that holds what a panel counts. */
const PANEL_MODES = { sessions: "sessions", pending: "questions", team: "people", loop: "runs" };
/** The panels that say in words of the Hub that there is nothing to count yet. */
const EMPTY_PANELS = ["sessions", "pending"];
const UNIT_KINDS = { bytes: "bytes", seconds: "period" };

const wordNode = (wordKey) => el("span", { "data-t": wordKey });

/** The name of a figure. That of a volume and that of a state of the board are two words each. */
function figureName(panelName, { name: figureKey, label: figureLabel }) {
	const [, volumeName, volumeFact] = panelName === "disk" && figureKey.match(/^(workspace|temp|team-data)-(size|used|free)$/) || [];
	const wordKeys = volumeName ? [`volume-${volumeName}`, `figure-disk-${volumeFact}`]
		: panelName === "team-data" && /^board-(?:running|pending|review|blocked|backlog|parked)$/.test(figureKey) ? ["figure-team-data-board", figureKey]
		: WORDED_FIGURES[panelName]?.includes(figureKey) ? [`figure-${panelName}-${figureKey}`] : [];
	return wordKeys.length ? wordKeys.flatMap((wordKey, wordIndex) => [wordIndex > 0 && " ", wordNode(wordKey)]).filter(Boolean) : figureLabel;
}

/** One panel of the service as a panel of the board, whose blocks are its chart, or its gauges and then its other figures. `canOpen(modeName)` says whether the person has that list. */
export function panelRecord({ name: panelName, label: panelLabel, words: emptyWords, figures: panelFigures, chart: panelChart }, canOpen) {
	const hasLimit = ({ limit: limitCount }) => Number.isFinite(limitCount), gaugeRows = panelFigures.filter(hasLimit), plainRows = panelFigures.filter((figureData) => !hasLimit(figureData));
	return {
		id: panelName,
		title: Object.hasOwn(WORDED_FIGURES, panelName) ? wordNode(`panel-${panelName}`) : panelLabel,
		...!panelFigures.length && !panelChart && { state: "empty", reason: EMPTY_PANELS.includes(panelName) ? wordNode(`s-none-${panelName}`) : emptyWords },
		...canOpen(PANEL_MODES[panelName]) && { command: "mode", argument: PANEL_MODES[panelName] },
		blocks: panelChart ? [{ ...panelChart, kind: "chart", id: `panel/${panelName}`, label: panelLabel, isFixed: true, sources: panelChart.sources.map((sourceData) => ({ ...sourceData, name: sourceData.name || "–" })) }] : [gaugeRows.length > 0 && { kind: "gauges", drawAs: "bars", items: gaugeRows.map((figureData) => {
			const { name: gaugeName, value: valueText, unit: unitName, limit: limitCount, warnFrom, badFrom } = figureData;
			return { id: gaugeName, name: figureName(panelName, figureData), value: Number(valueText), limit: limitCount, warnFrom, badFrom, measure: { kind: UNIT_KINDS[unitName] ?? "number" } };
		}) }, plainRows.length > 0 && { kind: "figures", items: plainRows.map((figureData) => {
			const { value: valueText, unit: unitName, level: levelName, share: shareCount } = figureData;
			const noteNodes = [levelName === "warn" || levelName === "bad" ? el("span", { "data-i": "warn" }, wordNode(`level-${levelName}`)) : null, shareCount === null ? null : valueNode(shareCount, { kind: "percent" })].filter((noteNode) => noteNode !== null);
			return {
				name: figureName(panelName, figureData),
				value: valueText !== "" && Number.isFinite(Number(valueText)) ? Number(valueText) : valueText || "–",
				kind: UNIT_KINDS[unitName],
				state: levelName,
				note: noteNodes.length === 2 ? [noteNodes[0], " ", noteNodes[1]] : noteNodes[0]
			};
		}) }].filter(Boolean)
	};
}
