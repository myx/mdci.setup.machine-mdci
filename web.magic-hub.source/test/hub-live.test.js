// Runs in hub-live.html: the Hub on a service. The service is a stand-in socket, which answers in the wire form and keeps what it was asked.

import { assertEqual, runCases } from "./hub-stage.js";

const TILE_NAMES = "index-list button.tile b";
const TEXT_START = "The hall is mended first. ".repeat(3);

const TIER_NAMES = ["tier-moot", "tier-contact", "tier-client", "tier-admin", "tier-owner"];
/** What the service lets a role have, a row each: the lowest tier, whose tier counts, whether a look has it, the feature, then the names. */
const LIST_ROWS = [["tier-contact", "role", "look", "", "home"], ["tier-contact", "role", "look", "hub-groups", "groups"], ["tier-contact", "role", "look", "hub-sessions", "sessions"], ["tier-contact", "role", "look", "hub-people", "people"], ["tier-contact", "role", "look", "hub-runs", "runs"], ["tier-contact", "role", "look", "", "questions"], ["tier-contact", "role", "look", "", "stuck"], ["tier-contact", "role", "look", "hub-dispatch", "dispatch"], ["tier-contact", "role", "look", "hub-actions", "actions"], ["tier-admin", "rig", "look", "hub-tasks", "tasks"], ["tier-contact", "role", "look", "", "nodes"], ["tier-contact", "role", "look", "hub-actions", "actions-tree"], ...["data", "places", "consoles", "config", "manuals"].map((listName) => ["tier-contact", "role", "look", `hub-${listName}`, listName])];
const COMMAND_ROWS = [
	["tier-contact", "role", "look", "hub-sessions", "try-manage"], ["tier-client", "role", "own", "hub-sessions", "execute-action:message"], ["tier-admin", "role", "own", "hub-sessions", "execute-action:pause", "execute-action:resume", "execute-action:stop", "execute-action:restart", "execute-action:join", "execute-action:control"], ["tier-owner", "role", "own", "hub-sessions", "execute-action:kill"], ["tier-owner", "role", "look", "hub-sessions", "kill-plan"], ["tier-admin", "rig", "own", "hub-sessions", "execute-action:launch"],
	["tier-admin", "rig", "look", "hub-schedule", "schedule-read"], ["tier-admin", "rig", "own", "hub-schedule", "schedule-flag"], ["tier-admin", "rig", "own", "hub-dashboard", "service-start"], ["tier-owner", "rig", "own", "hub-schedule", "schedule-times"], ["tier-contact", "role", "look", "hub-knowledge", "knowledge-search"], ["tier-client", "role", "look", "hub-knowledge", "question-words"], ["tier-owner", "role", "look", "hub-talk", "talk-search"], ["tier-admin", "rig", "look", "hub-outside", "outside-search"], ["tier-admin", "rig", "look", "hub-outside", "outside-read"], ["tier-admin", "rig", "look", "hub-outside", "outside-picture"], ["tier-admin", "rig", "look", "hub-outside", "outside-sites"], ["tier-admin", "rig", "look", "hub-actions", "help-search", "help-read", "manual-list", "manual-read"], ["tier-admin", "rig", "look", "hub-dashboard", "dashboard-read"], ["tier-admin", "rig", "look", "hub-dashboard", "chart-read"], ["tier-admin", "rig", "look", "hub-plans", "plan-list", "plan-read"], ["tier-admin", "rig", "look", "hub-routines", "routine-list", "routine-read"], ["tier-admin", "rig", "look", "hub-members", "member-read", "member-file-read"], ["tier-admin", "rig", "look", "hub-places", "place-list", "place-read"], ["tier-admin", "rig", "look", "hub-deploy", "deploy-list", "deploy-read", "routing-read"], ["tier-admin", "rig", "own", "hub-deploy", "deploy-start", "deploy-sync", "deploy-host-check", "build-start"], ["tier-admin", "rig", "look", "hub-subsystems", "subsystem-list", "subsystem-read"], ["tier-owner", "rig", "own", "hub-subsystems", "subsystem-run"], ["tier-owner", "rig", "own", "hub-deploy", "routing-apply", "deploy-setting-set"],
	["tier-contact", "role", "look", "", "stuck-read"], ["tier-contact", "role", "look", "hub-runs", "runs-read", "closed-read", "session-open"], ["tier-admin", "role", "look", "hub-sessions", "stop-plan"],
	["tier-contact", "role", "look", "hub-groups", "product-read"], ["tier-contact", "role", "look", "hub-dispatch", "dispatch-read"], ["tier-admin", "role", "look", "hub-dispatch", "dispatch-open"], ["tier-admin", "role", "own", "hub-dispatch", "dispatch-ask"], ["tier-admin", "rig", "look", "hub-tasks", "tasks-read", "task-output"], ["tier-admin", "rig", "own", "hub-tasks", "task-stop"],
	["tier-moot", "rig", "look", "", "act-as", "look-end", "parts-read", "part-call", "question-read", "person-access"], ["tier-moot", "rig", "own", "", "question-answer", "question-dismiss", "question-pass", "feature-request"], ["tier-contact", "rig", "own", "", "question-ask", "ask-seen"], ["tier-contact", "rig", "look", "", "asks-read"], ["tier-contact", "rig", "own", "", "account-keys", "account-save", "account-key-add", "account-key-drop", "drop-account"],
	["tier-admin", "rig", "look", "", "person-read", "access-holders", "keyword-plan"], ["tier-admin", "rig", "own", "", "look-at", "person-save", "person-drop", "person-keyword", "person-suspend", "person-request-answer", "person-request-drop", "access-request-drop", "feature-request-drop"], ["tier-owner", "rig", "own", "", "person-save:tier-owner", "project-approve", "project-drop", "person-grant-drop"], ["tier-owner", "rig", "look", "", "project-read", "person-grants"]];
/** A limited project as an entry of the inbox, and as the service reads it. */
const projectEntry = (stateName) => ({ id: "project:farm:lamps", account: "ada", kind: "project", name: "farm/lamps", note: stateName, device: "", since: "", item: "" });
const projectFrame = (stateName) => ({ project: "farm/lamps", state: stateName, digest: "d1", fault: "", who: stateName === "waiting" ? "" : "contact:ada", when: stateName === "waiting" ? "" : "2026-12-26 10:00 +0200", rows: [
	["feature", "lamps-dim", "tier-client", "tier-admin", "Dim lamps", "Dims a lamp"], ["feature", "lamps-sell", "nobody", "tier-admin", "Sell lamps", ""],
	["role", "lamp-keeper", "title", "Lamp keeper"], ["role", "lamp-keeper", "provides", "feature:lamps-dim"],
	["part", "lamps", "Lamps", "tier-client"], ["call", "lamps", "list", "read", "tier-client", "See the lamps"], ["call", "lamps", "dim", "write", "lamps-dim", "Dim one"]].map((rowFields) => ({ mark: "new", row: rowFields })) });
/** What the service answers in one role. `titles` names the roles by keyword, and `hidden` the features each role hides. */
const createSession = (userData = {}, { role: askedRole = "", titles: roleTitles = {}, hidden: hiddenFeatures = {} } = {}) => {
	const teamTier = userData.type ?? "tier-owner";
	const roleRows = [{ id: `${teamTier}:*`, keyword: teamTier, tier: teamTier, title: "", groups: [] }, ...(teamTier === "tier-moot" ? [] : [{ id: "tier-client:product-lamps", keyword: "tier-client", tier: "tier-client", title: "Lamps", groups: ["product:lamps"] }]),
		...Object.entries(roleTitles).map(([keywordId, roleTitle]) => ({ id: `${keywordId.replace(":", "-")}:*`, keyword: keywordId, tier: teamTier === "tier-moot" ? teamTier : "tier-contact", title: roleTitle, groups: [] }))];
	const { id: roleId, keyword: roleKeyword, tier: roleTier, groups: roleGroups } = roleRows.find((roleRow) => roleRow.id === askedRole) ?? roleRows[0], isProduct = roleGroups.length > 0, isWorking = roleKeyword.startsWith("role:");
	const openNames = (accessRows) => accessRows.filter(([lowestTier, tierOf, windowWord, featureName]) => {
		const lowestRank = TIER_NAMES.indexOf(lowestTier), teamRank = TIER_NAMES.indexOf(teamTier);
		return (tierOf === "rig" && !isWorking ? teamRank : TIER_NAMES.indexOf(roleTier)) >= lowestRank && !(isProduct && tierOf === "rig" && lowestRank >= 3) && !(userData.looker && windowWord === "own") && (!hiddenFeatures[isWorking ? roleKeyword : ""]?.includes(featureName) || (featureName === "hub-people" && teamRank >= 3 && !isProduct && !isWorking));
	}).flatMap(([, , , , ...openedNames]) => openedNames);
	const listNames = openNames(LIST_ROWS), hasGroups = listNames.includes("groups");
	// where the workspaces are hidden, each row stands once and names none
	const rowsOf = (listName, keyName, wireRows) => {
		const shownRows = listNames.includes(listName) ? wireRows.filter((wireRow) => !isProduct || roleGroups.includes(wireRow.group)) : [];
		return hasGroups ? shownRows : [...new Map(shownRows.map((wireRow) => [wireRow[keyName], { ...wireRow, group: "", ..."tier" in wireRow && { tier: "" } }])).values()];
	};
	const linkRows = rowsOf("sessions", "device", [
		{ group: "work:home", device: "s1", name: "Mend the lamp", member: "Bert" },
		{ group: "team", device: "s1", name: "Mend the lamp", member: "Bert" },
		{ group: "work:home", device: "s2", name: "Count the lamps", member: "Bert" }
	]), isShown = ({ device: sessionId }) => linkRows.some((linkRow) => linkRow.device === sessionId);
	return {
		session: "TOKEN", user: { account: "ada", name: "Ada", email: "ada@example.org", ...userData, type: roleTier, role: roleId, roles: roleRows, lists: listNames, offers: openNames(COMMAND_ROWS) },
		groups: hasGroups ? [{ id: "team", name: "Team", kind: "organisation" }, { id: "product:lamps", name: "Lamps", kind: "product" }, { id: "work:home", name: "Home", kind: "workspace" }].filter((groupRow) => !isProduct || roleGroups.includes(groupRow.id)) : [],
		members: rowsOf("people", "account", [
			{ group: "team", account: "ada", name: "Ada", kind: "contact", tier: "tier-owner" },
			{ group: "product:lamps", account: "ada", name: "Ada", kind: "contact", tier: "tier-client" },
			{ group: "work:home", account: "bert", name: "Bert", kind: "member", tier: "" }
		]), links: linkRows,
		status: [{ device: "s1", state: "running", chapter: "At the hall" }, { device: "s2", state: "waiting", started: "since ten" }].filter(isShown),
		inbox: [{ id: "q2", name: "Which lamp?", device: "s2", since: "2026-12-26T10:00:00Z" }, { id: "q1", name: "May I go on?", device: "s1", since: "2026-12-26T09:00:00Z" }].filter((inboxRow) => !isProduct || !inboxRow.device || isShown(inboxRow))
	};
};
/** The answers of a service to a person with these roles: each role gets its own set. */
const rolesAnswers = (userData, roleData) => Object.fromEntries(["restore-session", "act-as"].map((commandName) => [commandName, ({ role: askedRole }) => ["session-data", createSession(userData, { ...roleData, role: askedRole })]]));

const LAMP_TABLE = { kind: "table", title: "All", columns: ["Lamp", "Seen"], rows: [
	{ cells: ["Hall", "one\ntwo"], menu: [{ name: "Look", call: "look", values: { lampId: 7 } }, { name: "Break", call: "break" }] },
	{ cells: ["Office", { time: 1766700000 }] }
] };

/** One row of what is stuck, in the wire form. */
const stuckItem = (itemKind, itemId, itemName, itemData = {}) => ({ kind: itemKind, id: itemId, name: itemName, state: "", since: "", waits: "", holds: 0, products: "", device: "", run: "", ...itemData });
const STUCK_ITEMS = [
	stuckItem("session", "s2", "Count the lamps", { state: "waiting", since: 1766700000, waits: "Ada", holds: 3, products: "lamps", device: "s2" }),
	stuckItem("question", "q1", "", { since: "2026-11-05 10:00 +0200", waits: "Ada", holds: 1, device: "s1" }),
	stuckItem("review", "i1", "Buy lamps", { waits: "Cleo" }),
	stuckItem("item", "i2", "Sell lamps"),
	stuckItem("run", "s1", "Bert", { state: "night-count", device: "s1" }),
	stuckItem("run", "gone", "Cleo", { state: "sweep", since: "2026-12-20 09:00 +0200", device: "gone", run: "70" }),
	stuckItem("question", "gone-question", "Which hall?", { device: "s1" })
];
const stuckAnswer = (stuckItems = STUCK_ITEMS, hasMore = false, stuckCounts = { item: stuckItems.length }) => ["stuck-items", { counts: stuckCounts, items: stuckItems, more: hasMore }];
const STUCK_TILES = "index-list button.tile[data-arg^='stuck/']";

/** One run in the wire form. */
const runItem = (runId, runState, runData = {}) => ({ run: runId, id: "s1", member: "Bert", routine: "sweep", state: runState, started: "2026-12-26 09:10 +0200", ended: "2026-12-26 09:22 +0200", ...runData });
const RUN_ITEMS = [runItem("71", "failed"), runItem("70", "failed", { id: "gone", member: "Cleo", routine: "night-count" })];
const runsAnswer = (runItems = RUN_ITEMS, hasMore = false, unnamedCount = undefined) => ["runs", { items: runItems, more: hasMore, unnamed: unnamedCount }];
const RUN_TILES = "index-list button.tile[data-arg^='runs/']";
/** The groups of the runs, each with whether it is open. */
const runGroups = (hubStage) => hubStage.findAll("index-list button.fold").map((foldNode) => [foldNode.querySelector("[data-t]").dataset.t, foldNode.getAttribute("aria-expanded")]);
const openRunGroup = (hubStage, stateName) => hubStage.press(`index-list button.fold[data-arg=${stateName}]`);
/** How long a row says its run took: its numbers, and the keys of its words. */
const runLength = (periodNode) => periodNode ? periodNode.dataset.t ?? [...periodNode.childNodes].map((partNode) => partNode.dataset?.t ?? partNode.textContent).join("") : "";

/** One closed session in the wire form. */
const closedItem = (sessionId, itemData = {}) => ({ id: sessionId, member: "Bert", routine: "sweep", started: "2026-12-20 09:10 +0200", closed: "2026-12-20 09:22 +0200", word: "The hall is mended.\nOne lamp waits for glass.", ...itemData });
const closedAnswer = (closedItems = [closedItem("c1")], hasMore = false, pageNumber = 0) => ["closed-sessions", { items: closedItems, more: hasMore, page: pageNumber }];
/** One session that the page does not list, as the service opens it. */
const openedAnswer = (sessionId, openedData = {}) => ["management-start", { device: sessionId, name: "Mend the hall", state: "closed", started: "2026-12-20 09:10 +0200", members: "Bert, Cleo", steps: [["done", "Look at the hall"]], said: [["Bert", "It is mended", "2026-12-20 09:20 +0200"]], ...openedData }];
const CLOSED_TILES = "index-list button.tile[data-arg^='closed/']";
/** One run a stop would reach, in the wire form. */
const planRun = (runId, runState, memberName, routineName) => ({ run: runId, member: memberName, routine: routineName, started: "2026-12-26 09:10 +0200", state: runState });
const planAnswer = (planRuns = [planRun("71", "working", "Bert", "sweep"), planRun("70", "waiting", "Cleo", "night-count")]) => ["stop-plan", { id: "s1", runs: planRuns }];
/** Opens the box of the stop of the session `s1`. */
const askStop = (hubStage) => askSession(hubStage, "stop:sessions/s1");
/** Presses an entry of the menu of the session `s1`. */
async function askSession(hubStage, entryKey) {
	await pressMode(hubStage, "sessions");
	await pressTile(hubStage, "sessions/s1");
	await hubStage.pressEntry(`session/${entryKey}`);
}

/** What a keyword changes, in the wire form. */
const keywordChanges = (...changeRows) => ["keyword-plan", { changes: changeRows.map(([kind, id, before, after, title, purpose = ""]) => ({ kind, id, before, after, title, purpose })) }];
/** Waits until a box that gives or takes a keyword says what it changes, and presses its button. A box with a field says it at a press of its own. */
async function confirmPlanned(hubStage, commandName) {
	hubStage.findAll("modal-screen form-row").length && await hubStage.press(`modal-screen button.button-${commandName}`);
	await hubStage.find("modal-screen form-review > [data-t^=s-keyword-plan]");
	await hubStage.confirmBox(commandName);
}

/** What a product is and how its work stands, in the wire form. */
const productAnswer = (cardData = {}) => ["product-card", { id: "product:lamps", name: "Lamps", summary: "Light for every hall", projects: ["farm/lamps", "farm/bulbs"], tracker: [{ key: "LMP", address: "https://tracker.example.org/browse/LMP" }], wiki: [{ key: "LAMPDOC", address: "" }],
	counts: { dispatch: [{ state: "pending", count: 3 }, { state: "running", count: 1 }], sessions: 2, stuck: 0 }, ...cardData }];
const PRODUCT_COUNTS = "[data-menu=group] button[data-arg^='product:lamps/']";
/** Opens the menu of a workspace from its head in the list. */
async function openGroupMenu(hubStage, groupId) {
	await pressMode(hubStage, "groups");
	await hubStage.press(`index-list button.button-menu[data-arg="${groupId}"]`);
	await hubStage.find("[data-menu=group]");
}

/** One ask in the wire form. */
const askItem = (askId, askState, askData = {}) => ({ id: askId, kind: "question", title: `Ask ${askId}`, text: `Words of ${askId}`, asked: "2026-12-26 09:10 +0200", state: askState, answer: "", answered: "", by: "", ...askData });
const ASK_ITEMS = [askItem("a4", "open", { kind: "give" }), askItem("a3", "answered", { answer: "It is **done**.", answered: "2026-12-27 10:00 +0200", by: "Bert" }), askItem("a2", "taken", { kind: "order" }), askItem("a1", "open", { kind: "withdraw" })];
const asksAnswer = (askItems = ASK_ITEMS, hasMore = false) => ["asks", { items: askItems, more: hasMore }];
const ASK_TILES = "index-list button.tile[data-arg^='asks/']";
/** A service whose role may not call these commands. */
const withoutCommands = (...commandNames) => createService({ "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => !commandNames.includes(commandName)) } }]; } });

/** The manuals of a rig: two for users, and one for maintainers. */
const MANUAL_ANSWERS = {
	"manual-list": ({ kind }) => ["manual-names", { kind, entries: kind === "user" ? [{ name: "farm/lamps", title: "The lamps of the farm" }, { name: "farm/hall", title: "" }] : [{ name: "farm/lamps", title: "How the lamps are made" }] }],
	"manual-read": ({ kind, name }) => ["manual-text", { kind, name, text: "# The lamps\n\nLight for **every** hall, see [the switch](docs/switch.md).\n" }]
};
/** The plans of a team: an epic in work, a plan that names no state, and an epic that is closed. */
const PLAN_ANSWERS = {
	"plan-list": () => ["plan-names", { entries: [
		{ name: "epic-1.md", title: "The lamps: the epic", kind: "epic", state: "running", done: 2, total: 5, points: ["S1 - The hall (2 open)", "S2 - The yard (1 open)"] },
		{ name: "epic-0.md", title: "The first epic", kind: "epic", state: "closed", done: 4, total: 4, points: [] },
		{ name: "planning-1.md", title: "", kind: "plan", state: "unknown", done: 0, total: 0, points: [] }
	] }],
	"plan-read": ({ name }) => ["plan-text", { name, text: "# The lamps: the epic\n\n## S1 - The hall\n\n1. A lamp at **every** door.\n\n## S2 - The yard\n\n1. One lamp.\n" }]
};
/** The routines of a team: one that names who runs it, one with places to fill, and one that cannot be started. */
const ROUTINE_ANSWERS = {
	"routine-list": () => ["routine-names", { entries: [
		{ name: "bert.sweep.routine.md", title: "The sweep", member: "Bert", state: "ready", together: false, runsAt: "", reason: "" },
		{ name: "bert.review.routine.md", title: "The review", member: "Bert", state: "members", together: true, runsAt: "09:00", reason: "" },
		{ name: "bert.ghost.routine.md", title: "", member: "Bert", state: "closed", together: false, runsAt: "", reason: "nobody is set up as keeper-gone" }
	] }],
	"routine-read": ({ name }) => ["routine-text", { name, text: "# The review\n\n## Steps\n\n1. Read **all** of it.\n", places: name === "bert.review.routine.md" ? [
		{ side: "executors", entry: "keeper-?", how: "choose", members: ["Bert", "Cleo"] }, { side: "participants", entry: "expert-?", how: "choose", members: ["Dora", "Emil"] },
		{ side: "participants", entry: "magic-*", how: "all", members: ["Finn"] }, { side: "participants", entry: "oncall-?", how: "none", members: [] }] : [{ side: "executors", entry: "Bert", how: "named", members: ["Bert"] }] }]
};
/** A schedule on a Monday: work from 7 to 20, overtime behind it, and one member away with an end. */
const scheduleAnswer = (isOvertime, awayRows, isMaintained = false) => ["schedule-record", {
	day: "mon", time: "10:20", zone: "UTC", next: { what: "worktime-ends", seconds: 3600 }, away: awayRows, plan: { start: "07:00", until: "20:00", days: ["mon", "tue", "wed", "thu", "fri"], weekend: ["sat", "sun"] },
	flags: [{ name: "worktime", holds: true, left: 0 }, { name: "holidays", holds: false, left: 0 }, { name: "overtime", holds: isOvertime, left: isOvertime ? 7200 : 0 }, { name: "planned-maintenance", holds: isMaintained, left: isMaintained ? 1800 : 0 }],
	week: ["mon", "sun"].map((dayName) => ({ day: dayName, hours: Array.from({ length: 24 }, (_, hourNumber) => dayName === "sun" ? "weekend" : hourNumber > 6 && hourNumber < 20 ? "worktime,learning" : hourNumber > 19 ? "overtime" : "") }))
}];
/** The subsystems of a rig: one of each reason why an act is not offered, and one that is missing. */
const subsystemRow = (subsystemName, rowState, roleName, ...actNames) => ({ name: subsystemName, state: rowState, role: roleName, acts: actNames });
const SUBSYSTEM_ROWS = [subsystemRow(".local", "installed", "base"), subsystemRow("deploy", "installed", "", "update", "uninstall"), subsystemRow("remote", "missing", "", "install"), subsystemRow("agents", "installed", "console", "update")];
const SUBSYSTEM_ANSWERS = {
	"subsystem-list": () => ["subsystem-names", { isMissing: false, entries: SUBSYSTEM_ROWS }],
	"subsystem-read": ({ name }) => ["subsystem-text", { name, repository: "git@rig.example:tools/deploy.git", text: "# Deploys\n\n## Use\n\nIt **deploys**.\n" }]
};
const SUBSYSTEM_TILES = "index-list button.tile[data-arg^='subsystems/']";
const ROUTINE_TILES = "index-list button.tile[data-arg^='routines/']";
const PLAN_TILES = "index-list button.tile[data-arg^='plans/']";
/** The places a rig knows by name: its own workspace, and a folder that is gone. */
const HOME_PLACE = { name: "ws-lamps", label: "Ws Lamps", kind: "workspace", ceiling: "read-write", path: "/work/ws-lamps", state: "present", isHere: true, sessions: 2 };
const PLACE_ANSWERS = {
	"place-list": () => ["place-names", { entries: [{ name: "old-hall", label: "Old Hall", kind: "directory", ceiling: "read-only", path: "/work/old-hall", state: "absent", isHere: false, sessions: null }, HOME_PLACE] }],
	"place-read": ({ name }) => ["place-facts", { ...HOME_PLACE, name, facts: [{ name: "declared-by", value: "workspace" }, { name: "registry", value: "" }],
		stands: [{ kind: "console", name: "LampConsole.sh", path: "/work/ws-lamps/LampConsole.sh" }, { kind: "team-data-root", name: "", path: "/work/ws-lamps/data" }],
		members: [], commands: [{ name: "Build the lamps", package: "farm/lamps", runs: "terminal" }] }]
};
/** Two projects that go to a host, and what a deploy of the first stands on. */
const DEPLOY_ANSWERS = {
	"deploy-list": () => ["deploy-projects", { entries: [{ name: "farm/hall", targets: 2, last: { way: "files", state: "waiting", at: 1790003600, by: "ivy" } }, { name: "farm/yard", targets: 1 }] }],
	"deploy-read": ({ name }) => ["deploy-facts", { name, plan: "11-22", hosts: [{ target: "hall.example.org:22" }, { target: "attic.example.org:22" }],
		folders: [{ folder: "data/lamps", place: "/usr/local/lamps", by: "farm/hall" }],
		steps: [{ script: "host/first.txt", by: "farm/base" }, { script: "host/second.txt", by: "farm/hall" }],
		settings: [{ name: "LAMP_PASS", does: "create", by: "farm/base" }], scripts: [{ kind: "full", made: 1790000000 }],
		runs: [{ task: "task-3", way: "files", state: "waiting", at: 1790003600, by: "ivy" }, { task: "task-0", way: "steps", state: "failed", at: 1790000000, by: "bob" }] }]
};
/** One figure of a panel, and the figures of a rig: two panels the Hub has words for, one with no figure yet, and one of a package it does not know. */
const figureRow = (figureName, figureLabel, figureValue, figureData = {}) => ({ name: figureName, label: figureLabel, value: figureValue, unit: "count", level: "", share: null, ...figureData });
const PANEL_ROWS = [
	{ name: "sessions", label: "Sessions And Agents", words: "", figures: [figureRow("sessions-running", "Sessions Running", "1200"), figureRow("sessions-unclosed", "Sessions Unclosed", "3", { level: "warn" })] },
	{ name: "disk", label: "Disk Space", words: "", figures: [figureRow("workspace-used", "Workspace Volume Used", "960000000000", { unit: "bytes", level: "bad", share: 96 }), figureRow("attic-free", "Attic Volume Free", "0", { unit: "bytes" })] },
	{ name: "pending", label: "Pending Questions", words: "Press Enter on this line", figures: [] },
	{ name: "lamps", label: "Lamps Lit", words: "", figures: [figureRow("burning", "Burning For", "7320", { unit: "seconds" }), figureRow("keeper", "Keeper", "Bert", { unit: "" })] }
];
const ALARM_TILES = "index-list button.tile[mlt-click=show-panel]";
const panelsAnswer = (panelRows = PANEL_ROWS) => ["dashboard-panels", { panels: panelRows }];
/** A chart of the Dashboard as the service sends it, and the same as it was asked for in its own view. */
const TREND_CHART = { measure: { kind: "number", addsUp: "always" }, eachLasts: "day", isLastUnfinished: true, moments: ["2026-05-01", "2026-05-02"], sources: [{ id: "keeper-lamps", name: "keeper-lamps", values: [900, 300] }, { id: "-", name: "", values: [500, 0] }] };
const trendPanel = (chartData = TREND_CHART) => ({ name: "token-trend", label: "Tokens By Day And Member", words: "", figures: [], chart: chartData });
const CHART_FIELDS = [
	{ name: "measure", kind: "choice", value: "tokens", options: ["tokens", "runs"] }, { name: "timeSpan", kind: "timeSpan", value: "P30D", takesDates: true, options: ["P7D", "P30D"] }, { name: "eachLasts", kind: "choice", value: "day", options: ["day", "week"] },
	{ name: "member", kind: "several", isDimension: true, isJoined: true, options: ["-", "keeper-lamps"] }, { name: "routine", kind: "several", isDimension: true, options: ["-", "night-watch"] }
];
const chartAnswer = ({ askedFor: askedRecord }, chartChange = {}) => ["chart-figures", { panels: [trendPanel({ ...TREND_CHART, askFields: CHART_FIELDS, askedFor: askedRecord, ...chartChange })] }];
const PANEL_NAMES = "index-list board-panel:not(.hidden-panel)";
const panelNames = (hubStage) => hubStage.findAll(PANEL_NAMES).map((panelNode) => panelNode.dataset.panel);
/** The words of a node: the key of each word of the interface, and every other text as it stands. */
const wordsOf = (wordNode) => [...wordNode.childNodes].map((partNode) => partNode.nodeType === 3 ? partNode.data : partNode.dataset.t ?? wordsOf(partNode)).join("");
/** Two routers: one that was applied before, with what waits for it, and one that never was. */
const ROUTING_ANSWERS = {
	"routing-read": ({ name: wantedName }) => {
		const routerRows = [{ name: "farm/gate", host: "gate.example.org:27", file: "farm/net/net.json", at: 1790003600, added: 0, changed: 1, removed: 1 }, { name: "farm/fence", host: "fence.example.org:27", file: "farm/net/net.json", added: 0, changed: 0, removed: 0 }];
		return ["routing-facts", !wantedName ? { routers: routerRows } : { routers: routerRows.filter(({ name: routerName }) => routerName === wantedName), plan: "00aa11", changes: [{ change: "removed", section: "targets", name: "old.example.org", fields: "" }, { change: "changed", section: "targets", name: "shop.example.org", fields: "dns target" }],
			entries: [{ section: "version", name: "" }, { section: "servers", name: "alpha" }, { section: "targets", name: "new.example.org" }, { section: "targets", name: "shop.example.org" }] }];
	}
};
const DEPLOY_TILES = "index-list button.tile[data-arg^='deploys/']";
/** The row of a field in the open box, by the name of the field. */
const fieldRow = (fieldName) => `modal-screen form-row:has(> .label-${fieldName})`;
/** Presses the option of a field that shows all its options. */
const pickOption = (hubStage, fieldName, optionValue) => hubStage.press(`${fieldRow(fieldName)} input[value="${optionValue}"]`);
const PLACE_TILES = "index-list button.tile[data-arg^='places/']";
const MANUAL_TILES = "index-list button.tile[data-arg^='manuals/']";

const ANSWERS = {
	"outside-sites": () => ["outside-sites", { jira: "https://acme.example.org", confluence: "https://acme.example.org" }],
	"asks-read": () => asksAnswer(),
	"question-ask": () => ["command-done", {}],
	"ask-seen": () => ["command-done", {}],
	"stuck-read": () => stuckAnswer(),
	"runs-read": () => runsAnswer(),
	"closed-read": () => closedAnswer(),
	"session-open": ({ id: sessionId }) => openedAnswer(sessionId),
	"stop-plan": () => planAnswer(),
	"product-read": () => productAnswer(),
	"keyword-plan": () => keywordChanges(),
	"setup-read": () => ["setup-data", { stamp: "", setup: {} }],
	"restore-session": ({ role: askedRole }) => ["session-data", createSession({}, { role: askedRole })],
	"act-as": ({ role: askedRole }) => ["session-data", createSession({}, { role: askedRole })],
	"try-manage": ({ device }) => ["manage-data", { steps: [["now", `Look at ${device}`]], said: [["Bert", "I begin"]] }],
	"dispatch-read": ({ state, after }) => ["dispatch-data", {
		counts: { pending: 3 }, more: state === "pending" && after === "",
		items: state !== "pending" ? [] : after === ""
			? [{ id: "i1", title: "Buy lamps", owner: "Bert", date: "2026-12-20", state: "pending", products: "lamps,home", reviewBy: "Ada" }, { id: "i2", title: "Sell lamps", owner: "Cleo", waits: "waits for i1", state: "pending", blockedBy: "i1" }]
			: [{ id: "i3", title: `After ${after}`, owner: "Bert", date: "2026-12-21", state: "pending", blockedBy: "gone-item", reviewBy: "Nobody" }]
	}],
	"dispatch-open": ({ item }) => ["dispatch-item", { text: `Text of ${item}`, more: true }],
	"knowledge-search": () => ["knowledge-found", { more: false, entries: [{ source: "docs/lamps.md", section: "", snippet: `${TEXT_START}Then the LAMP\n of the office.` }, { source: "docs/hall.md", section: "The hall", snippet: "lamp" }] }],
	"talk-search": () => ["talk-found", { more: false, entries: [] }],
	"help-search": ({ query }) => ["help-found", { query, more: false, entries: [] }],
	"manual-list": ({ kind }) => ["manual-names", { kind, entries: [] }],
	"dashboard-read": () => panelsAnswer([]),
	"plan-list": () => ["plan-names", { entries: [] }],
	"routine-list": () => ["routine-names", { entries: [] }],
	"place-list": () => ["place-names", { entries: [] }],
	"deploy-list": () => ["deploy-projects", { entries: [] }],
	"schedule-read": () => scheduleAnswer(false, []),
	"subsystem-list": () => ["subsystem-names", { isMissing: false, entries: [] }],
	"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: false, entries: [] }],
	"question-words": ({ query }) => ["question-worded", { query, words: [] }],
	"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home" }] }],
	"part-call": ({ call, values }) => (call === "break" ? ["notify-error", { message: "refused", detail: "The lamp is hot" }] : ["part-data", { blocks: [
		{ kind: "text", text: `Call ${call} ${JSON.stringify(values)}` },
		{ kind: "message", text: "Two lamps" },
		{ kind: "record", title: "One", fields: [["Name", "Hall"], ["Seen", { time: 1766700000 }]] },
		LAMP_TABLE,
		{ kind: "form", name: "Find", call: "find", command: "Search", values: { pageNumber: 1 }, fields: [{ name: "place", kind: "string" }, { name: "query", kind: "string" }] },
		{ kind: "form", name: "More", call: "more", command: "Go", isFolded: true, fields: [] },
		{ kind: "menu", items: [{ name: "Again", call: "home" }, { name: "Off", call: "off", isDanger: true, text: "All of them?" }] },
		{ kind: "unknown" }
	] }]),
	"tasks-read": () => ["task-items", { lines: [], tasks: [], next: null }],
	"execute-action": () => ["action-done", {}],
	"sign-in-challenge": () => ["sign-in-challenge", { provider: "key", session: "P1", nonce: "N1", rig: "rig.example" }],
	"sign-in-verify": ({ role: askedRole }) => ["session-data", createSession({}, { role: askedRole })],
	"invalidate-session": () => ["account-expected", { message: "signed out", providers: ["key"] }]
};

/** A client of one product, with no session of the team to see and nothing that waits. */
const CLIENT_SESSION = { ...createSession({ type: "tier-client" }), groups: [{ id: "product:lamps", name: "Lamps", kind: "product" }], members: [], links: [], status: [], inbox: [] };

/** A part with a call for the inbox and one for the dashboard. */
const BRINGING_PART = { "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", inbox: "waiting", dashboard: "today" }] }] };

/** Stands in for the service. `openOptions` goes to `open`, and `ownAnswers` replace those above for one case. */
function createService(ownAnswers = {}) {
	const hubService = {
		askedFrames: [],
		keptSessions: [],
		openedSocket: null,
		isReachable: true,
		/** What the service answers to a plain look whether it is there. */
		aliveStatus: 400,
		/** The arguments of every request of a command, in their order. */
		asked: (commandName) => hubService.askedFrames.filter((askedFrame) => askedFrame.command === commandName).map((askedFrame) => askedFrame.arguments),
		push: (commandName, argumentData) => hubService.openedSocket.onmessage({ data: JSON.stringify({ sequence: 0, command: commandName, arguments: argumentData }) }),
		breakConnection() {
			hubService.isReachable = false;
			hubService.openedSocket.onclose();
		},
		openOptions: {
			addressTail: "?api=/api",
			prepareWindow(frameWindow) {
				frameWindow.WebSocket = class {
					constructor(socketUrl) {
						this.socketUrl = socketUrl;
						hubService.openedSocket = this;
						setTimeout(() => (hubService.isReachable ? this.onopen?.() : this.onclose?.()), 0);
					}

					async send(messageText) {
						const askedFrame = JSON.parse(messageText);
						hubService.askedFrames.push(askedFrame);
						const [commandName, argumentData] = await { ...ANSWERS, ...ownAnswers }[askedFrame.command](askedFrame.arguments);
						this.onmessage?.({ data: JSON.stringify({ sequence: askedFrame.sequence, command: commandName, arguments: argumentData }) });
					}

					close() {}
				};
				const pageFetch = frameWindow.fetch.bind(frameWindow);
				frameWindow.fetch = async (fetchUrl, fetchOptions) => {
					if (new URL(fetchUrl, location.href).pathname !== "/api") {
						return pageFetch(fetchUrl, fetchOptions);
					}
					if (fetchOptions.method !== "POST") {
						if (!hubService.isReachable) { throw new TypeError("Load failed"); }
						return new Response("", { status: hubService.aliveStatus });
					}
					hubService.keptSessions.push([fetchOptions.headers["X-Portal-Keep"], fetchOptions.body]);
					return new Response("");
				};
			}
		}
	};
	return hubService;
}

/** Opens the Hub in a browser with a service worker. What the browser is asked for goes into `workerHost.calls`. */
async function openWithWorker(hubStage, hubService, hubWorker = {}) {
	const workerHost = { calls: [], updateListener: null };
	workerHost.newWorker = (workerState) => Object.assign(new EventTarget(), { state: workerState, postMessage: (messageText) => workerHost.calls.push(messageText) });
	workerHost.registration = { active: workerHost.newWorker("activated"), waiting: null, installing: null, ...hubWorker,
		addEventListener: (_, eventListener) => { workerHost.updateListener = eventListener; },
		update: async () => workerHost.calls.push("update"),
		unregister: async () => workerHost.calls.push("unregister") };
	const { addressTail, prepareWindow } = hubService.openOptions;
	await hubStage.open({ addressTail, prepareWindow(frameWindow) {
		prepareWindow(frameWindow);
		Object.defineProperty(frameWindow.navigator, "serviceWorker", { value: { register: async (...workerWords) => { workerHost.calls.push(workerWords); return workerHost.registration; } } });
		Object.defineProperty(frameWindow, "caches", { value: { keys: async () => ["hub-files:v1", "of another"], delete: async (cacheName) => workerHost.calls.push(`delete ${cacheName}`) } });
	} });
	await hubStage.until(() => workerHost.updateListener, "the worker registered");
	return workerHost;
}

/** The browser has found a new version and loaded it. */
function bringVersion(workerHost) {
	const newWorker = workerHost.newWorker("installing");
	workerHost.registration.installing = newWorker;
	workerHost.updateListener();
	Object.assign(workerHost.registration, { installing: null, waiting: newWorker });
	newWorker.state = "installed";
	newWorker.dispatchEvent(new Event("statechange"));
	return newWorker;
}

/** The words of the role in the pane: a word of the interface by its key, any other as it stands, with no brackets round the name of a product. */
const ROLE_VALUE = "context-body [data-menu-key='top/acting'] menu-value > span";
const roleWords = (hubStage) => hubStage.findAll(ROLE_VALUE).flatMap((valueNode) => [...valueNode.childNodes]).map((wordNode) => wordNode.dataset?.t ?? wordNode.textContent.replace(/^ \[|\]$/gu, "")).join();
const roleBusy = (hubStage) => hubStage.findAll(ROLE_VALUE).map((valueNode) => valueNode.classList.contains("role-asked"));
/** A service that holds the answer of `act-as` until `answerRole(wireAnswer)`. With none given, the role asked is taken. */
function createHeldRole(ownAnswers = {}) {
	const heldService = createService({ "act-as": ({ role: askedRole }) => new Promise((giveAnswer) => {
		heldService.answerRole = (wireAnswer = ["session-data", createSession({}, { role: askedRole })]) => giveAnswer(wireAnswer);
	}), ...ownAnswers });
	return heldService;
}
const roleHeadings = (hubStage) => hubStage.findAll("[data-menu=roles] :is(menu-heading, menu-note)").map((headNode) => headNode.className);
const RIG_ROLE = { id: "tier-owner:*", keyword: "tier-owner", tier: "tier-owner", title: "", groups: [] };
const productRole = (productName, roleTitle, roleTier = "tier-client") => ({ id: `${roleTier}:product-${productName}`, keyword: roleTier, tier: roleTier, title: roleTitle, groups: [`product:${productName}`] });
const keywordRole = (keywordName, roleTitle) => ({ id: `role-${keywordName}:*`, keyword: `role:${keywordName}`, tier: "tier-contact", title: roleTitle, groups: [] });
/** The answer of a service to an owner with these roles, held in the first of them. */
const sessionOfRoles = (roleRows) => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, roles: roleRows } }]; };
const pressMode = (hubStage, modeName) => hubStage.press(`index-menu button[data-arg="${modeName}"]`);
const pressTile = (hubStage, tileArgument) => hubStage.press(`index-list button.tile[data-arg="${tileArgument}"]`);

/** The addresses this tab was about to go to. It is held where it is, so the case goes on. A step for Back stays inside the page and is none. */
function catchLeaving(hubStage) {
	const leftAddresses = [];
	hubStage.frameWindow.navigation.addEventListener("navigate", (leaveEvent) => { if (!leaveEvent.destination.sameDocument) { leftAddresses.push(leaveEvent.destination.url); leaveEvent.preventDefault(); } });
	return leftAddresses;
}

/** Whether the browser would ask the person before this page is left. */
const asksLeaving = (hubStage) => !hubStage.frameWindow.dispatchEvent(new hubStage.frameWindow.Event("beforeunload", { cancelable: true }));

/** The box that says a command was refused, and why. */
async function closeRefusal(hubStage, refusalText) {
	await hubStage.find("modal-screen header-body b[data-t=refused]");
	await hubStage.showTexts("modal-screen modal-body > p", [refusalText]);
	await hubStage.press("modal-screen view-commands button");
	await hubStage.absent("modal-screen");
}

async function openPart(hubStage) {
	await hubStage.pressEntry("index-mode/open-part:lamps");
	await hubStage.find("screen.part [data-kind=table]");
}

const TASK_LINES = [{ name: "build", way: "queue", limit: 0, running: ["task-2"], waiting: ["task-3"] }, { name: "deploy", way: "one-at-time", limit: 0, running: [], waiting: [] }];
const TASK_ROWS = [
	{ id: "task-1", line: "build", name: "Build all", by: "bert", asked: "2026-12-26T10:00:01Z", state: "failed", status: 3 },
	{ id: "task-2", line: "build", name: "Build one", by: "ada", asked: "2026-12-26T10:00:02Z", state: "running" },
	{ id: "task-3", line: "build", action: "/build/two", trigger: "schedule", asked: "2026-12-26T10:00:03Z", state: "waiting" }
];
const readTasks = () => ["task-items", { lines: TASK_LINES, tasks: TASK_ROWS, next: null }];
const OUTPUT_LINES = "screen.task .log > div";

/** The output of `task-2`, whose first piece ends inside a line. An ask with no task is refused, as the service does. */
const readOutput = ({ task, position }) => (task === undefined ? ["notify-error", { message: "refused", detail: "no such task" }]
	: ["task-text", { task, position, text: position === 0 ? "one\ntw" : "", next: 6, isMore: true }]);

async function openTask(hubStage, taskId) {
	await pressMode(hubStage, "tasks");
	await pressTile(hubStage, `tasks/${taskId}`);
	await hubStage.find(`index-list button.tile[data-arg="tasks/${taskId}"][aria-pressed=true]`);
	await pressTile(hubStage, `tasks/${taskId}`);
	await hubStage.find("screen.task");
}

const signedOut = () => ["account-expected", { message: "sign in", providers: ["key"] }];
const keptSetup = () => JSON.parse(localStorage.getItem("portal.setup"));

await runCases({
	async "a service of another version: the page says so and goes on by itself once the service is the new one"(hubStage) {
		let isOldService = true;
		const hubService = createService({ "restore-session": () => {
			const ownSession = createSession();
			return ["session-data", isOldService ? { ...ownSession, user: { ...ownSession.user, roles: ownSession.user.roles.map(({ groups: leftOut, ...roleRow }) => roleRow) } } : ownSession];
		} });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.update [data-t=s-update]");
		isOldService = false;
		hubService.openedSocket.onclose();
		await hubStage.find(".tile");
	},

	async "a service of another version: Try again asks it anew at once"(hubStage) {
		let isOldService = true;
		const hubService = createService({ "restore-session": () => {
			const ownSession = createSession();
			return ["session-data", isOldService ? { ...ownSession, user: { ...ownSession.user, roles: undefined } } : ownSession];
		} });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.update");
		isOldService = false;
		await hubStage.press("screen.update button.button-retry");
		await hubStage.find(".tile");
		assertEqual(hubService.asked("restore-session").length, 2, "how often the service was asked");
	},

	async "the setup of the rig is there before anybody signs in, and is kept with its stamp"(hubStage) {
		const hubService = createService({ "restore-session": signedOut, "setup-read": () => ["setup-data", { stamp: "one", setup: { footLine: "House of Lamps", side: "left", privacyLink: "https://lamps.example.org/privacy" } }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("screen.login screen-foot", ["House of Lamps"]);
		assertEqual(hubStage.findAll("screen.login screen-foot a").map((footLink) => footLink.getAttribute("href")), ["https://lamps.example.org/privacy"], "the way to the policy before sign-in");
		assertEqual(hubService.asked("setup-read"), [{ stamp: null }], "what the rig was asked");
		assertEqual(keptSetup(), { footLine: "House of Lamps", side: "left", privacyLink: "https://lamps.example.org/privacy", stamp: "one" }, "what the browser keeps");
	},

	async "a setup that is the same is not sent again, and stays"(hubStage) {
		const hubService = createService({ "restore-session": signedOut, "setup-read": () => ["setup-data", { stamp: "one" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.setup": JSON.stringify({ footLine: "House of Lamps", stamp: "one" }) } });
		await hubStage.showTexts("screen.login screen-foot", ["House of Lamps"]);
		await hubStage.until(() => hubService.asked("setup-read").length === 1, "the rig asked for the setup");
		await new Promise((resolve) => setTimeout(resolve, 50));
		assertEqual([hubService.asked("setup-read"), keptSetup(), hubStage.texts("screen.login screen-foot")], [[{ stamp: "one" }], { footLine: "House of Lamps", stamp: "one" }, ["House of Lamps"]], "the setup");
	},

	async "a rig that cannot read its setup leaves the last one, and is asked again with the next connection"(hubStage) {
		const setupAnswers = [["notify-error", { message: "setup-read", detail: "the rig could not answer" }], ["setup-data", { stamp: "two", setup: { footLine: "House of Glass" } }]];
		const hubService = createService({ "setup-read": () => setupAnswers.shift() });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.setup": JSON.stringify({ footLine: "House of Lamps", stamp: "one" }) } });
		await hubStage.showTexts("screen.index screen-foot", ["House of Lamps"]);
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.press("net-line.connection button.button-retry");
		await hubStage.showTexts("screen.index screen-foot", ["House of Glass"]);
	},

	async "figures: each stands on the Dashboard under its panel, written by its unit, with its level in words"(hubStage) {
		const hubService = createService({ "dashboard-read": () => panelsAnswer() });
		await hubStage.open(hubService.openOptions);
		await hubStage.find(PANEL_NAMES);
		assertEqual(hubStage.findAll("index-list panel-head b").map(wordsOf), ["panel-sessions", "panel-disk", "panel-pending", "Lamps Lit"], "the names of the panels");
		assertEqual(hubStage.findAll("index-list board-panel dt").map(wordsOf), ["figure-sessions-sessions-running", "figure-sessions-sessions-unclosed", "volume-workspace figure-disk-used", "Attic Volume Free", "Burning For", "Keeper"], "the names of the figures");
		const keeperNode = hubStage.findAll("board-panel[data-panel=lamps] view-block[data-kind=record] dd")[0], sizeOf = (shownNode) => parseFloat(hubStage.frameWindow.getComputedStyle(shownNode).fontSize);
		assertEqual([keeperNode?.textContent, sizeOf(keeperNode) < sizeOf(hubStage.findAll("board-panel[data-panel=lamps] view-block[data-kind=figures] dd")[0])], ["Bert", true], "a fact in words is no figure, and its letters are smaller");
		assertEqual(hubStage.texts("index-list board-panel dd:not(.note)"), ["1.2K", "3", "960 GB", "0 byte", "2 hr 2 min", "Bert"], "the values");
		assertEqual(hubStage.findAll("index-list board-panel dd.note").map(wordsOf), ["level-warn", "level-bad 96%"], "what is said below a value");
		const inkOf = (nodePath) => hubStage.frameWindow.getComputedStyle(hubStage.findAll(nodePath)[0]).color;
		assertEqual(hubStage.findAll("dd.note > [data-i=warn] > [data-t]").length, 2, "the levels that have a picture beside their words");
		assertEqual(new Set([inkOf("[data-state=warn] > .note > [data-i]"), inkOf("[data-state=bad] > .note > [data-i]"), inkOf("[data-state=bad] > .note")]).size, 3, "the colours of a level");
		const titleNode = hubStage.findAll("part-place > index-header > [data-t=figures]")[0];
		titleNode.closest("part-place").style.inlineSize = "300px";
		assertEqual(titleNode.getClientRects()[0].height < 2 * parseFloat(hubStage.frameWindow.getComputedStyle(titleNode).fontSize), true, "the title of the figures stands on one line where it is narrow");
		assertEqual(hubStage.findAll("index-list panel-state").map((stateNode) => [stateNode.className, wordsOf(stateNode)]), [["panel-empty", "s-none-pending"]], "a panel with nothing to count, in the words of the Hub");
		await hubStage.press("index-list board-panel[data-panel=sessions] panel-head > button");
		await hubStage.find("index-menu button[data-arg=sessions][aria-pressed=true]");
	},

	async "figures: numbers are compact, with their exact values in the hints"(hubStage) {
		const tokensPanel = { name: "tokens", label: "Tokens Of The Sessions", words: "", figures: [
			figureRow("running", "Running Sessions Tokens", "179106192"),
			figureRow("running-sessions", "Running Sessions Counted", "1200"),
			figureRow("running-average", "Average Per Running Session", "179106192"),
			figureRow("finished-today", "Finished Today Tokens", "3383843740"),
			figureRow("finished-today-sessions", "Finished Today Sessions Counted", "2100"),
			figureRow("finished-today-average", "Average Per Finished Session", "161135416"),
			figureRow("not-whole", "Sessions Not Whole", "1500")
		] };
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([tokensPanel]) }).openOptions);
		await hubStage.find("index-list board-panel[data-panel=tokens]");
		assertEqual(hubStage.texts("board-panel[data-panel=tokens] dd"), ["179M", "1.2K", "179M", "3.38B", "2.1K", "161M", "1.5K"], "the compact decimal values");
		assertEqual(hubStage.findAll("board-panel[data-panel=tokens] dd [title]").map((tokenNode) => tokenNode.title), ["179,106,192", "1,200", "179,106,192", "3,383,843,740", "2,100", "161,135,416", "1,500"], "the exact value in each number hint");
	},

	async "health: what is not well stands above the figures, the worst first, with its value and its way"(hubStage) {
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer() }).openOptions);
		await hubStage.find(ALARM_TILES);
		assertEqual(hubStage.findAll(ALARM_TILES).map((tileNode) => [tileNode.dataset.arg, tileNode.dataset.i, wordsOf(tileNode.querySelector("b")), tileNode.querySelector("[data-t^=level-]").dataset.t]), [["disk", "danger", "volume-workspace figure-disk-used", "level-bad"], ["sessions", "warn", "figure-sessions-sessions-unclosed", "level-warn"]], "what is not well");
		assertEqual(hubStage.findAll(ALARM_TILES)[0].textContent.includes("960 GB"), true, "the value by its unit");
		assertEqual(hubStage.texts("[data-menu-key='index-mode/home:home'] menu-value"), ["2"], "the number in the menu");
		assertEqual(hubStage.findAll("[data-t=s-all-well]").length, 0, "said to be well");
		await hubStage.press(`${ALARM_TILES}[data-arg=disk]`);
		await hubStage.until(() => hubStage.frameWindow.document.activeElement?.closest("board-panel")?.dataset.panel === "disk", "the panel of the disk is reached");
	},

	async "health: a panel the person hid is shown again from what is not well, once they say so"(hubStage) {
		await hubStage.open({ ...createService({ "dashboard-read": () => panelsAnswer() }).openOptions, keptValues: { "portal.panels": JSON.stringify({ order: ["lamps", "disk"], hidden: ["disk"] }) } });
		await hubStage.press(`${ALARM_TILES}[data-arg=disk]`);
		await hubStage.find("modal-screen [data-t=q-bring-panel]");
		assertEqual([hubStage.findAll("modal-screen [data-t=panel-disk]").length, panelNames(hubStage)], [1, ["lamps", "sessions", "pending"]], "the panel is named, and nothing is shown before the answer");
		await hubStage.press("modal-screen button.button-bring-panel");
		await hubStage.until(() => hubStage.frameWindow.document.activeElement?.closest("board-panel")?.dataset.panel === "disk", "the panel of the disk is reached");
		assertEqual([panelNames(hubStage), JSON.parse(localStorage.getItem("portal.panels")).hidden], [["lamps", "disk", "sessions", "pending"], []], "it stands in its place, and the browser keeps it");
	},
	async "health: a service that stopped is said in words, above the figures and in its panel"(hubStage) {
		const servicesPanel = { name: "services", label: "Services", words: "", figures: [figureRow("schedule-thread", "Schedule Thread", "stopped", { unit: "", level: "bad" }), figureRow("comms-reader", "Messages Reader", "runs", { unit: "", level: "ok" }), figureRow("starts-held", "Starts Held", "no-end", { unit: "" })] };
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([servicesPanel]) }).openOptions);
		await hubStage.until(() => hubStage.findAll(ALARM_TILES).length === 1, "the alarm of the service");
		assertEqual(hubStage.findAll(`${ALARM_TILES} [data-t]`).map((wordNode) => wordNode.dataset.t), ["figure-services-schedule-thread", "level-bad", "value-stopped", "panel-services"], "the words of the alarm");
		assertEqual(hubStage.findAll("panel-board [data-t^='value-']").map((wordNode) => wordNode.dataset.t), ["value-stopped", "value-runs", "value-no-end"], "the words of the panel");
	},

	async "health: a service that stopped is started from its panel, and nobody else is offered it"(hubStage) {
		let threadState = "stopped";
		const servicesPanel = () => ({ name: "services", label: "Services", words: "", figures: [figureRow("schedule-thread", "Schedule Thread", threadState, { unit: "", level: threadState === "runs" ? "ok" : "bad" }), figureRow("comms-reader", "Messages Reader", "not-started", { unit: "" }), figureRow("starts-held", "Starts Held", "no-end", { unit: "" })] });
		const hubService = createService({ "dashboard-read": () => panelsAnswer([servicesPanel()]), "service-start": () => { threadState = "runs"; return ["service-state", { service: "schedule-thread", state: "started" }]; } });
		await hubStage.open(hubService.openOptions);
		await hubStage.press("panel-board button.button-start-service");
		assertEqual(hubStage.findAll("form-row [data-t^='figure-services-']").map((wordNode) => wordNode.dataset.t), ["figure-services-schedule-thread", "figure-services-comms-reader"], "the services offered");
		await hubStage.confirmBox("start-service");
		await hubStage.until(() => hubService.asked("service-start").length === 1, "the start");
		assertEqual(hubService.asked("service-start")[0].service, "schedule-thread", "the service started");
		await hubStage.until(() => hubStage.findAll(ALARM_TILES).length === 0, "the panels are read again");
		const { user: ownUser } = createSession();
		hubService.push("notify-user", { user: { ...ownUser, offers: ownUser.offers.filter((commandName) => commandName !== "service-start") } });
		await hubStage.press("index-list button.button-reload");
		await hubStage.absent("panel-board button.button-start-service");
	},

	async "health: a rig with nothing wrong says so, and one with nothing judged says nothing"(hubStage) {
		let diskLevel = "bad";
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([{ name: "disk", label: "Disk Space", words: "", figures: [figureRow("workspace-used", "Workspace Volume Used", "61", { unit: "bytes", level: diskLevel })] }]) }).openOptions);
		await hubStage.find(ALARM_TILES);
		diskLevel = "ok";
		await hubStage.press("index-list button.button-reload");
		await hubStage.find("index-list part-place [data-t=s-all-well]");
		assertEqual([hubStage.findAll(ALARM_TILES).length, hubStage.findAll("[data-menu-key='index-mode/home:home'] menu-value").length], [0, 0], "the alarm is gone, from the menu too");
		diskLevel = "";
		await hubStage.press("index-list button.button-reload");
		await hubStage.absent("[data-t=s-all-well]");
	},

	async "figures: a panel with a chart draws it by member, with the others as one, and no buttons to change its look"(hubStage) {
		const trendPanel = { name: "token-trend", label: "Tokens By Day And Member", words: "", figures: [], chart: { measure: { kind: "number", addsUp: "always" }, eachLasts: "day", isLastUnfinished: true, moments: ["2026-05-01", "2026-05-02"], sources: [{ id: "keeper-lamps", name: "keeper-lamps", values: [900, 300] }, { id: "-", name: "", values: [500, 0] }], leftOut: { sources: { count: 4, values: [200, 100] } } } };
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([...PANEL_ROWS, trendPanel]) }).openOptions);
		const chartNode = await hubStage.find("index-list board-panel[data-panel=token-trend] chart-body");
		assertEqual(wordsOf(hubStage.findAll("board-panel[data-panel=token-trend] panel-head b")[0]), "panel-token-trend", "the name of the panel");
		assertEqual([...chartNode.querySelectorAll("chart-legend li:not(.legend-heads)")].map((legendNode) => ["keeper-lamps", "–"].find((sourceName) => legendNode.textContent.includes(sourceName)) ?? "rest"), ["keeper-lamps", "–", "rest"], "who is named");
		assertEqual([hubStage.findAll("board-panel[data-panel=token-trend] chart-ways button").length, hubStage.findAll("board-panel[data-panel=token-trend] panel-state").length], [0, 0], "no buttons, and no word that it is empty");
	},

	async "figures: what has a limit is drawn as a gauge above the other figures, and its true share stands past 100 too"(hubStage) {
		const machinePanel = { name: "machine", label: "The Machine", words: "", figures: [figureRow("load-1", "Load One Minute", "17.50", { unit: "", level: "warn", share: 175, limit: 10, warnFrom: 10, badFrom: 20 }), figureRow("processors", "Processors Online", "10"), figureRow("memory-used", "Memory In Use", "4000000000", { unit: "bytes", level: "ok", share: 50, limit: 8000000000, warnFrom: 7200000000, badFrom: 7760000000 })] };
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([...PANEL_ROWS, machinePanel]) }).openOptions);
		await hubStage.find("index-list board-panel[data-panel=machine] gauge-list.bars gauge-item");
		assertEqual(hubStage.findAll("board-panel[data-panel=machine] gauge-name").map(wordsOf), ["figure-machine-load-1", "figure-machine-memory-used"], "the names of the gauges");
		assertEqual(hubStage.texts("board-panel[data-panel=machine] gauge-value"), ["17.510", "4 GB8 GB"], "each value with its limit");
		assertEqual(hubStage.texts("board-panel[data-panel=machine] gauge-share"), ["175%", "50%"], "the shares");
		assertEqual(hubStage.findAll("board-panel[data-panel=machine] gauge-item").map((gaugeNode) => gaugeNode.dataset.state), ["check-warning", "check-well"], "the levels");
		assertEqual(hubStage.findAll("board-panel[data-panel=machine] dt").map(wordsOf), ["figure-machine-processors"], "the figures with no limit");
		assertEqual(hubStage.findAll("board-panel[data-panel=sessions] gauge-list, board-panel[data-panel=pending] gauge-list").length, 0, "a panel with no limit has no gauge");
	},

	async "figures: the sessions with the most tokens are a ranked list, with the others as one"(hubStage) {
		const topPanel = { name: "top-sessions", label: "Top Sessions By Tokens", words: "", figures: [figureRow("top-1", "Night watch+", "4000", { share: 40 }), figureRow("top-2", "s-hall", "3000", { share: 30 }), figureRow("rest", "Other Sessions Tokens", "3000", { share: 30 }), figureRow("rest-sessions", "Other Sessions Counted", "7")] };
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([...PANEL_ROWS, topPanel]) }).openOptions);
		await hubStage.find("index-list board-panel[data-panel=top-sessions] ranked-row");
		assertEqual(hubStage.texts("board-panel[data-panel=top-sessions] ranked-row > b"), ["4K", "3K", "3K"], "the compact token figures, the greatest first and the others last");
		assertEqual(hubStage.findAll("board-panel[data-panel=top-sessions] ranked-row > b [title]").map((tokenNode) => tokenNode.title), ["4,000", "3,000", "3,000"], "the exact counts in the token hints");
		assertEqual(["Night watch+", "s-hall", "7"].map((wantedText, rowIndex) => hubStage.findAll("board-panel[data-panel=top-sessions] ranked-row")[rowIndex].textContent.includes(wantedText)), [true, true, true], "the names, and how many the others are");
		assertEqual(hubStage.findAll("board-panel[data-panel=top-sessions] dt, board-panel[data-panel=sessions] ranked-row").length, 0, "no figure stands twice, and no other panel is ranked");
	},

	async "figures: with five sessions or fewer the ranked list has no others, and with none the panel says so"(hubStage) {
		const topPanel = (panelFigures) => ({ name: "top-sessions", label: "Top Sessions By Tokens", words: "No session has used any", figures: panelFigures });
		await hubStage.open(createService({ "dashboard-read": () => panelsAnswer([topPanel([figureRow("top-1", "s-hall", "3000", { share: 100 })]), { ...topPanel([]), name: "top-lamps" }]) }).openOptions);
		await hubStage.find("index-list board-panel[data-panel=top-sessions] ranked-row");
		assertEqual([hubStage.findAll("board-panel[data-panel=top-sessions] ranked-row").length, hubStage.findAll("board-panel[data-panel=top-lamps] ranked-list").length], [1, 0], "the rows, and no list where nothing is counted");
	},

	async "figures: who may not read them is not made to ask, and a role without them takes them away"(hubStage) {
		const clientService = createService({ "dashboard-read": () => panelsAnswer(), "restore-session": () => ["session-data", createSession({ type: "tier-client" })] });
		await hubStage.open(clientService.openOptions);
		await hubStage.find("index-list > index-header");
		assertEqual([clientService.asked("dashboard-read").length, hubStage.findAll("panel-board").length], [0, 0], "a client");
		const hubService = createService({ "dashboard-read": () => panelsAnswer() });
		await hubStage.open(hubService.openOptions);
		await hubStage.find(PANEL_NAMES);
		hubService.push("notify-user", { user: createSession({}, { role: "tier-client:product-lamps" }).user });
		await hubStage.absent("panel-board");
		assertEqual(hubService.asked("dashboard-read").length, 1, "how often they were asked for");
	},

	async "chart view: numbers are compact in its head and legend"(hubStage) {
		const chartData = { moments: ["2026-12-01", "2026-12-02"], sources: [
			{ id: "magic-devops", name: "magic-devops", values: [200000000, 272101672] },
			{ id: "magic-coordinator", name: "magic-coordinator", values: [3000000000, 3843811412] },
			{ id: "magic-architect", name: "magic-architect", values: [700000000, 638485424] }
		] };
		const hubService = createService({ "chart-read": (askedChart) => chartAnswer(askedChart, chartData) });
		const chartHash = (askedRecord) => `#chart:${encodeURIComponent(JSON.stringify({ chart: "token-trend", askedFor: askedRecord }))}`;
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api${chartHash({ measure: "tokens" })}` });
		await hubStage.find("screen.document chart-body");
		assertEqual(hubStage.texts("screen.document chart-head b"), ["8.65B"], "the compact chart total");
		assertEqual(hubStage.texts("screen.document chart-legend li:not(.legend-heads) b"), ["6.84B", "1.34B", "472M"], "the compact legend totals");
		assertEqual(hubStage.findAll("screen.document chart-head b [title], screen.document chart-legend b [title]").map((tokenNode) => tokenNode.title), ["8,654,398,508", "6,843,811,412", "1,338,485,424", "472,101,672"], "the exact chart totals in the hints");
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api${chartHash({ measure: "runs" })}` });
		await hubStage.find("screen.document chart-body");
		assertEqual(hubStage.texts("screen.document chart-head b"), ["8.65B"], "the same compact total for the runs measure");
	},

	async "chart view: that of the Dashboard opens with its controls and its table, and a setting asks the service anew"(hubStage) {
		const hubService = createService({
			"dashboard-read": () => panelsAnswer([...PANEL_ROWS, trendPanel()]),
			"chart-read": (askedChart) => {
				const { joined: joinedNames = [] } = askedChart.askedFor;
				return joinedNames.length === 0 ? chartAnswer(askedChart) : joinedNames.length === 2 ? chartAnswer(askedChart, { sources: [{ id: "keeper-lamps / night-watch", name: "keeper-lamps / night-watch", values: [900, 300] }] }) : ["notify-error", { message: "chart-read", detail: "The hall is dark" }];
			}
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.press("board-panel[data-panel=token-trend] panel-head > button");
		const chartNode = await hubStage.find("screen.document chart-body");
		assertEqual(hubService.asked("chart-read"), [{ chart: "token-trend", askedFor: {} }], "what is asked first");
		assertEqual(wordsOf(await hubStage.find("screen.document header-body b")), "chart-token-trend", "the name of the view");
		assertEqual([hubStage.findAll("screen.document chart-ask chart-dimension").length, hubStage.findAll("screen.document chart-ways button").length > 1, hubStage.findAll("screen.document table tbody tr").length > 1], [2, true, true], "the fields of the runs, the ways to look and the table");
		assertEqual(hubStage.findAll("screen.document chart-dimension [data-t^=chart-by-]").map((labelNode) => labelNode.dataset.t), ["chart-by-member", "chart-by-routine"], "their names in words of the Hub");
		assertEqual(["chart-tokens", "runs"].map((wordName) => hubStage.findAll(`screen.document chart-ask [data-t=${wordName}]`).length > 0), [true, true], "what may be counted, in words of the Hub");
		await hubStage.press("screen.document chart-dimension:nth-of-type(2) > :last-child input");
		await hubStage.until(() => chartNode.textContent.includes("night-watch"), "the figures of the new setting");
		assertEqual(hubService.asked("chart-read")[1], { chart: "token-trend", askedFor: { joined: ["member", "routine"] } }, "what the setting asks");
		assertEqual(await hubStage.find("screen.document chart-body") === chartNode, true, "the chart stands");
		await hubStage.press("screen.document chart-dimension:nth-of-type(1) > :last-child input");
		await hubStage.until(() => hubStage.findAll("screen.document")[0].textContent.includes("The hall is dark"), "why there are no newer figures");
		assertEqual([chartNode.textContent.includes("night-watch"), hubStage.findAll("screen.document chart-dimension:nth-of-type(1) > :last-child input").length], [true, 1], "the last figures and the controls stay");
	},
	async "chart view: its address opens it with its settings, and follows them"(hubStage) {
		const hubService = createService({ "chart-read": chartAnswer }), chartHash = (askedRecord) => `#chart:${encodeURIComponent(JSON.stringify({ chart: "token-trend", askedFor: askedRecord }))}`;
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api${chartHash({ joined: ["routine"] })}` });
		await hubStage.find("screen.document chart-body");
		assertEqual(hubService.asked("chart-read"), [{ chart: "token-trend", askedFor: { joined: ["routine"] } }], "what the address asks");
		await hubStage.press("screen.document chart-dimension:nth-of-type(1) > :last-child input");
		await hubStage.until(() => hubService.asked("chart-read").length === 2, "the changed setting");
		assertEqual(hubStage.frameWindow.location.hash, chartHash(hubService.asked("chart-read")[1].askedFor), "the address of the page");
		assertEqual(hubStage.entryKeys("chart"), ["open-tab:charts/token-trend"], "what its menu offers");
		await hubStage.press("screen.document .button-close");
		await hubStage.find("screen.index");
	},
	async "chart view: a text that names no chart, and a chart the service does not give, open nothing"(hubStage) {
		const refusedService = createService({ "chart-read": () => ["notify-error", { message: "chart-read", detail: "no such chart" }] });
		await hubStage.open({ ...refusedService.openOptions, addressTail: "?api=/api#chart:gold" });
		await hubStage.find("[data-t=s-unknown]");
		assertEqual(refusedService.asked("chart-read").length, 0, "a text that is none is not asked for");
		hubStage.frameWindow.location.hash = `#chart:${encodeURIComponent(JSON.stringify({ chart: "gold", askedFor: {} }))}`;
		await hubStage.until(() => refusedService.asked("chart-read").length === 1, "the question");
		await hubStage.find("[data-t=s-unknown]");
	},
	async "chart view: a role that may not ask for a chart sees it on the Dashboard alone"(hubStage) {
		const hubService = createService({ "dashboard-read": () => panelsAnswer([...PANEL_ROWS, trendPanel()]), "restore-session": () => { const sessionData = createSession({ type: "tier-admin" }); return ["session-data", { ...sessionData, user: { ...sessionData.user, offers: sessionData.user.offers.filter((offerName) => offerName !== "chart-read") } }]; } });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("board-panel[data-panel=token-trend] chart-body");
		assertEqual(hubStage.findAll("board-panel[data-panel=token-trend] panel-head > button").length, 0, "no way to its own view");
	},
	async "figures: a person hides and moves the panels, and the browser keeps it"(hubStage) {
		const hubService = createService({ "dashboard-read": () => panelsAnswer() });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.panels": JSON.stringify({ order: ["lamps", "disk"], hidden: ["disk"] }) } });
		await hubStage.find(PANEL_NAMES);
		assertEqual(panelNames(hubStage), ["lamps", "sessions", "pending"], "as the person left them, a new one last");
		await hubStage.press("index-list button.button-arrange");
		await hubStage.find("panel-board.arranging");
		await hubStage.press("board-panel[data-panel=disk] panel-bar > button.button-hide");
		await hubStage.press("board-panel[data-panel=lamps] panel-bar > button.button-move-later");
		await hubStage.press("index-list button.button-arrange[aria-pressed=true]");
		await hubStage.absent("panel-board.arranging");
		assertEqual(panelNames(hubStage), ["disk", "lamps", "sessions", "pending"], "after the change");
		assertEqual(JSON.parse(localStorage.getItem("portal.panels")), { order: ["disk", "lamps", "sessions", "pending"], hidden: [] }, "what the browser keeps");
	},

	async "figures: they are read again while the Dashboard is on screen, and only a panel that changed is drawn anew"(hubStage) {
		const timedBodies = [], rareBodies = [];
		let runningCount = "1200";
		const hubService = createService({ "dashboard-read": () => panelsAnswer(PANEL_ROWS.map((panelRow) => panelRow.name === "sessions" ? { ...panelRow, figures: [figureRow("sessions-running", "Sessions Running", runningCount)] } : panelRow)) });
		const { prepareWindow } = hubService.openOptions;
		await hubStage.open({ ...hubService.openOptions, prepareWindow(frameWindow) {
			prepareWindow(frameWindow);
			const pageTimeout = frameWindow.setTimeout.bind(frameWindow);
			frameWindow.setTimeout = (timedBody, waitTime, ...bodyWords) => waitTime === 30000 ? timedBodies.push(timedBody) : waitTime === 300000 ? rareBodies.push(timedBody) : pageTimeout(timedBody, waitTime, ...bodyWords);
			Object.defineProperty(frameWindow.document, "hidden", { get: () => frameWindow.isPutAway === true });
		} });
		await hubStage.until(() => timedBodies.length === 1, "the next read planned");
		const diskNode = await hubStage.find("board-panel[data-panel=disk]");
		runningCount = "7";
		timedBodies.shift()();
		await hubStage.until(() => hubStage.texts("board-panel[data-panel=sessions] dd")[0] === "7", "the new figure");
		assertEqual(hubStage.findAll("board-panel[data-panel=disk]")[0] === diskNode, true, "a panel with the same figures stays");
		await hubStage.until(() => timedBodies.length === 1, "the read after it planned");
		hubStage.frameWindow.isPutAway = true;
		timedBodies.shift()();
		assertEqual([hubService.asked("dashboard-read").length, timedBodies.length], [2, 0], "a page put away reads nothing");
		hubStage.frameWindow.isPutAway = false;
		hubStage.frameWindow.document.dispatchEvent(new hubStage.frameWindow.Event("visibilitychange"));
		await hubStage.until(() => timedBodies.length === 1 && hubService.asked("dashboard-read").length === 3, "a read as the page comes back");
		await pressMode(hubStage, "sessions");
		timedBodies.shift()();
		assertEqual([hubService.asked("dashboard-read").length, timedBodies.length], [3, 0], "another list reads none so soon");
		rareBodies.pop()();
		await hubStage.until(() => hubService.asked("dashboard-read").length === 4 && rareBodies.length > 0, "a rare read, for the number of alarms in the menu");
	},

	async "figures: those that could not be read are said, and the last ones stay"(hubStage) {
		let isBroken = true;
		const hubService = createService({ "dashboard-read": () => isBroken ? ["notify-error", { message: "dashboard-read", detail: "The hall is dark" }] : panelsAnswer() });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("rig-notice p:has(+ p[data-t=s-panels-fault]), rig-notice p[data-t=s-panels-fault] + p", ["The hall is dark"]);
		assertEqual(hubStage.findAll("panel-board, modal-screen").length, 0, "no empty board, and no box over the page");
		isBroken = false;
		await pressMode(hubStage, "sessions");
		await pressMode(hubStage, "home");
		await hubStage.find(PANEL_NAMES);
		await hubStage.absent("rig-notice");
		isBroken = true;
		await hubStage.press("index-list part-place button.button-reload");
		await hubStage.find("rig-notice p[data-t=s-panels-fault]");
		assertEqual(panelNames(hubStage), ["sessions", "disk", "pending", "lamps"], "the last figures");
	},

	async "the tasks of the rig stand in their lines, the newest first, and a line with none is there too"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "tasks");
		await hubStage.showTexts("index-list > *", ["build3", "/build/twoschedule", "Build oneada", "Build allbert,  3", "deploy0", ""]);
		assertEqual(hubStage.findAll("index-list button.tile span[data-t]").map((wordNode) => wordNode.dataset.t), ["exit-status"], "the word before the number, in the language of the person");
		assertEqual(hubStage.findAll("index-list button.tile i").map((stateNode) => stateNode.dataset.state), ["queued", "running", "failed"], "the states");
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [{ ...TASK_ROWS[1], state: "done", status: 0 }, { ...TASK_ROWS[2], state: "running" }, { id: "task-0", line: "build", asked: "2026-12-26T10:00:04Z", state: "waiting" }], gone: ["task-1"] });
		await hubStage.showTexts("index-list > *", ["build3", "task-0", "/build/twoschedule", "Build oneada,  0", "deploy0", ""]);
		assertEqual(hubStage.findAll("index-list button.tile i").map((stateNode) => stateNode.dataset.state), ["queued", "running", "done"], "the states after the change");
		assertEqual(hubService.asked("tasks-read").length, 1, "how often the tasks were asked for");
	},

	async "who may not read the tasks is not made to ask, and a tier that is lowered takes them away"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "tasks");
		await hubStage.find("index-list button.tile");
		hubService.push("notify-user", { user: createSession({ type: "tier-client" }).user });
		await hubStage.absent("index-menu button[data-arg=tasks]");
		await hubStage.absent('index-list button.tile[data-arg^="tasks/"]');
		assertEqual(hubService.asked("tasks-read").length, 1, "how often the tasks were asked for");
		hubService.push("notify-user", { user: createSession({ type: "tier-admin" }).user });
		await pressMode(hubStage, "tasks");
		await hubStage.find('index-list button.tile[data-arg^="tasks/"]');
	},

	async "older tasks come a page at a time, and one on screen is read again after a lost connection"(hubStage) {
		const readPage = ({ before: olderThan, tasks: namedTasks }) => ["task-items", { lines: TASK_LINES, tasks: olderThan ? [TASK_ROWS[0]] : TASK_ROWS.filter((taskRow) => taskRow.id !== "task-1" || namedTasks === "task-1"), next: olderThan ? null : "task-2" }];
		const hubService = createService({ "tasks-read": readPage, "task-output": readOutput });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "tasks");
		await hubStage.showTexts("index-list button.tile b", ["/build/two", "Build one"]);
		// a line may hold more than was read, so it is not said to be empty
		await hubStage.showTexts("index-list index-header > small:not([data-t])", ["2+", ""]);
		await hubStage.absent("index-list [data-t=s-empty]");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.showTexts("index-list button.tile b", ["/build/two", "Build one", "Build all"]);
		await hubStage.absent("index-list button.button-show-more");
		await hubStage.showTexts("index-list index-header > small:not([data-t])", ["3", "0"]);
		await hubStage.find("index-list [data-t=s-empty]");
		assertEqual(hubService.asked("tasks-read").map(({ before: olderThan }) => olderThan ?? null), [null, "task-2"], "the pages asked for");
		await openTask(hubStage, "task-1");
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		hubService.isReachable = true;
		await hubStage.until(() => hubService.asked("tasks-read").length === 3, "the tasks read anew");
		assertEqual(hubService.asked("tasks-read").at(-1).tasks, "task-1", "the task on screen is named");
		await hubStage.find("screen.task header-body i[data-state=failed]");
	},

	async "the output of a task grows, and a piece for another place is dropped"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks, "task-output": readOutput });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "tw"]);
		hubService.push("notify-task-text", { task: "task-1", position: 6, text: "other", next: 11, isMore: true });
		hubService.push("notify-task-text", { task: "task-2", position: 0, text: "again", next: 5, isMore: true });
		hubService.push("notify-task-text", { task: "task-2", position: 6, text: "o\n<b>three</b>\n", next: 22, isMore: false });
		await hubStage.showTexts(OUTPUT_LINES, ["one", "two", "<b>three</b>"]);
		await hubStage.press("screen.task header-side button.button-close");
		await hubStage.find("screen.index");
		assertEqual(hubService.asked("task-output").map(({ task, position }) => [task, position]), [["task-2", 0]], "an output that ended is not given up again");
	},

	async "a task that is left is followed no more, and goes on from where it was"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks, "task-output": readOutput });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "tw"]);
		await hubStage.press("screen.task header-side button.button-close");
		await hubStage.until(() => hubService.asked("task-output").length === 2, "the end of the following");
		await openTask(hubStage, "task-2");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "tw"]);
		await hubStage.until(() => hubService.asked("task-output").length === 3, "the second opening");
		assertEqual(hubService.asked("task-output").map(({ task, position }) => [task ?? null, position ?? null]), [["task-2", 0], [null, null], ["task-2", 6]], "what was asked");
	},

	async "after a lost connection the output goes on from its position, with nothing twice"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks, "task-output": ({ task, position }) => (position === 6 ? ["task-text", { task, position, text: "o\nlate", next: 12, isMore: false }] : readOutput({ task, position })) });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "tw"]);
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		hubService.isReachable = true;
		await hubStage.showTexts(OUTPUT_LINES, ["one", "two", "late"]);
		assertEqual(hubService.asked("task-output").filter(({ task }) => task).map(({ position }) => position), [0, 6], "the positions asked for");
		assertEqual(hubService.asked("tasks-read").length, 2, "the tasks are read anew");
	},

	async "a box over a task stays through a lost connection, and the output goes on behind it"(hubStage) {
		const hubService = createService({ "tasks-read": readTasks, "task-output": ({ task, position }) => (position === 6 ? ["task-text", { task, position, text: "o", next: 7, isMore: false }] : readOutput({ task, position })) });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "tw"]);
		await hubStage.pressEntry("task/stop:tasks/task-2");
		await hubStage.find("modal-screen button.button-stop");
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.until(() => hubService.asked("task-output").length === 2, "the ask after the connection");
		await hubStage.press("modal-screen form-commands button.button-cancel");
		await hubStage.showTexts(OUTPUT_LINES, ["one", "two"]);
	},

	async "a long output keeps its last lines and says that its beginning is left out"(hubStage) {
		const longText = Array.from({ length: 2100 }, (_, lineNumber) => `line ${lineNumber}\n`).join("");
		const hubService = createService({ "tasks-read": readTasks, "task-output": ({ task, position }) => ["task-text", { task, position, text: longText, next: longText.length, isMore: false }] });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-1");
		await hubStage.until(() => hubStage.texts(OUTPUT_LINES).at(-1) === "line 2099", "the last line");
		assertEqual([hubStage.texts(OUTPUT_LINES)[0], hubStage.findAll("screen.task .log > [data-t=s-cut-start]").length], ["line 100", 1], "the first line kept, and the word above it");
	},

	async "a phone that is turned keeps the end of the output in view, and the place of a person who scrolled up"(hubStage) {
		const longText = Array.from({ length: 200 }, (_, lineNumber) => `line ${lineNumber} ${"word ".repeat(20)}\n`).join("");
		const hubService = createService({ "tasks-read": readTasks, "task-output": ({ task, position }) => ["task-text", { task, position, text: longText, next: longText.length, isMore: true }] });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		const logView = await hubStage.find("screen.task .log"), hubFrame = document.querySelector("iframe");
		const isAtEnd = () => logView.scrollHeight - logView.scrollTop - logView.clientHeight < 2;
		await hubStage.until(() => hubStage.texts(OUTPUT_LINES).length === 200 && isAtEnd(), "the end of the output");
		const fullWidth = logView.clientWidth;
		// narrower, so the lines wrap and the text grows: WebKit keeps the end by itself where only the height changes
		hubFrame.style.width = "390px";
		await hubStage.until(() => logView.clientWidth < fullWidth && isAtEnd(), "the end after the turn");
		logView.scrollTop = 100;
		await new Promise((resolve) => { logView.addEventListener("scroll", resolve, { once: true }); });
		hubFrame.style.width = "";
		await hubStage.until(() => logView.clientWidth === fullWidth, "the full width");
		hubService.push("notify-task-text", { task: "task-2", position: longText.length, text: "more\n", next: longText.length + 5, isMore: true });
		await hubStage.until(() => hubStage.texts(OUTPUT_LINES).at(-1) === "more", "the new line");
		assertEqual(logView.scrollTop, 100, "the place of a person who reads above");
	},

	async "an admin stops a task, and a refusal is shown in the words of the rig"(hubStage) {
		let isRefused = true;
		const hubService = createService({ "tasks-read": readTasks, "task-output": readOutput, "task-stop": ({ task }) => (isRefused ? ["notify-error", { message: "refused", detail: "the task has ended" }] : ["task-item", { ...TASK_ROWS[1], id: task, state: "stopped" }]), "restore-session": () => ["session-data", createSession({ type: "tier-admin" })] });
		await hubStage.open(hubService.openOptions);
		await openTask(hubStage, "task-2");
		assertEqual(hubStage.entryKeys("task"), ["open-tab:tasks/task-2", "stop:tasks/task-2"], "what an admin may do with a task at work");
		await hubStage.pressEntry("task/stop:tasks/task-2");
		await hubStage.press("modal-screen button.button-stop");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("the task has ended")), "the refusal");
		isRefused = false;
		await hubStage.confirmBox("stop");
		assertEqual(hubService.asked("task-stop").map(({ task }) => task), ["task-2", "task-2"], "what was stopped");
		await hubStage.press("screen.task header-side button.button-close");
		await openTask(hubStage, "task-1");
		assertEqual(hubStage.entryKeys("task"), ["open-tab:tasks/task-1"], "a task that ended, with an action the Hub does not know");
	},

	async "tasks that cannot be read are told, and the rest of the Hub stays"(hubStage) {
		const hubService = createService({ "tasks-read": () => ["notify-error", { message: "failed", detail: "the rig could not answer" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("index-list rig-notice p:last-child", ["the rig could not answer"]);
		await hubStage.absent("modal-screen");
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?", "Lamps", "Mend the lamp", "Count the lamps"]);
	},

	async "the lists of the wire become the lists of the screens"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?", "Lamps", "Mend the lamp", "Count the lamps"]);
		assertEqual(hubService.openedSocket.socketUrl, `${location.origin.replace("http", "ws")}/api`, "the address of the service");
		assertEqual(hubStage.repeatedBodies.length, 0, "nothing made up runs on a live rig");
		await pressMode(hubStage, "groups");
		await hubStage.showTexts("index-list > *", ["Home2", "Mend the lampBertAt the hall", "Count the lampsBertsince ten", "7", "1", "Lamps0", "", "1", "1", "Team1", "Mend the lampBertAt the hall", "1"]);
		await pressMode(hubStage, "people");
		await hubStage.showTexts("index-list > *", ["Team1", "Ada", "Lamps1", "Ada", "Home1", "Bert"]);
		assertEqual(hubStage.findAll("index-list button.tile [data-t]").map((wordNode) => wordNode.dataset.t), ["tier-owner", "tier-client", "kind-member"], "what each person is there, in words");
		await hubStage.findEntry("account/logout");
		await hubStage.showTexts("[data-menu=account] pane-block > *", ["Ada", "ada@example.org"]);
	},

	async "a session that was launched and never began says so in place of empty cards"(hubStage) {
		const startingModel = createSession();
		startingModel.status = [{ device: "s1", state: "starting", started: "2026-12-22 09:10 +0200" }, { device: "s2", state: "running" }];
		const hubService = createService({ "restore-session": () => ["session-data", startingModel], "try-manage": ({ device: sessionId }) => ["management-start", { device: sessionId, steps: [], said: [] }] });
		const shownCards = () => hubStage.findAll("screen.session .card h2").filter((headNode) => headNode.getClientRects().length > 0).map((headNode) => headNode.dataset.t);
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api#manage:s1" });
		await hubStage.until(() => hubStage.findAll("screen.session [data-t=s-unstarted]").some((wordNode) => wordNode.getClientRects().length > 0), "the word of a session that never began");
		assertEqual([shownCards(), hubStage.findAll("screen.session .card time").length], [["participants"], 1], "the cards with a head, and the moment of the launch");
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api#manage:s2" });
		await hubStage.until(() => shownCards().join() === "participants,checklist,transcript", "the cards of a session that runs");
		assertEqual(hubStage.findAll("screen.session [data-t=s-unstarted]").some((wordNode) => wordNode.getClientRects().length > 0), false, "the word on a session that runs");
		startingModel.status[0].member = "";
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api#manage:s1" });
		await hubStage.until(() => hubStage.findAll("screen.session [data-t=s-unstarted]").some((wordNode) => wordNode.getClientRects().length > 0) && !shownCards().length, "no card of participants where there is none");
	},

	async "a change that is pushed shows, and only at what it names"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await hubStage.showTexts(TILE_NAMES, ["Mend the lamp", "Count the lamps"]);
		const [firstTile] = hubStage.findAll("index-list button.tile");
		hubService.push("notify-status", { device: "s2", state: "paused", chapter: "At the office" });
		await hubStage.showTexts("index-list button.tile:nth-of-type(2) > *", ["Count the lamps", "Bert", "At the office", ""]);
		assertEqual(hubStage.findAll("index-list button.tile .state").map((stateNode) => stateNode.dataset.state), ["running", "paused"], "states");
		assertEqual(hubStage.findAll("index-list button.tile")[0] === firstTile, true, "the row that did not change");
		hubService.push("notify-link-add", { link: { group: "team", device: "s3", name: "Buy lamps", member: "Bert" } });
		await hubStage.showTexts(TILE_NAMES, ["Mend the lamp", "Count the lamps", "Buy lamps"]);
		hubService.push("notify-link-del", { link: { group: "team", device: "s3" } });
		await hubStage.showTexts(TILE_NAMES, ["Mend the lamp", "Count the lamps"]);
		await pressMode(hubStage, "people");
		hubService.push("notify-member-add", { member: { group: "work:home", account: "cleo", name: "Cleo", kind: "member", tier: "" } });
		await hubStage.showTexts(TILE_NAMES, ["Ada", "Ada", "Bert", "Cleo"]);
		hubService.push("notify-member-del", { member: { group: "work:home", account: "bert" } });
		await hubStage.showTexts(TILE_NAMES, ["Ada", "Ada", "Cleo"]);
		hubService.push("notify-inbox", { inbox: [] });
		await pressMode(hubStage, "questions");
		await hubStage.showTexts(TILE_NAMES, []);
		hubService.push("notify-groups", { groups: [{ id: "team", name: "The team", kind: "organisation" }] });
		await pressMode(hubStage, "groups");
		await hubStage.showTexts("index-list index-header > span", ["The team"]);
		hubService.push("notify-other", {});
	},

	async "an opened session is asked for, and asked again when it changes"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find("[data-menu=session]");
		assertEqual(hubStage.entryKeys("session"), ["open:sessions/s1", "open-tab:sessions/s1", "message:s1", "pause:s1/pause", "join:s1", "stop:sessions/s1", "kill:s1", "node:groups/team", "node:groups/work:home"], "no command the service does not offer");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.showTexts("screen.session .steps li", ["Look at s1"]);
		await hubStage.showTexts("screen.session .said", ["BertI begin"]);
		hubService.push("notify-status", { device: "s1", state: "running", chapter: "Later" });
		await hubStage.until(() => hubService.asked("try-manage").length === 2, "the second request");
		await hubStage.type("input[name=say]", "Go on");
		await hubStage.press("screen.session button.send");
		await hubStage.until(() => hubStage.findAll("input[name=say]")[0].value === "", "the empty line");
		assertEqual(hubService.asked("execute-action"), [{ action: "message", device: "s1", text: "Go on" }], "the message");
		await hubStage.press("screen.session header-side button.button-close");
		hubService.push("notify-status", { device: "s1", state: "running", chapter: "Later yet" });
		await hubStage.showTexts("index-list button.tile:first-of-type span:nth-of-type(2)", ["Later yet"]);
		assertEqual(hubService.asked("try-manage").length, 2, "a closed session is not asked for");
	},

	async "a session is spoken to, paused, resumed and stopped from its menu"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/message:s1");
		await hubStage.type("modal-screen textarea", "Light the hall");
		await hubStage.confirmBox("send");
		await hubStage.pressEntry("session/pause:s1/pause");
		await hubStage.until(() => hubService.asked("execute-action").length === 2, "the pause");
		hubService.push("notify-status", { device: "s1", state: "paused", pause: "held" });
		await hubStage.pressEntry("session/resume:s1/resume");
		await hubStage.pressEntry("session/stop:sessions/s1");
		await hubStage.find("modal-screen form-review");
		assertEqual(hubService.asked("execute-action").length, 3, "a stop is asked about first");
		await hubStage.confirmBox("stop");
		assertEqual(hubService.asked("execute-action"), [{ action: "message", device: "s1", text: "Light the hall" }, { action: "pause", device: "s1" }, { action: "resume", device: "s1" }, { action: "stop", device: "s1" }], "the acts");
	},

	async "a session that is paused, or is about to be, says why it cannot be paused, and can be resumed"(hubStage) {
		const hubService = createService(), pauseEntry = () => hubStage.findAll('[data-menu-key="session/pause:s1/pause"]')[0], resumeEntries = () => hubStage.entryKeys("session").filter((entryKey) => entryKey.startsWith("resume")).length;
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		assertEqual([pauseEntry().querySelectorAll("menu-refusal").length, resumeEntries()], [0, 0], "one that goes on");
		for (const [pauseState, sessionState] of [["asked", "running"], ["held", "paused"]]) {
			hubService.push("notify-status", { device: "s1", state: sessionState, pause: pauseState });
			await hubStage.until(() => pauseEntry()?.querySelector(`menu-refusal [data-t=s-pause-${pauseState}]`), pauseState);
			assertEqual([pauseEntry().getAttribute("aria-disabled"), resumeEntries()], ["true", 1], pauseState);
			pauseEntry().click();
		}
		assertEqual(hubService.asked("execute-action"), [], "a refused entry does nothing");
	},

	async "a session is started for a member, and opens"(hubStage) {
		const hubService = createService({ "execute-action": () => {
			hubService.push("notify-link-add", { link: { group: "work:home", device: "s9", name: "Light the hall", member: "Bert" } });
			return ["action-done", { action: "launch", device: "s9" }];
		} });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("index-list");
		await hubStage.pressEntry("index-mode/launch");
		await pickOption(hubStage, "members", "Bert");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall");
		await hubStage.confirmBox("launch");
		await hubStage.showTexts("screen.session .steps li", ["Look at s9"]);
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "coworking", member: "Bert", also: "", goal: "Light the hall", name: "" }], "the start");
	},

	async "several members are started together, and the session gets its name"(hubStage) {
		const signedSession = createSession(), hubService = createService({ "restore-session": () => ["session-data", { ...signedSession, members: [...signedSession.members, { group: "work:home", account: "member:Cleo", name: "Cleo", kind: "member", tier: "" }] }], "execute-action": () => ["notify-error", { message: "refused", detail: "Cleo is on vacation" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("index-list");
		await hubStage.pressEntry("index-mode/launch");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall");
		await hubStage.press("modal-screen button.button-launch");
		assertEqual(hubService.asked("execute-action"), [], "nobody is picked, so nothing is asked");
		await pickOption(hubStage, "members", "Bert");
		await pickOption(hubStage, "members", "Cleo");
		await hubStage.type("modal-screen input[type=text]", "The hall");
		await hubStage.press("modal-screen button.button-launch");
		await hubStage.until(() => hubStage.texts("modal-screen form-message")[0] === "Cleo is on vacation", "the reason, with the form still filled");
		assertEqual(hubStage.findAll("modal-screen input[type=checkbox]:checked").map((boxNode) => boxNode.value), ["Bert", "Cleo"], "who was picked");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "coworking", member: "Bert", also: "Cleo", goal: "Light the hall", name: "The hall" }], "the start");
	},

	async "each kind of a start asks for what it needs"(hubStage) {
		const hubService = createService({ "execute-action": () => ["action-done", { action: "launch", device: "s1" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("index-list");
		const shownFields = () => hubStage.findAll("modal-screen form-row").filter((rowNode) => rowNode.getClientRects().length).map((rowNode) => rowNode.querySelector("label").className.replace("label-", ""));
		for (const [kindName, fieldNames, fillFields, goalText] of [
			["standalone", ["start-kind", "member", "goal", "session-name"], async () => { await hubStage.type(`${fieldRow("member")} select`, "Bert"); await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall"); }, "Light the hall"],
			["work-duty", ["start-kind", "duty-of", "duty-scope", "session-name"], () => hubStage.type(`${fieldRow("duty-of")} select`, "Bert"), ""],
			["free", ["start-kind", "prompt-to", "goal", "session-name"], async () => { await hubStage.type(`${fieldRow("prompt-to")} select`, "Bert"); await hubStage.type(`${fieldRow("goal")} textarea`, "Say hello"); }, "Say hello"]
		]) {
			await hubStage.pressEntry("index-mode/launch");
			assertEqual(shownFields(), ["start-kind", "members", "goal", "session-name"], "the first kind");
			await pickOption(hubStage, "start-kind", kindName);
			assertEqual(shownFields(), fieldNames, kindName);
			await fillFields();
			await hubStage.confirmBox("launch");
			await hubStage.find("screen.session");
			assertEqual(hubService.asked("execute-action").at(-1), { action: "launch", kind: kindName, member: "Bert", also: "", goal: goalText, name: "" }, `the start of ${kindName}`);
		}
	},

	async "a prompt to nobody starts a plain agent, and the page says what became of it"(hubStage) {
		const hubService = createService({ "execute-action": () => ["action-done", { action: "launch", device: "" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("index-list");
		await hubStage.pressEntry("index-mode/launch");
		await pickOption(hubStage, "start-kind", "free");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Count the lamps");
		await hubStage.press("modal-screen button.button-launch");
		await hubStage.find("modal-screen view-text[data-t=s-agent-started]");
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "free", member: "", also: "", goal: "Count the lamps", name: "" }], "the start");
		assertEqual(hubStage.findAll("screen.session").length, 0, "no session opens");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "a session whose watcher is gone says so, and gets it back"(hubStage) {
		const hubService = createService({ "execute-action": () => {
			hubService.push("notify-status", { device: "s1", state: "running", control: "" });
			return ["action-done", { action: "control", device: "s1", outcome: "started" }];
		} });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find("[data-menu=session]");
		assertEqual(hubStage.entryKeys("session").includes("watch-again:s1"), false, "a session that is watched");
		hubService.push("notify-status", { device: "s1", state: "running", control: "gone" });
		await hubStage.until(() => hubStage.entryKeys("session").includes("watch-again:s1"), "the entry");
		assertEqual(hubStage.findAll("[data-t=s-watch-gone]").length, 1, "the fact");
		await hubStage.pressEntry("session/watch-again:s1");
		await hubStage.find("[data-t=s-watch-started]");
		assertEqual(hubService.asked("execute-action"), [{ action: "control", device: "s1" }], "the call");
		await hubStage.until(() => !hubStage.entryKeys("session").includes("watch-again:s1"), "no entry any more");
	},

	async "a session started, and not in the list yet, leaves the list open"(hubStage) {
		await hubStage.open(createService({ "execute-action": () => ["action-done", { action: "launch", device: "s9" }] }).openOptions);
		await pressMode(hubStage, "sessions");
		await hubStage.pressEntry("index-mode/launch");
		await pickOption(hubStage, "members", "Bert");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall");
		await hubStage.press("modal-screen button.button-launch");
		await new Promise((endWait) => setTimeout(endWait, 5000));
		await hubStage.absent("modal-screen");
		assertEqual(hubStage.findAll("index-list button.tile").length > 0, true, "the list");
		assertEqual(hubStage.texts("[data-t=s-unknown]").length, 0, "a word of an unknown address");
	},

	async "a session is started by an admin of the team, and by nobody below"(hubStage) {
		for (const [tierName, isOffered] of [["tier-admin", true], ["tier-client", false]]) {
			await hubStage.open(createService({ "restore-session": () => ["session-data", createSession({ type: tierName })] }).openOptions);
			await hubStage.find("index-list");
			assertEqual(hubStage.entryKeys("index-mode").includes("launch"), isOffered, tierName);
		}
	},

	async "a contact without a tier for it gets no act on a session"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => ["session-data", createSession({ type: "tier-contact" })] }).openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		assertEqual(hubStage.entryKeys("session").filter((entryKey) => /^(message|pause|stop)/.test(entryKey)), [], "acts");
	},

	async "a refused session says why"(hubStage) {
		const hubService = createService({ "try-manage": () => ["notify-error", { message: "refused", detail: "Not yours" }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s2");
		await hubStage.pressEntry("session/open:sessions/s2");
		await closeRefusal(hubStage, "Not yours");
	},

	async "a question is answered with one of its answers, in the role chosen"(hubStage) {
		const hubService = createService({ "question-read": ({ question }) => ["question-answers", { question, form: "one", answers: [{ value: "1", word: "keep", label: "keep the lamp" }, { value: "2", word: "drop", label: "" }] }], "question-answer": ({ question }) => ["question-answered", { question }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "questions");
		await pressTile(hubStage, "questions/q1");
		assertEqual(hubStage.entryKeys("question"), ["node:sessions/s1", "answer:q1", "dismiss-question:q1"], "entries, with nobody else to pass it on to");
		await hubStage.pressEntry("question/answer:q1");
		await hubStage.showTexts("modal-screen select option", ["", "keep: keep the lamp", "drop"]);
		assertEqual(hubService.asked("question-answer"), [], "nothing is sent by opening the box");
		await hubStage.type("modal-screen select", "1");
		await hubStage.type("modal-screen textarea", "as before");
		await hubStage.confirmBox("send");
		assertEqual(hubService.asked("question-answer"), [{ question: "q1", answer: "1", comment: "as before" }], "the answer");
	},

	async "several answers go as one, and a question in words takes words"(hubStage) {
		const hubService = createService({ "question-read": ({ question }) => ["question-answers", question === "q1" ? { question, form: "many", answers: [{ value: "1", word: "keep", label: "" }, { value: "2", word: "drop", label: "" }] } : { question, form: "words", answers: [] }], "question-answer": ({ question }) => ["question-answered", { question }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "questions");
		await pressTile(hubStage, "questions/q1");
		await hubStage.pressEntry("question/answer:q1");
		await hubStage.press("modal-screen input[value='1']");
		await hubStage.press("modal-screen input[value='2']");
		await hubStage.confirmBox("send");
		await pressTile(hubStage, "questions/q2");
		await hubStage.pressEntry("question/answer:q2");
		await hubStage.type("modal-screen textarea", "The blue one");
		assertEqual(hubStage.findAll("modal-screen textarea").length, 1, "one field for words");
		await hubStage.confirmBox("send");
		assertEqual(hubService.asked("question-answer"), [{ question: "q1", answer: "1 2", comment: "" }, { question: "q2", answer: "The blue one", comment: "" }], "the answers");
	},

	async "a question that is out of date is dismissed, with a reason or with none"(hubStage) {
		const hubService = createService({ "question-dismiss": ({ question }) => ["question-dismissed", { question }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "questions");
		await pressTile(hubStage, "questions/q1");
		await hubStage.pressEntry("question/dismiss-question:q1");
		await hubStage.find("modal-screen view-text[data-t=q-dismiss-question]");
		assertEqual(hubStage.findAll("modal-screen textarea[required]").length, 0, "a reason is not asked for");
		assertEqual(hubService.asked("question-dismiss"), [], "nothing is sent by opening the box");
		await hubStage.type("modal-screen textarea", "Sold in May");
		await hubStage.confirmBox("dismiss-question");
		await hubStage.absent("modal-screen");
		await pressTile(hubStage, "questions/q2");
		await hubStage.pressEntry("question/dismiss-question:q2");
		await hubStage.confirmBox("dismiss-question");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("question-dismiss"), [{ question: "q1", reason: "Sold in May" }, { question: "q2", reason: "" }], "what is sent");
	},

	async "a question is passed on to another person, with a reason"(hubStage) {
		const signedSession = createSession(), contactRow = { group: "team", kind: "contact", tier: "tier-contact" };
		const hubService = createService({ "restore-session": () => ["session-data", { ...signedSession, members: [...signedSession.members, { ...contactRow, account: "cleo", name: "Cleo" }, { ...contactRow, account: "dora", name: "Dora", note: "suspended" }] }], "question-pass": ({ question }) => ["question-passed", { question }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "questions");
		await pressTile(hubStage, "questions/q1");
		await hubStage.pressEntry("question/pass-question:q1");
		await hubStage.find("modal-screen view-text[data-t=q-pass-question]");
		assertEqual(hubStage.findAll("modal-screen select option").map((personOption) => personOption.value), ["", "cleo"], "neither oneself, nor a member of the team, nor a suspended person");
		await hubStage.type("modal-screen select", "cleo");
		await hubStage.type("modal-screen textarea", "Runs the shop");
		assertEqual(hubService.asked("question-pass"), [], "nothing is sent by opening the box");
		await hubStage.confirmBox("pass-question");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("question-pass"), [{ question: "q1", person: "cleo", reason: "Runs the shop" }], "what is sent");
	},

	async "a question that is not the person’s to answer says why"(hubStage) {
		await hubStage.open(createService({ "question-read": () => ["notify-error", { message: "refused", detail: "Put to the owner" }] }).openOptions);
		await pressMode(hubStage, "questions");
		await pressTile(hubStage, "questions/q1");
		await hubStage.pressEntry("question/answer:q1");
		await closeRefusal(hubStage, "Put to the owner");
	},

	async "the board: the first state that holds something, its next page, and an item"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "dispatch");
		await hubStage.showTexts(TILE_NAMES, ["Buy lamps", "Sell lamps"]);
		await hubStage.showTexts("index-list button.tile:nth-of-type(1) > *", ["Buy lamps", "Bert", "2026-12-20", ""]);
		await hubStage.press("button.button-show-more");
		await hubStage.showTexts(TILE_NAMES, ["Buy lamps", "Sell lamps", "After i2"]);
		assertEqual(hubService.asked("dispatch-read"), [{ state: "running", after: "" }, { state: "pending", after: "" }, { state: "pending", after: "i2" }], "requests");
		await pressTile(hubStage, "board/i2");
		await hubStage.showTexts("[data-menu=item] menu-block > *", ["", "…", "…", "", "Buy lamps"]);
		await hubStage.showTexts("[data-menu=item] dt.menu-waits-for + dd", ["waits for i1"]);
		await pressTile(hubStage, "board/i3");
		await hubStage.showTexts("[data-menu=item] menu-block > *", ["", "…", "…", "", "Bert"]);
		await hubStage.showTexts("[data-menu=item] :is(dt.menu-review-by, dt.menu-blocked-by) + dd", ["Nobody", "gone-item"]);
		await pressTile(hubStage, "board/i1");
		await hubStage.showTexts("[data-menu=item] menu-block > *", ["", "…", "…", "", "Ada", "", "Bert", "", "Lamps"]);
		await hubStage.pressEntry("item/open:board/i1");
		await hubStage.showTexts("screen.document view-block", ["Text of i1"]);
		await hubStage.find("screen.document p[data-t=s-cut]");
		assertEqual(hubService.asked("dispatch-open"), [{ item: "i1" }], "the item asked for");
	},

	async "Workspaces: the workspace and its products come first with their sessions, and what is stuck and the people unfold"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "groups");
		const foldKeys = () => hubStage.findAll("index-list button.fold").map((foldNode) => [foldNode.querySelector("[data-t]").dataset.t, foldNode.dataset.arg]);
		await hubStage.until(() => foldKeys().length === 5, "the lines that unfold");
		assertEqual(foldKeys(), [["stuck", "work:home/stuck"], ["people", "work:home/people"], ["stuck", "product:lamps/stuck"], ["people", "product:lamps/people"], ["people", "team/people"]], "in each group what is stuck, then its people");
		assertEqual(hubStage.findAll("index-list [data-t=s-no-sessions]").length, 1, "a product with no session says so");
		assertEqual(hubService.asked("stuck-read").length, 1, "what is stuck is asked once an opening");
		await hubStage.press("button.fold[data-arg='product:lamps/stuck']");
		await hubStage.find("index-list button.tile[data-arg='stuck/session:s2']");
		await hubStage.press("button.fold[data-arg='product:lamps/people']");
		await hubStage.find("index-list button.tile[data-arg='people/ada']");
		await hubStage.press("button.fold[data-arg='product:lamps/people']");
		await hubStage.absent("index-list button.tile[data-arg='people/ada']");
		await hubStage.type("input[name=find]", "ada");
		await hubStage.find("index-list button.tile[data-arg='people/ada']");
		assertEqual(foldKeys(), [], "a search shows what it finds, with nothing to unfold");
	},

	async "Workspaces: an organisation with no session stands under People alone"(hubStage) {
		const ownSession = createSession();
		await hubStage.open(createService({ "restore-session": () => ["session-data", { ...ownSession, links: ownSession.links.filter((linkRow) => linkRow.group !== "team") }] }).openOptions);
		await pressMode(hubStage, "groups");
		await hubStage.showTexts("index-list index-header > span", ["Home", "Lamps"]);
		await pressMode(hubStage, "people");
		await hubStage.showTexts("index-list index-header > span", ["Team", "Lamps", "Home"]);
	},

	async "Workspaces: what is stuck is neither shown nor asked for where the role does not have that list"(hubStage) {
		const ownSession = createSession(), hubService = createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, lists: ownSession.user.lists.filter((listName) => listName !== "stuck") } }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "groups");
		await hubStage.find("button.fold[data-arg='work:home/people']");
		assertEqual([hubStage.findAll("button.fold:has([data-t=stuck])").length, hubService.asked("stuck-read")], [0, []], "nothing of it");
	},

	async "Dashboard: an empty block says what comes there, and offers the first step the person may take"(hubStage) {
		const emptySession = { ...createSession({ type: "tier-admin" }), inbox: [], links: [], status: [] }, leadWords = () => hubStage.findAll("index-list p > button").map((leadNode) => leadNode.getAttribute("mlt-click"));
		await hubStage.open(createService({ "restore-session": () => ["session-data", emptySession] }).openOptions);
		await hubStage.find("index-list p[data-t=s-inbox-none]");
		await hubStage.find("index-list p[data-t=s-running-none]");
		assertEqual(leadWords(), ["ask-team", "ask-launch", "ask-give-work"], "the first steps of an admin");
		await hubStage.type("input[name=find]", "zz");
		await hubStage.find("index-list p[data-t=s-find-nothing]");
		assertEqual([hubStage.findAll("index-list p[data-t$=-none]").length, hubStage.findAll("index-list index-header").length, leadWords()], [0, 0, ["clear-find"]], "a search that finds nothing says only that, and offers to clear it");
		const contactSession = createSession({ type: "tier-contact" });
		await hubStage.open(createService({ "parts-read": () => ["parts-data", { parts: [] }], "restore-session": () => ["session-data", { ...contactSession, inbox: [], links: [], status: [], user: { ...contactSession.user, offers: contactSession.user.offers.filter((commandWord) => commandWord !== "question-ask") } }] }).openOptions);
		await hubStage.find("index-list p[data-t=s-inbox-none]");
		assertEqual([hubStage.findAll("index-list p[data-t=s-running-none]").length, leadWords()], [0, []], "nothing is offered that the person may not do");
	},

	async "Dashboard: finished work that waits for a review is never called nothing, and leads to the Inbox"(hubStage) {
		const reviewSession = createSession();
		await hubStage.open(createService({ "restore-session": () => ["session-data", { ...reviewSession, inbox: reviewSession.inbox.slice(0, 1).map((inboxRow) => ({ ...inboxRow, id: `review:${inboxRow.device}` })) }] }).openOptions);
		await hubStage.press("index-list p > button[data-arg=questions]");
		await hubStage.find("index-menu button[data-arg=questions][aria-pressed=true]");
		await hubStage.find("index-list button.tile[data-arg^='questions/']");
		await pressMode(hubStage, "home");
		await hubStage.find("index-list p > button[data-arg=questions]");
		assertEqual(hubStage.findAll("index-list p[data-t=s-inbox-none]").length, 0, "not said");
	},

	async "a task opens in a new tab at an address of its own, also one that the first page does not hold"(hubStage) {
		const openedTabs = [], taskAnswers = { "tasks-read": ({ tasks: namedTasks }) => ["task-items", { lines: TASK_LINES, tasks: TASK_ROWS.filter((taskRow) => taskRow.id !== "task-1" || namedTasks === "task-1"), next: "task-2" }], "task-output": readOutput, "restore-session": () => ["session-data", createSession({ type: "tier-admin" })] };
		await hubStage.open(createService(taskAnswers).openOptions);
		await pressMode(hubStage, "tasks");
		await pressTile(hubStage, "tasks/task-2");
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return { opener: null }; };
		await hubStage.pressEntry("task/open-tab:tasks/task-2");
		assertEqual(openedTabs, [[`${location.origin}/index.html#task:task-2`, "_blank"]], "the new tab");
		await hubStage.open({ ...createService(taskAnswers).openOptions, addressTail: "?api=/api#task:task-1" });
		await hubStage.showTexts("screen.task header-body b", ["Build all"]);
		await hubStage.open({ ...createService({ ...taskAnswers, "task-output": () => readOutput({}) }).openOptions, addressTail: "?api=/api#task:task-9" });
		await hubStage.find("screen.unknown");
		await hubStage.absent("modal-screen");
		await hubStage.open({ ...createService({ ...taskAnswers, "restore-session": () => ["session-data", createSession({ type: "tier-contact" })] }).openOptions, addressTail: "?api=/api#task:task-1" });
		await hubStage.find("screen.unknown");
	},

	async "Inbox: an empty one says what comes there, and leads to What is stuck and to What I asked"(hubStage) {
		const emptySession = { ...createSession(), inbox: [] };
		await hubStage.open({ ...createService({ "restore-session": () => ["session-data", emptySession] }).openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.find("index-list p[data-t=s-inbox-none]");
		assertEqual(hubStage.findAll("index-list p > button").map((leadNode) => leadNode.dataset.arg), ["stuck", "asks"], "the ways on");
		await hubStage.press("index-list p > button[data-arg=stuck]");
		await hubStage.find("index-menu button[data-arg=stuck][aria-pressed=true]");
		await hubStage.open({ ...createService({ "restore-session": () => ["session-data", { ...emptySession, user: { ...emptySession.user, lists: ["home", "questions"], offers: emptySession.user.offers.filter((commandWord) => commandWord !== "asks-read") } }] }).openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.find("index-list p[data-t=s-inbox-none]");
		assertEqual(hubStage.findAll("index-list p > button").length, 0, "no way to a list the role does not have");
	},

	async "Inbox: an answer that is not read stands there and on the Dashboard, is counted, and goes once it is read"(hubStage) {
		const seenAsks = new Set(["a2"]), answeredAsk = (askId) => askItem(askId, "answered", { answer: "It is **done**.", answered: "2026-12-27 10:00 +0200", by: "Bert", isSeen: seenAsks.has(askId) });
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [] }], "asks-read": () => asksAnswer([answeredAsk("a3"), answeredAsk("a2"), askItem("a1", "open", { isSeen: false }), answeredAsk("a5"), answeredAsk("a6")]), "ask-seen": ({ ask: askId }) => { seenAsks.add(askId); return ["command-done", {}]; } });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("index-list button.tile[data-arg^='asks/'] b", ["Ask a3", "Ask a5", "Ask a6"]);
		assertEqual(hubStage.findAll("index-list p[data-t=s-inbox-none]").length, 0, "something waits");
		await hubStage.showTexts("[data-menu-key='index-mode/questions:questions'] menu-value", ["3"]);
		await pressMode(hubStage, "questions");
		await hubStage.showTexts("index-list button.tile[data-arg^='asks/'] b", ["Ask a3", "Ask a5", "Ask a6"]);
		await pressTile(hubStage, "asks/a3");
		await hubStage.find("[data-menu=ask] strong");
		assertEqual(hubService.asked("ask-seen"), [], "a look in passing keeps it");
		await hubStage.pressEntry("ask/answer-seen:a3");
		await hubStage.showTexts("index-list button.tile[data-arg^='asks/'] b", ["Ask a5", "Ask a6"]);
		await pressTile(hubStage, "asks/a5");
		await hubStage.pressEntry("ask/open:asks/a5");
		await hubStage.find("index-menu button[data-arg=asks][aria-pressed=true]");
		await hubStage.until(() => hubService.asked("ask-seen").length === 2, "opened in its list, it is read");
		assertEqual(hubService.asked("ask-seen"), [{ ask: "a3" }, { ask: "a5" }], "what was said to be read");
		await pressMode(hubStage, "questions");
		hubService.push("notify-ask-seen", { ask: "a6" });
		await hubStage.find("index-list p[data-t=s-inbox-none]");
	},

	async "Inbox: asks that could not be read are told on the Dashboard, and nothing is said to be empty"(hubStage) {
		const refusedAnswers = { "restore-session": () => ["session-data", { ...createSession(), inbox: [] }], "asks-read": () => ["notify-error", { message: "asks-read", detail: "the rig could not answer" }] };
		await hubStage.open(createService(refusedAnswers).openOptions);
		await hubStage.find("rig-notice [data-t=s-asks-fault]");
		await hubStage.absent("modal-screen");
		assertEqual(hubStage.findAll("index-list p[data-t=s-inbox-none]").length, 0, "not said");
		await pressMode(hubStage, "questions");
		await hubStage.find("rig-notice [data-t=s-asks-fault]");
		assertEqual(hubStage.findAll("index-list p[data-t=s-inbox-none]").length, 0, "not said in the Inbox either");
	},

	async "Inbox: a search that finds nothing does not say that nothing waits"(hubStage) {
		await hubStage.open({ ...createService().openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.type("input[name=find]", "zz");
		await hubStage.find("index-list p[data-t=s-find-nothing]");
		assertEqual(hubStage.findAll("index-list p[data-t=s-inbox-none]").length, 0, "not said");
	},

	async "what is stuck: the rows in the order of the service, with their lines, their moment and their number"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "stuck");
		await hubStage.until(() => hubStage.findAll(STUCK_TILES).length === STUCK_ITEMS.length, "the rows");
		const wordOf = (wordNode) => wordNode.dataset.t ?? wordNode.textContent, ofTiles = (readTile) => hubStage.findAll(STUCK_TILES).map(readTile);
		assertEqual(ofTiles((tileNode) => wordOf(tileNode.querySelector("b > span") ?? tileNode.querySelector("b"))), ["Count the lamps", "stuck-question", "Buy lamps", "Sell lamps", "Bert", "Cleo", "Which hall?"], "first lines");
		assertEqual(ofTiles((tileNode) => [...tileNode.querySelector(":scope > span").children].map(wordOf)), [["stuck-session", "Ada"], ["stuck-question", "waits-you"], ["stuck-review", "Cleo"], ["stuck-item"], ["stuck-run", "night-count"], ["stuck-run", "sweep"], ["stuck-question"]], "second lines");
		assertEqual(ofTiles((tileNode) => tileNode.querySelector("time")?.dateTime ?? ""), [new Date(1766700000000).toISOString(), "2026-11-05T08:00:00.000Z", "", "", "", "2026-12-20T07:00:00.000Z", ""], "moments");
		assertEqual(ofTiles((tileNode) => tileNode.querySelector("i.count:has([data-t=holds-up])")?.textContent.trim() ?? ""), ["3", "1", "", "", "", "", ""], "how much each holds up");
		assertEqual(ofTiles((tileNode) => tileNode.querySelector("i.state")?.dataset.state ?? ""), ["waiting", "", "", "", "failed", "failed", ""], "states");
		const [stateBox, countBox] = ["i.state", "i.count"].map((markSelector) => hubStage.findAll(STUCK_TILES)[0].querySelector(markSelector).getBoundingClientRect());
		assertEqual(stateBox.bottom <= countBox.top, true, "the state and the number stand apart");
		assertEqual(ofTiles((tileNode) => tileNode.querySelector(":scope > span").textContent).slice(0, 4), [", Ada", ", ", ", Cleo", ""], "the kind and whom it waits for stand apart");
		assertEqual(ofTiles((tileNode) => tileNode.dataset.i), ["session", "question", "record", "record", "task", "task", "question"], "pictures");
		assertEqual([hubStage.findAll("index-list index-header > span").map(wordOf), hubStage.texts("index-list index-header small")], [["stuck"], ["7"]], "the head");
		await pressTile(hubStage, "stuck/session:s2");
		await hubStage.showTexts("[data-menu=stuck] pane-block > *", ["Count the lamps", "Ada", ""]);
		for (const headingId of ["waits-for", "waits-since", "holds-up"]) {
			await hubStage.find(`[data-menu=stuck] .menu-facts dt.menu-${headingId} + dd`);
		}
		await hubStage.find("[data-menu=stuck] time");
		assertEqual(["Ada", "3", "Lamps"].filter((saidText) => !hubStage.texts("[data-menu=stuck]")[0].includes(saidText)), [], "whom it waits for, how much it holds up and its product");
		await pressTile(hubStage, "stuck/question:q1");
		await hubStage.until(() => hubStage.findAll("[data-menu=stuck] pane-block > b > [data-t=stuck-question]").length === 1, "a row with no name says its kind");
		await hubStage.type("input[name=find]", "sell");
		await hubStage.showTexts(`${STUCK_TILES} b`, ["Sell lamps"]);
	},

	async "what is stuck: the head says how many of all are shown where the service has more"(hubStage) {
		const manyItems = Array.from({ length: 50 }, (_, itemIndex) => stuckItem("item", `i${itemIndex}`, `Work ${itemIndex}`));
		await hubStage.open(createService({ "stuck-read": () => stuckAnswer(manyItems, true, { item: 70, run: 3 }) }).openOptions);
		await pressMode(hubStage, "stuck");
		await hubStage.showTexts("index-list index-header small", ["50 / 73"]);
	},

	async "what is stuck: it searches while the answer is on its way, and says that everything moves where nothing is stuck"(hubStage) {
		let giveAnswer = null;
		await hubStage.open(createService({ "stuck-read": () => new Promise((resolve) => { giveAnswer = resolve; }) }).openOptions);
		await pressMode(hubStage, "stuck");
		await hubStage.find("index-list p[data-t=s-searching]");
		assertEqual(hubStage.findAll("index-list [data-t=s-stuck-none]").length, 0, "not said while nothing is known");
		await hubStage.until(() => giveAnswer, "the list is asked for");
		giveAnswer(stuckAnswer([], false, {}));
		await hubStage.find("index-list p[data-t=s-stuck-none]");
		await hubStage.absent("index-list [data-t=s-searching]");
		await hubStage.showTexts("index-list index-header small", ["0"]);
	},

	async "what is stuck: each kind leads to where it is settled, by the entry and by a second press"(hubStage) {
		await hubStage.open(createService().openOptions);
		const stuckWays = [
			["question:q1", () => hubStage.find("index-list button.tile[data-arg=\"questions/q1\"][aria-pressed=true]")],
			["session:s2", () => hubStage.showTexts("screen.session header-body b", ["Count the lamps"])],
			["review:i1", () => hubStage.showTexts("screen.document view-block", ["Text of i1"])],
			["item:i2", () => hubStage.showTexts("screen.document view-block", ["Text of i2"])],
			["run:s1", () => hubStage.showTexts("screen.session header-body b", ["Mend the lamp"])],
			["question:gone-question", () => hubStage.showTexts("screen.session header-body b", ["Mend the lamp"])]
		];
		for (const [rowId, seeWay] of stuckWays) {
			for (const isByEntry of [true, false]) {
				await pressMode(hubStage, "stuck");
				await pressTile(hubStage, `stuck/${rowId}`);
				await hubStage.find(`index-list button.tile[data-arg="stuck/${rowId}"][aria-pressed=true]`);
				await (isByEntry ? hubStage.pressEntry(`stuck/open:stuck/${rowId}`) : pressTile(hubStage, `stuck/${rowId}`));
				await seeWay();
				if (!hubStage.findAll("screen.index").length) {
					await hubStage.press("screen header-side button.button-close");
				}
			}
		}
	},

	async "what is stuck: a row with no way has no entry to open, and a second press opens the pane"(hubStage) {
		await hubStage.open(withoutCommands("session-open", "dispatch-open").openOptions);
		await pressMode(hubStage, "stuck");
		for (const rowId of ["item:i2", "run:gone"]) {
			await pressTile(hubStage, `stuck/${rowId}`);
			await hubStage.find(`index-list button.tile[data-arg="stuck/${rowId}"][aria-pressed=true]`);
			await hubStage.find("[data-menu=stuck] pane-block");
			assertEqual(hubStage.entryKeys("stuck").filter((entryKey) => entryKey.startsWith("open")), [], rowId);
			await hubStage.press("context-screen > menu-head > button.button-close");
			await hubStage.absent(".-lt-open");
			await pressTile(hubStage, `stuck/${rowId}`);
			await hubStage.find(".-lt-open");
			assertEqual(hubStage.findAll("screen.index").length, 1, "the list stays");
		}
	},

	async "what is stuck: the list is asked once an opening, and again on coming back from what was opened"(hubStage) {
		const hubService = createService();
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "stuck" } });
		await hubStage.find(STUCK_TILES);
		await pressMode(hubStage, "stuck");
		await pressTile(hubStage, "stuck/session:s2");
		assertEqual(hubService.asked("stuck-read").length, 1, "once for the start with it open");
		await pressTile(hubStage, "stuck/session:s2");
		await hubStage.press("screen.session header-side button.button-close");
		await hubStage.find(STUCK_TILES);
		assertEqual(hubService.asked("stuck-read").length, 2, "once more on the way back");
		hubService.push("notify-user", { user: createSession().user });
		await hubStage.until(() => hubService.asked("stuck-read").length === 3, "once for a session that starts");
		await pressMode(hubStage, "home");
		await pressMode(hubStage, "stuck");
		await hubStage.find(STUCK_TILES);
		assertEqual(hubService.asked("stuck-read").length, 4, "once for a list opened anew");
	},

	async "what is stuck: the answer for a role left meanwhile is dropped"(hubStage) {
		const heldAnswers = [];
		await hubStage.open(createService({ "stuck-read": () => new Promise((resolve) => { heldAnswers.push(resolve); }) }).openOptions);
		await pressMode(hubStage, "stuck");
		await hubStage.until(() => heldAnswers.length === 1, "asked in the first role");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => heldAnswers.length === 2, "asked in the new role");
		heldAnswers[0](stuckAnswer([stuckItem("item", "old", "Of the role before")]));
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual([hubStage.findAll(STUCK_TILES).length, hubStage.findAll("index-list [data-t=s-searching]").length], [0, 1], "nothing of the role before");
		heldAnswers[1](stuckAnswer([stuckItem("item", "new", "Of this role")]));
		await hubStage.showTexts(`${STUCK_TILES} b`, ["Of this role"]);
	},

	async "what is stuck: a service that does not name the list shows none"(hubStage) {
		const ownSession = createSession(), hubService = createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, lists: ["home", "questions"] } }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "stuck" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		assertEqual(hubStage.findAll("index-menu button").map((modeNode) => modeNode.dataset.arg), ["home", "questions", "asks"], "the lists");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("stuck")), [], "no entry");
		assertEqual(hubService.asked("stuck-read"), [], "nothing asked");
	},

	async "what is stuck: a review that waits for the person says so"(hubStage) {
		await hubStage.open(createService({ "stuck-read": () => stuckAnswer([stuckItem("review", "i1", "Buy lamps", { waits: "ada" })]) }).openOptions);
		await pressMode(hubStage, "stuck");
		await hubStage.find(`${STUCK_TILES} span[data-t=waits-you]`);
	},

	async "what is stuck: a refusal shows its box"(hubStage) {
		await hubStage.open(createService({ "stuck-read": () => ["notify-error", { message: "stuck-read", detail: "no list" }] }).openOptions);
		await pressMode(hubStage, "stuck");
		await closeRefusal(hubStage, "no list");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		assertEqual(hubStage.findAll("index-list [data-t=s-stuck-none], index-list [data-t=s-searching]").length, 0, "no other word");
	},

	async "asks: the list stands after the runs, is asked for at the start and when it opens, and is never polled"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find(TILE_NAMES);
		const modeNames = hubStage.findAll("index-menu button").map((modeNode) => modeNode.dataset.arg);
		assertEqual([modeNames[modeNames.indexOf("runs") + 1], hubService.asked("asks-read").length], ["asks", 1], "its place, and asked once for the Inbox");
		await pressMode(hubStage, "asks");
		await hubStage.find(ASK_TILES);
		assertEqual([hubService.asked("asks-read"), hubStage.repeatedBodies.length], [[{}, {}], 0], "the requests");
		await pressMode(hubStage, "home");
		await pressMode(hubStage, "asks");
		await hubStage.until(() => hubService.asked("asks-read").length === 3, "asked again when it opens again");
	},

	async "asks: the answered, the open and the taken stand in groups that fold, and a row says its kind, when, and who answered"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Ask a3", "Ask a4", "Ask a1", "Ask a2"]);
		assertEqual(runGroups(hubStage), [["asks-answered", "true"], ["asks-open", "true"], ["asks-taken", "true"]], "the groups");
		assertEqual(hubStage.findAll(`${ASK_TILES} [data-t^=ask-kind-]`).map((kindNode) => kindNode.dataset.t), ["ask-kind-question", "ask-kind-give", "ask-kind-withdraw", "ask-kind-order"], "the kinds in words");
		assertEqual(hubStage.findAll(ASK_TILES).map((tileNode) => [tileNode.querySelectorAll("time").length, tileNode.querySelector("[data-t=answered-by]")?.parentNode.textContent.includes("Bert") ?? false]), [[2, true], [1, false], [1, false], [1, false]], "when asked, and who answered when");
		await hubStage.press("index-list button.fold[data-arg=open]");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Ask a3", "Ask a2"]);
		await hubStage.press("index-list button.fold[data-arg=open]");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Ask a3", "Ask a4", "Ask a1", "Ask a2"]);
		assertEqual(hubStage.findAll("index-list .button-show-more").length, 0, "no more to show");
		const askButton = hubStage.findAll("index-header [mlt-click=ask-team]")[0], askHead = askButton.closest("index-header"), [buttonBox, headBox] = [askButton, askHead].map((boxNode) => boxNode.getBoundingClientRect());
		assertEqual([askHead.querySelectorAll("small").length, hubStage.frameWindow.getComputedStyle(askButton, "::after").fontSize !== "0px", buttonBox.top - headBox.top > 2, headBox.bottom - buttonBox.bottom > 2], [0, true, true, true], "no mark of a count that is not there, its word beside its picture, and room above and below the button");
	},

	async "a search finds a word with or without its accents, and one that fits nothing is cleared where that is said"(hubStage) {
		let giveFinds = null;
		const accentSession = createSession();
		accentSession.links[0].name = "Réparer l’école";
		const hubService = createService({ "restore-session": () => ["session-data", accentSession], "knowledge-search": ({ query }) => query === "zzz" ? new Promise((takeAnswer) => { giveFinds = () => takeAnswer(["knowledge-found", { more: false, entries: [] }]); }) : ["knowledge-found", { more: true, entries: [{ source: "docs/lamps.md", section: "", snippet: "lamp" }] }],
			"talk-search": () => ["talk-found", { more: false, entries: [] }], "outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: false, entries: [] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "sessions" } });
		await hubStage.find("index-list button.tile[data-arg='sessions/s2']");
		const sessionNames = () => hubStage.texts("index-list button.tile[data-arg^='sessions/'] b"), allNames = sessionNames();
		for (const typedText of ["ecole", "ÉCOLE", "école rep"]) {
			await hubStage.type("input[name=find]", typedText);
			assertEqual(sessionNames(), ["Réparer l’école"], typedText);
		}
		await hubStage.until(() => hubStage.texts("index-list button[data-arg=documents]").length === 1 && [...hubStage.findAll("index-list index-header")].some((headNode) => headNode.querySelector("[data-t=documents]") && headNode.querySelector("small").textContent === "1+"), "more documents than are shown");
		// the finds of the words before stay until the new ones come
		await hubStage.type("input[name=find]", "zz");
		await hubStage.type("input[name=find]", "zzz");
		assertEqual([hubStage.findAll("index-list [data-t=s-searching]").length, hubStage.findAll("index-list [data-t=s-find-nothing]").length], [1, 0], "not said while the rig still looks");
		await hubStage.until(() => giveFinds !== null, "the search");
		giveFinds();
		await hubStage.find("index-list p[data-t=s-find-nothing]");
		assertEqual(hubStage.findAll("index-list > *").length, 2, "that alone, and the button");
		await hubStage.press("index-list button.button-clear-find");
		await hubStage.showTexts("index-list button.tile[data-arg^='sessions/'] b", allNames);
		assertEqual([hubStage.findAll("input[name=find]")[0].value, hubStage.findAll("index-list .button-clear-find").length], ["", 0], "the search is empty");
	},

	async "Dashboard: that a search found nothing stands above what the tools show there"(hubStage) {
		await hubStage.open(createService(BRINGING_PART).openOptions);
		await hubStage.find("index-list part-place");
		await hubStage.type("input[name=find]", "zz");
		await hubStage.find("index-list p[data-t=s-find-nothing]");
		assertEqual([...hubStage.findAll("index-list > *")].map((listNode) => listNode.dataset.t ?? listNode.localName), ["s-find-nothing", "p", "part-place", "part-place"], "the order: the Inbox of the tool, which did not answer, and its panel stand below");
	},

	async "a workspace chosen that has nothing in a list offers to show all of them"(hubStage) {
		await hubStage.open({ ...createService().openOptions, keptValues: { "portal.mode": "sessions" } });
		await hubStage.find("index-list button.tile[data-arg^='sessions/']");
		const allNames = hubStage.texts("index-list button.tile b");
		await pressMode(hubStage, "groups");
		const emptyGroup = [...hubStage.findAll("index-list index-header")].find((headNode) => headNode.nextElementSibling?.dataset.t === "s-no-sessions");
		await hubStage.press(`index-list button.button-group-focus[data-arg="${emptyGroup.querySelector(".button-group-focus").dataset.arg}"]`);
		await pressMode(hubStage, "sessions");
		await hubStage.find("index-list p[data-t=s-empty]");
		await hubStage.press("index-list p button.button-group-unfocus");
		await hubStage.showTexts("index-list button.tile b", allNames);
	},

	async "Dispatch says how many of the items of a state it shows"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "dispatch");
		const pendingCount = () => [...hubStage.findAll("index-list index-header")].find((headNode) => headNode.querySelector("[data-t=board-pending]"))?.querySelector("small").textContent;
		await hubStage.until(() => pendingCount() === "2 / 3", "two of three");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.until(() => pendingCount() === "3", "all of them");
	},

	async "asks: a group with no row starts closed"(hubStage) {
		await hubStage.open(createService({ "asks-read": () => asksAnswer([askItem("a1", "open")]) }).openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.find(ASK_TILES);
		assertEqual(runGroups(hubStage), [["asks-answered", "false"], ["asks-open", "true"], ["asks-taken", "false"]], "the groups");
		await hubStage.press("index-list button.fold[data-arg=taken]");
		await hubStage.find("index-list p[data-t=s-empty]");
	},

	async "asks: the menu of a row says the facts, then the words and the answer as Markdown, and lets a person ask on"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "asks");
		await pressTile(hubStage, "asks/a3");
		await hubStage.showTexts("[data-menu=ask] pane-block > b", ["Ask a3"]);
		assertEqual(hubStage.findAll("[data-menu=ask] .menu-facts dt[class*=menu-ask-]").map((headingNode) => headingNode.className.replace("menu-word menu-", "")), ["ask-kind", "ask-state", "ask-asked", "ask-answered", "ask-by", "ask-words", "ask-answer"], "the facts, the words, the answer");
		assertEqual(["ask-kind-question", "asks-answered"].map((textKey) => hubStage.findAll(`[data-menu=ask] [data-t=${textKey}]`).length), [1, 1], "the kind and the state in words");
		assertEqual([hubStage.findAll("[data-menu=ask] time").length, hubStage.texts("[data-menu=ask] view-block"), hubStage.texts("[data-menu=ask] view-block strong"), hubStage.entryKeys("ask")], [2, ["Words of a3", "It is done."], ["done"], ["ask-team"]], "moments, both texts and the entry");
		await pressTile(hubStage, "asks/a4");
		await hubStage.showTexts("[data-menu=ask] view-block", ["Words of a4"]);
		assertEqual(hubStage.findAll("[data-menu=ask] :is(.menu-ask-answer, .menu-ask-answered, .menu-ask-by)").length, 0, "nothing of an answer that is not there");
	},

	async "asks: a script tag and a very long word stay words, and at 380px nothing goes over the side"(hubStage) {
		const rawText = `<script>window.askRan = true</script> <img src=x onerror="window.askRan = true">\n\n${"w".repeat(400)}\n\n\`\`\`\n${"c".repeat(400)}\n\`\`\`\n\n| a | b |\n|---|---|\n| ${"t".repeat(200)} | 2 |`;
		await hubStage.open(createService({ "asks-read": () => asksAnswer([askItem("a1", "answered", { title: "n".repeat(300), text: rawText, answer: rawText, answered: "2026-12-27 10:00 +0200", by: "b".repeat(200) })], true) }).openOptions);
		hubStage.frameWindow.frameElement.style.width = "380px";
		try {
			await pressMode(hubStage, "asks");
			await pressTile(hubStage, "asks/a1");
			await hubStage.until(() => hubStage.findAll("[data-menu=ask] view-block").length === 2, "both texts");
			assertEqual([hubStage.frameWindow.askRan ?? false, hubStage.findAll("[data-menu=ask] :is(script, img)").length, hubStage.texts("[data-menu=ask] view-block").map((shownText) => shownText.includes("<script>"))], [false, 0, [true, true]], "never markup");
			const widerNodes = ["context-body", "index-list", "screen.index screen-body"].filter((nodeSelector) => { const [shownNode] = hubStage.findAll(nodeSelector); return shownNode.scrollWidth > shownNode.clientWidth; });
			const paneEdge = hubStage.findAll("context-body")[0].getBoundingClientRect().right;
			assertEqual([widerNodes, hubStage.findAll("[data-menu=ask] view-block").every((blockNode) => blockNode.getBoundingClientRect().right <= paneEdge)], [[], true], "what goes over the side");
			const lowTargets = hubStage.findAll("index-list button, [data-menu=ask] menu-block button").filter((buttonNode) => buttonNode.getBoundingClientRect().height < 2.4 * parseFloat(hubStage.frameWindow.getComputedStyle(buttonNode.parentNode).fontSize) - 0.5);
			assertEqual(lowTargets.map((buttonNode) => buttonNode.textContent.slice(0, 20) || buttonNode.dataset.t), [], "what is lower than 2.4em");
		} finally {
			hubStage.frameWindow.frameElement.style.width = "";
		}
	},

	async "asks: what the admins decide stands among them, with its outcome, and is taken back there"(hubStage) {
		const ownRequest = (requestId, kindName, outcomeName, requestData) => askItem(requestId, ["waiting", "open"].includes(outcomeName) ? "open" : "answered", { kind: kindName, outcome: outcomeName, isSeen: true, text: "", ...requestData });
		const hubService = createService({ "asks-read": () => ["asks", { items: [askItem("a1", "open")], more: false, requests: [
			ownRequest("feature-request:1", "feature", "waiting", { title: "Dim", text: "For the hall", asked: "2026-12-27T09:00:00Z" }), ownRequest("feature-request:2", "feature", "dismissed", { title: "Oil", asked: "2026-12-24T09:00:00Z", answered: "2026-12-25T09:00:00Z" }),
			ownRequest("feature-request:3", "feature", "given", { title: "Log", asked: "2026-12-23T09:00:00Z", answered: "2026-12-25T09:00:00Z" }), ownRequest("person-request:1", "person", "open", { title: "p9", asked: "2026-12-25T09:00:00Z", action: "person-drop", act: "" }),
			ownRequest("person-request:2", "person", "failed", { title: "Eve", asked: "2026-12-22T09:00:00Z", action: "person-save", act: "", answer: "the address is taken" })] }], "person-request-drop": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Oil", "Log", "Eve", "Dim", "Ask a1", "p9"]);
		assertEqual(hubStage.findAll(`${ASK_TILES} [data-t^=s-]`).map((wordNode) => wordNode.dataset.t), ["s-feature-dismissed", "s-feature-given", "s-person-failed"], "what came of those that are decided");
		await pressTile(hubStage, "asks/feature-request:1");
		await hubStage.find("[data-menu=ask] [data-t=ask-kind-feature]");
		await hubStage.find("[data-menu=ask] [data-t=s-feature-waiting]");
		assertEqual(hubStage.entryKeys("ask").filter((entryKey) => /withdraw|forget/.test(entryKey)), [], "a feature is not taken back");
		await pressTile(hubStage, "asks/person-request:2");
		await hubStage.find("[data-menu=ask] [data-t=s-wants-save]");
		await hubStage.find("[data-menu=ask] [data-t=s-person-failed]");
		await hubStage.pressEntry("ask/forget-request:person-request:2");
		await hubStage.until(() => hubService.asked("person-request-drop").length === 1, "it is taken off the list");
		await pressTile(hubStage, "asks/person-request:1");
		await hubStage.find("[data-menu=ask] [data-t=s-wants-drop]");
		await hubStage.pressEntry("ask/withdraw-request:person-request:1");
		await hubStage.confirmBox("withdraw-request");
		await hubStage.until(() => hubService.asked("person-request-drop").length === 2, "it is taken back");
		assertEqual(hubService.asked("person-request-drop"), [{ request: "person-request:2" }, { request: "person-request:1" }], "which ones");
	},

	async "asks: Show more names the last ask, and not a request that is older"(hubStage) {
		const hubService = createService({ "asks-read": ({ after: afterAsk }) => ["asks", { items: afterAsk ? [askItem("a0", "open")] : [askItem("a1", "open")], more: !afterAsk, ...!afterAsk && { requests: [askItem("feature-request:1", "open", { kind: "feature", outcome: "waiting", title: "Dim", asked: "2026-12-01T09:00:00Z" })] } }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Ask a1", "Dim"]);
		await hubStage.press("index-list button.button-show-more");
		await hubStage.until(() => hubService.asked("asks-read").length === 3, "the next page");
		assertEqual(hubService.asked("asks-read").at(-1), { after: "a1" }, "what it comes after");
	},

	async "asks: a new answer is told at once on every screen, and one press reads it"(hubStage) {
		let isAnswered = false;
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [] }], "asks-read": () => asksAnswer([askItem("a2", isAnswered ? "answered" : "open", { answer: isAnswered ? "It is **done**." : "", answered: isAnswered ? "2026-12-27 10:00 +0200" : "", by: "Bert", isSeen: false }), askItem("a1", "answered", { answer: "Known", isSeen: false })]), "ask-seen": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		hubService.push("notify-asks", {});
		await hubStage.until(() => hubService.asked("asks-read").length === 2, "they are read again");
		assertEqual(hubStage.findAll("net-line.answer").length, 0, "with no new answer nothing is said");
		isAnswered = true;
		hubService.push("notify-asks", {});
		await hubStage.showTexts("net-line.answer span", ["Ask a2"]);
		await hubStage.showTexts("[data-menu-key='index-mode/questions:questions'] menu-value", ["2"]);
		await hubStage.press("net-line.answer button");
		await hubStage.find("index-menu button[data-arg=asks][aria-pressed=true]");
		await hubStage.find("[data-menu=ask] strong");
		await hubStage.until(() => hubService.asked("ask-seen").length === 1, "it is read");
		assertEqual([hubService.asked("ask-seen"), hubStage.findAll("net-line.answer").length], [[{ ask: "a2" }], 0], "which one, and the line is gone");
	},

	async "asks: Show more asks for what comes after the last ask, and adds it"(hubStage) {
		const hubService = createService({ "asks-read": ({ after: afterAsk }) => afterAsk ? asksAnswer([askItem("a0", "taken")]) : asksAnswer(ASK_ITEMS, true) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Ask a3", "Ask a4", "Ask a1", "Ask a2", "Ask a0"]);
		await hubStage.absent("index-list .button-show-more");
		assertEqual(hubService.asked("asks-read"), [{}, {}, { after: "a1" }], "the requests: at the start, as the list opens, and for more");
	},

	async "asks: a refusal of the read shows its box, and the list says it did not answer"(hubStage) {
		await hubStage.open(createService({ "asks-read": () => ["notify-error", { message: "asks-read", detail: "no asks" }] }).openOptions);
		await pressMode(hubStage, "asks");
		await closeRefusal(hubStage, "no asks");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		assertEqual(hubStage.findAll("index-list :is([data-t=s-asks-none], [data-t=s-searching], button.fold)").length, 0, "no other word");
	},

	async "asks: nothing asked yet is said with one sentence and the button to ask"(hubStage) {
		await hubStage.open(createService({ "asks-read": () => asksAnswer([]) }).openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.find("index-list p[data-t=s-asks-none]");
		assertEqual([hubStage.findAll("index-list button.button-ask-team").length, hubStage.findAll("index-list button.fold").length], [1, 0], "one button, and no empty group");
		await hubStage.press("index-list button.button-ask-team");
		await hubStage.find("modal-screen textarea");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
	},

	async "asks: one who may not read them has no list, and one who may not ask is offered no asking"(hubStage) {
		const hubService = withoutCommands("asks-read", "question-ask");
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "asks" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		assertEqual([hubStage.findAll("index-menu button[data-arg=asks]").length, hubStage.entryKeys("index-mode").filter((entryKey) => /^ask(s|-team)/.test(entryKey)), hubService.asked("asks-read")], [0, [], []], "nothing of it");
		await hubStage.open(withoutCommands("question-ask").openOptions);
		await pressMode(hubStage, "asks");
		await pressTile(hubStage, "asks/a3");
		await hubStage.find("[data-menu=ask] pane-block");
		assertEqual([hubStage.entryKeys("ask"), hubStage.entryKeys("index-mode").includes("ask-team"), hubStage.findAll(".button-ask-team").length], [[], false, 0], "read, not asked");
	},

	async "asks: Ask the team sends the words, and the list opens with the new row"(hubStage) {
		const askedTexts = [];
		const hubService = createService({ "question-ask": ({ text }) => { askedTexts.unshift(askItem(`n${askedTexts.length}`, "open", { title: text })); return ["command-done", {}]; }, "asks-read": () => asksAnswer(askedTexts) });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/ask-team");
		await hubStage.type("modal-screen textarea", "Is the hall lit?");
		await hubStage.confirmBox("send");
		await hubStage.showTexts(`${ASK_TILES} b`, ["Is the hall lit?"]);
		await hubStage.find("index-menu button[data-arg=asks][aria-pressed=true]");
		assertEqual([hubService.asked("question-ask"), hubService.asked("asks-read").length], [[{ text: "Is the hall lit?" }], 2], "what was sent, and one read after that of the start");
		await hubStage.press("index-list button.fold[data-arg=open]");
		await hubStage.press("index-list button.button-ask-team");
		await hubStage.type("modal-screen textarea", "And the office?");
		await hubStage.confirmBox("send");
		await hubStage.showTexts(`${ASK_TILES} b`, ["And the office?", "Is the hall lit?"]);
		assertEqual(hubService.asked("asks-read").length, 3, "read again where the list is open already");
	},

	async "asks: a refused question stays in its box, with its words and the reason"(hubStage) {
		const hubService = createService({ "question-ask": () => ["notify-error", { message: "question-ask", detail: "the text is empty" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/ask-team");
		await hubStage.type("modal-screen textarea", "Kept words");
		await hubStage.press("modal-screen button.button-send");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("the text is empty")), "the refusal");
		assertEqual([hubStage.findAll("modal-screen textarea")[0].value, hubService.asked("asks-read")], ["Kept words", [{}]], "the words stay, and nothing is read after the start");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
	},

	async "who is on vacation is marked where work is given, and can still be picked"(hubStage) {
		const teamMembers = ["Bert", "Cleo"].map((memberName) => ({ group: "team", account: memberName, name: memberName, kind: "member", tier: "", offers: [] }));
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin", account: "bob", name: "Bob" }), members: teamMembers }], "dispatch-ask": () => ["command-done", {}],
			"schedule-read": () => scheduleAnswer(false, [{ member: "Bert", flag: "vacation", left: 7200 }, { member: "Cleo", flag: "overtime", left: 0 }]) });
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => hubService.asked("schedule-read").length === 1, "who is away, read at the start");
		await hubStage.find("index-list");
		await hubStage.pressEntry("index-mode/give-work");
		const memberSelect = await hubStage.find("modal-screen select");
		await hubStage.until(() => [...memberSelect.options].some((optionNode) => optionNode.label.includes("Vacation")), "the word of the vacation");
		assertEqual([...memberSelect.options].filter((optionNode) => optionNode.value).map((optionNode) => [optionNode.value, optionNode.label]), [["Bert", "Bert · Vacation"], ["Cleo", "Cleo"]], "the members");
		memberSelect.value = "Bert";
		await hubStage.type("modal-screen textarea", "Light the hall");
		await hubStage.press("modal-screen button.button-send");
		await hubStage.until(() => hubService.asked("dispatch-ask").length === 1, "the work asked for");
		assertEqual(hubService.asked("dispatch-ask")[0].member, "Bert", "who gets it");
		await hubStage.find("modal-screen [data-t=s-work-asked]");
		await hubStage.press("modal-screen button.main");
		await hubStage.absent("modal-screen");
	},

	async "asks: after work or an order is asked for, the person is told where it stands and the list is read again"(hubStage) {
		const hubService = createService({ "dispatch-ask": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/give-work");
		await hubStage.type("modal-screen textarea", "Light the hall");
		await hubStage.press("modal-screen button.button-send");
		const saidNode = await hubStage.find("modal-screen [data-t=s-work-asked]");
		assertEqual(hubStage.frameWindow.getComputedStyle(saidNode, "::after").content.includes("What I asked"), true, "where it stands");
		await hubStage.until(() => hubService.asked("asks-read").length === 2, "read after the work asked for");
		await hubStage.press("modal-screen button.main");
		await pressMode(hubStage, "dispatch");
		await pressTile(hubStage, "board/i1");
		await hubStage.pressEntry("item/work-order:i1");
		await hubStage.type("modal-screen textarea", "Sooner");
		await hubStage.press("modal-screen button.button-send");
		await hubStage.until(() => hubService.asked("asks-read").length === 3, "read after the order asked for");
		await hubStage.press("modal-screen button.main");
	},

	async "asks: a change of role drops the list, and an answer for a role left meanwhile is dropped"(hubStage) {
		const heldAnswers = [];
		await hubStage.open(createService({ "asks-read": () => new Promise((resolve) => { heldAnswers.push(resolve); }) }).openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.until(() => heldAnswers.length === 2, "asked at the start, and as the list opens");
		heldAnswers[1](asksAnswer([askItem("a1", "open", { title: "Of the first role" })]));
		await hubStage.showTexts(`${ASK_TILES} b`, ["Of the first role"]);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => heldAnswers.length === 3, "asked in the new role");
		await hubStage.find("index-list p[data-t=s-searching]");
		assertEqual(hubStage.findAll(ASK_TILES).length, 0, "nothing of the role before stays");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await hubStage.until(() => heldAnswers.length === 4, "asked back in the first role, once");
		heldAnswers[2](asksAnswer([askItem("a2", "open", { title: "Of the role left" })]));
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual([hubStage.findAll(ASK_TILES).length, hubStage.findAll("index-list [data-t=s-searching]").length], [0, 1], "the late answer");
		heldAnswers[3](asksAnswer([askItem("a3", "open", { title: "Of this role" })]));
		await hubStage.showTexts(`${ASK_TILES} b`, ["Of this role"]);
	},

	async "asks: a sign-out and a look as another person drop the list"(hubStage) {
		let isHeld = false;
		const hubService = createService({ "asks-read": () => isHeld ? new Promise(() => {}) : asksAnswer() });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "asks");
		await hubStage.find(ASK_TILES);
		isHeld = true;
		hubService.push("notify-user", { user: createSession({ looker: "ada", account: "bert", name: "Bert" }).user });
		await hubStage.find("net-line.look");
		await pressMode(hubStage, "asks");
		await hubStage.find("index-list p[data-t=s-searching]");
		assertEqual(hubStage.findAll(ASK_TILES).length, 0, "nothing of the own list in a look");
		isHeld = false;
		hubService.push("notify-user", { user: createSession().user });
		await hubStage.absent("net-line.look");
		await pressMode(hubStage, "asks");
		await hubStage.find(ASK_TILES);
		isHeld = true;
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.find("screen.login");
		hubService.push("session-data", createSession());
		await hubStage.find("screen.index");
		await pressMode(hubStage, "asks");
		await hubStage.find("index-list p[data-t=s-searching]");
		assertEqual(hubStage.findAll(ASK_TILES).length, 0, "nothing after a sign-out");
	},

	async "runs: the first request is for the failed ones, with no state, and each state has its group"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
		assertEqual(hubService.asked("runs-read"), [{}], "the request");
		assertEqual(runGroups(hubStage), [["runs-failed", "true"], ["runs-going", "false"], ["runs-starting", "false"], ["runs-done", "false"], ["runs-open", "false"], ["runs-closed", "false"]], "the groups");
		assertEqual(hubStage.findAll("index-list index-header small").length, 0, "no place for a number");
		assertEqual(hubStage.findAll(RUN_TILES).map((tileNode) => [tileNode.querySelector(":scope > span").textContent, tileNode.querySelector("time")?.title, tileNode.querySelector("i.state")?.dataset.state]), [["sweep", "2026-12-26 09:10 +0200", "failed"], ["night-count", "2026-12-26 09:10 +0200", "failed"]], "what a row says");
	},

	async "runs: a press on a group closes the other one and asks for its state"(hubStage) {
		const hubService = createService({ "runs-read": ({ state: runState }) => runsAnswer(runState ? [runItem("9", runState, { member: runState })] : RUN_ITEMS) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
		for (const [stateName, stateMark] of [["going", "running"], ["starting", "starting"], ["done", "done"], ["open", "unclosed"]]) {
			await openRunGroup(hubStage, stateName);
			await hubStage.showTexts(`${RUN_TILES} b`, [stateName]);
			assertEqual(runGroups(hubStage).filter(([, isOpen]) => isOpen === "true"), [[`runs-${stateName}`, "true"]], "one group open");
			assertEqual(hubStage.findAll(`${RUN_TILES} i.state`).map((markNode) => markNode.dataset.state), [stateMark], stateName);
		}
		await openRunGroup(hubStage, "failed");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
		assertEqual(hubService.asked("runs-read"), [{}, { state: "going" }, { state: "starting" }, { state: "done" }, { state: "open" }, {}], "the requests");
	},

	async "runs: Show more asks for what comes after the last run, and adds it"(hubStage) {
		const hubService = createService({ "runs-read": ({ after: afterRun }) => afterRun ? runsAnswer([runItem("60", "failed", { member: "Dora" })]) : runsAnswer(RUN_ITEMS, true) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo", "Dora"]);
		await hubStage.absent("index-list button.button-show-more");
		assertEqual(hubService.asked("runs-read"), [{}, { after: "70" }], "the requests");
	},

	async "runs: Show more of a state asks with the state and the last run"(hubStage) {
		const hubService = createService({ "runs-read": ({ state: runState, after: afterRun }) => runsAnswer([runItem(afterRun ? "8" : "9", runState ?? "failed", { member: afterRun ? "Dora" : "Cleo" })], !afterRun) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "done");
		await hubStage.find(`${RUN_TILES} i.state[data-state=done]`);
		await hubStage.press("index-list button.button-show-more");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Cleo", "Dora"]);
		assertEqual(hubService.asked("runs-read").at(-1), { state: "done", after: "9" }, "the request");
	},

	async "runs: a row says how long the run took, or goes so far"(hubStage) {
		const since = (minuteCount) => new Date(Date.now() - minuteCount * 60000).toISOString();
		const lengthRows = [["2026-12-26 09:10 +0200", "s-under-minute"], ["2026-12-26 09:22 +0200", "12 unit-min"], ["2026-12-26 11:10 +0200", "2 unit-h"], ["2026-12-26 11:15 +0200", "2 unit-h 5 unit-min"], ["2026-12-29 13:10 +0200", "3 unit-d 4 unit-h"]];
		await hubStage.open(createService({ "runs-read": () => runsAnswer([...lengthRows.map(([endedAt], rowIndex) => runItem(`${rowIndex}`, "failed", { ended: endedAt })),
			runItem("going", "going", { started: since(90), ended: "" }), runItem("starting", "starting", { started: since(0), ended: "" }), runItem("open", "open", { ended: "" })]) }).openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.find(RUN_TILES);
		assertEqual(hubStage.findAll(RUN_TILES).map((tileNode) => runLength(tileNode.querySelector("i.count > span"))), lengthRows.map(([, saidLength]) => saidLength), "the failed ones");
		for (const [stateName, saidLength] of [["going", "1 unit-h 30 unit-min"], ["starting", "s-under-minute"], ["open", ""]]) {
			await openRunGroup(hubStage, stateName);
			await hubStage.until(() => hubStage.findAll(`index-list button.tile[data-arg="runs/${stateName}"]`).length === 1, stateName);
			assertEqual(runLength(hubStage.findAll(RUN_TILES)[0].querySelector("i.count > span")), saidLength, stateName);
		}
	},

	async "runs: it searches while the answer is on its way, and a group with no run says so"(hubStage) {
		let giveAnswer = null;
		await hubStage.open(createService({ "runs-read": () => new Promise((resolve) => { giveAnswer = resolve; }) }).openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.find("index-list p[data-t=s-searching]");
		await hubStage.until(() => giveAnswer, "the list is asked for");
		giveAnswer(runsAnswer([]));
		await hubStage.find("index-list p[data-t=s-runs-none-failed]");
		await hubStage.absent("index-list [data-t=s-searching]");
		giveAnswer = null;
		await openRunGroup(hubStage, "done");
		await hubStage.until(() => giveAnswer, "the state is asked for");
		giveAnswer(runsAnswer([]));
		await hubStage.find("index-list p[data-t=s-runs-none]");
		await hubStage.absent("index-list [data-t=s-runs-none-failed]");
	},

	async "runs: failed runs with no session are counted at the end of the failed group alone"(hubStage) {
		let unnamedCount = 3;
		await hubStage.open(createService({ "runs-read": () => runsAnswer(RUN_ITEMS, false, unnamedCount) }).openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.find("index-list [data-t=s-runs-unnamed]");
		const countLine = hubStage.findAll("index-list [data-t=s-runs-unnamed]")[0].parentNode;
		assertEqual([countLine.lastElementChild.textContent, countLine.previousElementSibling.dataset.arg], ["3", "runs/70"], "the number, after the last run");
		await openRunGroup(hubStage, "done");
		await hubStage.find("index-list p[data-t=s-runs-none]");
		await hubStage.absent("index-list [data-t=s-runs-unnamed]");
		for (const unsaidCount of [0, undefined]) {
			unnamedCount = unsaidCount;
			await openRunGroup(hubStage, "failed");
			await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
			await hubStage.absent("index-list [data-t=s-runs-unnamed]");
		}
	},

	async "runs: the menu says the facts, and opens the session by its entry and by a second press"(hubStage) {
		await hubStage.open(createService().openOptions);
		for (const isByEntry of [true, false]) {
			await pressMode(hubStage, "runs");
			await pressTile(hubStage, "runs/71");
			await hubStage.showTexts("[data-menu=runs] pane-block > *", ["Bert", "sweep", ""]);
			for (const headingId of ["run-started", "run-ended", "run-lasted", "run-number"]) {
				await hubStage.find(`[data-menu=runs] .menu-facts dt.menu-${headingId} + dd`);
			}
			assertEqual([hubStage.findAll("[data-menu=runs] time").length, hubStage.findAll("[data-menu=runs] [data-t=unit-min]").length, hubStage.texts("[data-menu=runs]")[0].includes("71")], [2, 1, true], "the moments, how long and the number");
			await (isByEntry ? hubStage.pressEntry("runs/open:runs/71") : pressTile(hubStage, "runs/71"));
			await hubStage.showTexts("screen.session header-body b", ["Mend the lamp"]);
			await hubStage.press("screen header-side button.button-close");
		}
	},

	async "a session that the page does not list is opened from its run, from its closed row, from what is stuck and by its address"(hubStage) {
		const openRow = async (modeName, rowPath, groupName) => {
			await pressMode(hubStage, modeName);
			groupName && await openRunGroup(hubStage, groupName);
			await pressTile(hubStage, rowPath);
			await hubStage.pressEntry(`${{ stuck: "stuck", runs: "runs", closed: "runs-closed" }[rowPath.split("/")[0]]}/open:${rowPath}`);
		};
		for (const [sessionId, ...openWords] of [["gone", "runs", "runs/70"], ["c1", "runs", "closed/c1", "closed"], ["gone", "stuck", "stuck/run:gone"], ["c1"]]) {
			const hubService = createService();
			await hubStage.open({ ...hubService.openOptions, ...!openWords.length && { addressTail: `?api=/api#manage:${sessionId}` } });
			openWords.length && await openRow(...openWords);
			await hubStage.showTexts("screen.session header-body b", ["Mend the hall"]);
			await hubStage.showTexts("screen.session .chip", ["Bert", "Cleo"]);
			await hubStage.showTexts("screen.session .steps li", ["Look at the hall"]);
			assertEqual(hubStage.findAll("screen.session .said time").map((timeNode) => timeNode.title), ["2026-12-20 09:20 +0200"], "when it was said");
			assertEqual([hubService.asked("session-open"), hubService.asked("try-manage")], [[{ id: sessionId }], []], "asked once, by its own name");
			await hubStage.absent("screen.session [name=say]");
			await hubStage.press("screen.session header-side button.button-menu");
			await hubStage.find("[data-menu=session] pane-block");
			assertEqual(hubStage.entryKeys("session"), ["minimise", `close:${sessionId}`, `open-tab:sessions/${sessionId}`], "nothing to do to it");
		}
	},

	async "a session that is not listed stays open when the connection comes back, and goes with the role it was opened in"(hubStage) {
		const hubService = createService(rolesAnswers());
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api#manage:c1" });
		await hubStage.showTexts("screen.session header-body b", ["Mend the hall"]);
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.until(() => hubService.asked("restore-session").length === 2, "the connection made again");
		await new Promise((resolve) => setTimeout(resolve, 100));
		await hubStage.showTexts("screen.session .steps li", ["Look at the hall"]);
		await hubStage.press("screen.session header-side button.button-minimise");
		await hubStage.press("screen.index header-side button.button-menu");
		await hubStage.pressEntry("index-mode/open:sessions/c1");
		await hubStage.showTexts("screen.session .steps li", ["Look at the hall"]);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.find("screen.index");
		await hubStage.absent("screen.session");
		assertEqual(hubService.asked("session-open").length, 1, "it is asked for once");
	},

	async "a session that is not listed and is refused says why, and its address is that of none"(hubStage) {
		const refusedAnswer = { "session-open": () => ["notify-error", { message: "refused", detail: "no such session" }] };
		await hubStage.open(createService(refusedAnswer).openOptions);
		await pressMode(hubStage, "runs");
		await pressTile(hubStage, "runs/70");
		await hubStage.pressEntry("runs/open:runs/70");
		await closeRefusal(hubStage, "no such session");
		assertEqual(hubStage.findAll("screen.index").length, 1, "the list stays");
		await hubStage.open({ ...createService(refusedAnswer).openOptions, addressTail: "?api=/api#manage:c1" });
		await hubStage.find("screen.unknown");
	},

	async "an opened session shows the cards the service gives, says which is empty, and that it is being read"(hubStage) {
		const shownCards = () => hubStage.findAll("screen.session .card").filter((cardNode) => cardNode.checkVisibility()).map((cardNode) => [...cardNode.querySelectorAll("[data-t]")].filter((textNode) => textNode.checkVisibility()).map((textNode) => textNode.dataset.t).join(" "));
		for (const [givenData, wantedCards] of [
			[{ steps: undefined, said: undefined }, ["participants"]], [{ said: undefined }, ["participants", "checklist"]],
			[{ steps: [], said: [] }, ["participants", "checklist s-no-steps", "transcript s-no-said"]]
		]) {
			let giveAnswer;
			const sessionData = { steps: [["now", "Look"]], said: [["Bert", "I begin"]], ...givenData };
			await hubStage.open({ ...createService({ "try-manage": () => new Promise((resolve) => { giveAnswer = () => resolve(["management-start", sessionData]); }) }).openOptions, addressTail: "?api=/api#manage:s1" });
			await hubStage.find("screen.session [data-t=s-searching]");
			assertEqual(shownCards(), ["participants", "s-searching"], "while it is read");
			giveAnswer();
			await hubStage.until(() => shownCards().join() === wantedCards.join(), `the cards ${wantedCards}`);
		}
	},

	async "runs: a run whose session the page does not list has no entry to open where the service opens none"(hubStage) {
		await hubStage.open(withoutCommands("session-open").openOptions);
		await pressMode(hubStage, "runs");
		await pressTile(hubStage, "runs/70");
		await hubStage.showTexts("[data-menu=runs] pane-block > b", ["Cleo"]);
		assertEqual(hubStage.entryKeys("runs"), ["start-again:runs/70"], "the entries");
		await hubStage.press("context-screen > menu-head > button.button-close");
		await hubStage.absent(".-lt-open");
		await pressTile(hubStage, "runs/70");
		await hubStage.find(".-lt-open");
		assertEqual(hubStage.findAll("screen.index").length, 1, "the list stays");
	},

	async "what is stuck: a failed run says its routine, its number and since when, leads to its member and is started again"(hubStage) {
		const stuckLeft = [...STUCK_ITEMS], memberRow = { group: "work:home", account: "member:Cleo", name: "Cleo", kind: "member", tier: "" };
		const hubService = createService({ "stuck-read": () => stuckAnswer(stuckLeft) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "stuck");
		hubService.push("notify-member-add", { member: memberRow });
		await pressTile(hubStage, "stuck/run:gone");
		await hubStage.showTexts("[data-menu=stuck] pane-block > *", ["Cleo", "sweep", ""]);
		await hubStage.showTexts("[data-menu=stuck] .menu-facts dt.menu-run-number + dd", ["70"]);
		await hubStage.find("[data-menu=stuck] .menu-facts dt.menu-fails-since + dd time");
		assertEqual(hubStage.findAll("[data-menu=stuck] dt.menu-waits-since").length, 0, "a failed run waits for nobody");
		await hubStage.find('[data-menu-key="stuck/node:people/member:Cleo"]');
		await hubStage.pressEntry("stuck/start-again:stuck/run:gone");
		await hubStage.showTexts("modal-screen pane-block > *", ["Cleo", "sweep", ""]);
		stuckLeft.splice(stuckLeft.findIndex((itemRow) => itemRow.id === "gone"), 1);
		await hubStage.press("modal-screen button.button-start-again");
		await hubStage.find("modal-screen [data-t=s-run-started]");
		assertEqual(hubService.asked("execute-action"), [{ action: "restart", device: "gone", run: "70" }], "what is sent");
		await hubStage.absent(`index-list button.tile[data-arg="stuck/run:gone"]`);
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
	},

	async "what is stuck: Start again is not offered for another cause, for a run with no number, nor where the service has no such command"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "stuck");
		for (const rowId of ["session:s2", "run:s1"]) {
			await pressTile(hubStage, `stuck/${rowId}`);
			await hubStage.find(`[data-menu-key="stuck/open:stuck/${rowId}"]`);
			assertEqual(hubStage.entryKeys("stuck").filter((entryKey) => entryKey.startsWith("start-again")), [], rowId);
		}
		await hubStage.open(withoutCommands("execute-action:restart").openOptions);
		await pressMode(hubStage, "stuck");
		await pressTile(hubStage, "stuck/run:gone");
		await hubStage.find('[data-menu-key="stuck/open:stuck/run:gone"]');
		assertEqual(hubStage.entryKeys("stuck").filter((entryKey) => entryKey.startsWith("start-again")), [], "no such command");
	},

	async "runs: Start again is offered for the failed and for those gone without a close"(hubStage) {
		await hubStage.open(createService({ "runs-read": ({ state: runState = "failed" }) => runsAnswer([runItem(runState, runState)]) }).openOptions);
		await pressMode(hubStage, "runs");
		for (const [stateName, isOffered] of [["failed", true], ["going", false], ["starting", false], ["done", false], ["open", true]]) {
			await openRunGroup(hubStage, stateName);
			await pressTile(hubStage, `runs/${stateName}`);
			await hubStage.find(`[data-menu-key="runs/open:runs/${stateName}"]`);
			assertEqual(hubStage.entryKeys("runs").includes(`start-again:runs/${stateName}`), isOffered, stateName);
		}
	},

	async "runs: Start again is not offered where the service has no such command"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => ["session-data", createSession({ type: "tier-client" })] }).openOptions);
		await pressMode(hubStage, "runs");
		await pressTile(hubStage, "runs/71");
		await hubStage.find("[data-menu-key=\"runs/open:runs/71\"]");
		assertEqual(hubStage.entryKeys("runs"), ["open:runs/71", "open-tab:runs/71"], "the entries");
	},

	async "runs: Start again asks first, sends the restart, reads the list again and says so"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await pressTile(hubStage, "runs/71");
		await hubStage.pressEntry("runs/start-again:runs/71");
		await hubStage.showTexts("modal-screen pane-block > *", ["Bert", "sweep", ""]);
		assertEqual(hubService.asked("execute-action"), [], "nothing sent before the person says so");
		await hubStage.press("modal-screen button.button-start-again");
		await hubStage.find("modal-screen [data-t=s-run-started]");
		await hubStage.until(() => hubService.asked("runs-read").length === 2, "the list is read again");
		assertEqual(hubService.asked("execute-action"), [{ action: "restart", device: "s1", run: "71" }], "the restart");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "runs: a refused restart stays in its box with the reason"(hubStage) {
		const hubService = createService({ "execute-action": () => ["notify-error", { message: "execute-action", detail: "That run still goes." }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await pressTile(hubStage, "runs/71");
		await hubStage.pressEntry("runs/start-again:runs/71");
		await hubStage.press("modal-screen button.button-start-again");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("That run still goes.")), "the refusal");
		await hubStage.find("modal-screen button.button-start-again");
		assertEqual(hubService.asked("runs-read").length, 1, "the list is not read again");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
	},

	async "runs: the answer for a role left meanwhile is dropped"(hubStage) {
		const heldAnswers = [];
		await hubStage.open(createService({ "runs-read": () => new Promise((resolve) => { heldAnswers.push(resolve); }) }).openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.until(() => heldAnswers.length === 1, "asked in the first role");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => heldAnswers.length === 2, "asked in the new role");
		heldAnswers[0](runsAnswer([runItem("1", "failed", { member: "Of the role before" })]));
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual([hubStage.findAll(RUN_TILES).length, hubStage.findAll("index-list [data-t=s-searching]").length], [0, 1], "nothing of the role before");
		heldAnswers[1](runsAnswer([runItem("2", "failed", { member: "Of this role" })]));
		await hubStage.showTexts(`${RUN_TILES} b`, ["Of this role"]);
	},

	async "runs: a refusal of the read shows its box"(hubStage) {
		await hubStage.open(createService({ "runs-read": () => ["notify-error", { message: "runs-read", detail: "no runs" }] }).openOptions);
		await pressMode(hubStage, "runs");
		await closeRefusal(hubStage, "no runs");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		assertEqual(hubStage.findAll("index-list [data-t^=s-runs], index-list [data-t=s-searching]").length, 0, "no other word");
	},

	async "runs: a service that does not name the list shows none"(hubStage) {
		const ownSession = createSession(), hubService = createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, lists: ["home", "questions"] } }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "runs" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("runs")), [], "no entry");
		assertEqual(hubService.asked("runs-read"), [], "nothing asked");
	},

	async "stop: the box of a session shows the plan, and the stop is sent only after the press"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await askStop(hubStage);
		await hubStage.find("modal-screen form-review [data-t=s-stop-plan]");
		assertEqual(hubStage.findAll("modal-screen form-review li").map((lineNode) => [lineNode.querySelector("b").textContent, lineNode.querySelector("span").textContent, lineNode.querySelector("time").title, lineNode.querySelector("i.state").dataset.state]), [["Bert", "sweep", "2026-12-26 09:10 +0200", "running"], ["Cleo", "night-count", "2026-12-26 09:10 +0200", "idle"]], "the lines");
		assertEqual([hubService.asked("stop-plan"), hubService.asked("execute-action")], [[{ device: "s1" }], []], "the plan alone was asked");
		const [nameBox, stateBox, routineBox, timeBox] = ["b", "i.state", "span", "time"].map((partName) => hubStage.findAll("modal-screen form-review li")[0].querySelector(partName).getBoundingClientRect());
		assertEqual([stateBox.top < nameBox.bottom, routineBox.top >= nameBox.bottom, routineBox.left === nameBox.left, timeBox.top < routineBox.bottom], [true, true, true, true], "a run on two lines: its name and state, its routine and moment");
		await hubStage.confirmBox("stop");
		assertEqual(hubService.asked("execute-action"), [{ action: "stop", device: "s1" }], "the stop");
	},

	async "a box keeps the keyboard: nothing behind it is reached, and Escape leads back to the entry that opened it"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		const openerNode = await hubStage.find('context-body [data-menu-key="session/stop:sessions/s1"]');
		openerNode.focus();
		openerNode.click();
		await hubStage.find("modal-screen form-review [data-t=s-stop-plan]");
		const stageDocument = openerNode.ownerDocument;
		openerNode.focus();
		assertEqual(stageDocument.activeElement.closest("modal-screen") !== null, true, "the focus stays in the box");
		await hubStage.pressKey("modal-screen form-commands > button", "Escape");
		await hubStage.until(() => stageDocument.activeElement?.dataset.menuKey === "session/stop:sessions/s1", "the focus back on the entry");
	},

	async "Back on a phone closes the box, then the pane, then the screen, and stops at the list"(hubStage) {
		await hubStage.open(createService().openOptions);
		hubStage.frameWindow.frameElement.style.width = "380px";
		await pressMode(hubStage, "sessions");
		const shownNow = () => [hubStage.findAll("modal-screen").length, hubStage.findAll("context-screen.-lt-open").length, hubStage.findAll("screen.session:not(.ui-hide)").length].join();
		const stepBack = async (wantedText, checkedMatter) => { hubStage.frameWindow.history.back(); await hubStage.until(() => shownNow() === wantedText, checkedMatter); };
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.until(() => shownNow() === "0,0,1", "the session open");
		await hubStage.press("screen.session [mlt-click=menu]");
		await hubStage.pressEntry("session/stop:sessions/s1");
		await hubStage.until(() => shownNow() === "1,1,1", "the box over the pane");
		await stepBack("0,1,1", "the box closed");
		await stepBack("0,0,1", "the pane closed");
		await stepBack("0,0,0", "back at the list");
		assertEqual(hubStage.frameWindow.history.state?.mltDepth ?? 0, 0, "the steps left");
	},

	async "Back leaves a box with typed text open"(hubStage) {
		await hubStage.open(createService().openOptions);
		await hubStage.pressEntry("index-mode/ask-team");
		await hubStage.type("modal-screen textarea", "Which lamp?");
		hubStage.frameWindow.history.back();
		await new Promise((resolve) => { setTimeout(resolve, 200); });
		assertEqual([hubStage.findAll("modal-screen textarea").map((textNode) => textNode.value), hubStage.frameWindow.history.state?.mltDepth], [["Which lamp?"], 1], "the box, and its step");
		await hubStage.press("modal-screen form-commands > button.button-cancel");
	},

	async "a person comes back to the list at its place, and to a line not sent"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "sessions");
		hubStage.frameWindow.frameElement.style.height = "170px";
		const listBody = () => hubStage.findAll("screen.index > screen-body")[0];
		await hubStage.until(() => { listBody().scrollTop = 40; return listBody().scrollTop === 40; }, "a list that scrolls");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.type("input[name=say]", "Half a line");
		hubStage.frameWindow.history.back();
		await hubStage.until(() => listBody()?.scrollTop === 40, "the place in the list");
		assertEqual(asksLeaving(hubStage), true, "a warning on leaving the page with the line not sent");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		assertEqual((await hubStage.find("input[name=say]")).value, "Half a line", "the line not sent");
	},

	async "a press that waits is marked and is not sent twice"(hubStage) {
		let giveAnswer = null;
		const hubService = createService({ "runs-read": ({ after: afterRun }) => afterRun ? new Promise((resolve) => { giveAnswer = resolve; }) : runsAnswer(undefined, true) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		const moreButton = await hubStage.find("button[mlt-click=runs-more]"), askedBefore = hubService.asked("runs-read").length;
		moreButton.click();
		moreButton.click();
		await hubStage.until(() => giveAnswer !== null, "the next page asked for");
		assertEqual([hubService.asked("runs-read").length - askedBefore, moreButton.getAttribute("aria-busy")], [1, "true"], "asked, and marked");
		giveAnswer(runsAnswer([], false));
		await hubStage.until(() => !hubStage.findAll("button[aria-busy=true]").length, "no mark afterwards");
	},

	async "a press for more with no connection says that nothing was sent"(hubStage) {
		const hubService = createService({ "runs-read": () => runsAnswer(undefined, true) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		const moreButton = await hubStage.find("button[mlt-click=runs-more]"), askedBefore = hubService.asked("runs-read").length;
		hubService.breakConnection();
		await hubStage.find("net-line.connection");
		moreButton.click();
		await hubStage.find("modal-screen [data-t=s-offline]");
		assertEqual(hubService.asked("runs-read").length, askedBefore, "nothing sent");
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
	},

	async "a search that is cleared before it began asks for nothing"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await hubStage.type("input[name=find]", "zzz");
		await hubStage.press("index-list button.button-clear-find");
		await new Promise((resolve) => setTimeout(resolve, 500));
		assertEqual(hubService.asked("knowledge-search"), [], "asked");
	},

	async "lists that the service cannot read any more are said to be old, until they are read again"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find("index-list");
		hubService.push("notify-error", { message: "model", detail: "no answer in 60 seconds" });
		await hubStage.showTexts("rig-notice p", ["", "no answer in 60 seconds"]);
		await hubStage.find("rig-notice [data-t=s-model-fault]");
		hubService.push("notify-user", { user: createSession({ name: "Ada B." }).user });
		await new Promise((resolve) => setTimeout(resolve, 200));
		assertEqual(hubStage.findAll("rig-notice [data-t=s-model-fault]").length, 1, "a change of the person makes no list new");
		hubService.push("notify-error", { message: "model", detail: "read again" });
		await hubStage.absent("rig-notice");
		hubService.push("notify-error", { message: "model", detail: "no answer" });
		await hubStage.find("rig-notice [data-t=s-model-fault]");
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.press("net-line.connection button.button-retry");
		await hubStage.absent("rig-notice");
	},

	async "a box that closes with nothing to show says that it is done, and one that shows its result does not"(hubStage) {
		await hubStage.open(createService().openOptions);
		await askStop(hubStage);
		await hubStage.find("modal-screen form-review [data-t=s-stop-plan]");
		await hubStage.confirmBox("stop");
		await hubStage.until(() => hubStage.findAll("plane-note[role=status] [data-t]").map((wordNode) => wordNode.dataset.t).join() === "stop,s-done", "the line after a stop");
		await pressMode(hubStage, "asks");
		await hubStage.press("index-list button.button-ask-team");
		await hubStage.type("modal-screen textarea", "Which lamp?");
		await hubStage.confirmBox("send");
		await hubStage.find("index-list button.button-ask-team");
		assertEqual(hubStage.findAll("plane-note [data-t]").map((wordNode) => wordNode.dataset.t), ["stop", "s-done"], "no new line after an ask, whose list shows it");
	},

	async "kill: the box says what is lost and what stays, and the session ends only after the typed word"(hubStage) {
		const hubService = createService({ "kill-plan": () => ["kill-plan", { id: "s1", runs: [{ run: "71", member: "Bert", stays: false }, { run: "72", member: "Dora", stays: true }], questions: [{ id: "q-lamp", member: "Bert", stays: false }, { id: "q-owner", member: "Cleo", stays: true }], records: 2 }] });
		await hubStage.open(hubService.openOptions);
		await askSession(hubStage, "kill:s1");
		await hubStage.find("modal-screen [data-t=s-kill-runs]");
		assertEqual(["s-kill-runs", "s-kill-questions", "s-kill-stays"].map((sentenceKey) => [...hubStage.findAll(`modal-screen [data-t=${sentenceKey}] + ul b`)].map((nameNode) => nameNode.textContent)), [["Bert"], ["Bert"], ["Dora", "Cleo"]], "who is cut off, whose question goes, and what stays");
		assertEqual([hubStage.findAll("modal-screen [data-t=s-kill-records]").length, hubService.asked("kill-plan"), hubService.asked("execute-action")], [1, [{ device: "s1" }], []], "the plan alone was asked");
		await hubStage.press("modal-screen button.button-kill");
		assertEqual(hubService.asked("execute-action"), [], "no kill without the word");
		await hubStage.type("modal-screen input", "yes");
		await hubStage.confirmBox("kill");
		assertEqual(hubService.asked("execute-action"), [{ action: "kill", device: "s1" }], "the kill");
	},

	async "kill: a session of which nothing runs is told so"(hubStage) {
		await hubStage.open(createService({ "kill-plan": () => ["kill-plan", { id: "s1", runs: [], questions: [], records: 1 }] }).openOptions);
		await askSession(hubStage, "kill:s1");
		await hubStage.find("modal-screen [data-t=s-kill-runs-none]");
		assertEqual(hubStage.findAll("modal-screen :is([data-t=s-kill-runs], [data-t=s-kill-questions], [data-t=s-kill-stays])").length, 0, "no list with nothing in it");
		await hubStage.press("modal-screen button.button-cancel");
	},

	async "kill: only who the service offers it to has the entry"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "execute-action:kill") } }]; } }).openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('context-body [data-menu-key="session/join:s1"]');
		assertEqual(hubStage.entryKeys("session").filter((entryKey) => entryKey.startsWith("kill")), [], "no entry");
	},

	async "join: the coordinator is brought in after a yes, and a refusal is said"(hubStage) {
		let isRefused = true;
		const hubService = createService({ "execute-action": () => isRefused ? ["notify-error", { message: "execute-action", detail: "a run of the coordinator is in it already" }] : ["action-done", {}] });
		await hubStage.open(hubService.openOptions);
		await askSession(hubStage, "join:s1");
		await hubStage.find("modal-screen [data-t=q-join]");
		assertEqual(hubService.asked("execute-action"), [], "nothing before the yes");
		await hubStage.press("modal-screen button.button-join");
		await hubStage.until(() => hubStage.texts("modal-screen form-message")[0] === "a run of the coordinator is in it already", "the reason");
		isRefused = false;
		await hubStage.confirmBox("join");
		assertEqual(hubService.asked("execute-action"), [{ action: "join", device: "s1" }, { action: "join", device: "s1" }], "the join");
	},

	async "stop: a session with no run says so, alone"(hubStage) {
		await hubStage.open(createService({ "stop-plan": () => planAnswer([]) }).openOptions);
		await askStop(hubStage);
		await hubStage.find("modal-screen form-review [data-t=s-stop-plan-none]");
		assertEqual(hubStage.findAll("modal-screen form-review :is([data-t=s-stop-plan], li)").length, 0, "no other sentence and no line");
		await hubStage.press("modal-screen button.button-cancel");
	},

	async "stop: a plan that cannot be read says why, and nothing is stopped"(hubStage) {
		const hubService = createService({ "stop-plan": () => ["notify-error", { message: "stop-plan", detail: "no such session" }] });
		await hubStage.open(hubService.openOptions);
		await askStop(hubStage);
		await hubStage.until(() => hubStage.texts("modal-screen form-message")[0] === "no such session", "the reason");
		await hubStage.press("modal-screen button.button-stop");
		await hubStage.until(() => hubService.asked("stop-plan").length === 2 && hubStage.texts("modal-screen form-message")[0] === "no such session", "the plan is asked again");
		assertEqual([hubStage.findAll("modal-screen form-review").length, hubService.asked("execute-action")], [0, []], "no plan and no stop");
		await hubStage.press("modal-screen button.button-cancel");
	},

	async "stop: a task, and a stop with no plan offered, are as before"(hubStage) {
		const hubService = createService({ "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "stop-plan") } }]; } });
		await hubStage.open(hubService.openOptions);
		await askStop(hubStage);
		await hubStage.find("modal-screen button.button-stop");
		assertEqual(hubStage.frameWindow.document.activeElement.className, "button-cancel", "a box that cannot be undone starts on Cancel");
		await hubStage.confirmBox("stop");
		assertEqual([hubService.asked("stop-plan"), hubService.asked("execute-action")], [[], [{ action: "stop", device: "s1" }]], "a session with no plan offered");
		const taskService = createService({ "tasks-read": readTasks, "task-output": readOutput, "task-stop": ({ task }) => ["task-item", { ...TASK_ROWS[1], id: task, state: "stopped" }] });
		await hubStage.open(taskService.openOptions);
		await openTask(hubStage, "task-2");
		await hubStage.pressEntry("task/stop:tasks/task-2");
		await hubStage.confirmBox("stop");
		assertEqual([taskService.asked("stop-plan"), taskService.asked("task-stop")], [[], [{ task: "task-2" }]], "a task");
	},

	async "closed: the state stands last, and is absent without closed-read"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
		assertEqual(runGroups(hubStage).at(-1), ["runs-closed", "false"], "the last state");
		const hubService = withoutCommands("closed-read");
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await hubStage.showTexts(`${RUN_TILES} b`, ["Bert", "Cleo"]);
		assertEqual([runGroups(hubStage).map(([stateKey]) => stateKey), hubService.asked("closed-read")], [["runs-failed", "runs-going", "runs-starting", "runs-done", "runs-open"], []], "no such state");
	},

	async "closed: a row says who, what, when and the first line of the word, and the pane the whole word with no act but to open it"(hubStage) {
		const hubService = createService({ "closed-read": () => closedAnswer([closedItem("c1"), closedItem("c2", { member: "Cleo", word: "" })]) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.showTexts(`${CLOSED_TILES} b`, ["Bert", "Cleo"]);
		assertEqual(hubService.asked("closed-read"), [{ page: 0 }], "the request");
		assertEqual(hubStage.findAll(CLOSED_TILES).map((tileNode) => [...tileNode.querySelectorAll(":scope > span")].map((spanNode) => spanNode.querySelector("time") ? [...spanNode.querySelectorAll("time")].map((timeNode) => timeNode.title) : spanNode.textContent)), [
			["sweep", ["2026-12-20 09:10 +0200", "2026-12-20 09:22 +0200"], "The hall is mended."], ["sweep", ["2026-12-20 09:10 +0200", "2026-12-20 09:22 +0200"]]], "what a row says");
		await pressTile(hubStage, "closed/c1");
		await hubStage.showTexts("[data-menu=runs-closed] pane-block > *", ["Bert", "sweep"]);
		assertEqual(["The hall is mended.", "One lamp waits for glass."].map((saidLine) => hubStage.texts("[data-menu=runs-closed]")[0].includes(saidLine)), [true, true], "the whole word");
		assertEqual([hubStage.entryKeys("runs-closed"), hubStage.findAll("[data-menu=runs-closed] .menu-facts dt + dd > time").length, hubStage.findAll("[data-menu=runs-closed] menu-heading").length], [["open:closed/c1", "open-tab:closed/c1"], 2, 0], "the moments beside their names, and no act on it");
		await hubStage.showTexts("[data-menu=runs-closed] dt.menu-run-lasted + dd", ["12 "]);
		await pressTile(hubStage, "closed/c1");
		await hubStage.showTexts("screen.session header-body b", ["Mend the hall"]);
	},

	async "closed: it searches, then says that there is none, or that there is no answer"(hubStage) {
		let giveAnswer = null;
		await hubStage.open(createService({ "closed-read": () => new Promise((resolve) => { giveAnswer = resolve; }) }).openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.find("index-list p[data-t=s-searching]");
		await hubStage.until(() => giveAnswer, "the page is asked for");
		giveAnswer(closedAnswer([]));
		await hubStage.find("index-list p[data-t=s-runs-none-closed]");
		giveAnswer = null;
		await openRunGroup(hubStage, "done");
		await openRunGroup(hubStage, "closed");
		await hubStage.until(() => giveAnswer, "asked again");
		giveAnswer(["notify-error", { message: "closed-read", detail: "no index" }]);
		await closeRefusal(hubStage, "no index");
		await hubStage.find("index-list p[data-t=s-no-answer]");
	},

	async "closed: two empty pages are read past"(hubStage) {
		const hubService = createService({ "closed-read": ({ page: pageNumber }) => pageNumber < 2 ? closedAnswer([], true, pageNumber) : closedAnswer([closedItem("c3")], false, pageNumber) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.showTexts(`${CLOSED_TILES} b`, ["Bert"]);
		await hubStage.absent("index-list button.button-show-more");
		assertEqual(hubService.asked("closed-read"), [{ page: 0 }, { page: 1 }, { page: 2 }], "the requests");
	},

	async "closed: reading on stops after five pages, and Show more reads the next five"(hubStage) {
		const hubService = createService({ "closed-read": ({ page: pageNumber }) => closedAnswer([], true, pageNumber) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.find("index-list button.button-show-more");
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual(hubService.asked("closed-read").map(({ page: pageNumber }) => pageNumber), [0, 1, 2, 3, 4], "five pages");
		assertEqual(hubStage.findAll("index-list :is([data-t=s-runs-none-closed], [data-t=s-empty], [data-t=s-searching])").length, 0, "nothing is said of what is not read");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.until(() => hubService.asked("closed-read").length === 10, "the next five");
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual(hubService.asked("closed-read").slice(5).map(({ page: pageNumber }) => pageNumber), [5, 6, 7, 8, 9], "their numbers");
	},

	async "closed: Show more asks for the next page, and adds it"(hubStage) {
		const hubService = createService({ "closed-read": ({ page: pageNumber }) => closedAnswer([closedItem(`c${pageNumber}`, { member: ["Bert", "Dora"][pageNumber] })], !pageNumber, pageNumber) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.press("index-list button.button-show-more");
		await hubStage.showTexts(`${CLOSED_TILES} b`, ["Bert", "Dora"]);
		await hubStage.absent("index-list button.button-show-more");
		assertEqual(hubService.asked("closed-read"), [{ page: 0 }, { page: 1 }], "the requests");
	},

	async "closed: an answer for a role or a state that was left is dropped"(hubStage) {
		const heldAnswers = [], hubService = createService({ "closed-read": () => new Promise((resolve) => { heldAnswers.push(resolve); }) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "runs");
		await openRunGroup(hubStage, "closed");
		await hubStage.until(() => heldAnswers.length === 1, "asked in the first role");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => heldAnswers.length === 2, "asked in the new role");
		heldAnswers[0](closedAnswer([closedItem("c1", { member: "Of the role before" })]));
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual([hubStage.findAll(CLOSED_TILES).length, hubStage.findAll("index-list [data-t=s-searching]").length], [0, 1], "nothing of the role before");
		await openRunGroup(hubStage, "done");
		heldAnswers[1](closedAnswer([], true));
		await new Promise((resolve) => setTimeout(resolve, 100));
		assertEqual(hubService.asked("closed-read").length, 2, "a state that was left is not read on");
	},

	async "work is asked for, with a member wished or none, and the person is told who decides"(hubStage) {
		const hubService = createService({ "dispatch-ask": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "dispatch");
		await hubStage.pressEntry("index-mode/give-work");
		await hubStage.type("modal-screen select", "Bert");
		await hubStage.type("modal-screen textarea", "Light the hall");
		await hubStage.press("modal-screen button.button-send");
		await hubStage.find("modal-screen [data-t=s-work-asked]");
		await hubStage.press("modal-screen button.main");
		await hubStage.pressEntry("index-mode/give-work");
		await hubStage.type("modal-screen textarea", "Light the office");
		await hubStage.press("modal-screen button.button-send");
		await hubStage.find("modal-screen [data-t=s-work-asked]");
		assertEqual(hubService.asked("dispatch-ask").map(({ ask, member, text }) => [ask, member || "", text]), [["give", "Bert", "Light the hall"], ["give", "", "Light the office"]], "the work asked for");
		await hubStage.press("modal-screen button.main");
	},

	async "an admin adds a person, changes one, and takes the access away with the name typed"(hubStage) {
		const adaRecord = { id: "ada", name: "Ada", organisation: "team", position: "Buyer", language: "", email: "ada@example.org", tier: "tier-client", scopes: "lamps=tier-client", mayChange: true };
		const hubService = createService({ "person-read": () => ["person-read", adaRecord], "person-save": () => ["command-done", {}], "person-drop": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		await hubStage.pressEntry("index-mode/add-person");
		await hubStage.type("modal-screen label.label-name + *", "Nina Novak");
		await hubStage.type("modal-screen label.label-email + *", "nina@example.org");
		await hubStage.type("modal-screen label.label-organisation + *", "team");
		await hubStage.type("modal-screen label.label-tier + *", "tier-client");
		await hubStage.confirmBox("save-person");
		await hubStage.until(() => hubService.asked("person-save").length === 1, "the person added");
		assertEqual((({ id, name, organisation, email, tier }) => [id, name, organisation, email, tier])(hubService.asked("person-save")[0]), ["", "Nina Novak", "team", "nina@example.org", "tier-client"], "the new person");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/change-person:ada");
		const boxText = await hubStage.find("modal-screen view-text");
		assertEqual(boxText.scrollHeight, boxText.clientHeight, "the height of the text in a full box");
		await hubStage.type("modal-screen label.label-position + *", "Seller");
		await hubStage.confirmBox("save-person");
		await hubStage.until(() => hubService.asked("person-save").length === 2, "the person changed");
		assertEqual((({ id, position, email, tier, scopes }) => [id, position, email, tier, scopes])(hubService.asked("person-save")[1]), ["ada", "Seller", "ada@example.org", "tier-client", "lamps=tier-client"], "the changed person");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/remove-person:ada");
		await hubStage.type("modal-screen form-review input", "Ada");
		await hubStage.confirmBox("remove-person");
		await hubStage.until(() => hubService.asked("person-drop").length === 1, "the person removed");
		assertEqual(hubService.asked("person-drop")[0].id, "ada", "who is removed");
	},

	async "a person is added from a request for access, with the address filled in"(hubStage) {
		const openSession = { ...createSession(), inbox: [{ id: "access:1", account: "ada", kind: "access", name: "eve@example.org", note: "google", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "" }] };
		const hubService = createService({ "restore-session": () => ["session-data", openSession] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/access:1");
		await hubStage.press("[data-menu=question] .menu-add-person");
		assertEqual((await hubStage.find("modal-screen label.label-email + *")).value, "eve@example.org", "the address of the request");
		await hubStage.press("modal-screen button.button-cancel");
	},

	async "a person whom only the owner may change is shown, with nothing to fill in"(hubStage) {
		const hubService = createService({ "person-read": () => ["person-read", { id: "ada", name: "Ada", mayChange: false }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/change-person:ada");
		await hubStage.find("modal-screen view-text[data-t=q-person-kept]");
		assertEqual(hubStage.findAll("modal-screen form-row").length, 0, "the fields of a kept person");
		await hubStage.press("modal-screen view-commands > button");
	},

	async "an admin who changes another admin is told that the others decide, before and after"(hubStage) {
		const adaRecord = { id: "ada", name: "Ada", organisation: "team", position: "", language: "", email: "ada@example.org", tier: "tier-admin", scopes: "", mayChange: true, asksOthers: true };
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ type: "tier-admin", account: "bob" })], "person-read": () => ["person-read", adaRecord], "person-save": () => ["person-request", { state: "open" }], "person-drop": () => ["person-request", { state: "open" }] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/change-person:ada");
		await hubStage.find("modal-screen view-text[data-t=q-person-others]");
		assertEqual([...(await hubStage.find("modal-screen label.label-tier + *")).options].map((tierOption) => tierOption.value).filter((tierName) => tierName.startsWith("tier-")), ["tier-moot", "tier-contact", "tier-client", "tier-admin"], "the tiers an admin may ask for");
		await hubStage.press("modal-screen button.button-save-person");
		await hubStage.find("modal-screen view-text[data-t=s-person-open]");
		await hubStage.press("modal-screen view-commands > button");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/remove-person:ada");
		await hubStage.type("modal-screen form-review input", "Ada");
		await hubStage.press("modal-screen button.button-remove-person");
		await hubStage.find("modal-screen view-text[data-t=s-person-open]");
		await hubStage.press("modal-screen view-commands > button");
	},

	async "an admin suspends a person, who is then marked and not looked as, and lets them in again"(hubStage) {
		const adaMember = { group: "team", account: "ada", name: "Ada", kind: "contact", tier: "tier-client", offers: ["look-at"] };
		const hubService = createService({
			"restore-session": () => ["session-data", { ...createSession({ type: "tier-admin", account: "bob", name: "Bob" }), members: [adaMember, { ...adaMember, account: "bob", name: "Bob", tier: "tier-admin", offers: [] }] }],
			"person-suspend": ({ act }) => { hubService.push("notify-member-add", { member: act === "suspend" ? { ...adaMember, note: "suspended", offers: [] } : adaMember }); return ["command-done", {}]; }
		});
		const shownEntries = () => hubStage.entryKeys("person").filter((entryKey) => /^(?:look-as|suspend-person|admit-person):/.test(entryKey));
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/bob");
		await hubStage.find("[data-menu=person] .menu-person-access");
		assertEqual(shownEntries(), [], "what the own person is offered");
		await pressTile(hubStage, "people/ada");
		await hubStage.find("[data-menu=person] .menu-suspend-person");
		assertEqual(shownEntries(), ["look-as:ada", "suspend-person:ada/suspend"], "what another person is offered");
		await hubStage.pressEntry("person/suspend-person:ada/suspend");
		await hubStage.find("modal-screen view-text[data-t=q-suspend-person]");
		await hubStage.press("modal-screen button.button-suspend-person");
		await hubStage.find('index-list button.tile[data-arg="people/ada"] i[data-state=suspended]');
		await hubStage.absent("modal-screen");
		assertEqual(hubStage.findAll("index-list button.tile").map((tileNode) => tileNode.dataset.arg), ["people/ada", "people/bob"], "a changed person keeps the place in the list");
		await pressTile(hubStage, "people/ada");
		await hubStage.find("[data-menu=person] .menu-admit-person");
		assertEqual(shownEntries(), ["admit-person:ada/admit"], "what a suspended person is offered");
		await hubStage.pressEntry("person/admit-person:ada/admit");
		await hubStage.find("modal-screen view-text[data-t=q-admit-person]");
		await hubStage.press("modal-screen button.button-admit-person");
		await hubStage.absent('index-list button.tile[data-arg="people/ada"] i[data-state=suspended]');
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("person-suspend").map(({ id, act }) => [id, act]), [["ada", "suspend"], ["ada", "admit"]], "what was sent");
	},

	async "a request to suspend an admin, or to let one in again, says which"(hubStage) {
		const requestRow = { id: "person-request:1", account: "ada", kind: "person-request", name: "bert", note: "bob", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", action: "person-suspend", state: "open", answer: "", arguments: { id: "bert", act: "suspend" } };
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [requestRow, { ...requestRow, id: "person-request:2", arguments: { id: "bert", act: "admit" } }] }], "person-request-answer": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		for (const [requestId, actName] of [["person-request:1", "suspend"], ["person-request:2", "admit"]]) {
			await pressTile(hubStage, `questions/${requestId}`);
			await hubStage.find(`[data-menu=question] .menu-s-wants-${actName}`);
			await hubStage.press("[data-menu=question] .menu-agree");
			assertEqual((await hubStage.find("modal-screen p.change")).dataset.t, `${actName}-person`, "what would change");
			await hubStage.press("modal-screen button.button-agree");
			await hubStage.absent("modal-screen");
		}
	},

	async "the access of a person shows each thing with the way it came, and what may be given is chosen"(hubStage) {
		const ownWay = { layer: "rig", source: "contact", holders: ["user:ada"], isTaken: false };
		const lampId = { keyword: "x:lamp-id:7", title: "Lamp number 7", isRecorded: true, ways: [ownWay] };
		const adaAccess = {
			id: "ada", name: "Ada", mayChange: true, asksOthers: false, tiers: [{ scope: "team", tier: "tier-client" }], meta: ["shift=night"], roles: [{ keyword: "role:light", title: "Lighting" }],
			features: [{ id: "lamps-dim", title: "Dim lamps", purpose: "Makes it darker", project: "farm/lamp", state: "open", decided: "feature:lamps-dim", by: ["user:ada", "role:light"] }, { id: "lamps-sell", title: "Sell lamps", purpose: "", project: "farm/lamp", state: "hidden", decided: "default:nobody", by: ["tier-client"] }, { id: "hub-talk", title: "Conversations", purpose: "", project: "farm/hub", state: "open", decided: "default:everyone", by: ["tier-client"] }],
			words: [{ keyword: "role:light", title: "Lighting", isRecorded: true, ways: [ownWay] }, lampId, { keyword: "feature:lamps-dim", title: "Dim lamps", isRecorded: false, ways: [{ layer: "projects", source: "farm/lamp", holders: ["user:ada", "role:light"], isTaken: false }] }],
			offers: [{ keyword: "feature:lamps-dim", kind: "feature", isMany: false, title: "Dim lamps" }, { keyword: "feature:lamps-sell", kind: "feature", isMany: false, title: "Sell lamps" }, { keyword: "feature:hub-talk", kind: "feature", isMany: false, title: "Conversations" }, { keyword: "role:light", kind: "role", isMany: false, title: "Lighting" }, { keyword: "x:lamp-id:", kind: "text", isMany: false, title: "Lamp number" }]
		};
		let rigAccess = adaAccess;
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ type: "tier-admin", account: "bob" })], "person-access": () => ["person-access", rigAccess], "person-keyword": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/person-access:ada");
		await hubStage.find("[data-menu=person-access]");
		assertEqual(hubStage.entryKeys("person-access"), ["access-word:role:light", "access-feature:lamps-dim", "access-feature:lamps-sell", "access-feature:hub-talk", "access-word:x:lamp-id:7", "give-keyword"], "what the person has");
		assertEqual([...hubStage.findAll("[data-menu=person-access] menu-value [data-t]")].map((stateNode) => stateNode.dataset.t), ["feature-open", "feature-hidden", "feature-open"], "the states of the features");
		await hubStage.pressEntry("person-access/access-feature:lamps-dim");
		const wayNode = await hubStage.find("[data-menu=access-item] .access-way");
		assertEqual([wayNode.textContent, hubStage.entryKeys("access-item")], ["Lighting", ["who-has:feature:lamps-dim", "hide-feature:hide:feature:lamps-dim"]], "a feature that came by a role is not taken from the person, and can be hidden");
		await hubStage.press("[data-menu=access-item] .button-back");
		await hubStage.pressEntry("person-access/access-feature:hub-talk");
		await hubStage.find("[data-menu=access-item] .menu-default-everyone");
		await hubStage.pressEntry("access-item/hide-feature:hide:feature:hub-talk");
		await hubStage.showTexts("modal-screen pane-block b", ["Conversations"]);
		await confirmPlanned(hubStage, "hide-feature");
		await hubStage.press("[data-menu=access-item] .button-back");
		await hubStage.pressEntry("person-access/access-feature:lamps-sell");
		await hubStage.find("[data-menu=access-item] .menu-default-closed");
		await hubStage.pressEntry("access-item/give-feature:feature:lamps-sell");
		await confirmPlanned(hubStage, "give-feature");
		await hubStage.press("[data-menu=access-item] .button-back");
		await hubStage.pressEntry("person-access/access-word:x:lamp-id:7");
		await hubStage.find("[data-menu=access-item] [data-t=way-own]");
		rigAccess = { ...adaAccess, words: adaAccess.words.filter((wordRow) => wordRow !== lampId) };
		await hubStage.pressEntry("access-item/take-away:x:lamp-id:7");
		await confirmPlanned(hubStage, "take-away");
		await hubStage.find("[data-menu=person-access]");
		assertEqual(hubStage.entryKeys("person-access").includes("access-word:x:lamp-id:7"), false, "what was taken away is gone, and its card with it");
		await hubStage.pressEntry("person-access/give-keyword");
		assertEqual((await hubStage.find("[data-menu=give-keyword]")) && hubStage.entryKeys("give-keyword"), ["ask-give-keyword:feature:lamps-dim", "ask-give-keyword:feature:lamps-sell", "ask-give-keyword:feature:hub-talk", "ask-give-keyword:x:lamp-id:", "another-keyword:"], "what may be given, without what stands there already");
		await hubStage.pressEntry("give-keyword/ask-give-keyword:x:lamp-id:");
		await hubStage.type("modal-screen label.label-keyword-value + *", "8");
		await confirmPlanned(hubStage, "give-feature");
		await hubStage.pressEntry("give-keyword/another-keyword:");
		await hubStage.type("modal-screen label.label-keyword-text + *", " hide:feature:lamps-* ");
		await confirmPlanned(hubStage, "give-feature");
		assertEqual(hubService.asked("person-keyword").map(({ id, keyword, act }) => [id, keyword, act]), [["ada", "hide:feature:hub-talk", "give"], ["ada", "feature:lamps-sell", "give"], ["ada", "x:lamp-id:7", "take"], ["ada", "x:lamp-id:8", "give"], ["ada", "hide:feature:lamps-*", "give"]], "what was written");
		assertEqual(hubService.asked("keyword-plan").map(({ id, keyword, act }) => [id, keyword, act]), hubService.asked("person-keyword").map(({ id, keyword, act }) => [id, keyword, act]), "each was read before it was written");
	},

	async "the owner sees the standing permissions of a person, and takes one back"(hubStage) {
		const adaMember = { group: "team", account: "ada", name: "Ada", kind: "contact", tier: "tier-client", offers: [] };
		const readGrant = { tool: "Read", target: "/rig/a, b/**", by: "human-owner", at: "2026-12-23T00:00:00Z", ends: "" }, editGrant = { tool: "Edit", target: "/rig/x/**", by: "bob", at: "2026-12-23T01:02:03Z", ends: "2027-01-02T03:04:05Z" };
		const heldGrants = [readGrant, editGrant];
		const hubService = createService({
			"restore-session": () => ["session-data", { ...createSession({ type: "tier-owner", account: "bob", name: "Bob" }), members: [adaMember, { ...adaMember, account: "bob", name: "Bob", tier: "tier-owner" }] }],
			"person-grants": () => ["person-grants", { id: "ada", name: "Ada", grants: heldGrants }],
			"person-grant-drop": ({ tool: toolName }) => { heldGrants.splice(heldGrants.findIndex((heldGrant) => heldGrant.tool === toolName), 1); return ["command-done", {}]; }
		});
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/person-grants:ada");
		await hubStage.find("[data-menu=person-grants]");
		assertEqual(hubStage.entryKeys("person-grants"), ["show-grant:Read\t/rig/a, b/**", "show-grant:Edit\t/rig/x/**"], "what the person holds");
		await hubStage.pressEntry("person-grants/show-grant:Edit\t/rig/x/**");
		await hubStage.find("[data-menu=grant-item]");
		assertEqual([(await hubStage.find("[data-menu=grant-item]")).textContent.includes("Bob"), hubStage.findAll("[data-menu=grant-item] time").length], [true, 2], "who gave it, since when and until when");
		await hubStage.pressEntry("grant-item/take-away:Edit\t/rig/x/**");
		await hubStage.press("modal-screen button.button-take-away");
		await hubStage.until(() => hubStage.entryKeys("person-grants").length === 1, "the list is drawn anew");
		assertEqual(hubService.asked("person-grant-drop").map(({ id, tool, target }) => [id, tool, target]), [["ada", "Edit", "/rig/x/**"]], "what was taken back");
		hubService.push("notify-user", { user: createSession({ type: "tier-admin", account: "bob", name: "Bob" }).user });
		await hubStage.absent("[data-menu=person-grants]");
	},

	async "the access or the permissions of a person that come after the role has changed are not shown"(hubStage) {
		let giveAnswer = null;
		const keepAnswer = () => new Promise((resolveAnswer) => { giveAnswer = resolveAnswer; }), adaMember = { group: "team", account: "ada", name: "Ada", kind: "contact", tier: "tier-client", offers: [] };
		for (const [menuName, wireAnswer] of [["person-grants", ["person-grants", { id: "ada", name: "Ada", grants: [] }]], ["person-access", ["person-access", { id: "ada", name: "Ada", mayChange: false, tiers: [], roles: [], features: [], words: [], meta: [], offers: [] }]]]) {
			giveAnswer = null;
			const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-owner", account: "bob", name: "Bob" }), members: [adaMember] }], [menuName]: keepAnswer });
			await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
			await pressTile(hubStage, "people/ada");
			await hubStage.pressEntry(`person/${menuName}:ada`);
			await hubStage.until(() => giveAnswer !== null, "the read");
			hubService.push("notify-user", { user: createSession({ type: "tier-contact", account: "bob", name: "Bob" }).user });
			await hubStage.absent("[data-menu=person]");
			giveAnswer(wireAnswer);
			await new Promise((nextTurn) => setTimeout(nextTurn, 100));
			assertEqual(hubStage.findAll(`[data-menu=${menuName}]`).length, 0, menuName);
		}
	},

	async "an admin is offered no standing permissions"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin", account: "bob", name: "Bob" }), members: [{ group: "team", account: "ada", name: "Ada", kind: "contact", tier: "tier-client", offers: [] }] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/ada");
		await hubStage.find("[data-menu=person] .menu-person-access");
		assertEqual(hubStage.entryKeys("person").filter((entryKey) => entryKey.startsWith("person-grants")), [], "what is offered");
	},

	async "an admin sees who has a role or a keyword, how each came by it, and the access of each"(hubStage) {
		const rigOffers = [{ keyword: "feature:lamps-dim", kind: "feature", isMany: false, title: "Dim lamps" }, { keyword: "role:light", kind: "role", isMany: false, title: "Lighting" }, { keyword: "x:lamp-id:", kind: "text", isMany: false, title: "Lamp number" }];
		const rigHolders = {
			"role:light": [{ id: "ada", name: "Ada", ways: [{ keyword: "role:light", layer: "rig", source: "contact", holders: ["user:ada"] }] }, { id: "cyd", name: "Cyd", ways: [{ keyword: "role:light", layer: "projects", source: "farm/lamp", holders: ["user:cyd", "team:east"] }] }],
			"feature:lamps-dim": [],
			"x:lamp-id:": [{ id: "ada", name: "Ada", ways: ["7", "8"].map((lampNumber) => ({ keyword: `x:lamp-id:${lampNumber}`, layer: "projects", source: "farm/lamp", holders: ["user:ada", "role:light"] })) }]
		};
		const hubService = createService({
			"restore-session": () => ["session-data", createSession({ type: "tier-admin", account: "bob" })],
			"person-access": ({ id: personId }) => ["person-access", { id: personId || "bob", name: personId || "Bob", mayChange: false, asksOthers: false, tiers: [], meta: [], roles: [], features: [], words: [], offers: rigOffers }],
			"access-holders": ({ keyword: keywordText }) => ["access-holders", { keyword: keywordText, people: rigHolders[keywordText] }],
			"look-at": () => ["command-done", {}]
		});
		const wayTexts = () => hubStage.findAll("[data-menu=who-has] .access-way").map((wayNode) => wayNode.textContent || wayNode.querySelector("[data-t]").dataset.t);
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("this-rig/who-has-what");
		await hubStage.find("[data-menu=who-has-what]");
		assertEqual(hubStage.entryKeys("who-has-what"), ["show-holders:role:light", "show-holders:feature:lamps-dim", "show-holders:x:lamp-id:", "another-keyword"], "what may be asked for");
		await hubStage.pressEntry("who-has-what/show-holders:role:light");
		await hubStage.find("[data-menu=who-has]");
		assertEqual([hubStage.entryKeys("who-has"), wayTexts()], [["show-access:ada", "show-access:cyd", "role-access:role:light", "look-as:role:light"], ["way-own", "team:east [farm/lamp]"]], "who has the role, and the way it came");
		await hubStage.pressEntry("who-has/show-access:cyd");
		await hubStage.find("[data-menu=person-access]");
		await hubStage.press("[data-menu=person-access] .button-back");
		await hubStage.press("[data-menu=who-has] .button-back");
		await hubStage.pressEntry("who-has-what/show-holders:x:lamp-id:");
		await hubStage.find("[data-menu=who-has]");
		assertEqual([hubStage.entryKeys("who-has"), wayTexts()], [["show-access:ada"], ["7: Lighting [farm/lamp]", "8: Lighting [farm/lamp]"]], "of a start of a keyword, each way says what follows the start");
		await hubStage.press("[data-menu=who-has] .button-back");
		await hubStage.pressEntry("who-has-what/show-holders:feature:lamps-dim");
		await hubStage.find("[data-menu=who-has] .menu-s-nobody-has");
		await hubStage.press("[data-menu=who-has] .button-back");
		await hubStage.pressEntry("who-has-what/another-keyword");
		await hubStage.type("modal-screen label.label-keyword-text + *", "role:light");
		await hubStage.press("modal-screen button.button-who-has");
		await hubStage.absent("modal-screen");
		await hubStage.find("[data-menu=who-has]");
		assertEqual([hubStage.entryKeys("who-has"), hubService.asked("access-holders").map(({ keyword }) => keyword), hubService.asked("person-access").map(({ id }) => id)], [["show-access:ada", "show-access:cyd", "role-access:role:light", "look-as:role:light"], ["role:light", "x:lamp-id:", "feature:lamps-dim", "role:light"], ["", "cyd"]], "what was asked");
		await hubStage.pressEntry("who-has/look-as:role:light");
		await hubStage.find("modal-screen view-text[data-t=q-look]");
		await hubStage.press("modal-screen button.button-look-as");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("look-at").map(({ person }) => person), ["role:light"], "the role looked as");
	},

	async "an admin hides a list for a role, and takes the setting back"(hubStage) {
		const lightWays = [{ layer: "projects", source: "farm/lamp", holders: ["role:light"], isTaken: false }];
		const talkFeature = { id: "hub-talk", title: "Conversations", purpose: "", project: "farm/hub", state: "open", decided: "default:everyone", by: ["tier-contact"] };
		const rigOffers = [{ keyword: "role:light", kind: "role", isMany: false, title: "Lighting" }, { keyword: "role:night", kind: "role", isMany: false, title: "Night" }];
		const lightAccess = { id: "role:light", name: "Lighting", mayChange: true, asksOthers: false, tiers: [], meta: [], roles: [], features: [talkFeature], words: [{ keyword: "x:lamp-id:7", title: "Lamp number 7", isRecorded: false, ways: lightWays }], offers: rigOffers };
		const hiddenAccess = { ...lightAccess, features: [{ ...talkFeature, state: "hidden", decided: "hide:feature:hub-talk", by: ["role:light"] }], words: [...lightAccess.words, { keyword: "hide:feature:hub-talk", title: "Conversations", isRecorded: true, ways: [{ layer: "rig", source: "settings", holders: ["role:light"], isTaken: false }] }] };
		let rigAccess = lightAccess;
		const hubService = createService({
			"restore-session": () => ["session-data", createSession({ type: "tier-admin", account: "bob" })],
			"person-access": ({ id: askedId }) => ["person-access", askedId ? rigAccess : { ...lightAccess, id: "bob", name: "Bob", features: [], words: [] }],
			"access-holders": ({ keyword: keywordText }) => ["access-holders", { keyword: keywordText, people: [{ id: "ada", name: "Ada", ways: [{ keyword: keywordText, layer: "rig", source: "contact", holders: ["user:ada"] }] }] }],
			"person-keyword": () => ["command-done", {}]
		});
		const wayWords = () => [...hubStage.findAll("[data-menu=access-item] .access-way")].map((wayNode) => [...wayNode.querySelectorAll("[data-t]")].map((textNode) => textNode.dataset.t).join(" ") + wayNode.textContent);
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("this-rig/who-has-what");
		await hubStage.pressEntry("who-has-what/show-holders:role:light");
		await hubStage.pressEntry("who-has/role-access:role:light");
		await hubStage.showTexts("[data-menu=person-access] pane-block > *", ["Lighting", "role:light"]);
		assertEqual(hubStage.entryKeys("person-access"), ["access-feature:hub-talk", "access-word:x:lamp-id:7", "give-keyword"], "what the role brings");
		await hubStage.pressEntry("person-access/access-word:x:lamp-id:7");
		await hubStage.find("[data-menu=access-item] .access-way");
		assertEqual(wayWords(), ["way-role [farm/lamp]"], "what the project says of the role");
		await hubStage.press("[data-menu=access-item] .button-back");
		await hubStage.pressEntry("person-access/access-feature:hub-talk");
		rigAccess = hiddenAccess;
		await hubStage.pressEntry("access-item/hide-feature:hide:feature:hub-talk");
		await hubStage.find("modal-screen view-text[data-t=q-hide-role]");
		await confirmPlanned(hubStage, "hide-feature");
		await hubStage.find("[data-menu=access-item] .menu-feature-hidden");
		assertEqual([wayWords(), hubStage.entryKeys("access-item")], [["way-role way-settings"], ["who-has:feature:hub-talk", "take-away:hide:feature:hub-talk"]], "a setting of the rig, to be taken back");
		rigAccess = { ...lightAccess, asksOthers: true };
		await hubStage.pressEntry("access-item/take-away:hide:feature:hub-talk");
		await hubStage.find("modal-screen view-text[data-t=q-take-role]");
		await confirmPlanned(hubStage, "take-away");
		await hubStage.find("[data-menu=access-item] .menu-default-everyone");
		await hubStage.press("[data-menu=access-item] .button-back");
		await hubStage.pressEntry("person-access/give-keyword");
		await hubStage.find("[data-menu=give-keyword]");
		assertEqual(hubStage.entryKeys("give-keyword"), ["ask-give-keyword:role:night", "another-keyword:"], "a role is not given to itself");
		await hubStage.pressEntry("give-keyword/ask-give-keyword:role:night");
		await hubStage.find("modal-screen view-text[data-t=q-person-others]");
		await confirmPlanned(hubStage, "give-feature");
		assertEqual(hubService.asked("person-keyword").map(({ id, keyword, act }) => [id, keyword, act]), [["role:light", "hide:feature:hub-talk", "give"], ["role:light", "hide:feature:hub-talk", "take"], ["role:light", "role:night", "give"]], "what was written");
		await hubStage.press("[data-menu=give-keyword] .button-back");
		await hubStage.press("[data-menu=person-access] .button-back");
		await hubStage.showTexts("[data-menu=who-has] pane-block > *", ["Lighting", "role:light"]);
		await hubStage.find("[data-menu=who-has] [data-t=way-own]");
	},

	async "a request to change a role says so"(hubStage) {
		const requestRow = { id: "person-request:1", account: "ada", kind: "person-request", name: "role:light", note: "bob", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", action: "person-keyword", state: "open", answer: "", arguments: { id: "role:light", keyword: "feature:lamps-dim", act: "give" } };
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [requestRow] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-wants-role");
	},

	async "an admin looks at the Hub as a person of a lower tier, sends nothing there, and comes back to what was chosen"(hubStage) {
		const bobUser = createSession({ type: "tier-admin", account: "bob", name: "Bob" }).user, adaUser = createSession({ type: "tier-client", looker: { account: "bob", name: "Bob" } }).user;
		const teamMembers = [["ada", "tier-client"], ["bob", "tier-admin"], ["cyd", "tier-admin"]].map(([accountName, tierName]) => ({ group: "team", account: accountName, name: accountName, kind: "contact", tier: tierName, ...accountName === "ada" && { offers: ["look-at"] } }));
		const hubService = createService({
			"restore-session": () => ["session-data", { ...createSession(bobUser), members: teamMembers }],
			"look-at": () => { hubService.push("notify-user", { user: adaUser }); return ["command-done", {}]; },
			"look-end": () => { hubService.push("notify-user", { user: bobUser }); return ["command-done", {}]; }
		});
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/cyd");
		await hubStage.find("[data-menu=person] .menu-person-access");
		assertEqual(hubStage.entryKeys("person").includes("look-as:cyd"), false, "one of the same tier is not looked as");
		await pressTile(hubStage, "people/ada");
		await hubStage.pressEntry("person/look-as:ada");
		await hubStage.find("modal-screen view-text[data-t=q-look]");
		await hubStage.press("modal-screen button.button-look-as");
		await hubStage.showTexts("net-line.look > span", ["Ada"]);
		assertEqual(hubStage.frameWindow.getComputedStyle(hubStage.findAll("net-line.look > span")[0], "::before").content, "\"You see the Hub as \"", "the words before the name");
		await hubStage.absent("modal-screen");
		await hubStage.absent("[data-menu=this-rig], [data-menu=group]");
		assertEqual(localStorage.getItem("portal.only"), "team", "what the one who looks had chosen is kept");
		await hubStage.findEntry("account/logout");
		assertEqual(hubStage.entryKeys("account").filter((entryKey) => /own-name|key|drop-account/.test(entryKey)), [], "what would change the account");
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('context-body [data-menu-key="session/open:sessions/s1"]');
		assertEqual(hubStage.entryKeys("session").filter((entryKey) => /^(?:message|pause|stop)/.test(entryKey)), [], "what would act on the session");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.find("screen.session");
		assertEqual(hubStage.findAll("screen.session [name=say]").length, 0, "the line to write in");
		await hubStage.press("net-line.look button.button-look-end");
		await hubStage.absent("net-line.look");
		await hubStage.find("screen.index");
		await hubStage.find("[data-menu=group] .menu-group-unfocus");
		assertEqual([hubService.asked("look-at").map(({ person }) => person), hubService.asked("look-end").length, hubService.asked("execute-action").length], [["ada"], 1, 0], "what was sent");
		hubService.push("notify-user", { user: adaUser });
		await hubStage.find("net-line.look");
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.find("screen.login");
		await hubStage.absent("net-line.look");
	},

	async "everyone reads the own access, and nothing in it can be changed"(hubStage) {
		const ownAccess = { id: "ada", name: "Ada", mayChange: false, asksOthers: false, tiers: [], meta: [], roles: [], features: [], words: [], offers: [] };
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ type: "tier-client" })], "person-access": () => ["person-access", ownAccess] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("account/own-access");
		await hubStage.find("[data-menu=person-access] .menu-s-no-access");
		assertEqual([hubStage.entryKeys("person-access"), hubService.asked("person-access").map(({ id }) => id)], [[], [""]], "the own access");
	},

	async "a request of an admin shows what it would change, and takes yes and no"(hubStage) {
		const requestRow = { id: "person-request:1", account: "ada", kind: "person-request", name: "Eve", note: "bob", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", action: "person-save", state: "open", answer: "", arguments: { id: "eve", name: "Eve", organisation: "team", position: "", language: "", email: "eve@example.org", tier: "tier-admin", scopes: "" } };
		let answerState = "open";
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [requestRow] }], "person-read": () => ["person-read", { ...requestRow.arguments, tier: "tier-client", mayChange: true }], "person-request-answer": () => ["person-request", { state: answerState }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-wants-save");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-answer, [data-menu=question] .menu-withdraw-request").length, 0, "what is not for this person");
		await hubStage.press("[data-menu=question] .menu-agree");
		await hubStage.find("modal-screen p.change");
		assertEqual(hubStage.findAll("modal-screen p.change [data-t]").map((wordNode) => wordNode.dataset.t), ["tier", "tier-client", "tier-admin"], "what would change, and nothing else");
		await hubStage.press("modal-screen button.button-agree");
		await hubStage.find("modal-screen view-text[data-t=s-person-open]");
		await hubStage.press("modal-screen view-commands > button");
		hubService.push("notify-inbox", { inbox: [{ ...requestRow, answer: "yes" }] });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-said-yes");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-agree").length, 0, "a yes said twice");
		answerState = "refused";
		await hubStage.press("[data-menu=question] .menu-refuse");
		await hubStage.press("modal-screen button.button-refuse");
		await hubStage.find("modal-screen view-text[data-t=s-person-refused]");
		await hubStage.press("modal-screen view-commands > button");
		assertEqual(hubService.asked("person-request-answer").map(({ request, answer }) => [request, answer]), [["person-request:1", "yes"], ["person-request:1", "no"]], "the answers");
	},

	async "the asker takes a request back, and sees how a closed one ended"(hubStage) {
		const requestRow = { id: "person-request:1", account: "ada", kind: "person-request", name: "bert", note: "ada", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", action: "person-drop", state: "open", answer: "yes", arguments: { id: "bert" } };
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [requestRow] }], "person-request-drop": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-wants-drop");
		await hubStage.press("[data-menu=question] .menu-withdraw-request");
		await hubStage.confirmBox("withdraw-request");
		await hubStage.until(() => hubService.asked("person-request-drop").length === 1, "the request taken back");
		hubService.push("notify-inbox", { inbox: [{ ...requestRow, state: "failed", text: "the address is taken" }] });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-person-failed");
		await hubStage.until(() => hubStage.texts("[data-menu=question]").join().includes("the address is taken"), "the reason");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-agree, [data-menu=question] .menu-refuse, [data-menu=question] .menu-withdraw-request").length, 0, "what a closed one takes");
		await hubStage.press("[data-menu=question] .menu-forget-request");
		await hubStage.until(() => hubService.asked("person-request-drop").length === 2, "the closed one off the list");
	},

	async "a person writes the own name, adds a key of this browser and ends one"(hubStage) {
		const hubService = createService({ "account-save": () => ["command-done", {}], "account-key-add": () => ["command-done", {}], "account-key-drop": () => ["command-done", {}],
			"account-keys": () => ["account-keys", { keys: [{ id: "me-desk", name: "Desk", state: "active", fingerprint: "SHA256:a", isUsed: false }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("account/own-name");
		await hubStage.type("modal-screen label.label-name + *", "New Name");
		await hubStage.confirmBox("save-person");
		await hubStage.until(() => hubService.asked("account-save").length === 1, "the name saved");
		assertEqual(hubService.asked("account-save")[0], { name: "New Name" }, "the own name");
		await hubStage.until(() => hubStage.findAll("[data-menu-key=\"account/own-name\"]")[0]?.textContent.includes("New Name"), "the new name in the menu");
		await hubStage.pressEntry("account/settings");
		await hubStage.pressEntry("account/settings/add-key");
		await hubStage.type("modal-screen label.label-name + *", "Phone");
		await hubStage.type("modal-screen label.label-key + *", "ssh-ed25519 AAAA");
		await hubStage.confirmBox("add-key");
		await hubStage.until(() => hubService.asked("account-key-add").length === 1, "the key added");
		assertEqual((({ name, key }) => [name, key])(hubService.asked("account-key-add")[0]), ["Phone", "ssh-ed25519 AAAA"], "the own key");
		await hubStage.pressEntry("account/settings/keys");
		await hubStage.press("modal-screen button.button-revoke-key");
		await hubStage.confirmBox("revoke-key");
		await hubStage.until(() => hubService.asked("account-key-drop").length === 1, "the key ended");
		assertEqual(hubService.asked("account-key-drop")[0].key, "me-desk", "which key is ended");
	},

	async "an item the person may open is asked for in another order, or asked back"(hubStage) {
		const hubService = createService({ "dispatch-ask": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "dispatch");
		await pressTile(hubStage, "board/i1");
		for (const askName of ["order", "withdraw"]) {
			await hubStage.pressEntry(`item/work-${askName}:i1`);
			await hubStage.type("modal-screen textarea", `Why ${askName}`);
			await hubStage.press("modal-screen button.button-send");
			await hubStage.find("modal-screen [data-t=s-work-asked]");
			await hubStage.press("modal-screen button.main");
		}
		assertEqual(hubService.asked("dispatch-ask"), [{ ask: "order", item: "i1", text: "Why order" }, { ask: "withdraw", item: "i1", text: "Why withdraw" }], "what is asked about the item");
		await pressTile(hubStage, "board/i2");
		assertEqual(hubStage.texts("[data-menu=item] [data-t^=work-]"), [], "nothing about an item that does not open");
	},

	async "the service is asked for documents once the typing rests"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lam");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).includes("lamps.md"), "the documents");
		assertEqual(hubService.asked("knowledge-search"), [{ query: "lamp" }], "requests");
		assertEqual(hubStage.texts("button.tile[data-arg^=\"documents/\"] > *"), ["lamps.md", "… The hall is mended first. Then the LAMP of the office.", "docs/lamps.md", "The hall", "lamp", "docs/hall.md"], "what a document says");
		await pressTile(hubStage, "documents/docs:hall.md#The hall");
		await pressTile(hubStage, "documents/docs:hall.md#The hall");
		await hubStage.showTexts("screen.document view-block", ["lamp"]);
		await hubStage.press("screen.document header-side button.button-close");
		await hubStage.type("input[name=find]", "la");
		await hubStage.absent("button.tile[data-arg^=\"documents/\"]");
	},

	async "a document saves as one reader document, with the page styles and no service call"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).includes("lamps.md"), "the documents");
		await pressTile(hubStage, "documents/docs:hall.md#The hall");
		await pressTile(hubStage, "documents/docs:hall.md#The hall");
		await hubStage.showTexts("screen.document view-block", ["lamp"]);
		const frameWindow = hubStage.frameWindow, originalObjectUrl = frameWindow.URL.createObjectURL, originalRevoke = frameWindow.URL.revokeObjectURL, originalClick = frameWindow.HTMLAnchorElement.prototype.click;
		let savedBlob = null, clickedNode = null;
		frameWindow.URL.createObjectURL = (blob) => { savedBlob = blob; return "blob:saved-document"; };
		frameWindow.URL.revokeObjectURL = () => {};
		frameWindow.HTMLAnchorElement.prototype.click = function () { clickedNode = this; };
		const askedBefore = hubService.asked("knowledge-search").length;
		try {
			await hubStage.press("screen.document button.button-save");
			await hubStage.until(() => clickedNode, "the download link");
			const savedText = await savedBlob.text();
			assertEqual([clickedNode.download.endsWith(".html"), clickedNode.isConnected, savedBlob.type, savedText.includes("view-document"), savedText.includes("lamp"), savedText.includes("rel=\"stylesheet\""), savedText.includes("<button"), hubService.asked("knowledge-search").length - askedBefore], [true, false, "text/html;charset=utf-8", true, true, true, false, 0], "the saved document");
		} finally {
			frameWindow.URL.createObjectURL = originalObjectUrl;
			frameWindow.URL.revokeObjectURL = originalRevoke;
			frameWindow.HTMLAnchorElement.prototype.click = originalClick;
		}
	},

	async "the edges of a person and of a group name the records they come from"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "people");
		await pressTile(hubStage, "people/ada");
		await hubStage.find("[data-menu=person] menu-block > .menu-belongs ~ .menu-source-contact:last-child");
		await pressTile(hubStage, "people/bert");
		await hubStage.find("[data-menu=person] menu-block > .menu-belongs ~ .menu-source-member:last-child");
		await hubStage.press("[data-menu=person] button[data-arg='groups/work:home']");
		await hubStage.find("[data-menu=group] menu-block > .menu-people ~ .menu-source-people:last-child");
		await hubStage.find("[data-menu=group] menu-block > .menu-sessions ~ .menu-source-session:last-child");
	},

	async "the headings of a person and of a group have pictures of their own, and what only says something is a note"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		const bareHeadings = () => hubStage.findAll("menu-heading").filter((headNode) => hubStage.frameWindow.getComputedStyle(headNode, "::before").maskImage.includes("unknown.svg")).map((headNode) => headNode.className);
		await pressMode(hubStage, "people");
		await pressTile(hubStage, "people/ada");
		assertEqual([(await hubStage.find("[data-menu=person] .menu-belongs")).dataset.icon, (await hubStage.find("[data-menu=person] .menu-source-contact")).localName, bareHeadings()], ["group", "menu-note", []], "of a person");
		await pressTile(hubStage, "people/bert");
		await hubStage.press("[data-menu=person] button[data-arg='groups/work:home']");
		await hubStage.find("[data-menu=group] menu-note.menu-source-session");
		assertEqual(bareHeadings(), [], "of a group");
	},

	async "what was said is found, a find opens, and it leads to its session"(hubStage) {
		const hubService = createService({ "talk-search": () => ["talk-found", { more: false, entries: [{ device: "s1", member: "Bert", since: "2026-12-26T09:30:00Z", text: `${TEXT_START}Then **the LAMP**\n of the office.` }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.showTexts('button.tile[data-arg^="talk/"] > *', ["Bert", "… The hall is mended first. Then **the LAMP** of the office.", "Mend the lamp"]);
		assertEqual(hubService.asked("talk-search"), [{ query: "lamp" }], "requests");
		await hubStage.press('button.tile[data-arg^="talk/"]');
		await hubStage.until(() => hubStage.texts("[data-menu=said] menu-block > *").includes("Mend the lamp"), "the session in the pane");
		await hubStage.showTexts("[data-menu=said] dt.menu-said-at + dd", [new Date("2026-12-26T09:30:00Z").toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })]);
		await hubStage.press('button.tile[data-arg^="talk/"]');
		await hubStage.showTexts("screen.document view-block strong", ["the LAMP"]);
		await hubStage.showTexts("screen.document p.address", ["Mend the lamp"]);
	},

	async "the sections that answer a question stand first, under a heading of their own"(hubStage) {
		let isQuestion = true;
		const hubService = createService({ "knowledge-search": () => ["knowledge-found", { words: isQuestion ? ["paint", "lamp"] : [], more: false, entries: [{ source: "docs/lamps.md", section: "Order", snippet: `${TEXT_START}Then the LAMP of the office.` }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "who mends lamps?");
		await hubStage.showTexts('button.tile[data-arg^="answers/"] > *', ["Order", "… The hall is mended first. Then the LAMP of the office.", "docs/lamps.md"]);
		await hubStage.absent('button.tile[data-arg^="documents/"]');
		await hubStage.find("index-list index-header:first-of-type span[data-t=answers]");
		await hubStage.press('button.tile[data-arg^="answers/"]');
		await hubStage.find("[data-menu=document] button.menu-open, [data-menu=document] [data-command=open-document]");
		await hubStage.press('button.tile[data-arg^="answers/"]');
		await hubStage.showTexts("screen.document p.address", ["docs/lamps.md"]);
		await hubStage.press("screen.document header-side button.button-close");
		isQuestion = false;
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		await hubStage.absent('button.tile[data-arg^="answers/"]');
	},

	async "a find shows the piece around the first word, whatever its case"(hubStage) {
		const hubService = createService({ "talk-search": () => ["talk-found", { more: false, entries: [{ device: "s1", member: "Bert", since: "2026-12-26T09:30:00Z", text: `${TEXT_START}Then the lamp of the office.` }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "LAMP mended");
		await hubStage.showTexts('button.tile[data-arg^="talk/"] > span:first-of-type', ["… The hall is mended first. Then the lamp of the office."]);
	},

	async "a find that comes after the role has changed is dropped"(hubStage) {
		let answerSearch = null;
		let heldRole = "";
		const hubService = createService({ "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; },
			"knowledge-search": () => new Promise((giveAnswer) => { answerSearch = heldRole ? answerSearch : giveAnswer; }) });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => answerSearch !== null, "the search in documents");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		answerSearch(["knowledge-found", { more: false, entries: [{ source: "docs/hall.md", section: "The hall", snippet: "lamp" }] }]);
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await hubStage.absent('button.tile[data-arg^="documents/"]');
	},

	async "only the owner's words go to what was said, and the finds go with the role"(hubStage) {
		let heldRole = "";
		const hubService = createService({ "talk-search": () => ["talk-found", { more: false, entries: [{ device: "s1", member: "Bert", since: "2026-12-26T09:30:00Z", text: "A lamp" }] }],
			"act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; },
			"knowledge-search": () => (heldRole ? new Promise(() => {}) : ["knowledge-found", { more: false, entries: [{ source: "docs/hall.md", section: "The hall", snippet: "lamp" }] }]) });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="talk/"]');
		await hubStage.find('button.tile[data-arg^="documents/"]');
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.absent('button.tile[data-arg^="talk/"]');
		await hubStage.absent('button.tile[data-arg^="documents/"]');
		await hubStage.until(() => hubService.asked("knowledge-search").length === 2, "the documents are asked for in the new role");
		assertEqual(hubService.asked("talk-search").length, 1, "requests in what was said");
	},

	async "manuals: those for users and those for maintainers stand in groups, and one is read in the Hub"(hubStage) {
		const hubService = createService(MANUAL_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "manuals" } });
		await hubStage.showTexts(`${MANUAL_TILES} b`, ["The lamps of the farm", "farm/hall"]);
		assertEqual(hubStage.findAll("index-list button.fold").map((foldNode) => [foldNode.querySelector("[data-t]").dataset.t, foldNode.getAttribute("aria-expanded"), foldNode.parentNode.querySelector("small").textContent]), [["manuals-user", "true", "2"], ["manuals-maintainer", "false", "1"]], "the groups, which is open, and how many each holds");
		assertEqual(hubService.asked("manual-list"), [{ kind: "user" }, { kind: "maintainer" }], "the lists asked for");
		await hubStage.press("index-list button.fold[data-arg=maintainer]");
		await hubStage.showTexts(`${MANUAL_TILES} b`, ["How the lamps are made"]);
		await pressTile(hubStage, "manuals/maintainer:farm:lamps");
		assertEqual(hubStage.entryKeys("document"), ["open:manuals/maintainer:farm:lamps"], "the menu of a manual");
		await hubStage.pressEntry("document/open:manuals/maintainer:farm:lamps");
		await hubStage.showTexts("screen.document strong", ["every"]);
		await hubStage.showTexts("screen.document header-body b", ["How the lamps are made"]);
		await hubStage.showTexts("screen.document .address", ["farm/lamps"]);
		assertEqual([hubService.asked("manual-read"), hubStage.findAll("screen.document .card a").length], [[{ kind: "maintainer", name: "farm/lamps" }], 0], "what was read, and a file beside the manual is no link that leads out of the Hub");
		await hubStage.press("screen.document button.button-close");
		await hubStage.showTexts(`${MANUAL_TILES} b`, ["How the lamps are made"]);
	},

	async "manuals: a refusal shows its box, and the list says it did not answer"(hubStage) {
		await hubStage.open({ ...createService({ "manual-list": () => ["notify-error", { message: "manual-list", detail: "no manuals" }] }).openOptions, keptValues: { "portal.mode": "manuals" } });
		await closeRefusal(hubStage, "no manuals");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		assertEqual(hubStage.findAll("index-list button.fold").length, 0, "no empty group");
	},

	async "manuals: one who may not read them has no list, and the search asks for neither manuals nor commands"(hubStage) {
		const hubService = withoutCommands("manual-list", "manual-read", "help-search", "help-read");
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "manuals" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.pressEntry("index-mode/more-lists");
		assertEqual(hubStage.entryKeys("index-mode/more-lists").filter((entryKey) => entryKey.startsWith("manuals")), [], "the entry of the menu");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		assertEqual([hubService.asked("manual-list"), hubService.asked("help-search")], [[], []], "what was asked for");
	},

	async "plans: each stands by its state and says how much is done, and one is read with what is open first and a way to each of its parts"(hubStage) {
		const hubService = createService(PLAN_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "plans" } });
		await hubStage.showTexts(`${PLAN_TILES} b`, ["The lamps: the epic", "planning-1.md", "The first epic"]);
		assertEqual(hubStage.findAll("index-list index-header > :first-child").map((headNode) => headNode.dataset.t), ["plans-running", "plans-unknown", "plans-closed"], "the groups, none of them empty");
		assertEqual(hubStage.findAll(PLAN_TILES).map((tileNode) => [tileNode.querySelector("[data-t]").dataset.t, tileNode.querySelector("progress-line")?.textContent]), [["plan-epic", "2/5"], ["plan-plan", undefined], ["plan-epic", "4/4"]], "what each says");
		await pressTile(hubStage, "plans/epic-1.md");
		assertEqual(hubStage.entryKeys("document"), ["open:plans/epic-1.md"], "the menu of a plan");
		await hubStage.pressEntry("document/open:plans/epic-1.md");
		await hubStage.showTexts("screen.document header-body b", ["The lamps: the epic"]);
		assertEqual(hubService.asked("plan-read"), [{ name: "epic-1.md" }], "what was read");
		assertEqual([hubStage.find("screen.document h2[data-t=plan-open]") && true, hubStage.texts("screen.document progress-line"), hubStage.texts("screen.document .plan-open li")], [true, ["2/5"], ["S1 - The hall (2 open)", "S2 - The yard (1 open)"]], "what is open stands first");
		await hubStage.showTexts("screen.document nav li", ["The lamps: the epic", "S1 - The hall", "S2 - The yard"]);
		await hubStage.press("screen.document button.button-close");
		await pressTile(hubStage, "plans/epic-0.md");
		await hubStage.pressEntry("document/open:plans/epic-0.md");
		await hubStage.showTexts("screen.document header-body b", ["The first epic"]);
		await hubStage.absent("screen.document h2[data-t=plan-open]");
	},

	async "people: a team member opens with what it is for, its sessions, its files and what it may touch"(hubStage) {
		const signedSession = createSession();
		const hubService = createService({
			"restore-session": () => ["session-data", { ...signedSession, members: [...signedSession.members, { group: "team", account: "member:Cleo", name: "Cleo", kind: "member", tier: "" }] }],
			"member-read": ({ name }) => ["member-record", { name, state: "onvacation", facts: [{ name: "", text: "Looks after the **farm**." }, { name: "Reports to", text: "Bert" }], files: [{ name: "SKILL.md", bytes: 2048, isText: true }, { name: "mark.bin", bytes: 3, isText: false }], grants: [{ kind: "floor", access: "read", covers: "the farm", from: "its scope", ends: "" }] }],
			"member-file-read": ({ name, file }) => ["member-text", { name, file, text: "# Cleo\n\nIt **farms**.\n" }]
		});
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/member:Cleo");
		await hubStage.pressEntry("person/open:people/member:Cleo");
		await hubStage.showTexts("screen.document header-body b", ["Cleo"]);
		assertEqual(hubService.asked("member-read"), [{ name: "Cleo" }], "what was read");
		assertEqual(hubStage.findAll("screen.document h2[data-t]").map((headNode) => headNode.dataset.t), ["member-files", "member-grants"], "the cards of one that works on nothing");
		await hubStage.find("screen.document [data-t=member-away]");
		assertEqual(hubStage.texts("screen.document strong").slice(0, 2), ["farm", "Reports to"], "what it is for, and what it says of itself");
		assertEqual(hubStage.texts("screen.document block-table td"), ["the farm", "read", "its scope", ""], "what it may touch");
		assertEqual(hubStage.findAll("screen.document button[data-arg^='people/member:Cleo/']").map((fileNode) => fileNode.dataset.arg), ["people/member:Cleo/SKILL.md"], "only a text can be read");
		await hubStage.press("screen.document button[data-arg='people/member:Cleo/SKILL.md']");
		await hubStage.showTexts("screen.document strong", ["farms"]);
		assertEqual([hubService.asked("member-file-read"), hubStage.texts("screen.document header-body b")], [[{ name: "Cleo", file: "SKILL.md" }], ["Cleo", "SKILL.md"]], "the file, and its name");
		await hubStage.press("screen.document header-side button.button-close");
		await hubStage.find("screen.document [data-t=member-grants]");
	},

	async "people: a session is started with the member that was picked, and one who may not read members has no page"(hubStage) {
		const signedSession = createSession(), cleoRow = { group: "team", account: "member:Cleo", name: "Cleo", kind: "member", tier: "" };
		const sessionAnswer = { "restore-session": () => ["session-data", { ...signedSession, members: [...signedSession.members, cleoRow] }] };
		const hubService = createService({ ...sessionAnswer, "execute-action": () => ["action-done", { action: "launch", device: "s1" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/member:Cleo");
		await hubStage.pressEntry("person/start-with:Cleo");
		await hubStage.find("modal-screen form-row");
		assertEqual(hubStage.findAll("modal-screen input[type=checkbox]:checked").map((boxNode) => boxNode.value), ["Cleo"], "who is picked");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall");
		await hubStage.confirmBox("launch");
		await hubStage.find("screen.session");
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "coworking", member: "Cleo", also: "", goal: "Light the hall", name: "" }], "the start");
		const closedUser = { ...signedSession.user, offers: signedSession.user.offers.filter((commandName) => commandName !== "member-read") };
		const closedService = createService({ "restore-session": () => ["session-data", { ...signedSession, user: closedUser, members: [...signedSession.members, cleoRow] }] });
		await hubStage.open({ ...closedService.openOptions, keptValues: { "portal.mode": "people", "portal.only": "team" } });
		await pressTile(hubStage, "people/member:Cleo");
		assertEqual(hubStage.entryKeys("person").filter((entryKey) => entryKey.startsWith("open:")), [], "no page to open");
	},

	async "routines: each stands by whether it can be started, and one is read with its places first"(hubStage) {
		const hubService = createService(ROUTINE_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "routines" } });
		await hubStage.showTexts(`${ROUTINE_TILES} b`, ["The sweep", "The review", "bert.ghost.routine.md"]);
		assertEqual(hubStage.findAll("index-list index-header > :first-child").map((headNode) => headNode.dataset.t), ["routines-ready", "routines-members", "routines-closed"], "the groups");
		assertEqual(hubStage.texts(ROUTINE_TILES)[2].includes("nobody is set up as keeper-gone"), true, "why it cannot be started");
		await pressTile(hubStage, "routines/bert.review.routine.md");
		assertEqual(hubStage.entryKeys("routine"), ["open:routines/bert.review.routine.md", "start-routine:bert.review.routine.md"], "the menu of a routine");
		await hubStage.pressEntry("routine/open:routines/bert.review.routine.md");
		await hubStage.showTexts("screen.document header-body b", ["The review"]);
		assertEqual(hubService.asked("routine-read"), [{ name: "bert.review.routine.md" }], "what was read");
		assertEqual(hubStage.findAll("screen.document h2[data-t^=routine-]").map((headNode) => headNode.dataset.t), ["routine-executors", "routine-participants"], "who runs it, and who takes part");
		assertEqual(hubStage.findAll("screen.document [data-t^=place-how-]").map((wordNode) => wordNode.dataset.t), ["place-how-choose", "place-how-choose", "place-how-all", "place-how-none"], "how each place is filled");
	},

	async "routines: a start asks for each place that is picked, and the session opens"(hubStage) {
		const hubService = createService({ ...ROUTINE_ANSWERS, "execute-action": () => ["action-done", { action: "launch", device: "s1" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "routines" } });
		await pressTile(hubStage, "routines/bert.review.routine.md");
		await hubStage.pressEntry("routine/start-routine:bert.review.routine.md");
		await hubStage.find("modal-screen form-row");
		assertEqual(hubStage.findAll("modal-screen form-row select").length, 2, "one choice for each place to pick");
		await hubStage.press("modal-screen button.button-launch");
		assertEqual(hubService.asked("execute-action"), [], "nobody is picked, so nothing is asked");
		await hubStage.type("modal-screen form-row:nth-of-type(1) select", "Cleo");
		await hubStage.type("modal-screen form-row:nth-of-type(2) select", "Dora");
		await hubStage.type(`${fieldRow("goal")} textarea`, "Light the hall");
		await hubStage.confirmBox("launch");
		await hubStage.find("screen.session");
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "routine", routine: "bert.review.routine.md", member: "Cleo", also: "Dora,magic-*", goal: "Light the hall", name: "" }], "the start");
	},

	async "routines: one with nothing to pick starts with an empty box, one that is closed says why, and a refusal keeps the form"(hubStage) {
		const hubService = createService({ ...ROUTINE_ANSWERS, "execute-action": () => ["notify-error", { message: "refused", detail: "Bert is on vacation" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "routines" } });
		await pressTile(hubStage, "routines/bert.sweep.routine.md");
		await hubStage.pressEntry("routine/start-routine:bert.sweep.routine.md");
		await hubStage.press("modal-screen button.button-launch");
		await hubStage.until(() => hubStage.texts("modal-screen form-message")[0] === "Bert is on vacation", "the reason");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("execute-action"), [{ action: "launch", kind: "routine", routine: "bert.sweep.routine.md", member: "", also: "", goal: "", name: "" }], "the start");
		await pressTile(hubStage, "routines/bert.ghost.routine.md");
		const closedEntry = await hubStage.findEntry("routine/start-routine:bert.ghost.routine.md");
		assertEqual((closedEntry.closest("button") ?? closedEntry).getAttribute("aria-disabled") ?? String((closedEntry.closest("button") ?? closedEntry).disabled), "true", "no start");
	},

	async "routines: one who may not read them has no list, and the search finds one"(hubStage) {
		const closedService = withoutCommands("routine-list", "routine-read");
		await hubStage.open({ ...closedService.openOptions, keptValues: { "portal.mode": "routines" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.open(createService(ROUTINE_ANSWERS).openOptions);
		await hubStage.type("input[name=find]", "the sweep");
		await hubStage.showTexts(`${ROUTINE_TILES} b`, ["The sweep"]);
		assertEqual(closedService.asked("routine-list"), [], "asked for with no right to it");
	},

	async "plans: goals, backlogs, sketches and proposals stand under a head of their own, and a closed one in the archive"(hubStage) {
		const planEntry = (planName, planKind, planState = "unknown") => ({ name: planName, title: `The ${planKind}`, kind: planKind, state: planState, done: 0, total: 0, points: [] });
		const hubService = createService({ ...PLAN_ANSWERS, "plan-list": () => ["plan-names", { entries: [planEntry("planning-1.md", "plan"), planEntry("proposal-1.md", "proposal"), { ...planEntry("proposal-0.md", "proposal", "closed"), title: "The old proposal" }, planEntry("lamps.backlog.md", "backlog"), planEntry("hall.sketch.md", "sketch"), planEntry("note-daily-state-and-lock.md", "goal")] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "plans" } });
		await hubStage.showTexts(`${PLAN_TILES} b`, ["The goal", "The plan", "The backlog", "The sketch", "The proposal", "The old proposal"]);
		assertEqual(hubStage.findAll("index-list index-header > :first-child").map((headNode) => headNode.dataset.t), ["plans-goal", "plans-unknown", "plans-backlog", "plans-sketch", "plans-proposal", "plans-closed"], "the heads");
		assertEqual(hubStage.findAll(PLAN_TILES).map((tileNode) => tileNode.querySelector("[data-t]").dataset.t), ["plan-goal", "plan-plan", "plan-backlog", "plan-sketch", "plan-proposal", "plan-proposal"], "the kind each says");
		await pressTile(hubStage, "plans/lamps.backlog.md");
		await hubStage.pressEntry("document/open:plans/lamps.backlog.md");
		await hubStage.until(() => hubService.asked("plan-read").length === 1, "the backlog is read");
	},

	async "plans: a refusal shows its box, one who may not read them has no list, and the search finds one"(hubStage) {
		await hubStage.open({ ...createService({ "plan-list": () => ["notify-error", { message: "plan-list", detail: "no plans" }] }).openOptions, keptValues: { "portal.mode": "plans" } });
		await closeRefusal(hubStage, "no plans");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		const closedService = withoutCommands("plan-list", "plan-read");
		await hubStage.open({ ...closedService.openOptions, keptValues: { "portal.mode": "plans" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.open(createService(PLAN_ANSWERS).openOptions);
		await hubStage.type("input[name=find]", "first epic");
		await hubStage.showTexts(`${PLAN_TILES} b`, ["The first epic"]);
		assertEqual(closedService.asked("plan-list"), [], "asked for with no right to it");
	},

	async "schedule: what holds now, the week by the hour, and who is away"(hubStage) {
		await hubStage.open({ ...createService({ "schedule-read": () => scheduleAnswer(true, [{ member: "Bert", flag: "vacation", left: 7200 }, { member: "Cleo", flag: "overtime", left: 0 }]) }).openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.showTexts("index-list button.tile b", ["Bert", "Cleo"]);
		assertEqual(hubStage.findAll("schedule-now .chip > :first-child").map((wordNode) => wordNode.dataset.t), ["flag-worktime", "flag-overtime"], "what holds");
		assertEqual(hubStage.texts("schedule-now .chip")[0], "", "nothing beside a flag with no end");
		assertEqual(hubStage.findAll("schedule-now [data-t^=next-]").map((wordNode) => wordNode.dataset.t), ["next-worktime-ends"], "the next change");
		assertEqual(hubStage.texts("day-hours small"), ["07:00–20:00 20:00–24:00 ", ""], "the hours of each day");
		assertEqual(hubStage.findAll("day-hours small [data-t]").map((wordNode) => wordNode.dataset.t), ["flag-worktime", "flag-overtime", "s-schedule-free"], "what they are");
		assertEqual([hubStage.findAll("hour-strip > i.now").length, hubStage.findAll("hour-strip > i").findIndex((hourNode) => hourNode.className === "now")], [1, 10], "the hour of now");
		assertEqual(hubStage.findAll("index-list button.tile [data-t]").map((wordNode) => wordNode.dataset.t), ["flag-vacation", "away-until", "flag-overtime", "away-open"], "until when each is away");
	},
	async "schedule: who set a flag stands beside it, and nothing where nobody is known"(hubStage) {
		const [frameName, scheduleRecord] = scheduleAnswer(true, [{ member: "Bert", flag: "vacation", left: 7200, by: "ada" }, { member: "Cleo", flag: "overtime", left: 0, by: "" }]);
		const setFlags = scheduleRecord.flags.map((flagRow) => ({ ...flagRow, by: flagRow.name === "overtime" ? "ivy" : "" }));
		await hubStage.open({ ...createService({ "schedule-read": () => [frameName, { ...scheduleRecord, flags: setFlags }] }).openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.showTexts("index-list button.tile b", ["Bert", "Cleo"]);
		assertEqual(hubStage.findAll("schedule-now .chip").map((chipNode) => [chipNode.firstChild.dataset.t, chipNode.querySelector("[data-t=set-by]")?.parentNode.textContent.trim().endsWith("ivy") ?? false]), [["flag-worktime", false], ["flag-overtime", true]], "who set what holds");
		assertEqual(hubStage.findAll("index-list button.tile").map((tileNode) => tileNode.querySelector("[data-t=set-by]")?.parentNode.textContent.trim() ?? ""), ["ada", ""], "who set what a member has");
	},
	async "schedule: a vacation is set with its end, and ended, and overtime is set for the team"(hubStage) {
		let awayRows = [{ member: "Bert", flag: "vacation", left: 0 }];
		const hubService = createService({ "schedule-read": () => scheduleAnswer(false, awayRows), "schedule-flag": () => { awayRows = []; return ["schedule-set", {}]; } });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "schedule" } });
		await pressTile(hubStage, "schedule/vacation:Bert");
		await hubStage.pressEntry("away/end-away:vacation:Bert");
		await hubStage.find("modal-screen [data-t=q-end-vacation]");
		assertEqual(hubService.asked("schedule-flag"), [], "asked before a yes");
		await hubStage.confirmBox("end-away");
		await hubStage.absent("index-list button.tile");
		assertEqual(hubService.asked("schedule-flag"), [{ flag: "vacation", member: "Bert", act: "end", until: 0 }], "what was ended");
		await hubStage.press("index-list button.button-set-overtime");
		await hubStage.confirmBox("set-flag");
		await hubStage.until(() => hubService.asked("schedule-flag").length === 2, "overtime asked");
		assertEqual(hubService.asked("schedule-flag")[1], { flag: "overtime", member: "", act: "set", until: 0 }, "overtime of the team");
	},
	async "schedule: the owner changes the work time and the weekend, from what is set"(hubStage) {
		const hubService = createService({ "schedule-read": () => scheduleAnswer(false, []), "schedule-times": () => ["schedule-set", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.press("index-list button.button-set-work-time");
		await hubStage.find("modal-screen form-row");
		assertEqual(hubStage.findAll("modal-screen input[type=time]").map((clockInput) => clockInput.value), ["07:00", "20:00"], "the hours as they are");
		assertEqual(hubStage.findAll("modal-screen input[type=checkbox]").map((dayInput) => dayInput.checked), [true, true, true, true, true, false, false, false, false, false, false, false, true, true], "the days as they are");
		await hubStage.type("modal-screen input[type=time]", "08:30");
		await hubStage.confirmBox("set-flag");
		assertEqual(hubService.asked("schedule-times"), [{ start: "08:30", until: "20:00", days: "workdays", weekend: "sat,sun" }], "days that are all but the weekend stay so");
		await hubStage.until(() => hubService.asked("schedule-read").length === 2, "read again");
		await hubStage.press("index-list button.button-set-work-time");
		await hubStage.press("modal-screen input[type=checkbox]");
		await hubStage.confirmBox("set-flag");
		assertEqual(hubService.asked("schedule-times")[1], { start: "07:00", until: "20:00", days: "tue,wed,thu,fri", weekend: "sat,sun" }, "chosen days");
	},
	async "schedule: an admin sets overtime, and is offered no work time"(hubStage) {
		const ownSession = createSession();
		await hubStage.open({ ...createService({ "schedule-read": () => scheduleAnswer(false, []), "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "schedule-times") } }] }).openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.find("index-list button.button-set-overtime");
		assertEqual(hubStage.findAll("index-list button.button-set-work-time").length, 0, "the owner alone changes it");
	},
	async "schedule: an admin sets a planned maintenance with its end, and ends it"(hubStage) {
		const hubService = createService({ "schedule-read": () => scheduleAnswer(false, [], hubService.asked("schedule-flag").length === 1), "schedule-flag": () => ["schedule-set", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.press("index-list button.button-set-maintenance");
		await hubStage.find("modal-screen form-row.required input[type=datetime-local]");
		await hubStage.type("modal-screen input[type=datetime-local]", "2031-02-03T04:05");
		await hubStage.confirmBox("set-flag");
		await hubStage.press("index-list button.button-end-maintenance");
		await hubStage.confirmBox("end-maintenance");
		await hubStage.find("index-list button.button-set-maintenance");
		assertEqual(hubService.asked("schedule-flag"), [{ flag: "planned-maintenance", member: "", act: "set", until: Date.parse("2031-02-03T04:05") / 1000 }, { flag: "planned-maintenance", member: "", act: "end", until: 0 }], "what was sent");
	},
	async "schedule: one who only reads it is offered no act"(hubStage) {
		const ownSession = createSession();
		await hubStage.open({ ...createService({ "schedule-read": () => scheduleAnswer(true, [{ member: "Bert", flag: "vacation", left: 0 }]), "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => !["schedule-flag", "schedule-times"].includes(commandName)) } }] }).openOptions, keptValues: { "portal.mode": "schedule" } });
		await hubStage.showTexts("index-list button.tile b", ["Bert"]);
		assertEqual(hubStage.findAll("index-list index-header > button:not(.fold)").length, 0, "buttons in the heads");
	},
	async "subsystems: the installed stand before the missing, each says what it is, and one is read"(hubStage) {
		const hubService = createService(SUBSYSTEM_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "subsystems" } });
		await hubStage.showTexts(`${SUBSYSTEM_TILES} b`, [".local", "deploy", "agents", "remote"]);
		assertEqual(hubStage.findAll("index-list index-header > :first-child").map((headNode) => headNode.dataset.t), ["subsystems-installed", "subsystems-missing"], "the groups");
		assertEqual(hubStage.findAll(`${SUBSYSTEM_TILES} [data-t]`).map((wordNode) => wordNode.dataset.t), ["subsystem-local", "subsystem-deploy", "subsystem-agents", "subsystem-remote"], "what each is");
		await pressTile(hubStage, "subsystems/deploy");
		await hubStage.pressEntry("subsystem/open:subsystems/deploy");
		await hubStage.showTexts("screen.document header-body b", ["deploy"]);
		await hubStage.showTexts("screen.document .address", ["git@rig.example:tools/deploy.git"]);
		assertEqual([hubService.asked("subsystem-read"), hubStage.texts("screen.document strong")], [[{ name: "deploy" }], ["deploys"]], "what was read, and its text");
	},
	async "subsystems: an act asks first, an uninstall asks for the name, and its task opens"(hubStage) {
		const startedTask = { ...TASK_ROWS[0], id: "task-9", name: "Install remote", line: "deploy", state: "running" };
		const hubService = createService({ ...SUBSYSTEM_ANSWERS, "tasks-read": readTasks, "task-output": readOutput, "subsystem-run": () => ["deploy-task", { task: "task-9" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "subsystems" } });
		await pressTile(hubStage, "subsystems/.local");
		assertEqual(hubStage.entryKeys("subsystem"), ["open:subsystems/.local"], "the base has no act");
		await hubStage.find("[data-menu=subsystem] .menu-s-subsystem-base");
		await pressTile(hubStage, "subsystems/agents");
		assertEqual(hubStage.entryKeys("subsystem"), ["open:subsystems/agents", "subsystem-update:agents/update"], "the console of the Hub is only updated");
		await hubStage.find("[data-menu=subsystem] .menu-s-subsystem-console");
		await pressTile(hubStage, "subsystems/deploy");
		assertEqual(hubStage.entryKeys("subsystem"), ["open:subsystems/deploy", "subsystem-update:deploy/update", "subsystem-uninstall:deploy/uninstall"], "what goes stands last");
		await hubStage.pressEntry("subsystem/subsystem-uninstall:deploy/uninstall");
		await hubStage.find("modal-screen [data-t=q-subsystem-uninstall]");
		assertEqual(hubStage.findAll("modal-screen input").length, 1, "the name is typed first");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("subsystem-run"), [], "asked before a yes");
		await pressTile(hubStage, "subsystems/remote");
		await hubStage.pressEntry("subsystem/subsystem-install:remote/install");
		await hubStage.press("modal-screen button.button-subsystem-install");
		await hubStage.until(() => hubService.asked("subsystem-run").length === 1, "asked");
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [startedTask] });
		await hubStage.showTexts("screen.task header-body b", ["Install remote"]);
		assertEqual(hubService.asked("subsystem-run"), [{ name: "remote", act: "install" }], "what was asked");
	},
	async "subsystems: all are updated from the head of the list, and one who only reads has no act"(hubStage) {
		const hubService = createService({ ...SUBSYSTEM_ANSWERS, "subsystem-run": () => ["notify-error", { message: "refused", detail: "a build is under way" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "subsystems" } });
		await hubStage.press("index-list button.button-subsystem-update-all");
		await hubStage.press("modal-screen button.button-subsystem-update");
		await hubStage.until(() => hubStage.texts("modal-screen form-message, modal-screen view-text").some((shownText) => shownText.includes("a build is under way")), "why not");
		assertEqual(hubService.asked("subsystem-run"), [{ name: "all", act: "update" }], "what was asked");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		await hubStage.open({ ...createService({ ...SUBSYSTEM_ANSWERS, "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "subsystem-run") } }]; } }).openOptions, keptValues: { "portal.mode": "subsystems" } });
		await pressTile(hubStage, "subsystems/deploy");
		assertEqual([hubStage.entryKeys("subsystem"), hubStage.findAll("index-list button.button-subsystem-update-all").length], [["open:subsystems/deploy"], 0], "an admin who is not the owner");
	},
	async "subsystems: a rig with nothing that runs tasks says so"(hubStage) {
		await hubStage.open({ ...createService({ "subsystem-list": () => ["subsystem-names", { isMissing: true, entries: SUBSYSTEM_ROWS.map((rowData) => ({ ...rowData, acts: [] })) }] }).openOptions, keptValues: { "portal.mode": "subsystems" } });
		await hubStage.find("index-list p[data-t=s-subsystems-no-tasks]");
		await hubStage.absent("index-list button.button-subsystem-update-all");
	},
	async "places: workspaces stand before folders, each says what it is, and one is read with what stands in it"(hubStage) {
		const hubService = createService(PLACE_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "places" } });
		await hubStage.showTexts(`${PLACE_TILES} b`, ["Ws Lamps", "Old Hall"]);
		assertEqual(hubStage.findAll("index-list index-header > :first-child").map((headNode) => headNode.dataset.t), ["places-workspace", "places-directory"], "the groups");
		assertEqual(hubStage.findAll(PLACE_TILES).map((tileNode) => [tileNode.textContent.match(/\/\S+/u)?.[0] ?? "", tileNode.textContent.includes("2"), [...tileNode.querySelectorAll("[data-t]")].map((wordNode) => wordNode.dataset.t)]), [["", true, ["place-here", "place-sessions"]], ["", false, ["place-absent"]]], "what each says, and no path");
		await pressTile(hubStage, "places/ws-lamps");
		await hubStage.pressEntry("document/open:places/ws-lamps");
		await hubStage.showTexts("screen.document header-body b", ["Ws Lamps"]);
		assertEqual(hubService.asked("place-read"), [{ name: "ws-lamps" }], "what was read");
		await hubStage.showTexts("screen.document .address", ["/work/ws-lamps"]);
		assertEqual(hubStage.findAll("screen.document .chips [data-t]").map((wordNode) => wordNode.dataset.t), ["place-here", "place-read-write"], "its marks");
		assertEqual(hubStage.findAll("screen.document h2[data-t]").map((headNode) => headNode.dataset.t), ["place-stands", "place-commands"], "a group with nothing in it does not stand");
		await hubStage.showTexts("screen.document pane-block b", ["LampConsole.sh", "", "Build the lamps"]);
		assertEqual([hubStage.findAll("screen.document pane-block [data-t]").map((wordNode) => wordNode.dataset.t), hubStage.findAll("screen.document pane-block button").length], [["stands-console", "stands-team-data-root"], 0], "what each thing is, and nothing is run from here");
		await hubStage.showTexts("screen.document dl dd", ["workspace"]);
	},

	async "places: a refusal shows its box, one who may not read them has no list, and the search finds one"(hubStage) {
		await hubStage.open({ ...createService({ "place-list": () => ["notify-error", { message: "place-list", detail: "no places" }] }).openOptions, keptValues: { "portal.mode": "places" } });
		await closeRefusal(hubStage, "no places");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		const closedService = withoutCommands("place-list", "place-read");
		await hubStage.open({ ...closedService.openOptions, keptValues: { "portal.mode": "places" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.open(createService(PLACE_ANSWERS).openOptions);
		await hubStage.type("input[name=find]", "ws-lamps");
		await hubStage.showTexts(`${PLACE_TILES} b`, ["Ws Lamps"]);
		assertEqual(closedService.asked("place-list"), [], "asked for with no right to it");
	},

	async "deploys: each project says how many hosts it goes to, and one is read with what its deploy stands on"(hubStage) {
		const hubService = createService(DEPLOY_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await hubStage.showTexts(`${DEPLOY_TILES} b`, ["farm/hall", "farm/yard"]);
		assertEqual(hubStage.findAll(DEPLOY_TILES).map((tileNode) => [tileNode.querySelector("span [data-t]").dataset.t, tileNode.querySelector("span").textContent.trim()]), [["deploy-targets", "2"], ["deploy-targets", "1"]], "what each says");
		assertEqual(hubStage.findAll(DEPLOY_TILES).map((tileNode) => [tileNode.querySelector(".state")?.dataset.state, tileNode.querySelector("time")?.dateTime.slice(0, 16)]), [["queued", "2026-09-21T15:13"], [undefined, undefined]], "the last deploy, where there was one");
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.showTexts("screen.document header-body b", ["farm/hall"]);
		assertEqual(hubService.asked("deploy-read"), [{ name: "farm/hall" }], "what was read");
		assertEqual(hubStage.findAll("screen.document h2[data-t]").map((headNode) => headNode.dataset.t), ["deploy-hosts", "deploy", "deploy-runs", "deploy-scripts", "deploy-folders", "deploy-steps", "deploy-settings"], "the groups");
		await hubStage.showTexts("screen.document .fact-rows b", ["hall.example.org:22", "attic.example.org:22", "", "data/lamps", "host/first.txt", "host/second.txt", "LAMP_PASS"]);
		assertEqual(hubStage.texts("screen.document ol.fact-rows b"), ["host/first.txt", "host/second.txt"], "the steps, numbered");
		assertEqual([hubStage.findAll("screen.document [data-t=deploy-kind-full]").length, hubStage.findAll("screen.document .fact-rows time")[0].dateTime.slice(0, 10)], [1, "2026-09-21"], "the script made here");
		assertEqual(hubStage.findAll("screen.document li:has([data-t=deploy-from])").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.textContent.includes("farm/base")]), [["host/first.txt", true], ["LAMP_PASS", true]], "only what another project brings names it");
		assertEqual(hubStage.findAll("screen.document p[data-t]").map((noteNode) => noteNode.dataset.t), ["deploy-note", "deploy-no-values"], "that no host was asked, and no value is shown");
	},

	async "deploys: what changed since the last one, and the files not taken in yet, stand before the start"(hubStage) {
		const fileNames = Array.from({ length: 12 }, (_, fileIndex) => `data/lamp-${fileIndex + 1}.txt`);
		let factData = {
			compare: "changed", keys: [{ target: "hall.example.org:22", state: "found", where: "" }, { target: "attic.example.org:22", state: "found", where: "" }], requires: [{ name: "farm-base" }],
			changes: [{ change: "removed", kind: "step", what: "step host/old.txt (from farm/hall)" }, { change: "added", kind: "folder", what: "folder data/new" }], files: fileNames.map((fileName) => ({ change: "changed", path: fileName })), uningested: [{ file: "data/lamp-1.txt" }],
			commit: "changed", uncommitted: [{ change: "changed", path: "data/lamp-2.txt" }, { change: "removed", path: "data/old lamp.txt" }]
		};
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, factFrame] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...factFrame, ...factData }]; } }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document h2[data-t=deploy-changes]");
		assertEqual(hubStage.findAll("screen.document h2[data-t]").map((headNode) => headNode.dataset.t), ["deploy-hosts", "deploy-changes", "deploy-uningested", "deploy-uncommitted", "deploy", "deploy-runs", "deploy-scripts", "deploy-folders", "deploy-steps", "deploy-settings", "deploy-requires"], "the groups");
		assertEqual(hubStage.findAll("screen.document .card:has(h2[data-t=deploy-changes]) li:has(.state)").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.querySelector(".state").dataset.state]), [["step host/old.txt (from farm/hall)", "removed"], ["folder data/new", "added"], ...fileNames.map((fileName) => [fileName, "changed"])], "each change, with what became of it, those of the plan before the files");
		assertEqual([hubStage.findAll("screen.document details li").length, hubStage.findAll("screen.document details > summary.more-items").map((moreNode) => moreNode.dataset.count)], [7, ["7"]], "what goes past five is folded, and counted");
		// the window of a test has a mouse, so the rules for a finger are put in force here
		const fingerSheet = new hubStage.frameWindow.CSSStyleSheet();
		fingerSheet.replaceSync((await (await fetch(hubStage.findAll("link[href*='mlt-blocks.css']")[0].href)).text()).replaceAll("(pointer: coarse)", "all"));
		hubStage.frameWindow.document.adoptedStyleSheets = [fingerSheet];
		assertEqual(hubStage.findAll("screen.document details summary")[0].getBoundingClientRect().height >= 44, true, "a finger can hit the line that unfolds it");
		assertEqual(hubStage.findAll("screen.document .card:has(h2[data-t=deploy-uningested]) :is(b, button[mlt-click=ask-build])").map((rowNode) => rowNode.textContent.trim()), ["data/lamp-1.txt", ""], "the file, and the way to take it in");
		assertEqual(hubStage.findAll("screen.document .card:has(h2[data-t=deploy-uncommitted]) li").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.querySelector(".state").dataset.state]), [["data/old lamp.txt", "removed"], ["data/lamp-2.txt", "changed"]], "each file that is not committed, with its state");
		assertEqual([hubStage.findAll("screen.document [data-t=deploy-key-found]").length, hubStage.texts("screen.document .card:has(h2[data-t=deploy-requires]) b")], [2, ["farm-base"]], "a key for each host, and what it requires");
		for (const compareState of ["same", "none"]) {
			factData = { compare: compareState, commit: compareState, keys: [], requires: [], changes: [], files: [], uningested: [], uncommitted: [] };
			await hubStage.press("screen.document button[mlt-click=back-to-index]");
			await pressTile(hubStage, "deploys/farm:hall");
			await hubStage.pressEntry("document/open:deploys/farm:hall");
			await hubStage.find(`screen.document .card > p[data-t=deploy-compare-${compareState}]`);
			await hubStage.find(`screen.document .card > p[data-t=deploy-commit-${compareState}]`);
			assertEqual(hubStage.findAll("screen.document :is(h2[data-t=deploy-uningested], h2[data-t=deploy-requires], details)").length, 0, "no empty group");
		}
	},

	async "deploys: a project whose last deploy failed stands on the first screen, and is gone once one went well"(hubStage) {
		let lastState = "failed";
		const FAILED_HEAD = "screen.index index-list [data-t=failed-deploys]", hubService = createService({ ...DEPLOY_ANSWERS, "deploy-list": () => ["deploy-projects", { entries: [
			{ name: "farm/hall", targets: 2, last: { way: "files", state: lastState, at: 1790003600, by: "ivy" } }, { name: "farm/yard", targets: 1, last: { way: "full", state: "done", at: 1790003500, by: "ivy" } }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find(FAILED_HEAD);
		assertEqual(hubStage.texts(`${DEPLOY_TILES} b`), ["farm/hall"], "the failed one alone");
		lastState = "done";
		await hubStage.press("button[data-arg=sessions]");
		await hubStage.press("button[data-arg=home]");
		await hubStage.absent(FAILED_HEAD);
		assertEqual(hubStage.findAll(DEPLOY_TILES).length, 0, "no project where none failed");
	},

	async "deploys: a host that gave no answer stands on the first screen, its page names what stands on it, and one that answers leaves"(hubStage) {
		const SILENT_HEAD = "screen.index index-list [data-t=silent-hosts]";
		const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-list": () => [DEPLOY_ANSWERS["deploy-list"]()[0], { ...DEPLOY_ANSWERS["deploy-list"]()[1], hosts: [
			{ name: "attic.example.org:22", projects: ["farm/hall", "farm/yard"], state: "unknown", at: 1790003600, reached: 1789900000 }, { name: "hall.example.org:22", projects: ["farm/hall"], state: "reached", at: 1790003600, reached: 1790003600 }, { name: "shed.example.org:22", projects: ["farm/yard"] }] }],
			"deploy-host-check": () => ["deploy-host", { state: "reached", at: 1790007200, reached: 1790007200 }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find(SILENT_HEAD);
		assertEqual(hubStage.texts("index-list button.tile[data-arg^='hosts/'] b"), ["attic.example.org:22"], "the silent one alone");
		await pressTile(hubStage, "hosts/attic.example.org:22");
		await hubStage.pressEntry("host/open:hosts/attic.example.org:22");
		await hubStage.find("screen.document [data-t=deploy-host-unknown]");
		assertEqual(hubStage.findAll("screen.document .card:has(> h2[data-t=host-check]) time").map((timeNode) => timeNode.dateTime.slice(0, 10)), ["2026-09-21", "2026-09-20"], "when it was asked, and when it last answered");
		assertEqual(hubStage.texts("screen.document .card:has(> h2[data-t=host-projects]) b"), ["farm/hall", "farm/yard"], "what stands on it");
		await hubStage.press("screen.document button[mlt-click=check-hosts]");
		await hubStage.find("screen.document [data-t=deploy-host-reached]");
		assertEqual(hubService.asked("deploy-host-check"), [{ name: "attic.example.org:22" }], "that host alone is asked");
		await hubStage.press("screen.document button[data-arg='deploys/farm:yard']");
		await hubStage.until(() => hubService.asked("deploy-read").length === 1, "its project opens");
		await hubStage.press("screen.document button[mlt-click=back-to-index]");
		await hubStage.absent(SILENT_HEAD);
	},

	async "routing: each router says what waits for it, and one is read with what goes first"(hubStage) {
		const hubService = createService(ROUTING_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "routing" } });
		await hubStage.showTexts("index-list button.tile[data-arg^='routing/'] b", ["farm/gate", "farm/fence"]);
		assertEqual(hubStage.findAll("index-list button.tile[data-arg^='routing/']").map((tileNode) => [...tileNode.querySelectorAll("span [data-t]")].map((wordNode) => wordNode.dataset.t)), [["routing-last", "routing-waiting"], ["routing-unapplied"]], "what each tile says");
		await pressTile(hubStage, "routing/farm:gate");
		await hubStage.pressEntry("document/open:routing/farm:gate");
		await hubStage.find("screen.document h2[data-t=routing-changes]");
		assertEqual(hubService.asked("routing-read").at(-1), { name: "farm/gate" }, "what was read");
		assertEqual(hubStage.findAll("screen.document .card:has(> h2[data-t=routing-changes]) li").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.querySelector(".state").dataset.state, rowNode.querySelector("small:last-child").textContent]), [["old.example.org", "removed", "targets"], ["shop.example.org", "changed", "dns target"]], "each change, with the fields of a changed one");
		assertEqual([hubStage.findAll("screen.document [data-t=routing-goes-note]").length, hubStage.texts("screen.document details summary").map((sumText) => sumText.trim())], [1, ["servers 1", "targets 2"]], "the warning, and what the file holds");
		assertEqual(hubStage.texts("screen.document .card:has(> h2[data-t=routing-holds]) > p:not([data-t])"), ["version"], "a section of one value has no count");
	},
	async "routing: with no apply from here nothing is compared, and with no change it says so"(hubStage) {
		for (const [routerName, stateWord] of [["farm/fence", "routing-never"], ["farm/gate", "routing-same"]]) {
			await hubStage.open({ ...createService({ ...ROUTING_ANSWERS, "routing-read": (askedData) => { const [frameName, routingFacts] = ROUTING_ANSWERS["routing-read"](askedData); return [frameName, { ...routingFacts, ...askedData.name && { changes: [] } }]; } }).openOptions, keptValues: { "portal.mode": "routing" } });
			await pressTile(hubStage, `routing/${routerName.replace("/", ":")}`);
			await hubStage.pressEntry(`document/open:routing/${routerName.replace("/", ":")}`);
			await hubStage.find(`screen.document .card > p[data-t=${stateWord}]`);
		}
	},
	async "routing: one is applied after its name is typed, with the plan that was read, what goes named first, and its task opens"(hubStage) {
		let isRefused = true;
		const startedTask = { ...TASK_ROWS[1], id: "task-9", name: "farm/gate", line: "deploy", state: "running" };
		const hubService = createService({ ...ROUTING_ANSWERS, "tasks-read": readTasks, "task-output": readOutput, "routing-apply": () => isRefused ? ["notify-error", { message: "refused", detail: "the plan of farm/gate is not the one that was shown, read it again" }] : ["routing-task", { task: "task-9" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "routing" } });
		await pressTile(hubStage, "routing/farm:gate");
		await hubStage.pressEntry("document/open:routing/farm:gate");
		await hubStage.press("screen.document button[mlt-click=ask-routing]");
		await hubStage.find("modal-screen [data-t=routing-goes]");
		assertEqual(hubStage.texts("modal-screen .changes del"), ["old.example.org"], "what goes off the router is named");
		await hubStage.type("modal-screen form-review input", "farm");
		await hubStage.press("modal-screen button.button-routing-apply");
		assertEqual(hubService.asked("routing-apply"), [], "a name typed in part applies nothing");
		await hubStage.type("modal-screen form-review input", "farm/gate");
		await hubStage.press("modal-screen button.button-routing-apply");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("read it again")), "the refusal in the words of the rig");
		assertEqual(hubService.asked("routing-apply"), [{ name: "farm/gate", plan: "00aa11" }], "what was asked");
		isRefused = false;
		await hubStage.press("modal-screen button.button-routing-apply");
		await hubStage.type("modal-screen form-review input", "farm/gate");
		await hubStage.press("modal-screen button.button-routing-apply");
		await hubStage.until(() => hubService.asked("routing-apply").length === 2, "asked again");
		const listReads = hubService.asked("routing-read").filter(({ name: routerName }) => !routerName).length;
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [startedTask] });
		await hubStage.showTexts("screen.task header-body b", ["farm/gate"]);
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [{ ...startedTask, state: "done", status: 0 }] });
		await hubStage.until(() => hubService.asked("routing-read").filter(({ name: routerName }) => !routerName).length === listReads + 1, "its end brings the list anew");
	},
	async "routing: who may only read it is offered no apply"(hubStage) {
		await hubStage.open({ ...createService({ ...ROUTING_ANSWERS, "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "routing-apply") } }]; } }).openOptions, keptValues: { "portal.mode": "routing" } });
		await pressTile(hubStage, "routing/farm:gate");
		await hubStage.pressEntry("document/open:routing/farm:gate");
		await hubStage.find("screen.document h2[data-t=routing-changes]");
		assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-routing]").length, 0, "an apply is offered");
	},
	async "deploys: the list of hosts names each with its last check, and asks them all"(hubStage) {
		const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-list": () => ["deploy-projects", { entries: [], hosts: [{ name: "attic.example.org:22", projects: ["farm/hall"], state: "unknown", at: 1790003600 }, { name: "shed.example.org:22", projects: ["farm/yard"] }] }],
			"deploy-host-check": ({ name: hostName }) => ["deploy-host", { state: hostName.startsWith("shed") ? "reached" : "unknown", at: 1790007200 }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "hosts" } });
		await hubStage.find("index-list [data-t=host-never]");
		await hubStage.press("index-list button[mlt-click=check-hosts]");
		await hubStage.find("index-list [data-t=deploy-host-reached]");
		await hubStage.absent("index-list [data-t=host-never]");
		assertEqual(hubService.asked("deploy-host-check"), [{ name: "attic.example.org:22" }, { name: "shed.example.org:22" }], "each is asked once");
	},

	async "deploys: a failed deploy says at its host where it stopped and why, opens its output, starts again, and its output leads back"(hubStage) {
		const failedTask = { id: "task-0", line: "deploy", action: "deploy-steps", name: "farm/hall", asked: "2026-12-26T10:00:03Z", state: "failed", status: 1, projects: ["farm/hall"] };
		const hubService = createService({ ...DEPLOY_ANSWERS, "tasks-read": () => ["task-items", { lines: [{ name: "deploy", way: "queue" }], tasks: [failedTask], next: null }], "task-output": () => ["task-text", { task: "task-0", position: 0, text: "", next: 0, isMore: false }], "deploy-start": () => ["deploy-task", { task: "task-0" }],
			"deploy-read": (askedData) => { const [frameName, deployFacts] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...deployFacts, runs: [deployFacts.runs[1]], faults: [{ host: "attic.example.org:22", step: "host/second.txt", reason: "no space is left" }] }]; } });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		const faultCard = await hubStage.find("screen.document .card:has(> h2[data-t=deploy-faults])");
		assertEqual(faultCard, hubStage.findAll("screen.document .card")[0], "it stands first");
		assertEqual(["attic.example.org:22", "host/second.txt", "no space is left"].filter((factText) => !faultCard.textContent.includes(factText)), [], "the host, the step and the reason");
		await hubStage.press("screen.document .card:has(> h2[data-t=deploy-faults]) button[mlt-click=ask-deploy]");
		await hubStage.find("modal-screen [data-t=deploy-kind-exec]");
		await hubStage.type("modal-screen form-review input", "farm/hall");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.find("screen.task");
		assertEqual(hubService.asked("deploy-start"), [{ name: "farm/hall", plan: "11-22", way: "steps" }], "the way that failed is the way that starts");
		await hubStage.pressEntry("task/deploy-page:deploys/farm:hall");
		await hubStage.press("screen.document .card:has(> h2[data-t=deploy-faults]) button[mlt-click=open]");
		await hubStage.find("screen.task");
		await hubStage.pressEntry("task/deploy-page:deploys/farm:hall");
		await hubStage.find("screen.document .card > h2[data-t=deploy-faults]");
	},

	async "deploys: another language is chosen: the times of the open page follow, and nothing is read again"(hubStage) {
		const hubService = createService(DEPLOY_ANSWERS);
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys", "portal.lang": "en" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document .fact-rows time");
		const timesBefore = hubStage.texts("screen.document time");
		assertEqual(timesBefore.every((timeText) => /Sep/.test(timeText)), true, "the times in English");
		await hubStage.pressEntry("interface/interface-language:ru");
		await hubStage.until(() => hubStage.texts("screen.document time").length === timesBefore.length && hubStage.texts("screen.document time").every((timeText) => /сент/.test(timeText)), "every time of the page in Russian");
		assertEqual(hubService.asked("deploy-read").length, 1, "how often the project was read");
	},

	async "deploys: a host with no ssh key says where the key is looked for, and nothing can be started"(hubStage) {
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, factFrame] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...factFrame, compare: "none", changes: [], files: [], uningested: [], requires: [], keys: [{ target: "hall.example.org:22", state: "found", where: "" }, { target: "attic.example.org:22", state: "missing", where: "/home/ivy/.ssh" }] }]; } }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document p[data-t=deploy-no-key]");
		assertEqual(hubStage.findAll("screen.document li:has([data-t^=deploy-key-])").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.querySelector("[data-t]").dataset.t, rowNode.textContent.includes("/home/ivy/.ssh")]), [["hall.example.org:22", "deploy-key-found", false], ["attic.example.org:22", "deploy-key-missing", true]], "each host with its key");
		assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-deploy]").length, 0, "no start is offered");
	},

	async "deploys: the hosts are asked at one press, and each says whether it answered, and when"(hubStage) {
		const hostStates = { "hall.example.org:22": "reached", "attic.example.org:22": "unknown" };
		let isRefused = true;
		const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-host-check": ({ name: hostName }) => isRefused ? ["notify-error", { message: "refused", detail: "no such host" }] : ["deploy-host", { state: hostStates[hostName], at: 1790003600 }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.press("screen.document button[mlt-click=check-hosts]");
		await closeRefusal(hubStage, "no such host");
		assertEqual(hubStage.findAll("screen.document [data-t^=deploy-host-]").length, 0, "a refusal says nothing of a host");
		isRefused = false;
		await hubStage.press("screen.document button[mlt-click=check-hosts]");
		await hubStage.find("screen.document [data-t=deploy-host-unknown]");
		assertEqual(hubStage.findAll("screen.document li:has([data-t^=deploy-host-])").map((rowNode) => [rowNode.querySelector("b").textContent, rowNode.querySelector("[data-t^=deploy-host-]").dataset.t, rowNode.querySelector("time").dateTime.slice(0, 10)]), [["hall.example.org:22", "deploy-host-reached", "2026-09-21"], ["attic.example.org:22", "deploy-host-unknown", "2026-09-21"]], "each host");
		assertEqual(hubService.asked("deploy-host-check").slice(-2), [{ name: "hall.example.org:22" }, { name: "attic.example.org:22" }], "what was asked");
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "deploy-host-check") } }]; } }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document h2[data-t=deploy-hosts]");
		assertEqual(hubStage.findAll("button[mlt-click=check-hosts]").length, 0, "who may not ask a host is offered no check");
	},

	async "deploys: the end of a deploy brings what its hosts answered after it, with nothing pressed, and another task asks for nothing"(hubStage) {
		let isDeployed = false;
		const deployTask = { ...TASK_ROWS[1], id: "task-9", name: "farm/hall", line: "deploy", state: "running" };
		const hubService = createService({ ...DEPLOY_ANSWERS, "tasks-read": () => ["task-items", { lines: TASK_LINES, tasks: [deployTask], next: null }], "deploy-list": () => ["deploy-projects", { entries: [{ name: "farm/hall", targets: 1 }], hosts: [{ name: "attic.example.org:22", projects: ["farm/hall"], ...isDeployed ? { state: "unknown", at: 1790003600 } : {} }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => hubService.asked("deploy-list").length === 1, "the list is read for the first screen");
		isDeployed = true;
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [{ ...deployTask, state: "done", status: 0 }] });
		await hubStage.find("screen.index index-list [data-t=silent-hosts]");
		assertEqual([hubService.asked("deploy-list").length, hubStage.texts("index-list button.tile[data-arg^='hosts/'] b")], [2, ["attic.example.org:22"]], "read once more, and the silent one stands there");
		await hubStage.press("button[data-arg=tasks]");
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [{ ...TASK_ROWS[2], id: "task-8", line: "build", state: "done", status: 0 }] });
		await hubStage.find("index-list button.tile[data-arg='tasks/task-8']");
		assertEqual(hubService.asked("deploy-list").length, 2, "the end of a build changes no host");
	},

	async "deploys: one is started after its name is typed, with the plan that was read, and its task opens"(hubStage) {
		let isRefused = true;
		const startedTask = { ...TASK_ROWS[1], id: "task-9", name: "farm/hall", line: "deploy", state: "running" };
		const hubService = createService({ ...DEPLOY_ANSWERS, "tasks-read": readTasks, "task-output": readOutput, "deploy-start": () => isRefused ? ["notify-error", { message: "refused", detail: "the plan of farm/hall is not the one that was shown, read it again" }] : ["deploy-task", { task: "task-9" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document button[mlt-click=ask-deploy]");
		assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-deploy]").map((buttonNode) => [buttonNode.className, buttonNode.dataset.arg]), [["button-deploy-kind-full", "full"], ["button-deploy-kind-sync", "files"], ["button-deploy-kind-exec", "steps"]], "the three ways");
		await hubStage.press("screen.document button[data-arg=files]");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("hall.example.org:22, attic.example.org:22")), "each host is named");
		assertEqual(hubStage.findAll("modal-screen [data-t=deploy-kind-sync]").length, 1, "the way is named");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.type("modal-screen form-review input", "farm");
		await hubStage.press("modal-screen button.button-deploy");
		assertEqual(hubService.asked("deploy-start"), [], "a name typed in part starts nothing");
		await hubStage.type("modal-screen form-review input", "farm/hall");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("read it again")), "the refusal in the words of the rig");
		assertEqual(hubService.asked("deploy-start"), [{ name: "farm/hall", plan: "11-22", way: "files" }], "what was asked");
		isRefused = false;
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.type("modal-screen form-review input", "farm/hall");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.until(() => hubService.asked("deploy-start").length === 2, "asked again");
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [startedTask] });
		await hubStage.showTexts("screen.task header-body b", ["farm/hall"]);
	},

	async "deploys: the source is synced after the name is typed, for the uncommitted work that was shown, and the page is read again"(hubStage) {
		let isRefused = true, openFiles = [{ change: "changed", path: "data/lamp-2.txt" }, { change: "added", path: "own.txt" }];
		const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, deployFacts] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...deployFacts, isCheckout: true, commit: openFiles.length ? "changed" : "same", uncommitted: openFiles }]; },
			"deploy-sync": () => { if (isRefused) { return ["notify-error", { message: "refused", detail: "read it again" }]; } openFiles = []; return ["deploy-synced", {}]; } });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.press("screen.document .card:has(> h2[data-t=deploy-uncommitted]) button[mlt-click=ask-sync]");
		await hubStage.find("modal-screen view-text[data-t=q-deploy-sync]");
		assertEqual(hubStage.findAll("modal-screen .changes b").map((fileNode) => fileNode.textContent), ["data/lamp-2.txt", "own.txt"], "what may be lost");
		await hubStage.type("modal-screen input", "farm");
		await hubStage.press("modal-screen button.button-deploy-sync");
		assertEqual(hubService.asked("deploy-sync"), [], "a name typed in part syncs nothing");
		await hubStage.type("modal-screen input", "farm/hall");
		await hubStage.press("modal-screen button.button-deploy-sync");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("read it again")), "the refusal in the words of the rig");
		isRefused = false;
		await hubStage.press("modal-screen button.button-deploy-sync");
		await hubStage.type("modal-screen input", "farm/hall");
		await hubStage.press("modal-screen button.button-deploy-sync");
		await hubStage.find("screen.document p[data-t=deploy-commit-same]");
		assertEqual(hubService.asked("deploy-sync"), Array(2).fill({ name: "farm/hall", uncommitted: "changed data/lamp-2.txt\nadded own.txt" }), "what is sent");
	},

	async "deploys: a setting takes a new value, a refusal keeps what was typed, and the page is read again with the file to take in"(hubStage) {
		let isRefused = true, newFiles = [];
		const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, deployFacts] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...deployFacts, uningested: newFiles, settingFile: "11-22", settings: [{ name: "LAMP_PORT", does: "define", by: "farm/base", isFree: true }, { name: "LAMP_PASS", does: "import", by: "farm/hall" }, { name: "LAMP_NAME", does: "create", by: "farm/base", isFree: true }, { name: "LAMP_NAME", does: "define", by: "farm/hall", isFree: true }] }]; },
			"deploy-setting-set": () => { if (isRefused) { return ["notify-error", { message: "refused", detail: "read it again" }]; } newFiles = [{ file: "project.inf" }]; return ["deploy-setting-changed", {}]; } });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.press("screen.document .card:has(> h2[data-t=deploy-settings]) button[mlt-click=ask-setting]");
		await hubStage.find("modal-screen view-text[data-t=q-change-setting]");
		assertEqual(hubStage.findAll(`${fieldRow("deploy-setting")} option`).map((optionNode) => optionNode.value).filter(Boolean), ["LAMP_PORT", "LAMP_NAME"], "each that takes one, once");
		await hubStage.type(`${fieldRow("new-value")} input`, "two words");
		await hubStage.press("modal-screen button.button-change-setting");
		assertEqual(hubService.asked("deploy-setting-set"), [], "a value with a blank is not sent");
		await hubStage.type(`${fieldRow("new-value")} input`, "https://hall.example.org:8443/?a=1&b=2");
		await hubStage.press("modal-screen button.button-change-setting");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("read it again")), "the refusal in the words of the rig");
		isRefused = false;
		await hubStage.press("modal-screen button.button-change-setting");
		assertEqual((await hubStage.find(`${fieldRow("new-value")} input`)).value, "https://hall.example.org:8443/?a=1&b=2", "what was typed is still there");
		await hubStage.press("modal-screen button.button-change-setting");
		await hubStage.find("screen.document .card:has(> h2[data-t=deploy-uningested])");
		assertEqual(hubService.asked("deploy-setting-set"), Array(2).fill({ name: "farm/hall", file: "11-22", setting: "LAMP_PORT", value: "https://hall.example.org:8443/?a=1&b=2" }), "what is sent");
		assertEqual(hubStage.texts("screen.document").some((pageText) => pageText.includes("8443")), false, "the value is not shown");
	},

	async "deploys: a setting is offered to who may change one, and only where one takes a value"(hubStage) {
		for (const [isOffered, isFree, buttonCount] of [[true, true, 1], [true, undefined, 0], [false, true, 0]]) {
			const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, deployFacts] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...deployFacts, settings: [{ name: "LAMP_PORT", does: "define", by: "farm/hall", isFree }], ...isFree && { settingFile: "11-22" } }]; },
				"restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => isOffered || commandName !== "deploy-setting-set") } }]; } });
			await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
			await pressTile(hubStage, "deploys/farm:hall");
			await hubStage.pressEntry("document/open:deploys/farm:hall");
			await hubStage.find("screen.document p[data-t=deploy-no-values]");
			assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-setting]").length, buttonCount, "the button");
		}
	},

	async "deploys: a sync is offered only for a checkout of its own, and to who may"(hubStage) {
		for (const [isCheckout, offerNames, buttonCount] of [[true, null, 1], [undefined, null, 0], [true, ["deploy-sync"], 0]]) {
			const hubService = createService({ ...DEPLOY_ANSWERS, "deploy-read": (askedData) => { const [frameName, deployFacts] = DEPLOY_ANSWERS["deploy-read"](askedData); return [frameName, { ...deployFacts, isCheckout, commit: "same", uncommitted: [] }]; },
				"restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => !offerNames?.includes(commandName)) } }]; } });
			await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
			await pressTile(hubStage, "deploys/farm:hall");
			await hubStage.pressEntry("document/open:deploys/farm:hall");
			await hubStage.find("screen.document p[data-t=deploy-commit-same]");
			assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-sync]").length, buttonCount, "the button");
		}
	},

	async "deploys: a build is started from the head of the list, the narrow way first, and its task opens"(hubStage) {
		let isRefused = true;
		const startedTask = { ...TASK_ROWS[1], id: "task-9", name: "Build everything", line: "build", state: "running" };
		const hubService = createService({ ...DEPLOY_ANSWERS, "tasks-read": readTasks, "task-output": readOutput, "build-start": () => isRefused ? ["notify-error", { message: "refused", detail: "a deploy is under way" }] : ["build-task", { task: "task-9" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await hubStage.press("index-header button[mlt-click=ask-build]");
		const pickedInput = await hubStage.find("modal-screen label[data-t=build-ingest] input:checked");
		assertEqual(pickedInput.getBoundingClientRect().width > 8, true, "the mark of the way picked is seen");
		assertEqual(hubStage.findAll("modal-screen label[data-t^=build-]").filter((labelNode) => labelNode.querySelector("input")).map((labelNode) => labelNode.dataset.t), ["build-ingest", "build-index", "build-distro"], "the three ways");
		assertEqual(hubService.asked("build-start"), [], "asked before a yes");
		await hubStage.press("modal-screen button.button-build");
		await hubStage.until(() => hubStage.texts("modal-screen").some((boxText) => boxText.includes("a deploy is under way")), "the refusal in the words of the rig");
		isRefused = false;
		await hubStage.press("modal-screen label[data-t=build-distro] input");
		await hubStage.press("modal-screen button.button-build");
		await hubStage.until(() => hubService.asked("build-start").length === 2, "asked again");
		assertEqual(hubService.asked("build-start"), [{ way: "ingest" }, { way: "distro" }], "what was asked");
		hubService.push("notify-tasks", { lines: TASK_LINES, tasks: [startedTask] });
		await hubStage.showTexts("screen.task header-body b", ["Build everything"]);
	},

	async "deploys: a workspace with no deploy tooling, or with no project, still builds, and who may not is offered none"(hubStage) {
		for (const listFacts of [{ entries: [], isMissing: true }, { entries: [] }]) {
			await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "deploy-list": () => ["deploy-projects", listFacts] }).openOptions, keptValues: { "portal.mode": "deploys" } });
			await hubStage.find("index-header button[mlt-click=ask-build]");
		}
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "build-start") } }]; } }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await hubStage.find("index-list button.tile[data-arg='deploys/farm:hall']");
		assertEqual(hubStage.findAll("button[mlt-click=ask-build]").length, 0, "a build is offered");
	},

	async "deploys: a workspace with no deploy tooling says so, and one with no project says it is empty"(hubStage) {
		for (const [listFacts, stateWord] of [[{ entries: [], isMissing: true }, "s-deploy-missing"], [{ entries: [] }, "s-empty"]]) {
			await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "deploy-list": () => ["deploy-projects", listFacts] }).openOptions, keptValues: { "portal.mode": "deploys" } });
			await hubStage.find(`index-list p[data-t=${stateWord}]`);
		}
	},

	async "deploys: the last ones say when, how, by whom and with what end, and open the task the rig still lists"(hubStage) {
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "tasks-read": readTasks, "task-output": readOutput }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document h2[data-t=deploy-runs]");
		assertEqual(hubStage.findAll("screen.document .card:has(> [data-t=deploy-runs]) > :not(h2)").map((runNode) => [runNode.querySelector("time").dateTime.slice(0, 16), runNode.querySelector("[data-t]").dataset.t, runNode.querySelector(".state").dataset.state, [...runNode.querySelectorAll("span")].at(-1).textContent, runNode.dataset.arg]),
			[["2026-09-21T15:13", "deploy-kind-sync", "queued", "ivy", "tasks/task-3"], ["2026-09-21T14:13", "deploy-kind-exec", "failed", "bob", undefined]], "each deploy");
		await hubStage.press("screen.document button[data-arg='tasks/task-3']");
		await hubStage.showTexts("screen.task header-body b", ["/build/two"]);
	},

	async "deploys: who may only read them is offered no start"(hubStage) {
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "restore-session": () => { const ownSession = createSession(); return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "deploy-start") } }]; } }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:hall");
		await hubStage.pressEntry("document/open:deploys/farm:hall");
		await hubStage.find("screen.document h2[data-t=deploy-steps]");
		assertEqual(hubStage.findAll("screen.document button[mlt-click=ask-deploy]").length, 0, "a start is offered");
	},

	async "deploys: a project with nothing but its host shows that alone, and one who may not read them has no list"(hubStage) {
		await hubStage.open({ ...createService({ ...DEPLOY_ANSWERS, "deploy-read": ({ name }) => ["deploy-facts", { name, plan: "", hosts: [{ target: "yard.example.org:22" }], folders: [], steps: [], settings: [], scripts: [], runs: [] }] }).openOptions, keptValues: { "portal.mode": "deploys" } });
		await pressTile(hubStage, "deploys/farm:yard");
		await hubStage.pressEntry("document/open:deploys/farm:yard");
		await hubStage.showTexts("screen.document .fact-rows b", ["yard.example.org:22"]);
		assertEqual([hubStage.findAll("screen.document h2").length, hubStage.findAll("screen.document [data-t=deploy-no-values]").length], [1, 0], "one group, no start with no plan, and no word on settings");
		const closedService = withoutCommands("deploy-list", "deploy-read");
		await hubStage.open({ ...closedService.openOptions, keptValues: { "portal.mode": "deploys" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.type("input[name=find]", "farm/yard");
		await hubStage.until(() => closedService.asked("knowledge-search").length > 0, "the search");
		assertEqual(closedService.asked("deploy-list"), [], "asked for with no right to it");
	},

	async "the search finds a command of the tooling and a manual, and the help keeps its lines"(hubStage) {
		const hubService = createService({ ...MANUAL_ANSWERS,
			"help-search": ({ query }) => ["help-found", { query, more: true, entries: [{ name: "LampSwitch.fn.sh", project: "farm/lamps", summary: "Turns the lamps on and off.", isNamed: true }] }],
			"help-read": ({ name }) => ["help-text", { name, text: `📘 syntax: ${name} --on <hall>\n📘 syntax: ${name} --off\n\n##  Options:\n\n\t\t--on <hall>\n\t\t\tLights *one* hall.\n\n\t\t--off\n\t\t\tDarkens all.\n` }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.showTexts('button.tile[data-arg="helps/LampSwitch.fn.sh"] > span', ["Turns the lamps on and off.", "farm/lamps"]);
		await hubStage.showTexts("index-header:has([data-t=helps]) small", ["1+"]);
		await hubStage.showTexts(`${MANUAL_TILES} b`, ["The lamps of the farm", "How the lamps are made"]);
		assertEqual(hubService.asked("help-search"), [{ query: "lamp" }], "the words asked for");
		await pressTile(hubStage, "helps/LampSwitch.fn.sh");
		await hubStage.pressEntry("document/open:helps/LampSwitch.fn.sh");
		await hubStage.find("screen.document pre");
		assertEqual(hubStage.findAll("screen.document pre").map((helpBlock) => helpBlock.textContent), ["📘 syntax: LampSwitch.fn.sh --on <hall>\n📘 syntax: LampSwitch.fn.sh --off", "--on <hall>\n\tLights *one* hall.\n\n--off\n\tDarkens all."], "the lines as they were written");
		assertEqual(hubStage.findAll("screen.document .card h4").map((headNode) => headNode.textContent), ["Options:"], "the heading");
	},

	async "the search says where the help did not answer"(hubStage) {
		await hubStage.open(createService({ "help-search": () => ["notify-error", { message: "help-search", detail: "no help" }] }).openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		await hubStage.find("index-header [data-t=helps]");
	},

	async "a manual that comes after the role has changed is dropped, and the list goes with the role"(hubStage) {
		let giveManual = null;
		await hubStage.open({ ...createService({ ...MANUAL_ANSWERS, "manual-read": () => new Promise((giveAnswer) => { giveManual = giveAnswer; }) }).openOptions, keptValues: { "portal.mode": "manuals" } });
		await pressTile(hubStage, "manuals/user:farm:lamps");
		await hubStage.pressEntry("document/open:manuals/user:farm:lamps");
		await hubStage.until(() => giveManual !== null, "the read of the manual");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		giveManual(["manual-text", { kind: "user", name: "farm/lamps", text: "Late" }]);
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await hubStage.absent("screen.document");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		await hubStage.absent(MANUAL_TILES);
	},

	async "Jira and Confluence answer each for itself, and a find opens beside the Hub where the service reads none"(hubStage) {
		let answerJira = null;
		const ownSession = createSession();
		const hubService = createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "outside-read") } }], "outside-search": ({ source, query }) => (source === "confluence" ? ["notify-error", { message: "outside-search", detail: "confluence did not answer" }]
			: new Promise((giveAnswer) => { answerJira = () => giveAnswer(["outside-found", { source, query, isServed: true, entries: [{ id: "RMM-7", name: "A lamp is out", note: "RMM-7 · Open", since: "2026-12-20T10:00:00.000+0200", link: "https://acme.example.org/browse/RMM-7" }, { id: "RMM-8", name: "No site", note: "", since: "", link: "javascript:alert(1)" }] }]); })) });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		await hubStage.find("index-list p[data-t=s-searching]");
		await hubStage.find("index-list p[data-t=s-no-answer]");
		answerJira();
		await hubStage.showTexts('button.tile[data-arg^="jira/"] > :first-child', ["A lamp is out"]);
		await hubStage.absent("index-list p[data-t=s-searching]");
		assertEqual(["documents", "jira"].map((headName) => hubStage.findAll(`index-header:has(> span[data-t=${headName}])`)[0].dataset.i), ["record", "record"], "the icon of a heading of finds");
		assertEqual(hubService.asked("outside-search"), [{ source: "jira", query: "lamp" }, { source: "confluence", query: "lamp" }], "requests");
		await hubStage.press('button.tile[data-arg^="jira/"]');
		assertEqual(hubStage.entryKeys("outside"), ["open-tab:jira/RMM-7"], "the menu of a find");
		const leftAddresses = catchLeaving(hubStage), openedTabs = [];
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return {}; };
		await hubStage.pressEntry("outside/open-tab:jira/RMM-7");
		assertEqual([openedTabs, leftAddresses], [[["https://acme.example.org/browse/RMM-7", "_blank"]], []], "the new tab of a find, and where this one goes");
		await hubStage.press('button.tile[data-arg^="jira/"]');
		assertEqual([openedTabs.map(([tabAddress]) => tabAddress), leftAddresses], [Array(2).fill("https://acme.example.org/browse/RMM-7"), []], "the tabs of the entry and of a second press, and where this one goes");
		hubStage.frameWindow.open = () => null;
		await hubStage.press('button.tile[data-arg^="jira/"]');
		assertEqual((await hubStage.find("modal-screen value-copy > a")).target, "_blank", "a tab the browser blocks leaves the link in a box, and it opens beside the Hub too");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
		assertEqual(leftAddresses, [], "where this tab goes after a blocked one");
	},

	async "a task of Jira and a page of Confluence are read in the Hub, with what the other system knows of them"(hubStage) {
		const siteLinks = { jira: "https://acme.example.org/browse/RMM-7", confluence: "https://acme.example.org/wiki/spaces/HALL/pages/42" };
		const hubService = createService({
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: true, entries: [{ id: source === "jira" ? "RMM-7" : "42", name: `Lamp in ${source}`, note: "", since: "", link: siteLinks[source] }] }],
			"outside-read": ({ source, id }) => ["outside-document", source === "jira"
				? { source, id, name: "A lamp is out", kind: "Bug", state: "In Progress", person: "Ann Lee", version: "", since: "2026-12-20T10:00:00.000+0200", text: "It is **dark**.", said: [{ member: "Bo", since: "2026-12-19T09:00:00.000+0200", text: "I look at `it`." }], isCut: false, isSaidCut: true }
				: { source, id, name: "All lamps", kind: "", state: "", person: "", version: "7", since: "2026-12-21T10:00:00.000Z", text: "## Hall", said: [], isCut: true, isSaidCut: false }]
		});
		await hubStage.open(hubService.openOptions);
		const leftAddresses = catchLeaving(hubStage), openedTabs = [];
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return {}; };
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
		assertEqual(hubStage.entryKeys("outside"), ["open:jira/RMM-7", "open-tab:jira/RMM-7"], "the menu of a find");
		await hubStage.pressEntry("outside/open:jira/RMM-7");
		await hubStage.showTexts("screen.document strong", ["dark"]);
		assertEqual(hubService.asked("outside-read"), [{ source: "jira", id: "RMM-7" }], "the read of a task");
		await hubStage.showTexts("screen.document header-body b", ["A lamp is out"]);
		await hubStage.showTexts("screen.document .chips > .chip", ["Bug", "In Progress", "Ann Lee"]);
		assertEqual([hubStage.findAll("screen.document .chips time").length, hubStage.findAll("screen.document .address a").map((siteLink) => [siteLink.href, siteLink.target])], [1, [[siteLinks.jira, "_blank"]]], "when it changed, and the way to its own site");
		await hubStage.showTexts("screen.document .said code", ["it"]);
		assertEqual([hubStage.findAll("screen.document .said small").map((saidHead) => saidHead.textContent.split(",")[0]), hubStage.findAll("screen.document [data-t=s-cut]").length, hubStage.findAll("screen.document h2[data-t=comments]").length, hubStage.findAll("screen.document .card:last-of-type > [data-t=s-said-cut]").length], [["Bo"], 0, 1, 1], "who said it, the word of a cut text, the heading and the word of comments left out");
		await hubStage.press("screen.document button.button-close");
		await hubStage.press('button.tile[data-arg="confluence/42"]');
		assertEqual(hubStage.entryKeys("outside"), ["open:confluence/42", "open-tab:confluence/42"], "a page of Confluence opens in the viewer, or at its site");
		await hubStage.press('button.tile[data-arg="confluence/42"]');
		await hubStage.showTexts("screen.document .chips > .chip", [" 7"]);
		assertEqual([hubStage.findAll("screen.document .chip [data-t=version]").length, hubStage.findAll("screen.document [data-t=s-cut]").length, hubStage.findAll("screen.document [data-t=comments]").length], [1, 1, 0], "the word of the version, of a cut, and no heading over nothing said");
		assertEqual([openedTabs, leftAddresses], [[], []], "the tabs opened, and where this one goes");
	},

	async "the line of the organisation takes no room from a long document, and stands at its end"(hubStage) {
		const longText = Array.from({ length: 200 }, (_, lineIndex) => `Lamp ${lineIndex}`).join("\n\n");
		await hubStage.open({ ...createService({ ...MANUAL_ANSWERS, "setup-read": () => ["setup-data", { stamp: "one", setup: { footLine: "House of Lamps" } }], "manual-read": ({ kind, name }) => ["manual-text", { kind, name, text: longText }] }).openOptions, keptValues: { "portal.mode": "manuals" } });
		await pressTile(hubStage, "manuals/user:farm:lamps");
		await hubStage.pressEntry("document/open:manuals/user:farm:lamps");
		await hubStage.showTexts("screen.document screen-foot", ["House of Lamps"]);
		const bodyNode = await hubStage.find("screen.document screen-body"), [footNode] = hubStage.findAll("screen.document screen-foot"), lowEdge = (partNode) => partNode.getBoundingClientRect().bottom;
		assertEqual(footNode.getBoundingClientRect().top >= lowEdge(bodyNode), true, "the line is out of sight as the document opens");
		bodyNode.scrollTop = bodyNode.scrollHeight;
		assertEqual([footNode.offsetHeight > 0, Math.abs(lowEdge(footNode) - lowEdge(bodyNode)) <= 1], [true, true], "the line at the end of the document");
	},

	async "a site the host lets into a frame opens as a window that is minimised, brought back as it was and closed"(hubStage) {
		const siteAddress = "https://frames.example.org/browse/RMM-7", ownSession = createSession();
		await hubStage.open(createService({
			"restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => commandName !== "outside-read") } }],
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: source === "jira", entries: source === "jira" ? [{ id: "RMM-7", name: "A lamp is out", note: "", since: "", link: siteAddress }] : [] }]
		}).openOptions);
		const leftAddresses = catchLeaving(hubStage), openedTabs = [];
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return {}; };
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
		assertEqual(hubStage.entryKeys("outside"), ["open:jira/RMM-7", "open-tab:jira/RMM-7"], "the menu of a find that a frame can show");
		await hubStage.pressEntry("outside/open:jira/RMM-7");
		const siteFrame = await hubStage.find("screen.frame iframe"), siteWindow = siteFrame.contentWindow;
		assertEqual([siteFrame.parentNode.getAttribute("aria-busy"), siteFrame.parentNode.offsetHeight, siteFrame.sandbox.contains("allow-top-navigation")], ["true", siteFrame.closest("screen-body").clientHeight, false], "it says that it loads, fills the page, and cannot lead the Hub away");
		await hubStage.showTexts("screen.frame header-body b", ["A lamp is out"]);
		assertEqual(hubStage.frameWindow.getComputedStyle(hubStage.findAll("screen.frame screen-foot")[0]).display, "none", "a site has the whole room");
		assertEqual([siteFrame.src, siteFrame.title, siteFrame.sandbox.contains("allow-scripts"), siteFrame.sandbox.contains("allow-top-navigation"), siteFrame.referrerPolicy], [siteAddress, "A lamp is out", true, false, "no-referrer"], "the frame, which cannot lead the Hub away");
		hubStage.frameWindow.frameElement.style.width = "380px";
		assertEqual(["screen.frame .hub-mark", "screen.frame header-logo > span"].map((logoPart) => hubStage.findAll(logoPart)[0].getClientRects().length), [1, 0], "on a phone the mark stays, and the name of the site has the room of the rig’s name");
		hubStage.frameWindow.frameElement.style.width = "";
		await hubStage.press("screen.frame button.button-open-tab");
		assertEqual(openedTabs.map(([tabAddress]) => tabAddress), [siteAddress], "the way to a tab of its own");
		await hubStage.press("screen.frame button.button-minimise");
		await hubStage.find("screen.index");
		assertEqual([siteFrame.isConnected, siteFrame.getClientRects().length], [true, 0], "minimised, it stays in the page out of sight");
		await hubStage.pressEntry(`index-mode/open-frame:${siteAddress}`);
		await hubStage.until(() => siteFrame.getClientRects().length === 1, "brought back");
		assertEqual([siteFrame.contentWindow === siteWindow, hubStage.findAll("iframe").length], [true, 1], "the same frame, never loaded anew");
		await hubStage.press("screen.frame button.button-close");
		await hubStage.absent("iframe");
		assertEqual([hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("open-frame")), leftAddresses], [[], []], "the windows left, and where this one goes");
	},

	async "of many windows put aside the last five keep their site in the page, and an older one loads it anew"(hubStage) {
		const siteAddresses = [1, 2, 3, 4, 5, 6, 7].map((siteNumber) => `https://frames.example.org/${siteNumber}`);
		await hubStage.open(createService({
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: true, entries: [{ id: source === "jira" ? "RMM-7" : "42", name: `Lamp in ${source}`, note: "", since: "", link: `https://acme.example.org/${source}` }] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: "A lamp is out", kind: "", state: "", person: "", version: "", since: "", text: siteAddresses.map((siteAddress, siteIndex) => `[Site ${siteIndex + 1}](${siteAddress})`).join(" "), said: [], isCut: false, isSaidCut: false }]
		}).openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
		await hubStage.pressEntry("outside/open:jira/RMM-7");
		const heldSites = () => hubStage.findAll("iframe").map((siteFrame) => siteFrame.src).sort();
		for (const siteAddress of siteAddresses) {
			await hubStage.press(`screen.document:not(.ui-hide) view-block a[href="${siteAddress}"]`);
			await hubStage.find(`screen.frame:not(.ui-hide) iframe[src="${siteAddress}"]`);
			hubStage.frameWindow.history.back();
			await hubStage.find("screen.document:not(.ui-hide)");
		}
		assertEqual(heldSites(), siteAddresses.slice(2), "the sites that stand in the page");
		await hubStage.press(`screen.document:not(.ui-hide) view-block a[href="${siteAddresses[0]}"]`);
		await hubStage.find(`screen.frame:not(.ui-hide) iframe[src="${siteAddresses[0]}"]`);
		assertEqual(heldSites(), [siteAddresses[0], ...siteAddresses.slice(3)], "the first one opened again");
		await hubStage.press("screen.frame:not(.ui-hide) button.button-minimise");
		await hubStage.find("screen.index");
		assertEqual(heldSites(), [siteAddresses[0], ...siteAddresses.slice(3)], "put aside, it is held again");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("open-frame")).length, 7, "every window stands in the menu");
	},

	async "a link in a text opens as a window where the host lets its site into a frame, and the windows go with the role"(hubStage) {
		await hubStage.open(createService({
			...rolesAnswers({}, {}), "outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: true, entries: [{ id: source === "jira" ? "RMM-7" : "42", name: `Lamp in ${source}`, note: "", since: "", link: `https://acme.example.org/${source}` }] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: "A lamp is out", kind: "", state: "", person: "", version: "", since: "", text: "[Plan](https://frames.example.org/plan) https://frames.example.org/bare [Other](https://elsewhere.example.org/)", said: [], isCut: false, isSaidCut: false }]
		}).openOptions);
		const openDocument = async () => {
			await hubStage.type("input[name=find]", "lamp");
			await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
			await hubStage.pressEntry("outside/open:jira/RMM-7");
			await hubStage.find("screen.document view-block a");
		};
		const pressLink = (linkIndex, pressKeys = {}) => {
			const clickEvent = new hubStage.frameWindow.MouseEvent("click", { bubbles: true, cancelable: true, ...pressKeys });
			let isTaken = null;
			hubStage.frameWindow.addEventListener("click", (lastEvent) => { isTaken = lastEvent.defaultPrevented; lastEvent.preventDefault(); }, { once: true });
			hubStage.findAll("screen.document view-block a")[linkIndex].dispatchEvent(clickEvent);
			return isTaken;
		};
		await openDocument();
		assertEqual([pressLink(2), pressLink(0, { metaKey: true }), pressLink(0, { ctrlKey: true }), hubStage.findAll("iframe").length], [false, false, false, 0], "another site, and a press that asks for a tab, are left to the browser");
		assertEqual(pressLink(0), true, "a site of the frames is taken");
		await hubStage.showTexts("screen.frame header-body b", ["Plan"]);
		hubStage.frameWindow.history.back();
		await hubStage.find("screen.document:not(.ui-hide)");
		assertEqual(pressLink(0), true, "the same link again, from the document come back to");
		await hubStage.find("screen.frame:not(.ui-hide)");
		assertEqual(hubStage.findAll("iframe").length, 1, "one window for one address");
		await hubStage.press("screen.frame button.button-minimise");
		await openDocument();
		assertEqual(pressLink(1), true, "a bare address too");
		await hubStage.showTexts("screen.frame:not(.ui-hide) header-body b", ["frames.example.org"]);
		assertEqual(hubStage.findAll("iframe").length, 2, "two windows");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.find("screen.index");
		await hubStage.absent("iframe");
		await hubStage.absent("screen.document");
	},

	async "a link in a document of another system opens the task or the page it names in the Hub"(hubStage) {
		const siteText = ["browse/ROOF-2", "wiki/spaces/HALL/pages/77/All+lamps", "wiki/display/HALL/Plan+%28new%29", "wiki/display/HALL", "plain"].map((linkTail, linkIndex) => `[Link ${linkIndex}](https://acme.example.org/${linkTail})`).join(" ");
		const hubService = createService({
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: source === "jira", entries: source === "jira" ? [{ id: "RMM-7", name: "A lamp is out", note: "", since: "", link: "https://acme.example.org/browse/RMM-7" }] : [] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: `Read ${id}`, kind: "", state: "", person: "", version: "", since: "", text: `${siteText} [Alien](https://alien.example.org/browse/RMM-7)`, said: [], isCut: false, isSaidCut: false }]
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
		await hubStage.pressEntry("outside/open:jira/RMM-7");
		await hubStage.showTexts("screen.document header-body b", ["Read RMM-7"]);
		const pressLink = (linkIndex) => {
			let isTaken = null;
			hubStage.frameWindow.addEventListener("click", (lastEvent) => { isTaken = lastEvent.defaultPrevented; lastEvent.preventDefault(); }, { once: true });
			hubStage.findAll("screen.document:not(.ui-hide) view-block a")[linkIndex].dispatchEvent(new hubStage.frameWindow.MouseEvent("click", { bubbles: true, cancelable: true }));
			return isTaken;
		};
		assertEqual([3, 4, 5].map(pressLink), [false, false, false], "a space, another address of the site and another site are left to the browser");
		for (const [linkIndex, readId] of [[0, "ROOF-2"], [1, "77"], [2, "HALL/Plan (new)"]]) {
			assertEqual(pressLink(linkIndex), true, `link ${linkIndex} is taken`);
			await hubStage.until(() => hubStage.texts("screen.document:not(.ui-hide) header-body b").join() === `Read ${readId}`, readId);
		}
		assertEqual(hubService.asked("outside-read").slice(1), [{ source: "jira", id: "ROOF-2" }, { source: "confluence", id: "77" }, { source: "confluence", id: "HALL/Plan (new)" }], "what was read");
		assertEqual(hubStage.findAll("screen.document:not(.ui-hide) .address a").map((siteLink) => siteLink.href), ["https://acme.example.org/wiki/display/HALL/Plan+%28new%29"], "the address of the document read last");
		for (const readId of ["77", "ROOF-2"]) {
			hubStage.frameWindow.history.back();
			await hubStage.until(() => hubStage.texts("screen.document:not(.ui-hide) header-body b").join() === `Read ${readId}`, `back at ${readId}`);
		}
		assertEqual(hubService.asked("outside-read").length, 4, "nothing is read anew on the way back");
		assertEqual(pressLink(1), true, "a link of the document come back to");
		await hubStage.until(() => hubStage.texts("screen.document:not(.ui-hide) header-body b").join() === "Read 77", "on again");
		await hubStage.press("screen.document:not(.ui-hide) header-side button.button-close");
		await hubStage.find('button.tile[data-arg="jira/RMM-7"]');
		await hubStage.absent("screen.document");
	},

	async "a link to a task or a page of the rig's own sites opens in the Hub from any text"(hubStage) {
		const ownText = ["tasks.example.org/browse/RMM-9", "pages.example.org/wiki/spaces/HALL/pages/77/Lamps", "pages.example.org/browse/RMM-9", "tasks.example.org/wiki/spaces/HALL/pages/77"].map((linkAddress, linkIndex) => `[Link ${linkIndex}](https://${linkAddress})`).join(" ");
		const ownAnswers = {
			...rolesAnswers({}, {}), "outside-sites": () => ["outside-sites", { jira: "https://tasks.example.org", confluence: "https://pages.example.org" }],
			"knowledge-search": () => ["knowledge-found", { more: false, entries: [{ source: "docs/lamps.md", section: "", snippet: ownText }] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: `Read ${id}`, kind: "", state: "", person: "", version: "", since: "", text: "", said: [], isCut: false, isSaidCut: false }]
		};
		const hubService = createService(ownAnswers);
		await hubStage.open(hubService.openOptions);
		const openText = async () => {
			await hubStage.type("input[name=find]", "lamp");
			await hubStage.press("button.tile[data-arg='documents/docs:lamps.md#']");
			await hubStage.press("button.tile[data-arg='documents/docs:lamps.md#']");
			await hubStage.find("screen.document view-block a");
		};
		const pressLink = (linkIndex, pressKeys = {}, linkPlace = "view-block") => {
			let isTaken = null;
			hubStage.frameWindow.addEventListener("click", (lastEvent) => { isTaken = lastEvent.defaultPrevented; lastEvent.preventDefault(); }, { once: true });
			hubStage.findAll(`screen.document:not(.ui-hide) ${linkPlace} a`)[linkIndex].dispatchEvent(new hubStage.frameWindow.MouseEvent("click", { bubbles: true, cancelable: true, ...pressKeys }));
			return isTaken;
		};
		await openText();
		assertEqual([pressLink(2), pressLink(3), pressLink(0, { metaKey: true })], [false, false, false], "a task's address on the site of the pages, a page's on that of the tasks, and a press that asks for a tab");
		for (const [linkIndex, readId] of [[0, "RMM-9"], [1, "77"]]) {
			assertEqual(pressLink(linkIndex), true, `link ${linkIndex} is taken`);
			await hubStage.until(() => hubStage.texts("screen.document:not(.ui-hide) header-body b").join() === `Read ${readId}`, readId);
			assertEqual(pressLink(0, {}, ".address"), false, "the address of what is on screen is left to the browser");
			hubStage.frameWindow.history.back();
			await hubStage.until(() => hubStage.texts("screen.document:not(.ui-hide) header-body b").join() !== `Read ${readId}`, "back at the text");
		}
		assertEqual([hubService.asked("outside-sites").length, hubService.asked("outside-read")], [1, [{ source: "jira", id: "RMM-9" }, { source: "confluence", id: "77" }]], "the sites are asked for once");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.find("screen.index");
		await openText();
		assertEqual([pressLink(0), hubService.asked("outside-sites").length], [false, 1], "in a role that reads nothing there the link is left to the browser");
	},

	async "a long way over links leads back to the filled form it began at"(hubStage) {
		const linkOf = (documentNumber) => `https://acme.example.org/browse/ROOF-${documentNumber}`;
		await hubStage.open(createService({
			"part-call": () => ["part-data", { blocks: [{ kind: "markdown", text: `[The roof](${linkOf(1)})` }, { kind: "form", name: "Find", call: "find", command: "Search", fields: [{ name: "place", kind: "string" }] }] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: `Read ${id}`, kind: "", state: "", person: "", version: "", since: "", text: `[On](${linkOf(Number(id.split("-")[1]) + 1)})`, said: [], isCut: false, isSaidCut: false }]
		}).openOptions);
		await pressMode(hubStage, "home");
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.type("form[data-form=part-lamps-find] input", "Hall");
		for (let documentNumber = 1; documentNumber <= 13; documentNumber += 1) {
			await hubStage.press(`screen:not(.ui-hide) a[href="${linkOf(documentNumber)}"]`);
			await hubStage.showTexts("screen.document:not(.ui-hide) header-body b", [`Read ROOF-${documentNumber}`]);
		}
		assertEqual(hubStage.findAll("screen.part").length, 0, "the tool is no more in the page");
		assertEqual(asksLeaving(hubStage), true, "its half filled form is still asked about");
		for (let documentNumber = 12; documentNumber >= 1; documentNumber -= 1) {
			hubStage.frameWindow.history.back();
			await hubStage.showTexts("screen.document:not(.ui-hide) header-body b", [`Read ROOF-${documentNumber}`]);
		}
		hubStage.frameWindow.history.back();
		await hubStage.find("screen.part:not(.ui-hide)");
		assertEqual(hubStage.findAll("form[data-form=part-lamps-find] input")[0].value, "Hall", "the form as it was left");
	},

	async "Back from a linked document leads to the session, the tool or the task where the link stood, as it was left"(hubStage) {
		const siteLink = "https://acme.example.org/browse/ROOF-2";
		let giveAnswer = null;
		const hubService = createService({
			"try-manage": ({ device }) => ["management-start", { device, steps: [], said: [["Bert", `See [the roof](${siteLink}).`], ...Array.from({ length: 40 }, (_, saidIndex) => ["Bert", `Line ${saidIndex}`])] }],
			"part-call": ({ call }) => {
				const partAnswer = ["part-data", { blocks: [{ kind: "markdown", text: `[The roof](${siteLink}) after ${call}` }, { kind: "form", name: "Find", call: "find", command: "Search", fields: [{ name: "place", kind: "string" }] }] }];
				return call === "find" ? new Promise((takeAnswer) => { giveAnswer = () => takeAnswer(partAnswer); }) : partAnswer;
			},
			"tasks-read": readTasks, "task-output": readOutput,
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: `Read ${id}`, kind: "", state: "", person: "", version: "", since: "", text: "", said: [], isCut: false, isSaidCut: false }]
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => hubService.asked("outside-sites").length === 1, "the sites");
		const goBack = async (screenName) => {
			await hubStage.press(`screen.${screenName} a[href="${siteLink}"]`);
			await hubStage.showTexts("screen.document header-body b", ["Read ROOF-2"]);
			hubStage.frameWindow.history.back();
			await hubStage.find(`screen.${screenName}:not(.ui-hide)`);
			await hubStage.absent("screen.document");
		};
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.type("input[name=say]", "Half a line");
		await hubStage.until(() => hubStage.findAll("screen.session .said").length === 41, "what was said");
		hubStage.frameWindow.frameElement.style.height = "300px";
		const saidPlace = () => [...hubStage.findAll("screen.session, screen.session *")].find((placeNode) => placeNode.scrollHeight > placeNode.clientHeight + 30 && hubStage.frameWindow.getComputedStyle(placeNode).overflowY === "auto");
		await hubStage.until(() => { saidPlace()?.scrollTo(0, 30); return saidPlace()?.scrollTop === 30; }, "a session that scrolls");
		const sessionEntries = hubStage.entryKeys("session");
		assertEqual(sessionEntries.length > 1, true, "the session has a menu");
		await goBack("session");
		assertEqual([hubStage.findAll("input[name=say]")[0].value, saidPlace().scrollTop, hubService.asked("try-manage").length], ["Half a line", 30, 1], "the session as it was left, not read anew");
		assertEqual(hubStage.entryKeys("session"), sessionEntries, "the menu of the session");
		await hubStage.type("input[name=say]", "");
		assertEqual(asksLeaving(hubStage), false, "nothing is left unsent once the line is empty");
		hubStage.frameWindow.history.back();
		await hubStage.find("screen.index");
		await hubStage.absent("screen.session");

		await pressMode(hubStage, "home");
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.type("form[data-form=part-lamps-find] input", "Hall");
		await goBack("part");
		assertEqual([hubStage.findAll("form[data-form=part-lamps-find] input")[0].value, hubService.asked("part-call").length], ["Hall", 1], "the form as it was left");
		await hubStage.press("form[data-form=part-lamps-find] form-commands button");
		await hubStage.until(() => giveAnswer !== null, "the call of the tool");
		await hubStage.press(`screen.part a[href="${siteLink}"]`);
		await hubStage.showTexts("screen.document header-body b", ["Read ROOF-2"]);
		giveAnswer();
		await hubStage.until(() => hubStage.texts("screen.part [data-kind=markdown]").join().includes("after find"), "an answer that comes while the document is read");
		assertEqual(hubStage.texts("screen.document:not(.ui-hide) header-body b"), ["Read ROOF-2"], "the document stays on screen");
		hubStage.frameWindow.history.back();
		await hubStage.find("screen.part:not(.ui-hide)");
		hubStage.frameWindow.history.back();
		await hubStage.find("screen.index");

		await openTask(hubStage, "task-2");
		await hubStage.until(() => hubService.asked("task-output").length === 1, "the output is followed");
		// the output of a task holds no link by itself, and what stands beside it may
		const taskLink = hubStage.frameWindow.document.createElement("a");
		Object.assign(taskLink, { href: siteLink, target: "_blank" });
		hubStage.findAll("screen.task .card")[0].append(taskLink);
		await goBack("task");
		await hubStage.until(() => hubService.asked("task-output").length === 3, "the output is followed again");
		assertEqual(hubService.asked("task-output"), [{ task: "task-2", position: 0 }, {}, { task: "task-2", position: 6 }], "from the place it had");
	},

	async "the pictures of a document come one after another, and one that does not come stays as its name"(hubStage) {
		const lampPicture = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==";
		const hubService = createService({
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: source === "confluence", entries: source === "confluence" ? [{ id: "42", name: "Lamps", note: "", since: "", link: "https://acme.example.org/wiki/spaces/HALL/pages/42" }] : [] }],
			"outside-read": ({ source, id }) => ["outside-document", { source, id, name: "Lamps", kind: "", state: "", person: "", version: "", since: "", text: "![The hall](hall%201.png)\n\n![Gone](gone.png)", said: [{ member: "Ann", since: "", text: "![Mine](mine.png)" }], isCut: false, isSaidCut: false }],
			"outside-picture": ({ source, id, name }) => name === "gone.png" ? ["notify-error", { message: "outside-picture", detail: "confluence has no such picture" }] : ["outside-picture", { source, id, name, data: lampPicture }]
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="confluence/42"]');
		await hubStage.pressEntry("outside/open:confluence/42");
		await hubStage.until(() => hubStage.findAll("screen.document view-block img").length === 2, "two pictures");
		assertEqual(hubStage.findAll("screen.document view-block img").map((pictureNode) => [pictureNode.alt, pictureNode.src]), [["The hall", lampPicture], ["Mine", lampPicture]], "the pictures and their words");
		assertEqual(hubService.asked("outside-picture").map(({ name: pictureName }) => pictureName), ["hall%201.png", "gone.png", "mine.png"], "what was asked for");
		assertEqual(hubStage.findAll("screen.document view-block .picture-name").map((nameNode) => nameNode.textContent), ["Gone"], "the one that did not come");
		await hubStage.absent("modal-screen");
	},

	async "a task of Jira that is not shown to the rig says so in a box, and the Hub stays where it was"(hubStage) {
		const hubService = createService({
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: source === "jira", entries: source === "jira" ? [{ id: "RMM-7", name: "A lamp is out", note: "", since: "", link: "https://acme.example.org/browse/RMM-7" }] : [] }],
			"outside-read": () => ["notify-error", { message: "outside-read", detail: "jira has no RMM-7, or does not show it to this rig" }]
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.press('button.tile[data-arg="jira/RMM-7"]');
		await hubStage.pressEntry("outside/open:jira/RMM-7");
		const siteLink = await hubStage.find("modal-screen modal-body .address a");
		assertEqual([siteLink.href, siteLink.target], ["https://acme.example.org/browse/RMM-7", "_blank"], "the way to the site itself");
		await closeRefusal(hubStage, "jira has no RMM-7, or does not show it to this rig");
		assertEqual(hubStage.findAll('button.tile[data-arg="jira/RMM-7"]').length, 1, "the find, still in the list");
	},

	async "a click on empty space takes the selection off, and a click on a row still chooses it"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('index-list button.tile[data-arg="sessions/s1"][aria-pressed=true]');
		await hubStage.press("index-list");
		await hubStage.absent("index-list button.tile[aria-pressed=true]");
		await hubStage.absent('context-body [data-menu="session"]');
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('index-list button.tile[data-arg="sessions/s1"][aria-pressed=true]');
	},

	async "a click on empty space with nothing chosen changes nothing, and the pane stays open"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await hubStage.press("screen.index button[mlt-click=menu]");
		await hubStage.find(".-lt-context-pane.-lt-open");
		const pageWatcher = new hubStage.frameWindow.MutationObserver(() => {});
		pageWatcher.observe(hubStage.frameWindow.document.body, { subtree: true, childList: true, attributes: true, characterData: true });
		await hubStage.press("index-list");
		assertEqual([pageWatcher.takeRecords().length, hubStage.findAll(".-lt-context-pane.-lt-open").length], [0, 1], "what changed, and the open pane");
	},

	async "Escape in the search clears its words, and the next one takes the selection off"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.type("screen.index input[type=search]", "Lamp");
		await hubStage.pressKey("screen.index input[type=search]", "Escape");
		assertEqual([hubStage.findAll("screen.index input[type=search]")[0].value, hubStage.findAll('index-list button.tile[data-arg="sessions/s1"][aria-pressed=true]').length], ["", 1], "the words of the search, and the row still chosen");
		await hubStage.pressKey("screen.index input[type=search]", "Escape");
		await hubStage.absent("index-list button.tile[aria-pressed=true]");
		await hubStage.absent(".-lt-context-pane.-lt-open");
	},

	async "the clear button stands only where there is something to clear"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find("button.button-clear");
		const clearWidth = () => hubStage.findAll("button.button-clear")[0].offsetWidth;
		const widthAtStart = clearWidth();
		await hubStage.type("screen.index input[type=search]", "Lamp");
		const widthWithWords = clearWidth();
		await hubStage.press("button.button-clear");
		assertEqual([widthAtStart, widthWithWords > 0, hubStage.findAll("screen.index input[type=search]")[0].value, clearWidth()], [0, true, "", 0], "the width of the clear button before and after words, and after the press");
	},

	async "the first field of the sign-in has the focus"(hubStage) {
		const hubService = createService({ "restore-session": () => ["account-expected", { message: "sign in", providers: ["email", "google"] }] });
		await hubStage.open(hubService.openOptions);
		const emailField = await hubStage.find("form[data-form=sign-in-email] input");
		assertEqual(hubStage.frameWindow.document.activeElement === emailField, true, "the focused field of the sign-in");
	},

	async "a session opens in a new tab, and where the browser blocks it a box gives the link"(hubStage) {
		const hubService = createService(), openedTabs = [];
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		const leftAddresses = catchLeaving(hubStage);
		const openedTab = { opener: hubStage.frameWindow };
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return openedTab; };
		await hubStage.pressEntry("session/open-tab:sessions/s1");
		assertEqual([openedTabs, leftAddresses, openedTab.opener], [[[`${location.origin}/index.html#manage:s1`, "_blank"]], [], null], "the new tab of a session, and where this one goes");
		await hubStage.absent("modal-screen");
		hubStage.frameWindow.open = () => null;
		await hubStage.pressEntry("session/open-tab:sessions/s1");
		assertEqual((await hubStage.find("modal-screen value-copy > a")).href, `${location.origin}/index.html#manage:s1`, "a tab the browser blocks leaves the link in a box");
		await hubStage.find("modal-screen [data-t=s-tab-blocked]");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "the link of a session whose tab is blocked has a button that copies it"(hubStage) {
		const hubService = createService(), copiedTexts = [];
		const { addressTail, prepareWindow } = hubService.openOptions;
		await hubStage.open({ addressTail, prepareWindow(frameWindow) {
			prepareWindow(frameWindow);
			Object.defineProperty(frameWindow.navigator, "clipboard", { value: { writeText: async (copiedText) => { copiedTexts.push(copiedText); } } });
		} });
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		hubStage.frameWindow.open = () => null;
		await hubStage.pressEntry("session/open-tab:sessions/s1");
		const linkNode = await hubStage.find("modal-screen value-copy > a"), shownAddress = linkNode.textContent;
		assertEqual([linkNode.href, linkNode.target, shownAddress, hubStage.frameWindow.document.activeElement === linkNode], [`${location.origin}/index.html#manage:s1`, "_blank", `${location.origin}/index.html#manage:s1`, true], "the link of the session, and the focus on it");
		const buttonWord = () => { const { content, fontSize } = hubStage.frameWindow.getComputedStyle(hubStage.findAll("modal-screen value-copy > button")[0], "::after"); return [content, fontSize === "0px"]; };
		assertEqual([buttonWord(), hubStage.findAll("modal-screen value-copy > button")[0].dataset.i], [['"Copy"', true], "copy"], "the button is an icon, and its word is for a reader of the screen");
		const buttonBox = () => hubStage.findAll("modal-screen value-copy > button")[0].getBoundingClientRect(), iconWidth = buttonBox().width;
		const { columnGap, justifyContent, paddingInlineStart } = hubStage.frameWindow.getComputedStyle(hubStage.findAll("modal-screen value-copy > button")[0]);
		assertEqual([buttonBox().height >= 30, iconWidth <= 40, Math.abs(iconWidth - buttonBox().height) < 1], [true, true, true], "the button is a small square, large enough to press");
		assertEqual([columnGap, justifyContent, paddingInlineStart], ["0px", "center", "0px"], "the icon stands in its middle");
		const boxWidth = () => hubStage.findAll("modal-screen value-copy")[0].getBoundingClientRect().width, startWidth = boxWidth();
		const copyWord = () => hubStage.frameWindow.getComputedStyle(hubStage.findAll("modal-screen value-copy")[0], "::after").content;
		assertEqual(copyWord(), "none", "nothing is said before a press");
		await hubStage.press("modal-screen value-copy > button");
		await hubStage.until(() => copyWord() === '"Copied"', "a line below the address says it is copied");
		assertEqual([hubStage.findAll("modal-screen value-copy > button")[0].dataset.i, buttonWord()[1], buttonBox().width], ["check", true, iconWidth], "the button stays an icon of the same width");
		assertEqual(boxWidth(), startWidth, "the word does not widen the box");
		assertEqual(copiedTexts, [shownAddress], "the address given to the clipboard, once, as shown");
		await hubStage.press("modal-screen value-copy > a");
		await hubStage.until(() => copyWord().includes("no tab"), "the box says the tab was blocked and the address is copied");
		assertEqual(copiedTexts, [shownAddress, shownAddress], "copied again for the blocked tab");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "a rig without Jira shows no heading for it, and a client asks for none"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => hubService.asked("outside-search").length === 2, "both are asked");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		await hubStage.absent("index-list span[data-t=jira]");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => hubService.asked("knowledge-search").length === 2, "the documents in the new role");
		assertEqual(hubService.asked("outside-search").length, 2, "requests outside");
	},

	async "the words of the model add finds to those of the question"(hubStage) {
		let answerWords = null;
		const ownEntry = { source: "docs/lamps.md", section: "Order", snippet: "A lamp" }, newEntry = { source: "docs/repair.md", section: "Repair", snippet: "A repair" };
		const hubService = createService({ "question-words": ({ query }) => new Promise((giveAnswer) => { answerWords = () => giveAnswer(["question-worded", { query, words: ["lamp", "repair"] }]); }),
			"knowledge-search": ({ query }) => ["knowledge-found", { words: ["lamp"], more: false, entries: query === "who mends lamps?" ? [ownEntry] : [newEntry, ownEntry] }],
			"outside-search": ({ source, query }) => ["outside-found", { source, query, isServed: source === "jira", entries: source !== "jira" ? [] : [{ id: query === "who mends lamps?" ? "RMM-7" : "RMM-9", name: query, note: "", since: "", link: "https://acme.example.org/browse/RMM" }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "who mends lamps?");
		await hubStage.showTexts('button.tile[data-arg^="answers/"] > :first-child', ["Order"]);
		await hubStage.showTexts('button.tile[data-arg^="jira/"] > :first-child', ["who mends lamps?"]);
		answerWords();
		await hubStage.showTexts('button.tile[data-arg^="answers/"] > :first-child', ["Order", "Repair"]);
		await hubStage.showTexts('button.tile[data-arg^="jira/"] > :first-child', ["who mends lamps?", "lamp repair ?"]);
	},

	async "the model is asked for a question alone, and its words for a question left behind are dropped"(hubStage) {
		let answerWords = null;
		const hubService = createService({ "question-words": ({ query }) => new Promise((giveAnswer) => { answerWords = () => giveAnswer(["question-worded", { query, words: ["repair"] }]); }),
			"knowledge-search": ({ query }) => ["knowledge-found", { words: query.endsWith("?") ? ["lamp"] : [], more: false, entries: [{ source: "docs/lamps.md", section: "Order", snippet: "A lamp" }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		assertEqual(hubService.asked("question-words").length, 0, "requests to the model for words");
		await hubStage.type("input[name=find]", "who mends lamps?");
		await hubStage.until(() => answerWords !== null, "the request to the model");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="documents/"]');
		answerWords();
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		assertEqual(hubService.asked("knowledge-search").map(({ query }) => query), ["lamp", "who mends lamps?", "lamp"], "requests in the documents");
	},

	async "one search that fails takes its own finds away, and leaves the other's"(hubStage) {
		let isBroken = false;
		const hubService = createService({ "talk-search": () => (isBroken ? ["notify-error", { message: "talk-search", detail: "refused" }] : ["talk-found", { more: false, entries: [{ device: "s1", member: "Bert", since: "2026-12-26T09:30:00Z", text: "A lamp" }] }]) });
		await hubStage.open(hubService.openOptions);
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.find('button.tile[data-arg^="talk/"]');
		isBroken = true;
		await hubStage.type("input[name=find]", "lamps");
		await hubStage.absent('button.tile[data-arg^="talk/"]');
		await hubStage.find('button.tile[data-arg^="documents/"]');
	},

	async "a part: any block brings its own commands, and what folds says so in the language of the page"(hubStage) {
		const hubService = createService({ "part-call": () => ["part-data", { blocks: [
			{ kind: "message", level: "error", icon: "warn", reason: "No lamp", code: "E-7", text: "The hall is dark", detail: { kind: "text", text: "Since noon" }, isFolded: true, commands: [{ name: "Mend", call: "mend", values: { lamp: "hall" } }, { name: "Forget it", call: "forget", isMore: true }] },
			{ kind: "link", address: "https://shop.example/lamps", name: "The shop", icon: "link" },
			{ kind: "record", fields: [{ name: "size", kind: "bytes", isExtra: true }], values: { size: 1500 } }
		] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part message-head > *", ["No lamp", "E-7"]);
		assertEqual(["more-detail", "more-items", "all-fields"].map((summaryName) => hubStage.frameWindow.getComputedStyle(hubStage.frameWindow.document.querySelector(`screen.part summary.${summaryName}`), "::after").content), ['"Details"', '"More"', '"All fields"'], "the words");
		assertEqual(hubStage.frameWindow.document.querySelector("screen.part [data-kind=link] value-copy > a").target, "_blank", "the link opens beside the Hub");
		await hubStage.press('screen.part [mlt-click=part-item][data-arg="0/commands/0"]');
		await hubStage.until(() => hubService.asked("part-call").length === 2, "the command of the bar");
		assertEqual([hubService.asked("part-call")[1].call, hubService.asked("part-call")[1].values], ["mend", { lamp: "hall" }], "what it sends");
	},

	async "a part: a page behind a tab is read by its call when it is opened, and its buttons act"(hubStage) {
		const hubService = createService({ "part-call": ({ call, values }) => call === "log" && !values.lamp ? ["notify-error", { message: "part-call", detail: "Which lamp?" }] : ["part-data", { blocks: call === "log" ? [{ kind: "menu", items: [{ name: "Clear it", call: "clear", values }] }] : [
			{ kind: "tabs", pages: [{ name: "Facts", block: { kind: "menu", items: [{ name: "Switch", call: "switch" }] } }, { name: "Log", address: "log", values: { lamp: "hall" } }, { name: "Lost", address: "log" }] },
			{ kind: "columns", blocks: [{ kind: "text", text: "Left" }, { kind: "text", text: "Right" }] }
		] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part [role=tab]", ["Facts", "Log", "Lost"]);
		await hubStage.showTexts("screen.part block-columns p", ["Left", "Right"]);
		await hubStage.press("screen.part [role=tab]:nth-child(3)");
		await hubStage.showTexts("screen.part tab-page:not([hidden]) [role=alert]", ["Which lamp?"]);
		await hubStage.press("screen.part [role=tab]:nth-child(2)");
		await hubStage.showTexts("screen.part tab-page:not([hidden]) [mlt-click=part-item]", ["Clear it"]);
		await hubStage.press("screen.part tab-page:not([hidden]) [mlt-click=part-item]");
		await hubStage.until(() => hubService.asked("part-call").some(({ call }) => call === "clear"), "the button of the page that was read");
		assertEqual(hubService.asked("part-call").map(({ call, values }) => [call, values.lamp ?? null]).slice(0, 4), [["home", null], ["log", null], ["log", "hall"], ["clear", "hall"]], "each page is read once, and what the button sends");
	},

	async "a part: every kind of block, its calls, and what it refuses"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await openPart(hubStage);
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call home {}"]);
		await hubStage.showTexts("screen.part [data-kind=message] > p", ["Two lamps"]);
		await hubStage.showTexts("screen.part h2", ["One", "All"]);
		const shownTime = new Date(1766700000 * 1000).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
		await hubStage.showTexts("screen.part dl > *", ["Name", "Hall", "Seen", shownTime]);
		await hubStage.showTexts("screen.part td:not(:last-child)", ["Hall", "one\ntwo", "Office", shownTime]);
		assertEqual(hubStage.findAll("screen.part td:last-child button").length, 1, "a menu only where a row has one");
		assertEqual(hubStage.findAll("screen.part details").map((foldNode) => foldNode.open), [true, false], "a folded form");
		await hubStage.press("screen.part td:last-child button");
		await hubStage.pressEntry("part-row/part-item-0:3/0/0");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call look {\"lampId\":7}"]);
		await hubStage.press("screen.part block-items button[data-arg=\"6/0\"]");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call home {}"]);
		await hubStage.press("screen.part block-items button[data-arg=\"6/1\"]");
		await hubStage.showTexts("modal-screen modal-body > p", ["All of them?"]);
		await hubStage.confirmBox("confirm");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call off {}"]);
		await hubStage.press("screen.part td:last-child button");
		await hubStage.pressEntry("part-row/part-item-1:3/0/1");
		await closeRefusal(hubStage, "The lamp is hot");
		assertEqual(hubService.asked("part-call").map(({ part, call }) => [part, call]), [["lamps", "home"], ["lamps", "look"], ["lamps", "home"], ["lamps", "off"], ["lamps", "break"]], "calls");
	},

	async "a part answer saves as one reader document, and tells the service nothing"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await openPart(hubStage);
		const frameWindow = hubStage.frameWindow, originalObjectUrl = frameWindow.URL.createObjectURL, originalRevoke = frameWindow.URL.revokeObjectURL, originalClick = frameWindow.HTMLAnchorElement.prototype.click;
		let savedBlob = null, clickedNode = null;
		frameWindow.URL.createObjectURL = (blob) => { savedBlob = blob; return "blob:saved-answer"; };
		frameWindow.URL.revokeObjectURL = () => {};
		frameWindow.HTMLAnchorElement.prototype.click = function () { clickedNode = this; };
		const askedBefore = hubService.asked("part-call").length;
		try {
			await hubStage.press("screen.part button.button-save");
			await hubStage.until(() => clickedNode, "the download link");
			const savedText = await savedBlob.text();
			assertEqual([clickedNode.download.endsWith(".html"), clickedNode.isConnected, savedBlob.type, savedText.startsWith("<!doctype html>"), savedText.includes("view-document"), savedText.includes("Hall"), savedText.includes("<button"), hubService.asked("part-call").length - askedBefore], [true, false, "text/html;charset=utf-8", true, true, true, false, 0], "the saved document");
		} finally {
			frameWindow.URL.createObjectURL = originalObjectUrl;
			frameWindow.URL.revokeObjectURL = originalRevoke;
			frameWindow.HTMLAnchorElement.prototype.click = originalClick;
		}
	},

	async "a form in the page of a part keeps the field the person is in"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await openPart(hubStage);
		const queryInput = "form[data-form=part-lamps-find] form-row:nth-of-type(2) input";
		await hubStage.type(queryInput, "hall");
		await hubStage.press("form[data-form=part-lamps-find] button[type=submit]");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call find {\"pageNumber\":1,\"place\":\"\",\"query\":\"hall\"}"]);
		assertEqual(hubStage.frameWindow.document.activeElement === hubStage.findAll(queryInput)[0], true, "the focus");
	},

	async "a call of a part that ends with nothing to show says that it is done, and the page stays"(hubStage) {
		let emptyAnswer = { log: "Switched off" };
		const homeBlocks = [{ kind: "text", text: "Two lamps" }, { kind: "menu", items: [{ name: "All off", call: "off" }, { name: "Dim", call: "dim", isDanger: true }] }, { kind: "form", name: "Find", call: "find", command: "Search", fields: [{ name: "place", kind: "string" }] }, { kind: "form", name: "Mend", call: "mend", fields: [{ name: "place", kind: "string" }] }];
		const hubService = createService({ "part-call": ({ call }) => ["part-result", call === "home" ? { blocks: homeBlocks } : emptyAnswer] });
		const doneNow = (doneName) => hubStage.until(() => hubStage.findAll("plane-note [data-t=s-done]").length === 1 && hubStage.texts("plane-note b").join() === doneName, `the line after ${doneName}`);
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.press("screen.part block-items button[data-arg=\"1/0\"]");
		await doneNow("All off");
		emptyAnswer = { blocks: [] };
		await hubStage.press("screen.part block-items button[data-arg=\"1/1\"]");
		await hubStage.confirmBox("confirm");
		await doneNow("Dim");
		await hubStage.press("form[data-form=part-lamps-find] button[type=submit]");
		await doneNow("Search");
		await hubStage.press("form[data-form=part-lamps-mend] button[type=submit]");
		await doneNow("Mend");
		await hubStage.absent("modal-screen");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Two lamps"]);
	},

	async "an answer of a wrong form is no act that is done"(hubStage) {
		const hubService = createService({ "part-call": ({ call }) => ["part-result", { blocks: call === "home" ? [{ kind: "menu", items: [{ name: "All off", call: "off" }] }] : {} }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.press("screen.part block-items button[data-arg=\"0/0\"]");
		await hubStage.find("modal-screen header-body b[data-t=refused]");
		await hubStage.absent("plane-note [data-t=s-done]");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "a part whose first page has nothing says so"(hubStage) {
		await hubStage.open(createService({ "part-call": () => ["part-result", {}] }).openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.find("screen.part .card p[data-t=s-empty]");
	},

	async "an entry of a part and an operation that end with nothing to show say that they are done, and the list is read again"(hubStage) {
		let waitingEntries = [{ id: "hall", name: "Mend the hall lamp", since: 1798277400, call: "mend" }];
		const hubService = createService({
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", inbox: "waiting", described: [{ call: "off", mode: "write", purpose: "Switch all off", fields: [] }] }] }],
			"part-call": ({ call }) => { if (call === "mend") { waitingEntries = []; } return ["part-result", call === "waiting" ? { entries: waitingEntries } : { log: "done" }]; }
		});
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Mend the hall lamp", "Which lamp?"]);
		await pressTile(hubStage, "questions/lamps:hall");
		await hubStage.pressEntry("question/open:questions/lamps:hall");
		await hubStage.showTexts("plane-note b", ["Mend the hall lamp"]);
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?"]);
		hubStage.frameWindow.location.hash = `#run:${encodeURIComponent("/lamps/off")}`;
		await hubStage.confirmBox("run");
		await hubStage.showTexts("plane-note b", ["Switch all off"]);
		await hubStage.absent("modal-screen");
		await hubStage.absent("screen.part");
		await hubStage.pressEntry("index-mode/command-line");
		await hubStage.type("screen.lines input[name=line]", "/lamps/off");
		await hubStage.pressKey("screen.lines input[name=line]", "Enter");
		await hubStage.until(() => hubStage.texts("screen.lines").join().includes("Switch all off: done"), "the line of the command");
	},

	async "a part that fails says so at its own place"(hubStage) {
		await hubStage.open(createService({ "part-call": () => ["notify-error", { message: "failed", detail: "No such lamp" }] }).openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part .card p", ["No such lamp"]);
		await hubStage.find("screen.part h2[data-t=s-part-failed]");
	},

	async "a long choice is found by typing and rows of a table are ticked in the box of a call, in the words of the page"(hubStage) {
		const hubService = createService({
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", described: [{ call: "move", mode: "write", purpose: "Move a lamp", fields: [
				{ name: "place", kind: "choice", label: "Place", options: Array.from({ length: 30 }, (emptyItem, placeIndex) => ({ id: `p${placeIndex}`, name: `Place ${placeIndex}` })) },
				{ name: "lamps", kind: "several", label: "Lamps", columns: ["Lamp", { name: "watts", label: "Watts", kind: "number" }], options: [{ id: "a", cells: ["Hall", 60] }, { id: "b", cells: ["Office", 40] }] }
			] }] }] }],
			"part-call": () => ["part-result", { blocks: [{ kind: "text", text: "Moved" }] }]
		});
		const wordOf = (wordPlace) => hubStage.frameWindow.getComputedStyle(hubStage.findAll(`modal-screen ${wordPlace}`)[0], "::before").content;
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api#run:${encodeURIComponent("/lamps/move")}` });
		await hubStage.find("modal-screen form-search > input");
		await hubStage.type("modal-screen form-search > input", "nowhere");
		assertEqual([wordOf("search-none"), wordOf("list-option.option-none > option-name"), wordOf(".option-all > option-name")], ["\"Nothing found\"", "\"None\"", "\"All\""], "the words");
		await hubStage.type("modal-screen form-search > input", "place 17");
		hubStage.findAll("modal-screen form-search > input")[0].dispatchEvent(new hubStage.frameWindow.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
		await hubStage.press("modal-screen form-row [data-shows=table] tbody input");
		await hubStage.press("modal-screen form button[type=submit]");
		await hubStage.until(() => hubService.asked("part-call").length, "the call is asked");
		assertEqual(hubService.asked("part-call")[0].values, { place: "p17", lamps: ["a"] }, "what is sent");
		await hubStage.absent("modal-screen");
	},

	async "a form of a part shows blocks among its fields, one of them read by a call, and sends none, in the part, in its box and in the box of a call"(hubStage) {
		const formFields = [
			{ name: "warned", kind: "block", block: { kind: "text", text: "The hall is dark" } },
			{ name: "seen", kind: "block", label: "Lamps now", address: "list", values: { hall: 7 } },
			{ name: "level", kind: "number", label: "Level", value: 3 }
		];
		let isAway = true;
		const hubService = createService({
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", described: [{ call: "dim", mode: "write", purpose: "Dim a lamp", fields: formFields }] }] }],
			"part-call": ({ call: callName }) => callName === "home" ? ["part-result", { blocks: [{ kind: "form", name: "Dim", call: "dim", command: "Dim", fields: formFields }, { kind: "menu", items: [{ name: "Dim all", call: "dim", fields: formFields }] }] }]
				: callName === "dim" ? ["part-result", { blocks: [{ kind: "text", text: "Dimmed" }] }]
				: isAway ? ["notify-error", { message: "failed", detail: "The list is away" }]
				: ["part-result", { blocks: [{ kind: "table", columns: ["Lamp"], rows: [["Hall lamp"]] }, { kind: "menu", items: [{ name: "Break it", call: "break" }] }] }]
		});
		const askedCalls = (callName) => hubService.asked("part-call").filter((askedCall) => askedCall.call === callName);
		const sendsNone = async (formPlace, sentCount) => {
			await hubStage.showTexts(`${formPlace} form-block td`, ["Hall lamp"]);
			assertEqual([hubStage.texts(`${formPlace} form-block`)[0], hubStage.findAll(`${formPlace} form-block button`).length], ["The hall is dark", 0], "the block given at once, and no command in either");
			await hubStage.press(`${formPlace} form-commands button[type=submit]`);
			await hubStage.until(() => askedCalls("dim").length === sentCount, "the call is asked");
			assertEqual(askedCalls("dim").at(-1).values, { level: 3 }, "what is sent");
		};
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.until(() => hubStage.texts("screen.part form-block").join().includes("The list is away"), "why the list was not read");
		isAway = false;
		await hubStage.press("screen.part form-block button.button-retry");
		await sendsNone("screen.part", 1);
		assertEqual(askedCalls("list").map(({ part, values }) => [part, values]), [["lamps", { hall: 7 }], ["lamps", { hall: 7 }]], "how the list was asked");
		hubStage.frameWindow.location.hash = `#run:${encodeURIComponent("/lamps/dim")}`;
		await sendsNone("modal-screen", 2);
		await hubStage.showTexts("screen.part .card p", ["Dimmed"]);
		await hubStage.press("screen.part [mlt-click=open-part]");
		await hubStage.press("screen.part [mlt-click=part-item]");
		await sendsNone("modal-screen", 3);
		await hubStage.absent("modal-screen");
	},

	async "a call its project describes is asked for with its values, and a refusal stays in its box"(hubStage) {
		let isRefused = true;
		const hubService = createService({
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", described: [{ call: "dim", mode: "write", purpose: "Dim a lamp", fields: [{ name: "level", kind: "number", label: "Level", required: true }, { name: "slow", kind: "flag", label: "Slowly", required: false }] }] }] }],
			"part-call": () => (isRefused ? ["notify-error", { detail: "The lamp is sealed", fields: { level: "at most 4" } }] : ["part-result", { blocks: [{ kind: "text", text: "Dimmed" }] }])
		});
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api#run:${encodeURIComponent("/lamps/dim?level=3")}` });
		await hubStage.find("modal-screen form");
		await hubStage.press("modal-screen form button[type=submit]");
		await hubStage.until(() => hubStage.texts("modal-screen").join().includes("The lamp is sealed"), "the refusal in the box");
		assertEqual([hubStage.findAll("modal-screen [aria-invalid=true]").map((inputNode) => inputNode.type), hubStage.texts("modal-screen").join().includes("at most 4")], [["number"], true], "the level alone is marked, with its own reason");
		isRefused = false;
		await hubStage.confirmBox("run");
		await hubStage.until(() => hubStage.texts("screen.part").join().includes("Dimmed"), "the answer in the part");
		assertEqual(hubService.asked("part-call").at(-1), { part: "lamps", call: "dim", values: { level: 3, slow: false } }, "what was asked");
		await hubStage.pressEntry("index-mode/command-line");
		await hubStage.type("screen.lines input[name=line]", "/lamps/dim level=4 slow=yes");
		await hubStage.pressKey("screen.lines input[name=line]", "Enter");
		await hubStage.until(() => hubStage.texts("screen.lines .answer").join().includes("Dimmed"), "the answer on the line");
		const typedTime = await hubStage.find("screen.lines .typed time");
		assertEqual([typedTime.textContent, typedTime.title], [new Date(typedTime.dateTime).toLocaleTimeString("en"), typedTime.dateTime], "the time of a typed line");
		assertEqual(hubService.asked("part-call").at(-1), { part: "lamps", call: "dim", values: { level: 4, slow: true } }, "what the line asked");
		isRefused = true;
		await hubStage.type("screen.lines input[name=line]", "/lamps/dim level=5");
		await hubStage.pressKey("screen.lines input[name=line]", "Enter");
		await hubStage.showTexts("screen.lines p[data-level=error]", ["level= at most 4\nThe lamp is sealed"]);
	},

	async "the number of entries that wait stands in the menu and on the icon of the application"(hubStage) {
		const shownBadges = [], openRejections = [];
		const hubService = createService();
		const { prepareWindow } = hubService.openOptions;
		await hubStage.open({ ...hubService.openOptions, prepareWindow(frameWindow) {
			prepareWindow(frameWindow);
			// a browser may refuse the number, and the Hub goes on
			frameWindow.navigator.setAppBadge = (entryCount) => { shownBadges.push(entryCount); return frameWindow.Promise.reject(new Error("not allowed")); };
			frameWindow.addEventListener("unhandledrejection", (rejectionEvent) => { rejectionEvent.preventDefault(); openRejections.push(rejectionEvent.reason.message); });
		} });
		const countText = () => hubStage.texts('[data-menu-key="index-mode/questions:questions"] menu-value');
		await hubStage.until(() => countText().join() === "2" && shownBadges.at(-1) === 2, "two wait");
		hubService.push("notify-inbox", { inbox: [{ id: "q1", name: "May I go on?" }] });
		await hubStage.until(() => countText().join() === "1" && shownBadges.at(-1) === 1, "one waits");
		hubService.push("notify-inbox", { inbox: [] });
		await hubStage.until(() => countText().length === 0 && shownBadges.at(-1) === 0, "nothing waits, and no number stands");
		hubService.push("notify-inbox", { inbox: [{ id: "q1", name: "May I go on?" }] });
		await hubStage.until(() => shownBadges.at(-1) === 1, "one waits again");
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.until(() => shownBadges.at(-1) === 0, "the number goes with the person");
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		assertEqual(openRejections, [], "refusals left open");
	},

	async "the entry that holds up most work stands first, and names that work"(hubStage) {
		const blockedItems = [{ id: "i7", title: "Hang the lamps", blockedBy: "task-other, task-buy.md" }, { id: "i8", title: "Light the hall", blockedBy: "task-buy" }, { id: "i9", title: "Sweep the hall", blockedBy: "task-buyer" }];
		const hubService = createService({ "dispatch-read": ({ state }) => ["dispatch-data", { counts: { blocked: 3 }, more: false, items: state === "blocked" ? blockedItems : [] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?"]);
		assertEqual(hubService.asked("dispatch-read"), [], "the board is not read where no entry names an item");
		hubService.push("notify-inbox", { inbox: [{ id: "q2", name: "Which lamp?", device: "s2", since: "2026-12-26T10:00:00Z", item: "task-buy" }, { id: "q1", name: "May I go on?", device: "s1", since: "2026-12-26T09:00:00Z", item: "" }] });
		await pressMode(hubStage, "home");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).slice(0, 2).join() === "Which lamp?,May I go on?", "the one that holds up two items goes first on the dashboard");
		await pressMode(hubStage, "questions");
		await hubStage.showTexts(TILE_NAMES, ["Which lamp?", "May I go on?"]);
		await pressTile(hubStage, "questions/q2");
		await hubStage.showTexts("[data-menu=question] menu-heading.menu-holds-up ~ menu-note", ["Hang the lamps", "Light the hall"]);
	},

	async "what entries hold up goes with the person, and a board that cannot be read leaves the oldest first"(hubStage) {
		const heldAnswer = ["dispatch-data", { counts: {}, more: false, items: [{ id: "i7", title: "Hang the lamps", blockedBy: "task-buy" }] }];
		let answerBoard = null;
		const heldInbox = [{ id: "q2", name: "Which lamp?", since: "2026-12-26T10:00:00Z", item: "task-buy" }, { id: "q1", name: "May I go on?", since: "2026-12-26T09:00:00Z" }];
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: heldInbox }], "sign-in-verify": () => ["session-data", { ...createSession(), inbox: heldInbox }], "act-as": ({ role: askedRole }) => ["session-data", { ...createSession({}, { role: askedRole }), inbox: heldInbox }], "dispatch-read": () => new Promise((answerCall) => { answerBoard = answerCall; }) });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.until(() => answerBoard, "the board is asked for");
		answerBoard(["notify-error", { message: "dispatch-read", detail: "no board" }]);
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?"]);
		await pressMode(hubStage, "questions");
		answerBoard(heldAnswer);
		await hubStage.showTexts(TILE_NAMES, ["Which lamp?", "May I go on?"]);
		await pressMode(hubStage, "questions");
		const lateAnswer = answerBoard;
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => answerBoard !== lateAnswer, "the board is asked for again in the new role");
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?"]);
		lateAnswer(heldAnswer);
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?"]);
	},

	async "an entry says since when it waits, in the language of the page"(hubStage) {
		await hubStage.open({ ...createService().openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/q2");
		await hubStage.showTexts("[data-menu=question] dt.menu-waits-since + dd", [new Date("2026-12-26T10:00:00Z").toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })]);
	},

	async "the moment of a question keeps the text of the rig as its original"(hubStage) {
		const rigText = "2026-12-26 12:00 +0200", zonedSession = { ...createSession(), inbox: [{ id: "q1", name: "May I go on?", device: "s1", since: rigText }] };
		await hubStage.open({ ...createService({ "restore-session": () => ["session-data", zonedSession] }).openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/q1");
		const sinceTime = await hubStage.find("[data-menu=question] dt.menu-waits-since + dd time");
		assertEqual([sinceTime.title, sinceTime.textContent], [rigText, new Date("2026-12-26T10:00:00Z").toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })], "the original and the shown");
	},

	async "a time in the note of a card is shown as the time of the browser, on the card and in its pane, and is not cut"(hubStage) {
		const stampText = "2026-12-21 00:36 +0200", shownTime = new Date("2026-12-20T22:36:00Z").toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
		const timedSession = { ...createSession(), status: [{ device: "s1", state: "running", chapter: stampText }, { device: "s2", state: "waiting", started: "since ten" }] };
		const { openOptions } = createService({ "restore-session": () => ["session-data", timedSession] });
		await hubStage.open({ ...openOptions, keptValues: { "portal.mode": "sessions" }, prepareWindow: (frameWindow) => { frameWindow.frameElement.style.inlineSize = "200px"; openOptions.prepareWindow(frameWindow); } });
		await hubStage.showTexts('index-list button.tile[data-arg="sessions/s1"] time', [shownTime]);
		assertEqual(hubStage.findAll('index-list button.tile[data-arg="sessions/s1"] time').map((timeNode) => timeNode.title), [stampText], "the original on the card");
		await hubStage.showTexts('index-list button.tile[data-arg="sessions/s2"] > span', ["Bert", "since ten"]);
		assertEqual(hubStage.findAll('index-list button.tile[data-arg="sessions/s2"] time').length, 0, "a time in a plain note");
		const [timeLine] = hubStage.findAll('index-list button.tile[data-arg="sessions/s1"] > span:has(time)');
		assertEqual([hubStage.findAll('index-list button.tile[data-arg="sessions/s1"] > i.state').length, timeLine.scrollWidth <= timeLine.clientWidth], [1, true], "the state mark, and the line of the time whole");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.showTexts("[data-menu=session] pane-block time", [shownTime]);
		assertEqual(hubStage.findAll("[data-menu=session] pane-block time").map((timeNode) => timeNode.title), [stampText], "the original in the pane");
	},

	async "what waits is ordered by the moment, not by the text of the time"(hubStage) {
		const twoZones = { ...createSession(), inbox: [{ id: "q2", name: "Later", since: "2026-12-26 11:30 +0100" }, { id: "q1", name: "Sooner", since: "2026-12-26 12:00 +0200" }] };
		await hubStage.open({ ...createService({ "restore-session": () => ["session-data", twoZones] }).openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["Sooner", "Later"]);
	},

	async "a part brings entries to the inbox: in their order, opened by their call, and gone once settled"(hubStage) {
		let waitingEntries = [{ id: "hall/1", name: "Mend the hall lamp", note: "dark", text: "It went out at noon.", since: 1798277400, call: "mend", values: { lampId: 7 } }];
		const hubService = createService({ ...BRINGING_PART, "part-call": ({ call }) => ["part-result", call === "waiting" ? { entries: waitingEntries } : { blocks: [{ kind: "text", text: `Call ${call}` }] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Mend the hall lamp", "Which lamp?"]);
		hubService.push("notify-inbox", { inbox: [] });
		await hubStage.showTexts(TILE_NAMES, ["Mend the hall lamp"]);
		await pressTile(hubStage, "questions/lamps:hall%2F1");
		await hubStage.until(() => hubStage.texts("context-body").join().includes("It went out at noon."), "its text in the pane");
		await hubStage.pressEntry("question/open:questions/lamps:hall%2F1");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call mend"]);
		assertEqual(hubService.asked("part-call").at(-1), { part: "lamps", call: "mend", values: { lampId: 7 } }, "what the entry asked");
		waitingEntries = [];
		await hubStage.press("screen.part button.button-close");
		await hubStage.find("index-list > p[data-t=s-inbox-none]");
	},

	async "a part brings nodes to the directory, with edges that lead both ways"(hubStage) {
		const lampNodes = [{ id: "hall/1", name: "Hall lamp", note: "on", text: "By the stairs.", call: "show", values: { lampId: 7 }, edges: [{ name: "Kept by", person: "ada" }, { name: "Kept by", person: "stranger" }, { name: "Kept by", person: "bert" }, { name: "Mended in", session: "s1" }, { name: "Part of", group: "product:lamps" }, { name: "Fed by", node: "mains/1" }] }, { id: "mains/1", name: "Mains" }];
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", directory: "nodes" }] }], "part-call": ({ call }) => ["part-result", call === "nodes" ? { nodes: lampNodes } : { blocks: [{ kind: "text", text: `Call ${call}` }] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "nodes" } });
		await hubStage.showTexts(TILE_NAMES, ["Hall lamp", "Mains"]);
		await pressTile(hubStage, "nodes/lamps:hall%2F1");
		await hubStage.showTexts("[data-menu=node] :is(menu-heading, .menu-facts dd)", ["By the stairs.", "Kept by", "Mended in", "Part of", "Fed by"]);
		assertEqual(hubStage.entryKeys("node"), ["open:nodes/lamps:hall%2F1", "node:people/ada", "node:people/bert", "node:sessions/s1", "node:groups/product:lamps", "node:nodes/lamps:mains%2F1"], "the edges, with none to a person who cannot be seen");
		await hubStage.pressEntry("node/node:nodes/lamps:mains%2F1");
		await hubStage.pressEntry("node/node:nodes/lamps:hall%2F1");
		await hubStage.pressEntry("node/node:people/ada");
		await hubStage.pressEntry("person/node:nodes/lamps:hall%2F1");
		await hubStage.pressEntry("node/node:sessions/s1");
		await hubStage.pressEntry("session/node:nodes/lamps:hall%2F1");
		await hubStage.pressEntry("node/node:groups/product:lamps");
		await hubStage.pressEntry("group/node:nodes/lamps:hall%2F1");
		await hubStage.pressEntry("node/open:nodes/lamps:hall%2F1");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call show"]);
		assertEqual(hubService.asked("part-call").at(-1).values, { lampId: 7 }, "what the node asked");
	},

	async "the search finds the nodes of a part from any list, and a part that fails says so in the directory"(hubStage) {
		let isBroken = false;
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", directory: "nodes" }] }], "part-call": () => (isBroken ? ["notify-error", { message: "part-call", detail: "The lamp is hot" }] : ["part-result", { nodes: [{ id: "h1", name: "Hall lamp" }] }]) });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "tasks" } });
		await hubStage.until(() => hubService.asked("part-call").length === 1, "the nodes are read with the parts");
		await hubStage.type("screen.index input", "hall lamp");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).includes("Hall lamp"), "the find");
		await hubStage.type("screen.index input", "");
		isBroken = true;
		for (const modeName of ["people", "groups"]) {
			const askedCount = hubService.asked("part-call").length;
			await pressMode(hubStage, modeName);
			await hubStage.showTexts("index-list part-place", ["LampsThe lamp is hot"]);
			assertEqual(hubService.asked("part-call").length, askedCount + 1, `asked when the list ${modeName} opens`);
		}
	},

	async "a rig that cannot read its tools or tasks says so on the dashboard, and the rest works"(hubStage) {
		let isBroken = true;
		const brokenAnswer = (commandName) => ["notify-error", { message: commandName, detail: `${commandName} is broken` }];
		const hubService = createService({ "parts-read": () => isBroken ? brokenAnswer("parts-read") : ["parts-data", { parts: [] }], "tasks-read": () => isBroken ? brokenAnswer("tasks-read") : ["task-items", { lines: [], tasks: [], next: null }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("index-list rig-notice p:last-child", ["parts-read is broken", "tasks-read is broken"]);
		await hubStage.absent("modal-screen");
		await hubStage.find('index-list button[data-arg="sessions/s2"]');
		isBroken = false;
		hubService.push("notify-user", { user: createSession().user });
		await hubStage.absent("index-list rig-notice");
	},

	async "the dashboard says while the team services of the rig are disabled"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), notices: [{ id: "team-disabled" }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find('index-list rig-notice [data-t="s-team-disabled"]');
		hubService.push("notify-notices", { notices: [] });
		await hubStage.absent("index-list rig-notice");
	},

	async "a list is not called empty while a part that could fill it did not answer"(hubStage) {
		let isBroken = true;
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [] }], "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", inbox: "waiting", directory: "nodes" }] }], "part-call": () => (isBroken ? ["notify-error", { message: "part-call", detail: "The lamp is hot" }] : ["part-result", { nodes: [], entries: [] }]) });
		for (const modeName of ["questions", "nodes"]) {
			const openList = () => hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": modeName } });
			isBroken = true;
			await openList();
			await hubStage.showTexts("index-list part-place", ["LampsThe lamp is hot"]);
			await hubStage.absent("index-list :is([data-t=s-empty], [data-t=s-inbox-none])");
			isBroken = false;
			await openList();
			await hubStage.absent("index-list part-place");
			await hubStage.find("index-list :is([data-t=s-empty], [data-t=s-inbox-none])");
		}
	},

	async "the nodes of a part go with the role"(hubStage) {
		let heldRole = "";
		const hubService = createService({ "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; },
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", directory: "nodes" }] }], "part-call": () => (heldRole ? new Promise(() => {}) : ["part-result", { nodes: [{ id: "h1", name: "Hall lamp" }] }]) });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "nodes" } });
		await hubStage.showTexts(TILE_NAMES, ["Hall lamp"]);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.showTexts(TILE_NAMES, []);
	},

	async "a role by keyword stands in the choice of the role, and opens nothing of an admin or an owner"(hubStage) {
		const hubService = createService({ ...rolesAnswers({}, { titles: { "role:reader": "Reader of lamps" } }) });
		await hubStage.open(hubService.openOptions);
		await hubStage.actIn("role:role-reader:*");
		await hubStage.until(() => hubService.asked("parts-read").length === 2, "the parts of the role are asked for");
		assertEqual([hubStage.entryKeys("index-mode").includes("launch"), hubStage.findAll("[data-menu=this-rig]").length], [false, 0], "no start of a session, and nothing of the rig");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => hubService.asked("knowledge-search").length === 1, "the documents are searched");
		assertEqual(["outside-search", "talk-search"].map((commandName) => hubService.asked(commandName).length), [0, 0], "neither Jira and Confluence nor what was said");
	},

	async "what a role hides has no list, no screen and no find in it, and is back in another role"(hubStage) {
		const hubService = createService({ ...rolesAnswers({}, { titles: { "role:quiet": "Quiet" }, hidden: { "role:quiet": ["hub-sessions", "hub-groups", "hub-config"] } }) });
		const shownModes = () => hubStage.findAll("index-menu button").map((modeNode) => modeNode.dataset.arg), pathsIn = (setName) => hubStage.findAll(`index-list button.tile[data-arg^="${setName}/"]`).length;
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find("screen.session");
		await hubStage.actIn("role:role-quiet:*");
		await hubStage.absent("screen.session");
		await hubStage.find("index-list");
		assertEqual(shownModes(), ["home", "people", "questions", "stuck", "runs", "asks", "dispatch", "actions"], "the lists of the role");
		await hubStage.until(() => hubStage.findAll("index-list index-header > span[data-t]").map((headNode) => headNode.dataset.t).join() === "waiting,parts", "the first screen");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => /session|groups|launch|config/.test(entryKey)), [], "no entry leads to what is hidden");
		assertEqual(hubStage.entryKeys("this-rig").filter((entryKey) => /config/.test(entryKey)), [], "nor one of the rig");
		await pressTile(hubStage, "questions/q1");
		await hubStage.find('context-body [data-menu="question"]');
		assertEqual(hubStage.entryKeys("question").filter((entryKey) => entryKey.startsWith("node:")), [], "nor one of a question");
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => pathsIn("documents") > 0, "the documents");
		assertEqual([pathsIn("sessions"), pathsIn("groups")], [0, 0], "nothing hidden is found");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await hubStage.until(() => pathsIn("sessions") > 0, "the sessions are found again");
		assertEqual(shownModes(), ["home", "groups", "sessions", "people", "questions", "stuck", "runs", "asks", "dispatch", "actions", "tasks"], "the lists of the team");
	},

	async "an address of a hidden session is that of none, and a list kept from the last time gives way to the first screen"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", createSession({}, { hidden: { "": ["hub-sessions"] } })] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "sessions" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api#manage:s1" });
		await hubStage.find("screen.unknown");
		assertEqual(hubService.asked("try-manage"), [], "the session is not asked for");
	},

	async "nothing is asked for a role that hides it, and it is read when a role shows it"(hubStage) {
		const hubService = createService({ ...rolesAnswers({}, { titles: { "role:quiet": "Quiet" }, hidden: { "role:quiet": ["hub-knowledge"] } }), "tasks-read": readTasks });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.role": "role-quiet:*" } });
		await hubStage.type("input[name=find]", "lamp");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).includes("Mend the lamp"), "the sessions are searched");
		await new Promise((nextTurn) => setTimeout(nextTurn, 600));
		assertEqual(["tasks-read", "knowledge-search", "question-words", "outside-search", "talk-search"].map((commandName) => hubService.asked(commandName).length), [0, 0, 0, 0, 0], "what is hidden, or not of the role, is not asked for");
		await hubStage.press("button.button-clear");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await pressMode(hubStage, "tasks");
		await hubStage.find("index-list button.tile");
		assertEqual(hubService.asked("tasks-read"), [{}], "the tasks are read once");
		await hubStage.actIn("role:role-quiet:*");
		await hubStage.absent('index-menu button[data-arg="tasks"]');
		assertEqual(hubStage.findAll("index-list button.tile[data-arg^='tasks/']").length, 0, "no task on the first screen");
	},

	async "who manages the people has their list whatever a role hides, and nobody else"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ type: "tier-admin" }, { hidden: { "": ["hub-people"] } })] });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		await hubStage.find("index-list button.tile");
		hubService.push("notify-user", { user: createSession({ type: "tier-client" }, { hidden: { "": ["hub-people"] } }).user });
		await hubStage.absent('index-menu button[data-arg="people"]');
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
	},

	async "the lists and the acts are those the service names, whatever the tier"(hubStage) {
		const ownSession = createSession();
		await hubStage.open(createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, lists: ["home", "people"], offers: ["dispatch-ask"] } }] }).openOptions);
		await hubStage.find("index-menu button");
		assertEqual([...hubStage.findAll("index-menu button")].map((modeButton) => modeButton.dataset.arg), ["home", "people"], "the lists");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => /^(launch|give-work|add-person)/.test(entryKey)), ["give-work"], "the acts");
	},

	async "where the workspaces are hidden the people stand in one list, and one can be added"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => ["session-data", createSession({}, { hidden: { "": ["hub-groups"] } })] }).openOptions);
		await pressMode(hubStage, "people");
		await hubStage.showTexts(TILE_NAMES, ["Ada", "Bert"]);
		await hubStage.pressEntry("index-mode/add-person");
		await hubStage.find("modal-screen label.label-organisation + input");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
	},

	async "only the start and the choice of a role name one, and the service keeps it"(hubStage) {
		const hubService = createService({ ...rolesAnswers({}, { titles: { "role:reader": "Reader of lamps" } }), "tasks-read": readTasks, "task-output": readOutput });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.role": "role-reader:*" } });
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.until(() => hubService.asked("try-manage").length === 1, "the session");
		await hubStage.press("screen.session header-side button.button-close");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await pressMode(hubStage, "tasks");
		await openTask(hubStage, "task-1");
		await hubStage.until(() => hubService.asked("task-output").length > 0, "the output");
		assertEqual(hubService.askedFrames.filter(({ arguments: askedValues }) => askedValues && "role" in askedValues).map(({ command, arguments: { role } }) => [command, role]), [["restore-session", "role-reader:*"], ["act-as", "tier-owner:*"]], "the commands that name a role");
	},

	async "a role by keyword that was taken away ends, and the person acts for the team again"(hubStage) {
		const hubService = createService({ ...rolesAnswers({}, { titles: { "role:reader": "Reader of lamps" } }) });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.role": "role-reader:*" } });
		await hubStage.until(() => hubService.asked("restore-session").some(({ role }) => role === "role-reader:*"), "the role of the last time counts");
		hubService.push("notify-user", { user: createSession().user });
		await hubStage.until(() => hubService.asked("parts-read").length === 2, "the parts of the team are asked for");
		await hubStage.pressEntry("top/acting");
		assertEqual(hubStage.entryKeys("roles"), ["tier-owner:tier-owner:*", "tier-client:tier-client:product-lamps"], "the roles offered, the taken one not among them");
	},

	async "the pane says the role on every work screen, and the head leaves its room to the search"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => roleWords(hubStage) === "tier-owner", "the role on the index");
		assertEqual(hubStage.texts("screen.index screen-head [data-t^=tier-]"), [], "a role in the head");
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find("screen.session");
		assertEqual(roleWords(hubStage), "tier-owner", "the role on a session");
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.find("screen.login");
		assertEqual(roleWords(hubStage), "", "the role on the sign-in screen");
	},

	async "the head shows the mark of the rig before its name, a long name is cut, and in a narrow window the mark stands alone"(hubStage) {
		const longName = "The House of a Hundred and One Lamps, The HUB";
		const { openOptions } = createService();
		await hubStage.open({ ...openOptions, prepareWindow: (frameWindow) => { frameWindow.document.head.append(Object.assign(frameWindow.document.createElement("meta"), { name: "application-name", content: longName })); openOptions.prepareWindow(frameWindow); } });
		const frameNode = hubStage.frameWindow.frameElement;
		frameNode.style.width = "600px";
		const nameNode = await hubStage.find("screen.index header-logo > span"), markNode = await hubStage.find("screen.index header-logo > img:first-child"), headNode = nameNode.closest("screen-head"), findInput = await hubStage.find("screen.index input[name=find]");
		await markNode.decode();
		assertEqual([markNode.src, markNode.alt, markNode.title, markNode.clientWidth > 15], [hubStage.frameWindow.document.querySelector("link[rel=icon]").href, longName, longName, true], "the mark, and the whole name on it");
		assertEqual([nameNode.textContent, nameNode.scrollWidth > nameNode.clientWidth, hubStage.frameWindow.getComputedStyle(nameNode).textOverflow], [longName, true, "ellipsis"], "the name");
		assertEqual([findInput.clientWidth >= headNode.clientWidth * .3, headNode.scrollWidth <= headNode.clientWidth], [true, true], "the room of the search, and nothing out of the head");
		frameNode.style.width = "390px";
		assertEqual([markNode.clientWidth > 15, nameNode.clientWidth, findInput.clientWidth >= headNode.clientWidth * .5], [true, 0, true], "a narrow window: the mark, no name, and the search");
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await pressTile(hubStage, "sessions/s1");
		assertEqual((await hubStage.find("screen.session header-logo > img")).clientWidth > 15, true, "the mark on a session in a narrow window");
	},

	async "the menu of a product says what it is and how its work stands, and no other group is asked about"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await openGroupMenu(hubStage, "work:home");
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.find(PRODUCT_COUNTS);
		assertEqual(hubStage.findAll("[data-menu=group] .menu-facts > div").map((factNode) => [factNode.querySelector("dt")?.className ?? "", factNode.querySelector("dd").textContent]), [["", "Light for every hall"], ["menu-word menu-product-projects", "farm/lamps, farm/bulbs"], ["menu-word menu-product-tracker", "LMP"], ["menu-word menu-product-wiki", "LAMPDOC"]], "the facts");
		assertEqual(hubStage.findAll("[data-menu=group] .menu-facts a").map((linkNode) => [linkNode.textContent, linkNode.getAttribute("href"), linkNode.target]), [["LMP", "https://tracker.example.org/browse/LMP", "_blank"]], "the links: a key with no address is none");
		assertEqual(hubStage.findAll(PRODUCT_COUNTS).map((countNode) => [countNode.dataset.arg, countNode.textContent]), [["product:lamps/dispatch/running", "1"], ["product:lamps/dispatch/pending", "3"], ["product:lamps/sessions", "2"], ["product:lamps/stuck", "0"]], "the counts, in the order of the board");
		assertEqual(hubService.asked("product-read"), [{ group: "product:lamps" }], "what was asked");
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.until(() => hubService.asked("product-read").length === 2, "opened again, it is asked anew");
	},

	async "a count of a product opens its list in the role of the product"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.press("[data-menu=group] button[data-arg='product:lamps/dispatch/pending']");
		await hubStage.find("index-list button.tile[data-arg='board/i1']");
		assertEqual([roleWords(hubStage), hubService.asked("act-as"), hubService.asked("dispatch-read").map(({ state }) => state)], ["tier-client,Lamps", [{ role: "tier-client:product-lamps" }], ["pending"]], "the role, and the state asked for");
		await hubStage.press("[data-menu=group] button[data-arg='product:lamps/stuck']");
		await hubStage.find(STUCK_TILES);
		assertEqual(hubService.asked("act-as").length, 1, "in that role already, none is taken");
	},

	async "a count of a product the person has no role on opens its list for that product alone"(hubStage) {
		const ownSession = createSession(), hubService = createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, roles: [RIG_ROLE] } }] });
		await hubStage.open(hubService.openOptions);
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.press("[data-menu=group] button[data-arg='product:lamps/dispatch/pending']");
		await hubStage.find("index-list button.tile[data-arg='board/i1']");
		assertEqual([hubService.asked("act-as"), sessionStorage.getItem("portal.only")], [[], "product:lamps"], "no role is asked for, and the list holds the product");
	},

	async "the people of a product stand on its card with what each one is there"(hubStage) {
		await hubStage.open(createService().openOptions);
		const personRoles = () => hubStage.findAll("[data-menu=group] button[data-arg^='people/']").map((edgeNode) => [edgeNode.dataset.arg, edgeNode.querySelector("menu-value [data-t]")?.dataset.t]);
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.find("[data-menu=group] button[data-arg='people/ada']");
		assertEqual(personRoles(), [["people/ada", "tier-client"]], "the tier held for that product, not the one of the team");
		await openGroupMenu(hubStage, "work:home");
		await hubStage.find("[data-menu=group] button[data-arg='people/bert']");
		assertEqual(personRoles(), [["people/bert", "kind-member"]], "a member of the team");
	},

	async "a product with no count shows its facts alone, and a read that is refused is said in its menu"(hubStage) {
		let givenAnswer = productAnswer({ projects: [], tracker: [], wiki: [], counts: {} });
		const hubService = createService({ "product-read": () => givenAnswer });
		await hubStage.open(hubService.openOptions);
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.showTexts("[data-menu=group] .menu-facts dd", ["Light for every hall"]);
		assertEqual(hubStage.findAll(`${PRODUCT_COUNTS}, [data-menu=group] .menu-product-work`).length, 0, "counts, and a heading over none");
		givenAnswer = ["notify-error", { message: "product-read", detail: "no such product" }];
		await openGroupMenu(hubStage, "product:lamps");
		await hubStage.find("[data-menu=group] menu-heading.menu-s-error");
		assertEqual(hubStage.findAll("modal-screen, [data-menu=group] .menu-facts").length, 0, "a box over the page, and old facts");
	},

	async "a press on the role in the pane opens the card on the role now, and a choice changes it"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		// a narrow window, where the pane is not to be seen until it is opened
		hubStage.frameWindow.frameElement.style.width = "400px";
		await hubStage.pressEntry("top/acting");
		assertEqual([hubStage.frameWindow.document.activeElement.dataset.menuKey, hubStage.findAll("context-screen.-lt-open").length], ["roles/tier-owner:tier-owner:*", 1], "the focus, and the pane");
		assertEqual(roleHeadings(hubStage), ["menu-word menu-roles-products"], "no heading with nothing under it");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.until(() => roleWords(hubStage) === "tier-client,Lamps", "the role and its product in the pane");
		assertEqual([hubService.asked("act-as"), hubStage.findAll("context-screen.-lt-open, [data-menu=roles]").length], [[{ role: "tier-client:product-lamps" }], 0], "what was asked, and what is left open");
	},

	async "the role already held closes the card and the pane, and sends nothing"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-owner:tier-owner:*");
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		assertEqual([hubService.asked("act-as"), hubStage.findAll("context-screen.-lt-open, [data-menu=roles]").length], [[], 0], "what was asked, and what is left open");
	},

	async "a role taken stands in the pane before the server answers"(hubStage) {
		const hubService = createHeldRole();
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.until(() => hubService.answerRole, "the role is asked for");
		assertEqual([roleWords(hubStage), roleBusy(hubStage)], ["tier-client,Lamps", [true]], "the pane while the role is asked");
		assertEqual(hubStage.frameWindow.getComputedStyle(await hubStage.find(ROLE_VALUE)).opacity, "0.6", "the look while it waits");
		hubService.answerRole();
		await hubStage.absent(`${ROLE_VALUE}.role-asked`);
		assertEqual([roleWords(hubStage), hubStage.frameWindow.getComputedStyle(await hubStage.find(ROLE_VALUE)).opacity], ["tier-client,Lamps", "1"], "the pane after the answer");
	},

	async "a second role pressed while the first is asked sends nothing"(hubStage) {
		const hubService = createHeldRole({ "restore-session": () => ["session-data", createSession({}, { titles: { "role:cook": "Cook" } })] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.until(() => hubService.answerRole, "the role is asked for");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/role:role-cook:*");
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		assertEqual(hubService.asked("act-as"), [{ role: "tier-client:product-lamps" }], "what was asked");
		hubService.answerRole();
		await hubStage.absent(`${ROLE_VALUE}.role-asked`);
	},

	async "a role that is refused gives the pane the one that is held"(hubStage) {
		const hubService = createHeldRole();
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.until(() => hubService.answerRole, "the role is asked for");
		assertEqual([roleWords(hubStage), roleBusy(hubStage)], ["tier-client,Lamps", [true]], "the pane while the role is asked");
		hubService.answerRole(["notify-error", { message: "act-as", detail: "Not yours" }]);
		await closeRefusal(hubStage, "Not yours");
		assertEqual([roleWords(hubStage), roleBusy(hubStage)], ["tier-owner", [false]], "the pane after the refusal");
	},

	async "a broken connection leaves no busy role"(hubStage) {
		const hubService = createHeldRole();
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.until(() => hubService.answerRole, "the role is asked for");
		assertEqual([roleWords(hubStage), roleBusy(hubStage)], ["tier-client,Lamps", [true]], "the pane while the role is asked");
		hubService.breakConnection();
		hubService.isReachable = true;
		await closeRefusal(hubStage, "the connection was lost");
		await hubStage.press("net-line.connection button.button-retry");
		await hubStage.find(ROLE_VALUE);
		assertEqual([roleWords(hubStage), roleBusy(hubStage)], ["tier-owner", [false]], "the pane after the connection is back");
	},

	async "with one role the pane shows it with no command"(hubStage) {
		const ownSession = createSession();
		await hubStage.open(createService({ "restore-session": () => ["session-data", { ...ownSession, user: { ...ownSession.user, roles: [ownSession.user.roles[0]] } }] }).openOptions);
		await hubStage.find("[data-menu=top] menu-note");
		assertEqual([hubStage.findAll("[data-menu=roles]").length, hubStage.findAll("context-body [data-menu-key='top/acting']").length], [0, 0], "the card and the command");
		assertEqual(hubStage.findAll("[data-menu=top] menu-note [data-t]").map((wordNode) => wordNode.dataset.t), ["acting", "tier-owner"], "the role in the pane");
	},

	async "the card of the roles puts products and working roles under their headings, by title"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => sessionOfRoles([RIG_ROLE, productRole("zoo", "Zoo"), keywordRole("reader", "reader"), productRole("lamps", "Lamps", "tier-contact"), keywordRole("cook", "Cook")]) }).openOptions);
		await hubStage.pressEntry("top/acting");
		assertEqual(hubStage.entryKeys("roles"), ["tier-owner:tier-owner:*", "tier-contact:tier-contact:product-lamps", "tier-client:tier-client:product-zoo", "role:role-cook:*", "role:role-reader:*"], "the roles");
		assertEqual([roleHeadings(hubStage), hubStage.texts("[data-menu=roles] menu-label")], [["menu-word menu-roles-products", "menu-word menu-roles-keywords"], ["Lamps", "Zoo", "Cook", "reader"]], "the headings and the titles");
		assertEqual(hubStage.findAll("[data-menu=roles] menu-value [data-t]").map((wordNode) => wordNode.dataset.t), ["tier-contact", "tier-client"], "what each product gives");
		assertEqual([hubStage.findAll("[data-menu=roles] [aria-checked=true]").map((chosenNode) => chosenNode.dataset.menuKey), hubStage.findAll("input[name=role-find]").length], [["roles/tier-owner:tier-owner:*"], 0], "the chosen one, and no field for so few");
	},

	async "a role held for several products stands once for all of them and once for each"(hubStage) {
		const bothClient = { id: "tier-client:*", keyword: "tier-client", tier: "tier-client", title: "", groups: ["product:hall", "product:lamps"] };
		const roleRows = [RIG_ROLE, bothClient, productRole("lamps", "Lamps"), productRole("hall", "Hall"), productRole("zoo", "Zoo", "tier-admin")];
		const hubService = createService({ "restore-session": () => sessionOfRoles(roleRows), "act-as": ({ role: askedRole }) => { const [frameName, ownSession] = sessionOfRoles(roleRows); return [frameName, { ...ownSession, user: { ...ownSession.user, type: "tier-client", role: askedRole } }]; } });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		assertEqual(hubStage.entryKeys("roles"), ["tier-owner:tier-owner:*", "tier-client:tier-client:*", "tier-client:tier-client:product-hall", "tier-client:tier-client:product-lamps", "tier-admin:tier-admin:product-zoo"], "the roles");
		assertEqual(hubStage.findAll("[data-menu=roles] [data-t=role-all]").map((wordNode) => wordNode.closest("[data-menu-key]").dataset.menuKey), ["roles/tier-client:tier-client:*"], "for all: only where there is one for each too");
		await hubStage.pressEntry("roles/tier-client:tier-client:*");
		await hubStage.until(() => roleWords(hubStage) === "tier-client, ,role-all", "the role in the pane");
		assertEqual(hubService.asked("act-as"), [{ role: "tier-client:*" }], "what was asked");
	},

	async "from nine roles on the card has a field that narrows them by title"(hubStage) {
		const manyRoles = (lampTitle) => [RIG_ROLE, productRole("lamps", lampTitle), productRole("hall", "Hall"), productRole("office", "Office"), productRole("yard", "Yard"), keywordRole("reader", "Reader of lamps"), keywordRole("cook", "Cook"), keywordRole("guard", "Guard"), keywordRole("porter", "Porter")];
		const hubService = createService({ "restore-session": () => sessionOfRoles(manyRoles("Lamps")) });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("top/acting");
		const findInput = await hubStage.find("input[name=role-find]");
		await hubStage.type("input[name=role-find]", "LAMP");
		assertEqual(hubStage.entryKeys("roles"), ["tier-owner:tier-owner:*", "tier-client:tier-client:product-lamps", "role:role-reader:*"], "what the words leave");
		hubService.push("notify-user", { user: sessionOfRoles(manyRoles("Lamps again"))[1].user });
		await hubStage.showTexts("[data-menu=roles] menu-label", ["Lamps again", "Reader of lamps"]);
		assertEqual([hubStage.frameWindow.document.activeElement === findInput, findInput.value], [true, "LAMP"], "the field keeps its focus and its words");
		await hubStage.type("input[name=role-find]", "nothing such");
		assertEqual([hubStage.entryKeys("roles"), roleHeadings(hubStage)], [["tier-owner:tier-owner:*"], ["menu-word menu-s-empty"]], "with no match");
		await hubStage.press("[data-menu=roles] .button-back");
		await hubStage.pressEntry("top/acting");
		assertEqual([(await hubStage.find("input[name=role-find]")).value, hubStage.entryKeys("roles").length], ["", 9], "a card opened anew");
		hubService.push("notify-user", { user: sessionOfRoles(manyRoles("Lamps").slice(0, 8))[1].user });
		await hubStage.absent("input[name=role-find]");
		assertEqual(hubStage.entryKeys("roles").length, 8, "eight roles");
	},

	async "an answer for one place does not cut off the answer for another"(hubStage) {
		const openAnswers = new Map();
		const hubService = createService({ ...BRINGING_PART, "part-call": ({ call }) => new Promise((answerCall) => { openAnswers.set(call, [...(openAnswers.get(call) ?? []), (answerData) => answerCall(["part-result", answerData])]); }) });
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => openAnswers.size === 2, "both places are asked for");
		await pressMode(hubStage, "questions");
		await hubStage.until(() => openAnswers.get("waiting").length === 2, "the inbox is asked for again");
		openAnswers.get("waiting")[1]({ entries: [{ id: "e2", name: "Newer" }] });
		await hubStage.until(() => hubStage.texts(TILE_NAMES).includes("Newer"), "the newer answer");
		openAnswers.get("waiting")[0]({ entries: [{ id: "e1", name: "Older" }] });
		openAnswers.get("today")[0]({ blocks: [{ kind: "text", text: "The place" }] });
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await pressMode(hubStage, "home");
		await hubStage.showTexts("index-list part-place [data-kind=text] > p", ["The place"]);
		assertEqual(hubStage.texts(TILE_NAMES).includes("Older"), false, "an older answer never covers a newer one");
	},

	async "the first screen holds what waits and the tools, with the number of what waits in each, and nothing of the team's work for whoever has none"(hubStage) {
		const hubService = createService({
			"restore-session": () => ["session-data", CLIENT_SESSION],
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", inbox: "waiting" }, { id: "doors", name: "Doors", icon: "key", start: "home" }] }],
			"part-call": ({ part, call }) => ["part-result", call === "waiting" ? { entries: [{ id: "one", name: "A lamp is broken" }, { id: "two", name: "A lamp is dim" }] } : { blocks: [{ kind: "text", text: `Part ${part}` }] }]
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts(TILE_NAMES, ["A lamp is broken", "A lamp is dim", "Lamps", "Doors"]);
		assertEqual(hubStage.findAll("index-list > index-header > span").map((headNode) => headNode.dataset.t), ["waiting", "parts"], "headings");
		assertEqual([hubStage.texts("index-list button.tile[data-arg=lamps] .count"), hubStage.texts("index-list button.tile[data-arg=doors] .count")], [["2"], []], "what waits in each tool");
		await hubStage.press("index-list button.tile[data-arg=doors]");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Part doors"]);
		await hubStage.press("screen.part header-side button.button-close");
		await hubStage.type("input[name=find]", "doo");
		await hubStage.absent("index-list button.tile[data-arg=lamps]");
		await hubStage.find("index-list button.tile[data-arg=doors]");
	},

	async "whoever has one tool and nothing of the team's work stands in it after sign-in, and may leave it"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", CLIENT_SESSION] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.part [data-kind=table]");
		await hubStage.press("screen.part header-side button.button-close");
		await hubStage.find("index-list button.tile[data-arg=lamps]");
		hubService.push("notify-user", { user: { ...CLIENT_SESSION.user, name: "Ada B." } });
		await hubStage.until(() => hubService.asked("parts-read").length === 2, "the tools are read again");
		await new Promise((resolve) => setTimeout(resolve, 50));
		assertEqual(hubStage.findAll("screen.part").length, 0, "a change of the person opens nothing");
		await hubStage.press("index-list button.tile[data-arg=lamps]");
		await hubStage.find("screen.part [data-kind=table]");
	},

	async "whoever runs the rig, or sees a session of the team, stays on the first screen with one tool"(hubStage) {
		for (const [sessionText, sessionData] of [["an admin", { ...CLIENT_SESSION, user: createSession({ type: "tier-admin" }).user }], ["a client with sessions", createSession({ type: "tier-client" })]]) {
			await hubStage.open(createService({ "restore-session": () => ["session-data", sessionData] }).openOptions);
			await hubStage.find("index-list button.tile[data-arg=lamps]");
			await new Promise((resolve) => setTimeout(resolve, 50));
			assertEqual(hubStage.findAll("screen.part").length, 0, sessionText);
		}
		const nameNode = await hubStage.find("index-list button.tile[data-arg=lamps] b"), tileBox = nameNode.parentNode.getBoundingClientRect(), nameBox = nameNode.getBoundingClientRect();
		assertEqual(Math.abs(nameBox.top + nameBox.bottom - tileBox.top - tileBox.bottom) < 4, true, "a name alone stands in the middle of its tile");
	},

	async "a tool of which nothing is open yet is no reason to leave the first screen"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", CLIENT_SESSION], "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "", features: [{ id: "lamps-dim", state: "shown", title: "Dim lamps", purpose: "" }] }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.press("index-list button.tile[data-arg=lamps]");
		await hubStage.showTexts("screen.part .feature b", ["Dim lamps"]);
	},

	async "a part has its place on the dashboard, to be read, and the way into the part"(hubStage) {
		const hubService = createService({ ...BRINGING_PART, "part-call": ({ call }) => ["part-result", call === "waiting" ? { entries: [] } : { blocks: [{ kind: "text", text: `Call ${call}` }, { kind: "menu", items: [{ name: "Again", call: "home" }] }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("index-list part-place [data-kind=text] > p", ["Call today"]);
		assertEqual(hubStage.texts("index-list part-place index-header > span"), ["Lamps"], "whose place it is");
		assertEqual(hubStage.findAll("index-list part-place [data-kind=menu] button").length, 0, "nothing to press but the way in");
		const askedCount = hubService.asked("part-call").length;
		await pressMode(hubStage, "groups");
		await hubStage.press("index-menu button[data-arg=home]");
		await hubStage.until(() => hubService.asked("part-call").length === askedCount + 2, "asked again when the dashboard opens, and not for another list");
		await hubStage.press("index-list part-place button[data-arg=lamps]");
		await hubStage.showTexts("screen.part [data-kind=text] > p", ["Call home"]);
	},

	async "a part lists what may be asked for below its blocks, and a press asks for it"(hubStage) {
		const lampFeatures = [{ id: "lamps-see", state: "open", title: "See lamps", purpose: "" }, { id: "lamps-dim", state: "shown", title: "Dim lamps", purpose: "Makes them darker" }, { id: "lamps-log", state: "shown", title: "Lamp log", purpose: "", asked: "waiting" }, { id: "lamps-sell", state: "shown", title: "Sell lamps", purpose: "", asked: "dismissed" }, { id: "lamps-none", state: "hidden", title: "None", purpose: "" }];
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", features: lampFeatures }] }], "feature-request": () => ["command-done", { command: "feature-request" }] });
		await hubStage.open(hubService.openOptions);
		await openPart(hubStage);
		await hubStage.showTexts("screen.part .feature b", ["Dim lamps", "Lamp log", "Sell lamps"]);
		assertEqual(hubStage.findAll("screen.part .feature :is([data-t], button)").map((stateNode) => stateNode.dataset.t ?? stateNode.className), ["button-ask-access", "s-feature-waiting", "s-feature-dismissed"], "what may be done with each");
		await hubStage.press("screen.part .feature button[data-arg=lamps-dim]");
		await hubStage.type("modal-screen textarea", "For the hall");
		await hubStage.press("modal-screen button.button-ask-access");
		await hubStage.find("modal-screen view-text[data-t=s-feature-asked]");
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("feature-request").map(({ feature, note }) => [feature, note]), [["lamps-dim", "For the hall"]], "what was asked");
		assertEqual(hubStage.findAll("screen.part .feature [data-t]").map((stateNode) => stateNode.dataset.t), ["s-feature-waiting", "s-feature-waiting", "s-feature-dismissed"], "and it is not offered again");
	},

	async "a part of which nothing is open calls nothing, and opens as soon as a feature is given"(hubStage) {
		let lampPart = { id: "lamps", name: "Lamps", icon: "action", start: "", calls: {}, features: [{ id: "lamps-dim", state: "shown", title: "Dim lamps", purpose: "" }] };
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [lampPart] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part .feature b", ["Dim lamps"]);
		assertEqual([hubStage.findAll("screen.part [data-t=s-part]").length, hubService.asked("part-call").length], [0, 0], "nothing is asked of its program");
		lampPart = { ...lampPart, start: "home", features: [{ ...lampPart.features[0], state: "open" }] };
		hubService.push("notify-user", { user: createSession({ name: "Ada B." }).user });
		await hubStage.find("screen.part [data-kind=table]");
		assertEqual(hubStage.findAll("screen.part .feature").length, 0, "nothing is left to ask for");
	},

	async "a part that fails or hangs says so at its own place, and the rest goes on"(hubStage) {
		const offeredParts = [["lamps", "Lamps"], ["doors", "Doors"], ["bells", "Bells"]].map(([partId, partName]) => ({ id: partId, name: partName, icon: "action", start: "home", inbox: "waiting", dashboard: "today" }));
		const partAnswers = { lamps: () => ["notify-error", { message: "part-call", detail: "The lamp is hot" }], doors: () => new Promise(() => {}), bells: (callName) => ["part-result", callName === "waiting" ? { entries: [{ id: "b1", name: "Ring the bell" }] } : { blocks: [{ kind: "text", text: "All bells ring" }] }] };
		await hubStage.open(createService({ "parts-read": () => ["parts-data", { parts: offeredParts }], "part-call": ({ part, call }) => partAnswers[part](call) }).openOptions);
		await hubStage.showTexts("index-list part-place", ["LampsThe lamp is hot", "LampsThe lamp is hot", "Doors", "BellsAll bells ring"]);
		assertEqual(hubStage.findAll("index-list part-place > p[data-t]").map((stateNode) => stateNode.dataset.t), ["s-part-failed", "s-part-failed", "s-part"], "in the inbox, and at the places of the two");
		assertEqual(hubStage.texts(TILE_NAMES).includes("Ring the bell"), true, "the entry of the third");
		await hubStage.absent("modal-screen");
	},

	async "a part whose answer has the wrong form fails alone"(hubStage) {
		await hubStage.open(createService({ ...BRINGING_PART, "part-call": ({ call }) => ["part-result", call === "waiting" ? {} : { blocks: [{ kind: "text", text: "Begun" }, { kind: "table", rows: 5 }] }] }).openOptions);
		await hubStage.showTexts("index-list part-place", ["Lamps", "Lamps"]);
		assertEqual(hubStage.findAll("index-list part-place > p").map((stateNode) => stateNode.dataset.t), ["s-part-failed", "s-part-failed"], "at both places, with no words of the program");
		assertEqual(hubStage.texts(TILE_NAMES).slice(0, 2), ["May I go on?", "Which lamp?"], "the rest of the dashboard");
	},

	async "an answer of a part that comes after its role was left is not shown"(hubStage) {
		const lateAnswers = [];
		let answerParts, heldRole = "";
		const hubService = createService({ "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; }, "parts-read": () => (heldRole ? new Promise((answerRead) => { answerParts = () => answerRead(BRINGING_PART["parts-read"]()); }) : BRINGING_PART["parts-read"]()), "part-call": ({ call }) => new Promise((answerCall) => {
			heldRole === "" && lateAnswers.push(() => answerCall(["part-result", call === "waiting" ? { entries: [{ id: "e1", name: "Late entry" }] } : { blocks: [{ kind: "text", text: "Late place" }] }]));
		}) });
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => lateAnswers.length === 2, "both calls of the first role");
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => answerParts, "the parts of the new role are asked for");
		lateAnswers.forEach((answerLate) => answerLate());
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		assertEqual(hubStage.texts("index-list").join().includes("Late"), false, "nothing of them before the new parts are known");
		answerParts();
		await hubStage.until(() => hubService.asked("part-call").length > 2, "the calls of the new role");
		assertEqual(hubStage.texts("index-list").join().includes("Late"), false, "and nothing after");
	},

	async "an answer of a part that comes after the person left is not shown to the next"(hubStage) {
		const lateAnswers = [];
		const hubService = createService({ ...BRINGING_PART, "part-call": ({ call }) => new Promise((answerCall) => {
			lateAnswers.push(() => answerCall(["part-result", call === "waiting" ? { entries: [{ id: "e1", name: "Late entry" }] } : { blocks: [{ kind: "text", text: "Late place" }] }]));
		}) });
		await hubStage.open(hubService.openOptions);
		await hubStage.until(() => lateAnswers.length === 2, "both calls of the first person");
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		lateAnswers.forEach((answerLate) => answerLate());
		await new Promise((nextTurn) => setTimeout(nextTurn, 50));
		await hubStage.press("screen.login button.button-key");
		await hubStage.until(() => lateAnswers.length === 4, "both calls of the next person");
		assertEqual(hubStage.texts("index-list").join().includes("Late"), false, "nothing of the late answers");
		assertEqual(hubStage.findAll("index-list part-place > p").map((stateNode) => stateNode.dataset.t), ["s-part"], "and no failure of the calls that were cut off");
	},

	async "what a part brought goes with the role, and with the person"(hubStage) {
		let isAnswered = true, heldRole = "";
		const hubService = createService({ ...BRINGING_PART, "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; },
			"part-call": ({ call }) => (isAnswered ? ["part-result", call === "waiting" ? { entries: [{ id: "e1", name: `Entry of ${heldRole || "all"}` }] } : { blocks: [{ kind: "text", text: `Place of ${heldRole || "all"}` }] }] : new Promise(() => {})) });
		await hubStage.open(hubService.openOptions);
		await hubStage.showTexts("index-list part-place [data-kind=text] > p", ["Place of all"]);
		isAnswered = false;
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => !hubStage.texts("index-list").join().includes("of all"), "nothing of the role that was left");
		isAnswered = true;
		await pressMode(hubStage, "home");
		await hubStage.until(() => hubStage.texts("index-list").join().includes("Entry of tier-client:product-lamps"), "the entry of the new role");
		isAnswered = false;
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.press("screen.login button.button-key");
		await hubStage.find("index-list part-place > p[data-t=s-part]");
		assertEqual(hubStage.texts("index-list").join().includes(" of "), false, "nothing of the person who left");
	},

	async "a person sees what the rig holds of them, and their own keys"(hubStage) {
		const hubService = createService({ "account-keys": () => ["account-keys", { keys: [
			{ id: "ada-phone", name: "Phone", state: "active", fingerprint: "SHA256:one", isUsed: true }, { id: "ada-old", name: "Old", state: "revoked", fingerprint: "SHA256:two", isUsed: false }] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("account/own-name");
		await hubStage.find("modal-screen view-text[data-t=q-own-name]");
		assertEqual([hubStage.findAll("modal-screen form :is(input, select, textarea)").length, hubStage.findAll("modal-screen pane-block").length], [1, 0], "a form of one field alone");
		await hubStage.press("modal-screen form-commands > button");
		await hubStage.pressEntry("account/settings");
		await hubStage.pressEntry("account/settings/keys");
		await hubStage.showTexts("modal-screen pane-block b", ["Phone", "Old"]);
		assertEqual(hubStage.findAll("modal-screen pane-block").map((keyNode) => Array.from(keyNode.querySelectorAll("[data-t], button"), (wordNode) => wordNode.dataset.t ?? wordNode.classList[0])), [["key-used", "button-revoke-key"], ["key-revoked"]], "the state of each key");
		assertEqual(hubService.asked("account-keys").length, 1, "the asks");
		await hubStage.press("modal-screen view-commands > button");
	},

	async "the menu offers the privacy page and the contact of the rig, and only addresses that are safe to open"(hubStage) {
		const setupOf = (setupData) => createService({ "setup-read": () => ["setup-data", { stamp: "one", setup: setupData }] }).openOptions;
		const aboutKeys = () => hubStage.entryKeys("account").filter((entryKey) => entryKey.startsWith("about/"));
		await hubStage.open(setupOf({ privacyLink: "https://example.org/privacy", contactLink: "mailto:rig@example.org" }));
		await hubStage.pressEntry("account/about");
		await hubStage.until(() => aboutKeys().join() === "about/privacy:privacyLink,about/contact:contactLink,about/drop-account", "both entries");
		const leftAddresses = catchLeaving(hubStage), openedTabs = [];
		hubStage.frameWindow.open = (...openWords) => { openedTabs.push(openWords); return {}; };
		await hubStage.pressEntry("account/about/privacy:privacyLink");
		assertEqual([openedTabs, leftAddresses], [[["https://example.org/privacy", "_blank"]], []], "the tab of the page, and where this one goes");
		await hubStage.pressEntry("account/about/contact:contactLink");
		const mailLink = await hubStage.find("modal-screen value-copy > a");
		assertEqual([mailLink.href, mailLink.target, mailLink.textContent, openedTabs.length, leftAddresses], ["mailto:rig@example.org", "", "rig@example.org", 1, []], "a mail address is shown to press or to copy, with no tab");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
		await hubStage.open(setupOf({ privacyLink: "javascript:top.isHurt = 1" }));
		await hubStage.pressEntry("account/about");
		assertEqual(aboutKeys(), ["about/drop-account"], "entries with an unsafe address");
	},

	async "a part lays out its own form, and brings nothing but places and words with it"(hubStage) {
		const formText = '<h2 onclick="top.isHurt = 1" class="setup-form" mlt-click="ask-reset">How bright</h2><script>top.isHurt = 1</script><img src="x" onerror="top.isHurt = 1"><section class="columns"><form-field name="slow"></form-field><form-field name="gone"></form-field><a href="https://example.org">Out</a></section><form-field name="level"></form-field>';
		const dimFields = ["level", "place", "slow"].map((fieldName) => ({ name: fieldName, kind: "string", label: fieldName, required: false }));
		const hubService = createService({
			"parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", forms: { dim: formText }, described: [{ call: "dim", mode: "write", purpose: "Dim a lamp", fields: dimFields }] }] }],
			"part-call": () => ["part-result", { blocks: [{ kind: "form", call: "dim", command: "Dim" }] }]
		});
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api#run:${encodeURIComponent("/lamps/dim")}` });
		const checkForm = async (formPath) => {
			await hubStage.showTexts(`${formPath} form-layout h2`, ["How bright"]);
			await hubStage.showTexts(`${formPath} form-row > label`, ["slow", "level", "place"]);
			assertEqual([hubStage.findAll(`${formPath} form-layout > section.columns > form-row`).length, hubStage.findAll(`${formPath} form :is(script, img, a, [mlt-click=ask-reset], [onclick], h2[class], form-field)`).map((foundNode) => foundNode.outerHTML), hubStage.frameWindow.isHurt, window.isHurt], [1, [], undefined, undefined], "what the template brought");
		};
		await checkForm("modal-screen");
		await hubStage.confirmBox("run");
		await hubStage.find("screen.part form");
		await checkForm("screen.part");
	},

	async "the tree of actions hides none, also where two parts have one address"(hubStage) {
		const describedPart = (partName, callName) => ({ id: partName, name: partName, icon: "action", start: "home", described: [{ call: callName, mode: "write", purpose: `${partName} ${callName}`, fields: [] }] });
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [describedPart("lamps/hall", "dim"), describedPart("lamps", "hall/dim")] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "actions-tree" } });
		await hubStage.press("index-list button.fold[data-arg=\"/lamps\"]");
		await hubStage.press("index-list button.fold[data-arg=\"/lamps/hall\"]");
		await hubStage.until(() => hubStage.findAll(TILE_NAMES).length === 2, "both actions");
	},

	async "the tree of actions forgets its open folders with the person who signs out"(hubStage) {
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [{ id: "lamps", name: "Lamps", icon: "action", start: "home", described: [{ call: "dim", mode: "write", purpose: "Dim a lamp", fields: [] }] }] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "actions-tree" } });
		await hubStage.press("index-list button.fold[data-arg=\"/lamps\"]");
		await hubStage.showTexts(TILE_NAMES, ["Dim a lamp"]);
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.press("screen.login button.button-key");
		await hubStage.pressEntry("index-mode/more-lists");
		await hubStage.pressEntry("index-mode/more-lists/actions-tree:actions-tree");
		await hubStage.find("index-list button.fold[data-arg=\"/lamps\"][aria-expanded=false]");
	},

	async "the tree of actions says so where a rig has none"(hubStage) {
		const hubService = createService({ "parts-read": () => ["parts-data", { parts: [] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "actions-tree" } });
		await hubStage.find("index-list > p[data-t=s-empty]");
		assertEqual(hubStage.findAll("index-list > *").length, 1, "the rows");
	},

	async "a described call goes with the role that has it, and with the person who signs out"(hubStage) {
		const describedPart = { id: "lamps", name: "Lamps", icon: "action", start: "home", described: [{ call: "dim", mode: "write", purpose: "Dim a lamp", fields: [] }] };
		let isAnswered = true, heldRole = "";
		const hubService = createService({ "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; },
			"parts-read": () => (isAnswered ? ["parts-data", { parts: heldRole === "" ? [describedPart] : [{ ...describedPart, described: [] }] }] : new Promise(() => {})) });
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "actions");
		await hubStage.showTexts(TILE_NAMES, ["Dim a lamp"]);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.showTexts(TILE_NAMES, []);
		await hubStage.actIn("tier-owner:tier-owner:*");
		await hubStage.showTexts(TILE_NAMES, ["Dim a lamp"]);
		isAnswered = false;
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.press("screen.login button.button-key");
		await hubStage.find("screen.index");
		await pressMode(hubStage, "actions");
		assertEqual(hubStage.texts(TILE_NAMES), [], "before the parts of the next person come");
	},

	async "an admin of the team has the menu of the rig, and the role of one project has not"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find("[data-menu=this-rig]");
		hubService.push("notify-user", { user: createSession({ type: "tier-client" }).user });
		await hubStage.absent("[data-menu=this-rig]");
		hubService.push("notify-user", { user: createSession({ type: "tier-admin" }).user });
		await hubStage.find("[data-menu=this-rig]");
		hubService.push("notify-member-add", { member: { group: "product:lamps", account: "ada", name: "Ada", kind: "contact", tier: "tier-owner" } });
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.absent("[data-menu=this-rig]");
	},

	async "an address that comes while nobody is signed in leaves the sign-in, and opens after it"(hubStage) {
		await hubStage.open(createService({ "restore-session": signedOut }).openOptions);
		await hubStage.find("screen.login");
		const hashChange = new Promise((resolve) => hubStage.frameWindow.addEventListener("hashchange", resolve, { once: true }));
		hubStage.frameWindow.location.hash = "#manage:s1";
		await hashChange;
		await new Promise((resolve) => setTimeout(resolve, 60));
		assertEqual(["login", "unknown"].map((screenName) => hubStage.findAll(`screen.${screenName}`).length), [1, 0], "what is on screen");
		await hubStage.press("screen.login button.button-key");
		await hubStage.showTexts("screen.session header-body b", ["Mend the lamp"]);
	},

	async "an address waits after a sign-out too, and once somebody is back each new one opens"(hubStage) {
		const hubService = createService(), goTo = async (addressHash) => {
			const hashChange = new Promise((resolve) => hubStage.frameWindow.addEventListener("hashchange", resolve, { once: true }));
			hubStage.frameWindow.location.hash = addressHash;
			await hashChange;
		};
		await hubStage.open(hubService.openOptions);
		await hubStage.find(TILE_NAMES);
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.find("screen.login");
		await goTo("#manage:s1");
		await new Promise((resolve) => setTimeout(resolve, 400));
		assertEqual(["login", "session"].map((screenName) => hubStage.findAll(`screen.${screenName}`).length), [1, 0], "what is on screen");
		await hubStage.press("screen.login button.button-key");
		await hubStage.showTexts("screen.session header-body b", ["Mend the lamp"]);
		await goTo("#moon:one");
		await hubStage.find("screen.unknown");
	},

	async "an address that is broken is that of nothing"(hubStage) {
		await hubStage.open({ ...createService().openOptions, addressTail: "?api=/api#manage:50%" });
		await hubStage.find("screen.unknown");
	},

	async "an address left before the parts came opens nothing"(hubStage) {
		let releaseParts = null;
		const hubService = createService({ "parts-read": () => new Promise((resolve) => { const oldRelease = releaseParts; releaseParts = () => { oldRelease?.(); resolve(["parts-data", { parts: [] }]); }; }) });
		await hubStage.open({ ...hubService.openOptions, addressTail: `?api=/api#run:${encodeURIComponent("/lamps/none")}` });
		await hubStage.until(() => hubService.asked("parts-read").length === 2, "both requests");
		const hashChange = new Promise((resolve) => hubStage.frameWindow.addEventListener("hashchange", resolve, { once: true }));
		hubStage.frameWindow.location.hash = "";
		await hashChange;
		releaseParts();
		await new Promise((resolve) => setTimeout(resolve, 60));
		assertEqual([hubStage.findAll("screen.unknown").length, hubStage.findAll("screen.index").length], [0, 1], "what is on screen");
	},

	async "what was asked for in a role is dropped when the role is left"(hubStage) {
		let releaseFirst = null, heldRole = "";
		const hubService = createService({ "act-as": ({ role: askedRole }) => { heldRole = askedRole === RIG_ROLE.id ? "" : askedRole; return ["session-data", createSession({}, { role: askedRole })]; }, "parts-read": () => (heldRole === "" ? ANSWERS["parts-read"]() : new Promise((resolve) => { releaseFirst = () => resolve(["parts-data", { parts: [{ id: "late", name: "Late", start: "home" }] }]); })) });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("[data-menu-key=\"index-mode/open-part:lamps\"]");
		await hubStage.pressEntry("top/acting");
		assertEqual([hubStage.entryKeys("roles"), hubStage.texts("[data-menu=roles] menu-label")], [["tier-owner:tier-owner:*", "tier-client:tier-client:product-lamps"], ["Lamps"]], "the roles offered");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.showTexts(TILE_NAMES, []);
		await hubStage.until(() => releaseFirst, "the request in the role");
		assertEqual(localStorage.getItem("portal.role"), "tier-client:product-lamps", "the role kept");
		await pressMode(hubStage, "dispatch");
		await hubStage.until(() => hubService.asked("dispatch-read").length > 0, "the board");
		assertEqual(hubService.asked("dispatch-read")[0], { state: "running", after: "" }, "what the board is asked for");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await hubStage.until(() => hubService.asked("parts-read").length === 3, "the request in the first role");
		releaseFirst();
		await new Promise((resolve) => setTimeout(resolve, 50));
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("open-part")), ["open-part:lamps"], "the parts of the role now held");
	},

	async "a window comes back in its own role, whatever another window chose"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => localStorage.getItem("portal.role") === "tier-client:product-lamps", "the role kept");
		localStorage.setItem("portal.role", "");
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.press("net-line.connection button.button-retry");
		await hubStage.until(() => hubService.asked("restore-session").length === 2, "the session asked for again");
		assertEqual(hubService.asked("restore-session").at(-1).role, "tier-client:product-lamps", "the role of this window");
	},

	async "the reset forgets what this window kept"(hubStage) {
		await openWithWorker(hubStage, createService());
		await hubStage.find(TILE_NAMES);
		await hubStage.pressEntry("interface/reset");
		sessionStorage.setItem("portal.role", "tier-client:product-lamps");
		const oldDocument = hubStage.frameWindow.document;
		await hubStage.press("modal-screen button.button-reset");
		await hubStage.until(() => hubStage.frameWindow.document !== oldDocument, "the new start");
		assertEqual(sessionStorage.getItem("portal.role"), null, "the role of this window");
	},

	async "a reset that was confirmed asks no second time about a half-typed text"(hubStage) {
		await openWithWorker(hubStage, createService());
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.type("input[name=say]", "Half a");
		const leaveAnswers = [];
		hubStage.frameWindow.addEventListener("pagehide", () => leaveAnswers.push(asksLeaving(hubStage)));
		const oldDocument = hubStage.frameWindow.document;
		await hubStage.pressEntry("interface/reset");
		await hubStage.press("modal-screen button.button-reset");
		await hubStage.until(() => hubStage.frameWindow.document !== oldDocument, "the new start");
		assertEqual(leaveAnswers, [false], "asked at the new start");
	},

	async "a served page talks to the service it names, whatever its address says"(hubStage) {
		const hubService = createService({ "restore-session": signedOut });
		const { prepareWindow: prepareSocket } = hubService.openOptions;
		await hubStage.open({ addressTail: "?api=https://other.example/api", prepareWindow(frameWindow) {
			prepareSocket(frameWindow);
			const serviceMeta = frameWindow.document.createElement("meta");
			Object.assign(serviceMeta, { name: "hub-service", content: "/rig/portal" });
			frameWindow.document.head.append(serviceMeta);
		} });
		await hubStage.find("screen.login button.button-key");
		assertEqual(new URL(hubService.openedSocket.socketUrl).href, `ws://${location.host}/rig/portal`, "the service");
	},

	async "the ways to sign in are the ones the rig offers"(hubStage) {
		const hubService = createService({ "restore-session": () => ["account-expected", { message: "sign in", providers: ["google", "key"] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.login button.button-key");
		assertEqual(hubStage.findAll("screen.login login-ways button").map((wayButton) => wayButton.classList[0]), ["button-key", "button-passkey", "button-google"], "the ways");
		await hubStage.absent("screen.login form");
	},

	async "a contact signs in by a code from the mail, and a lost connection keeps the place"(hubStage) {
		const goodAnswer = createSession(), mailWays = () => ["account-expected", { message: "sign in", providers: ["email", "google"] }];
		const hubService = createService({
			"restore-session": mailWays,
			"sign-in-challenge": ({ provider }) => ["sign-in-challenge", { provider, request: "R1" }],
			"sign-in-verify": ({ code }) => (code === "12345678" ? ["session-data", goodAnswer] : ["notify-error", { message: "sign-in-verify", detail: "refused" }])
		});
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.login button.button-google");
		await hubStage.absent("screen.login button.button-email");
		await hubStage.type("screen.login input", "ada@example.org");
		await hubStage.press("screen.login button.button-continue");
		await hubStage.find("screen.login p[data-t=s-code-sent]");
		await hubStage.showTexts("screen.login h1", ["ada@example.org"]);
		assertEqual(hubService.asked("sign-in-challenge"), [{ provider: "email", email: "ada@example.org" }], "the ask for a code");
		assertEqual(hubStage.findAll("screen.login input").length, 1, "the fields, with no password");
		hubService.push(...mailWays());
		await hubStage.type("screen.login input", "11111111");
		await hubStage.press("screen.login button.button-login");
		await hubStage.find("screen.login p[data-t=s-code-refused]");
		await hubStage.press("screen.login button.button-resend");
		await hubStage.until(() => hubService.asked("sign-in-challenge").length === 2, "the second ask for a code");
		await hubStage.absent("screen.login p[data-t=s-code-refused]");
		await hubStage.press("screen.login button.button-back");
		await hubStage.find("screen.login button.button-google");
		assertEqual((await hubStage.find("screen.login input")).value, "ada@example.org", "the address typed before, after a step back");
		await hubStage.press("screen.login button.button-continue");
		await hubStage.find("screen.login p[data-t=s-code-sent]");
		await hubStage.type("screen.login input", "12345678");
		await hubStage.press("screen.login button.button-login");
		await hubStage.find("screen.index");
		assertEqual(hubService.asked("sign-in-verify").pop(), { provider: "email", email: "ada@example.org", request: "R1", code: "12345678", role: "" }, "the proof");
		hubService.push(...mailWays());
		await hubStage.find("screen.login button.button-continue");
	},

	async "a look round is offered where the setup of the rig says so, and starts at one press"(hubStage) {
		const demoShown = () => hubStage.findAll("screen.login button.button-demo").some((demoButton) => demoButton.getClientRects().length > 0);
		await hubStage.open(createService({ "restore-session": signedOut }).openOptions);
		await hubStage.find("screen.login button.button-key");
		assertEqual(demoShown(), false, "with nothing in the setup");
		await hubStage.open(createService({ "restore-session": signedOut, "setup-read": () => ["setup-data", { stamp: "one", setup: { isDemoOffered: true } }] }).openOptions);
		await hubStage.until(demoShown, "the look round");
		await hubStage.press("screen.login button.button-demo");
		await hubStage.until(() => sessionStorage.getItem("hub-demo") === "open", "the word for the page that loads anew");
	},

	async "a screen that turns while it connects leaves the page"(hubStage) {
		const bobUser = createSession({ type: "tier-admin", account: "bob", name: "Bob" }).user, adaUser = createSession({ type: "tier-client", looker: { account: "bob", name: "Bob" } }).user, hubService = createService({ "restore-session": () => ["session-data", createSession(bobUser)] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.index");
		// the case holds on a computer that asks for less motion too: the rule that stops the turning goes
		const { sheet: hubSheet } = await hubStage.until(() => hubStage.findAll('link[href*="portal.css"]').find((styleLink) => styleLink.sheet), "the styles of the Hub");
		const dropStill = (ruleList, dropRule) => [...ruleList].forEach((styleRule, ruleIndex) => { styleRule.conditionText?.includes("reduce") && styleRule.cssText.includes("screen.connecting") ? dropRule(ruleIndex) : styleRule.cssRules && dropStill(styleRule.cssRules, (innerIndex) => styleRule.deleteRule(innerIndex)); });
		dropStill(hubSheet.cssRules, (ruleIndex) => hubSheet.deleteRule(ruleIndex));
		hubService.push("notify-user", { user: adaUser });
		await hubStage.find("net-line.look");
		hubService.push("notify-user", { user: bobUser });
		await hubStage.absent("net-line.look");
		await hubStage.until(() => hubStage.findAll("screen.connecting:not(.ui-inactive)").length === 0, "the screens of two connections gone");
	},

	async "a visitor looks round over made-up rows as a guest, and the rig is asked nothing"(hubStage) {
		const hubService = createService(), keptText = JSON.stringify({ footLine: "House of Lamps", stamp: "one", isDemoOffered: true });
		const { addressTail, prepareWindow } = hubService.openOptions;
		await hubStage.open({ addressTail, keptValues: { "portal.setup": keptText }, prepareWindow(frameWindow) { prepareWindow(frameWindow); sessionStorage.setItem("hub-demo", "open"); } });
		await hubStage.find(TILE_NAMES);
		await hubStage.showTexts("screen.index screen-foot", ["House of Lamps"]);
		assertEqual([hubService.openedSocket, hubStage.findAll("net-line.demo").length], [null, 1], "the connection, and the line that says the rows are made up");
		assertEqual(localStorage.getItem("portal.setup"), keptText, "the setup of the rig");
		await hubStage.pressEntry("interface/debug");
		await hubStage.find("context-body [data-menu-key='interface/debug/login']");
		await hubStage.absent("context-body [data-menu-key='interface/debug/try-as']");
		await hubStage.press("net-line.demo button.button-login");
		await hubStage.until(() => sessionStorage.getItem("hub-demo") === null, "the end of the look round");
	},

	async "a refused sign-in names the address the provider proved, once"(hubStage) {
		const hubService = createService({ "restore-session": signedOut });
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api&sign-in=refused#eve%2Bone%40example.org" });
		await hubStage.showTexts("modal-screen .address", ["eve+one@example.org"]);
		await hubStage.find("modal-screen dd > [data-t=nobody-signed]");
		await hubStage.find("modal-screen view-text[data-t=s-address]");
		assertEqual([hubStage.frameWindow.location.search, hubStage.frameWindow.location.hash], ["", ""], "what is left of the address");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		hubService.push("account-expected", { message: "signed out", providers: ["key"] });
		await hubStage.find("screen.login button.button-key");
	},

	async "who is signed in and is refused with another address keeps the own Hub"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ name: "Ada Lamp", email: "ada@example.org" })] });
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api&sign-in=refused#eve%40example.org" });
		await hubStage.showTexts("modal-screen .address", ["eve@example.org"]);
		await hubStage.showTexts("modal-screen .signed-now", ["Ada Lamp, ada@example.org"]);
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?", "Lamps", "Mend the lamp", "Count the lamps"]);
	},

	async "a person who was refused asks for access, and is told that it was sent"(hubStage) {
		let isProved = false;
		const hubService = createService({ "restore-session": signedOut, "access-request": () => (isProved ? ["command-done", { command: "access-request" }] : ["notify-error", { message: "access-request", detail: "no address is proved on this connection" }]) });
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api&sign-in=refused#eve%40example.org" });
		await hubStage.type("modal-screen textarea", "I mend the lamps");
		await hubStage.press("modal-screen button.button-ask-access");
		await hubStage.until(() => hubStage.texts("modal-screen").join().includes("no address is proved"), "why it was not taken");
		isProved = true;
		await hubStage.press("modal-screen button.button-ask-access");
		await hubStage.find("modal-screen view-text[data-t=s-asked]");
		assertEqual(hubService.asked("access-request").map(({ note }) => note), ["I mend the lamps", "I mend the lamps"], "what was asked");
		await hubStage.press("modal-screen button.button-ok");
		await hubStage.absent("modal-screen");
	},

	async "a session that waits for a verdict nobody asked of the person offers no answer, and opens"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [{ id: "review:s1", kind: "review", name: "Done work", note: "keeper-x", device: "s1", since: "2026-12-26T10:00:00Z", item: "" }] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["Done work"]);
		await pressTile(hubStage, "questions/review:s1");
		await hubStage.until(() => hubStage.findAll("[data-menu=question] .menu-s-waits-verdict").length === 1, "that its verdict is given by its reviewer");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-answer").length, 0, "no answer is offered");
		assertEqual(hubStage.findAll('index-list button.tile[data-arg="questions/review:s1"] i.state')[0].dataset.state, "awaiting-review", "it is not said to wait for the person");
		await pressMode(hubStage, "home");
		await hubStage.find("index-list index-header span[data-t=running]");
		assertEqual(hubStage.findAll('index-list button.tile[data-arg="questions/review:s1"]').length, 0, "nor does it stand under what waits for the person");
	},

	async "a kept list that the Hub no longer has opens the first one"(hubStage) {
		const hubService = createService();
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "gone-list" } });
		await hubStage.find("index-menu button[data-arg=home][aria-pressed=true]");
	},

	async "the list that is open has its tab in sight on a narrow screen"(hubStage) {
		const hubService = createService(), openOptions = hubService.openOptions;
		const tabInSight = (modeName) => hubStage.until(() => {
			const [tabRect, stripRect] = [`index-menu button[data-arg=${modeName}][aria-pressed=true]`, "index-menu"].map((nodeSelector) => hubStage.findAll(nodeSelector)[0]?.getBoundingClientRect());
			return tabRect && tabRect.left >= stripRect.left && tabRect.right <= stripRect.right;
		}, `the tab ${modeName} in sight`);
		await hubStage.open({ ...openOptions, keptValues: { "portal.mode": "tasks" }, prepareWindow: (frameWindow) => { frameWindow.frameElement.style.inlineSize = "390px"; openOptions.prepareWindow(frameWindow); } });
		await tabInSight("tasks");
		assertEqual(hubStage.findAll("plane")[0].scrollLeft, 0, "how far the page was moved with the last tab");
		await hubStage.pressEntry("index-mode/home:home");
		await tabInSight("home");
	},

	async "a request for access stands in the inbox of an admin, who may dismiss it"(hubStage) {
		const accessRow = { id: "access:1", account: "ada", kind: "access", name: "eve@example.org", note: "google", text: "I mend the lamps", device: "", since: "2026-12-26T10:00:00Z", item: "" };
		const openSession = { ...createSession(), inbox: [accessRow] };
		const hubService = createService({ "restore-session": () => ["session-data", { ...openSession, user: createSession({ type: "tier-admin" }).user }], "access-request-drop": () => ["command-done", { command: "access-request-drop" }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.showTexts(TILE_NAMES, ["eve@example.org"]);
		await pressTile(hubStage, "questions/access:1");
		await hubStage.until(() => hubStage.texts("[data-menu=question]").join().includes("I mend the lamps"), "what was written");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-s-wants-access, [data-menu=question] .menu-answer").map((headNode) => headNode.className), ["menu-word menu-s-wants-access"], "how to let the person in, and nothing of an answer");
		await hubStage.press("[data-menu=question] .menu-dismiss");
		await hubStage.confirmBox("dismiss");
		assertEqual(hubService.asked("access-request-drop").map(({ address }) => address), ["eve@example.org"], "what was dismissed");
		hubService.push("notify-inbox", { inbox: [] });
		await hubStage.showTexts(TILE_NAMES, []);
	},

	async "a request for a feature is given or dismissed from the inbox, and nobody gives the own one"(hubStage) {
		const featureRow = { id: "feature-request:1", account: "ada", kind: "feature-request", name: "Bert", note: "Dim lamps", text: "For the hall", device: "", since: "2026-12-26T10:00:00Z", item: "", person: "bert", keyword: "feature:lamps-dim" };
		let giveAnswer = ["command-done", {}];
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [featureRow, { ...featureRow, id: "feature-request:2", name: "Ada", note: "Sell lamps", person: "ada" }] }], "person-keyword": () => giveAnswer, "feature-request-drop": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/feature-request:2");
		await hubStage.find("[data-menu=question] .menu-s-wants-feature");
		assertEqual(hubStage.findAll("[data-menu=question] .menu-give-feature").length, 0, "the own request is given by another");
		await pressTile(hubStage, "questions/feature-request:1");
		await hubStage.press("[data-menu=question] .menu-give-feature");
		await confirmPlanned(hubStage, "give-feature");
		giveAnswer = ["person-request", { state: "open" }];
		await pressTile(hubStage, "questions/feature-request:1");
		await hubStage.press("[data-menu=question] .menu-give-feature");
		await hubStage.press("modal-screen form:has(form-review) button.button-give-feature");
		await hubStage.find("modal-screen view-text[data-t=s-person-open]");
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("person-keyword").map(({ id, keyword, act }) => [id, keyword, act]), [["bert", "feature:lamps-dim", "give"], ["bert", "feature:lamps-dim", "give"]], "what was given");
		await pressTile(hubStage, "questions/feature-request:1");
		await hubStage.press("[data-menu=question] .menu-dismiss");
		await hubStage.find("modal-screen view-text[data-t=q-dismiss-feature]");
		await hubStage.press("modal-screen button.button-dismiss");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("feature-request-drop").map(({ request }) => request), ["feature-request:1"], "what was dismissed");
	},

	async "a foreign project is read in the inbox and approved with the digest that was shown"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [projectEntry("waiting")] }], "project-read": () => ["project", projectFrame("waiting")], "project-approve": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.find(".tile [data-t=s-project-waiting]");
		await pressTile(hubStage, "questions/project:farm:lamps");
		await hubStage.find("[data-menu=question] .menu-s-project-waiting");
		assertEqual(hubStage.entryKeys("question"), ["look-project:farm/lamps"], "the entries of one that waits");
		await hubStage.pressEntry("question/look-project:farm/lamps");
		await hubStage.find("modal-screen project-view");
		assertEqual(hubStage.texts("modal-screen project-view section[data-part=access-features] b"), ["Dim lamps", "Sell lamps"], "its features");
		assertEqual(hubStage.findAll("modal-screen section[data-part=access-features] :is([data-t=default-tier] + [data-t=tier-client], [data-t=default-closed])").length, 2, "who would have them");
		assertEqual(hubStage.texts("modal-screen section[data-part=access-roles] b"), ["Lamp keeper"], "its roles");
		assertEqual(hubStage.texts("modal-screen section[data-part=access-roles] [data-t=project-provides] + span"), ["Dim lamps"], "what a role brings, by its title");
		assertEqual(hubStage.texts("modal-screen section[data-part=project-tools] li").map((lineText) => lineText.trim()), ["See the lamps", "Dim one  Dim lamps"], "the calls of its part, and the feature one needs");
		assertEqual(hubStage.findAll("modal-screen section[data-part=project-tools] li [data-t=project-writes]").length, 1, "the calls that change something");
		assertEqual(hubStage.findAll("modal-screen section[data-part=project-tools] li small > [data-t=project-requires] + span").length, 2, "a call says that it needs its tier or its feature");
		assertEqual(hubStage.findAll("modal-screen project-view [data-mark]").length, 0, "one never approved is marked nowhere");
		await hubStage.find("modal-screen [data-t=s-project-outside]");
		await hubStage.press("modal-screen button.button-approve");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("project-approve").map(({ project, digest }) => [project, digest]), [["farm/lamps", "d1"]], "what was approved");
	},

	async "a changed project shows what is new and what is gone, or that its programs changed"(hubStage) {
		let projectAnswer = projectFrame("changed");
		projectAnswer.rows = [...projectAnswer.rows.map((markedRow, rowIndex) => ({ ...markedRow, mark: rowIndex ? "kept" : "new" })), { mark: "gone", row: ["feature", "lamps-old", "everyone", "tier-admin", "Old lamps", ""] }];
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [projectEntry("changed")] }], "project-read": () => ["project", projectAnswer], "project-drop": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await hubStage.find(".tile [data-t=s-project-changed]");
		await pressTile(hubStage, "questions/project:farm:lamps");
		await hubStage.pressEntry("question/look-project:farm/lamps");
		await hubStage.find("modal-screen project-view");
		assertEqual(["new", "gone"].map((markName) => hubStage.texts(`modal-screen [data-mark=${markName}] b`).join()), ["Dim lamps", "Old lamps"], "what is new and what is gone");
		assertEqual(hubStage.findAll("modal-screen [data-t=s-project-programs]").length, 0, "a change of the declarations is no change of the programs alone");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		projectAnswer = { ...projectAnswer, rows: projectFrame("changed").rows.map((markedRow) => ({ ...markedRow, mark: "kept" })) };
		await hubStage.pressEntry("question/look-project:farm/lamps");
		await hubStage.find("modal-screen [data-t=s-project-programs]");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		await hubStage.pressEntry("question/drop-approval:farm/lamps");
		await hubStage.press("modal-screen button.button-drop-approval");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("project-drop").map(({ project }) => project), ["farm/lamps"], "the approval taken back");
	},

	async "a box longer than the screen opens at its top, with the keyboard on its text"(hubStage) {
		const longRows = Array.from({ length: 60 }, (emptyValue, rowIndex) => ({ mark: "new", row: ["feature", `lamp-${rowIndex}`, "everyone", "tier-admin", `Lamp ${rowIndex}`, ""] }));
		let projectAnswer = { ...projectFrame("waiting"), rows: longRows };
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [projectEntry("waiting")] }], "project-read": () => ["project", projectAnswer] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/project:farm:lamps");
		for (const faultText of ["", "lib/x.sh is a link"]) {
			projectAnswer = { ...projectAnswer, fault: faultText };
			await hubStage.pressEntry("question/look-project:farm/lamps");
			const bodyNode = await hubStage.find("modal-screen modal-body");
			assertEqual([bodyNode.scrollHeight > bodyNode.clientHeight, bodyNode.scrollTop, bodyNode.ownerDocument.activeElement === bodyNode], [true, 0, true], `a long box ${faultText ? "with no choice" : "with a choice"}: scrolls, stands at its top, has the keyboard`);
			await hubStage.press(faultText ? "modal-screen view-commands > button" : "modal-screen button.button-cancel");
			await hubStage.absent("modal-screen");
		}
	},

	async "a project that cannot be approved says why, and offers no approval"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession(), inbox: [projectEntry("waiting")] }], "project-read": () => ["project", { ...projectFrame("waiting"), digest: "", fault: "lib/x.sh is a link", rows: [] }] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/project:farm:lamps");
		await hubStage.pressEntry("question/look-project:farm/lamps");
		await hubStage.find("modal-screen [data-t=s-project-fault]");
		assertEqual(hubStage.texts("modal-screen project-view .fault"), ["lib/x.sh is a link"], "why");
		assertEqual(hubStage.findAll("modal-screen button.button-approve").length, 0, "an approval is offered");
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
	},

	async "the owner lists the foreign projects and takes an approval back, and an admin has no such list"(hubStage) {
		let userTier = "tier-owner";
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ type: userTier })], "project-read": ({ project: projectName }) => projectName ? ["project", { ...projectFrame("approved"), project: projectName }] : ["projects", { items: [projectFrame("approved"), { ...projectFrame("waiting"), project: "farm/doors", who: "", when: "" }] }], "project-drop": () => ["command-done", {}] });
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("this-rig/foreign-projects");
		await hubStage.find("[data-menu=foreign-projects]");
		assertEqual(hubStage.entryKeys("foreign-projects"), ["look-project:farm/lamps", "look-project:farm/doors"], "the projects");
		await hubStage.find("[data-menu=foreign-projects] [data-t=project-approved]");
		await hubStage.pressEntry("foreign-projects/look-project:farm/lamps");
		await hubStage.find("modal-screen project-view");
		assertEqual(hubStage.texts("modal-screen project-view .by").map((byText) => byText.includes("Ada")), [true], "who approved it");
		await hubStage.press("modal-screen button.button-drop-approval");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("project-drop").map(({ project }) => project), ["farm/lamps"], "the approval taken back");
		userTier = "tier-admin";
		await hubStage.open(hubService.openOptions);
		await hubStage.findEntry("this-rig/who-has-what");
		assertEqual(hubStage.findAll("[data-menu=this-rig] .menu-foreign-projects").length, 0, "an admin is offered the projects");
	},

	async "a request to change a keyword says which one, and whether it is given or taken away"(hubStage) {
		const requestRow = { id: "person-request:1", account: "ada", kind: "person-request", name: "bert", note: "bob", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", action: "person-keyword", state: "open", answer: "", arguments: { id: "bert", keyword: "feature:lamps-dim", act: "take" } };
		const hubService = createService({ "restore-session": () => ["session-data", { ...createSession({ type: "tier-admin" }), inbox: [requestRow] }], "person-request-answer": () => ["command-done", {}] });
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.find("[data-menu=question] .menu-s-wants-keyword");
		await hubStage.press("[data-menu=question] .menu-agree");
		const changeNode = await hubStage.find("modal-screen p.change");
		assertEqual([changeNode.querySelector("[data-t]").dataset.t, changeNode.textContent.trim()], ["take-away", "feature:lamps-dim"], "what would change");
		await confirmPlanned(hubStage, "agree");
		assertEqual(hubService.asked("keyword-plan"), [{ id: "bert", keyword: "feature:lamps-dim", act: "take" }], "what was read first");
		await pressTile(hubStage, "questions/person-request:1");
		await hubStage.press("[data-menu=question] .menu-refuse");
		await hubStage.find("modal-screen p.change");
		await hubStage.confirmBox("refuse");
		assertEqual([hubService.asked("keyword-plan").length, hubService.asked("person-request-answer").map(({ answer }) => answer)], [1, ["yes", "no"]], "a no changes nothing, and reads nothing");
	},

	async "a box says all that a keyword changes, and gives nothing before the press"(hubStage) {
		const featureRow = { id: "feature-request:1", account: "ada", kind: "feature-request", name: "Bert", note: "Dim lamps", text: "", device: "", since: "2026-12-26T10:00:00Z", item: "", person: "bert", keyword: "role:light" };
		let planFrame = keywordChanges(["feature", "lamps-dim", "hidden", "open", "Dim lamps", "Makes it darker"], ["feature", "hub-talk", "open", "shown", "Conversations"], ["role", "role:reader", "-", "held", "Reader"], ["keyword", "x:floor:2", "held", "-", "x:floor:2"]), isPlanned = true;
		const openAsk = async () => {
			await pressTile(hubStage, "questions/feature-request:1");
			await hubStage.press("[data-menu=question] .menu-give-feature");
		};
		const hubService = createService({ "restore-session": () => {
			const ownSession = createSession({ type: "tier-admin" });
			return ["session-data", { ...ownSession, user: { ...ownSession.user, offers: ownSession.user.offers.filter((commandName) => isPlanned || commandName !== "keyword-plan") }, inbox: [featureRow] }];
		}, "keyword-plan": () => planFrame, "person-keyword": () => ["command-done", {}] });
		const openHub = () => hubStage.open({ ...hubService.openOptions, keptValues: { "portal.mode": "questions" } });
		await openHub();
		await openAsk();
		await hubStage.find("modal-screen form-review [data-t=s-keyword-plan]");
		assertEqual(hubStage.findAll("modal-screen form-review li").map((lineNode) => [lineNode.querySelector("b").textContent, lineNode.querySelector("span")?.textContent ?? "", [...lineNode.querySelectorAll("small [data-t]")].map((wordNode) => wordNode.dataset.t)]), [
			["Dim lamps", "Makes it darker", ["feature-hidden", "feature-open"]], ["Conversations", "", ["feature-open", "feature-shown"]], ["Reader", "", ["plan-added"]], ["x:floor:2", "", ["plan-gone"]]], "each change");
		assertEqual([hubService.asked("keyword-plan"), hubService.asked("person-keyword")], [[{ id: "bert", keyword: "role:light", act: "give" }], []], "the plan alone was asked");
		await hubStage.confirmBox("give-feature");
		assertEqual(hubService.asked("person-keyword").length, 1, "what was given");
		planFrame = keywordChanges();
		await openAsk();
		await hubStage.find("modal-screen form-review [data-t=s-keyword-plan-none]");
		assertEqual(hubStage.findAll("modal-screen form-review :is([data-t=s-keyword-plan], li)").length, 0, "no other sentence and no line");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		planFrame = ["notify-error", { message: "command failed", detail: "no such person" }];
		await openAsk();
		await hubStage.until(() => hubStage.texts("modal-screen form-message")[0] === "no such person", "the reason");
		assertEqual([hubStage.findAll("modal-screen form-review").length, hubService.asked("person-keyword").length], [0, 1], "no plan, and nothing given");
		isPlanned = false;
		await openHub();
		await openAsk();
		await hubStage.confirmBox("give-feature");
		assertEqual([hubService.asked("keyword-plan").length, hubService.asked("person-keyword").length], [3, 2], "a role that is offered no plan gives as before");
	},

	async "a sign-in at a provider leaves the page only while the service answers"(hubStage) {
		const hubService = createService({ "restore-session": () => ["account-expected", { message: "sign in", providers: ["google"] }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.login button.button-google");
		const leftAddresses = catchLeaving(hubStage);
		for (const serviceState of [{ isReachable: false }, { isReachable: true, aliveStatus: 502 }]) {
			Object.assign(hubService, serviceState);
			await hubStage.press("screen.login button.button-google");
			await hubStage.find("modal-screen [data-t=s-offline]");
			await hubStage.press("modal-screen view-commands button");
			await hubStage.absent("modal-screen");
		}
		assertEqual(leftAddresses, [], "with no answer of the service");
		hubService.aliveStatus = 400;
		await hubStage.press("screen.login button.button-google");
		await hubStage.until(() => leftAddresses.length > 0, "the way to the provider");
		assertEqual(leftAddresses.map((leftAddress) => new URL(leftAddress).pathname), ["/api/sign-in/google"], "where it goes");
	},

	async "the address asked for before a sign-in at a provider opens after it, a refused one between"(hubStage) {
		const googleOnly = () => ["account-expected", { message: "sign in", providers: ["google"] }];
		await hubStage.open({ ...createService({ "restore-session": googleOnly }).openOptions, addressTail: "?api=/api#manage:s1" });
		let leftAddresses = catchLeaving(hubStage);
		await hubStage.press("screen.login button.button-google");
		await hubStage.until(() => leftAddresses.length > 0, "the first way to the provider");
		// the provider sends the browser to the start page, in the same window
		const comeBack = (hubService, addressTail) => {
			const keptAddress = sessionStorage.getItem("portal.asked"), { prepareWindow } = hubService.openOptions;
			return hubStage.open({ addressTail, prepareWindow(frameWindow) { prepareWindow(frameWindow); keptAddress && sessionStorage.setItem("portal.asked", keptAddress); } });
		};
		await comeBack(createService({ "restore-session": googleOnly }), "?api=/api&sign-in=refused");
		await hubStage.press("modal-screen button.button-ok");
		await hubStage.absent("modal-screen");
		leftAddresses = catchLeaving(hubStage);
		await hubStage.press("screen.login button.button-google");
		await hubStage.until(() => leftAddresses.length > 0, "the second way to the provider");
		await comeBack(createService(), "?api=/api");
		await hubStage.showTexts("screen.session header-body b", ["Mend the lamp"]);
		assertEqual(sessionStorage.getItem("portal.asked"), null, "what is kept once it is open");
	},

	async "a sign-in that is over says so, and starts again by one press"(hubStage) {
		const googleOnly = () => ["account-expected", { message: "sign in", providers: ["google"] }], hubService = createService({ "restore-session": googleOnly }), { prepareWindow } = hubService.openOptions;
		const comeBack = (ownService, keptWay) => hubStage.open({ addressTail: "?api=/api&sign-in=expired", prepareWindow(frameWindow) { (ownService?.openOptions.prepareWindow ?? prepareWindow)(frameWindow); keptWay && sessionStorage.setItem("portal.way", keptWay); } });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.login button.button-google");
		let leftAddresses = catchLeaving(hubStage);
		await hubStage.press("screen.login button.button-google");
		await hubStage.until(() => leftAddresses.length > 0, "the first way to the provider");
		await comeBack(null, sessionStorage.getItem("portal.way"));
		await hubStage.find("modal-screen view-text[data-t=s-sign-expired]");
		assertEqual([hubStage.findAll("modal-screen [data-t=s-sign-refused]").length, hubStage.frameWindow.location.search], [0, ""], "a refusal, and what is left of the word in the address");
		leftAddresses = catchLeaving(hubStage);
		await hubStage.press("modal-screen form-commands button.button-google");
		await hubStage.until(() => leftAddresses.length > 0, "the second way to the provider");
		assertEqual(new URL(leftAddresses[0]).pathname, "/api/sign-in/google", "where it goes");
		// a way that the rig offers no more, or none kept: the box only says it
		for (const keptWay of ["keycloak", ""]) {
			await comeBack(null, keptWay);
			await hubStage.press("modal-screen view-commands button.button-ok");
			await hubStage.absent("modal-screen");
		}
		// whoever is signed in all the same has nothing to do
		await comeBack(createService(), "google");
		await hubStage.find(TILE_NAMES);
		assertEqual(hubStage.findAll("modal-screen").length, 0, "a box for one who is signed in");
	},

	async "a refused sign-in with no address says why, and who is signed in"(hubStage) {
		const signedNames = { "": signedOut, "Ada Lamp": () => ["session-data", createSession({ name: "Ada Lamp", email: "" })] };
		for (const [signedName, restoreAnswer] of Object.entries(signedNames)) {
			await hubStage.open({ ...createService({ "restore-session": restoreAnswer }).openOptions, addressTail: "?api=/api&sign-in=refused" });
			await hubStage.find("modal-screen view-text[data-t=s-sign-refused]");
			signedName ? await hubStage.showTexts("modal-screen .signed-now", [signedName]) : await hubStage.find("modal-screen dd > [data-t=nobody-signed]");
			assertEqual(hubStage.findAll("modal-screen .address, modal-screen textarea").length, 0, "an address, or a place to ask with none");
			await hubStage.press("modal-screen button.button-ok");
			await hubStage.absent("modal-screen");
		}
	},

	async "a refused sign-in in a look at another person names the one who is signed in"(hubStage) {
		const hubService = createService({ "restore-session": () => ["session-data", createSession({ name: "Bert", email: "bert@example.org", looker: { account: "ada", name: "Ada Lamp" } })] });
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api&sign-in=refused" });
		await hubStage.showTexts("modal-screen .signed-now", ["Ada Lamp"]);
		await hubStage.press("modal-screen button.button-ok");
		await hubStage.absent("modal-screen");
	},

	async "a refused sign-in shows no text that is no address"(hubStage) {
		const hubService = createService({ "restore-session": signedOut });
		await hubStage.open({ ...hubService.openOptions, addressTail: "?api=/api&sign-in=refused#%E0%A4%A call this number" });
		await hubStage.find("modal-screen");
		assertEqual([hubStage.findAll("modal-screen .address").length, hubStage.texts("modal-screen").join().includes("call this number")], [0, false], "the text of the address shown");
		await hubStage.press("modal-screen button.button-ok");
		await hubStage.absent("modal-screen");
		await hubStage.find("screen.login button.button-key");
	},

	async "a key the rig does not know is shown as the line to register, and works once it is known"(hubStage) {
		let isKnown = false;
		const hubService = createService({ "restore-session": signedOut, "sign-in-verify": () => (isKnown ? ["session-data", createSession()] : ["notify-error", { message: "sign-in-verify", detail: "refused" }]) });
		await hubStage.open(hubService.openOptions);
		await hubStage.press("screen.login button.button-key");
		const keyLine = (await hubStage.find("screen.login p.address")).textContent;
		assertEqual(keyLine.slice(0, 32), "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5", "the line");
		assertEqual(hubService.keptSessions, [], "no session is kept");
		isKnown = true;
		await hubStage.press("screen.login button.button-retry");
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?", "Lamps", "Mend the lamp", "Count the lamps"]);
	},

	async "a rig that cannot check a key does not send its owner to register it"(hubStage) {
		const hubService = createService({ "restore-session": signedOut, "sign-in-verify": () => ["notify-error", { message: "sign-in-verify", detail: "the rig could not answer" }] });
		await hubStage.open(hubService.openOptions);
		await hubStage.press("screen.login button.button-key");
		await hubStage.until(() => hubStage.texts("*").includes("the rig could not answer"), "the reason");
		await hubStage.absent("screen.login p.address");
		await hubStage.press("modal-screen button.button-close");
	},

	async "sign in, a change of the person, and sign out, which leaves nothing"(hubStage) {
		const hubService = createService({ "restore-session": signedOut });
		await hubStage.open(hubService.openOptions);
		await hubStage.press("screen.login button.button-key");
		await hubStage.showTexts(TILE_NAMES, ["May I go on?", "Which lamp?", "Lamps", "Mend the lamp", "Count the lamps"]);
		const [{ provider: wayName, nonce: proofNonce, fingerprint: keyFingerprint }] = hubService.asked("sign-in-verify");
		assertEqual([wayName, proofNonce, keyFingerprint.slice(0, 7)], ["key", "N1", "SHA256:"], "the proof");
		assertEqual(hubService.asked("setup-read").length, 1, "how often a guest who signs in asks for the setup");
		await hubStage.until(() => hubService.keptSessions.length === 1, "the session kept");
		assertEqual(hubService.keptSessions[0], ["week", "TOKEN"], "how the session is kept");
		hubService.push("notify-user", { user: createSession({ type: "tier-owner", account: "ada", name: "Ada B", email: "b@example.org" }).user });
		await hubStage.findEntry("account/logout");
		await hubStage.showTexts("[data-menu=account] pane-block > *", ["Ada B", "b@example.org"]);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.find("screen.session");
		await hubStage.pressEntry("index-mode/command-line");
		await hubStage.type("screen.lines input[name=line]", "help");
		await hubStage.pressKey("screen.lines input[name=line]", "Enter");
		await hubStage.find("screen.lines .typed");
		assertEqual(localStorage.getItem("portal.typed"), '["help"]', "a typed line is kept for the arrow keys");
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.find("screen.login");
		assertEqual(localStorage.getItem("portal.typed"), null, "the typed lines of the person before");
		assertEqual([hubService.keptSessions[1][0], hubService.asked("invalidate-session").length], ["none", 1], "the session forgotten");
		await hubStage.press("screen.login button.button-key");
		await hubStage.find("screen.index");
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("open-session")), [], "the windows of the person before");
		await hubStage.pressEntry("index-mode/command-line");
		await hubStage.find("screen.lines input[name=line]");
		assertEqual(hubStage.findAll("screen.lines .typed").length, 0, "the lines on screen of the person before");
	},

	async "the language and the look that were kept stand before the first word to the service"(hubStage) {
		const hubService = createService(), foundStates = [], { prepareWindow } = hubService.openOptions;
		await hubStage.open({ ...hubService.openOptions, keptValues: { "portal.lang": "de", "portal.look": "soft" }, prepareWindow(frameWindow) {
			prepareWindow(frameWindow);
			frameWindow.WebSocket = class extends frameWindow.WebSocket {
				constructor(socketUrl) {
					super(socketUrl);
					const pageDocument = frameWindow.document;
					foundStates.push([pageDocument.documentElement.lang, ...["portal-lang-de", "mlt-style-soft"].map((sheetName) => [...pageDocument.styleSheets].some((pageSheet) => pageSheet.href?.includes(sheetName)))]);
				}
			};
		} });
		await hubStage.find(TILE_NAMES);
		assertEqual(foundStates, [["de", true, true]], "the language, its words and the look");
	},

	async "a sign-out in another window ends this one, and nothing of the person stays, the role included"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.actIn("tier-client:tier-client:product-lamps");
		await hubStage.until(() => localStorage.getItem("portal.role") === "tier-client:product-lamps", "the role kept");
		const otherWindow = new BroadcastChannel("portal.session");
		otherWindow.postMessage("bert");
		await new Promise((resolve) => setTimeout(resolve, 200));
		assertEqual(hubStage.findAll("screen.login").length, 0, "the sign-out of another person");
		otherWindow.postMessage("ada");
		otherWindow.close();
		await hubStage.find("screen.login");
		assertEqual([hubService.asked("invalidate-session").length, localStorage.getItem("portal.role"), localStorage.getItem("portal.only")], [1, null, null], "the own session ended, and what is kept");
	},

	async "a sign-out in another window reaches one that has no connection"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find(TILE_NAMES);
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		const otherWindow = new BroadcastChannel("portal.session");
		otherWindow.postMessage("ada");
		await hubStage.until(() => hubStage.findAll(TILE_NAMES).length === 0, "nothing of the person on screen");
		otherWindow.close();
	},

	async "a sign-out whose connection breaks half way leaves nobody on screen"(hubStage) {
		const hubService = createService({ "invalidate-session": () => new Promise(() => {}) });
		await hubStage.open(hubService.openOptions);
		await hubStage.find(TILE_NAMES);
		await hubStage.pressEntry("account/logout");
		await hubStage.press("modal-screen button.button-logout");
		await hubStage.until(() => hubService.asked("invalidate-session").length === 1, "the end asked for");
		hubService.breakConnection();
		await hubStage.until(() => hubStage.findAll(TILE_NAMES).length === 0, "nothing of the person on screen");
		await hubStage.absent("modal-screen");
	},

	async "a person whose account is not confirmed sees that alone"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => ["session-data", createSession({ type: "tier-moot", name: "" })] }).openOptions);
		await hubStage.showTexts("screen.account view-commands b", ["ada@example.org"]);
	},

	async "with no connection a half-typed text stays, and a command says it was not sent"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.type("input[name=say]", "Half a");
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		assertEqual(hubStage.findAll("input[name=say]")[0].value, "Half a", "the text");
		await hubStage.press("screen.session button.send");
		await hubStage.find("modal-screen view-text[data-t=s-offline]");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
		hubService.isReachable = true;
		await hubStage.find("#app[data-net=member]");
		assertEqual(hubStage.findAll("input[name=say]")[0].value, "Half a", "the text after the return");
	},

	async "a lost connection leaves the list as it is, with a line that offers to try again"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		const tileNode = hubStage.findAll("index-list button.tile")[0];
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		await hubStage.absent("screen.offline");
		assertEqual(tileNode.isConnected, true, "the list is the same node");
		await hubStage.find('index-list button.tile[data-arg="sessions/s1"][aria-pressed=true]');
		assertEqual(hubStage.findAll("net-line.connection button.button-retry")[0].offsetWidth > 0, true, "the line offers to try again");
		hubService.isReachable = true;
		await hubStage.press("net-line.connection button.button-retry");
		await hubStage.find("#app[data-net=member]");
		assertEqual(hubStage.findAll("net-line.connection")[0].offsetWidth, 0, "the line is gone once connected");
	},

	async "an opened session is read anew after a lost connection"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.until(() => hubService.asked("try-manage").length === 1, "the session read");
		hubService.breakConnection();
		hubService.isReachable = true;
		await hubStage.until(() => hubService.asked("try-manage").length === 2, "the session read anew");
	},

	async "with nothing shown yet a lost connection has its own screen"(hubStage) {
		const hubService = createService({ "restore-session": signedOut });
		await hubStage.open(hubService.openOptions);
		await hubStage.find("screen.login");
		hubService.breakConnection();
		await hubStage.find("screen.offline");
	},

	async "a half-typed text is asked about before the page is left, and nothing else is"(hubStage) {
		await hubStage.open(createService().openOptions);
		await pressMode(hubStage, "sessions");
		assertEqual(asksLeaving(hubStage), false, "asked on a list");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.find("input[name=say]");
		assertEqual(asksLeaving(hubStage), false, "asked with nothing typed");
		await hubStage.type("input[name=say]", "Half a");
		assertEqual(asksLeaving(hubStage), true, "asked with a half-typed text");
	},

	async "a role is taken only after a yes where a line holds text"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.type("input[name=say]", "Half a");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.find("modal-screen view-text[data-t=q-role]");
		await hubStage.find("modal-screen header-body b[data-t=roles]");
		assertEqual(hubService.asked("act-as"), [], "asked before the yes");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual([hubService.asked("act-as"), hubStage.findAll("input[name=say]")[0].value], [[], "Half a"], "after the refusal");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.confirmBox("take-role");
		assertEqual(hubService.asked("act-as"), [{ role: "tier-client:product-lamps" }], "after the consent");
	},

	async "a touched form of a tool is asked about before a role, a reload and a new version"(hubStage) {
		const hubService = createService();
		const workerHost = await openWithWorker(hubStage, hubService);
		await openPart(hubStage);
		assertEqual(asksLeaving(hubStage), false, "asked with nothing typed");
		await hubStage.type("form[data-form=part-lamps-find] input", "Hall");
		assertEqual(asksLeaving(hubStage), true, "asked before a reload");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-lamps");
		await hubStage.find("modal-screen view-text[data-t=q-role]");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		bringVersion(workerHost);
		await hubStage.press("net-line.new-version button.button-new-version");
		await hubStage.find("modal-screen view-text[data-t=q-new-version]");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual([hubService.asked("act-as"), workerHost.calls.includes("take-over"), hubStage.findAll("form[data-form=part-lamps-find] input")[0].value], [[], false, "Hall"], "after both refusals");
	},

	async "a click beside a box, and Escape, keep a box with typed text, and Cancel closes it"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.pressEntry("account/own-name");
		await hubStage.type("modal-screen label.label-name + *", "New Name");
		await hubStage.press("modal-plane");
		assertEqual(hubStage.findAll("modal-screen:not(.ui-disappear)").length, 1, "the box after a click beside it");
		await hubStage.pressKey("modal-screen label.label-name + *", "Escape");
		assertEqual(hubStage.findAll("modal-screen:not(.ui-disappear)").length, 1, "the box after Escape");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual(hubService.asked("account-save"), [], "what was sent");
	},

	async "a click beside a box with nothing typed closes it"(hubStage) {
		await hubStage.open(createService().openOptions);
		await hubStage.pressEntry("account/own-name");
		await hubStage.press("modal-plane");
		await hubStage.absent("modal-screen");
		await hubStage.pressEntry("account/own-name");
		await hubStage.pressKey("modal-screen label.label-name + *", "Escape");
		await hubStage.absent("modal-screen");
	},

	async "a touched box is asked about before the page is left, and one that was sent is not"(hubStage) {
		await hubStage.open(createService({ "account-key-add": () => ["command-done", { command: "account-key-add" }] }).openOptions);
		await hubStage.pressEntry("account/settings");
		await hubStage.pressEntry("account/settings/add-key");
		await hubStage.find("modal-screen label.label-name + *");
		assertEqual(asksLeaving(hubStage), false, "asked with nothing typed");
		await hubStage.type("modal-screen label.label-name + *", "Phone");
		assertEqual(asksLeaving(hubStage), true, "asked with a touched box");
		await hubStage.type("modal-screen label.label-key + *", "ssh-ed25519 AAAA");
		await hubStage.confirmBox("add-key");
		assertEqual(asksLeaving(hubStage), false, "asked after it was sent");
	},

	async "typing an address on the sign-in screen asks nothing when the page is left"(hubStage) {
		await hubStage.open(createService({ "restore-session": () => ["account-expected", { message: "sign in", providers: ["email", "google"] }] }).openOptions);
		await hubStage.type("screen.login input", "ada@example.org");
		assertEqual(asksLeaving(hubStage), false, "asked on the sign-in screen");
	},

	async "with no connection and nothing typed the screen says so, and comes back where it was"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "people");
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		hubService.isReachable = true;
		await hubStage.find("index-menu button[data-arg=people][aria-pressed=true]");
	},

	async "a new version is offered with a button, and starts when it is pressed"(hubStage) {
		const workerHost = await openWithWorker(hubStage, createService());
		await hubStage.find(TILE_NAMES);
		assertEqual(workerHost.calls[0], ["hub-worker.js", { updateViaCache: "none" }], "what is registered");
		assertEqual(hubStage.findAll("net-line.new-version").length, 0, "with nothing new");
		const newWorker = bringVersion(workerHost);
		await hubStage.press("net-line.new-version button.button-new-version");
		await hubStage.until(() => workerHost.calls.includes("take-over"), "the word to the new version");
		const oldDocument = hubStage.frameWindow.document;
		newWorker.state = "activated";
		newWorker.dispatchEvent(new Event("statechange"));
		await hubStage.until(() => hubStage.frameWindow.document !== oldDocument, "the page loaded anew");
	},

	async "the menus go to their top when another item is picked, and stay where they are for the same one"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('context-body [data-menu-key="session/open:sessions/s1"]');
		const menuPane = hubStage.findAll("context-body")[0];
		menuPane.scrollTop = 60;
		assertEqual(menuPane.scrollTop, 60, "the menus scrolled down by the person");
		const menuText = menuPane.textContent;
		hubService.push("notify-status", { device: "s1", state: "running", chapter: "Later" });
		await hubStage.until(() => menuPane.textContent !== menuText, "the menu of the item with its new state");
		assertEqual(menuPane.scrollTop, 60, "the same item drawn again");
		await pressTile(hubStage, "sessions/s2");
		await hubStage.find('context-body [data-menu-key="session/open:sessions/s2"]');
		assertEqual(menuPane.scrollTop, 0, "another item");
	},

	async "the menu starts with the chosen thing and its view, then the role, and ends with account and interface"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find('context-body [data-menu-key="top/acting"]');
		const menuNames = () => hubStage.findAll("context-body menu-section").map((menuNode) => menuNode.dataset.menu);
		const atFirst = menuNames();
		assertEqual([atFirst.indexOf("index-mode") < atFirst.indexOf("top"), atFirst.slice(-2)], [true, ["account", "interface"]], "the view before the role, then account and interface");
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.find('context-body [data-menu-key="session/open:sessions/s1"]');
		const chosenNow = menuNames();
		assertEqual([chosenNow.indexOf("session") < chosenNow.indexOf("index-mode"), chosenNow.indexOf("index-mode") < chosenNow.indexOf("top")], [true, true], "the chosen thing, its view, then the role");
	},

	async "the grouped view menu lists its groups and shows one group alone"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await pressMode(hubStage, "groups");
		await hubStage.findEntry("index-mode/group-focus:work:home");
		const groupEntries = () => hubStage.findAll('context-body [data-menu="index-mode"] [data-menu-key^="index-mode/group-focus:"]').map((entryNode) => entryNode.dataset.arg);
		assertEqual(groupEntries(), ["team", "product:lamps", "work:home"], "the groups of the view");
		await hubStage.pressEntry("index-mode/group-focus:work:home");
		const viewGroupTexts = () => hubStage.findAll("index-list index-header").map((headerNode) => headerNode.textContent);
		await hubStage.until(() => viewGroupTexts().some((headerText) => headerText.includes("Home")) && !viewGroupTexts().some((headerText) => headerText.includes("Team") || headerText.includes("Lamps")), "one group alone");
		await hubStage.pressEntry("index-mode/group-unfocus");
		await hubStage.until(() => ["Team", "Lamps", "Home"].every((groupName) => viewGroupTexts().some((headerText) => headerText.includes(groupName))), "all groups again");
	},

	async "a menu fold by the person lives for this visit alone, and its return to the default forgets it"(hubStage) {
		const hubService = createService();
		await hubStage.open(hubService.openOptions);
		await hubStage.find('context-body [data-menu-key="top/acting"]');
		const openKey = "portal.open", frameWindow = hubStage.frameWindow;
		assertEqual([frameWindow.localStorage.getItem(openKey), frameWindow.sessionStorage.getItem(openKey)], [null, null], "nothing folded yet");
		await hubStage.press("context-body [data-menu-toggle=interface]");
		await hubStage.find("context-body [data-menu=interface] menu-block");
		assertEqual([frameWindow.localStorage.getItem(openKey), JSON.parse(frameWindow.sessionStorage.getItem(openKey)).includes("+interface")], [null, true], "the opened block is kept for the visit, not for the browser");
		await hubStage.press("context-body [data-menu-toggle=interface]");
		assertEqual(JSON.parse(frameWindow.sessionStorage.getItem(openKey)).includes("+interface"), false, "a return to the default forgets the override");
	},

	async "the lines stand at the foot, and cover neither the page nor the menus"(hubStage) {
		const hubService = createService(), workerHost = await openWithWorker(hubStage, hubService);
		await hubStage.find(TILE_NAMES);
		bringVersion(workerHost);
		hubService.breakConnection();
		const shownLines = () => hubStage.findAll("net-line").filter((lineNode) => lineNode.offsetWidth > 0);
		await hubStage.until(() => shownLines().length === 2, "both lines");
		const pagePlaces = hubStage.findAll("screen.index, context-screen").map((pageNode) => pageNode.getBoundingClientRect());
		assertEqual(pagePlaces.length, 2, "the page and the menus");
		const isCovering = (lineNode) => {
			const linePlace = lineNode.getBoundingClientRect();
			return pagePlaces.some((pagePlace) => linePlace.top < pagePlace.bottom - 1 && linePlace.bottom > pagePlace.top + 1 && linePlace.left < pagePlace.right - 1 && linePlace.right > pagePlace.left + 1);
		};
		assertEqual(shownLines().filter(isCovering).map((lineNode) => lineNode.className), [], "the lines that cover something");
	},

	async "a version that waits already is offered, and one that comes at the first visit is not"(hubStage) {
		const workerHost = await openWithWorker(hubStage, createService(), { active: null });
		bringVersion(workerHost);
		await hubStage.find(TILE_NAMES);
		assertEqual(hubStage.findAll("net-line.new-version").length, 0, "the first visit");
		await openWithWorker(hubStage, createService(), { waiting: new EventTarget() });
		await hubStage.find("net-line.new-version");
	},

	async "a new version asks first where a text is half typed"(hubStage) {
		const workerHost = await openWithWorker(hubStage, createService());
		await pressMode(hubStage, "sessions");
		await pressTile(hubStage, "sessions/s1");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.type("input[name=say]", "Half a");
		bringVersion(workerHost);
		await hubStage.press("net-line.new-version button.button-new-version");
		await hubStage.find("modal-screen view-text[data-t=q-new-version]");
		assertEqual(workerHost.calls.includes("take-over"), false, "the word to the new version before the answer");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		assertEqual([workerHost.calls.includes("take-over"), hubStage.findAll("input[name=say]")[0].value, asksLeaving(hubStage)], [false, "Half a", true], "after the refusal");
		await hubStage.press("net-line.new-version button.button-new-version");
		await hubStage.confirmBox("new-version");
		assertEqual([workerHost.calls.includes("take-over"), asksLeaving(hubStage)], [true, false], "after the consent, with no second question");
	},

	async "a return of the connection looks for a new version"(hubStage) {
		const hubService = createService();
		const workerHost = await openWithWorker(hubStage, hubService);
		await hubStage.find(TILE_NAMES);
		hubService.breakConnection();
		await hubStage.find("#app[data-net=offline]");
		workerHost.calls.length = 0;
		hubService.isReachable = true;
		await hubStage.until(() => workerHost.calls.includes("update"), "the look for a new version");
	},

	async "the kept files are dropped alone, or with everything by a reset"(hubStage) {
		for (const [entryKeys, okName] of [[["interface/debug", "interface/debug/clear-caches"], null], [["interface/reset"], "reset"]]) {
			const workerHost = await openWithWorker(hubStage, createService());
			localStorage.setItem("portal.mode", "people");
			for (const entryKey of entryKeys) {
				await hubStage.pressEntry(entryKey);
			}
			const oldDocument = hubStage.frameWindow.document;
			okName && await hubStage.press(`modal-screen button.button-${okName}`);
			await hubStage.until(() => hubStage.frameWindow.document !== oldDocument, `the new start: ${okName}`);
			assertEqual([workerHost.calls.filter((workerCall) => /^(delete|unregister)/.test(workerCall)).sort(), localStorage.getItem("portal.mode")], [["delete hub-files:v1", "unregister"], okName ? null : "people"], `what is dropped: ${okName}`);
		}
	},

	async "the icon of the installed Hub and its shortcuts open their place, and the address is clean again"(hubStage) {
		const openPlace = async (openService, placeWord) => {
			await hubStage.open({ ...openService.openOptions, addressTail: `?api=/api#open:${placeWord}` });
			await hubStage.find("screen.index index-list > *");
			assertEqual(hubStage.frameWindow.location.hash, "", `the address after ${placeWord}`);
			return hubStage.find("index-menu button[aria-pressed=true]").then((pressedNode) => pressedNode.dataset.arg);
		};
		assertEqual(await openPlace(createService(), "app"), "home", "the start");
		assertEqual(await openPlace(createService(), "questions"), "questions", "the inbox");
		await openPlace(createService(), "find");
		assertEqual(hubStage.frameWindow.document.activeElement.type, "search", "where the keyboard is");
		await openPlace(createService(), "ask-team");
		assertEqual((await hubStage.find("modal-screen header-body b")).dataset.t, "ask-team", "the box");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		// the same shortcut again, while the Hub is open
		hubStage.frameWindow.location.hash = "#open:ask-team";
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.absent("modal-screen");
		await openPlace(withoutCommands("question-ask"), "ask-team");
		assertEqual([hubStage.findAll("modal-screen").length, hubStage.findAll("screen.unknown").length], [0, 0], "for a person who may not ask");
	},

	async "a browser is offered the install, by its own prompt or by its steps, and the installed Hub is not"(hubStage) {
		const openIn = async (userAgent, touchPoints, displayMode) => {
			const { addressTail, prepareWindow } = createService().openOptions;
			await hubStage.open({ addressTail, prepareWindow(frameWindow) {
				prepareWindow(frameWindow);
				Object.defineProperties(frameWindow.navigator, { userAgent: { value: userAgent }, maxTouchPoints: { value: touchPoints } });
				const realMatch = frameWindow.matchMedia.bind(frameWindow);
				frameWindow.matchMedia = (queryText) => queryText.includes("display-mode") ? { matches: queryText.includes(displayMode) } : realMatch(queryText);
			} });
			await hubStage.findEntry("account/logout");
		};
		const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
		for (const [userAgent, touchPoints, stepsWord] of [["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1", 5, "s-install-ios"], [MAC_SAFARI, 5, "s-install-ios"], [MAC_SAFARI, 0, "s-install-mac"], ["Mozilla/5.0 (Macintosh) Chrome/140.0 Safari/537.36", 0, "s-install-other"], ["Mozilla/5.0 (Android 15) Firefox/140.0", 5, "s-install-other"]]) {
			await openIn(userAgent, touchPoints, "browser");
			await hubStage.pressEntry("interface/install");
			assertEqual((await hubStage.find("modal-screen view-text")).dataset.t, stepsWord, `the steps in ${userAgent}`);
			await hubStage.press("modal-screen view-commands > button");
			await hubStage.absent("modal-screen");
		}
		const { frameWindow } = hubStage;
		let promptCount = 0;
		const offerEvent = Object.assign(new frameWindow.Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => { promptCount += 1; } });
		frameWindow.dispatchEvent(offerEvent);
		assertEqual([offerEvent.defaultPrevented, promptCount], [true, 0], "nobody is asked unbidden");
		await hubStage.pressEntry("interface/install");
		assertEqual([promptCount, hubStage.findAll("modal-screen").length], [1, 0], "the prompt of the browser");
		// a prompt serves once
		await hubStage.pressEntry("interface/install");
		await hubStage.press("modal-screen view-commands > button");
		await hubStage.absent("modal-screen");
		assertEqual(promptCount, 1, "prompts after the second press");
		frameWindow.dispatchEvent(new frameWindow.Event("appinstalled"));
		await hubStage.absent('[data-menu-key="interface/install"]');
		await openIn(MAC_SAFARI, 0, "standalone");
		assertEqual(hubStage.entryKeys("interface").includes("install"), false, "in the installed Hub");
	},

	async "the bar of the window has the colour of the head that stands under it"(hubStage) {
		const barColour = () => hubStage.frameWindow.document.querySelector("meta[name=theme-color]").content;
		const headColour = (screenName) => hubStage.frameWindow.getComputedStyle(hubStage.frameWindow.document.querySelector(`screen.${screenName} > screen-head`)).backgroundColor;
		await hubStage.open(createService().openOptions);
		await hubStage.find("screen.index index-list > *");
		const listColour = barColour();
		assertEqual(listColour, headColour("index"), "over a list");
		await hubStage.open({ ...createService().openOptions, addressTail: "?api=/api#manage:s1" });
		await hubStage.find("screen.session");
		assertEqual([barColour(), barColour() === listColour], [headColour("session"), false], "over a session");
		await hubStage.pressEntry("interface/interface-look:simple");
		await hubStage.find('[data-menu-key="interface/interface-look:simple"][aria-checked=true]');
		assertEqual(barColour(), headColour("session"), "over a session in another skin");
	}
});
