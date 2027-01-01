// The rig made up: it takes the wire commands of the service, and changes the model itself.
import { SAMPLE_ROWS, SAMPLE_MEMBERS, SAMPLE_PANELS, SAMPLE_PARTS, SAMPLE_PROJECTS, sampleChart } from "./sample.js";
import { momentDate } from "./mlt261/index.js";

const SAMPLE_PERSONS = { owner: { type: "tier-owner", name: "Rig owner", email: "owner@example.org" }, client: { type: "tier-client", name: "Client", email: "client@example.org" }, guest: { type: "tier-contact", name: "Guest", email: "guest@example.org" } };
const TIER_NAMES = ["tier-contact", "tier-client", "tier-admin", "tier-owner"];
/** What each tier has beside what the ones below it have. */
const TIER_LISTS = { "tier-contact": ["home", "groups", "sessions", "people", "questions", "stuck", "runs", "dispatch", "actions", "nodes", "actions-tree", "data", "places", "consoles", "config", "manuals"], "tier-admin": ["tasks"] };
const TIER_OFFERS = {
	"tier-contact": ["schedule-read", "knowledge-search", "product-read", "stuck-read", "runs-read", "closed-read", "question-ask", "ask-seen", "asks-read", "dispatch-read", "account-keys", "account-save", "drop-account", "leave-group"],
	"tier-client": ["question-words", "execute-action:message", "create-group", "link-device", "unlink-device"],
	"tier-admin": ["execute-action:pause", "execute-action:resume", "execute-action:stop", "execute-action:restart", "execute-action:join", "execute-action:control", "execute-action:launch", "stop-plan", "schedule-flag", "service-start", "outside-read", "outside-picture", "outside-sites", "dispatch-open", "dispatch-ask", "tasks-read", "task-stop", "manual-list", "manual-read", "help-search", "help-read", "dashboard-read", "chart-read", "plan-list", "plan-read", "routine-list", "routine-read", "member-read", "member-file-read", "place-list", "place-read", "deploy-list", "deploy-read", "deploy-start", "deploy-sync", "deploy-host-check", "build-start", "routing-read", "subsystem-list", "subsystem-read", "person-read", "group-invite-member", "drop-membership", "try-link"],
	"tier-owner": ["schedule-times", "execute-action:kill", "kill-plan", "talk-search", "question-answer", "question-dismiss", "question-pass", "subsystem-run", "routing-apply", "deploy-setting-set", "project-read", "project-approve", "project-drop", "person-grants", "person-grant-drop"]
};
/** The rows of these are for a tier and the ones above it. */
const SET_TIERS = { tasks: "tier-admin", manuals: "tier-admin", helps: "tier-admin", places: "tier-admin", plans: "tier-admin", routines: "tier-admin", deploys: "tier-admin", hosts: "tier-admin", routing: "tier-admin", subsystems: "tier-admin", jira: "tier-admin", confluence: "tier-admin", talk: "tier-owner" };

/** `isVisitor`: a guest of a real rig looks round, so nobody is the owner and the setup of that rig stays. `readRole` gives the role to start in. */
export function createSampleRig(hubModel, isVisitor = false, readRole) {
	const patchSession = (sessionId, changeRow) => hubModel.put("sessions", { id: sessionId, ...changeRow(hubModel.get("sessions", sessionId)) });
	const SESSION_ACTIONS = {
		message: ({ device: sessionId, text: saidText }) => patchSession(sessionId, (sessionRow) => ({ said: [...sessionRow.said, ["Rig owner", saidText]] })),
		pause: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "paused", pause: "held" })),
		resume: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "running", pause: "" })),
		stop: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "closed" })),
		join: ({ device: sessionId }) => patchSession(sessionId, (sessionRow) => ({ said: [...sessionRow.said, ["magic-coordinator", "I am here to assess this session and to unblock it."]] })),
		kill: ({ device: sessionId }) => { for (const questionRow of hubModel.all("questions").filter((openRow) => openRow.device === sessionId)) { hubModel.drop("questions", questionRow.id); } return SESSION_ACTIONS.stop({ device: sessionId }); },
		restart: ({ run: runId }) => { hubModel.put("runs", { ...hubModel.get("runs", runId), id: `${Date.now()}`, runState: "starting", state: "starting", started: Date.now() / 1000, ended: "" }); },
		control: ({ device: sessionId }) => { patchSession(sessionId, () => ({ control: "" })); return { outcome: "started" }; },
		launch: ({ member: pickedName, also: alsoNames, goal: goalText, name: sessionName, routine: routineId }) => {
			const memberName = pickedName || hubModel.get("routines", routineId)?.member;
			if (!memberName) { return { device: "" }; }
			const sessionId = `s${Date.now()}`;
			hubModel.put("sessions", { id: sessionId, name: sessionName || goalText || memberName, member: memberName, members: [memberName, ...alsoNames.split(",").filter(Boolean)].join(", "), note: "just started", state: "running", groups: ["g3"], steps: [["now", "Read the goal"]], said: [["Rig owner", goalText]] });
			return { device: sessionId };
		}
	};
	let projectList = SAMPLE_PROJECTS;
	const settleProject = (projectName, stateName) => { projectList = projectList.map((projectRow) => projectRow.project === projectName ? { ...projectRow, state: stateName } : projectRow); };
	const startedServices = new Set();
	const WIRE_COMMANDS = {
		"account-save": () => {},
		"project-read": ({ project: projectName }) => projectName ? projectList.find(({ project: knownName }) => knownName === projectName) : { items: projectList },
		"product-read": ({ group: groupId }) => {
			const ownRows = (setName) => hubModel.all(setName).filter((modelRow) => modelRow.groups?.includes(groupId)), siteKey = groupId === "g1" ? "FARM" : "WEB";
			return { summary: groupId === "g1" ? "Builds and installs every machine of the farm." : "The public pages and the library they are drawn with.", projects: groupId === "g1" ? ["farm/images", "farm/hosts"] : ["web/ui-library"],
				tracker: [{ key: siteKey, address: `https://tracker.example.org/browse/${siteKey}` }], wiki: [{ key: `${siteKey}DOC`, address: `https://wiki.example.org/wiki/spaces/${siteKey}DOC` }],
				counts: { dispatch: [...Map.groupBy(ownRows("board"), ({ state: stateName }) => stateName)].map(([stateName, stateRows]) => ({ state: stateName, count: stateRows.length })), sessions: ownRows("sessions").length, stuck: ownRows("stuck").length } };
		},
		"project-approve": ({ project: projectName }) => { settleProject(projectName, "approved"); hubModel.drop("questions", `project:${projectName.replace("/", ":")}`); },
		"project-drop": ({ project: projectName }) => settleProject(projectName, "waiting"),
		"execute-action": (actionValues) => SESSION_ACTIONS[actionValues.action](actionValues),
		"create-group": ({ name: groupName }) => {
			if (hubModel.all("groups").some((groupRow) => groupRow.name === groupName)) { throw Object.assign(new Error("refused"), { fields: { name: "There is a workspace of this name already." } }); }
			hubModel.put("groups", { id: `g${Date.now()}`, name: groupName, mine: true });
		},
		"leave-group": ({ group: groupId }) => hubModel.drop("groups", groupId),
		"link-device": ({ device: sessionId, group: groupId }) => patchSession(sessionId, (sessionRow) => ({ groups: [...new Set([...sessionRow.groups, groupId])] })),
		"unlink-device": ({ device: sessionId }) => hubModel.drop("sessions", sessionId),
		"person-grants": ({ id: personId }) => ({ id: personId, name: hubModel.get("people", personId).name, grants: hubModel.get("people", personId).grants ?? [] }),
		"person-grant-drop": ({ id: personId, tool: toolName, target: targetName }) => { hubModel.put("people", { id: personId, grants: hubModel.get("people", personId).grants.filter((heldGrant) => heldGrant.tool !== toolName || heldGrant.target !== targetName) }); },
		"task-stop": ({ task: taskId }) => { hubModel.put("tasks", { id: taskId, state: "stopped" }); },
		"deploy-start": ({ name: projectName }) => { const taskId = `t${Date.now()}`; hubModel.put("tasks", { id: taskId, name: projectName, line: "deploy", note: "Rig owner", state: "running", log: ["Started."] }); return { task: taskId }; },
		"deploy-sync": () => {},
		"deploy-setting-set": () => {},
		"routing-apply": ({ name: routerName }) => { const taskId = `t${Date.now()}`; hubModel.put("tasks", { id: taskId, name: routerName, line: "deploy", note: "Rig owner", state: "running", log: ["Started."] }); return { task: taskId }; },
		"deploy-host-check": ({ name: hostName }) => ({ state: hostName.startsWith("web-1") ? "reached" : "unknown", at: Date.now() / 1000, reached: hostName.startsWith("web-1") ? Date.now() / 1000 : hubModel.get("hosts", hostName)?.reached }),
		"build-start": ({ way: wayName }) => { const taskId = `t${Date.now()}`; hubModel.put("tasks", { id: taskId, name: { ingest: "Ingest the source", index: "Make the source index anew", distro: "Build everything" }[wayName], line: "build", note: "Rig owner", state: "running", log: ["Started."] }); return { task: taskId }; },
		"service-start": ({ service: serviceName }) => { startedServices.add(serviceName); return { service: serviceName, state: "started" }; },
		"schedule-flag": ({ flag: flagName, member: memberName, act: actName, until: untilTime }) => {
			const nowRow = hubModel.get("schedule", "now"), otherRows = hubModel.all("schedule").filter((scheduleRow) => scheduleRow.id !== `${flagName}:${memberName}`);
			memberName ? hubModel.fill("schedule", [...otherRows, ...(actName === "set" ? [{ id: `${flagName}:${memberName}`, name: memberName, flag: flagName, by: "Rig owner", until: untilTime }] : [])])
				: hubModel.put("schedule", { id: "now", flags: nowRow.flags.map((flagRow) => flagRow.name === flagName ? { ...flagRow, holds: actName === "set", by: "Rig owner", until: untilTime } : flagRow) });
		},
		"schedule-times": ({ start: workStart, until: workUntil, days: daysText, weekend: weekendText }) => {
			const nowRow = hubModel.get("schedule", "now"), weekendDays = weekendText.split(","), workDays = nowRow.week.map(({ day: dayName }) => dayName).filter((dayName) => daysText === "workdays" ? !weekendDays.includes(dayName) : daysText.split(",").includes(dayName));
			const isWorkHour = (hourNumber) => hourNumber >= Number(workStart.slice(0, 2)) && hourNumber < Math.ceil(Number(workUntil.slice(0, 2)) + Number(workUntil.slice(3)) / 60);
			hubModel.put("schedule", { id: "now", plan: { start: workStart, until: workUntil, days: workDays, weekend: weekendDays }, week: nowRow.week.map(({ day: dayName, hours: hourCells }) => ({ day: dayName, hours: hourCells.map((_, hourNumber) => workDays.includes(dayName) && isWorkHour(hourNumber) ? "worktime" : "") })) });
		},
		"subsystem-run": ({ name: subsystemName, act: actName }) => { const taskId = `t${Date.now()}`; hubModel.put("tasks", { id: taskId, name: `${actName[0].toUpperCase()}${actName.slice(1)} ${subsystemName}`, line: "deploy", note: "Rig owner", state: "running", log: ["Started."] }); return { task: taskId }; },
		"account-keys": () => ({ keys: [
			{ id: "owner-laptop", name: "Laptop", state: "active", fingerprint: "SHA256:7dGq0fV3mXyT1uKc", isUsed: true }, { id: "owner-old-phone", name: "Old phone", state: "revoked", fingerprint: "SHA256:Qb9rL2sWnE8aZp4H", isUsed: false }] }),
		"group-invite-member": () => {},
		"dispatch-ask": () => {},
		"question-dismiss": ({ question: questionId }) => hubModel.drop("questions", questionId),
		"question-pass": ({ question: questionId }) => hubModel.drop("questions", questionId),
		"ask-seen": () => {},
		"question-ask": ({ text: askText }) => { hubModel.put("asks", { id: `ask-${Date.now()}`, kind: "question", name: askText.trim().split("\n")[0].slice(0, 80), text: askText, asked: new Date().toISOString(), askState: "open", answer: "", answered: "", by: "" }); },
		"try-link": () => {},
		"kill-plan": ({ device: sessionId }) => ({ id: sessionId, records: 1, runs: WIRE_COMMANDS["stop-plan"]({ device: sessionId }).runs.map(({ run, member }) => ({ run, member, stays: false })), questions: hubModel.all("questions").filter((openRow) => openRow.device === sessionId).map((openRow) => ({ id: openRow.id, member: hubModel.get("sessions", sessionId).member, stays: false })) }),
		"stop-plan": ({ device: sessionId }) => ({ id: sessionId, runs: hubModel.all("runs").filter((runRow) => runRow.device === sessionId && (runRow.runState === "going" || runRow.runState === "starting"))
			.map((runRow) => ({ run: runRow.id, member: runRow.name, routine: runRow.note, started: runRow.started, state: hubModel.get("sessions", sessionId).state === "waiting" ? "waiting" : "working" })) })
	};
	let rigRows = SAMPLE_ROWS, rigPerson = SAMPLE_PERSONS[isVisitor ? "guest" : "owner"], heldRole = null, sessionGroups = new Map(), tellSession = null;
	const isReached = (tierName) => TIER_NAMES.indexOf(tierName) <= TIER_NAMES.indexOf(heldRole.tier);
	const isShown = (setName, modelRow) => {
		const rowGroups = setName === "groups" ? [modelRow.id] : modelRow.groups ?? sessionGroups.get(modelRow.device);
		return heldRole !== null && isReached(modelRow.tier ?? SET_TIERS[setName] ?? "tier-contact") && (!heldRole.groups.length || !rowGroups || rowGroups.includes(heldRole.groups[0]));
	};
	/** The page gets the rows of the role alone. What was changed in the role before stays with the rig. */
	const enterRole = (roleId, nextPerson = rigPerson) => {
		rigRows = Object.fromEntries(Object.entries(rigRows).map(([setName, knownRows]) => {
			const heldRows = new Map(hubModel.all(setName).filter((modelRow) => !modelRow.part).map((modelRow) => [modelRow.id, modelRow]));
			const keptRows = knownRows.filter((knownRow) => !isShown(setName, knownRow) || heldRows.has(knownRow.id)).map((knownRow) => heldRows.get(knownRow.id) ?? knownRow);
			keptRows.forEach((keptRow) => heldRows.delete(keptRow.id));
			return [setName, [...keptRows, ...heldRows.values()]];
		}));
		sessionGroups = new Map(rigRows.sessions.map((sessionRow) => [sessionRow.id, sessionRow.groups]));
		rigPerson = nextPerson;
		const roleRows = [[rigPerson.type, "*", ""], ...rigPerson.type === "tier-owner" ? [["tier-client", "product-g1", "Farm", "g1"], ["tier-contact", "product-g2", "Web services", "g2"]] : []].map(([tierName, scopeName, roleTitle, ...groupIds]) => ({ id: `${tierName}:${scopeName}`, keyword: tierName, tier: tierName, title: roleTitle, groups: groupIds }));
		heldRole = roleRows.find((roleRow) => roleRow.id === roleId) ?? roleRows[0];
		for (const [setName, knownRows] of Object.entries(rigRows)) { hubModel.fill(setName, knownRows.filter((knownRow) => isShown(setName, knownRow))); }
		const [listNames, offeredWords] = [TIER_LISTS, TIER_OFFERS].map((tierNames) => Object.entries(tierNames).flatMap(([tierName, namedWords]) => isReached(tierName) ? namedWords : []));
		tellSession({ ...rigPerson, type: heldRole.tier, role: heldRole.id, roles: roleRows, lists: listNames, offers: offeredWords });
	};
	return {
		isLive: false,
		open({ onConnect, onSession }) { onConnect(); tellSession = onSession; enterRole(readRole()); },
		actAs: async (roleId) => enterRole(roleId),
		askedRole: null,
		/** The setup outlives a page here, as it does on a rig. */
		readSetup: async () => isVisitor ? null : JSON.parse(localStorage.getItem("sample.setup") ?? "{}"),
		async saveSetup(newSetup) { localStorage.setItem("sample.setup", JSON.stringify(newSetup)); },
		async search() { return null; },
		async questionWords() { return []; },
		async searchTalk() { return null; },
		async searchOutside() { return []; },
		readOutside: async (sourceName, documentId) => hubModel.get(sourceName, documentId),
		readSites: async () => ({ jira: "https://acme.example.org", confluence: "https://acme.example.org" }),
		readPicture: async () => "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAABaCAIAAACe4euXAAABCklEQVR42u3SQQkAIBREwZ/PUqayluDBuwUMsMrAC7AsU3Nt6Vq5QHAIDsEhOASH4BAcgkNwCA4JDsEhOASH4BAcgiOj1kdCcMABBxxwwAEHHHDAAQcccMABBxxwwAEHHHDAAQcccMABBxxwwAEHHHDAAQcccMABBxxwwAEHHHDAAQcccMABBxxwwAEHHD/hCNkMBxxwwAEHHHDAAQcccMABBxxwwAEHHHDAAQcccMABBxxwwAFHDg5Hw+Fom+GwGQ6b4bAZDjjggAMOOOCAAw5Hw+FoOBwNh6NthsNmOGyGw2Y44IADDjjggMPRcDgaDkfD4Wib4bAZDpvhsBkOOOCAAw444HD0y5sPD0B61xaucW4AAAAASUVORK5CYII=",
		async board() {
			const stateCounts = {};
			for (const { state: itemState } of hubModel.all("board")) { stateCounts[itemState] = (stateCounts[itemState] ?? 0) + 1; }
			return { counts: stateCounts, more: false, rows: hubModel.all("board") };
		},
		async stuck() {
			const kindCounts = {};
			for (const { kind: stuckKind } of hubModel.all("stuck")) { kindCounts[stuckKind] = (kindCounts[stuckKind] ?? 0) + 1; }
			return { counts: kindCounts, more: false, rows: hubModel.all("stuck") };
		},
		async runs() { return { more: false, rows: hubModel.all("runs") }; },
		async closed() { return { more: false, rows: hubModel.all("closed") }; },
		async asks() { return { more: false, rows: hubModel.all("asks").toSorted((oneAsk, otherAsk) => momentDate(otherAsk.asked) - momentDate(oneAsk.asked)) }; },
		manuals: async () => hubModel.all("manuals"),
		readManual: async ({ text: manualText }) => manualText,
		plans: async () => hubModel.all("plans"),
		readPlan: async (planName) => hubModel.get("plans", planName).text,
		routines: async () => hubModel.all("routines"),
		readMember: async (memberId) => ({ state: "active", ...SAMPLE_MEMBERS[hubModel.get("people", memberId).name] }),
		readMemberFile: async (memberId, fileName) => `# ${fileName}\n\nWhat ${hubModel.get("people", memberId).name} reads before its work.\n`,
		readRoutine: async (routineName) => hubModel.get("routines", routineName),
		panels: async () => SAMPLE_PANELS.map((panelRow) => panelRow.name === "services" ? { ...panelRow, figures: panelRow.figures.map((figureData) => startedServices.has(figureData.name) ? { ...figureData, value: "runs", level: "ok" } : figureData) } : panelRow),
		readChart: async ({ chart: chartName, askedFor }) => sampleChart(chartName, askedFor),
		places: async () => hubModel.all("places"),
		readPlace: async (placeName) => {
			const { name: placeLabel, note: placePath, isHere } = hubModel.get("places", placeName);
			return { label: placeLabel, path: placePath, ceiling: "read-write", state: "present", isHere, facts: [], stands: [{ kind: "console", name: "FarmConsole.sh", path: `${placePath}/FarmConsole.sh` }], members: [], commands: [{ name: "Build the farm", package: "farm/hosts", runs: "output" }] };
		},
		schedule: async () => hubModel.all("schedule"),
		subsystems: async () => ({ isMissing: false, rows: hubModel.all("subsystems") }),
		readSubsystem: async (subsystemName) => ({ repository: `git@example.org:tools/${subsystemName}.git`, text: `# ${subsystemName}\n\nWhat it is for, and how to use it.` }),
		deploys: async () => ({ rows: hubModel.all("deploys"), hosts: hubModel.all("hosts") }),
		routing: async () => hubModel.all("routing"),
		readRouting: async (routerName) => { const { host: hostName, appliedAt } = hubModel.get("routing", routerName.replace("/", ":")); return { routers: [{ name: routerName, host: hostName, file: "tools/net/net-structure.json", at: appliedAt }], plan: "00aa11", changes: appliedAt ? [{ change: "removed", section: "targets", name: "old.example.org", fields: "" }, { change: "added", section: "servers", name: "web-3", fields: "" }, { change: "changed", section: "targets", name: "shop.example.org", fields: "dns target" }] : [], entries: [...["web-1", "web-2", "web-3"].map((entryName) => ({ section: "servers", name: entryName })), ...["mail.example.org", "shop.example.org"].map((entryName) => ({ section: "targets", name: entryName }))] }; },
		readDeploy: async (projectName) => ({ name: projectName, plan: "11-22", compare: "changed", requires: [{ name: "tools-base" }], changes: [{ change: "added", kind: "folder", what: `folder data/site -> /usr/local/www (from ${projectName})` }], files: Array.from({ length: 13 }, (_, fileIndex) => ({ change: fileIndex ? "changed" : "added", path: `data/site/page-${fileIndex + 1}.html` })), uningested: [{ file: "data/site/page-1.html" }], ...projectName === "tools/site" && { faults: [{ host: "web-2.example.org:22", step: "host/site.txt", reason: "no space left on the disk" }] }, commit: "changed", isCheckout: true, uncommitted: [{ change: "added", path: "data/site/page-1.html" }, { change: "changed", path: "data/site/page-2.html" }], keys: Array.from({ length: hubModel.get("deploys", projectName.replace("/", ":")).targetCount }, (_, hostIndex) => ({ target: `web-${hostIndex + 1}.example.org:22`, state: "found", where: "" })), hosts: Array.from({ length: hubModel.get("deploys", projectName.replace("/", ":")).targetCount }, (_, hostIndex) => ({ target: `web-${hostIndex + 1}.example.org:22` })), folders: [{ folder: "data/site", place: "/usr/local/www", by: projectName }], steps: [{ script: "host/base.txt", by: "tools/base" }, { script: "host/site.txt", by: projectName }], settings: [{ name: "SITE_NAME", does: "create", by: "tools/base", isFree: true }, { name: "SITE_LANGUAGE", does: "define", by: projectName, isFree: true }, { name: "SITE_KEY", does: "import", by: projectName }], settingFile: "11-22", scripts: [{ kind: "full", made: Date.now() / 1000 - 7200 }], runs: [{ task: "t2", way: "files", state: "failed", at: Date.now() / 1000 - 7100, by: "Rig owner" }, { task: "t0", way: "full", state: "done", at: Date.now() / 1000 - 90000, by: "Rig owner" }] }),
		searchHelp: async () => ({ more: false, rows: hubModel.all("helps") }),
		readHelp: async (commandName) => hubModel.get("helps", commandName).text,
		openItem: async (itemId) => ({ text: `# ${hubModel.get("board", itemId).title}\n\nWhat is to be done, and when it is done:\n\n- [x] the list of hosts\n- [ ] one run on \`web-1\`\n\n> A run that fails changes nothing.\n`, more: false }),
		parts: async () => SAMPLE_PARTS,
		async callPart(partId, callName, callValues) {
			const samplePart = SAMPLE_PARTS.find(({ id: knownId }) => knownId === partId);
			return { [{ [samplePart.inbox]: "entries", [samplePart.directory]: "nodes" }[callName] ?? "blocks"]: samplePart.answers[callName](callValues) };
		},
		async readTasks() {},
		hasOlderTasks: false,
		async openTask() {},
		closeTask() {},
		async openSession() {},
		closeSession() {},
		retry() {},
		/** A sign-in of its own, where any code and password will do. */
		signInSteps: {
			ways: { "mail-code": (emailAddress) => ["confirm", { email: emailAddress }] },
			confirm: { "take-code": () => ["new-code"], back: () => ["ways"] },
			"new-code": { back: () => ["confirm"] }
		},
		signIn: async (wayWord) => enterRole("", SAMPLE_PERSONS[wayWord]),
		async signOut() {},
		async send(commandName, commandValues) { return WIRE_COMMANDS[commandName](commandValues) ?? {}; }
	};
}
