// The rig of the service, over the transport library. It keeps the lists as the wire has them, and gives the portal its own collections.
import { BrowserKey, ConnectionGuide, FrameError, FrameTransport, KeptValues, MessageRouter, Passkey, PersonSession, ServiceLists, signInSteps } from "./mpa261/mpa.js";
import { momentDate } from "./mlt261/index.js";

/** The last lines of an output that stay in the page. */
const OUTPUT_KEPT = 2000;
/** The piece of a found text a row shows, on one line: from the whole word a little before the first word looked for. */
const pieceAround = (foundText, searchWords) => {
	const lowText = foundText.toLowerCase();
	const shownFrom = Math.max((searchWords.map((searchWord) => lowText.indexOf(searchWord.toLowerCase())).find((wordStart) => wordStart >= 0) ?? 0) - 40, 0);
	const shownText = foundText.slice(shownFrom, shownFrom + 140).replace(/\s+/g, " ");
	return shownFrom > 0 ? shownText.replace(/^(?:\S{0,39}\s)?/, "… ") : shownText;
};

/** A help as Markdown: its headings stay, and what is set out in lines, by tabs or as syntax, keeps them. */
const helpMarkdown = (helpText) => helpText.split(/^(#{1,6}\s.*)$/m).map((helpPiece, pieceIndex) => pieceIndex % 2 || !/^(?:\t|📘 syntax: )/m.test(helpPiece) || /^\s*```/m.test(helpPiece) ? helpPiece : `\n~~~~~~\n${helpPiece.replace(/^\t{1,2}/gm, "").replace(/^\n+|\s+$/g, "")}\n~~~~~~\n`).join("");

/** `readRole` gives the role a session starts in. The service holds it from then on, and `act-as` alone changes it. */
export function createLiveRig(hubModel, apiAddress, readRole) {
	const frameTransport = new FrameTransport({ url: apiAddress, readRole });
	// a look as another person is still the session of the one who looks
	const personSession = new PersonSession({ transport: frameTransport, channelName: "portal.session", readAccount: ({ user: signedUser }) => (signedUser.looker ?? signedUser).account });
	const wireLists = new ServiceLists({ groups: {}, members: { rowName: "member", keyNames: ["group", "account"] }, links: { rowName: "link", keyNames: ["group", "device"] }, status: { rowMessage: "notify-status", keyNames: ["device"] }, inbox: {}, notices: {} });
	/** What an opened session holds, asked for it alone: device to its frame. One that is not listed has its head from there too. */
	const openedSessions = new Map();
	/** The person and the role that the sessions were opened for. */
	let openedFor = "";
	/** The page could not start with what the service sent, so a retry asks for it anew. */
	let isRefusedStart = false;
	const openSession = async (sessionId) => {
		const isListed = wireLists.all("links").some((linkRow) => linkRow.device === sessionId), sessionAnswer = isListed ? frameTransport.ask("try-manage", { device: sessionId }) : frameTransport.ask("session-open", { id: sessionId });
		// a refused one has nothing to show, and is not being read any more
		isListed && !openedSessions.has(sessionId) && sessionAnswer.catch(() => { openedSessions.set(sessionId, { isListed }); fillModel(); });
		openedSessions.set(sessionId, { ...(await sessionAnswer).arguments, isListed });
		fillModel();
	};
	/** The tasks read so far by their ID, the one that older ones are asked by, and the person they were read for: none where they are not offered. */
	const wireTasks = new Map();
	let olderThan = null, taskReader = null;
	/** The task on screen, or the last one that was: its last lines, the number of those left out before them, and the position after them. */
	let openedTask = null;
	/** The addresses of the page, so that a sign-in that leaves it comes back to the one that was asked for. */
	let ownAddresses = null;
	const outputOf = (taskId) => {
		if (openedTask?.id !== taskId) { return { log: [], logStart: 0 }; }
		const { lines: outputLines, start: logStart } = openedTask;
		return { log: outputLines.at(-1) === "" ? outputLines.slice(0, -1) : outputLines, logStart };
	};
	// a task that waits is `queued` here, as `waiting` is said of what waits for a person
	const shownState = (taskState) => taskState === "waiting" ? "queued" : taskState;
	const takeTasks = ({ lines: lineRows, tasks: taskRows, gone: goneIds = [] }) => {
		taskRows.forEach((taskData) => wireTasks.set(taskData.id, taskData));
		goneIds.forEach((taskId) => wireTasks.delete(taskId));
		hubModel.fill("taskLines", lineRows.map(({ name: lineName, way: lineWay }) => ({ id: lineName, way: lineWay })));
		// the newest first
		hubModel.fill("tasks", [...wireTasks.values()].sort((oneTask, otherTask) => (oneTask.asked > otherTask.asked ? -1 : 1)).map((taskData) => ({
			id: taskData.id, line: taskData.line, action: taskData.action, name: taskData.name ?? taskData.action ?? taskData.id, state: shownState(taskData.state),
			note: [taskData.by ?? taskData.account ?? taskData.trigger, taskData.reason].filter(Boolean).join(", "), exitStatus: taskData.reason ? undefined : taskData.status, ...outputOf(taskData.id)
		})));
	};
	/** Takes the piece that follows what is here. One of another task, or for another position, is dropped. */
	const takeOutput = ({ task: taskId, position: startPosition, text: pieceText, next: nextPosition, isMore: hasMore }) => {
		if (openedTask?.id !== taskId || openedTask.next !== startPosition) { return; }
		const [lineEnd, ...newLines] = pieceText.split("\n"), allLines = [...openedTask.lines.slice(0, -1), openedTask.lines.at(-1) + lineEnd, ...newLines], leftOut = Math.max(allLines.length - OUTPUT_KEPT - 1, 0);
		openedTask = { ...openedTask, next: nextPosition, isMore: hasMore, lines: allLines.slice(leftOut), start: openedTask.start + leftOut };
		wireTasks.has(taskId) && hubModel.put("tasks", { id: taskId, ...outputOf(taskId) });
	};
	/** The service pushes the pieces that follow, until another task is asked for. */
	const followTask = async () => takeOutput((await frameTransport.ask("task-output", { task: openedTask.id, position: openedTask.next })).arguments);
	/** Each fill compares, so only the records that differ are drawn again. */
	const nameOf = (accountName) => wireLists.all("members").find((memberRow) => memberRow.account === accountName)?.name ?? accountName;
	const fillModel = () => {
		const gatherRows = (wireRows, keyName) => { const rowsByKey = new Map(); for (const wireRow of wireRows) { rowsByKey.has(wireRow[keyName]) ? rowsByKey.get(wireRow[keyName]).push(wireRow) : rowsByKey.set(wireRow[keyName], [wireRow]); } return [...rowsByKey.values()]; };
		const statusRows = new Map(wireLists.all("status").map((statusRow) => [statusRow.device, statusRow]));
		hubModel.fill("notices", wireLists.all("notices"));
		hubModel.fill("groups", wireLists.all("groups"));
		hubModel.fill("people", gatherRows(wireLists.all("members"), "account").map((personRows) => ({ ...personRows[0], id: personRows[0].account, role: personRows[0].kind, note: personRows[0].tier || personRows[0].kind, state: personRows[0].note === "suspended" ? "suspended" : "", groups: personRows.map((wireRow) => wireRow.group).filter(Boolean), tiers: Object.fromEntries(personRows.map((wireRow) => [wireRow.group, wireRow.tier])) })));
		hubModel.fill("sessions", gatherRows(wireLists.all("links"), "device").map((linkRows) => {
			const statusRow = statusRows.get(linkRows[0].device) || {}, openedFrame = openedSessions.get(linkRows[0].device);
			return { ...linkRows[0], ...statusRow, id: linkRows[0].device, note: statusRow.chapter || statusRow.started, groups: linkRows.map((wireRow) => wireRow.group).filter(Boolean), isUnread: !openedFrame, steps: openedFrame?.steps, said: openedFrame?.said };
		}));
		hubModel.fill("opened", [...openedSessions].filter(([, openedFrame]) => !openedFrame.isListed).map(([sessionId, { name: sessionName, state: stateWord, started: startedText, members: memberNames, steps: stepRows, said: saidRows }]) => ({ id: sessionId, name: sessionName || sessionId, member: memberNames, state: stateWord, started: startedText, steps: stepRows, said: saidRows })));
		const ownQuestions = wireLists.all("inbox").map((questionRow) => ({ ...questionRow, since: momentDate(questionRow.since ?? "").getTime() / 1000 || 0, asked: questionRow.since, text: questionRow.text ?? questionRow.name, state: questionRow.id.startsWith("review:") ? "awaiting-review" : "waiting", ...questionRow.kind === "person-request" && { requestState: questionRow.state, isOwn: questionRow.note === questionRow.account, name: nameOf(questionRow.name), note: nameOf(questionRow.note) }, ...questionRow.kind === "project" && { note: "", noteKey: `s-project-${questionRow.note}`, text: "" } }));
		hubModel.fill("questions", [...ownQuestions, ...hubModel.all("questions").filter((questionRow) => questionRow.part)].sort((oneQuestion, otherQuestion) => oneQuestion.since - otherQuestion.since));
	};
	wireLists.addEventListener("change", ({ detail: takenMessage }) => {
		fillModel();
		takenMessage?.command === "notify-status" && openedSessions.has(takenMessage.arguments.device) && openSession(takenMessage.arguments.device).catch(() => {});
	});
	return {
		isLive: true,
		open({ plane, addressBook, isOccupied, onConnect, onSession, onAccount, onAsks, onOldLists, openScreen }) {
			ownAddresses = addressBook;
			frameTransport.addEventListener("session", ({ detail: sessionData }) => {
				const { links: linkRows, user: signedUser } = sessionData, listedIds = new Set(linkRows.map((linkRow) => linkRow.device)), isSameViewer = openedFor === (openedFor = [signedUser.account, signedUser.type, signedUser.role].join());
				for (const [sessionId, { isListed }] of openedSessions) { !listedIds.has(sessionId) && (isListed || !isSameViewer) && openedSessions.delete(sessionId); }
				wireLists.load(sessionData);
				// where they are old, the service says so after them
				onOldLists("");
				for (const sessionId of openedSessions.keys()) { listedIds.has(sessionId) && openSession(sessionId).catch(() => {}); }
				openedTask?.isShown && signedUser.offers.includes("task-output") && followTask().catch(() => {});
				isRefusedStart = false;
				// a deploy may bring the page before its service: the connection drops as that one starts, and the page goes on
				try { onSession(signedUser); } catch (startError) { isRefusedStart = true; console.error(startError); plane.openState("update"); }
			});
			const messageRouter = new MessageRouter({ transport: frameTransport, serviceLists: wireLists, openScreen });
			messageRouter.onMessage("notify-user", ({ user: signedUser }) => onSession(signedUser));
			messageRouter.onMessage("notify-tasks", (changedTasks) => taskReader && takeTasks(changedTasks));
			messageRouter.onMessage("notify-ask-seen", ({ ask: askId }) => hubModel.get("asks", askId) && hubModel.put("asks", { id: askId, isSeen: true }));
			messageRouter.onMessage("notify-asks", onAsks);
			// the service goes on with the last lists it could read
			messageRouter.onMessage("notify-error", ({ message: faultMatter, detail: faultText }) => faultMatter === "model" && onOldLists(faultText === "read again" ? "" : faultText));
			frameTransport.addEventListener("account", ({ detail: accountFrame }) => {
				// nothing of the person who leaves stays for the next one
				openedSessions.clear();
				wireLists.load({});
				wireTasks.clear(); olderThan = null; taskReader = null; openedTask = null;
				hubModel.load({});
				onAccount(accountFrame);
			});
			new ConnectionGuide({ transport: frameTransport, plane, isOccupied, onConnect });
			frameTransport.open();
		},
		/** The answer is the whole set of that role, taken as that of a start. */
		actAs: (roleId) => personSession.actAs(roleId),
		get askedRole() { return personSession.askedRole; },
		/** The board items of one state this person may see, and the number of each state. */
		async board(wantedState, afterItem) {
			const { counts: stateCounts, items: boardItems, more: hasMore } = (await frameTransport.ask("dispatch-read", { state: wantedState, after: afterItem })).arguments;
			return { counts: stateCounts, more: hasMore, rows: boardItems.map((boardItem) => ({ ...boardItem, name: boardItem.title, note: boardItem.waits || boardItem.date, member: boardItem.owner, groups: boardItem.products ? boardItem.products.split(",").map((productId) => `product:${productId}`) : undefined })) };
		},
		openItem: async (itemId) => (await frameTransport.ask("dispatch-open", { item: itemId })).arguments,
		/** What does not move, in the order of the service, and the number of each kind. */
		async stuck() {
			const { counts: kindCounts, items: stuckItems, more: hasMore } = (await frameTransport.ask("stuck-read")).arguments;
			return { counts: kindCounts, more: hasMore, rows: stuckItems.map(({ kind: stuckKind, id: sourceId, name: stuckName, state: stuckState, since: stuckSince, waits: waitsFor, holds: heldCount, products: productList, device: sessionId, run: runId }) => ({
				id: `${stuckKind}:${sourceId}`, kind: stuckKind, source: sourceId, name: stuckName, member: stuckKind === "run" ? stuckState : waitsFor, state: stuckKind === "session" ? stuckState : stuckKind === "run" ? "failed" : "",
				since: stuckSince, holds: heldCount, device: sessionId, run: runId, groups: productList ? productList.split(",").map((productId) => `product:${productId}`) : undefined })) };
		},
		/** The runs of one state, or with none those that failed lately, after the run `afterRun`. */
		async runs(wantedState, afterRun) {
			const { items: runItems, more: hasMore, unnamed: unnamedCount } = (await frameTransport.ask("runs-read", { state: wantedState, after: afterRun })).arguments;
			return { more: hasMore, unnamed: unnamedCount, rows: runItems.map(({ run: runId, id: sessionId, member: memberName, routine: routineName, state: runState, started: startedAt, ended: endedAt }) => ({
				id: runId, name: memberName, note: routineName, device: sessionId, runState, state: { going: "running", open: "unclosed" }[runState] ?? runState, started: startedAt, ended: endedAt })) };
		},
		/** The closed sessions of one page, the newest first. */
		async closed(pageNumber) {
			const { items: closedItems, more: hasMore } = (await frameTransport.ask("closed-read", { page: pageNumber })).arguments;
			return { more: hasMore, rows: closedItems.map(({ member: memberName, routine: routineName, ...closedData }) => ({ ...closedData, name: memberName, note: routineName })) };
		},
		/** What this person asked, newest first, after the ask `afterAsk`. The first page has also what they asked for that admins decide, each with its `outcome`. */
		async asks(afterAsk) {
			const { items: askItems, more: hasMore, requests: ownRequests = [] } = (await frameTransport.ask("asks-read", { after: afterAsk })).arguments;
			return { more: hasMore, rows: [...askItems, ...ownRequests].map(({ title: askTitle, state: askState, ...askData }) => ({ ...askData, name: askData.kind === "person" ? nameOf(askTitle) : askTitle, askState })) };
		},
		/** The manuals of these kinds, as rows of the portal. */
		manuals: async (kindNames) => (await Promise.all(kindNames.map((kindName) => frameTransport.ask("manual-list", { kind: kindName })))).flatMap(({ arguments: { kind: manualKind, entries: foundEntries } }) => foundEntries.map(({ name: projectName, title: manualTitle }) => ({ id: `${manualKind}:${projectName}`.replaceAll("/", ":"), name: manualTitle || projectName, note: manualTitle && projectName, manualKind, project: projectName }))),
		readManual: async ({ manualKind, project: projectName }) => (await frameTransport.ask("manual-read", { kind: manualKind, name: projectName })).arguments.text,
		/** The epics and plans of the team, as rows of the portal. */
		plans: async () => (await frameTransport.ask("plan-list")).arguments.entries.map(({ name: planName, title: planTitle, kind: planKind, state: planState, done: doneCount, total: totalCount, points: openParts }) => ({ id: planName, name: planTitle || planName, note: planName, planKind, planState, doneCount, totalCount, openParts })),
		readPlan: async (planName) => (await frameTransport.ask("plan-read", { name: planName })).arguments.text,
		/** The routines of the team, as rows of the portal. */
		routines: async () => (await frameTransport.ask("routine-list")).arguments.entries.map(({ name: routineName, title: routineTitle, member: memberName, state: startState, together: isTogether, runsAt, reason: closedReason }) => ({ id: routineName, name: routineTitle || routineName, note: routineName, member: memberName, startState, isTogether, runsAt, reason: closedReason })),
		readMember: async (memberId) => (await frameTransport.ask("member-read", { name: memberId.replace("member:", "") })).arguments,
		readMemberFile: async (memberId, fileName) => (await frameTransport.ask("member-file-read", { name: memberId.replace("member:", ""), file: fileName })).arguments.text,
		readRoutine: async (routineName) => (await frameTransport.ask("routine-read", { name: routineName })).arguments,
		panels: async () => (await frameTransport.ask("dashboard-read")).arguments.panels,
		/** One chart after `{ chart, askedFor }`, as a panel that has it. */
		readChart: async (askedChart) => (await frameTransport.ask("chart-read", askedChart)).arguments.panels[0],
		/** The workspaces and folders the rig knows by name, as rows of the portal. */
		places: async () => (await frameTransport.ask("place-list")).arguments.entries.map(({ name: placeName, label: placeLabel, kind: placeKind, path: placePath, state: placeState, isHere, sessions: sessionCount }) => ({ id: placeName, name: placeLabel, note: placePath, placeKind, isAbsent: placeState === "absent", isHere, sessionCount })),
		readPlace: async (placeName) => (await frameTransport.ask("place-read", { name: placeName })).arguments,
		/** The projects that go to a host and those hosts, as rows of the portal, and whether the tooling that deploys is missing. The service of an older rig names no host. */
		async deploys() {
			const { entries: deployEntries, hosts: hostEntries = [], isMissing } = (await frameTransport.ask("deploy-list")).arguments;
			return { isMissing, rows: deployEntries.map(({ name: projectName, targets: targetCount, last: lastRun }) => ({ id: projectName.replaceAll("/", ":"), name: projectName, targetCount, ...lastRun && { state: shownState(lastRun.state), lastAt: lastRun.at } })), hosts: hostEntries.map(({ state: checkState, ...hostEntry }) => ({ ...hostEntry, id: hostEntry.name, checkState })) };
		},
		/** When the team works, as the row `now`, and a row for each member whose vacation or overtime holds. */
		async schedule() {
			const { away: awayRows, flags: flagRows, next: nextChange, ...scheduleFacts } = (await frameTransport.ask("schedule-read")).arguments, readAt = Date.now() / 1000;
			return [{ ...scheduleFacts, id: "now", flags: flagRows.map(({ left: secondsLeft, ...flagRow }) => ({ ...flagRow, until: secondsLeft && readAt + secondsLeft })), next: nextChange && { what: nextChange.what, at: readAt + nextChange.seconds } },
				...awayRows.map(({ member: memberName, flag: flagName, left: secondsLeft, by: setBy }) => ({ id: `${flagName}:${memberName}`, name: memberName, flag: flagName, by: setBy, until: secondsLeft && readAt + secondsLeft }))];
		},
		/** The subsystems of the tooling, as rows of the portal, and whether nothing there runs tasks, so that no act is offered. */
		async subsystems() {
			const { isMissing, entries: subsystemEntries } = (await frameTransport.ask("subsystem-list")).arguments;
			return { isMissing, rows: subsystemEntries.map(({ state: installState, ...subsystemEntry }) => ({ ...subsystemEntry, id: subsystemEntry.name, installState })) };
		},
		readSubsystem: async (subsystemName) => (await frameTransport.ask("subsystem-read", { name: subsystemName })).arguments,
		async readDeploy(projectName) {
			const { arguments: deployFacts } = await frameTransport.ask("deploy-read", { name: projectName });
			return { ...deployFacts, runs: deployFacts.runs.map((runRow) => ({ ...runRow, state: shownState(runRow.state) })) };
		},
		/** The routers, as rows of the portal, each with how many changes wait for it. */
		routing: async () => (await frameTransport.ask("routing-read")).arguments.routers.map(({ name: routerName, host: hostName, at: appliedAt, added: addedCount, changed: changedCount, removed: removedCount }) => ({ id: routerName.replaceAll("/", ":"), name: routerName, host: hostName, appliedAt, waitingCount: addedCount + changedCount + removedCount })),
		readRouting: async (routerName) => (await frameTransport.ask("routing-read", { name: routerName })).arguments,
		/** The commands of the tooling whose name or help holds these words, as rows of the portal. */
		async searchHelp(queryText) {
			const { entries: foundEntries, more: hasMore } = (await frameTransport.ask("help-search", { query: queryText })).arguments;
			return { more: hasMore, rows: foundEntries.map(({ name: commandName, project: projectName, summary: helpSummary }) => ({ id: commandName, name: commandName, note: projectName, member: helpSummary })) };
		},
		readHelp: async (commandName) => helpMarkdown((await frameTransport.ask("help-read", { name: commandName })).arguments.text),
		/** The setup of the rig with its stamp, or nothing where it is the one with `keptStamp`. */
		async readSetup(keptStamp) {
			const { stamp: setupStamp, setup: rigSetup } = (await frameTransport.ask("setup-read", { stamp: keptStamp })).arguments;
			return rigSetup && { ...rigSetup, stamp: setupStamp };
		},
		/** The parts that projects offer to this person, and one call of a part. */
		parts: async () => (await frameTransport.ask("parts-read")).arguments.parts,
		callPart: async (partId, callName, callValues) => (await frameTransport.ask("part-call", { part: partId, call: callName, values: callValues })).arguments,
		/** The documents the service finds for this person, as rows of the portal. A question it understood gives `answers`, the best first. */
		async search(queryText) {
			const { words: questionWords = [], entries: foundEntries, more: hasMore } = (await frameTransport.ask("knowledge-search", { query: queryText })).arguments;
			const searchWords = questionWords.length ? questionWords : queryText.trim().split(/\s+/);
			return { setName: questionWords.length ? "answers" : "documents", more: hasMore, rows: foundEntries.map((foundEntry) => ({ id: `${foundEntry.source}#${foundEntry.section}`.replaceAll("/", ":"), name: foundEntry.section || foundEntry.source.split("/").at(-1), note: foundEntry.source, member: pieceAround(foundEntry.snippet, searchWords), text: foundEntry.snippet })) };
		},
		/** Words to search by for a question, of the local model of the rig: none where it has no model. */
		async questionWords(queryText) { return (await frameTransport.ask("question-words", { query: queryText })).arguments.words; },
		/** What was said in the sessions of the rig, as rows of the portal, the newest first. */
		async searchTalk(queryText) {
			const { entries: foundEntries, more: hasMore } = (await frameTransport.ask("talk-search", { query: queryText })).arguments;
			return { setName: "talk", more: hasMore, rows: foundEntries.map((foundEntry) => ({ id: `${foundEntry.device}:${foundEntry.since}:${foundEntry.member}:${foundEntry.text.length}`.replaceAll("/", ":"), name: foundEntry.member, note: hubModel.get("sessions", foundEntry.device)?.name ?? foundEntry.device, member: pieceAround(foundEntry.text, queryText.trim().split(/\s+/)), device: foundEntry.device, since: Date.parse(foundEntry.since) / 1000, text: foundEntry.text })) };
		},
		/** What Jira or Confluence holds, as rows of the portal: none where the rig has no such source. */
		async searchOutside(sourceName, queryText) {
			const foundEntries = (await frameTransport.ask("outside-search", { source: sourceName, query: queryText })).arguments.entries;
			return foundEntries.filter((foundEntry) => foundEntry.link.startsWith("https://")).map((foundEntry) => ({ id: foundEntry.id, name: foundEntry.name, note: foundEntry.note, link: foundEntry.link }));
		},
		/** One task of Jira or one page of Confluence, with its text. */
		readOutside: async (sourceName, documentId) => (await frameTransport.ask("outside-read", { source: sourceName, id: documentId })).arguments,
		readSites: async () => (await frameTransport.ask("outside-sites")).arguments,
		readPicture: async (sourceName, documentId, pictureName) => (await frameTransport.ask("outside-picture", { source: sourceName, id: documentId, name: pictureName })).arguments.data,
		/** The tasks, where the service offers them. It pushes each change from then on. */
		async readTasks(signedUser) {
			if (!signedUser.offers.includes("tasks-read")) {
				wireTasks.clear(); olderThan = null; taskReader = null; openedTask = null;
				return takeTasks({ lines: [], tasks: [] });
			}
			taskReader = signedUser;
			// the one on screen may be older than the newest page
			const { arguments: foundTasks } = await frameTransport.ask("tasks-read", { ...openedTask?.isShown && { tasks: openedTask.id } });
			// the person may have changed meanwhile
			if (taskReader !== signedUser) { return undefined; }
			wireTasks.clear();
			olderThan = foundTasks.next;
			return takeTasks(foundTasks);
		},
		get hasOlderTasks() { return olderThan !== null; },
		async readOlderTasks() {
			const askedBefore = olderThan, { arguments: foundTasks } = await frameTransport.ask("tasks-read", { before: askedBefore });
			// read anew meanwhile, or asked twice
			if (olderThan !== askedBefore) { return; }
			olderThan = foundTasks.next;
			takeTasks(foundTasks);
		},
		/** A task opened again goes on from the position it had. */
		openTask(taskId) {
			openedTask = { ...(openedTask?.id === taskId ? openedTask : { id: taskId, lines: [""], start: 0, next: 0, isMore: true }), isShown: true };
			return followTask();
		},
		/** The piece of the output that follows, pushed to the screen of its task. */
		takeOutput,
		closeTask() {
			if (!openedTask) { return; }
			openedTask = { ...openedTask, isShown: false };
			// an ask that names no task ends the pushes, and is refused
			openedTask.isMore && frameTransport.ask("task-output").catch(() => {});
		},
		openSession,
		closeSession(sessionId) { openedSessions.delete(sessionId); fillModel(); },
		retry() { isRefusedStart && frameTransport.close(); frameTransport.open(); },
		browserKeyLine: async () => (await BrowserKey.load()).publicLine,
		/** The steps of the sign-in. A way with no key of this browser is an address of the service, which sends the browser on. */
		signInSteps: signInSteps({
			transport: frameTransport,
			keepTime: "week",
			openKey: async (wayName) => ({ key: () => BrowserKey.load(), passkey: async () => await Passkey.load() ?? await Passkey.create(location.hostname) })[wayName]?.() ?? null,
			async leaveFor(wayName) {
				// an installed app that leaves with no connection ends on the error page of the browser, so the service is asked first
				const aliveAnswer = await fetch(apiAddress, { cache: "no-store", headers: { "X-Portal-Wait": "0" }, signal: AbortSignal.timeout(10000) }).catch(() => null);
				if (!aliveAnswer || aliveAnswer.status >= 500) { throw new FrameError("sign-in", "offline", true); }
				ownAddresses.keep();
				new KeptValues("portal.", "visit").set("way", wayName);
				location.assign(`${apiAddress}/sign-in/${encodeURIComponent(wayName)}?keep=week`);
			}
		}),
		signOut: () => personSession.signOut(),
		send: async (commandName, commandValues) => (await frameTransport.ask(commandName, commandValues)).arguments
	};
}
