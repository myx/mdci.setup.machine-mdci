// Runs in hub-sample.html: every screen, menu and box of the Hub on its made-up rows. A case passes when its function returns, and fails when it throws.

import { assertEqual, runCases } from "./hub-stage.js";

const TILE_NAMES = "index-list button.tile b";
const HEAD_NAMES = "index-list index-header > :first-child:not(.fold[data-arg$='/people'], .fold[data-arg$='/stuck'])";
const LOG_LINES = "screen.task .log > div";

const pressMode = (hubStage, modeName) => hubStage.press(`index-menu button[data-arg="${modeName}"]`);
const pressTile = (hubStage, tileArgument) => hubStage.press(`index-list button.tile[data-arg="${tileArgument}"]`);

/** Opens a list and chooses one row of it, whose menu then stands in the pane. */
async function pickTile(hubStage, modeName, tileArgument) {
	await pressMode(hubStage, modeName);
	await pressTile(hubStage, tileArgument);
	await hubStage.find(`index-list button.tile[data-arg="${tileArgument}"][aria-pressed=true]`);
}

async function runLine(hubStage, typedLine) {
	await hubStage.type("screen.lines input[name=line]", typedLine);
	await hubStage.pressKey("screen.lines input[name=line]", "Enter");
}

await runCases({
	async "it opens on what waits, what runs and the lines"(hubStage) {
		await hubStage.open();
		await hubStage.showTexts(TILE_NAMES, ["May I restart the web server?", "Which mode opens first?", "shop/office-tools", "Is the lamp of Office broken?", "Is the certificate renewed?", "", "", "", "", "tools/site", "web-2.example.org:22", "Lamps", "Night build of the farm", "Portal screens", "Build changed projects", "Build changed projects", "Deploy to a host"]);
		assertEqual(hubStage.texts("index-list > index-header small"), ["5", "4", "1", "1", "1", "2", "3"], "counts");
		assertEqual(hubStage.findAll("index-list > index-header > span").map((headNode) => headNode.dataset.t), ["waiting", "alarms", "failed-deploys", "silent-hosts", "parts", "running", "lines"], "headings");
		await hubStage.showTexts("index-list > part-place index-header > span", ["", "Lamps"]);
		assertEqual(hubStage.findAll("index-list board-panel").map((panelNode) => panelNode.dataset.panel), ["sessions", "pending", "team", "services", "machine", "disk", "top-sessions", "token-trend"], "the figures of the rig");
		assertEqual(hubStage.findAll("index-menu button").map((modeNode) => modeNode.dataset.arg), ["home", "groups", "sessions", "people", "questions", "stuck", "runs", "asks", "dispatch", "actions", "tasks"], "modes");
		assertEqual(hubStage.findAll("index-menu button[aria-pressed=true]").map((modeNode) => modeNode.dataset.arg), ["home"], "the mode that is open");
		assertEqual(hubStage.texts("screen.index header-logo"), ["Magic Hub"], "name");
		assertEqual(hubStage.texts("index-list button.tile:first-of-type span").slice(0, 1), ["magic-devops, Certificate renewal"], "what a row says under its name");
	},

	async "each list shows its rows under their headings, and the browser keeps which one is open"(hubStage) {
		await hubStage.open();
		const expectedLists = {
			groups: [["Farm", "Web services", "My watch list"], ["Night build of the farm", "Weekly review", "Portal screens", "Certificate renewal", "Night build of the farm", "Portal screens"]],
			sessions: [[""], ["Night build of the farm", "Portal screens", "Certificate renewal", "Weekly review"]],
			people: [["Farm", "Web services", "My watch list"], ["Rig owner", "magic-coordinator", "magic-devops", "Rig owner", "Guest reviewer", "magic-coordinator", "magic-frontender", "Rig owner"]],
			questions: [[""], ["May I restart the web server?", "Which mode opens first?", "shop/office-tools", "Is the lamp of Office broken?", "Is the certificate renewed?"]],
			dispatch: [["", "", "", ""], ["Change the DNS of the web front"]],
			actions: [["Sources", "Build", "Deploy", "Lamps"], ["Sync sources", "Build changed projects", "Deploy to a host", "Publish the library", "Restart a host", "Add a lamp", "Find a lamp"]],
			tasks: [["build", "deploy", "source"], ["Build changed projects", "Build changed projects", "Deploy to a host", "Sync sources"]]
		};
		for (const [modeName, [headNames, tileNames]] of Object.entries(expectedLists)) {
			await pressMode(hubStage, modeName);
			await hubStage.showTexts(TILE_NAMES, tileNames);
			await hubStage.showTexts(HEAD_NAMES, headNames);
			assertEqual(localStorage.getItem("portal.mode"), modeName, "the mode kept");
		}
		await hubStage.pressEntry("index-mode/more-lists");
		for (const [modeName, tileNames] of Object.entries({ plans: ["The goals of this week", "New hosts for the mail", "The week of the move", "Wishes for the mail", "A second line to the hosts"], routines: ["The morning round", "Review of a design"], schedule: ["magic-tester"], data: ["Backlog", "Vault"], places: ["This rig", "web-1"], deploys: ["tools/site", "tools/mail"], subsystems: [".local", "system", "deploy", "source", "agents", "remote"], consoles: ["Source console", "Deploy console"], config: ["Working hours", "Models"], manuals: ["How a session works"] })) {
			await hubStage.pressEntry(`index-mode/more-lists/${modeName}:${modeName}`);
			await hubStage.showTexts(TILE_NAMES, tileNames);
			await hubStage.find(`index-menu button[data-arg="${modeName}"][aria-pressed=true]`);
		}
	},

	async "a manual and the help of a command are read in the demo"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/more-lists");
		await hubStage.pressEntry("index-mode/more-lists/manuals:manuals");
		await pressTile(hubStage, "manuals/m1");
		await hubStage.pressEntry("document/open:manuals/m1");
		await hubStage.find("screen.document .card h3");
		await hubStage.press("screen.document button.button-close");
		await hubStage.pressEntry("index-mode/more-lists/plans:plans");
		await pressTile(hubStage, "plans/e1");
		await hubStage.pressEntry("document/open:plans/e1");
		await hubStage.find("screen.document h2[data-t=plan-open]");
		await hubStage.press("screen.document button.button-close");
		await hubStage.pressEntry("index-mode/more-lists/places:places");
		await pressTile(hubStage, "places/l1");
		await hubStage.pressEntry("document/open:places/l1");
		await hubStage.find("screen.document h2[data-t=place-stands]");
		await hubStage.press("screen.document button.button-close");
		await hubStage.pressEntry("index-mode/more-lists/deploys:deploys");
		await hubStage.press("index-header button[mlt-click=ask-build]");
		await hubStage.press("modal-screen button.button-build");
		await hubStage.showTexts("screen.task header-body b", ["Ingest the source"]);
		await hubStage.press("screen.task header-side button.button-close");
		await pressTile(hubStage, "deploys/tools:site");
		await hubStage.pressEntry("document/open:deploys/tools:site");
		await hubStage.find("screen.document h2[data-t=deploy-runs]");
		await hubStage.press("screen.document button[data-arg=steps]");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.type("modal-screen form-review input", "tools/site");
		await hubStage.press("modal-screen button.button-deploy");
		await hubStage.showTexts("screen.task header-body b", ["tools/site"]);
		await hubStage.press("screen.task header-side button.button-close");
		await hubStage.type("input[name=find]", "lampswitch");
		await pressTile(hubStage, "helps/LampSwitch.fn.sh");
		await hubStage.pressEntry("document/open:helps/LampSwitch.fn.sh");
		await hubStage.find("screen.document .card pre");
	},

	async "the menu of a product counts its work, and a count opens as many rows in the role of the product"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "groups");
		await hubStage.press("index-list button.button-menu[data-arg=g1]");
		await hubStage.find("[data-menu=group] button[data-arg^='g1/']");
		assertEqual(hubStage.findAll("[data-menu=group] button[data-arg^='g1/']").map((countNode) => [countNode.dataset.arg, countNode.textContent]), [["g1/dispatch/backlog", "1"], ["g1/sessions", "2"], ["g1/stuck", "0"]], "the counts");
		assertEqual(hubStage.findAll("[data-menu=group] .menu-facts a").map((linkNode) => linkNode.textContent), ["FARM", "FARMDOC"], "the links");
		await hubStage.press("[data-menu=group] button[data-arg='g1/sessions']");
		await hubStage.until(() => localStorage.getItem("portal.mode") === "sessions" && hubStage.findAll("index-list button.tile[data-arg^='sessions/']").length === 2, "the two sessions");
	},

	async "the tree of all actions: a folder opens, its own actions come before its folders, and it stays open"(hubStage) {
		const treeRows = () => hubStage.findAll("index-list > *").map((rowNode) => rowNode.textContent);
		const pressFolder = (folderPath) => hubStage.press(`index-list button.fold[data-arg="${folderPath}"]`);
		await hubStage.open();
		await hubStage.pressEntry("index-mode/more-lists");
		await hubStage.pressEntry("index-mode/more-lists/actions-tree:actions-tree");
		await hubStage.showTexts("index-list > *", ["/build1", "/deploy3", "/lamps2", "/source1"]);
		await pressFolder("/deploy");
		await hubStage.showTexts("index-list > *", ["/build1", "/deploy3", "Deploy to a host/deploy/host", "Publish the library/deploy/publish", "/deploy/host1", "/lamps2", "/source1"]);
		await pressFolder("/deploy/host");
		await hubStage.showTexts("index-list > *", ["/build1", "/deploy3", "Deploy to a host/deploy/host", "Publish the library/deploy/publish", "/deploy/host1", "Restart a host/deploy/host/restart", "/lamps2", "/source1"]);
		assertEqual(hubStage.findAll("index-list button.fold").map((foldNode) => foldNode.getAttribute("aria-expanded")), ["false", "true", "true", "false", "false"], "which folders say that they are open");
		const folderLefts = ["/deploy", "/deploy/host"].map((folderPath) => hubStage.findAll(`button.fold[data-arg="${folderPath}"]`)[0].getBoundingClientRect().left);
		assertEqual(folderLefts[0] < folderLefts[1], true, "a folder stands further in than the one it is in");
		await pressTile(hubStage, "actions/a5");
		await hubStage.find("context-body [data-menu=action]");
		await pressMode(hubStage, "home");
		await hubStage.pressEntry("index-mode/more-lists/actions-tree:actions-tree");
		await hubStage.find("index-list button.fold[data-arg=\"/deploy/host\"][aria-expanded=true]");
		await pressFolder("/deploy");
		await hubStage.showTexts("index-list > *", ["/build1", "/deploy3", "/lamps2", "/source1"]);
		await pressFolder("/deploy");
		await hubStage.until(() => treeRows().includes("Restart a host/deploy/host/restart"), "the folder inside is still open");
	},

	async "a search in the tree of actions opens the folders of its finds"(hubStage) {
		await hubStage.open({ keptValues: { "portal.mode": "actions-tree" } });
		await hubStage.type("screen.index input", "ta");
		await hubStage.showTexts("index-list > *", ["/deploy1", "/deploy/host1", "Restart a host/deploy/host/restart"]);
		assertEqual(hubStage.findAll("index-list button.fold").map((foldNode) => foldNode.getAttribute("aria-expanded")), ["true", "true"], "both say that they are open");
	},

	async "on a phone a long name takes a second line, and is not cut"(hubStage) {
		await hubStage.open({ keptValues: { "portal.lang": "ru", "portal.mode": "stuck" } });
		hubStage.frameWindow.frameElement.style.width = "380px";
		const cutTexts = (cutSelector) => hubStage.findAll(cutSelector).filter((textNode) => textNode.scrollWidth > textNode.clientWidth || textNode.scrollHeight > textNode.clientHeight + 1).map((textNode) => textNode.textContent || textNode.dataset.t);
		try {
			await pressTile(hubStage, "stuck/item:b1");
			assertEqual(cutTexts(TILE_NAMES), [], "the names that are cut");
			await pressMode(hubStage, "asks");
			await hubStage.find("index-list button.button-ask-team");
			assertEqual(cutTexts("index-list > index-header > span"), [], "the heading beside its button");
		} finally {
			hubStage.frameWindow.frameElement.style.width = "";
		}
	},

	async "what waits, what is stuck and what ran are of the last days"(hubStage) {
		await hubStage.open();
		const oldMoments = async (timeSelector) => {
			await hubStage.find(timeSelector);
			return hubStage.findAll(timeSelector).map((timeNode) => timeNode.getAttribute("datetime")).filter((timeText) => !(Date.now() - Date.parse(timeText) >= 0 && Date.now() - Date.parse(timeText) < 864000000));
		};
		for (const modeName of ["stuck", "runs", "asks"]) {
			await pressMode(hubStage, modeName);
			await hubStage.find(`index-list button.tile[data-arg^='${modeName}/']`);
			assertEqual(await oldMoments("index-list button.tile time"), [], `the moments of ${modeName}`);
		}
		for (const questionId of ["q1", "q2"]) {
			await pickTile(hubStage, "questions", `questions/${questionId}`);
			assertEqual(await oldMoments("[data-menu=question] time"), [], `the moment of ${questionId}`);
		}
	},

	async "it opens where the person left it"(hubStage) {
		await hubStage.open({ keptValues: { "portal.mode": "sessions", "portal.only": "g1", "portal.look": "boring", "portal.lang": "ru", "portal.open": "[\"account\"]" } });
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Weekly review"]);
		assertEqual(hubStage.frameWindow.document.documentElement.lang, "ru", "language");
		assertEqual(hubStage.findAll("link#look")[0].getAttribute("href").split("/").pop(), "mlt-style-boring.css", "look");
		assertEqual(hubStage.entryKeys("account"), [], "the folded menu");
	},

	async "one session: a click chooses it, the next opens it, and words are sent"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.showTexts("context-body [data-menu=session] pane-block > *", ["Night build of the farm", "magic-devops", "opus", ""]);
		await pressTile(hubStage, "sessions/s1");
		await hubStage.showTexts("screen.session header-body b", ["Night build of the farm"]);
		assertEqual(hubStage.findAll("screen.session header-body .state")[0].dataset.state, "running", "state");
		assertEqual(hubStage.texts("screen.session .chip"), ["magic-devops"], "who takes part");
		assertEqual(hubStage.findAll("screen.session .steps li").map((stepNode) => [stepNode.className, stepNode.dataset.i, stepNode.textContent]), [["done", "check", "Pull the sources"], ["done", "check", "Prepare the index"], ["now", "run", "Build the images"], ["", "remove", "Report the result"]], "steps");
		await hubStage.press("screen.session button.send");
		assertEqual(hubStage.frameWindow.document.activeElement.name, "say", "the focus with nothing typed");
		await hubStage.type("screen.session input[name=say]", " Go on ");
		await hubStage.pressKey("screen.session input[name=say]", "Enter");
		await hubStage.showTexts("screen.session .said", ["magic-devopsSources pulled, 3 projects changed.", "magic-devopsBuilding the images now.", "Rig ownerGo on"]);
		await hubStage.showTexts("screen.session .chip", ["magic-devops", "Rig owner"]);
		await hubStage.until(() => hubStage.findAll("input[name=say]")[0].value === "", "the empty line after it");
	},

	async "an open session waits among the windows until it is closed"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s2");
		await hubStage.pressEntry("session/open:sessions/s2");
		await hubStage.press("screen.session header-side button.button-minimise");
		await hubStage.pressEntry("index-mode/open:sessions/s2");
		await hubStage.showTexts("screen.session header-body b", ["Portal screens"]);
		assertEqual(hubStage.entryKeys("session").slice(0, 2), ["minimise", "close:s2"], "entries of an open session");
		await hubStage.press("screen.session header-side button.button-close");
		await hubStage.find("screen.index");
		await hubStage.absent("[data-menu-key=\"index-mode/open:sessions/s2\"]");
	},

	async "the menu of a session: pause, resume, message, groups, stop"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		assertEqual(hubStage.entryKeys("session"), ["open:sessions/s1", "open-tab:sessions/s1", "message:s1", "pause:s1/pause", "join:s1", "stop:sessions/s1", "kill:s1", "node:groups/g1", "node:groups/g3", "add-to-group:s1", "unlink:s1"], "entries");
		await hubStage.pressEntry("session/pause:s1/pause");
		await hubStage.find("[data-menu=session] [data-state=paused]");
		await hubStage.pressEntry("session/resume:s1/resume");
		await hubStage.find("[data-menu=session] [data-state=running]");
		await hubStage.pressEntry("session/message:s1");
		await hubStage.showTexts("modal-screen pane-block b", ["Night build of the farm"]);
		await hubStage.press("modal-screen button.button-send");
		await hubStage.find("modal-screen form-error.required");
		await hubStage.type("modal-screen textarea", "By the box");
		await hubStage.confirmBox("send");
		await hubStage.pressEntry("session/add-to-group:s1");
		await hubStage.showTexts("modal-screen pane-block b", ["Night build of the farm"]);
		await hubStage.type("modal-screen select", "g2");
		await hubStage.confirmBox("ok");
		await hubStage.find("[data-menu-key=\"session/node:groups/g2\"]");
		await hubStage.pressEntry("session/stop:sessions/s1");
		await hubStage.showTexts("modal-screen pane-block b", ["Night build of the farm"]);
		await hubStage.find("modal-screen form-review");
		assertEqual(hubStage.frameWindow.document.activeElement.localName, "form-review", "the plan has the focus, where Enter does nothing");
		await hubStage.confirmBox("stop");
		await hubStage.find("[data-menu=session] [data-state=closed]");
		assertEqual(hubStage.entryKeys("session").includes("message:s1"), false, "no message to a closed session");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.until(() => hubStage.texts("screen.session .said").at(-1) === "Rig ownerBy the box", "the message of the box");
	},

	async "a session is unlinked, and one of its windows goes with it"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s3");
		await hubStage.pressEntry("session/open:sessions/s3");
		await hubStage.pressEntry("session/unlink:s3");
		await hubStage.confirmBox("unlink");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Portal screens", "Weekly review"]);
		assertEqual(hubStage.entryKeys("index-mode").includes("open-session:s3"), false, "its window");
	},

	async "a session whose tab is blocked gives its link in a box"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		hubStage.frameWindow.open = () => null;
		await hubStage.pressEntry("session/open-tab:sessions/s1");
		assertEqual((await hubStage.find("modal-screen value-copy > a")).href, `${location.origin}/index.html#manage:s1`, "the address in the box");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "a question is answered by a choice, by words, or allowed"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "questions", "questions/q2");
		assertEqual(hubStage.entryKeys("question"), ["node:sessions/s3", "allow:q2", "deny:q2", "dismiss-question:q2"], "entries of a permission");
		await hubStage.pressEntry("question/allow:q2");
		await hubStage.showTexts(TILE_NAMES, ["Which mode opens first?", "shop/office-tools", "Is the lamp of Office broken?", "Is the certificate renewed?"]);
		await pressTile(hubStage, "questions/q1");
		await hubStage.showTexts("[data-menu=question] menu-label", ["Portal screens", "Dashboard", "Sessions", "As I left it"]);
		await hubStage.pressEntry("question/answer:q1");
		await hubStage.type("modal-screen textarea", "On the dashboard");
		await hubStage.confirmBox("send");
		await hubStage.showTexts(TILE_NAMES, ["shop/office-tools", "Is the lamp of Office broken?", "Is the certificate renewed?"]);
		await pressTile(hubStage, "questions/lamps:Office");
		await hubStage.pressEntry("question/open:questions/lamps:Office");
		await hubStage.press("screen.part block-items button");
		await hubStage.press("modal-screen button.button-confirm");
		await hubStage.find("screen.part [data-kind=table]");
		await hubStage.press("screen.part button.button-close");
		await hubStage.showTexts(TILE_NAMES, ["shop/office-tools", "Is the certificate renewed?"]);
		await pressTile(hubStage, "questions/project:shop:office-tools");
		await hubStage.pressEntry("question/look-project:shop/office-tools");
		await hubStage.press("modal-screen button.button-approve");
		await pressTile(hubStage, "asks/a4");
		await hubStage.pressEntry("ask/answer-seen:a4");
		await hubStage.find("index-list p[data-t=s-inbox-none]");
	},

	async "an edge leads to the next node, and Back returns"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "questions", "questions/q1");
		await hubStage.pressEntry("question/node:sessions/s2");
		await hubStage.showTexts("context-body menu-section[data-menu] pane-block b", ["Portal screens"]);
		await hubStage.pressEntry("session/node:groups/g2");
		await hubStage.showTexts("context-body [data-menu=group] pane-block b", ["Web services"]);
		await hubStage.pressEntry("group/node:people/p5");
		await hubStage.showTexts("context-body [data-menu=person] pane-block b", ["magic-frontender"]);
		assertEqual(hubStage.entryKeys("person"), ["open:people/p5", "start-with:magic-frontender", "set-away:magic-frontender", "node:groups/g2", "node:sessions/s2", "add-to-group", "drop-member"], "the edges of a person");
		await hubStage.pressEntry("back");
		await hubStage.pressEntry("back");
		await hubStage.pressEntry("back");
		await hubStage.find("[data-menu=question]");
		await hubStage.pressEntry("question/clear");
		await hubStage.absent("[data-menu=question]");
		await hubStage.absent("index-list button.tile[aria-pressed=true]");
	},

	async "an action runs, its task writes, ends, and lets the next one start"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "actions", "actions/a1");
		await hubStage.pressEntry("action/run:a1");
		await hubStage.confirmBox("run");
		await hubStage.showTexts("screen.task header-body b", ["Sync sources"]);
		await hubStage.showTexts(LOG_LINES, ["Started."]);
		assertEqual(hubStage.repeatedBodies.length, 1, "what stands in for pushed changes");
		hubStage.repeatedBodies[0]();
		await hubStage.showTexts(LOG_LINES, ["Started.", "Step 1 of 14 is done."]);
		await hubStage.press("screen.task header-side button.button-close");
		await pressTile(hubStage, "actions/a2");
		await hubStage.pressEntry("action/run:a2");
		await hubStage.confirmBox("run");
		await hubStage.find("screen.task .state[data-state=queued]");
		await hubStage.press("screen.task header-side button.button-close");
		await pressMode(hubStage, "tasks");
		await pressTile(hubStage, "tasks/t4");
		await hubStage.find("[data-menu=task] [data-state=queued]");
		for (let stepCount = 0; stepCount < 14; stepCount += 1) {
			hubStage.repeatedBodies[0]();
		}
		await hubStage.find("[data-menu=task] [data-state=running]");
		await pressTile(hubStage, "tasks/t3");
		await hubStage.showTexts("[data-menu=task] pane-block > *", ["Build changed projects", "webhook,  0", ""]);
		assertEqual(hubStage.findAll("[data-menu=task] pane-block span[data-t]").map((wordNode) => wordNode.dataset.t), ["exit-status"], "the word before the number");
		await hubStage.pressEntry("task/open:tasks/t3");
		await hubStage.until(() => hubStage.texts(LOG_LINES).at(-1) === "Exit status 0.", "the end of the log");
	},

	async "a task is stopped, and run again on the layout of its own form"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "tasks", "tasks/t3");
		await hubStage.pressEntry("task/stop:tasks/t3");
		await hubStage.confirmBox("stop");
		await hubStage.find("[data-menu=task] [data-state=stopped]");
		await pressTile(hubStage, "tasks/t2");
		await hubStage.pressEntry("task/run-again:a3");
		await hubStage.find("modal-screen form-layout.deploy select");
		await hubStage.press("modal-screen button.button-run");
		await hubStage.find("modal-screen form-error.required");
		await hubStage.type("modal-screen select", "web-2");
		await hubStage.confirmBox("run");
		await hubStage.showTexts("screen.task header-body b", ["Deploy to a host"]);
	},

	async "a chosen option brings its fields: in the box they show and are needed, and one that is refused says why"(hubStage) {
		await hubStage.open({ addressTail: `#run:${encodeURIComponent("/deploy/host?host=web-2")}` });
		await hubStage.find("modal-screen form-choice");
		const shownKinds = () => hubStage.findAll("modal-screen form-row").filter((rowNode) => rowNode.offsetHeight > 0).map((rowNode) => rowNode.dataset.kind);
		assertEqual([shownKinds(), hubStage.findAll("modal-screen form-choice input").map((inputNode) => [inputNode.value, inputNode.checked, inputNode.disabled])], [["choice", "choice", "flag"], [["now", true, false], ["at", false, false], ["quiet", false, true]]], "at the start");
		const [hostTop, whenTop] = hubStage.findAll("modal-screen form-row").map((rowNode) => rowNode.getBoundingClientRect().top);
		assertEqual(hostTop, whenTop, "two fields side by side start on one line");
		assertEqual(hubStage.findAll("modal-screen form-choice")[0].textContent.includes("No quiet hours are set for the farm."), true, "the reason");
		await hubStage.press("modal-screen form-choice input[value=at]");
		assertEqual(shownKinds(), ["choice", "choice", "day", "clock", "flag"], "the fields of the chosen one");
		await hubStage.press("modal-screen button.button-run");
		await hubStage.until(() => hubStage.findAll("modal-screen form-error.required").length === 2, "both are needed");
		await hubStage.type("modal-screen input[type=date]", "2026-05-04");
		await hubStage.type("modal-screen input[type=time]", "09:30");
		await hubStage.confirmBox("run");
	},

	async "the command line takes the fields a chosen option brings, and says what each takes"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/command-line");
		const lastWarning = async (typedLine, expectedText) => {
			await runLine(hubStage, typedLine);
			await hubStage.until(() => hubStage.texts("screen.lines p[data-level=warn]").at(-1) === expectedText, `${typedLine}: ${expectedText}`);
		};
		await lastWarning("/deploy/host host=web-1 when=quiet", "when= takes now, at");
		await lastWarning("/deploy/host host=web-1 when=at", "day= is needed\nclock= is needed");
		await lastWarning("/deploy/host host=web-1 when=at day=2026-02-31 clock=25:00", "day= takes a date, as 2026-05-04\nclock= takes a time, as 09:30");
		await lastWarning("/deploy/host host=web-1 day=2026-05-04", "day= is not known here");
		await lastWarning("/deploy/publish version=2 tell=yes", "room= is needed: web, all");
		await lastWarning("/deploy/publish version=2 room=web", "room= is not known here");
		await lastWarning("/deploy/publish version=2 tell=yes room=none", "room= takes web, all");
		await runLine(hubStage, "/deploy/host host=web-1 when=at day=2026-05-04 clock=09:30");
		await hubStage.until(() => hubStage.texts("screen.lines p:not([data-level])").at(-1) === "Deploy to a host: started deploy", "the run");
	},

	async "the command line: help, what is wrong with a line, a run, the lines before, clear"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/command-line");
		await runLine(hubStage, "help");
		await hubStage.showTexts("screen.lines tr", ["/source/syncSync sources", "/build/changedBuild changed projects", "/deploy/hostDeploy to a hosthost= [when=] [dry=]", "/deploy/publishPublish the libraryversion= [tell=] [room=]", "/deploy/host/restartRestart a hosthost=", "/lamps/addAdd a lampname= state= [lit=]", "/lamps/findFind a lampname="]);
		assertEqual(new Set(hubStage.findAll("screen.lines tr").map((rowNode) => rowNode.cells.length)).size, 1, "every line has the same cells");
		const [optionCell] = hubStage.findAll("screen.lines td:last-child"), cellHeight = optionCell.clientHeight;
		optionCell.textContent = "[option=] ".repeat(60);
		assertEqual([optionCell.clientHeight > cellHeight, optionCell.closest("block-table").scrollWidth <= optionCell.closest("block-table").clientWidth], [true, true], "many options stand on several lines");
		assertEqual(hubStage.findAll("#line-paths option").map((optionNode) => optionNode.value), ["help", "clear", "/source/sync", "/build/changed", "/deploy/host", "/deploy/publish", "/deploy/host/restart", "/lamps/add", "/lamps/find"], "what it offers");
		await runLine(hubStage, "/no/such");
		await hubStage.showTexts("screen.lines p[data-level=error]", ["/no/such: there is no such action. Type help for the list."]);
		await runLine(hubStage, "/deploy/host sort=1");
		await hubStage.showTexts("screen.lines p[data-level=warn]", ["host= is needed: web-1, web-2\nsort= is not known here"]);
		await runLine(hubStage, "/deploy/host host=web-9");
		await hubStage.until(() => hubStage.texts("screen.lines p[data-level=warn]").at(-1) === "host= takes web-1, web-2", "the wrong value");
		await runLine(hubStage, "/build/changed");
		await hubStage.showTexts("screen.lines p:not([data-level])", ["Build changed projects: waits in the line build"]);
		await runLine(hubStage, "/deploy/host host=web-1");
		await hubStage.until(() => hubStage.texts("screen.lines p:not([data-level])").at(-1) === "Deploy to a host: started deploy", "the run");
		assertEqual(hubStage.texts("screen.lines .typed b").at(-1), "/deploy/host host=web-1", "the line typed");
		await hubStage.pressKey("input[name=line]", "ArrowUp");
		await hubStage.pressKey("input[name=line]", "ArrowUp");
		assertEqual(hubStage.findAll("input[name=line]")[0].value, "/build/changed", "two lines back");
		await hubStage.pressKey("input[name=line]", "ArrowDown");
		assertEqual(hubStage.findAll("input[name=line]")[0].value, "/deploy/host host=web-1", "one line on");
		await hubStage.press("screen.lines block-items button[data-arg=a3]");
		await hubStage.press("modal-screen form-commands button.button-cancel");
		await hubStage.absent("modal-screen");
		await runLine(hubStage, "clear");
		await hubStage.absent("screen.lines .log > *");
		// a line of the same millisecond would count as one before the clear
		await new Promise((resolve) => setTimeout(resolve, 5));
		await runLine(hubStage, "/source/sync");
		await hubStage.press("screen.lines block-items button[mlt-click=open]");
		await hubStage.showTexts("screen.task header-body b", ["Sync sources"]);
	},

	async "a call its project describes is run from the command line"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/command-line");
		await runLine(hubStage, "/lamps/add name=Attic state=dim lit=long");
		await hubStage.showTexts("screen.lines p[data-level=warn]", ["state= takes on, off\nlit= takes a number"]);
		await runLine(hubStage, "/lamps/add name=\"Back door\" state=on lit=90");
		await hubStage.showTexts("screen.lines .answer [data-kind=table] td:first-child", ["Hall", "Office", "Back door"]);
		assertEqual(hubStage.texts("screen.lines .answer [data-kind=table] tr:last-child td").slice(0, 3), ["Back door", "on", "1 min 30 sec"], "the number is a number");
		assertEqual(hubStage.findAll("screen.lines .answer button, screen.lines .answer form").length, 0, "an answer on the line offers nothing to press");
		assertEqual([hubStage.texts("screen.lines .answer summary"), hubStage.texts("screen.lines .answer [data-kind=record] dt")], [[], ["Lamp", "State", "Lit for"]], "and names nothing that is not there");
		const [bodyNode] = hubStage.findAll("screen.lines screen-body"), screenStyle = hubStage.frameWindow.getComputedStyle(bodyNode.parentNode);
		assertEqual(Math.round(bodyNode.getBoundingClientRect().width), Math.round(bodyNode.parentNode.clientWidth - parseFloat(screenStyle.paddingLeft) - parseFloat(screenStyle.paddingRight)), "the width of the command line");
		await runLine(hubStage, "/lamps/find name=None");
		await hubStage.showTexts("screen.lines .answer p[data-level=warn]", ["No lamp is called None."]);
	},

	async "a call its project describes has a form, in the list of operations and at an address"(hubStage) {
		await hubStage.open({ addressTail: `#run:${encodeURIComponent("/lamps/find?name=Office")}` });
		assertEqual((await hubStage.find("modal-screen input")).value, "Office", "the value given");
		await hubStage.confirmBox("run");
		await hubStage.showTexts("screen.part [data-kind=record] > dl > dd:first-of-type", ["Office"]);
		assertEqual(hubStage.texts("screen.part header-body b"), ["Lamps"], "the part it belongs to");
		await hubStage.press("screen.part header-side button.button-close");
		await pressMode(hubStage, "actions");
		await pressTile(hubStage, "actions/lamps:add");
		await hubStage.pressEntry("action/run:lamps:add");
		assertEqual(hubStage.texts("modal-screen form label"), ["Lamp", "State", "Seconds lit"], "the fields");
		await hubStage.type("modal-screen input[type=text]", "Attic");
		await hubStage.type("modal-screen select", "off");
		await hubStage.confirmBox("run");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Hall", "Office", "Attic"]);
	},

	async "a workspace alone on screen, and all of them again"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "groups");
		await hubStage.press("index-header button.button-group-focus[data-arg=g1]");
		await hubStage.showTexts(HEAD_NAMES, ["Farm"]);
		assertEqual(localStorage.getItem("portal.only"), "g1", "the workspace kept");
		await pressMode(hubStage, "questions");
		await hubStage.showTexts(TILE_NAMES, ["shop/office-tools", "Is the lamp of Office broken?", "Is the certificate renewed?"]);
		await pressMode(hubStage, "tasks");
		await hubStage.showTexts(TILE_NAMES, ["Build changed projects", "Build changed projects", "Deploy to a host", "Sync sources"]);
		await pressMode(hubStage, "actions");
		await hubStage.showTexts(TILE_NAMES, ["Sync sources", "Build changed projects", "Deploy to a host", "Restart a host", "Add a lamp", "Find a lamp"]);
		await hubStage.pressEntry("group/group-unfocus:g1");
		await hubStage.showTexts(TILE_NAMES, ["Sync sources", "Build changed projects", "Deploy to a host", "Publish the library", "Restart a host", "Add a lamp", "Find a lamp"]);
	},

	async "the menu of a workspace: its people and sessions, invite, leave"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "groups");
		await hubStage.press("index-header button.button-menu[data-arg=g3]");
		await hubStage.find("context-pane, .-lt-context-pane.-lt-open");
		await hubStage.showTexts("[data-menu=group] menu-label", ["Rig owner", "Night build of the farm", "Portal screens"]);
		await hubStage.pressEntry("group/invite:g3");
		await hubStage.type("modal-screen input", "someone@example.org");
		await hubStage.confirmBox("ok");
		await hubStage.pressEntry("group/leave-group:g3");
		await hubStage.confirmBox("leave-group");
		await hubStage.showTexts(HEAD_NAMES, ["Farm", "Web services"]);
	},

	async "a workspace is made, and a name twice is refused at its field"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/create-group");
		await hubStage.type("modal-screen input", "Farm");
		await hubStage.press("modal-screen button.button-ok");
		await hubStage.until(() => hubStage.texts("modal-screen form-error").includes("There is a workspace of this name already."), "the refusal");
		await hubStage.type("modal-screen input", "New farm");
		await hubStage.confirmBox("ok");
		await hubStage.showTexts(HEAD_NAMES, ["Farm", "Web services", "My watch list", "New farm"]);
	},

	async "what is stuck: the list of the sample shows its five kinds, and each leads somewhere"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "stuck");
		await hubStage.until(() => hubStage.findAll("index-list button.tile").length === 5, "the rows");
		assertEqual(hubStage.findAll("index-list button.tile > span:first-of-type > [data-t^=stuck-]").map((kindNode) => kindNode.dataset.t), ["stuck-session", "stuck-item", "stuck-question", "stuck-review", "stuck-run"], "the kinds");
		for (const rowId of ["session:s3", "item:b1", "question:q1", "review:b3", "run:s3"]) {
			await pressTile(hubStage, `stuck/${rowId}`);
			await hubStage.find(`[data-menu-key="stuck/open:stuck/${rowId}"]`);
		}
	},

	async "runs: the sample has a run in each state, and a failed one opens and starts again"(hubStage) {
		const runTiles = "index-list button.tile[data-arg^='runs/']";
		await hubStage.open();
		await pressMode(hubStage, "runs");
		for (const stateName of ["going", "starting", "done", "open", "failed"]) {
			await hubStage.press(`index-list button.fold[data-arg=${stateName}]`);
			await hubStage.until(() => hubStage.findAll(runTiles).length > 0, `a run that is ${stateName}`);
		}
		await hubStage.press(runTiles);
		await hubStage.pressEntry("runs/start-again:runs/41");
		await hubStage.press("modal-screen button.button-start-again");
		await hubStage.find("modal-screen [data-t=s-run-started]");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
		await hubStage.pressEntry("runs/open:runs/41");
		await hubStage.showTexts("screen.session header-body b", ["Certificate renewal"]);
	},

	async "what is stuck: the sample has a failed run, which starts again"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "stuck");
		await hubStage.press("index-list button.tile[data-arg='stuck/run:s3']");
		await hubStage.pressEntry("stuck/start-again:stuck/run:s3");
		await hubStage.press("modal-screen button.button-start-again");
		await hubStage.find("modal-screen [data-t=s-run-started]");
		await hubStage.press("modal-screen view-commands button");
		await hubStage.absent("modal-screen");
	},

	async "closed sessions and the plan of a stop: the sample answers both"(hubStage) {
		const closedTiles = "index-list button.tile[data-arg^='closed/']";
		await hubStage.open();
		await pressMode(hubStage, "runs");
		await hubStage.press("index-list button.fold[data-arg=closed]");
		await hubStage.until(() => hubStage.findAll(closedTiles).length === 3, "three closed sessions");
		await hubStage.press(closedTiles);
		await hubStage.until(() => hubStage.texts("context-body [data-menu=runs-closed]")[0]?.includes("Waits for its acceptance."), "the whole word");
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.pressEntry("session/stop:sessions/s1");
		await hubStage.showTexts("modal-screen form-review li > b", ["magic-devops"]);
		await hubStage.confirmBox("stop");
	},

	async "sessions: the coordinator comes in, and an end at once closes the session with its questions"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.pressEntry("session/join:s1");
		await hubStage.confirmBox("join");
		await hubStage.pressEntry("session/kill:s1");
		await hubStage.find("modal-screen [data-t=s-kill-runs]");
		await hubStage.type("modal-screen input", "yes");
		await hubStage.confirmBox("kill");
		await hubStage.until(() => !hubStage.entryKeys("session").includes("kill:s1"), "a closed session has no end");
	},

	async "asks: the sample has the four kinds in the three states, with a long answer in Markdown"(hubStage) {
		const askTiles = "index-list button.tile[data-arg^='asks/']";
		await hubStage.open();
		await pressMode(hubStage, "asks");
		await hubStage.until(() => hubStage.findAll(askTiles).length === 4, "four asks");
		assertEqual(hubStage.findAll(`${askTiles} [data-t^=ask-kind-]`).map((kindNode) => kindNode.dataset.t.slice(9)).sort(), ["give", "order", "question", "withdraw"], "the kinds");
		assertEqual(hubStage.findAll("index-list button.fold").map((foldNode) => foldNode.getAttribute("aria-expanded")), ["true", "true", "true"], "a row in each state");
		await hubStage.press(askTiles);
		await hubStage.find("[data-menu=ask] view-block li");
		await hubStage.find("[data-menu=ask] view-block table");
	},

	async "asks: a question of a guest adds a row to the sample"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.press("screen.login button.button-demo");
		await hubStage.find("screen.index");
		await hubStage.pressEntry("index-mode/ask-team");
		await hubStage.type("modal-screen textarea", "When is the office lit?");
		await hubStage.confirmBox("send");
		await hubStage.until(() => hubStage.findAll("index-list button.tile[data-arg^='asks/']").length === 5, "a row more");
		assertEqual(hubStage.texts("index-list button.tile[data-arg^='asks/'] b").includes("When is the office lit?"), true, "its words");
	},

	async "the board: its states, an item, and what the item leads to"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "dispatch");
		await hubStage.showTexts(TILE_NAMES, ["Change the DNS of the web front"]);
		assertEqual(hubStage.findAll("index-list button.fold").map((foldNode) => [foldNode.dataset.arg, foldNode.getAttribute("aria-expanded")]), [["running", "true"], ["review", "false"], ["blocked", "false"], ["backlog", "false"]], "states");
		await hubStage.press("button.fold[data-arg=blocked]");
		await hubStage.showTexts(TILE_NAMES, ["Renew the certificates of the farm"]);
		await pressTile(hubStage, "board/b1");
		await hubStage.showTexts("[data-menu=item] menu-block menu-label", ["Change the DNS of the web front", "magic-devops", "Web services"]);
		assertEqual(hubStage.entryKeys("item"), ["open:board/b1", "work-order:b1", "work-withdraw:b1", "node:board/b2", "node:people/p4", "node:groups/g2"], "entries");
		await pressTile(hubStage, "board/b1");
		await hubStage.showTexts("screen.document header-body b", ["Renew the certificates of the farm"]);
		await hubStage.showTexts("screen.document .address", ["b1"]);
		await hubStage.showTexts("screen.document view-block > *", ["Renew the certificates of the farm", "What is to be done, and when it is done:", "the list of hostsone run on web-1", "A run that fails changes nothing."]);
		await hubStage.press("screen.document header-side button.button-close");
		await hubStage.find("button.fold[data-arg=blocked][aria-expanded=true]");
	},

	async "a search goes through every list, and opens a document"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "farm");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Farm", "Renew the certificates of the farm", "Deploy to a host", "Deploy: one host at a time", "Who answers for the farm"]);
		await pressTile(hubStage, "documents/k3");
		await hubStage.find("[data-menu=document]");
		await pressTile(hubStage, "documents/k3");
		await hubStage.showTexts("screen.document header-body b", ["Who answers for the farm"]);
		await hubStage.press("screen.document header-side button.button-close");
		assertEqual(hubStage.findAll("input[name=find]")[0].value, "farm", "the words after Close");
		await hubStage.press("header-side button.button-clear");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Portal screens", "Certificate renewal", "Weekly review"]);
		assertEqual(hubStage.frameWindow.document.activeElement.name, "find", "the focus after Clear");
		await hubStage.type("screen.index input[name=find]", "zz");
		await hubStage.showTexts(TILE_NAMES, []);
	},

	async "a task of Jira and a page of Confluence are found and read in the demo, and only by an administrator of the whole rig"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "backup");
		await hubStage.showTexts(TILE_NAMES, ["The backup of web-2 is late", "How the backup works"]);
		await pressTile(hubStage, "jira/HALL-12");
		await hubStage.pressEntry("outside/open:jira/HALL-12");
		await hubStage.showTexts("screen.document .chips > .chip", ["Bug", "In Progress", "magic-devops"]);
		assertEqual(hubStage.findAll("screen.document .said").length, 2, "the comments");
		await hubStage.press("screen.document header-side button.button-close");
		await pressTile(hubStage, "confluence/42");
		await hubStage.pressEntry("outside/open:confluence/42");
		await hubStage.showTexts("screen.document th", ["Host", "Hour"]);
		await hubStage.press("screen.document header-side button.button-close");
		await hubStage.pressEntry("top/acting");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-g1");
		await hubStage.type("screen.index input[name=find]", "backup");
		await hubStage.showTexts(TILE_NAMES, []);
	},

	async "a row is found by all of the words, in any order"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "farm  build");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm"]);
	},

	async "a search is narrowed to one kind, and widened again"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "farm");
		await hubStage.press("index-header button[data-arg=documents]");
		await hubStage.showTexts(TILE_NAMES, ["Deploy: one host at a time", "Who answers for the farm"]);
		await hubStage.showTexts("index-list > index-header > small", ["2"]);
		await hubStage.type("screen.index input[name=find]", "farm zz");
		await hubStage.find("index-list p[data-t=s-find-nothing]");
		await hubStage.press("index-header button[data-arg=documents]");
		await hubStage.type("screen.index input[name=find]", "farm");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).length === 6, "every kind again");
		await hubStage.press("index-header button[data-arg=documents]");
		await hubStage.press("header-side button.button-clear");
		await hubStage.type("screen.index input[name=find]", "farm");
		await hubStage.until(() => hubStage.texts(TILE_NAMES).length === 6, "every kind after Clear");
	},

	async "a search is narrowed to the kind of the open screen"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "fa");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm"]);
		await hubStage.type("screen.index input[name=find]", "farm");
		await hubStage.press("index-header button[data-arg=sessions]");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm"]);
	},

	async "the search stands on an opened record too"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.type("screen.index input[name=find]", "farm");
		await pressTile(hubStage, "documents/k3");
		await hubStage.find("[data-menu=document]");
		await pressTile(hubStage, "documents/k3");
		await hubStage.press("screen.document header-side button.button-find");
		await hubStage.find("screen.index");
		const findInput = hubStage.frameWindow.document.activeElement;
		assertEqual([findInput.name, findInput.value], ["find", "farm"], "the field in focus, and its words");
	},

	async "a role shows its own workspace and what it may do"(hubStage) {
		await hubStage.open();
		await pressMode(hubStage, "sessions");
		await hubStage.pressEntry("top/acting");
		assertEqual([hubStage.entryKeys("roles"), hubStage.texts("[data-menu=roles] menu-label")], [["tier-owner:tier-owner:*", "tier-client:tier-client:product-g1", "tier-contact:tier-contact:product-g2"], ["Farm", "Web services"]], "the roles offered");
		await hubStage.pressEntry("roles/tier-client:tier-client:product-g1");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Weekly review"]);
		await hubStage.showTexts("[data-menu-key=\"top/acting\"] menu-value", [" [Farm]"]);
		await pressMode(hubStage, "actions");
		await hubStage.showTexts(TILE_NAMES, ["Sync sources", "Build changed projects", "Add a lamp", "Find a lamp"]);
		await pressTile(hubStage, "actions/a1");
		await hubStage.find("[data-menu-key=\"action/run:a1\"]");
		await hubStage.actIn("tier-contact:tier-contact:product-g2");
		await hubStage.showTexts(TILE_NAMES, ["Add a lamp", "Find a lamp"]);
		await hubStage.actIn("tier-owner:tier-owner:*");
		await hubStage.showTexts(TILE_NAMES, ["Sync sources", "Build changed projects", "Deploy to a host", "Publish the library", "Restart a host", "Add a lamp", "Find a lamp"]);
		await hubStage.actIn("tier-client:tier-client:product-g1");
		await pressMode(hubStage, "sessions");
		await hubStage.showTexts(TILE_NAMES, ["Night build of the farm", "Weekly review"]);
		assertEqual(hubStage.entryKeys("index-mode").filter((entryKey) => entryKey.startsWith("launch")), [], "a client launches nothing");
	},

	async "what was changed in one role is so in the next"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.pressEntry("session/pause:s1/pause");
		await hubStage.actIn("tier-client:tier-client:product-g1");
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.find("[data-menu-key=\"session/open:sessions/s1\"]");
		await hubStage.actIn("tier-owner:tier-owner:*");
		await pickTile(hubStage, "sessions", "sessions/s1");
		assertEqual(hubStage.entryKeys("session").includes("resume:s1/resume"), true, "the session is paused still");
	},

	async "the role is the same after the page is opened again"(hubStage) {
		await hubStage.open({ keptValues: { "portal.role": "tier-contact:product-g2", "portal.mode": "sessions" } });
		await hubStage.showTexts(TILE_NAMES, ["Portal screens", "Certificate renewal"]);
	},

	async "a part: fields declared once stand in a table, a view and a form, and a block stands in the view"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part [data-kind=table] th", ["Lamp", "State", "Lit for", ""]);
		assertEqual([hubStage.texts("screen.part [data-kind=record] > dl > dt"), hubStage.texts("screen.part [data-kind=record] > dl > dd").slice(0, 3)], [["Lamp", "State", "Lit for", "Act"], ["Office", "off", "2 min"]], "the view");
		await hubStage.press("screen.part [data-kind=record] [data-kind=menu] button");
		await hubStage.confirmBox("confirm");
		await hubStage.until(() => hubStage.texts("screen.part [data-kind=record] > dl > dd")[1] === "on", "the lamp switched from the view");
	},

	async "a part: of two forms a person opens one, and sends it"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part [data-kind=select] summary", ["Add a lamp", "Find a lamp", "Clear out"]);
		assertEqual(hubStage.findAll("screen.part [data-kind=select] details[open]").length, 0, "both closed");
		await hubStage.press("screen.part [data-kind=select] details:nth-of-type(2) > summary");
		await hubStage.press("screen.part [data-kind=select] details:nth-of-type(1) > summary");
		await hubStage.showTexts("screen.part [data-kind=select] details[open] > summary", ["Add a lamp"]);
		assertEqual(hubStage.texts("form[data-form=part-lamps-add] label"), ["Lamp", "State", "Lit for"], "the fields");
		await hubStage.type("form[data-form=part-lamps-add] input", "Stairs");
		await hubStage.press("form[data-form=part-lamps-add] button[type=submit]");
		await hubStage.showTexts("screen.part [data-kind=table] td:nth-child(1)", ["Hall", "Office", "Stairs"]);
		assertEqual(hubStage.texts("screen.part [data-kind=table] tr:last-child td").slice(0, 3), ["Stairs", "off", "0 sec"], "the lamp added");
	},

	async "a part: what takes a lamp away shows its plan and asks for a word"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.press("screen.part button[data-arg=\"3/1\"]");
		await hubStage.pressEntry("part-row/part-item-2:3/1/2");
		await hubStage.showTexts("modal-screen form-review dd", ["Office", "off", "2 min"]);
		assertEqual(hubStage.texts("modal-screen form-review form-hint"), ["Office"], "the word");
		await hubStage.press("modal-screen form-commands button[type=submit]");
		assertEqual((await hubStage.find("modal-screen form-review input")).getAttribute("aria-invalid"), "true", "with no word");
		assertEqual(hubStage.texts("screen.part [data-kind=table] td:first-child"), ["Hall", "Office"], "nothing is taken");
		await hubStage.type("modal-screen form-review input", "Office");
		await hubStage.confirmBox("confirm");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Hall"]);
	},

	async "a part: a form shows its plan before it runs, and a new one after a change"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.press("screen.part [data-kind=select] details:nth-of-type(3) > summary");
		await hubStage.type("form[data-form=part-lamps-clear] input", "10");
		await hubStage.press("form[data-form=part-lamps-clear] button[type=submit]");
		await hubStage.showTexts("form[data-form=part-lamps-clear] form-review p", ["No lamp goes."]);
		await hubStage.type("form[data-form=part-lamps-clear] input", "600");
		assertEqual(hubStage.findAll("form[data-form=part-lamps-clear] form-review").length, 0, "the old plan is gone");
		await hubStage.press("form[data-form=part-lamps-clear] button[type=submit]");
		await hubStage.showTexts("form[data-form=part-lamps-clear] form-review td:not(.row-menu)", ["Office", "off", "2 min"]);
		assertEqual(hubStage.findAll("form[data-form=part-lamps-clear] form-review button").length, 0, "a plan offers nothing to press");
		await hubStage.press("form[data-form=part-lamps-clear] button[type=submit]");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Hall"]);
	},

	async "a part: its table, the menu of a row, a box and a form"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/open-part:lamps");
		await hubStage.showTexts("screen.part [data-kind=table] td:not(:last-child)", ["Hall", "on", "1 hr 30 min", "Office", "off", "2 min"]);
		assertEqual([hubStage.texts("screen.part [data-kind=figures] dt"), hubStage.texts("screen.part [data-kind=chart] th").length, hubStage.texts("screen.part [data-kind=markdown] li").length], [["Lamps", "Used today", "Broken"], 4, 2], "figures, chart and text");
		assertEqual(hubStage.findAll("screen.part [data-kind=table] td[data-column]").map((cellNode) => cellNode.dataset.column), ["Lamp", "State", "Lit for", "Lamp", "State", "Lit for"], "the column of each cell");
		await hubStage.press("screen.part button[data-arg=\"3/1\"]");
		await hubStage.showTexts("[data-menu=part-row] menu-label", ["Switch", "Rename", "Take away"]);
		await hubStage.pressEntry("part-row/part-item-0:3/1/0");
		await hubStage.showTexts("modal-screen header-body b", ["Switch"]);
		await hubStage.confirmBox("confirm");
		await hubStage.showTexts("screen.part [data-kind=table] td:not(:last-child)", ["Hall", "on", "1 hr 30 min", "Office", "on", "2 min"]);
		await hubStage.press("screen.part button[data-arg=\"3/0\"]");
		await hubStage.pressEntry("part-row/part-item-1:3/0/1");
		assertEqual((await hubStage.find("modal-screen input")).value, "Hall", "the value it starts with");
		await hubStage.type("modal-screen input", "Big hall");
		await hubStage.confirmBox("confirm");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Big hall", "Office"]);
		await hubStage.press("screen.part header-side button.button-reload");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Big hall", "Office"]);
		await hubStage.find("[data-menu-key=\"index-mode/open-part:lamps\"][aria-pressed=true]");
		await hubStage.actIn("tier-client:tier-client:product-g1");
		await hubStage.showTexts("screen.part [data-kind=table] td:first-child", ["Big hall", "Office"]);
		await hubStage.press("screen.part header-side button.button-close");
		await hubStage.find("screen.index");
	},

	async "the first language of the browser that the Hub speaks is taken"(hubStage) {
		await hubStage.open({ keptValues: { "portal.lang": "browser" }, prepareWindow: (frameWindow) => Object.defineProperty(frameWindow.navigator, "languages", { value: ["mi-NZ", "ru-RU", "en-NZ"] }) });
		await hubStage.find("html[lang=ru]");
	},

	async "every language says every text of the page"(hubStage) {
		await hubStage.open();
		await hubStage.findEntry("interface/interface-language:en");
		const languageNames = hubStage.entryKeys("interface").flatMap((entryKey) => entryKey.match(/^interface-language:(..)$/)?.[1] ?? []), saidKeys = {};
		assertEqual(languageNames, ["en", "de", "it", "ru"], "the languages");
		for (const languageName of languageNames) {
			await hubStage.pressEntry(`interface/interface-language:${languageName}`);
			await hubStage.find(`html[lang=${languageName}]`);
			const languageSheet = [...hubStage.frameWindow.document.styleSheets].find((pageSheet) => pageSheet.href?.includes(`portal-lang-${languageName}.css`));
			saidKeys[languageName] = [...languageSheet.cssRules].flatMap((layerRule) => [...layerRule.cssRules ?? []]).filter((textRule) => /^"[^"]/.test(textRule.style.content)).map((textRule) => textRule.selectorText);
		}
		assertEqual(languageNames.map((languageName) => [languageName, saidKeys.en.filter((textKey) => !saidKeys[languageName].includes(textKey)), saidKeys[languageName].length === saidKeys.en.length]), languageNames.map((languageName) => [languageName, [], true]), "the texts that a language lacks");
	},

	async "no text of the page stands beside the same text of the library"(hubStage) {
		await hubStage.open({ keptValues: { "portal.lang": "ru" } });
		await hubStage.find("html[lang=ru]");
		const pageDocument = hubStage.frameWindow.document, languageRules = [...[...pageDocument.styleSheets].find((pageSheet) => pageSheet.href?.includes("portal-lang-ru.css")).cssRules];
		const textsOf = (ruleList) => ruleList.flatMap((layerRule) => [...layerRule.cssRules ?? []]).filter((textRule) => /^"[^"]/.test(textRule.style?.content));
		const pageTexts = textsOf(languageRules), libraryTexts = textsOf(languageRules.flatMap((importRule) => [...importRule.styleSheet?.cssRules ?? []])).filter((textRule) => textRule.selectorText.endsWith("::before"));
		assertEqual([pageTexts.length > 0, libraryTexts.length > 0], [true, true], "the texts of both");
		assertEqual(libraryTexts.flatMap(({ selectorText }) => {
			// an element for each part of the selector, one inside the other
			let innerNode = pageDocument.body;
			for (const nodePart of selectorText.replace("::before", "").replace(/:is\(([^,()]*),[^()]*\)/gu, "$1").replace(/:[a-z-]+\([^()]*\)/gu, "").split(/[ >]+/u)) {
				innerNode = innerNode.appendChild(pageDocument.createElement(/^[a-z][a-z0-9-]*/u.exec(nodePart)?.[0] ?? "span"));
				innerNode.classList.add(...[...nodePart.matchAll(/\.([\w-]+)/gu)].map((classMatch) => classMatch[1]));
			}
			return pageTexts.some((textRule) => textRule.selectorText.endsWith("::after") && innerNode.matches(textRule.selectorText.replace("::after", ""))) ? [selectorText] : [];
		}), [], "said twice");
	},

	async "looks and languages change at once, and the browser keeps them"(hubStage) {
		await hubStage.open();
		for (const lookName of ["simple", "boring", "desktop", "soft", "baseline"]) {
			await hubStage.pressEntry(`interface/interface-look:${lookName}`);
			await hubStage.find(`link#look[href$="mlt261-styles/mlt-style-${lookName}.css"]`);
			await hubStage.find(`[data-menu-key="interface/interface-look:${lookName}"][aria-checked=true]`);
			assertEqual(localStorage.getItem("portal.look"), lookName, "the look kept");
		}
		for (const [languageName, shownLanguage] of [["ru", "ru"], ["de", "de"], ["it", "it"], ["en", "en"], ["browser", null], ["system", null]]) {
			const entryKey = `interface/interface-language${shownLanguage ? "" : `-${languageName}`}:${languageName}`;
			await hubStage.pressEntry(entryKey);
			await hubStage.find(`[data-menu-key="${entryKey}"][aria-checked=true]`);
			shownLanguage && await hubStage.find(`html[lang=${shownLanguage}]`);
		}
		assertEqual(JSON.parse(localStorage.getItem("portal.open")), ["+interface"], "the menu that was unfolded");
		assertEqual(hubStage.findAll("context-body [data-menu]").map((menuNode) => menuNode.dataset.menu).slice(-2), ["account", "interface"], "the last menus");
		assertEqual(hubStage.frameWindow.getComputedStyle(await hubStage.findEntry("interface/interface-look:soft"), "::before").maskImage, "none", "the ring of a choice is seen whole");
	},

	async "another language is chosen: the times and numbers on screen follow at once"(hubStage) {
		const timesIn = (languageName) => hubStage.findAll("screen.index panel-board time").map((timeNode) => new Date(timeNode.dateTime).toLocaleDateString(languageName, { dateStyle: "medium", timeZone: "UTC" }));
		await hubStage.open({ keptValues: { "portal.lang": "en" } });
		await hubStage.find("screen.index panel-board time");
		assertEqual(hubStage.texts("screen.index panel-board time"), timesIn("en"), "the times before");
		await hubStage.pressEntry("interface/interface-language:de");
		await hubStage.until(() => timesIn("de").length > 0 && hubStage.texts("screen.index panel-board time").join() === timesIn("de").join(), "the times of the Dashboard in German");
		await hubStage.open({ keptValues: { "portal.lang": "en" }, addressTail: `#chart:${encodeURIComponent(JSON.stringify({ chart: "token-trend" }))}` });
		await hubStage.until(() => /\d,\d{3},\d{3}/.test(hubStage.texts("screen.document chart-legend").join()), "the numbers of the chart in English");
		await hubStage.pressEntry("interface/interface-language:de");
		await hubStage.until(() => /\d\.\d{3}\.\d{3}/.test(hubStage.texts("screen.document chart-legend").join()), "the numbers of the chart in German");
	},

	async "the size of the text is chosen in the menu, and holds at the next start"(hubStage) {
		const readSize = () => parseFloat(hubStage.frameWindow.getComputedStyle(hubStage.findAll("screen.index index-list button.tile > b")[0]).fontSize), sizeKey = "interface/interface-size";
		await hubStage.open();
		await hubStage.find("screen.index index-list button.tile > b");
		const startSize = readSize(), sizeNode = await hubStage.findEntry(sizeKey);
		await hubStage.type(`[data-menu-key="${sizeKey}"]`, "150");
		sizeNode.dispatchEvent(new hubStage.frameWindow.Event("change", { bubbles: true }));
		await hubStage.until(() => Math.abs(readSize() - startSize * 1.5) < .1, "the text larger by half");
		await hubStage.until(() => localStorage.getItem("portal.text-size") === "150", "the size kept");
		await hubStage.open({ keptValues: { "portal.text-size": "150" } });
		await hubStage.until(() => hubStage.findAll("screen.index index-list button.tile > b").length > 0 && Math.abs(readSize() - startSize * 1.5) < .1, "the size at the next start");
	},

	async "with the largest text on a phone the state of a row leaves the title its room"(hubStage) {
		const isUnder = () => { const [stateNode] = hubStage.findAll("index-list button.tile > i"); return stateNode.getBoundingClientRect().top >= stateNode.parentNode.querySelector("b").getBoundingClientRect().bottom - 1; };
		for (const [sizeText, isStateUnder] of [["100", false], ["150", true]]) {
			await hubStage.open({ keptValues: { "portal.text-size": sizeText } });
			hubStage.frameWindow.frameElement.style.inlineSize = "375px";
			await hubStage.find("index-list button.tile > i");
			await hubStage.until(() => isUnder() === isStateUnder, `the state under the title with ${sizeText} percent: ${isStateUnder}`);
		}
	},

	async "the Hub starts where the sheet of the language does not come"(hubStage) {
		await hubStage.open({ keptValues: { "portal.lang": "de" }, prepareWindow(frameWindow) {
			const { insertBefore } = frameWindow.Node.prototype;
			frameWindow.Node.prototype.insertBefore = function (newNode, nextNode) {
				if (newNode.localName === "link" && newNode.href.includes("portal-lang-de")) { newNode.dispatchEvent(new frameWindow.Event("error")); return newNode; }
				return insertBefore.call(this, newNode, nextNode);
			};
		} });
		await hubStage.find("screen.index index-list > *");
	},

	async "the head of a menu has its picture, and an entry that asks first says so"(hubStage) {
		await hubStage.open();
		await pickTile(hubStage, "sessions", "sessions/s1");
		assertEqual(["session", "index-mode", "account"].map((menuName) => hubStage.findAll(`[data-menu=${menuName}] > menu-head > button`)[0].dataset.icon), ["session", "menu", "person"], "pictures");
		assertEqual(["session/stop:sessions/s1", "session/open:sessions/s1"].map((entryKey) => Boolean(hubStage.findAll(`[data-menu-key="${entryKey}"] menu-asks`)[0])), [true, false], "what asks");
	},

	async "the head of a block has the picture of what stands under it"(hubStage) {
		await hubStage.open();
		const headPictures = (headSelector) => hubStage.findAll(headSelector).map((headNode) => headNode.dataset.i);
		await hubStage.until(() => headPictures("index-list > index-header").length === 7, "the heads of the first screen");
		assertEqual(headPictures("index-list > index-header"), ["question", "warn", "warn", "warn", "action", "session", "task"], "the first screen");
		for (const [modeName, ...wantedPictures] of [["groups", "group", "person", "warn"], ["people", "group"], ["sessions", "session"], ["actions", "action"], ["tasks", "task"], ["dispatch", "line"]]) {
			await pressMode(hubStage, modeName);
			await hubStage.until(() => headPictures("index-list > index-header").length > 0, `the heads of ${modeName}`);
			assertEqual([...new Set(headPictures("index-list > index-header"))], wantedPictures, modeName);
		}
		await pressMode(hubStage, "sessions");
		await hubStage.press("button.tile[data-arg=\"sessions/s1\"]");
		await hubStage.press("button.tile[data-arg=\"sessions/s1\"]");
		await hubStage.find("screen.session .card > h2");
		assertEqual(headPictures("screen.session .card > h2"), ["person", "task", "message"], "the cards of a session");
	},

	async "a box has the picture and the colours of what it is about"(hubStage) {
		await hubStage.open();
		hubStage.frameWindow.document.documentElement.style.colorScheme = "light";
		await hubStage.pressEntry("index-mode/create-group");
		const colourOf = (nodeSelector) => hubStage.frameWindow.getComputedStyle(hubStage.findAll(nodeSelector)[0]).backgroundColor;
		assertEqual([hubStage.findAll("modal-screen")[0].dataset.tone, hubStage.findAll("modal-screen view-image")[0].dataset.i], ["group", "group"], "of a workspace");
		assertEqual([colourOf("modal-screen"), colourOf("modal-head")], ["rgb(204, 255, 255)", "rgb(0, 51, 85)"], "its colours");
		await hubStage.press("modal-screen button.button-cancel");
		await hubStage.pressEntry("account/logout");
		assertEqual(hubStage.findAll("modal-screen")[0].dataset.tone, "logout", "of leaving");
		await hubStage.press("modal-screen button.button-cancel");
		await pickTile(hubStage, "sessions", "sessions/s1");
		await hubStage.pressEntry("session/stop:sessions/s1");
		assertEqual([hubStage.findAll("modal-screen")[0].dataset.kind, colourOf("modal-head")], ["danger", "rgb(119, 0, 0)"], "of what cannot be undone");
		await hubStage.press("modal-screen button.button-cancel");
	},

	async "a row has an arrow to its menu, and the search field its glass"(hubStage) {
		await hubStage.open();
		const { getComputedStyle: styleOf } = hubStage.frameWindow;
		assertEqual(styleOf(await hubStage.find("index-list button.tile"), "::after").rotate, "-45deg", "the arrow");
		const [findBox] = hubStage.findAll("screen-head field-box");
		assertEqual([styleOf(findBox, "::before").maskImage.includes("search.svg"), parseFloat(styleOf(findBox.firstChild).borderRadius) > 10], [true, true], "the glass and the round ends");
	},

	async "the arrow of a row stands beside its state in the rows of the desktop style too"(hubStage) {
		await hubStage.open({ keptValues: { "portal.look": "desktop" } });
		const stateNode = await hubStage.find("index-list button.tile > i");
		const rowNode = stateNode.parentNode, rowStyle = hubStage.frameWindow.getComputedStyle(rowNode);
		assertEqual(rowStyle.gridTemplateColumns.split(" ").length, 6, "a column for each part");
		assertEqual(rowNode.getBoundingClientRect().right - stateNode.getBoundingClientRect().right > parseFloat(rowStyle.fontSize) * 1.5, true, "the room of the arrow");
	},

	async "beside the sign-in stands what the Hub is for, and its menu has a name"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.find("screen.login login-about p[data-t=s-intro]");
		assertEqual(hubStage.frameWindow.getComputedStyle(hubStage.findAll("[data-menu=interface] > menu-head > button")[0], "::after").content, "\"ABC ᭆ ✍\uFE0E\" / \"Interface\"", "signs that need no language, and the word that is read aloud");
	},

	async "the picture of a state stands over its text, and its commands have icons"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("interface/debug");
		await hubStage.pressEntry("interface/debug/show-screen");
		await hubStage.pressEntry("interface/debug/show-screen/show-offline:offline");
		assertEqual((await hubStage.find("screen.offline view-image")).dataset.i, "offline", "the picture");
		assertEqual(hubStage.findAll("screen.offline view-commands > button").map((commandNode) => commandNode.dataset.i), ["retry", "reset"], "the icons");
	},

	async "each screen of a state shows, and Home leads back"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("interface/debug");
		await hubStage.pressEntry("interface/debug/show-screen");
		await hubStage.pressEntry("interface/debug/show-screen/show-offline:offline");
		await hubStage.find("screen.offline p[data-t=s-offline]");
		for (const stateName of ["connecting", "error", "obsolete", "account", "wait", "unknown"]) {
			await hubStage.pressEntry(`interface/debug/show-screen/show-${stateName}:${stateName}`);
			await hubStage.find(`screen.${stateName} p[data-t=s-${stateName}]`);
		}
		await hubStage.press("screen.unknown view-commands button");
		await hubStage.find("screen.index");
		await hubStage.pressEntry("interface/debug/show-screen/show-account:account");
		await hubStage.showTexts("screen.account view-commands b", ["Rig owner"]);
		await hubStage.press("screen.account button.button-language");
		await hubStage.find("[data-menu-key=interface][aria-expanded=true]");
		await hubStage.pressEntry("interface/debug/show-screen/show-error:error");
		await hubStage.press("screen.error button.button-retry");
		await hubStage.find("screen.connecting");
		await hubStage.find("screen.index");
	},

	async "a guest is offered no work"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.press("screen.login button.button-demo");
		await hubStage.find("screen.index");
		assertEqual(hubStage.entryKeys("index-mode").slice(-3), ["open-part:lamps", "command-line", "ask-team"], "the entries of the lists");
		await pickTile(hubStage, "sessions", "sessions/s1");
		assertEqual(hubStage.entryKeys("session"), ["open:sessions/s1", "open-tab:sessions/s1", "node:groups/g1", "node:groups/g3"], "the entries of a session");
		await hubStage.pressEntry("session/open:sessions/s1");
		await hubStage.find("screen.session");
		assertEqual(hubStage.findAll("input[name=say]").length, 0, "the line to write in");
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		await hubStage.type("screen.login input", "ada@example.org");
		await hubStage.press("screen.login button.button-continue");
		await hubStage.showTexts("screen.login h1", ["ada@example.org"]);
		await hubStage.press("screen.login button.button-send-code");
		await hubStage.until(() => hubStage.findAll("screen.login input")[0] === hubStage.frameWindow.document.activeElement, "the focus in the code");
		await hubStage.press("screen.login button.button-back");
		await hubStage.press("screen.login button.button-have-code");
		await hubStage.type("form-row:nth-of-type(1) input", "123456");
		await hubStage.type("form-row:nth-of-type(2) input", "secret");
		await hubStage.press("screen.login button.button-login");
		await hubStage.find("screen.connecting");
		await hubStage.find("screen.index");
		await pickTile(hubStage, "questions", "questions/q2");
		assertEqual(hubStage.entryKeys("question"), ["node:sessions/s3"], "a client answers no permission");
	},

	async "sign in by e-mail and code, sign out, and look round as a guest"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("account/logout");
		await hubStage.confirmBox("logout");
		assertEqual((await hubStage.until(() => hubStage.findAll("screen.login login-ways button").length === 6 && hubStage.findAll("screen.login login-ways button"), "the ways to sign in")).map((wayNode) => wayNode.classList[0].slice(7)), ["key", "passkey", "google", "keycloak", "facebook", "demo"], "ways");
		await hubStage.type("screen.login input", "no address");
		await hubStage.press("screen.login button.button-continue");
		await hubStage.find("screen.login form-error.wrong");
		assertEqual(hubStage.findAll("screen.login input")[0].type, "email", "the keyboard for an address");
		await hubStage.type("screen.login input", "ada@example.org");
		await hubStage.press("screen.login button.button-continue");
		await hubStage.showTexts("screen.login h1", ["ada@example.org"]);
		await hubStage.press("screen.login button.button-send-code");
		await hubStage.until(() => hubStage.findAll("screen.login input")[0] === hubStage.frameWindow.document.activeElement, "the focus in the code");
		await hubStage.press("screen.login button.button-back");
		await hubStage.press("screen.login button.button-have-code");
		await hubStage.type("form-row:nth-of-type(1) input", "123456");
		await hubStage.type("form-row:nth-of-type(2) input", "secret");
		await hubStage.press("screen.login button.button-login");
		await hubStage.find("screen.connecting");
		await hubStage.find("screen.index");
		assertEqual(hubStage.entryKeys("index-mode").includes("launch"), false, "a client launches nothing");
		await hubStage.pressEntry("interface/debug");
		await hubStage.pressEntry("interface/debug/login");
		await hubStage.press("screen.login button.button-demo");
		await hubStage.find("screen.index");
	},

	async "a session is launched, and opens"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("index-mode/launch");
		await hubStage.find("modal-screen textarea");
		assertEqual(hubStage.findAll("modal-screen input[type=checkbox]").length, 3, "the members, and none chosen");
		await hubStage.press("modal-screen input[type=checkbox][value=magic-devops]");
		await hubStage.type("modal-screen form-row:has(> .label-goal) textarea", "Count the lamps");
		await hubStage.confirmBox("launch");
		await hubStage.showTexts("screen.session header-body b", ["Count the lamps"]);
		await hubStage.showTexts("screen.session .said", ["Rig ownerCount the lamps"]);
	},

	async "the other boxes of the account open and close"(hubStage) {
		await hubStage.open();
		await hubStage.pressEntry("account/link");
		await hubStage.type("modal-screen input", "rig-2");
		await hubStage.confirmBox("ok");
		await hubStage.pressEntry("account/settings");
		await hubStage.pressEntry("account/settings/tokens");
		await hubStage.find("modal-screen view-text[data-t=q-soon]");
		await hubStage.pressKey("modal-screen view-commands button", "Escape");
		await hubStage.absent("modal-screen");
		await hubStage.pressEntry("account/about");
		await hubStage.pressEntry("account/about/drop-account");
		await hubStage.press("modal-screen button.button-drop-account");
		await hubStage.find("screen.login");
		await hubStage.absent("modal-screen");
	},

	async "a reset forgets what the browser kept, and starts anew"(hubStage) {
		await hubStage.open({ addressTail: "#manage:s1" });
		await hubStage.find("screen.session");
		await hubStage.press("screen.session header-side button.button-minimise");
		await pressMode(hubStage, "tasks");
		localStorage.setItem("other", "stays");
		await hubStage.pressEntry("interface/reset");
		const oldDocument = hubStage.frameWindow.document;
		await hubStage.press("modal-screen button.button-reset");
		await hubStage.until(() => hubStage.frameWindow.document !== oldDocument && hubStage.findAll("screen.index").length === 1, "the new start");
		assertEqual([localStorage.getItem("portal.mode"), localStorage.getItem("other"), hubStage.frameWindow.location.hash], [null, "stays", ""], "what is kept");
	},

	async "an address opens its session, or its action with the values given"(hubStage) {
		await hubStage.open({ addressTail: "#manage:s2" });
		await hubStage.showTexts("screen.session header-body b", ["Portal screens"]);
		hubStage.frameWindow.location.hash = `#run:${encodeURIComponent("/deploy/host?host=web-2")}`;
		assertEqual((await hubStage.find("modal-screen select")).value, "web-2", "the value given");
		await hubStage.press("modal-screen form-commands button.button-cancel");
		await hubStage.find("index-menu button[data-arg=actions][aria-pressed=true]");
		for (const wrongHash of ["#run:/no/such", "#manage:none", "#other"]) {
			hubStage.frameWindow.location.hash = "";
			await hubStage.find("screen.index");
			hubStage.frameWindow.location.hash = wrongHash;
			await hubStage.find("screen.unknown");
		}
	},

	async "the pane over the page is a plain card that holds the page, and one beside the page leaves it free"(hubStage) {
		await hubStage.open();
		const frameNode = hubStage.frameWindow.frameElement;
		try {
			frameNode.style.width = "600px";
			const menuNode = await hubStage.find("screen.index header-side button.button-menu");
			menuNode.focus();
			await hubStage.press("screen.index header-side button.button-menu");
			const paneNode = await hubStage.find("context-screen.-lt-open"), pageNode = await hubStage.find("screen.index");
			await hubStage.until(() => pageNode.inert, "the page is held while the pane lies over it");
			assertEqual(hubStage.frameWindow.getComputedStyle(paneNode).backgroundImage, "none", "no stripes on the pane over the page");
			assertEqual(paneNode.contains(hubStage.frameWindow.document.activeElement), true, "the keyboard is in the pane");
			paneNode.dispatchEvent(new hubStage.frameWindow.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
			await hubStage.absent("context-screen.-lt-open");
			assertEqual([pageNode.inert, hubStage.frameWindow.document.activeElement === menuNode], [false, true], "Escape gives the page and the keyboard back");
			frameNode.style.width = "1100px";
			await hubStage.until(() => hubStage.frameWindow.getComputedStyle(paneNode).visibility === "visible", "the pane stands beside the page");
			const paneBox = paneNode.getBoundingClientRect(), bodyBox = (await hubStage.find("screen.index screen-body index-list, screen.index screen-body .tile")).getBoundingClientRect();
			assertEqual([pageNode.inert, bodyBox.right <= paneBox.left], [false, true], "both can be used, and neither covers the other");
		} finally {
			frameNode.style.width = "";
		}
	},

	async "the Interface menu: groups stand apart, the chosen row is seen at a glance, and each look shows itself"(hubStage) {
		await hubStage.open();
		await hubStage.press("screen.index header-side button.button-menu");
		await hubStage.press("[data-menu-key=interface]");
		const styleOf = (shownNode, partName) => hubStage.frameWindow.getComputedStyle(shownNode, partName);
		const lookRows = () => hubStage.findAll('[data-menu-key^="interface/interface-look"]');
		await hubStage.until(() => lookRows().length > 1, "the looks are offered");
		const [firstBlock, secondBlock] = hubStage.findAll("menu-section[data-menu=interface] > menu-block"), rowSize = parseFloat(styleOf(await hubStage.find('[data-menu-key^="interface/reset"]')).fontSize);
		assertEqual(secondBlock.getBoundingClientRect().top - firstBlock.getBoundingClientRect().bottom >= rowSize, true, "the room between two groups");
		for (const choiceRow of lookRows()) {
			assertEqual([parseFloat(styleOf(choiceRow).fontSize) === rowSize, choiceRow.getBoundingClientRect().height >= rowSize * 2, parseFloat(styleOf(choiceRow, "::before").width) >= rowSize * .9], [true, true, true], "letters, height and ring of a choice");
		}
		assertEqual(styleOf(await hubStage.find("menu-section[data-menu=interface] menu-heading")).opacity, "1", "a heading is no paler than its rows");
		for (const lookName of ["soft", "simple", "boring", "desktop", "baseline"]) {
			await hubStage.press(`[data-menu-key="interface/interface-look:${lookName}"]`);
			await hubStage.until(() => hubStage.frameWindow.document.documentElement.dataset.look === lookName, `the look ${lookName}`);
			// a style moves its colours, so they are read once they stand still
			await hubStage.until(() => hubStage.frameWindow.document.getAnimations().length === 0, "the colours stand");
			const rowGrounds = (chosenText) => lookRows().filter((choiceRow) => choiceRow.getAttribute("aria-checked") === chosenText).map((choiceRow) => [styleOf(choiceRow).backgroundColor, styleOf(choiceRow).backgroundImage]);
			const [[chosenColour, chosenImage]] = rowGrounds("true"), [[otherColour, otherImage]] = rowGrounds("false");
			assertEqual([chosenColour === otherColour, chosenImage === otherImage], [true, false], `${lookName}: the chosen row has the ground of the others and a mark over it`);
			// the middle of the picture or ring of a line, and where its words begin
			const linePlaces = hubStage.findAll("menu-section[data-menu=interface] :is(menu-heading, [role=radio], .menu-gauge)").map((lineNode) => {
				const lineStyle = styleOf(lineNode), pictureStyle = styleOf(lineNode, "::before"), pictureStart = lineNode.getBoundingClientRect().left + parseFloat(lineStyle.borderInlineStartWidth) + parseFloat(lineStyle.paddingInlineStart) + parseFloat(pictureStyle.marginInlineStart);
				return [pictureStart + parseFloat(pictureStyle.width) / 2, pictureStart + parseFloat(pictureStyle.width) + parseFloat(pictureStyle.marginInlineEnd) + parseFloat(lineStyle.columnGap)];
			});
			assertEqual([0, 1].map((placeIndex) => Math.max(...linePlaces.map((linePlace) => linePlace[placeIndex])) - Math.min(...linePlaces.map((linePlace) => linePlace[placeIndex])) < .5), [true, true], `${lookName}: rings stand under the pictures of the headings, and words under words`);
		}
		assertEqual(["browser", "system"].map((choiceName) => styleOf(hubStage.findAll(`[data-menu-key="interface/interface-language-${choiceName}:${choiceName}"]`)[0], "::after").content), ['"Browser language"', '"System language"'], "what decides the language");
		assertEqual(hubStage.findAll("menu-section[data-menu=interface] > menu-block > menu-heading").slice(0, 2).map((headingNode) => [headingNode.dataset.icon, styleOf(headingNode, "::after").content]), [["language", '"Language"'], ["palette", '"Look & Feel"']], "the names of the groups");
		assertEqual(hubStage.findAll("[data-menu-key^='interface/interface-look:'] look-sample").map((sampleNode) => sampleNode.dataset.look), ["baseline", "soft", "simple", "boring", "desktop"], "every look shows a sample of itself");
		assertEqual(styleOf(await hubStage.find("menu-section[data-menu=interface] > menu-head")).backgroundColor === styleOf(await hubStage.find("menu-section[data-menu=this-rig] > menu-head")).backgroundColor, false, "two neighbours have heads of their own");
	},

	async "the pane opens and closes"(hubStage) {
		await hubStage.open();
		await hubStage.press("screen.index header-side button.button-menu");
		await hubStage.find(".-lt-context-pane.-lt-open");
		await hubStage.press("[data-menu=top] menu-head button.button-close");
		await hubStage.absent(".-lt-context-pane.-lt-open");
		await hubStage.press("screen.index header-side button.button-menu");
		await hubStage.press("pane-shade");
		await hubStage.absent(".-lt-context-pane.-lt-open");
	},
	async "a chart of the Dashboard opens in its own view, and a changed setting changes its figures"(hubStage) {
		await hubStage.open();
		await hubStage.press("board-panel[data-panel=token-trend] panel-head > button");
		assertEqual((await hubStage.find("screen.document table tbody")).rows.length > 10, true, "a row a day");
		await hubStage.press("screen.document chart-dimension:nth-of-type(1) > :last-child input");
		await hubStage.until(() => !hubStage.findAll("screen.document chart-body")[0].textContent.includes("keeper-lamps"), "all as one source");
	}
});
