// The rig of the service, over the transport library. It keeps the lists as the wire has them, and gives the portal its own collections.
import { FRAME_DIALECT, BrowserKey, FrameError, FrameTransport, Passkey, signInWithKey } from "./mlt261-transport/index.js";
import { momentDate } from "./mlt261/index.js";

const LIST_OF_ROW = { member: ["members", "account"], link: ["links", "device"] };
/** The last lines of an output that stay in the page. */
const OUTPUT_KEPT = 2000;
/** The piece of a found text a row shows, on one line: from the whole word a little before the first word looked for. */
const pieceAround = (foundText, searchWords) => {
	const lowText = foundText.toLowerCase();
	const shownFrom = Math.max((searchWords.map((searchWord) => lowText.indexOf(searchWord.toLowerCase())).find((wordStart) => wordStart >= 0) ?? 0) - 40, 0);
	const shownText = foundText.slice(shownFrom, shownFrom + 140).replace(/\s+/g, " ");
	return shownFrom > 0 ? shownText.replace(/^(?:\S{0,39}\s)?/, "… ") : shownText;
};

/** `readRole` gives the role a session starts in. The service holds it from then on, and `act-as` alone changes it. */
export function createLiveRig(hubModel, apiAddress, readRole) {
	const frameTransport = new FrameTransport({ url: apiAddress, dialect: { writeRequest: (askedFrame) => FRAME_DIALECT.writeRequest(["restore-session", "sign-in-verify"].includes(askedFrame.command) ? { ...askedFrame, arguments: { ...askedFrame.arguments, role: readRole() } } : askedFrame) } });
	let wireLists = { groups: [], members: [], links: [], status: [], inbox: [], notices: [] };
	/** What an opened session holds, asked for it alone: device to its frame. One that is not listed has its head from there too. */
	const openedSessions = new Map();
	/** The person and the role that the sessions were opened for. */
	let openedFor = "";
	const openSession = async (sessionId) => {
		const isListed = wireLists.links.some((linkRow) => linkRow.device === sessionId), sessionAnswer = isListed ? frameTransport.ask("try-manage", { device: sessionId }) : frameTransport.ask("session-open", { id: sessionId });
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
	const outputOf = (taskId) => {
		if (openedTask?.id !== taskId) { return { log: [], logStart: 0 }; }
		const { lines: outputLines, start: logStart } = openedTask;
		return { log: outputLines.at(-1) === "" ? outputLines.slice(0, -1) : outputLines, logStart };
	};
	const takeTasks = ({ lines: lineRows, tasks: taskRows, gone: goneIds = [] }) => {
		taskRows.forEach((taskData) => wireTasks.set(taskData.id, taskData));
		goneIds.forEach((taskId) => wireTasks.delete(taskId));
		hubModel.fill("taskLines", lineRows.map(({ name: lineName, way: lineWay }) => ({ id: lineName, way: lineWay })));
		// the newest first; a task that waits is `queued` here, as `waiting` is said of what waits for a person
		hubModel.fill("tasks", [...wireTasks.values()].sort((oneTask, otherTask) => (oneTask.asked > otherTask.asked ? -1 : 1)).map((taskData) => ({
			id: taskData.id, line: taskData.line, action: taskData.action, name: taskData.name ?? taskData.action ?? taskData.id, state: taskData.state === "waiting" ? "queued" : taskData.state,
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
	const fillModel = () => {
		const gatherRows = (wireRows, keyName) => { const rowsByKey = new Map(); for (const wireRow of wireRows) { rowsByKey.has(wireRow[keyName]) ? rowsByKey.get(wireRow[keyName]).push(wireRow) : rowsByKey.set(wireRow[keyName], [wireRow]); } return [...rowsByKey.values()]; };
		const statusRows = new Map(wireLists.status.map((statusRow) => [statusRow.device, statusRow]));
		hubModel.fill("notices", wireLists.notices);
		hubModel.fill("groups", wireLists.groups);
		hubModel.fill("people", gatherRows(wireLists.members, "account").map((personRows) => ({ ...personRows[0], id: personRows[0].account, role: personRows[0].kind, note: personRows[0].tier || personRows[0].kind, state: personRows[0].note === "suspended" ? "suspended" : "", groups: personRows.map((wireRow) => wireRow.group).filter(Boolean), tiers: Object.fromEntries(personRows.map((wireRow) => [wireRow.group, wireRow.tier])) })));
		hubModel.fill("sessions", gatherRows(wireLists.links, "device").map((linkRows) => {
			const statusRow = statusRows.get(linkRows[0].device) || {}, openedFrame = openedSessions.get(linkRows[0].device);
			return { ...linkRows[0], ...statusRow, id: linkRows[0].device, note: statusRow.chapter || statusRow.started, groups: linkRows.map((wireRow) => wireRow.group).filter(Boolean), isUnread: !openedFrame, steps: openedFrame?.steps, said: openedFrame?.said };
		}));
		hubModel.fill("opened", [...openedSessions].filter(([, openedFrame]) => !openedFrame.isListed).map(([sessionId, { name: sessionName, state: stateWord, started: startedText, members: memberNames, steps: stepRows, said: saidRows }]) => ({ id: sessionId, name: sessionName || sessionId, member: memberNames, state: stateWord, started: startedText, steps: stepRows, said: saidRows })));
		const nameOf = (accountName) => wireLists.members.find((memberRow) => memberRow.account === accountName)?.name ?? accountName;
		const ownQuestions = wireLists.inbox.map((questionRow) => ({ ...questionRow, since: momentDate(questionRow.since ?? "").getTime() / 1000 || 0, asked: questionRow.since, text: questionRow.text ?? questionRow.name, state: questionRow.id.startsWith("review:") ? "awaiting-review" : "waiting", ...questionRow.kind === "person-request" && { requestState: questionRow.state, isOwn: questionRow.note === questionRow.account, name: nameOf(questionRow.name), note: nameOf(questionRow.note) }, ...questionRow.kind === "project" && { note: "", noteKey: `s-project-${questionRow.note}`, text: "" } }));
		hubModel.fill("questions", [...ownQuestions, ...hubModel.all("questions").filter((questionRow) => questionRow.part)].sort((oneQuestion, otherQuestion) => oneQuestion.since - otherQuestion.since));
	};
	const takeNotice = ({ command: commandName, arguments: noticeData }) => {
		const [, rowKind, changeKind] = /^notify-(member|link)-(add|del)$/.exec(commandName) || [];
		if (rowKind) {
			const [listName, keyName] = LIST_OF_ROW[rowKind], changedRow = noticeData[rowKind], listRows = wireLists[listName], rowPlace = listRows.findIndex((wireRow) => wireRow.group === changedRow.group && wireRow[keyName] === changedRow[keyName]);
			// a changed row keeps its place, and a new one goes to the end
			wireLists = { ...wireLists, [listName]: listRows.toSpliced(rowPlace < 0 ? listRows.length : rowPlace, 1, ...(changeKind === "add" ? [changedRow] : [])) };
		} else if (commandName === "notify-status") {
			wireLists = { ...wireLists, status: [...wireLists.status.filter((statusRow) => statusRow.device !== noticeData.device), noticeData] };
			openedSessions.has(noticeData.device) && openSession(noticeData.device).catch(() => {});
		} else if (["notify-groups", "notify-inbox", "notify-notices"].includes(commandName)) {
			wireLists = { ...wireLists, ...noticeData };
		} else if (commandName === "notify-tasks") {
			return taskReader && takeTasks(noticeData);
		} else if (commandName === "notify-ask-seen") {
			return hubModel.get("asks", noticeData.ask) && hubModel.put("asks", { id: noticeData.ask, isSeen: true });
		} else if (commandName === "notify-task-text") {
			return takeOutput(noticeData);
		} else {
			return;
		}
		fillModel();
	};
	return {
		isLive: true,
		open({ onConnect, onSession, onAccount, onState }) {
			let lastState = "offline";
			frameTransport.addEventListener("session", ({ detail: { groups: groupRows, members: memberRows, links: linkRows, status: statusRows, inbox: inboxRows, notices: noticeRows = [], user: signedUser } }) => { wireLists = { groups: groupRows, members: memberRows, links: linkRows, status: statusRows, inbox: inboxRows, notices: noticeRows }; const isSameViewer = openedFor === (openedFor = [signedUser.account, signedUser.type, signedUser.role].join()); for (const [sessionId, { isListed }] of openedSessions) { if (linkRows.some((linkRow) => linkRow.device === sessionId)) { openSession(sessionId).catch(() => {}); } else if (isListed || !isSameViewer) { openedSessions.delete(sessionId); } } fillModel(); openedTask?.isShown && signedUser.offers.includes("task-output") && followTask().catch(() => {}); onSession(signedUser); });
			frameTransport.addEventListener("notice", ({ detail: noticeFrame }) => { noticeFrame.command === "notify-user" ? onSession(noticeFrame.arguments.user) : takeNotice(noticeFrame); });
			frameTransport.addEventListener("account", ({ detail: accountFrame }) => {
				// nothing of the person who leaves stays for the next one
				wireLists = { groups: [], members: [], links: [], status: [], inbox: [], notices: [] };
				openedSessions.clear();
				wireTasks.clear(); olderThan = null; taskReader = null; openedTask = null;
				hubModel.load({});
				onAccount(accountFrame);
			});
			frameTransport.addEventListener("state", ({ detail: netState }) => {
				onState(netState);
				if (lastState === "connecting" && netState !== "offline") { onConnect(); }
				lastState = netState;
			});
			frameTransport.open();
		},
		/** The answer is the whole set of that role, taken as that of a start. */
		actAs: (roleId) => frameTransport.ask("act-as", { role: roleId }),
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
		/** What this person asked, newest first, after the ask `afterAsk`. */
		async asks(afterAsk) {
			const { items: askItems, more: hasMore } = (await frameTransport.ask("asks-read", { after: afterAsk })).arguments;
			return { more: hasMore, rows: askItems.map(({ title: askTitle, state: askState, ...askData }) => ({ ...askData, name: askTitle, askState })) };
		},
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
		closeTask() {
			if (!openedTask) { return; }
			openedTask = { ...openedTask, isShown: false };
			// an ask that names no task ends the pushes, and is refused
			openedTask.isMore && frameTransport.ask("task-output").catch(() => {});
		},
		openSession,
		closeSession(sessionId) { openedSessions.delete(sessionId); fillModel(); },
		retry: () => frameTransport.open(),
		browserKeyLine: async () => (await BrowserKey.load()).publicLine,
		/** With a key of this browser. Answers nothing, or the public line of a key the rig refused, which its owner registers. Any other way is an address of the service, which sends the browser on. */
		async signIn(wayName) {
			if (wayName !== "key" && wayName !== "passkey") {
				// an installed app that leaves with no connection ends on the error page of the browser, so the service is asked first
				const aliveAnswer = await fetch(apiAddress, { cache: "no-store", headers: { "X-Portal-Wait": "0" }, signal: AbortSignal.timeout(10000) }).catch(() => null);
				if (!aliveAnswer || aliveAnswer.status >= 500) { throw new FrameError("sign-in", "offline", true); }
				if (location.hash.length > 1) { sessionStorage.setItem("portal.asked", location.hash); }
				sessionStorage.setItem("portal.way", wayName);
				location.assign(`${apiAddress}/sign-in/${encodeURIComponent(wayName)}?keep=week`);
				return "";
			}
			const ownKey = wayName === "key" ? await BrowserKey.load() : await Passkey.load() ?? await Passkey.create(location.hostname);
			try {
				await signInWithKey(frameTransport, ownKey);
			} catch (signError) {
				if (signError instanceof FrameError && signError.command === "sign-in-verify" && signError.detail === "refused") { return ownKey.publicLine; }
				throw signError;
			}
			await frameTransport.keepSession("week");
			return "";
		},
		/** A code goes to the address by e-mail, where a contact holds it. Answers the token of this ask, and the same for an address nobody holds. */
		askCode: async (emailAddress) => (await frameTransport.ask("sign-in-challenge", { provider: "email", email: emailAddress })).arguments.request,
		async signInByCode(codeRequest, typedCode) {
			await frameTransport.ask("sign-in-verify", { provider: "email", ...codeRequest, code: typedCode });
			await frameTransport.keepSession("week");
		},
		async signOut() { await frameTransport.keepSession("none"); await frameTransport.ask("invalidate-session"); },
		send: async (commandName, commandValues) => (await frameTransport.ask(commandName, commandValues)).arguments
	};
}
