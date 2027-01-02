// Made-up rows. Nothing here was read from a rig.
/** Every moment is counted back from now, so that what goes and what waits do so for a believable time. */
const SAMPLE_NOW = Date.now() / 1000;
export const SAMPLE_ROWS = {
	groups: [{ id: "g1", name: "Farm", kind: "product", mine: false }, { id: "g2", name: "Web services", kind: "product", mine: false }, { id: "g3", name: "My watch list", mine: true }],
	people: [
		{ id: "p1", name: "Rig owner", note: "tier-owner", tiers: { g1: "tier-owner", g2: "tier-owner" }, role: "owner", groups: ["g1", "g2", "g3"] },
		{ id: "p2", name: "Guest reviewer", note: "tier-client", tiers: { g2: "tier-client" }, role: "contact", groups: ["g2"],
			grants: [{ tool: "Read", target: "/source/lamps/**", by: "human-owner", at: "2026-01-12T09:00:00Z", ends: "" }, { tool: "Edit", target: "/source/lamps/docs/**", by: "p1", at: "2026-02-03T14:30:00Z", ends: "2027-02-03T14:30:00Z" }] },
		{ id: "p3", name: "magic-coordinator", note: "member", tiers: {}, role: "member", groups: ["g1", "g2"] },
		{ id: "p4", name: "magic-devops", note: "member", tiers: {}, role: "member", groups: ["g1"] },
		{ id: "p5", name: "magic-frontender", note: "member", tiers: {}, role: "member", groups: ["g2"] }],
	sessions: [
		{ id: "s1", name: "Night build of the farm", member: "magic-devops", note: "opus", state: "running", groups: ["g1", "g3"], steps: [["done", "Pull the sources"], ["done", "Prepare the index"], ["now", "Build the images"], ["", "Report the result"]], said: [["magic-devops", "Sources pulled, 3 projects changed."], ["magic-devops", "Building the images now."]] },
		{ id: "s2", name: "Portal screens", member: "magic-frontender", note: "opus", state: "waiting", groups: ["g2", "g3"], steps: [["done", "Read the floor"], ["now", "Draw the index"], ["", "Draw one session"]], said: [["magic-frontender", "I need a choice on the order of the modes."]] },
		{ id: "s3", name: "Certificate renewal", member: "magic-devops", note: "sonnet", state: "paused", pause: "held", control: "gone", groups: ["g2"], steps: [["now", "Wait for the DNS change"]], said: [["magic-devops", "Paused until the DNS change is out."]] },
		{ id: "s4", name: "Weekly review", member: "magic-coordinator", note: "opus", state: "closed", groups: ["g1"], steps: [["done", "Read the board"], ["done", "Post the summary"]], said: [["magic-coordinator", "Done. The summary is posted."]] }],
	questions: [
		{ id: "q1", device: "s2", name: "Which mode opens first?", note: "magic-frontender, Portal screens", since: SAMPLE_NOW - 9000, state: "waiting", kind: "choice", options: ["Dashboard", "Sessions", "As I left it"], text: "The index can open on the dashboard, on the sessions, or where the person left it." },
		{ id: "q2", device: "s3", name: "May I restart the web server?", note: "magic-devops, Certificate renewal", item: "b2", since: SAMPLE_NOW - 5400, state: "waiting", kind: "permission", text: "The new certificate is read only at a restart. It takes about two seconds." },
		{ id: "project:shop:office-tools", kind: "project", tier: "tier-owner", name: "shop/office-tools", noteKey: "s-project-changed", since: SAMPLE_NOW - 5300, state: "waiting", options: [] }],
	actions: [
		{ id: "a1", groups: ["g1"], path: "/source/sync", name: "Sync sources", note: "shared, line source, queue", group: "Sources", line: "source", tier: "tier-client", fields: [] },
		{ id: "a2", groups: ["g1", "g2"], path: "/build/changed", name: "Build changed projects", note: "shared, line build, keep the latest", group: "Build", line: "build", tier: "tier-client", fields: [] },
		{ id: "a3", groups: ["g1"], path: "/deploy/host", name: "Deploy to a host", note: "farm, line deploy, one at a time", group: "Deploy", line: "deploy", tier: "tier-owner", fields: [{ name: "host", kind: "choice", label: "Host", options: ["web-1", "web-2"], required: true }, { name: "when", kind: "choice", label: "When", required: true, value: "now", options: [{ id: "now", name: "Now" }, { id: "at", name: "At a set time", hint: "The run waits in its line until then.", fields: [{ name: "day", kind: "day", label: "Date", required: true }, { name: "clock", kind: "clock", label: "Time", required: true }] }, { id: "quiet", name: "In the quiet hours", refusal: "No quiet hours are set for the farm." }] }, { name: "dry", kind: "flag", label: "Only print the plan" }] },
		{ id: "a4", groups: ["g2"], path: "/deploy/publish", name: "Publish the library", note: "web-ui, line publish, queue", group: "Deploy", line: "publish", tier: "tier-owner", fields: [{ name: "version", kind: "string", label: "Version", required: true }, { name: "tell", kind: "flag", label: "Tell the team" }, { name: "room", kind: "choice", label: "Where", options: ["web", "all"], required: true, when: { field: "tell", is: [true] } }] },
		{ id: "a5", groups: ["g1"], path: "/deploy/host/restart", name: "Restart a host", note: "shared, line deploy, one at a time", group: "Deploy", line: "deploy", tier: "tier-owner", fields: [{ name: "host", kind: "choice", label: "Host", options: ["web-1", "web-2"], required: true }] }],
	tasks: [
		{ id: "t3", name: "Build changed projects", action: "a2", line: "build", note: "webhook", state: "running", log: ["Pulled 3 changed projects.", "Building farm/images ..."] },
		{ id: "t4", name: "Build changed projects", action: "a2", line: "build", note: "webhook", state: "queued", log: [] },
		{ id: "t2", name: "Deploy to a host", action: "a3", line: "deploy", note: "Rig owner", exitStatus: 1, state: "failed", log: ["Connecting to web-2 ...", "web-2: no space left on the disk.", "Exit status 1."] },
		{ id: "t1", name: "Sync sources", action: "a1", line: "source", note: "schedule", exitStatus: 0, state: "done", log: ["12 repositories read, 3 changed.", "Exit status 0."] }],
	data: [{ id: "d1", name: "Backlog", note: "31 items" }, { id: "d2", name: "Vault", note: "12 epics" }],
	plans: [
		{ id: "e1", name: "New hosts for the mail", note: "epic-new-hosts", planKind: "epic", planState: "running", doneCount: 5, totalCount: 9, openParts: ["S1 - The move of the mailboxes (3 open)", "S2 - The old hosts (1 open)"], text: "# New hosts for the mail\n\nEvery mailbox moves with **no** message lost.\n\n## S1 - The move of the mailboxes\n\n1. The largest ones at night.\n2. A check of each after its move.\n3. The list of who was told.\n\n## S2 - The old hosts\n\n1. They stand for a month, then go.\n\n## Done\n\n- The new hosts answer." },
		{ id: "e2", name: "The week of the move", note: "planning-week-of-the-move", planKind: "plan", planState: "preparing", doneCount: 1, totalCount: 2, openParts: ["Q2. Who is there on Sunday?"], text: "# The week of the move\n\n## Questions\n\n- Q2. Who is there on Sunday?" },
		{ id: "e3", name: "The goals of this week", note: "note-daily-state-and-lock", planKind: "goal", planState: "unknown", doneCount: 0, totalCount: 0, openParts: [], text: "# The goals of this week\n\n- Move every mailbox.\n- Close the old hosts." },
		{ id: "e4", name: "Wishes for the mail", note: "mail.backlog", planKind: "backlog", planState: "unknown", doneCount: 0, totalCount: 0, openParts: [], text: "# Wishes for the mail\n\n- A search in old messages." },
		{ id: "e5", name: "A second line to the hosts", note: "proposal-second-line", planKind: "proposal", planState: "unknown", doneCount: 0, totalCount: 0, openParts: [], text: "# A second line to the hosts\n\nThe first line failed twice this month." }
	],
	routines: [
		{ id: "magic-coordinator.morning.routine.md", name: "The morning round", note: "magic-coordinator.morning.routine.md", member: "magic-coordinator", startState: "ready", runsAt: "09:00", places: [{ side: "executors", entry: "magic-coordinator", how: "named", members: ["magic-coordinator"] }], text: "# The morning round\n\n1. Read what changed since yesterday.\n2. Say what waits for a person." },
		{ id: "magic-architect.review.routine.md", name: "Review of a design", note: "magic-architect.review.routine.md", member: "magic-devops", startState: "members", isTogether: true, places: [{ side: "executors", entry: "magic-?", how: "choose", members: ["magic-coordinator", "magic-devops", "magic-frontender"] }, { side: "participants", entry: "magic-devops", how: "named", members: ["magic-devops"] }], text: "# Review of a design\n\n1. Read the design **whole**.\n2. Name what breaks first.\n3. Say yes, or what must change." }
	],
	places: [{ id: "l1", name: "This rig", note: "/work/rig", placeKind: "workspace", isHere: true, sessionCount: 2 }, { id: "l2", name: "web-1", note: "/work/web-1", placeKind: "workspace" }],
	schedule: [{
		id: "now", day: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()], time: new Date().toTimeString().slice(0, 5), zone: "", next: null, plan: { start: "06:00", until: "23:00", days: ["mon", "tue", "wed", "thu", "fri"], weekend: ["sat", "sun"] },
		flags: [["worktime", new Date().getDay() % 6 === 0 || new Date().getHours() > 5], ["weekend", false], ["holidays", false], ["holding", false], ["emergency", false], ["overtime", false], ["learning", true], ["supervised", false], ["idle-tasks", false], ["planned-maintenance", false]].map(([flagName, holds]) => ({ name: flagName, holds, until: 0 })),
		week: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((dayName, dayIndex) => ({ day: dayName, hours: Array.from({ length: 24 }, (_, hourNumber) => dayIndex > 4 ? "weekend" : hourNumber > 5 && hourNumber < 23 ? "worktime" : "") }))
	}, { id: "vacation:magic-tester", name: "magic-tester", flag: "vacation", by: "Rig owner", until: Date.now() / 1000 + 259200 }],
	subsystems: [[".local", "installed", "base"], ["system", "installed", "shared"], ["deploy", "installed", "", "update", "uninstall"], ["source", "installed", "runner", "update"], ["agents", "installed", "console", "update"], ["remote", "missing", "", "install"]].map(([subsystemName, installState, roleName, ...actNames]) => ({ id: subsystemName, name: subsystemName, installState, role: roleName, acts: actNames })),
	deploys: [{ id: "tools:site", name: "tools/site", targetCount: 2, state: "failed", lastAt: Date.now() / 1000 - 7100 }, { id: "tools:mail", name: "tools/mail", targetCount: 1 }],
	hosts: [{ id: "web-1.example.org:22", name: "web-1.example.org:22", projects: ["tools/site", "tools/mail"], checkState: "reached", at: Date.now() / 1000 - 5400, reached: Date.now() / 1000 - 5400 }, { id: "web-2.example.org:22", name: "web-2.example.org:22", projects: ["tools/site"], checkState: "unknown", at: Date.now() / 1000 - 5400, reached: Date.now() / 1000 - 190000 }],
	routing: [{ id: "tools:gate", name: "tools/gate", host: "gate.example.org:27", appliedAt: Date.now() / 1000 - 90000, waitingCount: 3 }, { id: "tools:fence", name: "tools/fence", host: "fence.example.org:27", waitingCount: 0 }],
	consoles: [{ id: "c1", name: "Source console", note: "sync, prepare, ingest" }, { id: "c2", name: "Deploy console", note: "deploy side" }],
	config: [{ id: "o1", name: "Working hours", note: "09:00 to 18:00" }, { id: "o2", name: "Models", note: "one for each tier" }],
	manuals: [{ id: "m1", name: "How a session works", note: "tools/sessions", manualKind: "user", text: "# How a session works\n\nA session is one piece of work, with its steps and what was said.\n\n- It **waits** when a person must answer.\n- It ends when its work is done." }],
	helps: [{ id: "LampSwitch.fn.sh", name: "LampSwitch.fn.sh", note: "tools/lamps", member: "Turns the lamps of a hall on and off.", text: "~~~~\nLampSwitch.fn.sh --on <hall>\nLampSwitch.fn.sh --off\n~~~~\n\n## Summary:\n\nTurns the lamps of a hall on and off." }],
	stuck: [
		{ id: "session:s3", kind: "session", source: "s3", name: "Certificate renewal", member: "Rig owner", state: "paused", since: SAMPLE_NOW - 7000, holds: 2, device: "s3", groups: ["g2"] },
		{ id: "item:b1", kind: "item", source: "b1", name: "Renew the certificates of the farm", member: "the DNS change", state: "", since: SAMPLE_NOW - 280000, holds: 1, device: "", groups: ["g2"] },
		{ id: "question:q1", kind: "question", source: "q1", name: "Which mode opens first?", member: "Rig owner", state: "", since: SAMPLE_NOW - 9000, holds: 0, device: "s2", groups: ["g2"] },
		{ id: "review:b3", kind: "review", source: "b3", name: "Draw the inbox", member: "magic-coordinator", state: "", since: SAMPLE_NOW - 86400, holds: 0, device: "", groups: ["g2"] },
		{ id: "run:s3", kind: "run", source: "s3", name: "magic-devops", member: "certificate-renewal", state: "failed", since: SAMPLE_NOW - 6480, holds: 0, device: "s3", run: "41", groups: ["g2"] }],
	runs: [
		{ id: "45", name: "magic-frontender", note: "portal-screens", device: "s2", runState: "starting", state: "starting", started: SAMPLE_NOW - 20, ended: "" },
		{ id: "44", name: "magic-devops", note: "night-build", device: "s1", runState: "going", state: "running", started: SAMPLE_NOW - 2520, ended: "" },
		{ id: "41", name: "magic-devops", note: "certificate-renewal", device: "s3", runState: "failed", state: "failed", started: SAMPLE_NOW - 7200, ended: SAMPLE_NOW - 6480 },
		{ id: "40", name: "magic-coordinator", note: "weekly-review-of-the-board-and-of-every-note-left-on-it", device: "s4", runState: "done", state: "done", started: SAMPLE_NOW - 345600, ended: SAMPLE_NOW - 72000 },
		{ id: "39", name: "magic-frontender", note: "draw-the-inbox", device: "s2", runState: "open", state: "unclosed", started: SAMPLE_NOW - 90000, ended: "" }],
	closed: [
		{ id: "c3", name: "magic-frontender", note: "draw-the-inbox", started: SAMPLE_NOW - 93600, closed: SAMPLE_NOW - 86400, word: "The inbox is drawn and handed back.\n\nWaits for its acceptance." },
		{ id: "c2", name: "magic-devops", note: "night-build", started: SAMPLE_NOW - 129600, closed: SAMPLE_NOW - 126000, word: "All images are built. 3 projects changed, none failed." },
		{ id: "c1", name: "magic-coordinator", note: "weekly-review", started: SAMPLE_NOW - 608400, closed: SAMPLE_NOW - 604800, word: "The board is read and the summary is posted." }],
	asks: [
		{ id: "a4", kind: "question", name: "Is the certificate renewed?", text: "Is the certificate of the web server renewed?", asked: SAMPLE_NOW - 19000, askState: "answered", answered: SAMPLE_NOW - 13900, by: "magic-devops", isSeen: false,
			answer: "Not yet. It waits for one **change of the DNS**.\n\n## What happens next\n\n1. The DNS change goes out.\n2. The certificate is renewed the same night.\n\n- The web server is restarted once, which takes about two seconds.\n- Nothing is needed from you.\n\n| Host | Certificate ends |\n|---|---|\n| web-1 | in nine days |\n| web-2 | in nine days |\n\n> The old certificate stays in use until the new one is read." },
		{ id: "feature-request:1", kind: "feature", name: "Files of the rig", text: "I look up the lamp plans there.", asked: SAMPLE_NOW - 50000, askState: "open", outcome: "waiting", answer: "", answered: "", by: "", isSeen: true },
		{ id: "a3", kind: "give", name: "Add a second lamp to the hall", text: "Add a second lamp to the hall, next to the door.", asked: SAMPLE_NOW - 82800, askState: "open", answer: "", answered: "", by: "" },
		{ id: "a2", kind: "order", name: "The hall plan before the night build", text: "Please draw the hall plan before the night build is measured.", asked: SAMPLE_NOW - 180000, askState: "taken", answer: "", answered: "", by: "" },
		{ id: "a1", kind: "withdraw", name: "The weekly summary is not needed", text: "Nobody reads the weekly summary any more.", asked: SAMPLE_NOW - 450000, askState: "open", answer: "", answered: "", by: "" }],
	board: [
		{ id: "b1", name: "Renew the certificates of the farm", title: "Renew the certificates of the farm", member: "magic-devops", owner: "magic-devops", note: "waits for the DNS change", waits: "waits for the DNS change", state: "blocked", groups: ["g2"], blockedBy: "b2" },
		{ id: "b2", name: "Change the DNS of the web front", title: "Change the DNS of the web front", member: "magic-devops", owner: "magic-devops", note: "started this morning", state: "running", groups: ["g2"] },
		{ id: "b3", name: "Draw the inbox", title: "Draw the inbox", member: "magic-frontender", owner: "magic-frontender", note: "handed back, waits for its acceptance", state: "review", groups: ["g2"] },
		{ id: "b4", name: "Measure the night build", title: "Measure the night build", member: "magic-tester", owner: "magic-tester", note: "groomed yesterday", state: "backlog", groups: ["g1"] }],
	talk: [
		{ id: "w1", device: "s3", name: "magic-devops", member: "The certificate of the web server ends in nine days. I renew it tonight.", note: "Certificate renewal", since: SAMPLE_NOW - 9000, text: "The certificate of the web server ends in **nine days**. I renew it tonight." }],
	answers: [
		{ id: "r1", name: "Renewal", member: "After a renewal the web server is restarted once, at night.", note: "Web services manual", text: "After a renewal the web server is **restarted once**, at night." }],
	documents: [
		{ id: "k1", name: "Certificates: how a renewal runs", note: "Web services manual, section Renewal: the web server is restarted once" },
		{ id: "k2", name: "Deploy: one host at a time", note: "Farm manual, section Order: web-2 follows web-1" },
		{ id: "k3", name: "Who answers for the farm", note: "Farm manual, section People: magic-devops" }],
	jira: [
		{ id: "HALL-12", name: "The backup of web-2 is late", note: "HALL-12 · In Progress", since: SAMPLE_NOW - 59000, link: "https://acme.example.org/browse/HALL-12", kind: "Bug", state: "In Progress", person: "magic-devops",
			text: "Since Sunday the backup of `web-2` ends **after** the morning load begins.\n\n1. Find what grew.\n2. Move the start, or split the run.\n\nThe hours are in [How the backup works](https://acme.example.org/wiki/spaces/HALL/pages/42).",
			said: [{ member: "magic-devops", since: SAMPLE_NOW - 69000, text: "The logs of the web server grew three times." }, { member: "Rig owner", since: SAMPLE_NOW - 59000, text: "Then split the run." }] }],
	confluence: [
		{ id: "42", name: "How the backup works", note: "page", since: SAMPLE_NOW - 209000, link: "https://acme.example.org/wiki/spaces/HALL/pages/42", version: "7", said: [],
			text: "## When it runs\n\n| Host | Hour |\n| --- | --- |\n| web-1 | 02:00 |\n| web-2 | 03:00 |\n\n> **Mind**\n>\n> Two hosts never run at once. See [HALL-12](https://acme.example.org/browse/HALL-12).\n\n```bash\nbackup --host web-2\n```\n\n![The load of one night](load.png)" }]
};

/** A made-up part of a project: what each of its calls answers. */
const SAMPLE_LAMPS = [["Hall", "on", 5400], ["Office", "off", 120]];
/** Declared once, for the table, the view and the form. */
const LAMP_FIELDS = [{ name: "name", kind: "string", label: "Lamp", required: true }, { name: "state", kind: "choice", label: "State", options: ["on", "off"], value: "off" }, { name: "lit", kind: "period", label: "Lit for", value: 0 }];
const lampRecord = (lampIndex) => {
	const [lampName, lampState, litSeconds] = SAMPLE_LAMPS[lampIndex];
	return { kind: "record", title: "One lamp", values: { name: lampName, state: lampState, lit: litSeconds }, fields: LAMP_FIELDS };
};
const lampView = (lampIndex) => {
	const lampBlock = lampRecord(lampIndex);
	return { ...lampBlock, values: { ...lampBlock.values, act: { kind: "menu", items: [{ name: "Switch", icon: "run", call: "switch", values: { lampIndex }, isDanger: true, text: `Switch ${lampBlock.values.name}?` }] } }, fields: [...LAMP_FIELDS, { name: "act", kind: "string", label: "Act" }] };
};
/** The rows keep their menus where a plan shows the table, and the Hub leaves them out there. */
const lampTable = (shownLamps) => ({ kind: "table", title: "Lamps of the farm", columns: LAMP_FIELDS, rows: shownLamps.map((lampCells) => {
	const [lampName] = lampCells, lampIndex = SAMPLE_LAMPS.indexOf(lampCells);
	return { cells: lampCells, menu: [
		{ name: "Switch", icon: "run", call: "switch", values: { lampIndex }, isDanger: true, text: `Switch ${lampName}?` },
		{ name: "Rename", icon: "settings", call: "rename", values: { lampIndex }, fields: [{ name: "name", kind: "string", required: true, value: lampName }] },
		{ name: "Take away", icon: "trash", call: "drop", values: { lampIndex }, isDanger: true, word: lampName, plan: "drop-plan" }] };
}) });
/** The projects of others, each as the rig reads it for its owner. */
export const SAMPLE_PROJECTS = [
	{ project: "shop/office-tools", state: "changed", digest: "5f1c", fault: "", who: "Rig owner", when: "2026-12-20 09:15 +0200", rows: [
		{ mark: "kept", row: ["feature", "rooms-see", "tier-client", "tier-admin", "Meeting rooms", "Sees which room is free"] }, { mark: "new", row: ["feature", "rooms-book", "nobody", "tier-admin", "Book a room", "Books and cancels a room for anyone"] },
		{ mark: "kept", row: ["role", "front-desk", "title", "Front desk"] }, { mark: "new", row: ["role", "front-desk", "provides", "feature:rooms-see feature:rooms-book"] }, { mark: "gone", row: ["role", "front-desk", "provides", "feature:rooms-see"] },
		{ mark: "kept", row: ["part", "rooms", "Rooms", "tier-client"] }, { mark: "kept", row: ["call", "rooms", "list", "read", "rooms-see", "Free rooms"] }, { mark: "new", row: ["call", "rooms", "book", "write", "rooms-book", "Book a room"] }, { mark: "new", row: ["call", "rooms", "cancel", "write", "rooms-book", "Cancel a booking"] }] },
	{ project: "shop/price-list", state: "approved", digest: "77ab", fault: "", who: "Rig owner", when: "2026-12-18 14:02 +0200", rows: [
		{ mark: "kept", row: ["feature", "prices-see", "everyone", "tier-admin", "Prices", "Reads the price list"] }, { mark: "kept", row: ["part", "prices", "Prices", "tier-contact"] }, { mark: "kept", row: ["call", "prices", "list", "read", "prices-see", "All prices"] }] }];
export const SAMPLE_PARTS = [{
	id: "lamps", name: "Lamps", icon: "action", start: "home", inbox: "waiting", dashboard: "today", directory: "known", calls: ["home", "waiting", "today", "known", "show", "switch", "rename", "add", "find", "drop", "drop-plan", "clear", "clear-plan"],
	forms: { add: "<p>A lamp gets the name of its room.</p><section class=\"columns\"><form-field name=\"name\"></form-field><form-field name=\"state\"></form-field></section>" },
	described: [
		{ call: "add", mode: "write", purpose: "Add a lamp", fields: [{ name: "name", kind: "string", label: "Lamp", required: true }, { name: "state", kind: "choice", label: "State", required: true, options: ["on", "off"] }, { name: "lit", kind: "number", label: "Seconds lit", required: false }] },
		{ call: "find", mode: "read", purpose: "Find a lamp", fields: [{ name: "name", kind: "string", label: "Lamp", required: true }] }],
	answers: {
		waiting: () => SAMPLE_LAMPS.flatMap(([lampName, lampState], lampIndex) => lampState === "off" ? [{ id: lampName, name: `Is the lamp of ${lampName} broken?`, note: "dark since noon", since: SAMPLE_NOW - 1800, text: "It was switched on at noon and gives no light.", call: "show", values: { lampIndex } }] : []),
		known: () => SAMPLE_LAMPS.map(([lampName, lampState], lampIndex) => ({ id: lampName, name: `Lamp of ${lampName}`, note: lampState, call: "show", values: { lampIndex }, edges: [{ name: "Stands in", group: "g1" }, { name: "Kept by", person: "p4" }] })),
		show: ({ lampIndex }) => [lampView(lampIndex)],
		today: () => [{ kind: "figures", items: [{ name: "Lamps", value: SAMPLE_LAMPS.length }, { name: "Used today", value: 1840, note: "watt hours" }, { name: "Broken", value: 0, note: "since Monday" }] }],
		home: () => [
			...SAMPLE_PARTS[0].answers.today(),
			{ kind: "chart", title: "Watt hours by day", items: [["Mon", 1210], ["Tue", 1530], ["Wed", 960], ["Thu", 1840]].map(([dayName, usedEnergy]) => ({ name: dayName, value: usedEnergy })) },
			{ kind: "markdown", title: "How lamps are mended", text: "1. Switch the lamp **off**.\n2. Take a new one from the *store*.\n\n| Hall | Office |\n|---|---|\n| 60 W | 40 W |\n\nThe rules stand in the [house manual](https://example.org/house)." },
			lampTable(SAMPLE_LAMPS),
			...SAMPLE_LAMPS.length ? [lampView(SAMPLE_LAMPS.length - 1)] : [],
			{ kind: "select", title: "More", options: [
				{ name: "Add a lamp", block: { kind: "form", call: "add", command: "Add", fields: LAMP_FIELDS } },
				{ name: "Find a lamp", block: { kind: "form", call: "find", command: "Find" } },
				{ name: "Clear out", block: { kind: "form", call: "clear", command: "Clear out", isDanger: true, plan: "clear-plan", fields: [{ name: "limit", kind: "number", label: "Lit for less than, seconds", required: true, min: 1 }] } }] }],
		"drop-plan": ({ lampIndex }) => [{ kind: "message", level: "warn", text: "This lamp goes, with its history." }, lampRecord(lampIndex)],
		drop: ({ lampIndex }) => { SAMPLE_LAMPS.splice(lampIndex, 1); return SAMPLE_PARTS[0].answers.home(); },
		"clear-plan"({ limit: litLimit }) {
			const goingLamps = SAMPLE_LAMPS.filter(([, , litSeconds]) => litSeconds < litLimit);
			return [goingLamps.length ? lampTable(goingLamps) : { kind: "message", level: "info", text: "No lamp goes." }];
		},
		clear({ limit: litLimit }) {
			SAMPLE_LAMPS.splice(0, SAMPLE_LAMPS.length, ...SAMPLE_LAMPS.filter(([, , litSeconds]) => litSeconds >= litLimit));
			return SAMPLE_PARTS[0].answers.home();
		},
		add: ({ name: lampName, state: lampState, lit: litSeconds }) => { SAMPLE_LAMPS.push([lampName, lampState, litSeconds ?? 0]); return SAMPLE_PARTS[0].answers.home(); },
		find({ name: lampName }) {
			const foundIndex = SAMPLE_LAMPS.findIndex(([knownName]) => knownName === lampName);
			return [foundIndex < 0 ? { kind: "message", level: "warn", text: `No lamp is called ${lampName}.` } : lampView(foundIndex)];
		},
		switch: ({ lampIndex }) => { SAMPLE_LAMPS[lampIndex][1] = SAMPLE_LAMPS[lampIndex][1] === "on" ? "off" : "on"; return SAMPLE_PARTS[0].answers.home(); },
		rename: ({ lampIndex, name: lampName }) => { SAMPLE_LAMPS[lampIndex][0] = lampName; return SAMPLE_PARTS[0].answers.home(); }
	}
}];
const panelFigure = (figureName, figureValue, unitName, levelName = "", shareCount = null, gaugeMarks = {}) => ({ name: figureName, label: figureName, value: String(figureValue), unit: unitName, level: levelName, share: shareCount, ...gaugeMarks });
/** What each team member of the sample is for, its files, and what it may touch. */
export const SAMPLE_MEMBERS = Object.fromEntries([["magic-coordinator", "Gives the work out and sees that it ends."], ["magic-devops", "Looks after the hosts and what goes to them."], ["magic-frontender", "Builds the pages people work with."]].map(([memberName, aboutText]) => [memberName, {
	facts: [{ name: "", text: aboutText }, { name: "Reports to", text: memberName === "magic-coordinator" ? "the owner" : "`magic-coordinator`" }, { name: "Asks first", text: "before anything that cannot be undone" }],
	files: [{ name: "SKILL.md", bytes: 1410, isText: true }, { name: `${memberName}.armed.md`, bytes: 18200, isText: true }, { name: "resources/mark.png", bytes: 9120, isText: false }],
	grants: [{ kind: "floor", covers: "its own files", access: "read", from: "the team", ends: "" }, { kind: "session", covers: "farm/hosts", access: "write", from: "the owner", ends: "the end of the session" }]
}]));
/** The figures of the rig as the service sends them. Every name here has a word of the Hub, so of the labels only the name of a session is shown. */
export const SAMPLE_PANELS = [
	{ name: "sessions", figures: [panelFigure("sessions-running", 1, "count"), panelFigure("sessions-waiting", 1, "count"), panelFigure("agents-working", 2, "count", "", 67), panelFigure("sessions-unclosed", 1, "count", "warn")] },
	{ name: "pending", figures: [panelFigure("open", 2, "count"), panelFigure("human-owner", 2, "count", "", 100), panelFigure("oldest-age", 5400, "seconds")] },
	{ name: "team", figures: [panelFigure("members", 3, "count"), panelFigure("running", 2, "count", "", 67)] },
	{ name: "services", figures: [panelFigure("schedule-thread", "runs", "", "ok"), panelFigure("comms-reader", "stopped", "", "bad"), panelFigure("comms-outbox", 40, "count", "ok", 4, { limit: 1000, warnFrom: 500, badFrom: 1000 }), panelFigure("starts-held", "no-end")] },
	{ name: "machine", figures: [panelFigure("load-1", 9.6, "", "warn", 120, { limit: 8, warnFrom: 8, badFrom: 16 }), panelFigure("load-15", 1.9, "", "ok", 24, { limit: 8, warnFrom: 8, badFrom: 16 }), panelFigure("processors", 8, "count"), panelFigure("memory-used", 29500000000, "bytes", "warn", 92, { limit: 32000000000, warnFrom: 28800000000, badFrom: 31040000000 }), panelFigure("memory-free", 2500000000, "bytes"), panelFigure("uptime", 1900000, "seconds")] },
	{ name: "disk", figures: [panelFigure("workspace-size", 1000000000000, "bytes"), panelFigure("workspace-used", 610000000000, "bytes", "ok", 61, { limit: 1000000000000, warnFrom: 850000000000, badFrom: 950000000000 }), panelFigure("workspace-free", 390000000000, "bytes")] },
	{ name: "top-sessions", figures: [["Lamps of the hall", 48200000], ["Night watch+", 31700000], ["Words of the manual", 12900000], ["Attic wiring", 6400000], ["Porch sensor", 5100000]].map(([sessionName, tokenCount], placeIndex) => ({ ...panelFigure(`top-${placeIndex + 1}`, tokenCount, "count"), label: sessionName })).concat(panelFigure("rest", 9300000, "count"), panelFigure("rest-sessions", 11, "count")) },
	{ name: "token-trend", label: "Tokens By Day And Member", figures: [], chart: {
		measure: { kind: "number", addsUp: "always" }, eachLasts: "day", isLastUnfinished: true,
		moments: Array.from({ length: 14 }, (emptySlot, dayIndex) => new Date((SAMPLE_NOW - (13 - dayIndex) * 86400) * 1000).toISOString().slice(0, 10)),
		sources: [["keeper-lamps", 9], ["magic-tester", 7], ["magic-librarian", 4]].map(([memberName, tokenRate]) => ({ id: memberName, name: memberName, values: Array.from({ length: 14 }, (emptySlot, dayIndex) => dayIndex === 5 ? 0 : tokenRate * 1000000 * (2 + (dayIndex * tokenRate) % 5)) })),
		leftOut: { sources: { count: 5, values: Array.from({ length: 14 }, (emptySlot, dayIndex) => dayIndex === 5 ? 0 : 3000000 + dayIndex % 3 * 2000000) } }
	} }
];
/** The chart of the demo as the service answers it after the settings a person chose: its days, its members, and all of them as one. */
export function sampleChart(chartName, askedFor) {
	const chartPanel = SAMPLE_PANELS.find((panelRow) => panelRow.name === chartName), { sources: allSources, leftOut, moments: allMoments } = chartPanel.chart;
	const dayCount = askedFor.timeSpan === "P7D" ? 7 : allMoments.length, lastDays = (dayValues) => dayValues.slice(-dayCount);
	const memberSources = allSources.filter((sourceData) => !askedFor.member || askedFor.member.includes(sourceData.id)), restRows = askedFor.member ? [] : [leftOut.sources];
	const isOne = askedFor.joined?.length === 0, shownSources = isOne ? [{ id: "all", name: "all", values: allMoments.map((momentText, dayIndex) => [...memberSources, ...restRows].reduce((daySum, { values: dayValues }) => daySum + dayValues[dayIndex], 0)) }] : memberSources;
	return { ...chartPanel, chart: {
		...chartPanel.chart, moments: lastDays(allMoments), sources: shownSources.map((sourceData) => ({ ...sourceData, values: lastDays(sourceData.values) })),
		leftOut: isOne || !restRows.length ? undefined : { sources: { ...leftOut.sources, values: lastDays(leftOut.sources.values) } },
		askFields: [{ name: "timeSpan", kind: "timeSpan", value: "P14D", options: ["P7D", "P14D"] }, { name: "member", kind: "several", isDimension: true, isJoined: true, options: allSources.map((sourceData) => sourceData.id) }], askedFor
	} };
}
