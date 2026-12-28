import { Plane, MenuStack, TemplateSet, ScreenFullView, ScreenModal, StyleChannel, el, setText, replaceChildren, valueNode } from "./mlt261/index.js";
import { Model, syncList } from "./mlt261-model/index.js";
import { Form, FIELD_KINDS } from "./mlt261-forms/index.js";
import { blockNode } from "./mlt261-blocks/index.js";
import { brandProperties } from "./mlt261-styles/brand.js";
import { createSampleRig } from "./rig-sample.js";
import { createLiveRig } from "./rig-live.js";

const hubTemplates = new TemplateSet();
hubTemplates.adopt(document);
const hubPlane = new Plane(document.getElementById("app"), { templates: hubTemplates, contextTemplate: "context-pane" });
hubPlane.element.append(el("pane-shade", { "mlt-click": "close" }), el("net-line", { "data-t": "s-offline", role: "status" }));
const hubModel = new Model();
/** `?api=/api` runs the portal on a service. With none it runs on made-up rows. */
// a served page names its service itself, so that no link can send a person to the service of another
const apiAddress = document.querySelector("meta[name=hub-service]")?.content ?? new URLSearchParams(location.search).get("api");
/** A look round for one visit, over the made-up rows. It is kept out of the address, so no link shows them under the name of a rig. */
const isDemo = Boolean(apiAddress) && sessionStorage.getItem("hub-demo") === "open";
const hubRig = apiAddress && !isDemo ? createLiveRig(hubModel, apiAddress, () => hubState.roleId) : createSampleRig(hubModel, isDemo);
const LOOK_NAMES = ["baseline", "soft", "simple", "boring", "desktop"];
const lookFolder = document.getElementById("look").getAttribute("href").replace(/[^/]*$/, "");
const lookChannel = new StyleChannel({ id: "look", names: LOOK_NAMES, fallback: "baseline", href: (lookName) => `${lookFolder}mlt-style-${lookName}.css` });
const LANG_NAMES = ["en", "de", "it", "ru"];
const langChannel = new StyleChannel({ id: "lang", names: LANG_NAMES, fallback: "en", href: (langName) => new URL(`portal-lang-${langName}.css`, import.meta.url).href });

const INDEX_MODES = ["home", "groups", "sessions", "people", "questions", "dispatch", "actions", "tasks"];
const BOARD_STATES = ["running", "pending", "review", "blocked", "backlog", "parked"];
const MORE_MODES = ["nodes", "actions-tree", "data", "places", "consoles", "config", "manuals"];
const MODE_ICON = { home: "home", groups: "group", sessions: "session", people: "person", questions: "question", actions: "action", tasks: "task", dispatch: "line" };
/** What parts bring stands in these places, and each list of the index asks for the places it shows. */
const PART_PLACES = ["inbox", "dashboard", "directory"];
const MODE_PLACES = { home: ["inbox", "dashboard"], questions: ["inbox"], groups: ["directory"], people: ["directory"], nodes: ["directory"] };
/** The end of an edge, by the word a part writes. */
const EDGE_SETS = { person: "people", group: "groups", session: "sessions", node: "nodes" };
const TIER_RANK = { guest: 0, client: 1, admin: 2, owner: 3 };
const keptValues = {
	get: (keptKey, fallbackText) => localStorage.getItem(`portal.${keptKey}`) ?? fallbackText,
	set: (keptKey, keptText) => localStorage.setItem(`portal.${keptKey}`, keptText),
	clear: () => Object.keys(localStorage).filter((keptKey) => keptKey.startsWith("portal.")).forEach((keptKey) => localStorage.removeItem(keptKey))
};
const hubState = { outsideWords: new Map(), indexMode: [...INDEX_MODES, ...MORE_MODES].find((modeName) => modeName === keptValues.get("mode")) ?? "home", onlyGroup: keptValues.get("only", ""), findText: "", findKind: "", pickedPath: null, openGroup: "", openFolders: new Set(), boardState: "running", boardPage: { counts: {}, more: false }, partList: [], openPart: null, partBrought: new Map(), broughtLoads: new Map(), heldItems: new Map(), loadFaults: new Map(), roleList: [], roleId: "", openWindows: [], roleTier: "owner", loginStep: "initial", loginEmail: "" };
const mayAct = (neededTier) => TIER_RANK[hubState.roleTier] >= TIER_RANK[neededTier];
/** The feature of the Hub that a list or the rows of a collection belong to, as the rig declares them. */
const HUB_FEATURES = { sessions: "hub-sessions", groups: "hub-groups", people: "hub-people", dispatch: "hub-dispatch", board: "hub-dispatch", actions: "hub-actions", "actions-tree": "hub-actions", tasks: "hub-tasks", answers: "hub-knowledge", documents: "hub-knowledge", talk: "hub-talk", jira: "hub-outside", confluence: "hub-outside", data: "hub-data", places: "hub-places", consoles: "hub-consoles", config: "hub-config", manuals: "hub-manuals" };
/** Whether the role acted in hides it. The roles of products share one answer, and who manages the people always has their list. */
const isHidden = (setName) => Boolean(signedPerson.hidden?.[hubState.roleId === "" || hubState.roleId.startsWith("role:") ? hubState.roleId : "product"]?.includes(HUB_FEATURES[setName])) && !(setName === "people" && mayAct("admin"));
const shownRows = (setName) => isHidden(setName) ? [] : hubModel.all(setName);

const newButton = (labelKey, commandName, buttonOptions = {}) => el("button", { type: "button", "data-t": labelKey, "data-i": buttonOptions.icon, "data-arg": buttonOptions.arg, "mlt-click": commandName, class: buttonOptions.class, "aria-pressed": buttonOptions.pressed === undefined ? null : String(buttonOptions.pressed) });
const namedButton = (buttonText, commandName, buttonOptions = {}) => el("button", { type: "button", class: "command", "data-i": buttonOptions.icon, "data-arg": buttonOptions.arg, "mlt-click": commandName }, el("em", null, buttonText));
const stateIcon = (modelRow) => modelRow.state ? el("i", { class: "state", "data-state": modelRow.state }) : null;
const inputField = (fieldName, hintKey, enterCommand, inputType = "text") => el("field-box", null, el("input", { name: fieldName, type: inputType, placeholder: " ", "data-hint": hintKey, autocomplete: "off", "mlt-enter-click": enterCommand }), el("span"));

/** A list of `{ key, stamp, ... }`: a row is drawn again when its stamp changes. */
const drawList = (listParent, listItems, buildRow) => syncList(listParent, listItems, { key: (listItem) => listItem.key, stamp: (listItem) => listItem.stamp, build: buildRow });

/* ---- the setup of the Hub for everyone, and what a person chose instead ---- */
let hubSetup = {}, brandFont = null;
/** An address of the setup is opened from a menu, so nothing that runs a script is one. */
const SAFE_LINK = "(?:https://|mailto:)[^\\s]+";
/** A default look is offered whatever its box says, or nobody could have it. */
const offeredLooks = () => LOOK_NAMES.filter((lookName) => lookName === (hubSetup.look ?? "baseline") || !hubSetup.closedLooks?.includes(lookName));
const applyChoices = () => {
	const chosenLook = keptValues.get("look", ""), chosenSide = keptValues.get("side", "") || hubSetup.side;
	// with no side chosen by anyone, the look decides
	document.documentElement.style.setProperty("--lt-pane-start", { left: "1", right: "0" }[chosenSide] ?? "");
	return lookChannel.apply(offeredLooks().includes(chosenLook) ? chosenLook : hubSetup.look ?? "baseline");
};
/** A logo of one colour is a mask, so it takes the text colour of the head it stands in. */
const drawLogo = (logoPlace) => {
	if (!hubSetup.logo) { return replaceChildren(logoPlace, "Magic Hub"); }
	const logoNode = el("img", { alt: "Magic Hub", class: hubSetup.isLogoTinted ? "tinted" : null, style: hubSetup.isLogoTinted ? { "mask-image": `url("${hubSetup.logo}")` } : null });
	// `el` refuses a data URL. A picture shown by `img` runs nothing, so it is set here.
	logoNode.src = hubSetup.logo;
	replaceChildren(logoPlace, logoNode);
};
/** The font out of its data URL. The policy of the page lets no font load by address. */
const fontOf = (fontData) => new FontFace("Hub brand", Uint8Array.from(atob(fontData.split(",")[1]), (dataSign) => dataSign.charCodeAt(0))).load();
async function applySetup(newSetup) {
	const rootStyle = document.documentElement.style, setupText = JSON.stringify(newSetup);
	for (const propertyName of Object.keys(brandProperties(hubSetup))) { rootStyle.removeProperty(propertyName); }
	for (const [propertyName, propertyValue] of Object.entries(brandProperties(newSetup))) { rootStyle.setProperty(propertyName, propertyValue); }
	if (newSetup.font !== hubSetup.font) {
		brandFont && document.fonts.delete(brandFont);
		brandFont = newSetup.font ? await fontOf(newSetup.font).catch(() => null) : null;
		brandFont && document.fonts.add(brandFont);
		rootStyle.setProperty("--ui-font", brandFont ? "\"Hub brand\", system-ui, sans-serif" : "");
	}
	hubSetup = newSetup;
	hubPlane.element.dataset.demo = isDemo ? "open" : hubSetup.isDemoOffered ? "offered" : "";
	// kept for the next start and for a start with no connection
	keptValues.set("setup", setupText);
	document.querySelectorAll("header-logo").forEach(drawLogo);
	document.querySelectorAll("screen-foot").forEach((footNode) => setText(footNode, hubSetup.footLine ?? ""));
	await applyChoices();
}

/** A file as a data URL. It is read and tried at once, so a wrong one is marked before anything is sent. */
const uploadControl = (acceptedTypes, sizeLimit, tryData) => () => {
	const fileControl = FIELD_KINDS.file();
	let readData = null, faultWord = "";
	fileControl.node.accept = acceptedTypes;
	fileControl.node.addEventListener("input", async () => {
		const chosenFile = fileControl.node.files[0];
		[readData, faultWord] = [null, !chosenFile ? "" : chosenFile.size > sizeLimit ? "heavy" : "wrong"];
		if (faultWord !== "wrong") { return; }
		const fileData = await new Promise((resolve) => { const fileReader = new FileReader(); fileReader.addEventListener("loadend", () => resolve(fileReader.result)); fileReader.readAsDataURL(chosenFile); });
		try { await tryData(fileData); } catch { return; }
		if (fileControl.node.files[0] === chosenFile) { [readData, faultWord] = [fileData, ""]; }
	});
	return { ...fileControl, read: () => readData, fault: () => faultWord };
};
/** One of several words of the interface, as `side-left`. */
const wordsControl = ({ options: wordNames, prefix: wordPrefix }) => {
	const radioNodes = wordNames.map((wordName) => el("input", { type: "radio", name: wordPrefix, value: wordName }));
	return {
		node: el("form-options", null, ...radioNodes.map((radioNode) => el("label", { "data-t": `${wordPrefix}-${radioNode.value}` }, radioNode))),
		read: () => radioNodes.find((radioNode) => radioNode.checked)?.value ?? null,
		write(newValue) { for (const radioNode of radioNodes) { radioNode.checked = radioNode.value === newValue; } }
	};
};
const SETUP_CONTROLS = { byName: {
	logo: uploadControl("image/*", 200 * 1024, (logoData) => new Promise((resolve, reject) => { const triedImage = new Image(); triedImage.addEventListener("load", resolve); triedImage.addEventListener("error", reject); triedImage.src = logoData; })),
	font: uploadControl(".woff2,.woff,.ttf,.otf", 400 * 1024, fontOf),
	"default-look": wordsControl, "default-side": wordsControl
} };
function showSetup() {
	hubState.pickedPath = null;
	enterScreen("setup", (screenParts) => {
		screenParts.headBar.append(el("b", { "data-t": "hub-setup" }));
		screenParts.sideBar.append(findButton(), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		const setupForm = new Form({ id: "hub-setup", commands: [{ name: "save" }], fields: [
			...[["colour-back", "colourBack"], ["colour-front", "colourFront"], ["colour-pane", "colourPane"], ["colour-ink", "colourInk"]].map(([fieldName, setupKey]) => ({ name: fieldName, kind: "colour", value: hubSetup[setupKey] })),
			{ name: "logo", kind: "file" }, { name: "logo-tint", kind: "flag", value: hubSetup.isLogoTinted }, hubSetup.logo && { name: "drop-logo", kind: "flag" },
			{ name: "font", kind: "file" }, hubSetup.font && { name: "drop-font", kind: "flag" }, { name: "foot-line", kind: "text", value: hubSetup.footLine },
			{ name: "privacy-link", kind: "text", pattern: SAFE_LINK, value: hubSetup.privacyLink }, { name: "contact-link", kind: "text", pattern: SAFE_LINK, value: hubSetup.contactLink }, { name: "demo-offer", kind: "flag", value: hubSetup.isDemoOffered },
			{ name: "default-look", kind: "choice", options: LOOK_NAMES, prefix: "look", value: hubSetup.look ?? "baseline" }, { name: "default-side", kind: "choice", options: ["left", "right"], prefix: "side", value: hubSetup.side ?? "right" },
			...LOOK_NAMES.map((lookName) => ({ name: `look-${lookName}`, kind: "flag", value: !hubSetup.closedLooks?.includes(lookName) }))
		].filter(Boolean) }, { templates: hubTemplates, controls: SETUP_CONTROLS, send: async (_, formValues) => {
			// a key with nothing in it is left out, so an empty field is the same as one never filled
			const newSetup = JSON.parse(JSON.stringify({
				colourBack: formValues["colour-back"] ?? undefined, colourFront: formValues["colour-front"] ?? undefined, colourPane: formValues["colour-pane"] ?? undefined, colourInk: formValues["colour-ink"] ?? undefined,
				logo: formValues.logo ?? (formValues["drop-logo"] ? undefined : hubSetup.logo), isLogoTinted: formValues["logo-tint"] || undefined,
				font: formValues.font ?? (formValues["drop-font"] ? undefined : hubSetup.font), footLine: formValues["foot-line"] || undefined,
				privacyLink: formValues["privacy-link"] || undefined, contactLink: formValues["contact-link"] || undefined, isDemoOffered: formValues["demo-offer"] || undefined,
				look: formValues["default-look"], side: formValues["default-side"], closedLooks: LOOK_NAMES.filter((lookName) => !formValues[`look-${lookName}`])
			}));
			await hubRig.saveSetup(newSetup);
			await applySetup(newSetup);
			currentScreen?.name === "setup" && showSetup();
		} });
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, el("p", { "data-t": "q-hub-setup" }), el("div", { class: "card" }, setupForm.node))));
	});
	hubState.showAgain = showSetup;
	resetPane();
}

/* ---- screens ---- */
class Screen extends ScreenFullView {
	#name;
	constructor(screenName, buildScreen) {
		super();
		this.#name = screenName;
		this.screen = hubTemplates.get("portal-screen");
		this.screen.classList.add(screenName);
		[this.headBar, this.mainBody] = ["header-body", "screen-body"].map((partTag) => this.screen.querySelector(partTag));
		this.sideBar = this.screen.querySelector("header-side");
		drawLogo(this.screen.querySelector("header-logo"));
		buildScreen(this);
		this.mainBody.append(el("screen-foot", null, hubSetup.footLine ?? ""));
	}
	get name() { return this.#name; }
	insert(hostPlane) { hostPlane.element.insertBefore(this.screen, hostPlane.context); }
}
let currentScreen = null;
const enterScreen = (screenName, buildScreen) => { currentScreen?.name === "task" && hubRig.closeTask(); currentScreen = hubPlane.enter(new Screen(screenName, buildScreen)); closePane(); drawAll(); return currentScreen; };
/** A list that grows at its end. `showEnd()` keeps the end in view, through a change of size too, unless the person scrolled away from it. */
function createLog(className) {
	const logView = el("div", { class: className, role: "log" });
	let isAtEnd = true, shownWidth = 0;
	const showEnd = () => { if (isAtEnd) { logView.scrollTop = logView.scrollHeight; } };
	// WebKit scrolls by itself when the lines wrap anew, before the observer is told: that is not the person
	logView.addEventListener("scroll", () => { if (logView.clientWidth === shownWidth) { isAtEnd = logView.scrollHeight - logView.scrollTop - logView.clientHeight < 30; } });
	new ResizeObserver(() => { shownWidth = logView.clientWidth; showEnd(); }).observe(logView);
	return { logView, showEnd };
}
const findButton = () => newButton("find", "open-find", { icon: "search" });
const menuButton = () => newButton("menu", "menu", { icon: "menu", class: "when-narrow" });

function statusScreen(screenName, iconName, ...commandNodes) {
	enterScreen(screenName, (screenParts) => {
		screenParts.sideBar.append(menuButton());
		screenParts.mainBody.append(el("status-body", null, el("view-image", { "data-i": iconName }), el("p", { "data-t": `s-${screenName}` }), el("view-commands", null, ...commandNodes)));
	});
	resetPane();
}
const stateScreens = {
	connecting: () => statusScreen("connecting", "connect", newButton("reset", "ask-reset", { icon: "reset" })),
	offline: () => statusScreen("offline", "offline", newButton("retry", "retry", { icon: "retry" }), newButton("reset", "ask-reset", { icon: "reset" })),
	error: () => statusScreen("error", "warn", newButton("retry", "retry", { icon: "retry" }), newButton("reset", "ask-reset", { icon: "reset" })),
	unknown: () => statusScreen("unknown", "question", newButton("home", "mode", { arg: "home", icon: "home" })),
	obsolete: () => statusScreen("obsolete", "warn", newButton("retry", "retry", { icon: "retry" })),
	account: () => statusScreen("account", "person", el("b", null, signedPerson.name || signedPerson.note), newButton("language", "menu-language", { icon: "language" }), newButton("logout", "ask-logout", { icon: "logout" })),
	wait: () => statusScreen("wait", "key", newButton("retry", "retry", { icon: "retry" }), newButton("back", "login", { icon: "back" }))
};

/** The e-mail field brings the e-mail keyboard of a phone: a control of the application under the name of the field. */
const formControls = { byName: { email: (fieldSpec) => { const textControl = FIELD_KINDS.text(fieldSpec); textControl.node.type = "email"; textControl.node.autocomplete = "email"; return textControl; } } };
function loginForm(formId, formFields, okName, onValues, ...otherNodes) {
	const loginNode = new Form({ id: formId, fields: formFields, commands: [{ name: okName }] }, { templates: hubTemplates, controls: formControls, send: async (_, formValues) => onValues(formValues) });
	loginNode.node.querySelector("form-commands").prepend(...otherNodes);
	return loginNode.node;
}
function showLogin() {
	const loginScreen = enterScreen("login", (screenParts) => {
		screenParts.sideBar.append(newButton("language", "menu-language", { icon: "language" }), menuButton());
		screenParts.formPlace = el("login-body");
		screenParts.mainBody.append(screenParts.formPlace);
	});
	const stepNodes = {
		initial: () => [el("login-about", null, el("h1", { "data-t": "login" }), el("p", { "data-t": "s-intro" })), hubRig.isLive ? el("login-enter", null, el("login-ways", null,
			// the rig checks a passkey as it checks a key
			...hubState.signInWays.filter((wayName) => wayName !== "email").flatMap((wayName) => (wayName === "key" ? ["key", "passkey"] : [wayName])).sort((oneWay, otherWay) => otherWay.endsWith("key") - oneWay.endsWith("key"))
				.map((wayName) => newButton(wayName, "sign-in", { icon: { key: "key", passkey: "person" }[wayName] ?? "logout", class: "command", arg: wayName }))),
			hubState.signInWays.includes("email") ? loginForm("sign-in-email", [{ name: "email", kind: "text", required: true, pattern: "\\S+@\\S+" }], "continue", ({ email: typedEmail }) => commandActions["mail-code"](typedEmail)) : null, el("login-demo", null, newButton("demo", "open-demo", { icon: "open", class: "command" }))) : el("login-enter", null,
			el("login-ways", null, newButton("key", "sign-in", { icon: "key", class: "command", arg: "owner" }), newButton("passkey", "sign-in", { icon: "person", class: "command", arg: "owner" })),
			loginForm("sign-in-email", [{ name: "email", kind: "text", required: true, pattern: "\\S+@\\S+", value: hubState.loginEmail }], "continue", ({ email: typedEmail }) => { hubState.loginEmail = typedEmail; commandActions["login-step"]("confirm"); }),
			el("p", { "data-t": "or" }),
			el("login-ways", null, ...["google", "keycloak", "facebook"].map((wayName) => newButton(wayName, "sign-in", { icon: "logout", class: "command", arg: "owner" })), newButton("demo", "sign-in", { icon: "open", class: "command", arg: "guest" })))],
		unregistered: () => [el("h1", { "data-t": "login" }), el("p", { "data-t": "s-key-line" }), el("p", { class: "address" }, hubState.keyLine), el("view-commands", null, newButton("back", "login"), newButton("retry", "sign-in", { arg: hubState.keyWay, icon: "retry", class: "main" }))],
		confirm: () => [el("h1", null, hubState.loginEmail), el("p", { "data-t": "s-code" }), el("view-commands", null, newButton("back", "login"), newButton("have-code", "login-step", { arg: "validate" }), newButton("send-code", "login-step", { arg: "validate", class: "main" }))],
		"mail-code": () => [el("h1", null, hubState.codeRequest.email), el("p", { "data-t": hubState.isCodeRefused ? "s-code-refused" : "s-code-sent" }),
			loginForm("sign-in-code", [{ name: "code", kind: "text", required: true }], "login", ({ code: typedCode }) => commandActions["code-sign-in"](typedCode)),
			el("view-commands", null, newButton("back", "login"), newButton("resend", "mail-code", { arg: hubState.codeRequest.email }))],
		validate: () => [el("h1", null, hubState.loginEmail), loginForm("sign-in-code", [{ name: "code", kind: "text", required: true }, { name: "password", kind: "password", required: true }], "login", () => commandActions["sign-in"]("client"), newButton("back", "login-step", { arg: "confirm" }), newButton("resend", "login-step", { arg: "confirm" }))]
	};
	replaceChildren(loginScreen.formPlace, ...stepNodes[hubState.loginStep]());
	["validate", "mail-code"].includes(hubState.loginStep) && loginScreen.formPlace.querySelector("input").focus();
	resetPane();
}

/* ---- index ---- */
function showIndex() {
	if (currentScreen?.name !== "index") {
		enterScreen("index", (screenParts) => {
			const findBox = inputField("find", "search", "never", "search");
			findBox.dataset.i = "search";
			findBox.firstChild.value = hubState.findText;
			findBox.firstChild.addEventListener("input", (inputEvent) => { hubState.findText = inputEvent.target.value; drawAll(); searchRig(); });
			screenParts.headBar.append(findBox);
			screenParts.sideBar.append(newButton("clear", "clear-find", { icon: "close" }), menuButton());
			screenParts.modeList = el("index-menu");
			screenParts.itemList = el("index-list");
			screenParts.mainBody.append(screenParts.modeList, screenParts.itemList);
		});
	}
	hubState.pickedPath = null;
	hubState.showAgain = showIndex;
	resetPane();
	drawAll();
	loadBrought(MODE_PLACES[hubState.indexMode] ?? []);
}
const SET_ICON = { groups: "group", people: "person", sessions: "session", questions: "question", actions: "action", tasks: "task", talk: "message" };
/** The picture of a head, where its rows are not of the kind of the open mode. */
const HEAD_ICON = { ...SET_ICON, waiting: "question", parts: "action", running: "session", lines: "task", answers: "message" };
/** What the service finds by the words typed. A row of these opens as its whole text. */
const OUTSIDE_SETS = ["jira", "confluence"];
const FOUND_SETS = ["answers", "documents", "talk", ...OUTSIDE_SETS];
/** The rows of a collection as items of the index: those of the workspace chosen that hold the words looked for. A row that belongs to no workspace is always shown. */
function rowsOf(setName, rowFilter = () => true) {
	const wantedWords = FOUND_SETS.includes(setName) && hubRig.isLive ? [] : hubState.findText.toLowerCase().split(/\s+/).filter(Boolean);
	const foundRows = shownRows(setName).filter((modelRow) => {
		if (hubState.onlyGroup) {
			const rowGroups = setName === "groups" ? [modelRow.id] : modelRow.groups ?? (setName === "questions" || setName === "talk" ? hubModel.get("sessions", modelRow.device)?.groups : setName === "tasks" ? hubModel.get("actions", modelRow.action)?.groups : undefined);
			if (rowGroups && !rowGroups.includes(hubState.onlyGroup)) { return false; }
		}
		if (!rowFilter(modelRow)) { return false; }
		if (!wantedWords.length) { return true; }
		const rowText = [modelRow.name, modelRow.note, modelRow.member, modelRow.path].join(" ").toLowerCase();
		return wantedWords.every((wantedWord) => rowText.includes(wantedWord));
	});
	// what holds up most work goes first, and entries that hold up as much keep their order by age
	setName === "questions" && foundRows.sort((oneQuestion, otherQuestion) => (hubState.heldItems.get(otherQuestion.item)?.length ?? 0) - (hubState.heldItems.get(oneQuestion.item)?.length ?? 0));
	return foundRows.map((modelRow) => {
		const isPressed = hubState.pickedPath === `${setName}/${modelRow.id}`;
		return { key: `${setName}/${modelRow.id}`, stamp: JSON.stringify([modelRow.name, modelRow.note, modelRow.member, modelRow.state, isPressed]), set: setName, row: modelRow, pressed: isPressed };
	});
}
/** The same items under each of the keys their row names, in one pass over the collection. */
function rowsUnder(setName, keysOfRow) {
	const itemsByKey = new Map();
	for (const indexItem of rowsOf(setName)) {
		for (const rowKey of keysOfRow(indexItem.row)) { itemsByKey.has(rowKey) ? itemsByKey.get(rowKey).push(indexItem) : itemsByKey.set(rowKey, [indexItem]); }
	}
	return itemsByKey;
}
const headItem = (labelKey, headOptions = {}) => ({ key: `head/${labelKey}/${headOptions.arg || headOptions.name || ""}`, stamp: `${headOptions.name}/${headOptions.count}/${headOptions.isPressed}/${hubState.onlyGroup}/${hubState.boardState}`, head: labelKey, ...headOptions });
/** The board is asked for when its screen opens or its state changes, never polled. With `afterItem` the next page is added below what is shown. */
async function loadBoard(afterItem = "") {
	const wantedState = hubState.boardState, wantedRole = hubState.roleId;
	const foundBoard = await hubRig.board(wantedState, wantedRole, afterItem);
	if (wantedState !== hubState.boardState || wantedRole !== hubState.roleId) { return; }
	hubState.boardPage = { counts: foundBoard.counts, more: foundBoard.more };
	foundBoard.rows && hubModel.fill("board", afterItem ? [...hubModel.all("board"), ...foundBoard.rows] : foundBoard.rows);
	// an empty first state gives way to the first one that holds something
	if (!foundBoard.counts[wantedState]) {
		const filledState = BOARD_STATES.find((stateName) => foundBoard.counts[stateName]);
		if (filledState) { hubState.boardState = filledState; return loadBoard(); }
	}
	drawAll();
}
/** Asks the service while the person types, once the typing rests. Each search answers for itself, and one that fails finds nothing. An answer to words or a role that have changed since is dropped. */
let searchTimer = 0;
function searchRig() {
	clearTimeout(searchTimer);
	hubState.outsideWords.clear();
	const queryText = hubState.findText.trim(), askedRole = hubState.roleId;
	if (queryText.length < 3) { hubRig.isLive && FOUND_SETS.forEach((setName) => hubModel.fill(setName, [])); return; }
	searchTimer = setTimeout(() => {
		const isWanted = () => hubState.findText.trim() === queryText && hubState.roleId === askedRole;
		// finds of the words the model gave stand below those of the words typed, each once
		const addRows = (setName, moreRows) => { if (isWanted()) { const seenIds = new Set(hubModel.all(setName).map((modelRow) => modelRow.id)); hubModel.fill(setName, [...hubModel.all(setName), ...moreRows.filter((modelRow) => !seenIds.has(modelRow.id))]); } };
		const ownSearch = isHidden("answers") ? Promise.resolve({ rows: [] }) : hubRig.search(queryText, askedRole).catch(() => ({ rows: [] }));
		const modelQuery = ownSearch.then((foundPage) => foundPage?.setName === "answers" && isWanted() && mayAct("client") ? hubRig.questionWords(queryText, askedRole) : []).then((foundWords) => foundWords.length && isWanted() ? `${foundWords.join(" ").slice(0, 198)} ?` : "", () => "");
		for (const [searchSets, startedSearch] of [[["answers", "documents"], ownSearch], [["talk"], mayAct("owner") && !isHidden("talk") ? hubRig.searchTalk(queryText, askedRole).catch(() => ({ rows: [] })) : null]]) {
			startedSearch?.then((foundPage) => { foundPage && isWanted() && searchSets.forEach((setName) => hubModel.fill(setName, setName === foundPage.setName ? foundPage.rows : [])); });
		}
		modelQuery.then(async (queryWords) => { queryWords && addRows("answers", (await hubRig.search(queryWords, askedRole)).rows); }).catch(() => {});
		if (!mayAct("admin") || roleNow()?.group || isHidden("jira")) { return; }
		for (const setName of OUTSIDE_SETS) {
			hubState.outsideWords.set(setName, "s-searching");
			hubRig.searchOutside(setName, queryText, askedRole).then(async (foundRows) => {
				if (!isWanted()) { return; }
				hubState.outsideWords.delete(setName);
				hubModel.fill(setName, foundRows);
				drawAll();
				const queryWords = await modelQuery;
				queryWords && hubRig.searchOutside(setName, queryWords, askedRole).then((moreRows) => addRows(setName, moreRows), () => {});
			}, () => { if (isWanted()) { hubState.outsideWords.set(setName, "s-no-answer"); drawAll(); } });
		}
		drawAll();
	}, 350);
}
/** The open screen first, then what the other kinds hold, each under its heading. */
function indexItems() {
	const kindHead = (setName, kindItems) => headItem(setName, { count: kindItems.length, name: "also", kindSet: setName, isPressed: hubState.findKind === setName });
	if (hubState.findText.trim().length >= 3 && hubState.findKind) {
		const kindItems = rowsOf(hubState.findKind);
		return [kindHead(hubState.findKind, kindItems), ...(kindItems.length ? kindItems : [{ key: `none/${hubState.findKind}`, stamp: "", none: true }])];
	}
	const ownItems = modeItems();
	if (hubState.findText.trim().length < 3) { return ownItems; }
	const seenKeys = new Set(ownItems.filter((indexItem) => indexItem.row).map((indexItem) => indexItem.key.split("/").slice(-2).join("/")));
	const otherItems = ["answers", "sessions", "people", "groups", "nodes", "questions", "board", "actions", "tasks", "talk", "documents", ...OUTSIDE_SETS].flatMap((setName) => { const foundItems = rowsOf(setName).filter((indexItem) => !seenKeys.has(indexItem.key)).map((indexItem) => ({ ...indexItem, key: `also/${indexItem.key}` })); const stateWord = hubState.outsideWords.get(setName); return stateWord ? [kindHead(setName, []), { key: `state/${setName}`, stamp: stateWord, stateWord }] : foundItems.length ? [kindHead(setName, foundItems), ...foundItems] : []; });
	const keptItems = otherItems.length ? ownItems.filter((indexItem, itemIndex) => indexItem.row || (indexItem.head !== undefined && ownItems[itemIndex + 1]?.row)) : ownItems;
	return [...keptItems.map((indexItem) => indexItem.head === hubState.indexMode && indexItem.count ? { ...indexItem, kindSet: indexItem.head, stamp: `${indexItem.stamp}/kind` } : indexItem), ...otherItems.map((indexItem) => indexItem.head === undefined ? indexItem : { ...indexItem, key: `also/${indexItem.key}` })];
}
/** The places of the parts on the dashboard. In the inbox and the directory only a part that did not answer has one, because what it brings stands among the rest. */
const placeItems = (placeName) => hubState.partList.flatMap((offeredPart) => {
	const broughtAnswer = hubState.partBrought.get(`${placeName}/${offeredPart.id}`);
	return offeredPart[placeName] && (placeName === "dashboard" || broughtAnswer?.faultText !== undefined) ? [{ key: `place/${placeName}/${offeredPart.id}`, stamp: JSON.stringify([offeredPart.name, broughtAnswer]), placePart: offeredPart, broughtAnswer }] : [];
});
function modeItems() {
	const openMode = hubState.indexMode;
	// a group is not called empty while a part that could fill it did not answer
	const itemGroup = (labelKey, groupItems, isAlways, failedPlaces = []) => groupItems.length || isAlways ? [headItem(labelKey, { count: groupItems.length }), ...(groupItems.length || failedPlaces.length ? groupItems : [{ key: `none/${labelKey}`, stamp: "", none: true }]), ...failedPlaces] : [];
	if (openMode === "home") {
		const findWords = hubState.findText.trim().toLowerCase(), waitingByPart = new Map();
		for (const { part: partId } of hubModel.all("questions")) { waitingByPart.set(partId, (waitingByPart.get(partId) ?? 0) + 1); }
		const toolItems = hubState.partList.filter((offeredPart) => offeredPart.name.toLowerCase().includes(findWords)).map((offeredPart) => ({ key: `parts/${offeredPart.id}`, stamp: JSON.stringify([offeredPart.name, offeredPart.icon, waitingByPart.get(offeredPart.id)]), row: offeredPart, isTool: true, waitingCount: waitingByPart.get(offeredPart.id) }));
		return [...hubModel.all("notices").map((noticeRow) => ({ key: `notice/${noticeRow.id}`, stamp: "", noticeWord: noticeRow.id })), ...["parts", "tasks"].filter((loadName) => hubState.loadFaults.has(loadName) && !isHidden(loadName)).map((loadName) => ({ key: `notice/${loadName}`, stamp: hubState.loadFaults.get(loadName), noticeWord: `${loadName}-fault`, faultText: hubState.loadFaults.get(loadName) })),
			...itemGroup("waiting", rowsOf("questions", (modelRow) => modelRow.state !== "awaiting-review"), true, placeItems("inbox")), ...itemGroup("parts", toolItems), ...itemGroup("running", rowsOf("sessions", (modelRow) => modelRow.state === "running" || modelRow.state === "waiting"), mayAct("admin") && !isHidden("sessions")), ...itemGroup("lines", rowsOf("tasks", (modelRow) => modelRow.state === "running" || modelRow.state === "queued" || modelRow.state === "failed")), ...placeItems("dashboard")];
	}
	if (openMode === "groups") {
		const sessionItems = rowsUnder("sessions", (modelRow) => modelRow.groups), personItems = rowsUnder("people", (modelRow) => modelRow.groups);
		return [...hubModel.all("groups").filter((groupRow) => !hubState.onlyGroup || groupRow.id === hubState.onlyGroup).flatMap((groupRow) => {
			const insideItems = [...(sessionItems.get(groupRow.id) ?? []), ...(personItems.get(groupRow.id) ?? [])].map((indexItem) => ({ ...indexItem, key: `${groupRow.id}/${indexItem.key}` }));
			return [headItem("", { arg: groupRow.id, name: groupRow.name, count: insideItems.length }), ...(insideItems.length ? insideItems : [{ key: `none/${groupRow.id}`, stamp: "", none: true }])];
		}), ...placeItems("directory")];
	}
	if (openMode === "actions") {
		return [...rowsUnder("actions", (actionRow) => [actionRow.group])].flatMap(([groupName, groupItems]) => [headItem("", { name: groupName, count: groupItems.length }), ...groupItems]);
	}
	if (openMode === "actions-tree") {
		// a space, which no address holds, sorts the actions of a folder before the folders in it
		const sortedItems = rowsOf("actions").map((indexItem) => [indexItem.row.path.replace(/[^/]*$/, " $&"), indexItem]).sort(([oneKey], [otherKey]) => oneKey < otherKey ? -1 : oneKey > otherKey ? 1 : 0);
		const folderHeads = new Map(), treeItems = [], isOpen = (folderPath) => hubState.findText !== "" || hubState.openFolders.has(folderPath);
		for (const [, treeItem] of sortedItems) {
			const { path: actionPath } = treeItem.row;
			let folderPath = "", isShown = true;
			for (const [folderDepth, folderName] of actionPath.split("/").slice(1, -1).entries()) {
				folderPath += `/${folderName}`;
				if (!folderHeads.has(folderPath)) {
					folderHeads.set(folderPath, { folderPath, folderDepth, count: 0 });
					isShown && treeItems.push(folderHeads.get(folderPath));
				}
				folderHeads.get(folderPath).count += 1;
				isShown &&= isOpen(folderPath);
			}
			isShown && treeItems.push({ ...treeItem, stamp: treeItem.stamp + actionPath, row: { ...treeItem.row, note: actionPath } });
		}
		return treeItems.length ? treeItems.map((treeItem) => treeItem.row ? treeItem : headItem("", { ...treeItem, arg: treeItem.folderPath, isOpen: isOpen(treeItem.folderPath), stamp: `${treeItem.count}/${isOpen(treeItem.folderPath)}` })) : [{ key: "none/actions-tree", stamp: "", none: true }];
	}
	if (openMode === "tasks") {
		const itemsByLine = rowsUnder("tasks", (taskRow) => [taskRow.line]);
		return [...[...new Set([...hubModel.all("taskLines").map((lineRow) => lineRow.id), ...itemsByLine.keys()])].flatMap((lineName) => {
			const lineItems = itemsByLine.get(lineName) ?? [];
			// while older tasks are unread, nobody knows how many a line holds
			return [headItem("", { name: lineName, count: !hubRig.hasOlderTasks ? lineItems.length : lineItems.length ? `${lineItems.length}+` : "", way: hubModel.get("taskLines", lineName)?.way }), ...(lineItems.length || hubRig.hasOlderTasks ? lineItems : [{ key: `none/${lineName}`, stamp: "", none: true }])];
		}), ...(hubRig.hasOlderTasks ? [{ key: "more/tasks", stamp: "", moreCommand: "tasks-more" }] : [])];
	}
	if (openMode === "dispatch") {
		return BOARD_STATES.filter((stateName) => hubState.boardPage.counts[stateName]).flatMap((stateName) => [
			headItem(`board-${stateName}`, { arg: stateName, count: hubState.boardPage.counts[stateName], isBoard: true }),
			...(stateName === hubState.boardState ? [...rowsOf("board", (boardItem) => boardItem.state === stateName), ...(hubState.boardPage.more ? [{ key: `more/${stateName}`, stamp: "", moreCommand: "board-more" }] : [])] : [])]);
	}
	if (openMode === "people") {
		const kindOrder = ["organisation", "product", "workspace"], personItems = rowsUnder("people", (modelRow) => modelRow.groups), hasGroups = !isHidden("groups");
		return [...hubModel.all("groups").filter((groupRow) => !hubState.onlyGroup || groupRow.id === hubState.onlyGroup).toSorted((oneGroup, otherGroup) => kindOrder.indexOf(oneGroup.kind) - kindOrder.indexOf(otherGroup.kind)).flatMap((groupRow) => {
			const insideItems = (personItems.get(groupRow.id) ?? []).map((indexItem) => { const shownNote = indexItem.row.tiers?.[groupRow.id] || indexItem.row.note; return { ...indexItem, key: `${groupRow.id}/${indexItem.key}`, stamp: indexItem.stamp + shownNote, row: { ...indexItem.row, note: shownNote } }; });
			return insideItems.length ? [headItem("", { arg: hasGroups ? groupRow.id : "", name: groupRow.name, count: insideItems.length }), ...insideItems] : [];
		}), ...placeItems("directory")];
	}
	return itemGroup(openMode, rowsOf(openMode), true, (MODE_PLACES[openMode] ?? []).flatMap(placeItems));
}
function buildItem(indexItem) {
	if (indexItem.moreCommand) { return el("p", null, newButton("show-more", indexItem.moreCommand, { icon: "more", class: "command" })); }
	if (indexItem.isBoard) {
		return el("index-header", { "data-i": "line" }, el("button", { type: "button", class: "fold", "data-t": indexItem.head, "data-arg": indexItem.arg, "mlt-click": "board-state", "aria-expanded": String(indexItem.arg === hubState.boardState) }, el("menu-arrow")), el("small", null, indexItem.count));
	}
	if (indexItem.folderPath) {
		const folderNode = el("index-header", { "data-i": "action" }, el("button", { type: "button", class: "fold", "data-arg": indexItem.folderPath, "mlt-click": "actions-folder", "aria-expanded": String(indexItem.isOpen) }, el("menu-arrow"), el("span", null, indexItem.folderPath)), el("small", null, indexItem.count));
		folderNode.style.marginInlineStart = `${indexItem.folderDepth}em`;
		return folderNode;
	}
	if (indexItem.placePart) {
		const { placePart, broughtAnswer } = indexItem;
		let placeNodes = [el("p", { "data-t": broughtAnswer ? "s-part-failed" : "s-part" }), broughtAnswer?.faultText ? el("p", null, broughtAnswer.faultText) : null];
		// blocks of a wrong form fail this place, and not the list it stands in
		try { placeNodes = broughtAnswer?.blocks?.map((partBlock, blockIndex) => blockNode(partBlock, `place/${blockIndex}`, PLAN_TOOLS)) ?? placeNodes; } catch (blockError) { console.warn(placePart.id, blockError); }
		return el("part-place", { class: "card" }, el("index-header", { "data-i": "action" }, el("span", null, placePart.name), el("title-side", null, newButton("open", "open-part", { arg: placePart.id, icon: "open" }))), ...placeNodes);
	}
	if (indexItem.noticeWord) { return el("rig-notice", { class: "card" }, el("p", { "data-i": "warn", "data-t": `s-${indexItem.noticeWord}` }), indexItem.faultText ? el("p", null, indexItem.faultText) : null); }
	if (indexItem.stateWord) { return el("p", { "data-t": indexItem.stateWord }); }
	if (indexItem.none) { return el("p", { "data-t": "s-empty" }); }
	if (indexItem.head !== undefined) {
		return el("index-header", { "data-i": HEAD_ICON[indexItem.head] ?? (indexItem.arg ? "group" : indexItem.kindSet ? "record" : MODE_ICON[hubState.indexMode] ?? "record") }, indexItem.head ? el("span", { "data-t": indexItem.head }) : el("span", null, indexItem.name), el("small", null, indexItem.count), indexItem.way ? el("small", { "data-t": `way-${indexItem.way}` }) : null,
			indexItem.kindSet ? el("title-side", null, newButton(indexItem.isPressed ? "group-unfocus" : "group-focus", "find-kind", { arg: indexItem.kindSet, icon: indexItem.isPressed ? "close" : "search" })) : null,
			indexItem.arg ? el("title-side", null, newButton(hubState.onlyGroup === indexItem.arg ? "group-unfocus" : "group-focus", "group-focus", { arg: indexItem.arg, icon: hubState.onlyGroup === indexItem.arg ? "group" : "search" }), newButton("menu", "menu-group", { arg: indexItem.arg, icon: "menu" })) : null);
	}
	const modelRow = indexItem.row;
	if (indexItem.isTool) { return el("button", { type: "button", class: "tile", "data-i": modelRow.icon, "data-arg": modelRow.id, "mlt-click": "open-part" }, el("b", null, modelRow.name), indexItem.waitingCount && el("i", { class: "count" }, indexItem.waitingCount)); }
	return el("button", { type: "button", class: "tile", "data-i": SET_ICON[indexItem.set] || "record", "data-arg": indexItem.key.split("/").slice(-2).join("/"), "data-group": indexItem.key.split("/").length > 2 && !indexItem.key.startsWith("also/") ? indexItem.key.split("/")[0] : null, "mlt-click": "pick", "aria-pressed": String(indexItem.pressed) },
		el("b", null, modelRow.name), el("span", null, modelRow.member || modelRow.note), modelRow.member ? el("span", null, modelRow.note) : null, stateIcon(modelRow));
}

/* ---- one session, one task ---- */
function showSession(sessionId) {
	if (!rowOf(`sessions/${sessionId}`)) { return stateScreens.unknown(); }
	hubState.openWindows.includes(sessionId) || hubState.openWindows.push(sessionId);
	hubRig.openSession(sessionId).catch((openError) => openBox({ title: "refused", icon: "warn", extra: el("p", null, openError.detail ?? openError.message) }));
	enterScreen("session", (screenParts) => {
		screenParts.recordId = sessionId; screenParts.shownSet = "sessions";
		screenParts.titleText = el("b"); screenParts.stateMark = el("i", { class: "state" });
		screenParts.headBar.append(screenParts.titleText, screenParts.stateMark); screenParts.sideBar.append(findButton(), newButton("minimise", "minimise", { icon: "minimise" }), newButton("close", "close-window", { icon: "close", arg: sessionId }), menuButton());
		screenParts.whoList = el("div", { class: "chips" }); screenParts.stepList = el("ul", { class: "steps" }); screenParts.saidList = el("div", { class: "view" });
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, el("div", { class: "card" }, el("h2", { "data-t": "participants", "data-i": "person" }), screenParts.whoList), el("div", { class: "card" }, el("h2", { "data-t": "checklist", "data-i": "task" }), screenParts.stepList), el("div", { class: "card" }, el("h2", { "data-t": "transcript", "data-i": "message" }), screenParts.saidList))));
		if (mayAct("client") && !signedPerson.lookedId) { screenParts.mainBody.append(el("div", { class: "sayline" }, el("field-box", null, el("input", { name: "say", type: "text", autocomplete: "off", "aria-label": "message", "mlt-enter-click": "never", "mlt-enter": "say" })), newButton("send", "say", { icon: "message", class: "command send" }))); }
	});
	hubState.showAgain = () => showSession(sessionId);
	hubState.pickedPath = `sessions/${sessionId}`;
	resetPane();
}
/** The whole text of a find: a section of a document, or what someone said. */
function showDocument(rowPath) {
	const documentRow = rowOf(rowPath);
	enterScreen("document", (screenParts) => {
		[screenParts.shownSet] = rowPath.split("/");
		screenParts.headBar.append(el("b", null, documentRow.name));
		screenParts.sideBar.append(findButton(), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, el("div", { class: "card" }, el("p", { class: "address" }, documentRow.note), markdownBlock(documentRow.text ?? documentRow.note)))));
	});
	hubState.showAgain = showIndex;
	hubState.pickedPath = rowPath;
	resetPane();
}
async function showItem(itemId) {
	const openedItem = await hubRig.openItem(itemId, hubState.roleId), boardItem = hubModel.get("board", itemId);
	enterScreen("document", (screenParts) => {
		screenParts.shownSet = "board";
		screenParts.headBar.append(el("b", null, boardItem?.name ?? itemId));
		screenParts.sideBar.append(findButton(), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, el("div", { class: "card" }, el("p", { class: "address" }, itemId), markdownBlock(openedItem.text), openedItem.more && el("p", { "data-t": "s-cut" })))));
	});
	hubState.showAgain = showIndex;
	hubState.pickedPath = `board/${itemId}`;
	resetPane();
}
function showTask(taskId) {
	enterScreen("task", (screenParts) => {
		screenParts.recordId = taskId; screenParts.shownSet = "tasks";
		screenParts.titleText = el("b"); screenParts.stateMark = el("i", { class: "state" });
		screenParts.headBar.append(screenParts.titleText, screenParts.stateMark); screenParts.sideBar.append(findButton(), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		Object.assign(screenParts, createLog("log fill"));
		screenParts.mainBody.append(el("div", { class: "view fill" }, el("div", { class: "card" }, el("h2", { "data-t": "output", "data-i": "line" }), screenParts.logView)));
	});
	hubRig.openTask(taskId).catch((openError) => openError.isUnsent || openBox({ title: "refused", icon: "warn", extra: el("p", null, openError.detail ?? openError.message) }));
	hubState.showAgain = () => showTask(taskId);
	hubState.pickedPath = `tasks/${taskId}`;
	resetPane();
}

/* ---- a part: a tool a project offers. The portal knows none by name, and draws what its program answers ---- */
/** What the blocks of a part need of the Hub. A menu of a part reaches its own calls and no command of the Hub. */
const PART_TOOLS = {
	menuNode(rowPath, tableRow) {
		hubState.openPart.entries.set(rowPath, tableRow);
		tableRow.menu.forEach((menuItem, itemIndex) => hubState.openPart.entries.set(`${rowPath}/${itemIndex}`, menuItem));
		return newButton("menu", "part-row", { arg: rowPath, icon: "menu" });
	},
	itemNode(menuItem, itemPath) {
		hubState.openPart.entries.set(itemPath, menuItem);
		return namedButton(menuItem.name, "part-item", { icon: menuItem.icon ?? "more", arg: itemPath });
	},
	/** Its values go to a call of the part. Without fields of its own it takes those the call is described with. */
	formNode: (partBlock) => new Form({ id: `part-${hubState.openPart.id}-${partBlock.call}`, fields: partBlock.fields ?? hubModel.get("actions", `${hubState.openPart.id}:${partBlock.call}`)?.fields, commands: [{ name: "part-form", label: partBlock.command, isDanger: partBlock.isDanger, word: partBlock.word, plan: partBlock.plan }] },
		{ templates: hubTemplates, controls: formControls, plan: planOfPart(partBlock.values), send: (_, formValues) => callPart(partBlock.call, { ...partBlock.values, ...formValues }) }).node
};
/** A plan, an answer on the command line and a place on the dashboard are there to be read: a menu, a button or a form in it is not drawn. */
const PLAN_TOOLS = { menuNode: () => null, itemNode: () => null, formNode: () => null };
const planOfPart = (keptArguments) => async (planName, formValues) => {
	const { blocks: planBlocks } = await hubRig.callPart(hubState.openPart.id, planName, { ...keptArguments, ...formValues }, hubState.roleId);
	return planBlocks.map((planBlock, blockIndex) => blockNode(planBlock, `plan/${blockIndex}`, PLAN_TOOLS));
};
/** Takes away what every part outside `keptParts` brought, and takes no answer that is still on its way. */
function dropBrought(keptParts) {
	hubState.broughtLoads = new Map();
	const keptPlaces = new Set(keptParts.flatMap((offeredPart) => PART_PLACES.filter((placeName) => offeredPart[placeName]).map((placeName) => `${placeName}/${offeredPart.id}`)));
	hubState.partBrought = new Map([...hubState.partBrought].filter(([placeKey]) => keptPlaces.has(placeKey)));
	for (const [setName, placeName] of [["questions", "inbox"], ["nodes", "directory"]]) { hubModel.fill(setName, hubModel.all(setName).filter((modelRow) => !modelRow.part || keptPlaces.has(`${placeName}/${modelRow.part}`))); }
}
/** Asks the parts for what they bring to these places. It runs when a list that shows them opens and when the parts are read, and never polls. Each part and each place stands for itself. */
function loadBrought(placeNames) {
	// the blocked items under each item they wait for; the board is read only where an entry names an item
	if (placeNames.includes("inbox") && !isHidden("board") && hubModel.all("questions").some((questionRow) => questionRow.item)) {
		const askedLoad = {};
		hubState.broughtLoads.set("held", askedLoad);
		hubRig.board("blocked", hubState.roleId, "").then(({ rows: boardRows }) => {
			if (hubState.broughtLoads.get("held") !== askedLoad) { return; }
			hubState.heldItems = new Map();
			for (const boardItem of boardRows ?? hubModel.all("board")) {
				for (const blockerName of (boardItem.blockedBy ?? "").split(",")) {
					const blockerId = blockerName.trim().replace(/\.md$/, "");
					hubState.heldItems.has(blockerId) ? hubState.heldItems.get(blockerId).push(boardItem) : hubState.heldItems.set(blockerId, [boardItem]);
				}
			}
			drawAll();
		}).catch(() => { /* a board that cannot be read leaves the order as it was */ });
	}
	hubState.partList.forEach((offeredPart) => placeNames.filter((placeName) => offeredPart[placeName]).forEach(async (placeName) => {
		const placeKey = `${placeName}/${offeredPart.id}`, askedLoad = {}, rowId = (partKey) => `${offeredPart.id}:${encodeURIComponent(partKey)}`;
		hubState.broughtLoads.set(placeKey, askedLoad);
		let partRows = [], broughtAnswer;
		try {
			const partAnswer = await hubRig.callPart(offeredPart.id, offeredPart[placeName], {}, hubState.roleId);
			if (placeName !== "dashboard") {
				partRows = partAnswer[placeName === "inbox" ? "entries" : "nodes"].map((partRow) => ({ id: rowId(partRow.id), part: offeredPart.id, member: offeredPart.name, name: partRow.name, note: partRow.note, text: partRow.text, values: partRow.values,
					...(placeName === "inbox" ? { since: partRow.since ?? 0, call: partRow.call ?? offeredPart.start, state: "waiting" } : { call: partRow.call, edges: (partRow.edges ?? []).flatMap((partEdge) => Object.keys(EDGE_SETS).filter((endKind) => partEdge[endKind] !== undefined).map((endKind) => ({ name: partEdge.name, path: `${EDGE_SETS[endKind]}/${endKind === "node" ? rowId(partEdge.node) : partEdge[endKind]}` }))) }) }));
			}
			broughtAnswer = { blocks: partAnswer.blocks };
		} catch (partError) {
			// without a connection nothing was asked, and what is shown stays
			if (partError.isUnsent) { return; }
			// a refusal of the rig has its own words, an answer of a wrong form has none for a person
			broughtAnswer = { faultText: partError.detail ?? "" };
		}
		if (hubState.broughtLoads.get(placeKey) !== askedLoad) { return; }
		hubState.partBrought.set(placeKey, broughtAnswer);
		if (placeName !== "dashboard") {
			const setName = placeName === "inbox" ? "questions" : "nodes";
			hubModel.fill(setName, [...hubModel.all(setName).filter((modelRow) => modelRow.part !== offeredPart.id), ...partRows].sort((oneRow, otherRow) => (oneRow.since ?? 0) - (otherRow.since ?? 0)));
		}
		drawAll();
	}));
}
const FORM_TAGS = new Set(["form-field", "form-message", "form-commands", "section", "h2", "h3", "p", "ul", "ol", "li", "b", "em", "small", "code", "br", "hr"]);
/** What the Hub takes from a template of a project: places and words, made anew. A script, a link, a picture or a command in it is left out. */
const safeMarkup = (rawNode) => rawNode.nodeType === Node.TEXT_NODE ? rawNode.data : FORM_TAGS.has(rawNode.localName)
	? el(rawNode.localName, { name: rawNode.localName === "form-field" && rawNode.getAttribute("name"), class: rawNode.matches("section.columns") && "columns" }, ...Array.from(rawNode.childNodes, safeMarkup)) : null;
const loadParts = async () => {
	const wantedRole = hubState.roleId, foundParts = await hubRig.parts(wantedRole);
	if (wantedRole !== hubState.roleId) { return; }
	hubState.partList = foundParts; hubState.loadFaults.delete("parts");
	// every call a project describes is an operation of the Hub, so the lists, the form, the address and the command line know it
	hubModel.fill("actions", [...hubModel.all("actions").filter((actionRow) => !actionRow.part), ...foundParts.flatMap((offeredPart) => (offeredPart.described ?? []).map((callData) => ({ id: `${offeredPart.id}:${callData.call}`, path: `/${offeredPart.id}/${callData.call}`, name: callData.purpose, note: offeredPart.name, group: offeredPart.name, tier: "guest", fields: callData.fields, part: offeredPart.id, call: callData.call })))]);
	for (const offeredPart of foundParts) {
		for (const [callName, formText] of Object.entries(offeredPart.forms ?? {})) {
			const formTemplate = document.createElement("template");
			formTemplate.content.append(el("form-layout", null, ...Array.from(new DOMParser().parseFromString(formText, "text/html").body.childNodes, safeMarkup)));
			// one call has a form in its part, and one in the box that runs it
			hubTemplates.define(`form-part-${offeredPart.id}-${callName}`, formTemplate).define(`form-run-${offeredPart.id}:${callName}`, formTemplate);
		}
	}
	dropBrought(foundParts);
	const openedPart = currentScreen?.name === "part" && foundParts.find((offeredPart) => offeredPart.id === hubState.openPart?.id);
	// a feature that was given may be the first of its part that opens
	if (openedPart && openedPart.start !== hubState.openPart.start) { showPart(openedPart.id); } else if (openedPart) { hubState.openPart.features = openedPart.features; showFeatures(); }
	drawAll();
	loadBrought(PART_PLACES);
};
/** Calls the open part, and shows what it answers. */
async function callPart(callName, callValues = {}) {
	const askedPart = hubState.openPart, { blocks: answeredBlocks } = await hubRig.callPart(askedPart.id, callName, callValues, hubState.roleId);
	showAnswer(askedPart, answeredBlocks);
}
/** An answer for a part that was left meanwhile is dropped. */
function showAnswer(askedPart, answeredBlocks) {
	if (hubState.openPart !== askedPart || currentScreen?.name !== "part") { return; }
	askedPart.entries.clear();
	// the keyboard goes on from the same field of the same form, which the answer brings anew
	const heldNode = document.activeElement, heldForm = heldNode.form?.dataset.form, heldPlace = heldForm && [...heldNode.form.elements].indexOf(heldNode);
	replaceChildren(currentScreen.partView, ...answeredBlocks.map((partBlock, blockIndex) => el("div", { class: "card" }, blockNode(partBlock, blockIndex, PART_TOOLS))));
	resetPane();
	heldForm && currentScreen.partView.querySelector(`form[data-form="${CSS.escape(heldForm)}"]`)?.elements[heldPlace]?.focus();
}
/** What the person may ask for in the open part, below its blocks. */
function showFeatures() {
	const shownFeatures = (hubState.openPart.features ?? []).filter((partFeature) => partFeature.state === "shown");
	replaceChildren(currentScreen.askView, shownFeatures.length > 0 && el("div", { class: "card" }, el("h2", { "data-t": "s-features-shown" }), ...shownFeatures.map((partFeature) => el("div", { class: "feature" }, el("b", null, partFeature.title), partFeature.purpose && el("p", null, partFeature.purpose),
		partFeature.asked ? el("p", { "data-t": `s-feature-${partFeature.asked}` }) : newButton("ask-access", "ask-feature", { icon: "message", arg: partFeature.id })))));
}
/** Opens a part with its first call, or with the blocks of a call that has answered already. */
async function showPart(partId, answeredBlocks) {
	const openedPart = hubState.partList.find((offeredPart) => offeredPart.id === partId);
	if (!openedPart) { return showIndex(); }
	hubState.openPart = { ...openedPart, entries: new Map() }; hubState.pickedPath = null;
	enterScreen("part", (screenParts) => {
		screenParts.headBar.append(el("b", null, openedPart.name));
		screenParts.sideBar.append(findButton(), newButton("reload", "open-part", { icon: "reset", arg: partId }), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		screenParts.partView = el("div", { class: "view" }, el("p", { "data-t": "s-part" }));
		screenParts.askView = el("div", { class: "view" });
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, screenParts.partView, screenParts.askView));
	});
	hubState.showAgain = () => showPart(partId);
	resetPane();
	showFeatures();
	// nothing of it is open to the person, only what may be asked for
	if (answeredBlocks || openedPart.start === "") { return showAnswer(hubState.openPart, answeredBlocks ?? []); }
	try {
		await callPart(openedPart.start);
	} catch (partError) {
		// a part that fails says so at its own place, and the rest of the portal stays
		if (hubState.openPart?.id === partId && currentScreen?.name === "part") { replaceChildren(currentScreen.partView, el("div", { class: "card" }, el("h2", { "data-t": "s-part-failed", "data-i": "warn" }), el("p", null, partError.detail ?? partError.message))); }
	}
}

/* ---- the command line: the same actions by their address; one log for every open window ---- */
const LOG_KEPT = 300, TYPED_KEPT = 50;
const lineChannel = new BroadcastChannel("portal-lines");
lineChannel.onmessage = ({ data: lineRow }) => hubModel.put("lines", lineRow);
const addLine = (newLine) => { const lineRow = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString(), ...newLine }; hubModel.put("lines", lineRow); lineChannel.postMessage(lineRow); };
const permittedActions = () => { const hasActions = !isHidden("actions"); return hubModel.all("actions").filter((actionRow) => mayAct(actionRow.tier) && (hasActions || actionRow.part)); };
const typedLines = () => JSON.parse(keptValues.get("typed", "[]"));
/** How the text of a line becomes the value of a field, by its kind. A text that is no such value gives undefined. */
const LINE_KINDS = {
	number: { hint: "a number", read: (valueText) => (Number.isFinite(Number(valueText)) ? Number(valueText) : undefined) },
	flag: { hint: "yes or no", read: (valueText) => ({ yes: true, no: false })[valueText] },
	moment: { hint: "a date and a time, as 2026-05-04T09:30", read: (valueText) => (Number.isNaN(Date.parse(valueText)) ? undefined : new Date(valueText).toISOString()) },
	several: { read: (valueText) => valueText.split(",") }
};
/** A menu below a result raises commands of the Hub. */
const LINE_TOOLS = { itemNode: (menuItem) => namedButton(menuItem.name, menuItem.command, { icon: "more", arg: menuItem.argument }) };
/** A text of Markdown, as the documents, the items and the messages of the team are written. */
const markdownBlock = (markdownText) => blockNode({ kind: "markdown", text: markdownText }, 0, {});
function showCommandLine() {
	enterScreen("lines", (screenParts) => {
		setText(screenParts.headBar.appendChild(el("b", { "data-t": "command-line" })), "");
		screenParts.sideBar.append(findButton(), newButton("close", "back-to-index", { icon: "close" }), menuButton());
		Object.assign(screenParts, createLog("log lines fill"));
		screenParts.lineInput = el("input", { name: "line", type: "text", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "command", list: "line-paths", "mlt-enter-click": "never", "mlt-enter": "type-line" });
		screenParts.typedPlace = -1;
		screenParts.lineInput.addEventListener("keydown", (keyEvent) => {
			const oldLines = typedLines(), stepBy = { ArrowUp: 1, ArrowDown: -1 }[keyEvent.key];
			if (!stepBy) { return; }
			keyEvent.preventDefault();
			screenParts.typedPlace = Math.min(Math.max(screenParts.typedPlace + stepBy, -1), oldLines.length - 1);
			screenParts.lineInput.value = oldLines[screenParts.typedPlace] ?? "";
		});
		screenParts.mainBody.append(screenParts.logView, el("div", { class: "sayline" }, el("field-box", null, screenParts.lineInput), newButton("run", "type-line", { icon: "run", class: "command send" })), el("datalist", { id: "line-paths" }, ...["help", "clear", ...permittedActions().map((actionRow) => actionRow.path)].map((pathText) => el("option", { value: pathText }))));
	});
	hubState.showAgain = showCommandLine;
	resetPane();
	currentScreen.lineInput.focus();
}
async function typeLine(typedText) {
	addLine({ kind: "typed", who: signedPerson.name, text: typedText });
	keptValues.set("typed", JSON.stringify([typedText, ...typedLines().filter((oldLine) => oldLine !== typedText)].slice(0, TYPED_KEPT)));
	const [actionPath, ...valueWords] = typedText.match(/(?:[^\s"]|"[^"]*"?)+/g).map((lineWord) => lineWord.replaceAll("\"", ""));
	if (actionPath === "help") { return addLine({ kind: "table", rows: permittedActions().map((actionRow) => [actionRow.path, actionRow.name, actionRow.fields.map((fieldSpec) => (fieldSpec.required ? `${fieldSpec.name}=` : `[${fieldSpec.name}=]`)).join(" ")]) }); }
	const calledAction = permittedActions().find((actionRow) => actionRow.path === actionPath);
	if (!calledAction) { return addLine({ kind: "text", level: "error", text: `${actionPath}: there is no such action. Type help for the list.` }); }
	const givenValues = Object.fromEntries(valueWords.map((valueWord) => { const [fieldName, ...valueParts] = valueWord.split("="); return [fieldName, valueParts.join("=")]; }));
	const missingFields = calledAction.fields.filter((fieldSpec) => fieldSpec.required && !givenValues[fieldSpec.name]);
	const strayNames = Object.keys(givenValues).filter((fieldName) => !calledAction.fields.some((fieldSpec) => fieldSpec.name === fieldName));
	const lineValues = Object.fromEntries(calledAction.fields.filter((fieldSpec) => givenValues[fieldSpec.name]).map((fieldSpec) => [fieldSpec.name, LINE_KINDS[fieldSpec.kind] ? LINE_KINDS[fieldSpec.kind].read(givenValues[fieldSpec.name]) : givenValues[fieldSpec.name]]));
	const wrongFields = calledAction.fields.filter((fieldSpec) => fieldSpec.name in lineValues && (lineValues[fieldSpec.name] === undefined || (fieldSpec.options && ![lineValues[fieldSpec.name]].flat().every((chosenOption) => fieldSpec.options.includes(chosenOption)))));
	if (missingFields.length || strayNames.length || wrongFields.length) {
		return addLine({ kind: "text", level: "warn", text: [...missingFields.map((fieldSpec) => `${fieldSpec.name}= is needed${fieldSpec.options ? `: ${fieldSpec.options.join(", ")}` : ""}`), ...wrongFields.map((fieldSpec) => `${fieldSpec.name}= takes ${fieldSpec.options ? fieldSpec.options.join(", ") : LINE_KINDS[fieldSpec.kind].hint}`), ...strayNames.map((fieldName) => `${fieldName}= is not known here`)].join("\n") });
	}
	if (calledAction.part) {
		try {
			return addLine({ kind: "answer", ...await hubRig.callPart(calledAction.part, calledAction.call, lineValues, hubState.roleId) });
		} catch (callError) {
			return addLine({ kind: "text", level: "error", text: callError.detail ?? callError.message });
		}
	}
	const taskId = startTask(calledAction.id, `by ${signedPerson.name}, command line`);
	addLine({ kind: "text", text: `${calledAction.name}: ${hubModel.get("tasks", taskId).state === "queued" ? "waits in the line" : "started"} ${calledAction.line}` });
	addLine({ kind: "menu", items: [{ name: "Open the task", command: "open-task", argument: taskId }, { name: "Run it again", command: "ask-run", argument: calledAction.id }] });
}

/* ---- drawing: every change of the model or of the choice ends here ---- */
function drawAll() {
	const shownScreen = currentScreen;
	// the setup is of the whole rig: in the role of one project it closes
	if (shownScreen?.name === "setup" && (!mayAct("admin") || roleNow()?.group)) { return showIndex(); }
	if (isHidden(shownScreen?.shownSet)) { return showIndex(); }
	if (shownScreen?.name === "index") {
		drawList(shownScreen.modeList, [...INDEX_MODES.filter((modeName) => !isHidden(modeName)), ...(MORE_MODES.includes(hubState.indexMode) ? [hubState.indexMode] : [])].map((modeName) => ({ key: modeName, stamp: String(modeName === hubState.indexMode) })), ({ key: modeName }) => newButton(modeName, "mode", { arg: modeName, icon: MODE_ICON[modeName] || "record", pressed: modeName === hubState.indexMode }));
		if (shownScreen.shownMode !== hubState.indexMode) {
			shownScreen.shownMode = hubState.indexMode;
			shownScreen.modeList.querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
		}
		drawList(shownScreen.itemList, indexItems(), buildItem);
	}
	if (shownScreen?.name === "session" || shownScreen?.name === "task") {
		const modelRow = hubModel.get(`${shownScreen.name}s`, shownScreen.recordId);
		if (modelRow) {
			setText(shownScreen.titleText, modelRow.name); shownScreen.stateMark.dataset.state = modelRow.state;
			if (shownScreen.name === "session") {
				drawList(shownScreen.whoList, [modelRow.member, ...(modelRow.said.some(([personName]) => personName === "Rig owner") ? ["Rig owner"] : [])].map((personName) => ({ key: personName, stamp: personName })), (listItem) => el("span", { class: "chip" }, listItem.key));
				drawList(shownScreen.stepList, modelRow.steps.map(([stepState, stepText], stepIndex) => ({ key: stepIndex, stamp: stepState, shownText: stepText })), (listItem) => el("li", { class: listItem.stamp, "data-i": listItem.stamp === "done" ? "check" : listItem.stamp === "now" ? "run" : "remove" }, listItem.shownText));
				drawList(shownScreen.saidList, modelRow.said.map(([saidBy, saidText], saidIndex) => ({ key: saidIndex, stamp: "", saidBy, saidText })), (listItem) => el("div", { class: "said" }, el("small", null, listItem.saidBy), markdownBlock(listItem.saidText)));
			} else {
				drawList(shownScreen.logView, [...(modelRow.logStart ? [{ key: "cut", stamp: "" }] : []), ...modelRow.log.map((logText, logIndex) => ({ key: (modelRow.logStart ?? 0) + logIndex, stamp: logText }))], (listItem) => listItem.key === "cut" ? el("p", { "data-t": "s-cut-start" }) : el("div", null, listItem.stamp));
				shownScreen.showEnd();
			}
		}
	}
	if (shownScreen?.name === "lines" && shownScreen.logView) {
		drawList(shownScreen.logView, hubModel.all("lines").filter((lineRow) => lineRow.at > (shownScreen.shownFrom || "")).sort((oneLine, otherLine) => (oneLine.at < otherLine.at ? -1 : 1)).slice(-LOG_KEPT).map((lineRow) => ({ key: lineRow.id, stamp: "", lineRow })), ({ lineRow }) => lineRow.kind === "typed" ? el("div", { class: "typed" }, el("small", null, `${lineRow.who} ${lineRow.at.slice(11, 19)}`), el("b", null, lineRow.text)) : lineRow.kind === "answer" ? el("div", { class: "answer" }, ...lineRow.blocks.map((answeredBlock, blockIndex) => blockNode(answeredBlock, `${lineRow.id}/${blockIndex}`, PLAN_TOOLS))) : blockNode(lineRow, 0, LINE_TOOLS));
		shownScreen.showEnd();
	}
	paneMenus.draw();
}

/* ---- the menu pane: menus as data, drawn by the library ---- */
const paneMenus = new MenuStack(hubPlane.contextBody, { openKeys: JSON.parse(keptValues.get("open", "[]")), keepOpen: (openKeys) => keptValues.set("open", JSON.stringify(openKeys)) });
const closePane = () => hubPlane.context.classList.remove("-lt-open");
const openPane = () => hubPlane.context.classList.add("-lt-open");
/** Back to the stack, with no card over it. */
const resetPane = () => paneMenus.show(menusShown);
/** `lookedId` names the person or the role whose Hub an admin looks at in this window, and is empty in the own one. */
let signedPerson = { id: "me", name: "", note: "", lookedId: "" };
const aboutBlock = (iconName, modelRow) => modelRow ? el("pane-block", { "data-i": iconName }, el("b", null, modelRow.name), el("span", null, modelRow.member || modelRow.note), modelRow.member ? el("span", null, modelRow.note) : null, stateIcon(modelRow)) : null;
const rowOf = (rowPath) => { const [setName, rowId] = (rowPath || "/").split("/"); return isHidden(setName) ? undefined : hubModel.get(setName, rowId); };
/** An entry: its word, the command it raises, and what else it says. */
const menuEntry = (entryId, commandName = entryId, iconName = "more", entryOptions = {}) => ({ id: entryId, command: commandName, icon: iconName, isAsking: commandName.startsWith("ask-"), ...entryOptions });
const dataEntry = (labelText, commandName, iconName, entryArgument, entryOptions = {}) => ({ id: commandName, command: commandName, icon: iconName, label: labelText, argument: entryArgument, ...entryOptions });
const menuBranch = (branchId, iconName, listEntries, branchOptions = {}) => ({ id: branchId, icon: iconName, entries: listEntries, ...branchOptions });
/** The edges of a node of the directory: each leads to the next node. Where the card is not itself their record, `sourceId` names it. */
const nodeEdge = (setName, modelRow, iconName) => dataEntry(modelRow.name, "node", iconName, `${setName}/${modelRow.id}`);
const edgeList = (headingId, edgeEntries, sourceId = "") => edgeEntries.length ? [{ id: headingId, isHeading: true }, ...edgeEntries, sourceId && { id: sourceId, isHeading: true }] : [];
/** The nodes of the parts whose edges lead here. */
const partEdges = (rowPath) => edgeList("from-tools", hubModel.all("nodes").filter((nodeRow) => nodeRow.edges.some((partEdge) => partEdge.path === rowPath)).map((nodeRow) => nodeEdge("nodes", nodeRow, "record")));
const groupEdges = (modelRow, sourceId) => edgeList("belongs", shownRows("groups").filter((groupRow) => modelRow?.groups?.includes(groupRow.id)).map((groupRow) => nodeEdge("groups", groupRow, "group")), sourceId);
const languageBranch = () => menuBranch("language", "language", () => [...LANG_NAMES, "browser", "system"].map((langName) => menuEntry(`lang-${langName}`, "lang", "language", { argument: langName, isChosen: keptValues.get("lang", "browser") === langName })));
/** What a person may choose for this browser, or leave as it is set for everyone. */
const choiceBranch = (choiceName, offeredNames, chosenName) => menuBranch(choiceName, "settings", () => ["", ...offeredNames].map((offeredName) => menuEntry(`${choiceName}-${offeredName || "common"}`, choiceName, "settings", { argument: offeredName, isChosen: chosenName === offeredName })));
const looksOf = () => { const chosenLook = keptValues.get("look", ""); return choiceBranch("look", offeredLooks(), offeredLooks().includes(chosenLook) ? chosenLook : ""); };
const sidesOf = () => choiceBranch("side", ["left", "right"], keptValues.get("side", ""));
const debugBranch = () => menuBranch("debug", "debug", () => [
	!hubRig.isLive && !isDemo && menuBranch("try-as", "person", () => ["owner", "client", "guest"].map((tierName) => menuEntry(`as-${tierName}`, "as", "person", { argument: tierName, isChosen: hubState.roleTier === tierName }))),
	menuBranch("show-screen", "open", () => Object.keys(stateScreens).map((screenName) => menuEntry(`show-${screenName}`, "show", "open", { argument: screenName }))),
	menuEntry("login", "login", "logout"), menuEntry("clear-cookies", "ask-logout", "trash"), menuEntry("clear-caches", "clear-caches", "trash")]);
/** The accounts of the whole rig are the work of an admin of the team, never of one workspace. */
const mayManagePeople = () => hubRig.isLive && mayAct("admin") && !roleNow()?.group;
/** A role of the whole rig stands alone, and one of a workspace says which: `client [Remote manager]`. */
const roleNow = () => hubState.roleList.find((roleRow) => roleRow.id === hubState.roleId);
const placeOf = (roleRow) => roleRow.group ? ` [${hubModel.get("groups", roleRow.group)?.name ?? roleRow.group}]` : null;
const roleBranch = () => menuBranch("acting", "person", () => hubState.roleList.map((roleRow) => menuEntry(roleRow.name ? "role" : roleRow.word, "role", null, { argument: roleRow.id, label: roleRow.name, value: placeOf(roleRow), isChosen: roleRow.id === hubState.roleId })),
	{ value: roleNow() && el("span", null, roleNow().name ?? el("span", { "data-t": roleNow().word }), placeOf(roleNow())) });
/** What an admin does with an act on another admin: the last word of each counts while it is open, and the asker takes it back. */
const personAskEntries = ({ id: requestId, action: actName, arguments: askedValues, answer: ownAnswer, requestState, isOwn }) => requestState === "open" || requestState === "stuck"
	? [{ id: { "person-drop": "s-wants-drop", "person-keyword": askedValues.id.startsWith("role:") ? "s-wants-role" : "s-wants-keyword", "person-suspend": `s-wants-${askedValues.act}` }[actName] ?? "s-wants-save", isHeading: true }, ownAnswer && { id: `s-said-${ownAnswer}`, isHeading: true }, requestState === "stuck" && { id: "s-person-stuck", isHeading: true },
		mayManagePeople() && ownAnswer !== "yes" && menuEntry("agree", "ask-person-answer", "check", { argument: `${requestId}/yes` }), mayManagePeople() && ownAnswer !== "no" && menuEntry("refuse", "ask-person-answer", "close", { argument: `${requestId}/no`, isDanger: true }),
		isOwn && menuEntry("withdraw-request", "ask-person-withdraw", "remove", { argument: requestId, isDanger: true })]
	: [{ id: `s-person-${requestState}`, isHeading: true }, menuEntry("forget-request", "forget-request", "remove", { argument: requestId })];
const modeEntries = (modeNames) => modeNames.filter((modeName) => !isHidden(modeName)).map((modeName) => menuEntry(modeName, "mode", MODE_ICON[modeName] || "record", { argument: modeName, value: modeName === "questions" && hubModel.all("questions").length, isPressed: currentScreen?.name === "index" && modeName === hubState.indexMode }));

const MENU_MAKERS = {
	"index-mode": () => ({ blocks: [
		edgeList("windows", hubState.openWindows.map((sessionId) => rowOf(`sessions/${sessionId}`)).filter(Boolean).map((sessionRow) => dataEntry(sessionRow.name, "open-session", "session", sessionRow.id))),
		[...modeEntries(INDEX_MODES), menuBranch("more-lists", "record", () => modeEntries(MORE_MODES))],
		edgeList("parts", hubState.partList.map((offeredPart) => dataEntry(offeredPart.name, "open-part", offeredPart.icon, offeredPart.id, { isPressed: currentScreen?.name === "part" && hubState.openPart?.id === offeredPart.id }))),
		[menuEntry("command-line", "command-line", "debug"), (!hubRig.isLive || !roleNow()?.group) && mayAct("admin") && !isHidden("sessions") && menuEntry("launch", "ask-launch", "add"), mayAct("admin") && !isHidden("dispatch") && menuEntry("give-work", "ask-give-work", "line"), mayManagePeople() && menuEntry("add-person", "ask-person", "person"), !hubRig.isLive && mayAct("client") && menuEntry("create-group", "ask-create-group", "group")]] }),
	/** What concerns the rig as a whole. Its lists are those of the index, gathered for the owner. */
	"this-rig": () => ({ blocks: [[!hubRig.isLive && menuEntry("hub-setup", "hub-setup", "settings", { isPressed: currentScreen?.name === "setup" }), !isHidden("actions") && menuEntry("operations", "mode", "run", { argument: "actions" }), menuEntry("administration", "mode", "person", { argument: "people" }), mayManagePeople() && menuEntry("who-has-what", "who-has-what", "key"), !isHidden("config") && menuEntry("configuration", "mode", "record", { argument: "config" }), !isHidden("consoles") && menuEntry("rig-consoles", "mode", "debug", { argument: "consoles" })]] }),
	status: () => ({ blocks: [[languageBranch(), looksOf(), sidesOf(), debugBranch(), menuEntry("reset", "ask-reset", "reset")]] }),
	session: (rowPath) => {
		const sessionRow = rowOf(rowPath), isLiveSession = sessionRow && sessionRow.state !== "closed", isOpen = currentScreen?.name === "session" && currentScreen.recordId === sessionRow?.id;
		return { about: aboutBlock("session", sessionRow), blocks: [
			isOpen ? [menuEntry("minimise", "minimise", "minimise"), menuEntry("close", "close-window", "close", { argument: sessionRow.id })] : [menuEntry("open", "open-session", "open", { argument: sessionRow?.id }), menuEntry("session-address", "show-address", "link", { argument: sessionRow?.id })],
			isLiveSession ? [mayAct("client") && menuEntry("message", "ask-message", "message", { argument: sessionRow.id }), mayAct("admin") && (sessionRow.state === "paused" ? menuEntry("resume", "set-state", "run", { argument: `${sessionRow.id}/resume` }) : menuEntry("pause", "set-state", "pause", { argument: `${sessionRow.id}/pause` })), mayAct("admin") && menuEntry("stop", "ask-stop", "stop", { argument: rowPath, isDanger: true })] : [],
			groupEdges(sessionRow), partEdges(rowPath),
			!hubRig.isLive && mayAct("client") ? [menuEntry("add-to-group", "ask-choose-group", "add", { argument: sessionRow?.id }), menuEntry("unlink", "ask-unlink", "remove", { argument: sessionRow?.id })] : []] };
	},
	question: (rowPath) => {
		const questionRow = rowOf(rowPath), sessionRow = questionRow?.device && rowOf(`sessions/${questionRow.device}`);
		const answerEntries = questionRow?.part ? [menuEntry("open", "open-entry", "open", { argument: rowPath })] : questionRow?.kind === "access" ? [{ id: "s-wants-access", isHeading: true }, mayManagePeople() && menuEntry("add-person", "ask-person-asked", "person", { argument: questionRow.id }), mayAct("admin") && !roleNow()?.group && menuEntry("dismiss", "ask-dismiss", "remove", { argument: questionRow.id, isDanger: true })] : questionRow?.kind === "feature-request" ? [{ id: "s-wants-feature", isHeading: true }, mayManagePeople() && questionRow.person !== questionRow.account && menuEntry("give-feature", "ask-give-feature", "check", { argument: questionRow.id }), mayManagePeople() && menuEntry("dismiss", "ask-dismiss", "remove", { argument: questionRow.id, isDanger: true })] : questionRow?.kind === "person-request" ? personAskEntries(questionRow) : questionRow?.id.startsWith("review:") ? [{ id: "s-waits-verdict", isHeading: true }] : hubRig.isLive ? [menuEntry("answer", "ask-answer", "message", { argument: questionRow?.id })] : !questionRow || !mayAct("owner") ? [] : questionRow.kind === "permission" ? [menuEntry("allow", "answer", "check", { argument: questionRow.id }), menuEntry("deny", "answer", "close", { argument: questionRow.id, isDanger: true })] : [...questionRow.options.map((optionText, optionIndex) => ({ ...dataEntry(optionText, "answer", "check", questionRow.id), id: `option-${optionIndex}` })), menuEntry("answer", "ask-answer", "message", { argument: questionRow.id })];
		return { about: aboutBlock("question", questionRow), blocks: [questionRow?.text ? [{ id: "text", isHeading: true, label: questionRow.text }] : [], questionRow?.since ? edgeList("waits-since", [{ id: "moment", isHeading: true, label: valueNode(questionRow.since, { kind: "moment" }) }]) : [], edgeList("holds-up", [sessionRow && nodeEdge("sessions", sessionRow, "session"), ...(hubState.heldItems.get(questionRow?.item) ?? []).map((boardItem) => ({ id: `held-${boardItem.id}`, isHeading: true, label: boardItem.name }))].filter(Boolean)), answerEntries] };
	},
	action: (rowPath) => { const actionRow = rowOf(rowPath); return { about: aboutBlock("action", actionRow), blocks: [actionRow?.path ? [{ id: "path", isHeading: true, label: actionRow.path }] : [], [actionRow && mayAct(actionRow.tier) && menuEntry("run", "ask-run", "run", { argument: actionRow.id })]] }; },
	task: (rowPath) => {
		const taskRow = rowOf(rowPath), isGoing = taskRow && ["running", "queued"].includes(taskRow.state), taskAction = taskRow?.action && !isHidden("actions") && hubModel.get("actions", taskRow.action);
		return { about: aboutBlock("task", taskRow), blocks: [[currentScreen?.name !== "task" && menuEntry("open", "open-task", "open", { argument: taskRow?.id }), isGoing && mayAct("admin") && !roleNow()?.group && menuEntry("stop", "ask-stop", "stop", { argument: rowPath, isDanger: true }), taskAction && !isGoing && mayAct(taskAction.tier) && menuEntry("run-again", "ask-run", "retry", { argument: taskRow.action })]] };
	},
	person: (rowPath) => {
		const personRow = rowOf(rowPath);
		return { about: aboutBlock("person", personRow), blocks: [groupEdges(personRow, personRow?.role === "member" ? "source-member" : "source-contact"),
			edgeList("works-on", shownRows("sessions").filter((sessionRow) => personRow && (sessionRow.members || sessionRow.member || "").split(", ").includes(personRow.name)).map((sessionRow) => nodeEdge("sessions", sessionRow, "session")), "source-session"), partEdges(rowPath),
			hubRig.isLive ? [...(mayManagePeople() && personRow && personRow.role !== "member" ? [menuEntry("person-access", "show-access", "key", { argument: personRow.id }), !personRow.state && Object.values(personRow.tiers).every((heldTier) => TIER_RANK[TIER_OF_RECORD[heldTier] ?? "guest"] < TIER_RANK[hubState.roleTier]) && menuEntry("look-as", "ask-look", "look", { argument: personRow.id }), menuEntry("change-person", "ask-person", "settings", { argument: personRow.id }), personRow.state ? menuEntry("admit-person", "ask-person-suspend", "check", { argument: `${personRow.id}/admit` }) : personRow.id !== signedPerson.account && menuEntry("suspend-person", "ask-person-suspend", "ban", { argument: `${personRow.id}/suspend`, isDanger: true }), menuEntry("remove-person", "ask-person-drop", "remove", { argument: personRow.id, isDanger: true })] : [])] : [mayAct("client") && menuEntry("add-to-group", "soon", "add"), mayAct("admin") && menuEntry("drop-member", "soon", "remove", { isDanger: true })]] };
	},
	item: (rowPath) => {
		const boardItem = rowOf(rowPath), itemOwner = boardItem && shownRows("people").find((personRow) => personRow.name === boardItem.owner), itemReviewer = boardItem?.reviewBy && shownRows("people").find((personRow) => personRow.name === boardItem.reviewBy), itemBlocker = boardItem?.blockedBy && hubModel.get("board", boardItem.blockedBy);
		return { about: aboutBlock("record", boardItem), blocks: [
			[boardItem?.canOpen && currentScreen?.name !== "document" && menuEntry("open", "open-item", "open", { argument: boardItem.id }), ...(boardItem?.canOpen ? ["order", "withdraw"].map((askName) => menuEntry(`work-${askName}`, `ask-work-${askName}`, askName === "order" ? "line" : "remove", { argument: boardItem.id })) : [])],
			boardItem?.waits ? edgeList("waits-for", [{ id: "waits", isHeading: true, label: boardItem.waits }]) : [],
			boardItem?.reviewBy ? edgeList("review-by", [itemReviewer ? nodeEdge("people", itemReviewer, "person") : { id: "reviewer", isHeading: true, label: boardItem.reviewBy }]) : [],
			boardItem?.blockedBy ? edgeList("blocked-by", [itemBlocker ? nodeEdge("board", itemBlocker, "record") : { id: "blocker", isHeading: true, label: boardItem.blockedBy }]) : [],
			itemOwner ? edgeList("owned-by", [nodeEdge("people", itemOwner, "person")]) : [], groupEdges(boardItem)] };
	},
	/** A node that a part gave. An edge to what the person cannot see is left out. */
	node: (rowPath) => {
		const nodeRow = rowOf(rowPath), seenEdges = (nodeRow?.edges ?? []).filter((partEdge) => rowOf(partEdge.path));
		return { about: aboutBlock("record", nodeRow), blocks: [nodeRow?.text ? [{ id: "text", isHeading: true, label: nodeRow.text }] : [], [nodeRow?.call && menuEntry("open", "open-entry", "open", { argument: rowPath })],
			seenEdges.flatMap((partEdge, edgeIndex) => { const [setName] = partEdge.path.split("/"); return [partEdge.name !== seenEdges[edgeIndex - 1]?.name && { id: "edge", isHeading: true, label: partEdge.name }, nodeEdge(setName, rowOf(partEdge.path), SET_ICON[setName] ?? "record")]; }), partEdges(rowPath)] };
	},
	document: (rowPath) => ({ about: aboutBlock("record", rowOf(rowPath)), blocks: [[currentScreen?.name !== "document" && menuEntry("open", "open-document", "open", { argument: rowPath })]] }),
	outside: (rowPath) => ({ about: aboutBlock("open", rowOf(rowPath)), blocks: [[menuEntry("open", "open-outside", "open", { argument: rowPath })]] }),
	said: (rowPath) => {
		const saidRow = rowOf(rowPath), sessionRow = saidRow && rowOf(`sessions/${saidRow.device}`);
		return { about: aboutBlock("message", saidRow), blocks: [[saidRow && currentScreen?.name !== "document" && menuEntry("open", "open-document", "open", { argument: rowPath })], saidRow ? edgeList("said-at", [{ id: "moment", isHeading: true, label: valueNode(saidRow.since, { kind: "moment" }) }]) : [], sessionRow ? edgeList("belongs", [nodeEdge("sessions", sessionRow, "session")]) : []] };
	},
	record: (rowPath) => ({ about: aboutBlock("record", rowOf(rowPath)), blocks: [[menuEntry("open", "soon", "open")]] }),
	group: (groupId) => {
		const groupRow = hubModel.get("groups", groupId);
		return { about: aboutBlock("group", groupRow && { ...groupRow, note: "" }), blocks: [
			[!roleNow()?.group && menuEntry(hubState.onlyGroup === groupId ? "group-unfocus" : "group-focus", "group-focus", "search", { argument: groupId }), !hubRig.isLive && mayAct("admin") && menuEntry("invite", "ask-invite", "add", { argument: groupId }), !hubRig.isLive && menuEntry("leave-group", "ask-leave-group", "logout", { argument: groupId, isDanger: true })],
			edgeList("people", shownRows("people").filter((personRow) => personRow.groups.includes(groupId)).map((personRow) => nodeEdge("people", personRow, "person")), "source-people"),
			edgeList("sessions", shownRows("sessions").filter((sessionRow) => sessionRow.groups.includes(groupId)).map((sessionRow) => nodeEdge("sessions", sessionRow, "session")), "source-session"), partEdges(`groups/${groupId}`)] };
	},
	account: () => ({ about: aboutBlock("person", signedPerson), blocks: [
		[menuEntry("logout", "ask-logout", "logout"), menuEntry("profile", "show-profile", "person"), hubRig.isLive && menuEntry("own-access", "show-access", "key"),
			menuBranch("settings", "settings", () => [menuEntry("keys", "show-keys", "key"), hubRig.isLive && menuEntry("add-key", "ask-key-add", "add"), menuEntry("tokens", "soon", "key"), menuEntry("reset", "ask-reset", "reset", { isDanger: true })]), languageBranch(), looksOf(), sidesOf(), debugBranch()],
		[!hubRig.isLive && mayAct("admin") && menuEntry("link", "ask-link", "link")],
		[menuBranch("about", "info", () => [...[["privacy", "privacyLink", "info"], ["contact", "contactLink", "message"]].filter(([, linkKey]) => new RegExp(`^(?:${SAFE_LINK})$`, "u").test(hubSetup[linkKey] ?? ""))
			.map(([entryId, linkKey, iconName]) => menuEntry(entryId, "open-setup-link", iconName, { argument: linkKey })), menuEntry("drop-account", "ask-drop-account", "trash", { isDanger: true })])]] })
};
/** What a person has or a role brings, as the rig told it last. The cards read it at each drawing, so what was given or taken shows at once, and a card with nothing left to show closes. */
const accessNow = (personId) => hubState.shownAccess?.id === personId ? hubState.shownAccess : null;
const aboutHolder = ({ id: holderId, name: holderName }) => holderId.startsWith("role:") ? aboutBlock("key", { name: holderName, note: holderId }) : aboutBlock("person", { name: holderName });
const accessCard = (personId) => () => {
	const shownAccess = accessNow(personId);
	if (!shownAccess) { return null; }
	const placedWords = new Set([...shownAccess.roles.map((roleRow) => roleRow.keyword), ...shownAccess.features.map((featureRow) => featureRow.decided)]);
	const accessBlocks = [
		edgeList("access-tiers", shownAccess.tiers.map(({ scope: scopeName, tier: tierName }) => ({ id: "tier", isHeading: true, label: el("span", null, scopeName === "team" ? el("span", { "data-t": "scope-team" }) : hubModel.get("groups", `product:${scopeName}`)?.name ?? scopeName, ": ", el("span", { "data-t": tierName })) }))),
		edgeList("access-roles", shownAccess.roles.map((roleRow) => dataEntry(roleRow.title, "access-word", "person", roleRow.keyword))),
		edgeList("access-features", shownAccess.features.map((featureRow) => dataEntry(featureRow.title, "access-feature", { open: "check", shown: "info" }[featureRow.state] ?? "close", featureRow.id, { value: el("span", { "data-t": `feature-${featureRow.state}` }) }))),
		edgeList("access-words", shownAccess.words.filter((wordRow) => !placedWords.has(wordRow.keyword)).map((wordRow) => dataEntry(wordRow.title, "access-word", "key", wordRow.keyword))),
		edgeList("access-meta", shownAccess.meta.map((metaText) => ({ id: "meta", isHeading: true, label: metaText })))];
	return { id: "person-access", icon: "key", about: aboutHolder(shownAccess), blocks: [...(accessBlocks.some((blockEntries) => blockEntries.length) ? accessBlocks : [[{ id: "s-no-access", isHeading: true }]]), [shownAccess.mayChange && menuEntry("give-keyword", "access-offers", "add")]] };
};
/** The title of a keyword, from what the rig told last. */
const titleOfKeyword = (keywordText) => [...hubState.shownAccess.offers, ...hubState.shownAccess.words].find((wordRow) => wordRow.keyword === keywordText)?.title ?? keywordText;
/** One way a keyword came: given itself, or by which holders, and who says so: a project, or the rig's own settings of a role. */
const wayLine = ({ holders: holderWords, source: sourceName = "contact", isTaken = false }, leadText = "") => ({ id: "way", isHeading: true, label: el("span", { class: "access-way" }, leadText, holderWords.length === 1 ? el("span", { "data-t": holderWords[0].startsWith("role:") ? "way-role" : "way-own" }) : holderWords.slice(1).map((holderWord) => titleOfKeyword(holderWord)).join(" → "), sourceName === "contact" ? "" : sourceName === "settings" ? el("span", { "data-t": "way-settings" }) : ` [${sourceName}]`, isTaken ? el("span", { "data-t": "way-taken" }) : "") });
/** The card of one feature, or of one keyword: the way it came, and what may be done with it. */
const accessItem = (personId, itemName, isFeature) => () => {
	const shownAccess = accessNow(personId), featureRow = isFeature && shownAccess?.features.find((offeredFeature) => offeredFeature.id === itemName), wordRow = shownAccess?.words.find((heldWord) => heldWord.keyword === (isFeature ? featureRow?.decided : itemName));
	if (!featureRow && !wordRow) { return null; }
	const defaultTier = featureRow && featureRow.decided.startsWith("default:") && featureRow.decided.slice(8);
	return { id: "access-item", icon: "key", label: el("span", { "data-t": featureRow ? "feature" : "keyword-text" }), about: aboutBlock("key", featureRow ? { name: featureRow.title, note: featureRow.purpose } : { name: wordRow.title, note: wordRow.title === wordRow.keyword ? "" : wordRow.keyword }), blocks: [
		featureRow ? [{ id: `feature-${featureRow.state}`, isHeading: true }] : [],
		defaultTier === "nobody" ? [{ id: "default-closed", isHeading: true }] : defaultTier === "everyone" ? [{ id: "default-everyone", isHeading: true }] : defaultTier ? [{ id: "default", isHeading: true, label: el("span", null, el("span", { "data-t": "default-tier" }), " ", el("span", { "data-t": defaultTier })) }] : edgeList("came-by", featureRow ? [wayLine({ holders: featureRow.by, source: wordRow?.isRecorded && personId.startsWith("role:") ? "settings" : "contact" })] : wordRow.ways.length ? wordRow.ways.map((wayRow) => wayLine(wayRow)) : [{ id: "way-none", isHeading: true }]),
		[mayManagePeople() && menuEntry("who-has", "show-holders", "person", { argument: featureRow ? `feature:${featureRow.id}` : wordRow.keyword })],
		shownAccess.mayChange ? [wordRow?.isRecorded ? menuEntry("take-away", "ask-take-keyword", "remove", { argument: wordRow.keyword, isDanger: true }) : featureRow && (featureRow.state === "open" ? menuEntry("hide-feature", "ask-give-keyword", "ban", { argument: `hide:feature:${featureRow.id}`, isDanger: true }) : menuEntry("give-feature", "ask-give-keyword", "check", { argument: `feature:${featureRow.id}` }))] : []] };
};
/** What the projects declare, by its kind, each an entry of one command. */
const offerBlocks = (offerRows, commandName, iconName, entryOptions) => [["access-roles", (kindName) => kindName === "role"], ["access-features", (kindName) => kindName === "feature"], ["access-words", (kindName) => !["role", "feature"].includes(kindName)]]
	.map(([headingId, isWanted]) => edgeList(headingId, offerRows.filter((offerRow) => isWanted(offerRow.kind)).map((offerRow) => dataEntry(offerRow.title, commandName, iconName, offerRow.keyword, entryOptions))));
/** What may be given to a person or a role: what is declared and does not stand on the record yet. */
const accessOffers = (personId) => () => {
	const shownAccess = accessNow(personId);
	return shownAccess && { id: "give-keyword", icon: "add", about: aboutHolder(shownAccess), blocks: [...offerBlocks(shownAccess.offers.filter((offerRow) => offerRow.keyword !== personId && !shownAccess.words.some((heldWord) => heldWord.isRecorded && heldWord.keyword === offerRow.keyword)), "ask-give-keyword", "add", { isAsking: true }), [menuEntry("another-keyword", "ask-give-keyword", "add", { argument: "" })]] };
};
/** Gives a keyword or takes it away. A keyword that ends with a colon asks for the rest of it, and none at all asks for the whole. The cards show at once what the rig then says. */
const askKeyword = (keywordText, actWord) => {
	const { id: personId, asksOthers } = hubState.shownAccess, isTaking = actWord === "take", isHiding = !isTaking && keywordText.startsWith("hide:");
	openBox({ id: "keyword", title: isTaking ? "take-away" : isHiding ? "hide-feature" : "give-keyword", icon: isTaking ? "remove" : isHiding ? "ban" : "check", text: asksOthers ? "q-person-others" : personId.startsWith("role:") ? `q-${isTaking ? "take" : isHiding ? "hide" : "give"}-role` : isTaking ? "q-take-keyword" : isHiding ? "q-hide-feature" : "q-give-keyword", ok: isTaking ? "take-away" : isHiding ? "hide-feature" : "give-feature", danger: isTaking || isHiding,
		extra: keywordText && aboutBlock("key", { name: titleOfKeyword(isHiding ? keywordText.slice(5) : keywordText), note: keywordText }),
		fields: /^$|:$/.test(keywordText) ? [{ name: keywordText ? "keyword-value" : "keyword-text", kind: "text", required: true }] : [],
		then: async ({ "keyword-value": valueText = "", "keyword-text": wholeText = "" } = {}) => {
			const keywordAnswer = await hubRig.send("person-keyword", { id: personId, keyword: keywordText + valueText.trim() + wholeText.trim(), act: actWord });
			hubState.shownAccess = await hubRig.send("person-access", { id: personId });
			paneMenus.draw();
			return keywordAnswer;
		}, done: personAsked });
};
const SET_MENU = { nodes: "node", sessions: "session", people: "person", questions: "question", actions: "action", tasks: "task", groups: "group", answers: "document", documents: "document", talk: "said", jira: "outside", confluence: "outside", board: "item" };
const MENU_ICON = { "index-mode": "menu", "this-rig": "settings", status: "settings", account: "person", item: "record", document: "record", node: "record", said: "message", outside: "open" };
const menuOf = (menuName, menuArgument, menuOptions = {}) => ({ id: menuName, icon: MENU_ICON[menuName] ?? menuName, ...MENU_MAKERS[menuName](menuArgument), ...menuOptions });
/** What the pane shows at once, from the nearest to the widest: the role, the open window, the item picked, its workspace, the index, the account. */
function menusShown() {
	const topMenu = { id: "top", hasNoHead: true, about: el("menu-head", { class: "when-narrow" }, el("menu-title", { "data-t": "menu" }), newButton("close", "close", { icon: "close", class: "bare" })) };
	if (!["index", "session", "task", "lines", "document", "part", "setup"].includes(currentScreen?.name)) { return [topMenu, menuOf("status")]; }
	const openPath = ["session", "task"].includes(currentScreen.name) ? `${currentScreen.name}s/${currentScreen.recordId}` : null;
	const [setName, rowId] = (hubState.pickedPath || "/").split("/"), groupId = setName === "groups" ? rowId : hubState.openGroup || hubState.onlyGroup;
	const isPicked = hubState.openGroup || setName === "groups";
	return [{ ...topMenu, blocks: [[roleBranch()]] }, openPath && menuOf(currentScreen.name, openPath),
		hubState.pickedPath && hubState.pickedPath !== openPath && setName !== "groups" && menuOf(SET_MENU[setName] || "record", hubState.pickedPath, { clearCommand: "unpick" }),
		groupId && rowOf(`groups/${groupId}`) && menuOf("group", groupId, isPicked ? { clearCommand: "unpick" } : {}), menuOf("index-mode"), mayAct("admin") && !roleNow()?.group && menuOf("this-rig"), menuOf("account")];
}

/* ---- boxes ---- */
function openBox({ id: formId = null, title: titleKey, name: titleName = null, text: textKey, fields: formFields = [], values: formValues = {}, extra: extraNode = null, ok: okName = "ok", danger: isDanger = false, icon: iconName = isDanger ? "warn" : "info", word: neededWord, plan: planName, planOf, then: onValues, done: doneBox }) {
	const boxScreen = new ScreenModal(hubTemplates);
	boxScreen.screen.querySelector("header-body").append(titleName ? el("b", null, titleName) : el("b", { "data-t": titleKey }));
	boxScreen.screen.dataset.tone = isDanger ? "warn" : iconName;
	boxScreen.screen.querySelector("view-image").dataset.i = iconName;
	textKey && (boxScreen.screen.querySelector("view-text").dataset.t = textKey);
	extraNode && boxScreen.screen.querySelector("view-text").after(extraNode);
	const formPlace = boxScreen.screen.querySelector("portal-form");
	if (!onValues) {
		formPlace.replaceWith(el("view-commands", null, newButton("ok", "close", { class: "main" })));
		hubPlane.enter(boxScreen);
		boxScreen.screen.querySelector("view-commands > button").focus();
		return;
	}
	const boxForm = new Form({ id: formId ?? titleKey, fields: formFields, commands: [{ name: okName, icon: iconName, isDanger, word: neededWord, plan: planName }] }, { templates: hubTemplates, controls: formControls, values: formValues, plan: planOf, send: async (_, sentValues) => { const sentAnswer = await onValues(sentValues); closeBox(); const nextBox = typeof doneBox === "function" ? doneBox(sentAnswer) : doneBox; nextBox && openBox(nextBox); } });
	boxForm.node.querySelector("form-commands").prepend(newButton("cancel", "close", { icon: "close" }));
	formPlace.replaceWith(boxForm.node);
	hubPlane.enter(boxScreen);
	// a box that cannot be undone starts on Cancel, so a stray Enter key does nothing
	isDanger ? boxForm.node.querySelector("form-commands > button").focus() : boxForm.focus();
	// with nothing to fill in first, the word and the plan are there at once
	(neededWord || planName) && !formFields.length && boxForm.submit(okName);
}
const closeBox = () => { if (hubPlane.view !== currentScreen) { hubPlane.enter(currentScreen); } };

/* ---- commands ---- */
/** To act in a role: its tier, and its workspace where it holds for one alone. */
const setRole = (roleId) => {
	const roleRow = hubState.roleList.find((offeredRole) => offeredRole.id === roleId) ?? hubState.roleList[0];
	const isKept = hubState.roleId === roleRow.id && hubState.roleId === keptValues.get("role", "");
	hubState.roleId = roleRow.id;
	hubState.roleTier = roleRow.tier;
	hubState.onlyGroup = roleRow.group || (isKept && rowOf(`groups/${hubState.onlyGroup}`) ? hubState.onlyGroup : "");
	// in a look the own choice stays kept for the way back
	if (!signedPerson.lookedId) { keptValues.set("role", roleRow.id); keptValues.set("only", hubState.onlyGroup); }
	hubState.pickedPath = null; hubState.openGroup = ""; hubState.shownAccess = null;
	if (isHidden(hubState.indexMode)) { hubState.indexMode = "home"; }
};
const startTask = (actionId, startedBy) => {
	const actionRow = hubModel.get("actions", actionId), taskId = `t${Date.now()}`;
	const isBusy = hubModel.all("tasks").some((taskRow) => taskRow.line === actionRow.line && taskRow.state === "running");
	hubModel.put("tasks", { id: taskId, name: actionRow.name, action: actionId, line: actionRow.line, note: startedBy, state: isBusy ? "queued" : "running", log: isBusy ? [] : ["Started."] });
	return taskId;
};
const commandActions = {
	close: () => { if (hubPlane.view !== currentScreen) { closeBox(); } else { closePane(); } },
	"click-button-close": () => commandActions.close(),
	menu: () => openPane(),
	"menu-language": () => { paneMenus.open("status/language"); openPane(); },
	"menu-group": (groupId) => { hubState.pickedPath = null; hubState.openGroup = groupId; openPane(); drawAll(); },
	mode: (modeName) => { hubState.indexMode = modeName; hubState.findKind = ""; keptValues.set("mode", modeName); showIndex(); closePane(); return modeName === "dispatch" ? loadBoard() : undefined; },
	"board-more": () => loadBoard(hubModel.all("board").at(-1).id),
	"tasks-more": () => hubRig.readOlderTasks(),
	"actions-folder": (folderPath) => { hubState.openFolders.delete(folderPath) || hubState.openFolders.add(folderPath); drawAll(); },
	"board-state": (stateName) => { hubState.boardState = stateName; return loadBoard(); },
	pick: (rowPath, pressedNode) => {
		const [setName, rowId] = rowPath.split("/");
		if (hubState.pickedPath === rowPath) { return setName === "sessions" ? showSession(rowId) : setName === "tasks" ? showTask(rowId) : OUTSIDE_SETS.includes(setName) ? commandActions["open-outside"](rowPath) : FOUND_SETS.includes(setName) ? showDocument(rowPath) : setName === "board" && rowOf(rowPath)?.canOpen ? showItem(rowId) : openPane(); }
		hubState.pickedPath = rowPath; hubState.openGroup = pressedNode?.dataset?.group || "";
		resetPane();
		openPane();
		drawAll();
	},
	node: (rowPath) => { const [setName, rowId] = rowPath.split("/"); paneMenus.openCard(() => rowOf(rowPath) && menuOf(SET_MENU[setName], setName === "groups" ? rowId : rowPath)); },
	"open-find": () => { showIndex(); currentScreen.screen.querySelector("input").focus(); },
	"find-kind": (setName) => { hubState.findKind = hubState.findKind === setName ? "" : setName; drawAll(); },
	"clear-find": () => { hubState.findText = ""; hubState.findKind = ""; const findInput = currentScreen.screen.querySelector("input"); findInput.value = ""; findInput.focus(); drawAll(); },
	"group-focus": (groupId) => commandActions.scope(hubState.onlyGroup === groupId ? "" : groupId),
	scope: (groupId = "") => { hubState.onlyGroup = groupId; signedPerson.lookedId || keptValues.set("only", groupId); hubState.pickedPath = null; hubState.openGroup = ""; drawAll(); },
	role: async (roleId) => {
		const wereTasksHidden = isHidden("tasks");
		setRole(roleId); hubState.heldItems = new Map(); hubState.partList = []; dropBrought([]);
		if (hubRig.isLive) { FOUND_SETS.forEach((setName) => hubModel.fill(setName, [])); searchRig(); }
		drawAll();
		await Promise.all([loadParts(), hubState.indexMode === "dispatch" && loadBoard(), wereTasksHidden && !isHidden("tasks") && hubRig.readTasks({ type: signedPerson.tier })]);
		return currentScreen?.name === "part" ? showPart(hubState.openPart.id) : undefined;
	},
	"open-entry": async (rowPath) => {
		const { part: partId, call: callName, values: callValues } = rowOf(rowPath), { blocks: answeredBlocks } = await hubRig.callPart(partId, callName, callValues ?? {}, hubState.roleId);
		closePane();
		return showPart(partId, answeredBlocks);
	},
	"open-part": (partId) => { closePane(); return showPart(partId); },
	"part-row": (rowPath) => {
		const openedPart = hubState.openPart;
		paneMenus.openCard(() => {
			const tableRow = hubState.openPart === openedPart && openedPart.entries.get(rowPath);
			return tableRow && { id: "part-row", label: el("span", { "data-t": "record" }), about: aboutBlock("record", { name: tableRow.name ?? tableRow.cells[0] }), blocks: [tableRow.menu.map((menuItem, itemIndex) => dataEntry(menuItem.name, "part-item", menuItem.icon ?? "more", `${rowPath}/${itemIndex}`, { id: `part-item-${itemIndex}`, isDanger: menuItem.isDanger }))] };
		});
		openPane();
	},
	"part-item": (itemPath) => {
		const menuItem = hubState.openPart?.entries.get(itemPath);
		if (!menuItem) { return undefined; }
		if (!menuItem.fields?.length && !menuItem.isDanger && !menuItem.word && !menuItem.plan) { closePane(); return callPart(menuItem.call, menuItem.values); }
		return openBox({ id: `part-${hubState.openPart.id}-${menuItem.call}`, title: "confirm", name: menuItem.name, ok: "confirm", danger: menuItem.isDanger, extra: menuItem.text && el("p", null, menuItem.text), fields: menuItem.fields, word: menuItem.word, plan: menuItem.plan, planOf: planOfPart(menuItem.values), then: (formValues) => callPart(menuItem.call, { ...menuItem.values, ...formValues }) });
	},
	unpick: () => { hubState.pickedPath = null; hubState.openGroup = ""; drawAll(); },
	"open-session": (rowId) => showSession(rowId), "open-task": (rowId) => showTask(rowId), "open-document": (rowPath) => showDocument(rowPath), "open-outside": (rowPath) => { location.assign(rowOf(rowPath).link); }, "open-item": (rowId) => showItem(rowId),
	"show-address": (sessionId) => openBox({ title: "session-address", icon: "link", text: "q-session-address", extra: el("p", { class: "address" }, `${location.origin}${location.pathname}#manage:${sessionId}`) }),
	minimise: showIndex, "back-to-index": showIndex,
	"close-window": (sessionId) => { hubRig.closeSession(sessionId); hubState.openWindows = hubState.openWindows.filter((openId) => openId !== sessionId); showIndex(); },
	"set-state": (statePath) => { const [sessionId, actionName] = statePath.split("/"); return sendAction(actionName, sessionId); },
	"command-line": () => showCommandLine(),
	"type-line": () => { const typedText = currentScreen.lineInput.value.trim(); currentScreen.lineInput.value = ""; currentScreen.typedPlace = -1; currentScreen.lineInput.focus(); if (typedText === "clear") { currentScreen.shownFrom = new Date().toISOString(); drawAll(); } else if (typedText) { typeLine(typedText); } },
	say: () => { const sayInput = currentScreen.screen.querySelector("[name=say]"), sayText = sayInput.value.trim(); if (!sayText) { return sayInput.focus(); } sayInput.focus(); return sendAction("message", currentScreen.recordId, { text: sayText }).then(() => { sayInput.value === "" || sayInput.value.trim() !== sayText || (sayInput.value = ""); }); },
	answer: (questionId) => { hubModel.drop("questions", questionId); hubState.pickedPath = null; resetPane(); closePane(); },
	lang: async (langName) => { keptValues.set("lang", langName); await applyLang(langName); paneMenus.draw(); },
	look: async (lookName) => { keptValues.set("look", lookName); await applyChoices(); paneMenus.draw(); },
	side: async (sideName) => { keptValues.set("side", sideName); await applyChoices(); paneMenus.draw(); },
	"hub-setup": () => showSetup(),
	as: (tierName) => { hubState.roleTier = tierName; drawAll(); },
	show: (screenName) => stateScreens[screenName](), retry: () => { if (hubRig.isLive) { return hubRig.retry(); } stateScreens.connecting(); setTimeout(showIndex, 700); },
	"open-demo": () => { sessionStorage.setItem("hub-demo", "open"); location.reload(); },
	login: () => {
		if (isDemo) { sessionStorage.removeItem("hub-demo"); return location.reload(); }
		Object.assign(hubState, { loginStep: "initial", codeRequest: null }); showLogin();
	},
	"mail-code": async (emailAddress) => { Object.assign(hubState, { codeRequest: { email: emailAddress, request: await hubRig.askCode(emailAddress) }, isCodeRefused: false }); commandActions["login-step"]("mail-code"); },
	"code-sign-in": async (typedCode) => {
		try {
			await hubRig.signInByCode(hubState.codeRequest, typedCode);
		} catch (codeError) {
			if (codeError.detail !== "refused") { throw codeError; }
			hubState.isCodeRefused = true;
			commandActions["login-step"]("mail-code");
		}
	},
	"login-step": (stepName) => { hubState.loginStep = stepName; showLogin(); },
	"sign-in": async (wayWord) => {
		if (hubRig.isLive) {
			Object.assign(hubState, { keyWay: wayWord, keyLine: await hubRig.signIn(wayWord) });
			hubState.keyLine && commandActions["login-step"]("unregistered");
			return;
		}
		hubState.roleTier = wayWord; stateScreens.connecting(); setTimeout(showIndex, 500);
	},
	"show-profile": () => openBox({ title: "profile", icon: "person", text: "q-profile", ok: "save-person", fields: hubRig.isLive ? [{ name: "name", kind: "text", required: true }] : [], values: { name: signedPerson.name }, then: hubRig.isLive ? async (formValues) => { await hubRig.send("account-save", formValues); signedPerson = { ...signedPerson, name: formValues.name }; } : undefined, extra: el("pane-block", { "data-i": "person" }, el("b", null, signedPerson.name || signedPerson.note), signedPerson.name ? el("span", null, signedPerson.note) : null, el("span", { "data-t": signedPerson.tier })) }),
	"show-keys": async () => {
		const { keys: ownKeys } = await hubRig.send("account-keys", {});
		openBox({ title: "keys", icon: "key", text: ownKeys.length ? "q-keys" : "q-no-keys", extra: el("div", null, ...ownKeys.map((keyRow) => el("pane-block", { "data-i": "key" }, el("b", null, keyRow.name), el("span", null, keyRow.fingerprint),
			keyRow.state !== "active" ? el("span", { "data-t": "key-revoked" }) : keyRow.isUsed ? el("span", { "data-t": "key-used" }) : null, hubRig.isLive && keyRow.state === "active" ? newButton("revoke-key", "ask-key-drop", { icon: "remove", class: "command danger", arg: keyRow.id }) : null))) });
	},
	"open-setup-link": (linkKey) => { location.assign(hubSetup[linkKey]); },
	soon: () => openBox({ title: "menu", text: "q-soon" }),
	"ask-logout": () => openBox({ title: "logout", icon: "logout", text: "q-logout", ok: "logout", then: async () => { await hubRig.signOut(); hubRig.isLive || commandActions.login(); } }),
	"ask-reset": () => openBox({ title: "reset", icon: "reset", text: "q-reset", ok: "reset", danger: true, then: async () => { await dropFiles(); keptValues.clear(); location.hash = ""; location.reload(); } }),
	"clear-caches": async () => { await dropFiles(); location.reload(); },
	"new-version": () => isTyping() ? openBox({ title: "new-version", icon: "reset", text: "q-new-version", ok: "new-version", then: startVersion }) : startVersion(),
	"ask-key-add": async () => {
		// a browser with no such key leaves the line for the person to paste
		const keyLine = await hubRig.browserKeyLine().catch(() => "");
		openBox({ title: "add-key", icon: "key", text: "q-add-key", ok: "add-key", fields: [{ name: "name", kind: "text", required: true }, { name: "key", kind: "long", required: true }], values: { key: keyLine }, then: (formValues) => hubRig.send("account-key-add", formValues) });
	},
	"ask-key-drop": (keyId) => openBox({ title: "revoke-key", icon: "remove", text: "q-revoke-key", ok: "revoke-key", danger: true, then: () => hubRig.send("account-key-drop", { key: keyId }) }),
	"ask-person": async (personId) => {
		const personData = personId ? await hubRig.send("person-read", { id: personId }) : { mayChange: true };
		personData.mayChange ? askPerson(personId ?? "", personData) : openBox({ title: "change-person", icon: "person", text: "q-person-kept", extra: aboutBlock("person", hubModel.get("people", personId)) });
	},
	"show-access": async (personId = "") => { hubState.shownAccess = await hubRig.send("person-access", { id: personId }); paneMenus.openCard(accessCard(hubState.shownAccess.id)); openPane(); },
	"access-word": (keywordText) => paneMenus.openCard(accessItem(hubState.shownAccess.id, keywordText, false)),
	"access-feature": (featureId) => paneMenus.openCard(accessItem(hubState.shownAccess.id, featureId, true)),
	"access-offers": () => paneMenus.openCard(accessOffers(hubState.shownAccess.id)),
	"who-has-what": async () => {
		// the own access of an admin names all that the projects declare
		hubState.shownAccess = await hubRig.send("person-access", { id: "" });
		paneMenus.openCard(() => hubState.shownAccess && { id: "who-has-what", icon: "key", blocks: [...offerBlocks(hubState.shownAccess.offers, "show-holders", "key"), [menuEntry("another-keyword", "ask-holders", "search")]] });
		openPane();
	},
	"ask-holders": () => openBox({ id: "keyword", title: "who-has", icon: "search", ok: "who-has", fields: [{ name: "keyword-text", kind: "text", required: true }], then: ({ "keyword-text": wholeText }) => commandActions["show-holders"](wholeText.trim()) }),
	"show-holders": async (keywordText) => {
		const { people: peopleRows } = await hubRig.send("access-holders", { keyword: keywordText });
		paneMenus.openCard(() => hubState.shownAccess && { id: "who-has", icon: "person", about: aboutBlock("key", { name: titleOfKeyword(keywordText), note: keywordText }), blocks: [...(peopleRows.length ? peopleRows.map((personRow) => [dataEntry(personRow.name, "show-access", "person", personRow.id),
			...personRow.ways.map((wayRow) => wayLine(wayRow, wayRow.keyword === keywordText ? "" : `${wayRow.keyword.startsWith(keywordText) ? wayRow.keyword.slice(keywordText.length) : wayRow.keyword}: `))]) : [[{ id: "s-nobody-has", isHeading: true }]]),
			keywordText.startsWith("role:") ? [menuEntry("role-access", "show-access", "key", { argument: keywordText }), menuEntry("look-as", "ask-look", "look", { argument: keywordText })] : []] });
		openPane();
	},
	"ask-look": (lookedId) => openBox({ title: "look-as", icon: "look", text: "q-look", ok: "look-as", extra: lookedId.startsWith("role:") ? aboutBlock("key", { name: titleOfKeyword(lookedId), note: lookedId }) : aboutBlock("person", hubModel.get("people", lookedId)), then: () => hubRig.send("look-at", { person: lookedId }) }),
	"look-end": () => hubRig.send("look-end", {}),
	"ask-give-keyword": (keywordText) => askKeyword(keywordText, "give"),
	"ask-take-keyword": (keywordText) => askKeyword(keywordText, "take"),
	"ask-person-asked": (questionId) => askPerson("", { email: hubModel.get("questions", questionId).name }),
	"ask-person-drop": (personId) => { const personRow = hubModel.get("people", personId); openBox({ title: "remove-person", icon: "remove", text: "q-remove-person", ok: "remove-person", danger: true, word: personRow.name, extra: aboutBlock("person", personRow), then: async () => { const dropAnswer = await hubRig.send("person-drop", { id: personId }); closePane(); return dropAnswer; }, done: personAsked }); },
	"ask-person-suspend": (personPath) => {
		const [personId, actName] = personPath.split("/"), isSuspended = actName === "suspend";
		openBox({ title: `${actName}-person`, icon: isSuspended ? "ban" : "check", text: `q-${actName}-person`, ok: `${actName}-person`, danger: isSuspended, extra: aboutBlock("person", hubModel.get("people", personId)), then: async () => { const suspendAnswer = await hubRig.send("person-suspend", { id: personId, act: actName }); closePane(); return suspendAnswer; }, done: personAsked });
	},
	"ask-person-answer": async (requestPath) => {
		const [requestId, answerWord] = requestPath.split("/"), requestRow = hubModel.get("questions", requestId), wordName = answerWord === "yes" ? "agree" : "refuse", askedValues = requestRow.arguments;
		const knownValues = requestRow.action === "person-save" && askedValues.id ? await hubRig.send("person-read", { id: askedValues.id }) : {};
		const changeLines = ["person-drop", "person-suspend"].includes(requestRow.action) ? [el("p", { class: "change", "data-t": `${askedValues.act ?? "remove"}-person` })] : requestRow.action === "person-keyword" ? [el("p", { class: "change" }, el("b", { "data-t": askedValues.act === "take" ? "take-away" : "give-feature" }), " ", askedValues.keyword)] : PERSON_FIELDS.filter((fieldName) => (askedValues[fieldName] ?? "") !== (knownValues[fieldName] ?? "")).map((fieldName) => el("p", { class: "change" }, el("b", { "data-t": fieldName }), " ", ...[knownValues[fieldName], askedValues[fieldName]].flatMap((fieldValue, valueIndex) => [valueIndex ? " → " : null, fieldName === "tier" && fieldValue ? el("span", { "data-t": fieldValue }) : fieldValue || "–"])));
		openBox({ title: wordName, icon: answerWord === "yes" ? "check" : "close", text: "q-person-others", ok: wordName, danger: answerWord === "no", extra: el("view-changes", null, aboutBlock("person", requestRow), ...changeLines), then: async () => { const requestAnswer = await hubRig.send("person-request-answer", { request: requestId, answer: answerWord }); closePane(); return requestAnswer; }, done: personAsked });
	},
	"ask-person-withdraw": (requestId) => openBox({ title: "withdraw-request", icon: "remove", text: "q-withdraw-request", ok: "withdraw-request", danger: true, extra: aboutBlock("person", hubModel.get("questions", requestId)), then: () => commandActions["forget-request"](requestId) }),
	"forget-request": async (requestId) => { await hubRig.send("person-request-drop", { request: requestId }); closePane(); },
	"ask-drop-account": () => openBox({ title: "drop-account", icon: "trash", text: "q-drop-account", ok: "drop-account", danger: true, then: async () => { if (!hubRig.isLive) { return commandActions.login(); } await hubRig.send("drop-account", {}); await hubRig.signOut(); } }),
	"ask-stop": (rowPath) => { const [setName, rowId] = rowPath.split("/"); openBox({ title: "stop", icon: "stop", text: "q-stop", ok: "stop", danger: true, extra: aboutBlock(SET_ICON[setName], hubModel.get(setName, rowId)), then: () => setName === "tasks" ? hubRig.send("task-stop", { task: rowId }) : sendAction("stop", rowId) }); },
	"ask-dismiss": (questionId) => { const askedRow = hubModel.get("questions", questionId), isFeature = askedRow.kind === "feature-request"; openBox({ title: "dismiss", icon: "remove", text: isFeature ? "q-dismiss-feature" : "q-dismiss", ok: "dismiss", danger: true, extra: aboutBlock("question", askedRow), then: async () => { await (isFeature ? hubRig.send("feature-request-drop", { request: questionId }) : hubRig.send("access-request-drop", { address: askedRow.name })); closePane(); } }); },
	"ask-give-feature": (questionId) => { const askedRow = hubModel.get("questions", questionId); openBox({ title: "give-feature", icon: "check", text: "q-give-feature", ok: "give-feature", extra: aboutBlock("person", askedRow), then: async () => { const giveAnswer = await hubRig.send("person-keyword", { id: askedRow.person, keyword: askedRow.keyword, act: "give" }); closePane(); return giveAnswer; }, done: personAsked }); },
	"ask-unlink": (sessionId) => openBox({ title: "unlink", icon: "remove", text: "q-unlink", ok: "unlink", danger: true, extra: aboutBlock("session", hubModel.get("sessions", sessionId)), then: async () => { await hubRig.send("unlink-device", { device: sessionId }); hubState.openWindows = hubState.openWindows.filter((openId) => openId !== sessionId); showIndex(); } }),
	"ask-leave-group": (groupId) => openBox({ title: "leave-group", icon: "logout", text: "q-leave-group", ok: "leave-group", danger: true, extra: aboutBlock("group", { ...hubModel.get("groups", groupId), note: "" }), then: async () => { await hubRig.send("leave-group", { group: groupId }); hubState.onlyGroup = ""; showIndex(); } }),
	"ask-create-group": () => openBox({ title: "create-group", icon: "group", text: "q-create-group", fields: [{ name: "name", kind: "text", required: true }], then: async (formValues) => { await hubRig.send("create-group", formValues); commandActions.mode("groups"); } }),
	"ask-choose-group": (sessionId) => openBox({ title: "add-to-group", icon: "add", text: "q-choose-group", fields: [{ name: "group", kind: "choice", options: hubModel.all("groups"), required: true }], then: (formValues) => hubRig.send("link-device", { device: sessionId, group: formValues.group }) }),
	"ask-invite": (groupId) => openBox({ title: "invite", icon: "add", text: "q-invite", fields: [{ name: "who", kind: "text", required: true }], then: (formValues) => hubRig.send("group-invite-member", { group: groupId, ...formValues }) }),
	"ask-link": () => openBox({ title: "link", icon: "link", text: "q-link", fields: [{ name: "rig", kind: "text", required: true }], then: (formValues) => hubRig.send("try-link", formValues) }),
	"ask-message": (sessionId) => openBox({ title: "message", icon: "message", text: "q-message", ok: "send", fields: [{ name: "text", kind: "long", required: true }], then: (formValues) => sendAction("message", sessionId, formValues) }),
	"ask-answer": async (questionId) => {
		const wordsField = { name: "text", kind: "long", required: true }, answerBox = { title: "answer", icon: "message", text: "q-answer", ok: "send" };
		if (!hubRig.isLive) { return openBox({ ...answerBox, fields: [wordsField], then: () => commandActions.answer(questionId) }); }
		const { form: answerForm, answers: offeredAnswers } = await hubRig.send("question-read", { question: questionId });
		const answerOptions = offeredAnswers.map((offeredAnswer) => ({ id: offeredAnswer.value, name: [offeredAnswer.word, offeredAnswer.label].filter(Boolean).join(": ") }));
		openBox({ ...answerBox, extra: aboutBlock("question", hubModel.get("questions", questionId)), fields: answerForm === "words" ? [wordsField] : [{ name: "answer", kind: answerForm === "many" ? "several" : "choice", options: answerOptions, required: true }, { name: "comment", kind: "long" }], then: async (formValues) => {
			await hubRig.send("question-answer", { question: questionId, answer: [formValues.answer ?? formValues.text].flat().join(" "), comment: formValues.comment ?? "" });
			closePane();
		} });
	},
	"ask-give-work": () => openBox({ title: "give-work", icon: "line", text: "q-give-work", ok: "send", fields: [{ name: "member", kind: "choice", options: ["", ...hubModel.all("people").filter((personRow) => personRow.role === "member").map((personRow) => personRow.name)] }, { name: "text", kind: "long", required: true }], then: (formValues) => hubRig.send("dispatch-ask", { ask: "give", ...formValues }), done: WORK_ASKED }),
	"ask-work-order": (itemId) => askAboutItem("order", itemId),
	"ask-work-withdraw": (itemId) => askAboutItem("withdraw", itemId),
	"ask-launch": () => openBox({ title: "launch", icon: "add", text: "q-launch", ok: "launch", fields: [{ name: "member", kind: "choice", options: hubModel.all("people").filter((personRow) => personRow.role === "member").map((personRow) => personRow.name), required: true }, { name: "goal", kind: "long", required: true }], then: async (formValues) => { const { device: sessionId } = await hubRig.send("execute-action", { action: "launch", ...formValues }); await rowAppears("sessions", sessionId); hubModel.get("sessions", sessionId) && showSession(sessionId); } }),
	"ask-run": (actionId, _, formValues = {}) => { const actionRow = hubModel.get("actions", actionId); openBox({ id: `run-${actionId}`, title: "run", icon: "run", text: actionRow.fields.length ? "q-run" : null, ok: "run", extra: aboutBlock("action", actionRow), fields: actionRow.fields, values: formValues, then: async (sentValues) => (actionRow.part ? showPart(actionRow.part, (await hubRig.callPart(actionRow.part, actionRow.call, sentValues, hubState.roleId)).blocks) : showTask(startTask(actionId, "by Rig owner"))) }); },
	"ask-feature": (featureId) => {
		const askedFeature = hubState.openPart.features.find((partFeature) => partFeature.id === featureId);
		openBox({ title: "ask-access", icon: "message", extra: el("p", null, askedFeature.title), ok: "ask-access", fields: [{ name: "feature-note", kind: "long" }], then: async ({ "feature-note": noteText }) => {
			await hubRig.send("feature-request", { feature: featureId, note: noteText ?? "" });
			askedFeature.asked = "waiting";
			currentScreen?.name === "part" && showFeatures();
		}, done: { title: "ask-access", icon: "check", text: "s-feature-asked" } });
	}
};
const PERSON_FIELDS = ["name", "email", "organisation", "position", "language", "tier", "scopes"];
/** What the rig said of an act on an admin: nothing where it is done. */
const personAsked = ({ state: requestState }) => requestState && { title: "person-request", icon: "person", text: `s-person-${requestState}` };
/** One box adds a person and changes one. The tier of an admin is given by the admins together, and the rig checks that again. */
const askPerson = (personId, personData) => openBox({ id: "person", title: personId ? "change-person" : "add-person", icon: "person", text: personData.asksOthers ? "q-person-others" : "q-person", ok: "save-person", values: personData, fields: [
	{ name: "name", kind: "text", required: true }, { name: "email", kind: "text", required: !personId },
	{ name: "organisation", kind: "choice", options: hubModel.all("groups").filter((groupRow) => groupRow.kind === "organisation").map((groupRow) => ({ id: groupRow.id.replace(/^organisation:/, ""), name: groupRow.name })), required: true },
	{ name: "position", kind: "text" }, { name: "language", kind: "text" },
	{ name: "tier", kind: "choice", options: ["tier-moot", "tier-contact", "tier-client", "tier-admin", ...(mayAct("owner") ? ["tier-owner"] : [])], required: true }, { name: "scopes", kind: "text" }],
	then: (formValues) => hubRig.send("person-save", { id: personId, ...formValues }), done: personAsked });
/** Planned work is written by the coordinator, so what a person asks of it is left there and the person is told so. */
const WORK_ASKED = { title: "give-work", icon: "check", text: "s-work-asked" };
const askAboutItem = (askName, itemId) => openBox({ title: `work-${askName}`, icon: "line", text: `q-work-${askName}`, ok: "send", extra: aboutBlock("record", hubModel.get("board", itemId)), fields: [{ name: "text", kind: "long", required: true }], then: (formValues) => hubRig.send("dispatch-ask", { ask: askName, item: itemId, ...formValues }), done: WORK_ASKED });
const sendAction = (actionName, sessionId, actionValues = {}) => hubRig.send("execute-action", { action: actionName, device: sessionId, ...actionValues });
/** The answer of a command may come before the pushed change it caused. */
const rowAppears = (setName, rowId) => new Promise((endWait) => {
	const lookForRow = () => { if (hubModel.get(setName, rowId)) { hubModel.removeEventListener("change", lookForRow); endWait(); } };
	hubModel.addEventListener("change", lookForRow);
	setTimeout(() => { hubModel.removeEventListener("change", lookForRow); endWait(); }, 5000);
	lookForRow();
});
/** What sends, or opens a box that sends. The rig refuses it in a look, so nobody fills in a form for nothing. */
const SENDING_COMMANDS = /^(?:say|answer|set-state|forget-request|show-profile|show-keys|ask-(?!(?:holders|logout|reset|run)$).+)$/;
hubPlane.onCommand((commandEvent) => { const { command: commandName, target: pressedNode } = commandEvent.detail; signedPerson.lookedId && SENDING_COMMANDS.test(commandName) ? openBox({ title: "look-as", icon: "look", text: "q-looking" }) : Promise.resolve(commandActions[commandName]?.(pressedNode?.dataset?.arg, pressedNode)).catch((commandError) => openBox({ title: "refused", icon: "warn", ...(commandError.isUnsent ? { text: "s-offline" } : { extra: el("p", null, commandError.detail ?? commandError.message) }) })); });
hubModel.addEventListener("change", drawAll);
// the icon of the installed application: not every browser has the number, and one may refuse it
hubModel.addEventListener("change", () => navigator.setAppBadge?.(hubModel.all("questions").length).catch(() => {}));

/* ---- the files kept in the browser, and a new version of them ---- */
let hubWorker = null;
const isTyping = () => currentScreen && (hubPlane.view !== currentScreen || currentScreen.screen.querySelector("[name=say]")?.value);
/** A half-typed text is asked about before another page takes the place of this one. What a box does was asked there. */
const askLeaving = (leaveEvent) => { hubPlane.view === currentScreen && currentScreen.screen.querySelector("[name=say]")?.value && leaveEvent.preventDefault(); };
const dropFiles = async () => {
	const cacheNames = await globalThis.caches?.keys() ?? [];
	await Promise.all([hubWorker?.unregister(), ...cacheNames.filter((cacheName) => cacheName.startsWith("hub-files:")).map((cacheName) => caches.delete(cacheName))]);
};
const startVersion = () => {
	removeEventListener("beforeunload", askLeaving);
	const waitingWorker = hubWorker.waiting;
	// another window has started it already
	if (!waitingWorker) { return location.reload(); }
	waitingWorker.addEventListener("statechange", () => waitingWorker.state === "activated" && location.reload());
	waitingWorker.postMessage("take-over");
};
const offerVersion = () => { hubPlane.element.dataset.version = "new"; };
const watchWorker = () => {
	const newWorker = hubWorker.installing;
	// the first worker of a browser brings nothing new
	hubWorker.active && newWorker?.addEventListener("statechange", () => newWorker.state === "installed" && offerVersion());
};
hubPlane.element.append(el("net-line", { class: "version", role: "status" }, el("span", { "data-t": "s-new-version" }), newButton("new-version", "new-version", { icon: "reset", class: "command" })));
const lookedName = el("b");
hubPlane.element.append(el("net-line", { class: "look", role: "status" }, el("span", { "data-t": "s-looking" }), lookedName, newButton("look-end", "look-end", { icon: "back", class: "command" })));
isDemo && hubPlane.element.append(el("net-line", { class: "demo", role: "status" }, el("span", { "data-t": "s-demo" }), newButton("login", "login", { icon: "logout", class: "command" })));
hubRig.isLive && navigator.serviceWorker?.register("hub-worker.js", { updateViaCache: "none" }).then((registeredWorker) => {
	hubWorker = registeredWorker;
	hubWorker.waiting && offerVersion();
	watchWorker();
	hubWorker.addEventListener("updatefound", watchWorker);
}, (registerError) => console.warn("the Hub does not open with no connection:", registerError));

/* ---- start ---- */
const applyLang = async (langChoice) => {
	const wantedLangs = langChoice === "browser" ? navigator.languages : langChoice === "system" ? [Intl.DateTimeFormat().resolvedOptions().locale] : [langChoice];
	const appliedLang = await langChannel.apply(wantedLangs.map((langTag) => langTag.split("-")[0]).find((langTag) => langChannel.resolve(langTag)) || "en");
	document.documentElement.lang = appliedLang;
};
const openAddress = async () => {
	const [, addressKind, addressRest] = /^#(\w+):(.+)$/.exec(location.hash) || [];
	if (addressKind === "manage") { showSession(decodeURIComponent(addressRest)); } else if (addressKind === "run") {
		const askedHash = location.hash, [actionPath, queryText] = decodeURIComponent(addressRest).split("?"), findAction = () => permittedActions().find((actionRow) => actionRow.path === actionPath);
		if (!findAction()) {
			// it may be a call of a part, and the parts come after the page
			showIndex();
			await loadParts().catch(() => null);
			if (location.hash !== askedHash) { return undefined; }
		}
		const calledAction = findAction();
		if (!calledAction) { return stateScreens.unknown(); }
		hubState.indexMode = isHidden("actions") ? "home" : "actions"; showIndex(); commandActions["ask-run"](calledAction.id, null, Object.fromEntries(new URLSearchParams(queryText)));
	} else if (location.hash.length > 1) { stateScreens.unknown(); } else { showIndex(); }
};
await Promise.all([applySetup(JSON.parse(keptValues.get("setup", "{}"))), applyLang(keptValues.get("lang", "browser"))]);
const TIER_OF_RECORD = { "tier-owner": "owner", "tier-admin": "admin", "tier-client": "client" };
let refusedAddress = new URLSearchParams(location.search).get("sign-in") === "refused" ? new URLSearchParams(`who=${location.hash.slice(1)}`).get("who") : null;
if (refusedAddress !== null) { history.replaceState(null, "", location.pathname); }
const showRefusal = () => {
	if (refusedAddress === null) { return; }
	const isAddress = /^[^\s@]+@[^\s@]+$/.test(refusedAddress);
	openBox({ title: "refused", icon: "warn", ...isAddress && { text: "s-address", extra: el("p", { class: "address" }, refusedAddress), ok: "ask-access", fields: [{ name: "access-note", kind: "long" }], then: ({ "access-note": noteText }) => hubRig.send("access-request", { note: noteText ?? "" }), done: { title: "ask-access", icon: "check", text: "s-asked" } } });
	refusedAddress = null;
};
/** Nothing that a person has chosen, opened or found stays for the next one. */
const leavePerson = () => {
	clearTimeout(searchTimer);
	Object.assign(hubState, { outsideWords: new Map(), showAgain: null, findText: "", findKind: "", pickedPath: null, openGroup: "", onlyGroup: "", openFolders: new Set(), openWindows: [], roleList: [], boardState: "running", boardPage: { counts: {}, more: false }, partList: [], openPart: null, partBrought: new Map(), broughtLoads: new Map(), heldItems: new Map(), loadFaults: new Map() });
};
hubRig.open({
	// nobody waits for it: the setup kept from last time is on screen already, and stays where the rig cannot read its own
	onConnect: () => {
		// the files of the Hub are deployed with the service, so its return is the moment to look for a new version
		hubWorker?.update().catch(() => {});
		return hubRig.readSetup(hubSetup.stamp ?? null).then(async (rigSetup) => { if (rigSetup) { await applySetup(rigSetup); paneMenus.draw(); } }, () => {});
	},
	onSession(signedUser) {
		hubState.codeRequest = null;
		const lookedId = signedUser.looker ? signedUser.account : "", isArriving = lookedId !== signedPerson.lookedId || !hubState.showAgain;
		// a look begins or ends: the window starts anew, and the own one with what was chosen there
		if (lookedId !== signedPerson.lookedId) {
			stateScreens.connecting();
			leavePerson();
			Object.assign(hubState, { showAgain: showIndex, roleId: "", ...!lookedId && { roleId: keptValues.get("role", ""), onlyGroup: keptValues.get("only", "") } });
			dropBrought([]);
			[...FOUND_SETS, "board", "actions"].forEach((setName) => hubModel.fill(setName, []));
		}
		signedPerson = { id: "me", account: signedUser.account, name: signedUser.name, note: signedUser.email, tier: signedUser.type, hidden: signedUser.hidden, lookedId };
		hubPlane.element.dataset.look = lookedId && "open"; setText(lookedName, signedUser.name);
		hubState.loadFaults = new Map();
		hubState.roleList = hubRig.roles(signedUser).map((roleRow) => ({ ...roleRow, word: roleRow.tier, tier: TIER_OF_RECORD[roleRow.tier] || "guest" }));
		setRole(hubState.roleId || (lookedId ? "" : keptValues.get("role", "")));
		if (signedUser.type === "tier-moot") { stateScreens.account(); return showRefusal(); }
		["index", "session", "task", "lines", "document", "part"].includes(currentScreen?.name) ? drawAll() : (hubState.showAgain ?? openAddress)();
		showRefusal();
		// nobody asked for these by hand, so one that fails is said on the dashboard and covers nothing
		const partsLoad = loadParts().then(() => {
			const openTools = hubState.partList.filter((offeredPart) => offeredPart.start !== "");
			// one tool and none of the team's work: the person stands in that tool at once, unless they have begun something here
			return isArriving && openTools.length === 1 && !mayAct("admin") && shownRows("sessions").length === 0 && currentScreen.name === "index" && hubState.indexMode === "home" && !hubState.pickedPath && !hubState.findText && !isTyping() ? showPart(openTools[0].id) : undefined;
		});
		for (const [loadName, startedLoad] of [["parts", partsLoad], ...isHidden("tasks") ? [] : [["tasks", hubRig.readTasks(signedUser)]]]) { startedLoad.catch((loadError) => { if (loadError.isUnsent) { return; } hubState.loadFaults.set(loadName, loadError.detail ?? loadError.message); drawAll(); }); }
		hubState.indexMode === "dispatch" && loadBoard().catch((loadError) => openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) }));
	},
	onAccount: ({ providers: offeredWays }) => {
		leavePerson();
		Object.assign(hubState, { signInWays: offeredWays, keyLine: "", keyWay: "", loginEmail: "" });
		signedPerson.lookedId = ""; hubPlane.element.dataset.look = "";
		// the connection may drop while the person reads the mail: the code they type is still for the same ask
		hubState.codeRequest ? currentScreen?.name === "login" || commandActions["login-step"]("mail-code") : commandActions.login();
		showRefusal();
	},
	onState(netState) {
		hubPlane.element.dataset.net = netState;
		// a box or a half-typed text stays on screen, with a line that says there is no connection
		if (netState === "offline" && !isTyping() && currentScreen?.name !== "offline") { stateScreens.offline(); }
		if (netState === "connecting" && !currentScreen) { stateScreens.connecting(); }
	}
});
addEventListener("hashchange", openAddress);
addEventListener("beforeunload", askLeaving);

hubRig.isLive ||
// Stands in for pushed changes: a running task writes, ends, and lets the next one in its line start.
setInterval(() => {
	for (const taskRow of hubModel.all("tasks").filter((otherTask) => otherTask.state === "running")) {
		if (taskRow.log.length > 14) {
			hubModel.put("tasks", { id: taskRow.id, state: "done", note: "exit status 0", log: [...taskRow.log, "Exit status 0."] });
			const nextTask = hubModel.all("tasks").find((otherTask) => otherTask.line === taskRow.line && otherTask.state === "queued");
			nextTask && hubModel.put("tasks", { id: nextTask.id, state: "running", log: ["Started."] });
		} else { hubModel.put("tasks", { id: taskRow.id, log: [...taskRow.log, `Step ${taskRow.log.length} of 14 is done.`] }); }
	}
}, 1500);
