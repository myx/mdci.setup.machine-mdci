import { Plane, BackSteps, MenuStack, TemplateSet, ScreenFullView, ScreenModal, StyleChannel, el, openTab, setText, replaceChildren, valueNode, textNodes, momentDate, momentNode, optionId, itemNode, linkNode, openEntries, addButtons, buttonIcon, buttonNode } from "./mlt261/index.js";
import { Model, syncList } from "./mlt261-model/index.js";
import { Form, FIELD_KINDS, ScreenLink, foldText } from "./mlt261-forms/index.js";
import { blockNode } from "./mlt261-blocks/index.js";
import { brandProperties } from "./mlt261-styles/brand.js";
import { createSampleRig } from "./rig-sample.js";
import { createLiveRig } from "./rig-live.js";

const hubTemplates = new TemplateSet();
hubTemplates.adopt(document);
const hubPlane = new Plane(document.getElementById("app"), { templates: hubTemplates, contextTemplate: "context-pane" });
hubPlane.element.append(el("pane-shade", { "mlt-click": "close" }));
const hubModel = new Model();
/** `?api=/api` runs the portal on a service. With none it runs on made-up rows. */
// a served page names its service itself, so that no link can send a person to the service of another
const apiAddress = document.querySelector("meta[name=hub-service]")?.content ?? new URLSearchParams(location.search).get("api");
/** A look round for one visit, over the made-up rows. It is kept out of the address, so no link shows them under the name of a rig. */
const isDemo = Boolean(apiAddress) && sessionStorage.getItem("hub-demo") === "open";
const hubRig = apiAddress && !isDemo ? createLiveRig(hubModel, apiAddress, () => keptRole()) : createSampleRig(hubModel, isDemo, () => keptRole());
const LOOK_NAMES = ["baseline", "soft", "simple", "boring", "desktop"];
const lookFolder = document.getElementById("look").getAttribute("href").replace(/[^/]*$/, "");
const lookChannel = new StyleChannel({ id: "look", names: LOOK_NAMES, fallback: "baseline", href: (lookName) => `${lookFolder}mlt-style-${lookName}.css` });
const LANG_NAMES = ["en", "de", "it", "ru"];
const langChannel = new StyleChannel({ id: "lang", names: LANG_NAMES, fallback: "en", href: (langName) => new URL(`portal-lang-${langName}.css`, import.meta.url).href });

const INDEX_MODES = ["home", "groups", "sessions", "people", "questions", "stuck", "runs", "asks", "dispatch", "actions", "tasks"];
/** The groups of the runs, in the order they stand in. */
const RUN_STATES = ["failed", "going", "starting", "done", "open"];
/** The groups of what a person asked, in the order they stand in. */
const ASK_STATES = ["answered", "open", "taken"];
const BOARD_STATES = ["running", "pending", "review", "blocked", "backlog", "parked"];
const MORE_MODES = ["nodes", "actions-tree", "data", "places", "consoles", "config", "manuals"];
// every button, entry and list of the Hub, once each, by its picture. The words of each stand in lang/*.list under the same name
addButtons({
	action: ["actions"], add: ["add-key", "add-person", "add-to-group", "give-keyword", "invite", "launch"], ban: ["drop-approval", "hide-feature", "suspend-person"],
	check: ["admit-person", "agree", "allow", "answer-seen", "approve", "give-feature", "save", "save-person"], close: ["clear-find", "deny", "group-unfocus", "refuse"], debug: ["command-line", "debug", "rig-consoles"],
	group: ["create-group", "groups"], home: ["home"], info: ["about", "privacy"], install: ["install"], key: ["foreign-projects", "have-code", "key", "keys", "own-access", "person-access", "role-access", "tokens", "who-has-what"],
	language: ["language"], line: ["dispatch", "give-work", "work-order"], link: ["link"], logout: ["facebook", "google", "keycloak", "leave-group", "login", "logout"], look: ["look-as", "look-project"],
	message: ["answer", "ask-access", "ask-team", "asks", "contact", "message", "send", "send-code"], minimise: ["minimise"], more: ["continue"], open: ["demo", "show-screen"], pause: ["pause"],
	person: ["acting", "administration", "passkey", "people", "profile", "take-role"], question: ["questions"], record: ["actions-tree", "config", "configuration", "consoles", "data", "manuals", "more-lists", "nodes", "places"],
	remove: ["dismiss", "drop-member", "forget-request", "remove-person", "revoke-key", "take-away", "unlink", "withdraw-request", "work-withdraw"], reset: ["reset"], retry: ["new-version", "reload", "resend", "run-again"],
	run: ["operations", "resume", "run", "start-again"], runs: ["runs"], search: ["another-keyword", "find", "group-focus", "who-has"], session: ["sessions"], settings: ["change-person", "hub-setup", "look", "settings", "side"],
	stop: ["stop"], task: ["tasks"], trash: ["clear-caches", "clear-cookies", "drop-account"], back: ["look-end"], warn: ["stuck"]
});
/** What parts bring stands in these places, and each list of the index asks for the places it shows. */
const PART_PLACES = ["inbox", "dashboard", "directory"];
/** The screens a person works on: each has the whole pane, and says the role. */
const WORK_SCREENS = ["index", "session", "task", "lines", "document", "part", "frame", "setup"];
/** The sites whose pages the host lets into a frame, read where the browser reads them. */
const FRAME_SITES = document.querySelector("meta[http-equiv=Content-Security-Policy]").content.match(/frame-src ([^;]*)/)?.[1].split(" ") ?? [];
const isFramed = (siteAddress) => FRAME_SITES.includes(new URL(siteAddress).origin);
const MODE_PLACES = { home: ["inbox", "dashboard"], questions: ["inbox"], groups: ["directory"], people: ["directory"], nodes: ["directory"] };
/** The end of an edge, by the word a part writes. */
const EDGE_SETS = { person: "people", group: "groups", session: "sessions", node: "nodes" };
const keptValues = {
	get: (keptKey, fallbackText) => localStorage.getItem(`portal.${keptKey}`) ?? fallbackText,
	set: (keptKey, keptText) => localStorage.setItem(`portal.${keptKey}`, keptText),
	clear: () => [localStorage, sessionStorage].forEach((keptStore) => Object.keys(keptStore).filter((keptKey) => keptKey.startsWith("portal.")).forEach((keptKey) => keptStore.removeItem(keptKey)))
};
/** The same for what each window has of its own: a new window starts with what was chosen last in any of them. */
const windowValues = {
	get: (keptKey, fallbackText) => sessionStorage.getItem(`portal.${keptKey}`) ?? keptValues.get(keptKey, fallbackText),
	set: (keptKey, keptText) => { sessionStorage.setItem(`portal.${keptKey}`, keptText); keptValues.set(keptKey, keptText); }
};
/** The role to start in: the one chosen last, and in a look the one of that look. */
const keptRole = () => signedPerson.lookedId ? hubState.roleId : windowValues.get("role", "");
const hubState = { ownSites: {}, openFrames: new Map(), linkTrail: [], listPlaces: new Map(), unsentLines: new Map(), outsideWords: new Map(), cutFinds: new Set(), isFinding: false, indexMode: [...INDEX_MODES, ...MORE_MODES].find((modeName) => modeName === keptValues.get("mode")) ?? "home", onlyGroup: windowValues.get("only", ""), findText: "", findKind: "", pickedPath: null, openGroup: "", openFolders: new Set(), boardState: "running", boardPage: { counts: {}, more: false }, stuckPage: null, runState: "failed", runsPage: null, closedPage: null, asksPage: null, asksLoad: null, askFolds: new Map(), partList: [], openPart: null, partBrought: new Map(), broughtLoads: new Map(), heldItems: new Map(), productCards: new Map(), loadFaults: new Map(), roleList: [], roleId: "", askedRole: null, openWindows: [], roleFind: "", loginStep: "initial", loginEmail: "" };
/** Whether the service gives the role no such list. What a search finds and what a part brings has no list of its own. */
// what a person asked is no list of the service: the command that reads it opens it
const isHidden = (setName) => setName === "asks" ? !mayCall("asks-read") : [...INDEX_MODES, ...MORE_MODES].includes(setName) && !signedPerson.lists.includes(setName);
/** Whether the service carries out this command in the role held. It alone decides, and says so with the session. */
const mayCall = (commandWord) => signedPerson.offers.includes(commandWord);

const namedButton = (buttonText, commandName, buttonOptions = {}) => el("button", { type: "button", class: "command", "data-i": buttonOptions.icon, "data-arg": buttonOptions.arg, "mlt-click": commandName }, el("em", null, buttonText));
/** A note with its times as those of the browser. A missing note stays nothing. */
const noteNodes = (noteText) => noteText ? textNodes(noteText) : [];
/** What the box of an item says, the same in a list, at the head of its menu and in a question. `nameKey` names a row that has no name. A person of the rig has a tier or is of the team, and a task that ended has its status, both said in words. */
const itemParts = (modelRow, nameKey = "") => ({ name: modelRow.name || nameKey && el("span", { "data-t": nameKey }), lines: modelRow.tiers ? [el("span", { "data-t": modelRow.note === "member" ? "kind-member" : modelRow.note })] : modelRow.exitStatus !== undefined ? [[modelRow.note && `${modelRow.note}, `, el("span", { "data-t": "exit-status" }), ` ${modelRow.exitStatus}`]] : [modelRow.member || modelRow.note, modelRow.member && modelRow.note].map((noteText) => noteText && textNodes(noteText)), state: modelRow.state });
const inputField = (fieldName, hintKey, enterCommand, inputType = "text") => el("field-box", null, el("input", { name: fieldName, type: inputType, placeholder: " ", "data-hint": hintKey, autocomplete: "off", "mlt-enter-click": enterCommand }), el("span"));

/** A list of `{ key, stamp, ... }`: a row is drawn again when its stamp changes. */
const drawList = (listParent, listItems, buildRow) => syncList(listParent, listItems, { key: (listItem) => listItem.key, stamp: (listItem) => listItem.stamp, build: buildRow });

/* ---- the setup of the Hub for everyone, and what a person chose instead ---- */
let hubSetup = {}, brandFont = null;
/** An address of the setup is opened from a menu, so nothing that runs a script is one. */
const SAFE_LINK = "(?:https://|mailto:)[^\\s]+";
/** A default look is offered whatever its box says, or nobody could have it. */
const offeredLooks = () => LOOK_NAMES.filter((lookName) => lookName === (hubSetup.look ?? "baseline") || !hubSetup.closedLooks?.includes(lookName));
/** The bar of the window, where a browser or an installed Hub draws one, has the colour of the head under it. */
const tintWindow = () => {
	const headNode = currentScreen?.screen.querySelector("screen-head");
	if (headNode) { document.querySelector("meta[name=theme-color]").content = getComputedStyle(headNode).backgroundColor; }
};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", tintWindow);
const applyChoices = () => {
	const chosenLook = keptValues.get("look", ""), chosenSide = keptValues.get("side", "") || hubSetup.side;
	// with no side chosen by anyone, the look decides
	document.documentElement.style.setProperty("--lt-pane-start", { left: "1", right: "0" }[chosenSide] ?? "");
	return lookChannel.apply(offeredLooks().includes(chosenLook) ? chosenLook : hubSetup.look ?? "baseline").finally(tintWindow);
};
/** The name the page gives the Hub: a host writes its own there. */
const hubName = document.querySelector("meta[name=application-name]").content;
/** A logo of one colour is a mask, so it takes the text colour of the head it stands in. */
const drawLogo = (logoPlace) => {
	if (!hubSetup.logo) { return replaceChildren(logoPlace, hubName); }
	const logoNode = el("img", { alt: hubName, title: hubName, class: hubSetup.isLogoTinted ? "tinted" : null, style: hubSetup.isLogoTinted ? { "mask-image": `url("${hubSetup.logo}")` } : null });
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
		screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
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
// one for all screens: each new screen takes it over
const roleChip = el("button", { type: "button", class: "role-chip", "mlt-click": "open-roles" });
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
	onEnter() { super.onEnter(); this.sideBar.before(roleChip); }
	insert(hostPlane) { hostPlane.element.insertBefore(this.screen, hostPlane.context); }
}
let currentScreen = null;
/** What a person finds again on coming back: the place in a list, and a line not sent. */
const keepLeft = () => {
	if (currentScreen?.name === "index") { hubState.listPlaces.set(currentScreen.shownMode, currentScreen.mainBody.scrollTop); }
	if (currentScreen?.name === "session") { hubState.unsentLines.set(currentScreen.recordId, currentScreen.screen.querySelector("[name=say]")?.value ?? ""); }
};
/** `linkTrail` holds the screens that led here by a link, each with what was picked there. They stay out of sight for Back, and any other way lets them go. */
const takeScreen = (takenScreen, linkTrail = []) => {
	const leftTrail = hubState.linkTrail.filter((leftStep) => !linkTrail.includes(leftStep) && leftStep.trailScreen !== takenScreen);
	hubState.linkTrail = linkTrail;
	leftTrail.forEach(({ trailScreen }) => trailScreen.release());
	keepLeft(); currentScreen?.name === "task" && hubRig.closeTask(); currentScreen = hubPlane.enter(takenScreen); tintWindow(); closePane(); drawAll();
	// one that is refused and in no list is no task
	currentScreen.name === "task" && hubRig.openTask(currentScreen.recordId).catch((openError) => {
		if (openError.isUnsent) { return; }
		rowOf(`tasks/${currentScreen.recordId}`) ? openBox({ title: "refused", icon: "warn", extra: el("p", null, openError.detail ?? openError.message) }) : stateScreens.unknown();
	});
	return currentScreen;
};
const enterScreen = (screenName, buildScreen, linkTrail) => takeScreen(new Screen(screenName, buildScreen), linkTrail);
/** The trail of what a link on this screen opens. From a list there is none: Back leads there anyway. */
const trailOn = () => {
	if (!["document", "session", "part", "task"].includes(currentScreen?.name)) { return []; }
	currentScreen.isKept = true;
	return [...hubState.linkTrail, { trailScreen: currentScreen, pickedPath: hubState.pickedPath, showAgain: hubState.showAgain }];
};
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
const findButton = () => buttonNode("find", "open-find");
const menuButton = () => buttonNode("menu", "menu", { look: "when-narrow" });

function statusScreen(screenName, iconName, ...commandNodes) {
	enterScreen(screenName, (screenParts) => {
		screenParts.sideBar.append(menuButton());
		screenParts.mainBody.append(el("status-body", null, el("view-image", { "data-i": iconName }), el("p", { "data-t": `s-${screenName}` }), el("view-commands", null, ...commandNodes)));
	});
	resetPane();
}
const stateScreens = {
	connecting: () => statusScreen("connecting", "connect", buttonNode("reset", "ask-reset")),
	offline: () => statusScreen("offline", "offline", buttonNode("retry", "retry"), buttonNode("reset", "ask-reset")),
	error: () => statusScreen("error", "warn", buttonNode("retry", "retry"), buttonNode("reset", "ask-reset")),
	unknown: () => statusScreen("unknown", "question", buttonNode("home", "mode", { argument: "home" })),
	obsolete: () => statusScreen("obsolete", "warn", buttonNode("retry", "retry")),
	account: () => statusScreen("account", "person", el("b", null, signedPerson.name || signedPerson.note), buttonNode("language", "menu-language"), buttonNode("logout", "ask-logout")),
	wait: () => statusScreen("wait", "key", buttonNode("retry", "retry"), buttonNode("back", "login"))
};

/** The e-mail field brings the e-mail keyboard of a phone: a control of the application under the name of the field. */
const formControls = { byName: { email: (fieldSpec) => { const textControl = FIELD_KINDS.text(fieldSpec); textControl.node.type = "email"; textControl.node.autocomplete = "email"; return textControl; } } };
/** The forms whose typed text is asked about before it is lost: those of a box and of a part, by their node. Not those of signing in, which leaves the page on purpose. */
const keptForms = new WeakMap();
const hasTouchedForm = (holderNode) => [...holderNode.querySelectorAll("form")].some((foundNode) => keptForms.get(foundNode)?.isTouched);
function loginForm(formId, formFields, okName, onValues, ...otherNodes) {
	const loginNode = new Form({ id: formId, fields: formFields, commands: [{ name: okName }] }, { templates: hubTemplates, controls: formControls, send: async (_, formValues) => onValues(formValues) });
	loginNode.node.querySelector("form-commands").prepend(...otherNodes);
	return loginNode.node;
}
function showLogin() {
	const loginScreen = enterScreen("login", (screenParts) => {
		screenParts.sideBar.append(buttonNode("language", "menu-language"), menuButton());
		screenParts.formPlace = el("login-body");
		screenParts.mainBody.append(screenParts.formPlace);
	});
	const stepNodes = {
		initial: () => [el("login-about", null, el("h1", { "data-t": "login" }), el("p", { "data-t": "s-intro" })), hubRig.isLive ? el("login-enter", null, el("login-ways", null,
			// the rig checks a passkey as it checks a key
			...hubState.signInWays.filter((wayName) => wayName !== "email").flatMap((wayName) => (wayName === "key" ? ["key", "passkey"] : [wayName])).sort((oneWay, otherWay) => otherWay.endsWith("key") - oneWay.endsWith("key"))
				.map((wayName) => buttonNode(wayName, "sign-in", { look: "command", argument: wayName }))),
			hubState.signInWays.includes("email") ? loginForm("sign-in-email", [{ name: "email", kind: "text", required: true, pattern: "\\S+@\\S+" }], "continue", ({ email: typedEmail }) => commandActions["mail-code"](typedEmail)) : null, el("login-demo", null, buttonNode("demo", "open-demo", { look: "command" }))) : el("login-enter", null,
			el("login-ways", null, buttonNode("key", "sign-in", { look: "command", argument: "owner" }), buttonNode("passkey", "sign-in", { look: "command", argument: "owner" })),
			loginForm("sign-in-email", [{ name: "email", kind: "text", required: true, pattern: "\\S+@\\S+", value: hubState.loginEmail }], "continue", ({ email: typedEmail }) => { hubState.loginEmail = typedEmail; commandActions["login-step"]("confirm"); }),
			el("p", { "data-t": "or" }),
			el("login-ways", null, ...["google", "keycloak", "facebook"].map((wayName) => buttonNode(wayName, "sign-in", { look: "command", argument: "owner" })), buttonNode("demo", "sign-in", { look: "command", argument: "guest" })))],
		unregistered: () => [el("h1", { "data-t": "login" }), el("p", { "data-t": "s-key-line" }), el("p", { class: "address" }, hubState.keyLine), el("view-commands", null, buttonNode("back", "login"), buttonNode("retry", "sign-in", { argument: hubState.keyWay, look: "main" }))],
		confirm: () => [el("h1", null, hubState.loginEmail), el("p", { "data-t": "s-code" }), el("view-commands", null, buttonNode("back", "login"), buttonNode("have-code", "login-step", { argument: "validate" }), buttonNode("send-code", "login-step", { argument: "validate", look: "main" }))],
		"mail-code": () => [el("h1", null, hubState.codeRequest.email), el("p", { "data-t": hubState.isCodeRefused ? "s-code-refused" : "s-code-sent" }),
			loginForm("sign-in-code", [{ name: "code", kind: "text", required: true }], "login", ({ code: typedCode }) => commandActions["code-sign-in"](typedCode)),
			el("view-commands", null, buttonNode("back", "login"), buttonNode("resend", "mail-code", { argument: hubState.codeRequest.email }))],
		validate: () => [el("h1", null, hubState.loginEmail), loginForm("sign-in-code", [{ name: "code", kind: "text", required: true }, { name: "password", kind: "password", required: true }], "login", () => commandActions["sign-in"]("client"), buttonNode("back", "login-step", { argument: "confirm" }), buttonNode("resend", "login-step", { argument: "confirm" }))]
	};
	replaceChildren(loginScreen.formPlace, ...stepNodes[hubState.loginStep]());
	loginScreen.formPlace.querySelector("input")?.focus();
	resetPane();
}

/* ---- index ---- */
function showIndex() {
	const isEntered = currentScreen?.name !== "index";
	if (isEntered) {
		enterScreen("index", (screenParts) => {
			const findBox = inputField("find", "search", "never", "search");
			findBox.dataset.i = "search";
			findBox.firstChild.value = hubState.findText;
			findBox.firstChild.addEventListener("input", (inputEvent) => { hubState.findText = inputEvent.target.value; searchRig(); drawAll(); });
			screenParts.headBar.append(findBox);
			screenParts.clearButton = buttonNode("clear", "clear-find");
			screenParts.sideBar.append(screenParts.clearButton, menuButton());
			screenParts.modeList = el("index-menu");
			screenParts.itemList = el("index-list");
			screenParts.mainBody.append(screenParts.modeList, screenParts.itemList);
		});
	}
	hubState.pickedPath = null;
	hubState.showAgain = showIndex;
	resetPane();
	drawAll();
	if (isEntered) { currentScreen.mainBody.scrollTop = hubState.listPlaces.get(hubState.indexMode) ?? 0; }
	loadBrought(MODE_PLACES[hubState.indexMode] ?? []);
}
const SET_ICON = { groups: "group", people: "person", sessions: "session", questions: "question", actions: "action", tasks: "task", talk: "message" };
/** The picture of a head, where its rows are not of the kind of the open mode. */
const HEAD_ICON = { ...SET_ICON, stuck: buttonIcon("stuck"), waiting: "question", parts: "action", running: "session", lines: "task", answers: "message" };
const STUCK_ICON = { question: "question", review: "record", item: "record", session: "session", run: "task" };
const ASK_ICON = { question: "question", give: "line", order: "line", withdraw: "remove" };
/** What the service finds by the words typed. A row of these opens as its whole text. */
const OUTSIDE_SETS = ["jira", "confluence"];
const FOUND_SETS = ["answers", "documents", "talk", ...OUTSIDE_SETS];
/** The rows of a collection as items of the index: those of the workspace chosen that hold the words looked for. A row that belongs to no workspace is always shown. */
function rowsOf(setName, rowFilter = () => true) {
	const wantedWords = FOUND_SETS.includes(setName) && hubRig.isLive ? [] : foldText(hubState.findText).split(/\s+/).filter(Boolean);
	const foundRows = hubModel.all(setName).filter((modelRow) => {
		if (hubState.onlyGroup) {
			const rowGroups = setName === "groups" ? [modelRow.id] : modelRow.groups ?? (setName === "questions" || setName === "talk" ? hubModel.get("sessions", modelRow.device)?.groups : setName === "tasks" ? hubModel.get("actions", modelRow.action)?.groups : undefined);
			if (rowGroups && !rowGroups.includes(hubState.onlyGroup)) { return false; }
		}
		if (!rowFilter(modelRow)) { return false; }
		if (!wantedWords.length) { return true; }
		const rowText = foldText([modelRow.name, modelRow.note, modelRow.member, modelRow.path].join(" "));
		return wantedWords.every((wantedWord) => rowText.includes(wantedWord));
	});
	// what holds up most work goes first, and entries that hold up as much keep their order by age
	setName === "questions" && foundRows.sort((oneQuestion, otherQuestion) => (hubState.heldItems.get(otherQuestion.item)?.length ?? 0) - (hubState.heldItems.get(oneQuestion.item)?.length ?? 0));
	return foundRows.map((modelRow) => {
		const isPressed = hubState.pickedPath === `${setName}/${modelRow.id}`;
		return { key: `${setName}/${modelRow.id}`, stamp: JSON.stringify([modelRow.name, modelRow.note, modelRow.noteKey, modelRow.member, modelRow.state, isPressed]), set: setName, row: modelRow, pressed: isPressed };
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
const headItem = (labelKey, headOptions = {}) => ({ key: `head/${labelKey}/${headOptions.arg || headOptions.name || ""}`, stamp: `${headOptions.name}/${headOptions.count}/${headOptions.isPressed}/${hubState.onlyGroup}/${hubState.boardState}/${hubState.runState}`, head: labelKey, ...headOptions });
/** The board is asked for when its screen opens or its state changes, never polled. With `afterItem` the next page is added below what is shown. */
async function loadBoard(afterItem = "") {
	const wantedState = hubState.boardState, wantedRole = hubState.roleId;
	const foundBoard = await hubRig.board(wantedState, afterItem);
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
/** What does not move is asked for when its list opens, never polled. An answer or a refusal for a role left meanwhile is dropped. */
async function loadStuck() {
	const wantedRole = hubState.roleId;
	// asked anew after a refusal, the list searches again
	hubState.stuckPage?.isRefused && (hubState.stuckPage = null);
	try {
		const { counts: kindCounts, more: hasMore, rows: stuckRows } = await hubRig.stuck();
		if (wantedRole !== hubState.roleId) { return; }
		hubState.stuckPage = { counts: kindCounts, more: hasMore };
		hubModel.fill("stuck", stuckRows);
	} catch (loadError) {
		if (wantedRole !== hubState.roleId || loadError.isUnsent) { return; }
		hubState.stuckPage ??= { isRefused: true };
		openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) });
	}
	drawAll();
}
/** The runs of the open group, the failed ones with no state: those of the last seven days. With `afterRun` the next page is added below. */
async function loadRuns(afterRun) {
	const wantedState = hubState.runState, wantedRole = hubState.roleId;
	hubState.runsPage?.isRefused && (hubState.runsPage = null);
	try {
		const { more: hasMore, unnamed: unnamedCount, rows: runRows } = await hubRig.runs(wantedState === "failed" ? undefined : wantedState, afterRun);
		if (wantedState !== hubState.runState || wantedRole !== hubState.roleId) { return; }
		hubState.runsPage = { more: hasMore, unnamed: unnamedCount };
		hubModel.fill("runs", afterRun ? [...hubModel.all("runs"), ...runRows] : runRows);
	} catch (loadError) {
		if (wantedState !== hubState.runState || wantedRole !== hubState.roleId || loadError.isUnsent) { return; }
		hubState.runsPage ??= { isRefused: true };
		openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) });
	}
	drawAll();
}
/** The sessions closed before, the newest first. A page may hold nothing and still be followed, so it is read on, 5 pages at most. With `firstPage` they are added below. */
async function loadClosed(firstPage = 0) {
	const wantedRole = hubState.roleId;
	hubState.closedPage?.isRefused && (hubState.closedPage = null);
	try {
		let nextPage = firstPage, hasMore = true, closedRows = [];
		while (hasMore && !closedRows.length && nextPage < firstPage + 5) {
			const foundPage = await hubRig.closed(nextPage);
			if (hubState.runState !== "closed" || wantedRole !== hubState.roleId) { return; }
			[hasMore, closedRows] = [foundPage.more, foundPage.rows];
			nextPage += 1;
		}
		hubState.closedPage = { more: hasMore, next: nextPage };
		hubModel.fill("closed", firstPage ? [...hubModel.all("closed"), ...closedRows] : closedRows);
	} catch (loadError) {
		if (hubState.runState !== "closed" || wantedRole !== hubState.roleId || loadError.isUnsent) { return; }
		hubState.closedPage ??= { isRefused: true };
		openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) });
	}
	drawAll();
}
/** What this person asked, asked for with each session, when its list opens and after an act that leaves an ask. A failure of one that is not `isByHand` goes to the caller. With `afterAsk` the next page is added below. An answer for a person or a role left meanwhile, or passed by a newer request, is dropped. */
async function loadAsks(afterAsk, isByHand = true) {
	const askedLoad = {};
	hubState.asksLoad = askedLoad;
	hubState.asksPage?.isRefused && (hubState.asksPage = null);
	try {
		const { more: hasMore, rows: askRows } = await hubRig.asks(afterAsk);
		if (hubState.asksLoad !== askedLoad) { return; }
		hubState.asksPage = { more: hasMore };
		hubState.loadFaults.delete("asks");
		hubModel.fill("asks", afterAsk ? [...hubModel.all("asks"), ...askRows] : askRows);
	} catch (loadError) {
		if (hubState.asksLoad !== askedLoad || loadError.isUnsent) { return; }
		if (!isByHand) { throw loadError; }
		hubState.asksPage ??= { isRefused: true };
		openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) });
	}
	drawAll();
}
/** How long a run took, or goes so far. One gone without a close has no end to count to. */
function runPeriod({ started: startedAt, ended: endedAt, runState }) {
	if (!startedAt || !endedAt && runState !== "going" && runState !== "starting") { return null; }
	const wholeMinutes = Math.floor(((endedAt ? momentDate(endedAt) : Date.now()) - momentDate(startedAt)) / 60000);
	if (wholeMinutes < 1) { return el("span", { "data-t": "s-under-minute" }); }
	const [firstUnit, firstCount, nextUnit, nextCount] = wholeMinutes < 60 ? ["min", wholeMinutes] : wholeMinutes < 1440 ? ["h", Math.floor(wholeMinutes / 60), "min", wholeMinutes % 60] : ["d", Math.floor(wholeMinutes / 1440), "h", Math.floor(wholeMinutes % 1440 / 60)];
	return el("span", null, `${firstCount} `, el("span", { "data-t": `unit-${firstUnit}` }), ...(nextCount ? [` ${nextCount} `, el("span", { "data-t": `unit-${nextUnit}` })] : []));
}
/** Asks the service while the person types, once the typing rests. Each search answers for itself, and one that fails finds nothing. An answer to words or a role that have changed since is dropped. */
let searchTimer = 0;
function searchRig() {
	clearTimeout(searchTimer);
	hubState.outsideWords.clear(); hubState.cutFinds.clear();
	const queryText = hubState.findText.trim(), askedRole = hubState.roleId;
	hubState.isFinding = queryText.length >= 3;
	if (!hubState.isFinding) { hubRig.isLive && FOUND_SETS.forEach((setName) => hubModel.fill(setName, [])); return; }
	searchTimer = setTimeout(() => {
		const isWanted = () => hubState.findText.trim() === queryText && hubState.roleId === askedRole;
		// finds of the words the model gave stand below those of the words typed, each once
		const addRows = (setName, moreRows) => { if (isWanted()) { const seenIds = new Set(hubModel.all(setName).map((modelRow) => modelRow.id)); hubModel.fill(setName, [...hubModel.all(setName), ...moreRows.filter((modelRow) => !seenIds.has(modelRow.id))]); } };
		const ownSearch = !mayCall("knowledge-search") ? Promise.resolve({ rows: [] }) : hubRig.search(queryText).catch(() => ({ rows: [] }));
		const modelQuery = ownSearch.then((foundPage) => foundPage?.setName === "answers" && isWanted() && mayCall("question-words") ? hubRig.questionWords(queryText) : []).then((foundWords) => foundWords.length && isWanted() ? `${foundWords.join(" ").slice(0, 198)} ?` : "", () => "");
		const startedSearches = [[["answers", "documents"], ownSearch], [["talk"], mayCall("talk-search") ? hubRig.searchTalk(queryText).catch(() => ({ rows: [] })) : Promise.resolve(null)]].map(([searchSets, startedSearch]) => startedSearch.then((foundPage) => {
			if (!foundPage || !isWanted()) { return; }
			foundPage.more && hubState.cutFinds.add(foundPage.setName);
			searchSets.forEach((setName) => hubModel.fill(setName, setName === foundPage.setName ? foundPage.rows : []));
		}));
		Promise.all(startedSearches).then(() => { if (isWanted()) { hubState.isFinding = false; drawAll(); } });
		modelQuery.then(async (queryWords) => { queryWords && addRows("answers", (await hubRig.search(queryWords)).rows); }).catch(() => {});
		if (!mayCall("outside-search")) { return; }
		for (const setName of OUTSIDE_SETS) {
			hubState.outsideWords.set(setName, "s-searching");
			hubRig.searchOutside(setName, queryText).then(async (foundRows) => {
				if (!isWanted()) { return; }
				hubState.outsideWords.delete(setName);
				hubModel.fill(setName, foundRows);
				drawAll();
				const queryWords = await modelQuery;
				queryWords && hubRig.searchOutside(setName, queryWords).then((moreRows) => addRows(setName, moreRows), () => {});
			}, () => { if (isWanted()) { hubState.outsideWords.set(setName, "s-no-answer"); drawAll(); } });
		}
		drawAll();
	}, 350);
}
/** A list that the search or the chosen workspace has emptied says so, and gives the way back. What did not answer, and the heads that lead to more, stay. */
function sayEmptied(shownItems) {
	const isSearch = hubState.findText.trim() !== "";
	// the workspace of a role cannot be left here
	if (!isSearch && (!hubState.onlyGroup || roleNow()?.group || !shownItems.some((indexItem) => indexItem.none)) || shownItems.some((indexItem) => indexItem.row || indexItem.key.startsWith("state/"))) { return shownItems; }
	const stateWord = !isSearch ? "s-empty" : hubState.isFinding ? "s-searching" : "s-find-nothing";
	const keptItems = shownItems.filter((indexItem) => !indexItem.key.startsWith("none/") && (indexItem.head === undefined || indexItem.foldCommand || indexItem.kindSet));
	const isBelow = (indexItem) => indexItem.moreCommand || indexItem.placePart;
	return [...keptItems.filter((indexItem) => !isBelow(indexItem)), { key: "none/find", stamp: stateWord, stateWord },
		...(isSearch ? [{ key: "lead/clear-find", stamp: "", moreWord: "clear-find", moreCommand: "clear-find" }] : [{ key: "lead/group-unfocus", stamp: hubState.onlyGroup, moreWord: "group-unfocus", moreCommand: "group-focus", moreArgument: hubState.onlyGroup }]),
		...keptItems.filter(isBelow)];
}
/** The open screen first, then what the other kinds hold, each under its heading. */
function indexItems() {
	const kindHead = (setName, kindItems) => headItem(setName, { count: hubState.cutFinds.has(setName) ? `${kindItems.length}+` : kindItems.length, name: "also", kindSet: setName, isPressed: hubState.findKind === setName });
	const findText = hubState.findText.trim();
	if (findText.length >= 3 && hubState.findKind) {
		const kindItems = rowsOf(hubState.findKind);
		return sayEmptied([kindHead(hubState.findKind, kindItems), ...kindItems]);
	}
	const ownItems = modeItems();
	if (findText.length < 3) { return sayEmptied(ownItems); }
	const seenKeys = new Set(ownItems.filter((indexItem) => indexItem.row).map((indexItem) => indexItem.key.split("/").slice(-2).join("/")));
	const otherItems = ["answers", "sessions", "people", "groups", "nodes", "questions", "board", "actions", "tasks", "talk", "documents", ...OUTSIDE_SETS].flatMap((setName) => { const foundItems = rowsOf(setName).filter((indexItem) => !seenKeys.has(indexItem.key)).map((indexItem) => ({ ...indexItem, key: `also/${indexItem.key}` })); const stateWord = hubState.outsideWords.get(setName); return stateWord ? [kindHead(setName, []), { key: `state/${setName}`, stamp: stateWord, stateWord }] : foundItems.length ? [kindHead(setName, foundItems), ...foundItems] : []; });
	const keptItems = otherItems.length ? ownItems.filter((indexItem, itemIndex) => indexItem.row || (indexItem.head !== undefined && ownItems[itemIndex + 1]?.row)) : ownItems;
	return sayEmptied([...keptItems.map((indexItem) => indexItem.head === hubState.indexMode && indexItem.count ? { ...indexItem, kindSet: indexItem.head, stamp: `${indexItem.stamp}/kind` } : indexItem), ...otherItems.map((indexItem) => indexItem.head === undefined ? indexItem : { ...indexItem, key: `also/${indexItem.key}` })]);
}
/** The places of the parts on the dashboard. In the inbox and the directory only a part that did not answer has one, because what it brings stands among the rest. */
const placeItems = (placeName) => hubState.partList.flatMap((offeredPart) => {
	const broughtAnswer = hubState.partBrought.get(`${placeName}/${offeredPart.id}`);
	return offeredPart[placeName] && (placeName === "dashboard" || broughtAnswer?.faultText !== undefined) ? [{ key: `place/${placeName}/${offeredPart.id}`, stamp: JSON.stringify([offeredPart.name, broughtAnswer]), placePart: offeredPart, broughtAnswer }] : [];
});
/** An answer waits for its asker until it is read. A service that does not say so leaves none waiting. */
const isUnseenAnswer = (askRow) => askRow.askState === "answered" && askRow.isSeen === false;
const waitingCount = () => hubModel.all("questions").length + hubModel.all("asks").filter(isUnseenAnswer).length;
const waitingItems = (questionFilter) => [...rowsOf("questions", questionFilter), ...rowsOf("asks", isUnseenAnswer)];
/** What did not answer and may hold something that waits. */
const inboxFaults = () => [...placeItems("inbox"), ...(hubState.loadFaults.has("asks") ? [{ key: "notice/asks", stamp: hubState.loadFaults.get("asks"), noticeWord: "asks-fault", faultText: hubState.loadFaults.get("asks") }] : [])];
/** The rows of what is stuck, drawn again when their moment or their weight changes. */
const stuckRowItems = () => rowsOf("stuck").map((indexItem) => ({ ...indexItem, stamp: `${indexItem.stamp}/${indexItem.row.since}/${indexItem.row.holds}` }));
function modeItems() {
	const openMode = hubState.indexMode;
	// a group is not called empty while a part that could fill it did not answer
	const itemGroup = (labelKey, groupItems, isAlways, failedPlaces = [], emptyItems = []) => groupItems.length || isAlways ? [headItem(labelKey, { count: groupItems.length }), ...(groupItems.length || failedPlaces.length ? groupItems : hubState.findText || !emptyItems.length ? [{ key: `none/${labelKey}`, stamp: "", none: true }] : emptyItems), ...failedPlaces] : [];
	// an empty place says what comes there, and leads to the first steps the person may take
	const emptyWay = (stateWord, leadList) => [{ key: `state/${stateWord}`, stamp: stateWord, stateWord }, ...leadList.map(([moreWord, moreCommand, moreArgument]) => ({ key: `lead/${moreWord}`, stamp: "", moreWord, moreCommand, moreArgument }))];
	if (openMode === "home") {
		const findWords = foldText(hubState.findText.trim()), waitingByPart = new Map();
		for (const { part: partId } of hubModel.all("questions")) { waitingByPart.set(partId, (waitingByPart.get(partId) ?? 0) + 1); }
		const toolItems = hubState.partList.filter((offeredPart) => foldText(offeredPart.name).includes(findWords)).map((offeredPart) => ({ key: `parts/${offeredPart.id}`, stamp: JSON.stringify([offeredPart.name, offeredPart.icon, waitingByPart.get(offeredPart.id)]), row: offeredPart, isTool: true, waitingCount: waitingByPart.get(offeredPart.id) }));
		return [...hubModel.all("notices").map((noticeRow) => ({ key: `notice/${noticeRow.id}`, stamp: "", noticeWord: noticeRow.id })), ...["parts", "tasks"].filter((loadName) => hubState.loadFaults.has(loadName)).map((loadName) => ({ key: `notice/${loadName}`, stamp: hubState.loadFaults.get(loadName), noticeWord: `${loadName}-fault`, faultText: hubState.loadFaults.get(loadName) })),
			...itemGroup("waiting", waitingItems((modelRow) => modelRow.state !== "awaiting-review"), true, inboxFaults(), hubModel.all("questions").length ? emptyWay("s-empty", [["questions", "mode", "questions"]]) : emptyWay("s-inbox-none", mayCall("question-ask") ? [["ask-team", "ask-team"]] : [])), ...itemGroup("parts", toolItems), ...itemGroup("running", rowsOf("sessions", (modelRow) => modelRow.state === "running" || modelRow.state === "waiting"), !isHidden("tasks") && !isHidden("sessions"), [], emptyWay("s-running-none", [mayCall("execute-action:launch") && ["launch", "ask-launch"], mayCall("dispatch-ask") && ["give-work", "ask-give-work"]].filter(Boolean))), ...itemGroup("lines", rowsOf("tasks", (modelRow) => modelRow.state === "running" || modelRow.state === "queued" || modelRow.state === "failed")), ...placeItems("dashboard")];
	}
	if (openMode === "groups") {
		// one a person made has no kind
		const kindOrder = ["workspace", "product", undefined, "organisation"], sessionItems = rowsUnder("sessions", (modelRow) => modelRow.groups), personItems = rowsUnder("people", (modelRow) => modelRow.groups);
		const stuckItems = isHidden("stuck") ? [] : stuckRowItems();
		// an organisation stands under People: here it is shown for its sessions alone, or where the person chose it
		return [...hubModel.all("groups").filter((groupRow) => hubState.onlyGroup ? groupRow.id === hubState.onlyGroup : groupRow.kind !== "organisation" || sessionItems.has(groupRow.id)).toSorted((oneGroup, otherGroup) => kindOrder.indexOf(oneGroup.kind) - kindOrder.indexOf(otherGroup.kind)).flatMap((groupRow) => {
			const ownItems = (indexItems) => indexItems.map((indexItem) => ({ ...indexItem, key: `${groupRow.id}/${indexItem.key}` }));
			const foldedItems = (setName, setItems, countText = setItems.length) => {
				if (!setItems.length || hubState.findText) { return ownItems(setItems); }
				const foldPath = `${groupRow.id}/${setName}`, isOpen = hubState.openFolders.has(foldPath);
				return [headItem(setName, { arg: foldPath, foldCommand: "actions-folder", count: countText, isOpen, stamp: `${countText}/${isOpen}` }), ...(isOpen ? ownItems(setItems) : [])];
			};
			// what is stuck in no product is still work of the workspace
			const ownStuck = groupRow.kind === "workspace" ? stuckItems : stuckItems.filter((indexItem) => indexItem.row.groups?.includes(groupRow.id)), ownSessions = ownItems(sessionItems.get(groupRow.id) ?? []);
			return [headItem("", { arg: groupRow.id, name: groupRow.name, count: ownSessions.length }), ...(ownSessions.length ? ownSessions : [{ key: `none/${groupRow.id}`, stamp: "", stateWord: "s-no-sessions" }]),
				...foldedItems("stuck", ownStuck, hubState.stuckPage?.more ? `${ownStuck.length}+` : ownStuck.length), ...foldedItems("people", personItems.get(groupRow.id) ?? [])];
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
		const stateItems = rowsOf("board", (boardItem) => boardItem.state === hubState.boardState), stateCount = hubState.boardPage.counts[hubState.boardState];
		return BOARD_STATES.filter((stateName) => hubState.boardPage.counts[stateName]).flatMap((stateName) => [
			headItem(`board-${stateName}`, { arg: stateName, count: stateName === hubState.boardState && stateItems.length < stateCount ? `${stateItems.length} / ${stateCount}` : hubState.boardPage.counts[stateName], foldCommand: "board-state", isOpen: stateName === hubState.boardState }),
			...(stateName === hubState.boardState ? [...stateItems, ...(hubState.boardPage.more ? [{ key: `more/${stateName}`, stamp: "", moreCommand: "board-more" }] : [])] : [])]);
	}
	if (openMode === "runs") {
		// the closed ones are sessions, read and kept apart from the runs
		const { runState } = hubState, isClosed = runState === "closed", runsPage = isClosed ? hubState.closedPage : hubState.runsPage, runSet = isClosed ? "closed" : openMode;
		const isOfState = (runRow) => isClosed || runRow.runState === runState;
		const stateWord = !runsPage ? "s-searching" : runsPage.isRefused ? "s-no-answer" : hubModel.all(runSet).some(isOfState) || isClosed && runsPage.more ? null : isClosed || runState === "failed" ? `s-runs-none-${runState}` : "s-runs-none";
		// the minute in the stamp lets a later draw write anew how long a run goes
		const runItems = stateWord ? [{ key: "state/runs", stamp: stateWord, stateWord }] : rowsOf(runSet, isOfState).map((indexItem) => ({ ...indexItem, stamp: `${indexItem.stamp}/${indexItem.row.started}/${indexItem.row.ended || indexItem.row.closed || Math.floor(Date.now() / 60000)}` }));
		return [...RUN_STATES, ...mayCall("closed-read") ? ["closed"] : []].flatMap((stateName) => [
			headItem(`runs-${stateName}`, { arg: stateName, foldCommand: "runs-state", isOpen: stateName === runState }),
			...(stateName !== runState ? [] : [...(runItems.length || isClosed && runsPage?.more ? runItems : [{ key: "none/runs", stamp: "", none: true }]),
				...(runsPage?.more ? [{ key: "more/runs", stamp: "", moreCommand: "runs-more" }] : []),
				...(runState === "failed" && runsPage?.unnamed > 0 ? [{ key: "unnamed/runs", stamp: String(runsPage.unnamed), unnamedCount: runsPage.unnamed }] : [])])]);
	}
	if (openMode === "asks") {
		const { asksPage } = hubState;
		const stateWord = !asksPage ? "s-searching" : asksPage.isRefused ? "s-no-answer" : hubModel.all(openMode).length ? null : "s-asks-none";
		// where nothing is asked yet, the button stands below the sentence
		const askCommand = mayCall("question-ask") ? "ask-team" : null, headCommand = stateWord === "s-asks-none" ? null : askCommand;
		const headRow = headItem(openMode, { command: headCommand, stamp: String(headCommand) });
		if (stateWord) { return [headRow, { key: "state/asks", stamp: stateWord, stateWord }, ...(stateWord === "s-asks-none" && askCommand ? [{ key: "ask/asks", stamp: "", moreCommand: askCommand, moreWord: askCommand }] : [])]; }
		return [headRow, ...ASK_STATES.flatMap((stateName) => {
			const stateItems = rowsOf(openMode, (askRow) => askRow.askState === stateName).map((indexItem) => ({ ...indexItem, stamp: `${indexItem.stamp}/${indexItem.row.askState}/${indexItem.row.answered}/${indexItem.row.by}` }));
			const isOpen = hubState.askFolds.get(stateName) ?? stateItems.length > 0;
			return [headItem(`asks-${stateName}`, { arg: stateName, foldCommand: "asks-fold", isOpen, stamp: String(isOpen) }), ...(!isOpen ? [] : stateItems.length ? stateItems : [{ key: `none/${stateName}`, stamp: "", none: true }])];
		}), ...(asksPage.more ? [{ key: "more/asks", stamp: "", moreCommand: "asks-more" }] : [])];
	}
	if (openMode === "stuck") {
		const { stuckPage } = hubState;
		if (!stuckPage) { return [{ key: "state/stuck", stamp: "s-searching", stateWord: "s-searching" }]; }
		if (stuckPage.isRefused) { return [{ key: "state/stuck", stamp: "s-no-answer", stateWord: "s-no-answer" }]; }
		const stuckItems = stuckRowItems();
		return [headItem(openMode, { count: stuckPage.more ? `${stuckItems.length} / ${Object.values(stuckPage.counts).reduce((countSum, kindCount) => countSum + kindCount, 0)}` : stuckItems.length }),
			...(stuckItems.length ? stuckItems : [hubModel.all(openMode).length ? { key: "none/stuck", stamp: "", none: true } : { key: "state/stuck", stamp: "s-stuck-none", stateWord: "s-stuck-none" }])];
	}
	if (openMode === "people" && !isHidden("groups")) {
		const kindOrder = ["organisation", "product", "workspace", undefined], personItems = rowsUnder("people", (modelRow) => modelRow.groups);
		return [...hubModel.all("groups").filter((groupRow) => !hubState.onlyGroup || groupRow.id === hubState.onlyGroup).toSorted((oneGroup, otherGroup) => kindOrder.indexOf(oneGroup.kind) - kindOrder.indexOf(otherGroup.kind)).flatMap((groupRow) => {
			const insideItems = (personItems.get(groupRow.id) ?? []).map((indexItem) => { const shownNote = indexItem.row.tiers?.[groupRow.id] || indexItem.row.note; return { ...indexItem, key: `${groupRow.id}/${indexItem.key}`, stamp: indexItem.stamp + shownNote, row: { ...indexItem.row, note: shownNote } }; });
			return insideItems.length ? [headItem("", { arg: groupRow.id, name: groupRow.name, count: insideItems.length }), ...insideItems] : [];
		}), ...placeItems("directory")];
	}
	if (openMode === "questions" && !waitingCount() && !inboxFaults().length) {
		return [headItem(openMode, { count: 0 }), ...emptyWay("s-inbox-none", ["stuck", "asks"].filter((modeName) => !isHidden(modeName)).map((modeName) => [modeName, "mode", modeName]))];
	}
	if (openMode === "questions") { return itemGroup(openMode, waitingItems(), true, inboxFaults()); }
	return itemGroup(openMode, rowsOf(openMode), true, (MODE_PLACES[openMode] ?? []).flatMap(placeItems));
}
function buildItem(indexItem) {
	if (indexItem.moreCommand) { return el("p", null, buttonNode(indexItem.moreWord ?? "show-more", indexItem.moreCommand, { look: "command", argument: indexItem.moreArgument })); }
	if (indexItem.foldCommand) {
		return el("index-header", { "data-i": HEAD_ICON[indexItem.head] ?? "line" }, el("button", { type: "button", class: "fold", "data-t": indexItem.head, "data-arg": indexItem.arg, "mlt-click": indexItem.foldCommand, "aria-expanded": String(indexItem.isOpen) }, el("menu-arrow")), indexItem.count === undefined ? null : el("small", null, indexItem.count));
	}
	if (indexItem.unnamedCount) { return el("p", null, el("span", { "data-t": "s-runs-unnamed" }), " ", el("span", null, indexItem.unnamedCount)); }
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
		return el("part-place", { class: "card" }, el("index-header", { "data-i": "action" }, el("span", null, placePart.name), el("title-side", null, buttonNode("open", "open-part", { argument: placePart.id }))), ...placeNodes);
	}
	if (indexItem.noticeWord) { return el("rig-notice", { class: "card" }, el("p", { "data-i": "warn", "data-t": `s-${indexItem.noticeWord}` }), indexItem.faultText ? el("p", null, indexItem.faultText) : null); }
	if (indexItem.stateWord) { return el("p", { "data-t": indexItem.stateWord }); }
	if (indexItem.none) { return el("p", { "data-t": "s-empty" }); }
	if (indexItem.head !== undefined) {
		return el("index-header", { "data-i": HEAD_ICON[indexItem.head] ?? (indexItem.arg ? "group" : indexItem.kindSet ? "record" : buttonIcon(hubState.indexMode)) }, indexItem.head ? el("span", { "data-t": indexItem.head }) : el("span", null, indexItem.name), indexItem.count === undefined ? null : el("small", null, indexItem.count), indexItem.way ? el("small", { "data-t": `way-${indexItem.way}` }) : null,
			indexItem.command ? el("title-side", null, buttonNode(indexItem.command, indexItem.command, { look: "worded" })) : null,
			indexItem.kindSet ? el("title-side", null, buttonNode(indexItem.isPressed ? "group-unfocus" : "group-focus", "find-kind", { argument: indexItem.kindSet })) : null,
			indexItem.arg ? el("title-side", null, buttonNode(hubState.onlyGroup === indexItem.arg ? "group-unfocus" : "group-focus", "group-focus", { argument: indexItem.arg }), buttonNode("menu", "menu-group", { argument: indexItem.arg })) : null);
	}
	const modelRow = indexItem.row, isStuck = indexItem.set === "stuck";
	if (indexItem.isTool) { return itemNode({ icon: modelRow.icon, name: modelRow.name, count: indexItem.waitingCount, command: "open-part", argument: modelRow.id }); }
	const pathParts = indexItem.key.split("/");
	const tileNode = (tileParts) => itemNode({ ...itemParts(modelRow, isStuck ? `stuck-${modelRow.kind}` : ""), command: "pick", argument: pathParts.slice(-2).join("/"), isPressed: indexItem.pressed, ...tileParts });
	if (isStuck) {
		// a question that stands in the inbox of the person is theirs, whatever name it was put to
		const waitsNode = modelRow.kind === "question" && rowOf(`questions/${modelRow.source}`) || modelRow.kind !== "run" && modelRow.member === signedPerson.account ? el("span", { "data-t": "waits-you" }) : modelRow.member && el("span", null, modelRow.member);
		return tileNode({ icon: STUCK_ICON[modelRow.kind], lines: [[el("span", { "data-t": `stuck-${modelRow.kind}` }), ...(waitsNode ? [", ", waitsNode] : [])], momentNode(modelRow.since)], count: modelRow.holds && [el("span", { "data-t": "holds-up" }), ` ${modelRow.holds}`] });
	}
	if (indexItem.set === "asks") {
		return tileNode({ icon: ASK_ICON[modelRow.kind], state: null, lines: [[el("span", { "data-t": `ask-kind-${modelRow.kind}` }), ", ", momentNode(modelRow.asked)], modelRow.askState === "answered" && [el("span", { "data-t": "answered-by" }), ` ${modelRow.by}, `, momentNode(modelRow.answered)]] });
	}
	if (indexItem.set === "runs") { return tileNode({ icon: "runs", lines: [modelRow.note, momentNode(modelRow.started)], count: runPeriod(modelRow) }); }
	if (indexItem.set === "closed") { return tileNode({ icon: "runs", state: null, lines: [modelRow.note, [momentNode(modelRow.started), ", ", momentNode(modelRow.closed)], modelRow.word?.trim().split("\n")[0]] }); }
	return tileNode({ icon: SET_ICON[indexItem.set] || "record", group: pathParts.length > 2 && !indexItem.key.startsWith("also/") ? pathParts[0] : null, ...modelRow.noteKey && { lines: [el("span", { "data-t": modelRow.noteKey })] } });
}

/* ---- one session, one task ---- */
function showSession(sessionId) {
	if (!rowOf(`sessions/${sessionId}`)) { return stateScreens.unknown(); }
	hubState.openWindows.includes(sessionId) || hubState.openWindows.push(sessionId);
	const isListed = Boolean(hubModel.get("sessions", sessionId));
	isListed && hubRig.openSession(sessionId).catch((openError) => openBox({ title: "refused", icon: "warn", extra: el("p", null, openError.detail ?? openError.message) }));
	enterScreen("session", (screenParts) => {
		screenParts.recordId = sessionId; screenParts.shownSet = "sessions";
		screenParts.titleText = el("b"); screenParts.stateMark = el("i", { class: "state" });
		screenParts.headBar.append(screenParts.titleText, screenParts.stateMark); screenParts.sideBar.append(findButton(), buttonNode("minimise", "minimise"), buttonNode("close", "close-window", { argument: sessionId }), menuButton());
		screenParts.whoList = el("div", { class: "chips" }); screenParts.stepList = el("ul", { class: "steps" }); screenParts.saidList = el("div", { class: "view" });
		screenParts.unreadCard = el("div", { class: "card" }, el("p", { "data-t": "s-searching" }));
		screenParts.stepCard = el("div", { class: "card" }, el("h2", { "data-t": "checklist", "data-i": "task" }), screenParts.stepList, el("p", { "data-t": "s-no-steps" }));
		screenParts.saidCard = el("div", { class: "card" }, el("h2", { "data-t": "transcript", "data-i": "message" }), screenParts.saidList, el("p", { "data-t": "s-no-said" }));
		screenParts.launchCard = el("div", { class: "card" }, el("p", { "data-t": "s-unstarted" }), el("p", null, momentNode(rowOf(`sessions/${sessionId}`).started)));
		screenParts.whoCard = el("div", { class: "card" }, el("h2", { "data-t": "participants", "data-i": "person" }), screenParts.whoList);
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, screenParts.launchCard, screenParts.whoCard, screenParts.unreadCard, screenParts.stepCard, screenParts.saidCard)));
		if (isListed && mayCall("execute-action:message")) { screenParts.mainBody.append(el("div", { class: "sayline" }, el("field-box", null, el("input", { name: "say", type: "text", autocomplete: "off", "aria-label": "message", "mlt-enter-click": "never", "mlt-enter": "say" })), buttonNode("send", "say", { look: "command send" }))); }
	});
	const sayInput = currentScreen.screen.querySelector("[name=say]");
	if (sayInput && hubState.unsentLines.has(sessionId)) { sayInput.value = hubState.unsentLines.get(sessionId); }
	hubState.unsentLines.delete(sessionId);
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
		screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" }, el("div", { class: "card" }, el("p", { class: "address" }, noteNodes(documentRow.note)), markdownBlock(documentRow.text ?? documentRow.note)))));
	});
	hubState.showAgain = showIndex;
	hubState.pickedPath = rowPath;
	resetPane();
}
/** The pictures of a document, one after another while it is on screen. One that does not come stays as its name, with the reason beside it. */
async function showPictures(documentScreen, sourceName, documentId) {
	for (const nameNode of documentScreen.mainBody.querySelectorAll(".picture-name")) {
		if (!documentScreen.screen.isConnected) { return; }
		const pictureAddress = await hubRig.readPicture(sourceName, documentId, nameNode.title).catch((readError) => { nameNode.title = readError.detail ?? readError.message; });
		pictureAddress && nameNode.replaceWith(valueNode({ address: pictureAddress, text: nameNode.textContent }, { kind: "image" }));
	}
}
/** A document of another system, with what that system knows of it and what was said there. */
async function showOutside(rowPath, siteLink = rowOf(rowPath).link, isLinked = false) {
	// the id of a page may be its space and its title
	const [, sourceName, documentId] = rowPath.match(/^([^/]+)\/(.+)$/), readData = await hubRig.readOutside(sourceName, documentId).catch((readError) => { throw Object.assign(readError, { siteLink }); });
	const documentScreen = enterScreen("document", (screenParts) => {
		screenParts.shownSet = sourceName;
		screenParts.headBar.append(el("b", null, readData.name));
		screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
		screenParts.mainBody.append(el("div", { class: "fill -ui-scrollable" }, el("div", { class: "view" },
			el("div", { class: "card" }, el("p", { class: "address" }, linkNode(siteLink, siteLink)),
				el("div", { class: "chips" }, ...[readData.kind, readData.state, readData.person].filter(Boolean).map((factText) => el("span", { class: "chip" }, factText)), readData.version && el("span", { class: "chip" }, el("span", { "data-t": "version" }), ` ${readData.version}`), readData.since && momentNode(readData.since)),
				markdownBlock(readData.text), readData.isCut && el("p", { "data-t": "s-cut" })),
			readData.said.length > 0 && el("div", { class: "card" }, el("h2", { "data-t": "comments", "data-i": "message" }), ...readData.said.map(saidNode), readData.isSaidCut && el("p", { "data-t": "s-said-cut" })))));
	}, isLinked ? trailOn() : []);
	hubState.showAgain = showIndex;
	hubState.pickedPath = rowOf(rowPath) ? rowPath : null;
	resetPane();
	// nobody waits for them: the text is there already
	mayCall("outside-picture") && showPictures(documentScreen, sourceName, readData.id);
}
/** A page of another site in a window of the Hub. Minimised, it stays as it is, and the frame cannot lead the Hub away. */
function showFrame(siteAddress, siteName, isLinked = false) {
	hubState.openFrames.has(siteAddress) || hubState.openFrames.set(siteAddress, new Screen("frame", (screenParts) => {
		screenParts.isKept = true;
		screenParts.siteName = siteName;
		screenParts.headBar.append(el("b", null, siteName));
		screenParts.sideBar.append(buttonNode("open-tab", "open-beside", { argument: siteAddress }), buttonNode("minimise", "minimise"), buttonNode("close", "close-frame", { argument: siteAddress }), menuButton());
		screenParts.mainBody.append(el("iframe", { class: "fill", src: siteAddress, title: siteName, referrerpolicy: "no-referrer", sandbox: "allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads" }));
	}));
	takeScreen(hubState.openFrames.get(siteAddress), isLinked ? trailOn() : []);
	hubState.showAgain = showIndex;
	hubState.pickedPath = null;
	resetPane();
	// a window kept in the page comes back with no change the steps of Back would see
	backSteps.update();
}
const dropFrames = () => { hubState.openFrames.forEach((frameScreen) => frameScreen.release()); hubState.openFrames.clear(); };
async function showItem(itemId) {
	const openedItem = await hubRig.openItem(itemId), boardItem = hubModel.get("board", itemId);
	enterScreen("document", (screenParts) => {
		screenParts.shownSet = "board";
		screenParts.headBar.append(el("b", null, boardItem?.name ?? itemId));
		screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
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
		screenParts.headBar.append(screenParts.titleText, screenParts.stateMark); screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
		Object.assign(screenParts, createLog("log fill"));
		screenParts.mainBody.append(el("div", { class: "view fill" }, el("div", { class: "card" }, el("h2", { "data-t": "output", "data-i": "line" }), screenParts.logView)));
	});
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
		return buttonNode("menu", "part-row", { argument: rowPath });
	},
	itemNode(menuItem, itemPath) {
		hubState.openPart.entries.set(itemPath, menuItem);
		return namedButton(menuItem.name, "part-item", { icon: menuItem.icon ?? "more", arg: itemPath });
	},
	/** Each page that is read has paths of its own, so its buttons are told from those of the answer around it. */
	async readBlocks(callName, callValues) {
		const readPart = hubState.openPart, readNumber = readPart.readCount = (readPart.readCount ?? 0) + 1;
		const pageBlocks = await callBlocks(readPart.id, callName, callValues).catch((readError) => { throw new Error(readError.detail ?? readError.message); });
		return readPart === hubState.openPart ? pageBlocks.map((pageBlock, blockIndex) => blockNode(pageBlock, `page-${readNumber}/${blockIndex}`, PART_TOOLS)) : [];
	},
	/** Its values go to a call of the part. Without fields of its own it takes those the call is described with. */
	formNode: (partBlock) => {
		const partForm = new Form({ id: `part-${hubState.openPart.id}-${partBlock.call}`, fields: partBlock.fields ?? hubModel.get("actions", `${hubState.openPart.id}:${partBlock.call}`)?.fields, commands: [{ name: "run", label: partBlock.command, icon: partBlock.icon ?? buttonIcon("run"), isDanger: partBlock.isDanger, word: partBlock.word, plan: partBlock.plan }] },
			{ templates: hubTemplates, controls: formControls, blocks: blocksOfPart(hubState.openPart.id), plan: planOfPart(partBlock.values), send: (_, formValues) => callPart(partBlock.call, { ...partBlock.values, ...formValues }, partBlock.command ?? partBlock.name) });
		keptForms.set(partForm.node, partForm);
		return partForm.node;
	}
};
/** A plan, a block among the fields of a form, an answer on the command line and a place on the dashboard are there to be read: a menu, a button or a form in it is not drawn. */
const PLAN_TOOLS = { menuNode: () => null, itemNode: () => null, formNode: () => null };
/** What a call of a part answers to be shown. An answer of a line for the log alone has nothing, and blocks that are no list are a fault. */
const callBlocks = async (partId, callName, callValues = {}) => [...(await hubRig.callPart(partId, callName, callValues)).blocks ?? []];
const readCall = async (partId, callName, callValues) => (await callBlocks(partId, callName, callValues)).map((readBlock, blockIndex) => blockNode(readBlock, `read/${blockIndex}`, PLAN_TOOLS));
const planOfPart = (keptArguments) => (planName, formValues) => readCall(hubState.openPart.id, planName, { ...keptArguments, ...formValues });
/** What a block among the fields of a form of a part shows: the block it holds, or what the call of the part answers that its `address` names. */
const blocksOfPart = (partId) => (fieldData) => fieldData.address ? readCall(partId, fieldData.address, fieldData.values ?? {}) : blockNode(fieldData.block, "read", PLAN_TOOLS);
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
	if (placeNames.includes("inbox") && mayCall("dispatch-read") && hubModel.all("questions").some((questionRow) => questionRow.item)) {
		const askedLoad = {};
		hubState.broughtLoads.set("held", askedLoad);
		hubRig.board("blocked", "").then(({ rows: boardRows }) => {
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
			const partAnswer = await hubRig.callPart(offeredPart.id, offeredPart[placeName], {});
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
	const wantedRole = hubState.roleId, foundParts = await hubRig.parts();
	if (wantedRole !== hubState.roleId) { return; }
	hubState.partList = foundParts; hubState.loadFaults.delete("parts");
	// every call a project describes is an operation of the Hub, so the lists, the form, the address and the command line know it
	hubModel.fill("actions", [...hubModel.all("actions").filter((actionRow) => !actionRow.part), ...foundParts.flatMap((offeredPart) => (offeredPart.described ?? []).map((callData) => ({ id: `${offeredPart.id}:${callData.call}`, path: `/${offeredPart.id}/${callData.call}`, name: callData.purpose, note: offeredPart.name, group: offeredPart.name, fields: callData.fields, part: offeredPart.id, call: callData.call })))]);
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
/** A call of a part ended with nothing to show: what stands stays, and a list that a part fills is read again. */
function sayDone(doneName) {
	hubPlane.say(el("b", null, doneName), el("span", { "data-t": "s-done" }));
	currentScreen?.name === "index" && loadBrought(MODE_PLACES[hubState.indexMode] ?? []);
}
/** An act in the open part, by the name it was pressed by: shows what it answers. */
async function callPart(callName, callValues, actName) {
	const askedPart = hubState.openPart, answeredBlocks = await callBlocks(askedPart.id, callName, callValues);
	return answeredBlocks.length ? showAnswer(askedPart, answeredBlocks) : sayDone(actName);
}
/** An answer for a part that was left meanwhile is dropped. A first page with no blocks says that nothing is here. */
function showAnswer(askedPart, answeredBlocks) {
	const { partScreen } = askedPart;
	if (hubState.openPart !== askedPart || !partScreen.screen.isConnected) { return; }
	askedPart.entries.clear();
	// the keyboard goes on from the same field of the same form, which the answer brings anew
	const heldNode = document.activeElement, heldForm = heldNode.form?.dataset.form, heldPlace = heldForm && [...heldNode.form.elements].indexOf(heldNode);
	replaceChildren(partScreen.partView, ...answeredBlocks.map((partBlock, blockIndex) => el("div", { class: "card" }, blockNode(partBlock, blockIndex, PART_TOOLS))), !answeredBlocks.length && askedPart.start !== "" && el("div", { class: "card" }, el("p", { "data-t": "s-empty" })));
	currentScreen === partScreen && resetPane();
	heldForm && partScreen.partView.querySelector(`form[data-form="${CSS.escape(heldForm)}"]`)?.elements[heldPlace]?.focus();
}
/** What the person may ask for in the open part, below its blocks. */
function showFeatures() {
	const shownFeatures = (hubState.openPart.features ?? []).filter((partFeature) => partFeature.state === "shown");
	replaceChildren(currentScreen.askView, shownFeatures.length > 0 && el("div", { class: "card" }, el("h2", { "data-t": "s-features-shown" }), ...shownFeatures.map((partFeature) => el("div", { class: "feature" }, el("b", null, partFeature.title), partFeature.purpose && el("p", null, partFeature.purpose),
		partFeature.asked ? el("p", { "data-t": `s-feature-${partFeature.asked}` }) : mayCall("feature-request") && buttonNode("ask-access", "ask-feature", { argument: partFeature.id })))));
}
/** Opens a part with its first call, or with the blocks of a call that has answered already. */
async function showPart(partId, answeredBlocks) {
	const openedPart = hubState.partList.find((offeredPart) => offeredPart.id === partId);
	if (!openedPart) { return showIndex(); }
	hubState.openPart = { ...openedPart, entries: new Map() }; hubState.pickedPath = null;
	hubState.openPart.partScreen = enterScreen("part", (screenParts) => {
		screenParts.headBar.append(el("b", null, openedPart.name));
		screenParts.sideBar.append(findButton(), buttonNode("reload", "open-part", { argument: partId }), buttonNode("close", "back-to-index"), menuButton());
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
		const askedPart = hubState.openPart;
		showAnswer(askedPart, await callBlocks(partId, openedPart.start));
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
const permittedActions = () => hubModel.all("actions").filter((actionRow) => !isHidden("actions") || actionRow.part);
const typedLines = () => JSON.parse(keptValues.get("typed", "[]"));
/** The control of the kind reads the text, so a line takes what the form takes. */
function readByControl(valueText, fieldSpec) {
	const lineControl = FIELD_KINDS[fieldSpec.kind](fieldSpec);
	lineControl.write(valueText);
	return lineControl.fault() ? undefined : lineControl.read() ?? undefined;
}
/** How the text of a line becomes the value of a field, by its kind. A text that is no such value gives undefined. */
const LINE_KINDS = {
	number: { hint: "a number", read: (valueText) => (Number.isFinite(Number(valueText)) ? Number(valueText) : undefined) },
	flag: { hint: "yes or no", read: (valueText) => ({ yes: true, no: false })[valueText] },
	moment: { hint: "a date and a time, as 2026-05-04T09:30", read: (valueText) => (Number.isNaN(Date.parse(valueText)) ? undefined : new Date(valueText).toISOString()) },
	day: { hint: "a date, as 2026-05-04", read: readByControl },
	clock: { hint: "a time, as 09:30", read: readByControl },
	mail: { hint: "a mail address", read: readByControl },
	phone: { hint: "a phone number", read: readByControl },
	several: { read: (valueText) => valueText.split(",") }
};
const isNeeded = (fieldSpec) => fieldSpec.required && fieldSpec.value === undefined;
const openOptions = (fieldSpec) => fieldSpec.options?.filter((optionData) => !optionData.refusal).map(optionId);
/** A menu below a result raises commands of the Hub. */
const LINE_TOOLS = { itemNode: (menuItem) => namedButton(menuItem.name, menuItem.command, { icon: "more", arg: menuItem.argument }) };
/** A text of Markdown, as the documents, the items and the messages of the team are written. */
const markdownBlock = (markdownText) => blockNode({ kind: "markdown", text: markdownText }, 0, {});
/** What one person said, and when. */
const saidNode = ({ member: saidBy, since: saidTime, text: saidText }) => el("div", { class: "said" }, el("small", null, saidBy, ...(saidTime ? [", ", momentNode(saidTime)] : [])), markdownBlock(saidText));
function showCommandLine() {
	enterScreen("lines", (screenParts) => {
		setText(screenParts.headBar.appendChild(el("b", { "data-t": "command-line" })), "");
		screenParts.sideBar.append(findButton(), buttonNode("close", "back-to-index"), menuButton());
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
		screenParts.mainBody.append(screenParts.logView, el("div", { class: "sayline" }, el("field-box", null, screenParts.lineInput), buttonNode("run", "type-line", { look: "command send" })), el("datalist", { id: "line-paths" }, ...["help", "clear", ...permittedActions().map((actionRow) => actionRow.path)].map((pathText) => el("option", { value: pathText }))));
	});
	hubState.showAgain = showCommandLine;
	resetPane();
	currentScreen.lineInput.focus();
}
async function typeLine(typedText) {
	addLine({ kind: "typed", who: signedPerson.name, text: typedText });
	keptValues.set("typed", JSON.stringify([typedText, ...typedLines().filter((oldLine) => oldLine !== typedText)].slice(0, TYPED_KEPT)));
	const [actionPath, ...valueWords] = typedText.match(/(?:[^\s"]|"[^"]*"?)+/g).map((lineWord) => lineWord.replaceAll("\"", ""));
	if (actionPath === "help") { return addLine({ kind: "table", rows: permittedActions().map((actionRow) => [actionRow.path, actionRow.name, actionRow.fields.map((fieldSpec) => (isNeeded(fieldSpec) && !fieldSpec.when ? `${fieldSpec.name}=` : `[${fieldSpec.name}=]`)).join(" ")]) }); }
	const calledAction = permittedActions().find((actionRow) => actionRow.path === actionPath);
	if (!calledAction) { return addLine({ kind: "text", level: "error", text: `${actionPath}: there is no such action. Type help for the list.` }); }
	const givenValues = Object.fromEntries(valueWords.map((valueWord) => { const [fieldName, ...valueParts] = valueWord.split("="); return [fieldName, valueParts.join("=")]; }));
	const lineFields = [], lineValues = {}, nextFields = [...calledAction.fields];
	while (nextFields.length) {
		const fieldSpec = nextFields.shift(), valueText = givenValues[fieldSpec.name];
		// a flag that is not given is no
		if (fieldSpec.when && !fieldSpec.when.is.includes(lineValues[fieldSpec.when.field] ?? false)) { continue; }
		lineFields.push(fieldSpec);
		if (valueText || fieldSpec.value !== undefined) { lineValues[fieldSpec.name] = !valueText ? fieldSpec.value : LINE_KINDS[fieldSpec.kind] ? LINE_KINDS[fieldSpec.kind].read(valueText, fieldSpec) : valueText; }
		// the fields of the chosen option come right after its choice, as in the form
		nextFields.unshift(...(fieldSpec.options?.find((optionData) => optionId(optionData) === String(lineValues[fieldSpec.name]))?.fields ?? []));
	}
	const missingFields = lineFields.filter((fieldSpec) => isNeeded(fieldSpec) && !givenValues[fieldSpec.name]);
	const strayNames = Object.keys(givenValues).filter((fieldName) => !lineFields.some((fieldSpec) => fieldSpec.name === fieldName));
	const wrongFields = lineFields.filter((fieldSpec) => givenValues[fieldSpec.name] && (lineValues[fieldSpec.name] === undefined || (fieldSpec.options && ![lineValues[fieldSpec.name]].flat().every((chosenOption) => openOptions(fieldSpec).includes(chosenOption)))));
	if (missingFields.length || strayNames.length || wrongFields.length) {
		return addLine({ kind: "text", level: "warn", text: [...missingFields.map((fieldSpec) => `${fieldSpec.name}= is needed${fieldSpec.options ? `: ${openOptions(fieldSpec).join(", ")}` : ""}`), ...wrongFields.map((fieldSpec) => `${fieldSpec.name}= takes ${fieldSpec.options ? openOptions(fieldSpec).join(", ") : LINE_KINDS[fieldSpec.kind].hint}`), ...strayNames.map((fieldName) => `${fieldName}= is not known here`)].join("\n") });
	}
	if (calledAction.part) {
		try {
			const answeredBlocks = await callBlocks(calledAction.part, calledAction.call, lineValues);
			return addLine(answeredBlocks.length ? { kind: "answer", blocks: answeredBlocks } : { kind: "text", text: `${calledAction.name}: done` });
		} catch (callError) {
			return addLine({ kind: "text", level: "error", text: [...Object.entries(callError.fields ?? {}).map(([fieldName, fieldReason]) => `${fieldName}= ${fieldReason}`), callError.detail ?? callError.message].join("\n") });
		}
	}
	const taskId = startTask(calledAction.id, `by ${signedPerson.name}, command line`);
	addLine({ kind: "text", text: `${calledAction.name}: ${hubModel.get("tasks", taskId).state === "queued" ? "waits in the line" : "started"} ${calledAction.line}` });
	addLine({ kind: "menu", items: [{ name: "Open the task", command: "open", argument: `tasks/${taskId}` }, { name: "Run it again", command: "ask-run", argument: calledAction.id }] });
}

/* ---- drawing: every change of the model or of the choice ends here ---- */
function drawAll() {
	const shownScreen = currentScreen;
	// the setup is of the whole rig: in the role of one project it closes
	if (shownScreen?.name === "setup" && !mayCall("person-read")) { return showIndex(); }
	if (isHidden(shownScreen?.shownSet)) { return showIndex(); }
	if (shownScreen?.name === "index") {
		shownScreen.clearButton.hidden = !hubState.findText && !hubState.findKind;
		drawList(shownScreen.modeList, [...INDEX_MODES.filter((modeName) => !isHidden(modeName)), ...(MORE_MODES.includes(hubState.indexMode) ? [hubState.indexMode] : [])].map((modeName) => ({ key: modeName, stamp: String(modeName === hubState.indexMode) })), ({ key: modeName }) => buttonNode(modeName, "mode", { argument: modeName, isPressed: modeName === hubState.indexMode }));
		if (shownScreen.shownMode !== hubState.indexMode) {
			shownScreen.shownMode = hubState.indexMode;
			shownScreen.modeList.querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
			(hubState.indexMode === "stuck" || hubState.indexMode === "groups" && !isHidden("stuck")) && loadStuck();
			hubState.indexMode === "runs" && (hubState.runState === "closed" ? loadClosed : loadRuns)();
			hubState.indexMode === "asks" && loadAsks();
		}
		drawList(shownScreen.itemList, indexItems(), buildItem);
	}
	if (shownScreen?.name === "session" || shownScreen?.name === "task") {
		const modelRow = rowOf(`${shownScreen.name}s/${shownScreen.recordId}`);
		if (modelRow) {
			setText(shownScreen.titleText, modelRow.name); shownScreen.stateMark.dataset.state = modelRow.state;
			if (shownScreen.name === "session") {
				const { steps: stepRows = [], said: saidRows = [] } = modelRow;
				const isUnstarted = modelRow.state === "starting" && Boolean(modelRow.said) && !saidRows.length && !stepRows.length;
				shownScreen.launchCard.hidden = !isUnstarted; shownScreen.whoCard.hidden = isUnstarted && !modelRow.member;
				shownScreen.unreadCard.hidden = !modelRow.isUnread; shownScreen.stepCard.hidden = !modelRow.steps || isUnstarted; shownScreen.saidCard.hidden = !modelRow.said || isUnstarted;
				shownScreen.stepCard.lastChild.hidden = stepRows.length > 0; shownScreen.saidCard.lastChild.hidden = saidRows.length > 0;
				drawList(shownScreen.whoList, [...(modelRow.member || "").split(", ").filter(Boolean), ...(saidRows.some(([personName]) => personName === "Rig owner") ? ["Rig owner"] : [])].map((personName) => ({ key: personName, stamp: personName })), (listItem) => el("span", { class: "chip" }, listItem.key));
				drawList(shownScreen.stepList, stepRows.map(([stepState, stepText], stepIndex) => ({ key: stepIndex, stamp: stepState, shownText: stepText })), (listItem) => el("li", { class: listItem.stamp, "data-i": listItem.stamp === "done" ? "check" : listItem.stamp === "now" ? "run" : "remove" }, listItem.shownText));
				drawList(shownScreen.saidList, saidRows.map(([saidBy, saidText, saidTime], saidIndex) => ({ key: saidIndex, stamp: "", member: saidBy, text: saidText, since: saidTime })), saidNode);
			} else {
				drawList(shownScreen.logView, [...(modelRow.logStart ? [{ key: "cut", stamp: "" }] : []), ...modelRow.log.map((logText, logIndex) => ({ key: (modelRow.logStart ?? 0) + logIndex, stamp: logText }))], (listItem) => listItem.key === "cut" ? el("p", { "data-t": "s-cut-start" }) : el("div", null, listItem.stamp));
				shownScreen.showEnd();
			}
		}
	}
	if (shownScreen?.name === "lines" && shownScreen.logView) {
		drawList(shownScreen.logView, hubModel.all("lines").filter((lineRow) => lineRow.at > (shownScreen.shownFrom || "")).sort((oneLine, otherLine) => (oneLine.at < otherLine.at ? -1 : 1)).slice(-LOG_KEPT).map((lineRow) => ({ key: lineRow.id, stamp: "", lineRow })), ({ lineRow }) => lineRow.kind === "typed" ? el("div", { class: "typed" }, el("small", null, `${lineRow.who} `, el("time", { datetime: lineRow.at, title: lineRow.at }, new Date(lineRow.at).toLocaleTimeString(document.documentElement.lang))), el("b", null, lineRow.text)) : lineRow.kind === "answer" ? el("div", { class: "answer" }, ...lineRow.blocks.map((answeredBlock, blockIndex) => blockNode(answeredBlock, `${lineRow.id}/${blockIndex}`, PLAN_TOOLS))) : blockNode(lineRow, 0, LINE_TOOLS));
		shownScreen.showEnd();
	}
	// the role asked for stands in the head until the server answers. `""` is a role, so only `null` is none
	const roleRow = hubState.askedRole === null ? roleNow() : hubState.roleList.find((listedRole) => listedRole.id === hubState.askedRole);
	hubState.askedRole === null ? roleChip.removeAttribute("aria-busy") : roleChip.setAttribute("aria-busy", "true");
	roleChip.hidden = !roleRow || !WORK_SCREENS.includes(shownScreen?.name);
	roleChip.disabled = hubState.roleList.length === 1;
	if (roleRow) {
		const chipNodes = [isKeywordRole(roleRow) ? el("b", null, roleRow.title) : el("b", { "data-t": roleRow.tier }), placeOf(roleRow) && el("small", null, roleRow.title)].filter(Boolean);
		// left as it is where nothing changed, so that a press under way is not lost
		roleChip.innerHTML === chipNodes.map((chipNode) => chipNode.outerHTML).join("") || replaceChildren(roleChip, ...chipNodes);
	}
	paneMenus.draw();
}

/** What a product is and how its work stands. It is asked when its menu is first drawn, and anew when a person opens it. */
function productCard(groupId) {
	const askedCards = hubState.productCards;
	if (!askedCards.has(groupId)) {
		askedCards.set(groupId, { isAsked: true });
		hubRig.send("product-read", { group: groupId }).catch(() => ({ isRefused: true })).then((foundCard) => {
			askedCards.set(groupId, foundCard);
			// an answer for a role left meanwhile is dropped
			askedCards === hubState.productCards && drawAll();
		});
	}
	return askedCards.get(groupId);
}

/* ---- the menu pane: menus as data, drawn by the library ---- */
const paneMenus = new MenuStack(hubPlane.contextBody, { openKeys: JSON.parse(keptValues.get("open", "[]")), keepOpen: (openKeys) => keptValues.set("open", JSON.stringify(openKeys)) });
const closePane = () => hubPlane.context.classList.remove("-lt-open");
const openPane = () => hubPlane.context.classList.add("-lt-open");
/** Back to the stack, with no card over it. */
const resetPane = () => paneMenus.show(menusShown);
/** `lookedId` names the person or the role whose Hub an admin looks at in this window, and is empty in the own one. */
let signedPerson = { id: "me", name: "", note: "", lookedId: "", lists: [], offers: [] };
const aboutBlock = (iconName, modelRow, nameKey) => modelRow ? itemNode({ icon: iconName, ...itemParts(modelRow, nameKey) }) : null;
const rowOf = (rowPath) => { const [setName, rowId] = (rowPath || "/").split("/"); return isHidden(setName) ? undefined : hubModel.get(setName, rowId) ?? (setName === "sessions" ? hubModel.get("opened", rowId) : undefined); };
/** An entry: its word, the command it raises, and what else it says. */
const menuEntry = (entryId, commandName = entryId, entryOptions = {}) => ({ id: entryId, command: commandName, isAsking: commandName.startsWith("ask-"), ...entryOptions });
const dataEntry = (labelText, commandName, iconName, entryArgument, entryOptions = {}) => ({ id: commandName, command: commandName, icon: iconName, label: labelText, argument: entryArgument, ...entryOptions });
const menuBranch = (branchId, listEntries, branchOptions = {}) => ({ id: branchId, entries: listEntries, ...branchOptions });
/** The edges of a node of the directory: each leads to the next node. Where the card is not itself their record, `sourceId` names it. */
/** What is known of a thing, a name and its value. With nothing known there is no such fact. */
const factOf = (factId, factValue, isLong = false) => factValue ? { id: factId, value: factValue, isLong } : null;
const nodeEdge = (setName, modelRow, iconName) => dataEntry(modelRow.name, "node", iconName, `${setName}/${modelRow.id}`);
const edgeList = (headingId, edgeEntries, sourceId = "") => edgeEntries.length ? [{ id: headingId, isHeading: true }, ...edgeEntries, sourceId && { id: sourceId, isHeading: true }] : [];
/** The edge to the member of a run, where the person sees that member. */
const memberEdges = (memberName) => { const memberRow = rowOf(`people/member:${memberName}`); return memberRow ? edgeList("run-member", [nodeEdge("people", memberRow, "person")]) : []; };
/** The nodes of the parts whose edges lead here. */
const partEdges = (rowPath) => edgeList("from-tools", hubModel.all("nodes").filter((nodeRow) => nodeRow.edges.some((partEdge) => partEdge.path === rowPath)).map((nodeRow) => nodeEdge("nodes", nodeRow, "record")));
const groupEdges = (modelRow, sourceId) => edgeList("belongs", hubModel.all("groups").filter((groupRow) => modelRow?.groups?.includes(groupRow.id)).map((groupRow) => nodeEdge("groups", groupRow, "group")), sourceId);
const languageBranch = () => menuBranch("language", () => [...LANG_NAMES, "browser", "system"].map((langName) => menuEntry(`lang-${langName}`, "lang", { icon: "language", argument: langName, isChosen: keptValues.get("lang", "browser") === langName })));
/** What a person may choose for this browser, or leave as it is set for everyone. */
const choiceBranch = (choiceName, offeredNames, chosenName) => menuBranch(choiceName, () => ["", ...offeredNames].map((offeredName) => menuEntry(`${choiceName}-${offeredName || "common"}`, choiceName, { icon: "settings", argument: offeredName, isChosen: chosenName === offeredName })));
const looksOf = () => { const chosenLook = keptValues.get("look", ""); return choiceBranch("look", offeredLooks(), offeredLooks().includes(chosenLook) ? chosenLook : ""); };
const sidesOf = () => choiceBranch("side", ["left", "right"], keptValues.get("side", ""));
const debugBranch = () => menuBranch("debug", () => [
	menuBranch("show-screen", () => Object.keys(stateScreens).map((screenName) => menuEntry(`show-${screenName}`, "show", { icon: "open", argument: screenName }))),
	menuEntry("login", "login"), menuEntry("clear-cookies", "ask-logout"), menuEntry("clear-caches", "clear-caches")]);
/** A role of the whole rig stands alone, and one of a workspace says which: `client [Remote manager]`. */
const roleNow = () => hubState.roleList.find((roleRow) => roleRow.id === hubState.roleId);
const isKeywordRole = (roleRow) => roleRow.id.startsWith("role:");
const placeOf = (roleRow) => roleRow.title && !isKeywordRole(roleRow) ? ` [${roleRow.title}]` : null;
/** The card of the roles: those of the whole rig, then those of products and the working roles, by title. */
const rolesMenu = () => {
	if (!roleNow()) { return null; }
	const findBox = hubState.roleList.length >= 9 && inputField("role-find", "search", "never", "search");
	findBox && findBox.firstChild.addEventListener("input", (inputEvent) => { hubState.roleFind = inputEvent.target.value; paneMenus.draw(); });
	const wantedText = findBox ? foldText(hubState.roleFind) : "";
	const roleChoice = (entryId, roleRow, entryOptions) => menuEntry(entryId, "role", { argument: roleRow.id, isChosen: roleRow.id === hubState.roleId, ...entryOptions });
	const titledRows = hubState.roleList.filter((roleRow) => roleRow.title && foldText(roleRow.title).includes(wantedText)).sort((oneRole, otherRole) => oneRole.title.localeCompare(otherRole.title));
	return { id: "roles", icon: "person", about: findBox || null, blocks: [
		hubState.roleList.filter((roleRow) => !roleRow.title).map((roleRow) => roleChoice(roleRow.tier, roleRow)),
		...wantedText && !titledRows.length ? [[{ id: "s-empty", isHeading: true }]] : [
			edgeList("roles-products", titledRows.filter((roleRow) => !isKeywordRole(roleRow)).map((roleRow) => roleChoice(roleRow.tier, roleRow, { label: roleRow.title, value: el("span", { "data-t": roleRow.tier }) }))),
			edgeList("roles-keywords", titledRows.filter(isKeywordRole).map((roleRow) => roleChoice("role", roleRow, { label: roleRow.title })))]] };
};
/** What an admin does with an act on another admin: the last word of each counts while it is open, and the asker takes it back. */
const personAskEntries = ({ id: requestId, action: actName, arguments: askedValues, answer: ownAnswer, requestState, isOwn }) => requestState === "open" || requestState === "stuck"
	? [{ id: { "person-drop": "s-wants-drop", "person-keyword": askedValues.id.startsWith("role:") ? "s-wants-role" : "s-wants-keyword", "person-suspend": `s-wants-${askedValues.act}` }[actName] ?? "s-wants-save", isHeading: true }, ownAnswer && { id: `s-said-${ownAnswer}`, isHeading: true }, requestState === "stuck" && { id: "s-person-stuck", isHeading: true },
		mayCall("person-request-answer") && ownAnswer !== "yes" && menuEntry("agree", "ask-person-answer", { argument: `${requestId}/yes` }), mayCall("person-request-answer") && ownAnswer !== "no" && menuEntry("refuse", "ask-person-answer", { argument: `${requestId}/no`, isDanger: true }),
		isOwn && mayCall("person-request-drop") && menuEntry("withdraw-request", "ask-person-withdraw", { argument: requestId, isDanger: true })]
	: [{ id: `s-person-${requestState}`, isHeading: true }, mayCall("person-request-drop") && menuEntry("forget-request", "forget-request", { argument: requestId })];
const modeEntries = (modeNames) => modeNames.filter((modeName) => !isHidden(modeName)).map((modeName) => menuEntry(modeName, "mode", { argument: modeName, value: modeName === "questions" && waitingCount(), isPressed: currentScreen?.name === "index" && modeName === hubState.indexMode }));

/** Whether the screen shows this row now. */
const isOpenNow = (rowPath) => (["session", "task"].includes(currentScreen?.name) ? `${currentScreen.name}s/${currentScreen.recordId}` : currentScreen?.name === "document" ? hubState.pickedPath : null) === rowPath;
/** The entries that open a row, the same in every menu. */
const openBlock = (rowPath) => openEntries({ argument: rowPath, isOpenable: !isOpenNow(rowPath) && (mayCall("outside-read") || !OUTSIDE_SETS.includes(rowPath.split("/")[0]) || isFramed(rowOf(rowPath).link)) && openWay(rowPath) !== null, address: addressOf(rowPath) });

const MENU_MAKERS = {
	"index-mode": () => ({ blocks: [
		edgeList("windows", [...hubState.openWindows.map((sessionId) => rowOf(`sessions/${sessionId}`)).filter(Boolean).map((sessionRow) => dataEntry(sessionRow.name, "open", "session", `sessions/${sessionRow.id}`)),
			...[...hubState.openFrames].map(([siteAddress, frameScreen]) => dataEntry(frameScreen.siteName, "open-frame", "link", siteAddress, { isPressed: currentScreen === frameScreen }))]),
		[...modeEntries(INDEX_MODES), menuBranch("more-lists", () => modeEntries(MORE_MODES))],
		edgeList("parts", hubState.partList.map((offeredPart) => dataEntry(offeredPart.name, "open-part", offeredPart.icon, offeredPart.id, { isPressed: currentScreen?.name === "part" && hubState.openPart?.id === offeredPart.id }))),
		[menuEntry("command-line", "command-line"), mayCall("execute-action:launch") && menuEntry("launch", "ask-launch"), mayCall("dispatch-ask") && menuEntry("give-work", "ask-give-work"), mayCall("question-ask") && menuEntry("ask-team", "ask-team"), mayCall("person-save") && menuEntry("add-person", "ask-person"), mayCall("create-group") && menuEntry("create-group", "ask-create-group")]] }),
	/** What concerns the rig as a whole. Its lists are those of the index, gathered for the owner. */
	"this-rig": () => ({ blocks: [[!hubRig.isLive && menuEntry("hub-setup", "hub-setup", { isPressed: currentScreen?.name === "setup" }), !isHidden("actions") && menuEntry("operations", "mode", { argument: "actions" }), !isHidden("people") && menuEntry("administration", "mode", { argument: "people" }), mayCall("access-holders") && menuEntry("who-has-what", "who-has-what"), mayCall("project-read") && menuEntry("foreign-projects", "foreign-projects"), !isHidden("config") && menuEntry("configuration", "mode", { argument: "config" }), !isHidden("consoles") && menuEntry("rig-consoles", "mode", { argument: "consoles" })]] }),
	status: () => ({ blocks: [[languageBranch(), looksOf(), sidesOf(), debugBranch(), menuEntry("reset", "ask-reset")]] }),
	session: (rowPath) => {
		const sessionRow = rowOf(rowPath), isListed = Boolean(hubModel.get("sessions", rowPath.split("/")[1])), isLiveSession = isListed && sessionRow.state !== "closed";
		return { about: aboutBlock("session", sessionRow), facts: [factOf("run-started", sessionRow && !isListed && sessionRow.started && momentNode(sessionRow.started))], blocks: [
			[...(isOpenNow(rowPath) ? [menuEntry("minimise", "minimise"), menuEntry("close", "close-window", { argument: rowPath.split("/")[1] })] : []), ...openBlock(rowPath)],
			isLiveSession ? [mayCall("execute-action:message") && menuEntry("message", "ask-message", { argument: sessionRow.id }), mayCall("execute-action:pause") && menuEntry("pause", "set-state", { argument: `${sessionRow.id}/pause`, refusal: sessionRow.pause && el("span", { "data-t": `s-pause-${sessionRow.pause}` }) }), sessionRow.pause && mayCall("execute-action:resume") && menuEntry("resume", "set-state", { argument: `${sessionRow.id}/resume` }), mayCall("execute-action:stop") && menuEntry("stop", "ask-stop", { argument: rowPath, isDanger: true })] : [],
			groupEdges(sessionRow), partEdges(rowPath),
			[isListed && mayCall("link-device") && menuEntry("add-to-group", "ask-choose-group", { argument: sessionRow?.id }), isListed && mayCall("unlink-device") && menuEntry("unlink", "ask-unlink", { argument: sessionRow?.id })]] };
	},
	question: (rowPath) => {
		const questionRow = rowOf(rowPath), sessionRow = questionRow?.device && rowOf(`sessions/${questionRow.device}`);
		const answerEntries = questionRow?.part ? openBlock(rowPath) : questionRow?.kind === "access" ? [{ id: "s-wants-access", isHeading: true }, mayCall("person-save") && menuEntry("add-person", "ask-person-asked", { argument: questionRow.id }), mayCall("access-request-drop") && menuEntry("dismiss", "ask-dismiss", { argument: questionRow.id, isDanger: true })] : questionRow?.kind === "feature-request" ? [{ id: "s-wants-feature", isHeading: true }, mayCall("person-keyword") && questionRow.person !== questionRow.account && menuEntry("give-feature", "ask-give-feature", { argument: questionRow.id }), mayCall("feature-request-drop") && menuEntry("dismiss", "ask-dismiss", { argument: questionRow.id, isDanger: true })] : questionRow?.kind === "person-request" ? personAskEntries(questionRow) : questionRow?.kind === "project" ? [{ id: questionRow.noteKey, isHeading: true }, menuEntry("look-project", "ask-project", { argument: questionRow.name }), questionRow.noteKey === "s-project-changed" && mayCall("project-drop") && menuEntry("drop-approval", "ask-drop-approval", { argument: questionRow.name, isDanger: true })] : questionRow?.id.startsWith("review:") ? [{ id: "s-waits-verdict", isHeading: true }] : !questionRow || !mayCall("question-answer") ? [] : hubRig.isLive ? [menuEntry("answer", "ask-answer", { argument: questionRow?.id })] : questionRow.kind === "permission" ? [menuEntry("allow", "answer", { argument: questionRow.id }), menuEntry("deny", "answer", { argument: questionRow.id, isDanger: true })] : [...questionRow.options.map((optionText, optionIndex) => ({ ...dataEntry(optionText, "answer", "check", questionRow.id), id: `option-${optionIndex}` })), menuEntry("answer", "ask-answer", { argument: questionRow.id })];
		return { about: aboutBlock("question", questionRow), facts: [factOf("", questionRow?.text, true), factOf("waits-since", questionRow?.since && valueNode(questionRow.asked || questionRow.since, { kind: "moment" }))], blocks: [edgeList("holds-up", [sessionRow && nodeEdge("sessions", sessionRow, "session"), ...(hubState.heldItems.get(questionRow?.item) ?? []).map((boardItem) => ({ id: `held-${boardItem.id}`, isHeading: true, label: boardItem.name }))].filter(Boolean)), answerEntries] };
	},
	action: (rowPath) => { const actionRow = rowOf(rowPath); return { about: aboutBlock("action", actionRow), facts: [factOf("", actionRow?.path, true)], blocks: [[actionRow && menuEntry("run", "ask-run", { argument: actionRow.id })]] }; },
	task: (rowPath) => {
		const taskRow = rowOf(rowPath), isGoing = taskRow && ["running", "queued"].includes(taskRow.state), taskAction = taskRow?.action && !isHidden("actions") && hubModel.get("actions", taskRow.action);
		return { about: aboutBlock("task", taskRow), blocks: [[...openBlock(rowPath), isGoing && mayCall("task-stop") && menuEntry("stop", "ask-stop", { argument: rowPath, isDanger: true }), taskAction && !isGoing && menuEntry("run-again", "ask-run", { argument: taskRow.action })]] };
	},
	person: (rowPath) => {
		const personRow = rowOf(rowPath);
		return { about: aboutBlock("person", personRow), blocks: [groupEdges(personRow, personRow?.role === "member" ? "source-member" : "source-contact"),
			edgeList("works-on", hubModel.all("sessions").filter((sessionRow) => personRow && (sessionRow.members || sessionRow.member || "").split(", ").includes(personRow.name)).map((sessionRow) => nodeEdge("sessions", sessionRow, "session")), "source-session"), partEdges(rowPath),
			[...(personRow && personRow.role !== "member" ? [mayCall("person-access") && mayCall("person-read") && menuEntry("person-access", "show-access", { argument: personRow.id }), mayCall("look-at") && personRow.offers?.includes("look-at") && menuEntry("look-as", "ask-look", { argument: personRow.id }), mayCall("person-save") && menuEntry("change-person", "ask-person", { argument: personRow.id }), mayCall("person-suspend") && (personRow.state ? menuEntry("admit-person", "ask-person-suspend", { argument: `${personRow.id}/admit` }) : personRow.id !== signedPerson.account && menuEntry("suspend-person", "ask-person-suspend", { argument: `${personRow.id}/suspend`, isDanger: true })), mayCall("person-drop") && menuEntry("remove-person", "ask-person-drop", { argument: personRow.id, isDanger: true })] : []), mayCall("group-invite-member") && menuEntry("add-to-group", "soon"), mayCall("drop-membership") && menuEntry("drop-member", "soon", { isDanger: true })]] };
	},
	item: (rowPath) => {
		const boardItem = rowOf(rowPath), itemOwner = boardItem && hubModel.all("people").find((personRow) => personRow.name === boardItem.owner), itemReviewer = boardItem?.reviewBy && hubModel.all("people").find((personRow) => personRow.name === boardItem.reviewBy), itemBlocker = boardItem?.blockedBy && hubModel.get("board", boardItem.blockedBy);
		return { about: aboutBlock("record", boardItem), facts: [factOf("waits-for", boardItem?.waits), factOf("review-by", !itemReviewer && boardItem?.reviewBy), factOf("blocked-by", !itemBlocker && boardItem?.blockedBy)], blocks: [
			[...openBlock(rowPath), ...(boardItem && mayCall("dispatch-ask") ? ["order", "withdraw"].map((askName) => menuEntry(`work-${askName}`, `ask-work-${askName}`, { argument: boardItem.id })) : [])],
			itemReviewer ? edgeList("review-by", [nodeEdge("people", itemReviewer, "person")]) : [],
			itemBlocker ? edgeList("blocked-by", [nodeEdge("board", itemBlocker, "record")]) : [],
			itemOwner ? edgeList("owned-by", [nodeEdge("people", itemOwner, "person")]) : [], groupEdges(boardItem)] };
	},
	stuck: (rowPath) => {
		const stuckRow = rowOf(rowPath), isRun = stuckRow?.kind === "run";
		return { about: aboutBlock(STUCK_ICON[stuckRow?.kind], stuckRow, `stuck-${stuckRow?.kind}`), facts: stuckRow && [
			// the second word of a run is its routine, not whom it waits for
			factOf("waits-for", !isRun && stuckRow.member), factOf(isRun ? "fails-since" : "waits-since", stuckRow.since && momentNode(stuckRow.since)), factOf("holds-up", stuckRow.holds && String(stuckRow.holds)), factOf("run-number", stuckRow.run)], blocks: [
			[...openBlock(rowPath), stuckRow?.run && mayCall("execute-action:restart") && menuEntry("start-again", "ask-restart", { argument: rowPath })],
			isRun ? memberEdges(stuckRow.name) : [], groupEdges(stuckRow)] };
	},
	runs: (rowPath) => {
		const runRow = rowOf(rowPath);
		return { about: aboutBlock("runs", runRow), facts: runRow && [factOf("run-started", runRow.started && momentNode(runRow.started)), factOf("run-ended", runRow.ended && momentNode(runRow.ended)), factOf("run-lasted", runPeriod(runRow)), factOf("run-number", runRow.id)], blocks: [
			[...openBlock(rowPath), mayCall("execute-action:restart") && ["failed", "open"].includes(runRow?.runState) && menuEntry("start-again", "ask-restart", { argument: rowPath })], memberEdges(runRow?.name)] };
	},
	/** A closed session is there to be read: it is opened, and has no other act. */
	"runs-closed": (rowPath) => {
		const closedRow = rowOf(rowPath);
		return { about: aboutBlock("runs", closedRow), facts: closedRow && [factOf("run-started", closedRow.started && momentNode(closedRow.started)), factOf("run-ended", closedRow.closed && momentNode(closedRow.closed)), factOf("run-lasted", runPeriod({ started: closedRow.started, ended: closedRow.closed })), factOf("", closedRow.word && markdownBlock(closedRow.word), true)], blocks: [openBlock(rowPath)] };
	},
	ask: (rowPath) => {
		const askRow = rowOf(rowPath);
		return { about: aboutBlock("message", askRow), facts: askRow && [
			factOf("ask-kind", el("span", { "data-t": `ask-kind-${askRow.kind}` })), factOf("ask-state", el("span", { "data-t": `asks-${askRow.askState}` })),
			factOf("ask-asked", momentNode(askRow.asked)), factOf("ask-answered", askRow.answered && momentNode(askRow.answered)), factOf("ask-by", askRow.by),
			factOf("ask-words", markdownBlock(askRow.text), true), factOf("ask-answer", askRow.answer && markdownBlock(askRow.answer), true)],
		blocks: [[...openBlock(rowPath), askRow && isUnseenAnswer(askRow) && mayCall("ask-seen") && menuEntry("answer-seen", "ask-seen", { argument: askRow.id })], [askRow && mayCall("question-ask") && menuEntry("ask-team", "ask-team")]] };
	},
	/** A node that a part gave. An edge to what the person cannot see is left out. */
	node: (rowPath) => {
		const nodeRow = rowOf(rowPath), seenEdges = (nodeRow?.edges ?? []).filter((partEdge) => rowOf(partEdge.path));
		return { about: aboutBlock("record", nodeRow), facts: [factOf("", nodeRow?.text, true)], blocks: [openBlock(rowPath),
			seenEdges.flatMap((partEdge, edgeIndex) => { const [setName] = partEdge.path.split("/"); return [partEdge.name !== seenEdges[edgeIndex - 1]?.name && { id: "edge", isHeading: true, label: partEdge.name }, nodeEdge(setName, rowOf(partEdge.path), SET_ICON[setName] ?? "record")]; }), partEdges(rowPath)] };
	},
	document: (rowPath) => ({ about: aboutBlock("record", rowOf(rowPath)), blocks: [openBlock(rowPath)] }),
	outside: (rowPath) => ({ about: aboutBlock("open", rowOf(rowPath)), blocks: [openBlock(rowPath)] }),
	said: (rowPath) => {
		const saidRow = rowOf(rowPath), sessionRow = saidRow && rowOf(`sessions/${saidRow.device}`);
		return { about: aboutBlock("message", saidRow), facts: [factOf("said-at", saidRow && valueNode(saidRow.since, { kind: "moment" }))], blocks: [openBlock(rowPath), sessionRow ? edgeList("belongs", [nodeEdge("sessions", sessionRow, "session")]) : []] };
	},
	record: (rowPath) => ({ about: aboutBlock("record", rowOf(rowPath)), blocks: [] }),
	group: (groupId) => {
		const groupRow = hubModel.get("groups", groupId), { isAsked, isRefused, summary: aboutText, projects: projectNames = [], tracker: trackerKeys = [], wiki: wikiKeys = [], counts: listCounts = {} } = groupRow?.kind === "product" && mayCall("product-read") ? productCard(groupId) : {};
		const keyList = (siteKeys) => siteKeys.length > 0 && el("span", null, ...siteKeys.flatMap(({ key: keyName, address: keyAddress }, keyIndex) => [keyIndex ? ", " : "", keyAddress ? linkNode(keyAddress, keyName) : keyName]));
		const countEntry = (entryId, iconName, listPath, rowCount) => rowCount !== undefined && menuEntry(entryId, "product-list", { icon: iconName, argument: `${groupId}/${listPath}`, value: String(rowCount) });
		return { about: aboutBlock("group", groupRow && { ...groupRow, note: "" }), facts: [factOf("", aboutText, true), factOf("product-projects", projectNames.join(", ")), factOf("product-tracker", keyList(trackerKeys)), factOf("product-wiki", keyList(wikiKeys))], blocks: [
			[(isAsked || isRefused) && { id: isRefused ? "s-error" : "s-part", isHeading: true }],
			edgeList("product-work", [...BOARD_STATES.map((stateName) => countEntry(`board-${stateName}`, "record", `dispatch/${stateName}`, listCounts.dispatch?.find((stateCount) => stateCount.state === stateName)?.count)), countEntry("sessions", "session", "sessions", listCounts.sessions), countEntry("stuck", "warn", "stuck", listCounts.stuck)].filter(Boolean)),
			[!roleNow()?.group && menuEntry(hubState.onlyGroup === groupId ? "group-unfocus" : "group-focus", "group-focus", { argument: groupId }), mayCall("group-invite-member") && menuEntry("invite", "ask-invite", { argument: groupId }), mayCall("leave-group") && menuEntry("leave-group", "ask-leave-group", { argument: groupId, isDanger: true })],
			edgeList("people", hubModel.all("people").filter((personRow) => personRow.groups.includes(groupId)).map((personRow) => nodeEdge("people", personRow, "person")), "source-people"),
			edgeList("sessions", hubModel.all("sessions").filter((sessionRow) => sessionRow.groups.includes(groupId)).map((sessionRow) => nodeEdge("sessions", sessionRow, "session")), "source-session"), partEdges(`groups/${groupId}`)] };
	},
	account: () => ({ about: aboutBlock("person", signedPerson), blocks: [
		[menuEntry("logout", "ask-logout"), mayCall("account-save") && menuEntry("profile", "show-profile"), mayCall("person-access") && menuEntry("own-access", "show-access"),
			menuBranch("settings", () => [mayCall("account-keys") && menuEntry("keys", "show-keys"), mayCall("account-key-add") && menuEntry("add-key", "ask-key-add"), menuEntry("tokens", "soon"), menuEntry("reset", "ask-reset", { isDanger: true })]), isInstallable() && menuEntry("install", "ask-install"), languageBranch(), looksOf(), sidesOf(), debugBranch()],
		[mayCall("try-link") && menuEntry("link", "ask-link")],
		[menuBranch("about", () => [...[["privacy", "privacyLink"], ["contact", "contactLink"]].filter(([, linkKey]) => new RegExp(`^(?:${SAFE_LINK})$`, "u").test(hubSetup[linkKey] ?? ""))
			.map(([entryId, linkKey]) => menuEntry(entryId, "open-setup-link", { argument: linkKey })), mayCall("drop-account") && menuEntry("drop-account", "ask-drop-account", { isDanger: true })])]] })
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
	return { id: "person-access", icon: "key", about: aboutHolder(shownAccess), blocks: [...(accessBlocks.some((blockEntries) => blockEntries.length) ? accessBlocks : [[{ id: "s-no-access", isHeading: true }]]), [shownAccess.mayChange && menuEntry("give-keyword", "access-offers")]] };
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
		[mayCall("access-holders") && menuEntry("who-has", "show-holders", { argument: featureRow ? `feature:${featureRow.id}` : wordRow.keyword })],
		shownAccess.mayChange ? [wordRow?.isRecorded ? menuEntry("take-away", "ask-take-keyword", { argument: wordRow.keyword, isDanger: true }) : featureRow && (featureRow.state === "open" ? menuEntry("hide-feature", "ask-give-keyword", { argument: `hide:feature:${featureRow.id}`, isDanger: true }) : menuEntry("give-feature", "ask-give-keyword", { argument: `feature:${featureRow.id}` }))] : []] };
};
/** What the projects declare, by its kind, each an entry of one command. */
const offerBlocks = (offerRows, commandName, iconName, entryOptions) => [["access-roles", (kindName) => kindName === "role"], ["access-features", (kindName) => kindName === "feature"], ["access-words", (kindName) => !["role", "feature"].includes(kindName)]]
	.map(([headingId, isWanted]) => edgeList(headingId, offerRows.filter((offerRow) => isWanted(offerRow.kind)).map((offerRow) => dataEntry(offerRow.title, commandName, iconName, offerRow.keyword, entryOptions))));
/** What may be given to a person or a role: what is declared and does not stand on the record yet. */
const accessOffers = (personId) => () => {
	const shownAccess = accessNow(personId);
	return shownAccess && { id: "give-keyword", icon: "add", about: aboutHolder(shownAccess), blocks: [...offerBlocks(shownAccess.offers.filter((offerRow) => offerRow.keyword !== personId && !shownAccess.words.some((heldWord) => heldWord.isRecorded && heldWord.keyword === offerRow.keyword)), "ask-give-keyword", "add", { isAsking: true }), [menuEntry("another-keyword", "ask-give-keyword", { argument: "" })]] };
};
/** For a box that gives or takes a keyword: all that changes by it, as the rig says, before it is done. `keywordOf(formValues)` is the whole keyword. */
const keywordPlan = (personId, actWord, keywordOf) => mayCall("keyword-plan") && { plan: "keyword-plan", planOf: async (_, formValues) => {
	const { changes: changeRows } = await hubRig.send("keyword-plan", { id: personId, keyword: keywordOf(formValues), act: actWord });
	return changeRows.length ? [el("p", { "data-t": "s-keyword-plan" }), el("ul", { class: "plan-changes" }, ...changeRows.map((changeRow) => el("li", null, el("b", null, changeRow.title), changeRow.purpose && el("span", null, changeRow.purpose),
		el("small", null, ...changeRow.kind === "feature" ? [el("span", { "data-t": `feature-${changeRow.before}` }), " → ", el("span", { "data-t": `feature-${changeRow.after}` })] : [el("span", { "data-t": changeRow.after === "held" ? "plan-added" : "plan-gone" })]))))] : el("p", { "data-t": "s-keyword-plan-none" });
} };
/** Gives a keyword or takes it away. A keyword that ends with a colon asks for the rest of it, and none at all asks for the whole. The cards show at once what the rig then says. */
const askKeyword = (keywordText, actWord) => {
	const { id: personId, asksOthers } = hubState.shownAccess, isTaking = actWord === "take", isHiding = !isTaking && keywordText.startsWith("hide:");
	const wholeKeyword = ({ "keyword-value": valueText = "", "keyword-text": wholeText = "" } = {}) => keywordText + valueText.trim() + wholeText.trim();
	openBox({ id: "keyword", title: isTaking ? "take-away" : isHiding ? "hide-feature" : "give-keyword", icon: isTaking ? "remove" : isHiding ? "ban" : "check", text: asksOthers ? "q-person-others" : personId.startsWith("role:") ? `q-${isTaking ? "take" : isHiding ? "hide" : "give"}-role` : isTaking ? "q-take-keyword" : isHiding ? "q-hide-feature" : "q-give-keyword", ok: isTaking ? "take-away" : isHiding ? "hide-feature" : "give-feature", danger: isTaking || isHiding,
		extra: keywordText && aboutBlock("key", { name: titleOfKeyword(isHiding ? keywordText.slice(5) : keywordText), note: keywordText }),
		fields: /^$|:$/.test(keywordText) ? [{ name: keywordText ? "keyword-value" : "keyword-text", kind: "text", required: true }] : [],
		...keywordPlan(personId, actWord, wholeKeyword),
		then: async (formValues) => {
			const keywordAnswer = await hubRig.send("person-keyword", { id: personId, keyword: wholeKeyword(formValues), act: actWord });
			hubState.shownAccess = await hubRig.send("person-access", { id: personId });
			paneMenus.draw();
			return keywordAnswer;
		}, done: personAsked });
};
const SET_MENU = { nodes: "node", sessions: "session", people: "person", questions: "question", actions: "action", tasks: "task", groups: "group", answers: "document", documents: "document", talk: "said", jira: "outside", confluence: "outside", board: "item", stuck: "stuck", runs: "runs", closed: "runs-closed", asks: "ask" };
const MENU_ICON = { "index-mode": "menu", "this-rig": "settings", status: "settings", account: "person", item: "record", document: "record", node: "record", said: "message", outside: "open", stuck: "warn", runs: "runs", "runs-closed": "runs", ask: "message" };
const menuOf = (menuName, menuArgument, menuOptions = {}) => ({ id: menuName, icon: MENU_ICON[menuName] ?? menuName, ...MENU_MAKERS[menuName](menuArgument), ...menuOptions });
/** What the pane shows at once, from the nearest to the widest: the role, the open window, the item picked, its workspace, the index, the account. */
function menusShown() {
	const topMenu = { id: "top", hasNoHead: true, about: el("menu-head", { class: "when-narrow" }, el("menu-title", { "data-t": "menu" }), buttonNode("close", "close", { look: "bare" })) };
	if (!WORK_SCREENS.includes(currentScreen?.name)) { return [topMenu, menuOf("status")]; }
	const openPath = ["session", "task"].includes(currentScreen.name) ? `${currentScreen.name}s/${currentScreen.recordId}` : null;
	const [setName, rowId] = (hubState.pickedPath || "/").split("/"), groupId = setName === "groups" ? rowId : hubState.openGroup || hubState.onlyGroup;
	const isPicked = hubState.openGroup || setName === "groups";
	const roleRow = roleNow(), roleValue = roleRow && el("span", null, isKeywordRole(roleRow) ? roleRow.title : el("span", { "data-t": roleRow.tier }), placeOf(roleRow));
	// one role alone is only said: there is nothing to choose
	return [{ ...topMenu, blocks: [[hubState.roleList.length > 1 ? menuEntry("acting", "open-roles", { value: roleValue }) : { id: "acting", isHeading: true, label: el("span", null, el("span", { "data-t": "acting" }), ": ", roleValue) }]] }, openPath && menuOf(currentScreen.name, openPath),
		hubState.pickedPath && hubState.pickedPath !== openPath && setName !== "groups" && menuOf(SET_MENU[setName] || "record", hubState.pickedPath, { clearCommand: "unpick" }),
		groupId && rowOf(`groups/${groupId}`) && menuOf("group", groupId, isPicked ? { clearCommand: "unpick" } : {}), menuOf("index-mode"), mayCall("person-read") && menuOf("this-rig"), menuOf("account")];
}

/** What a foreign project declares, for the owner who approves it: its features and who would have them, its roles, its keywords, and its tools with the calls that change something. What differs from the approval is marked. */
function projectView({ state: stateName, who: whoText, when: whenText, fault: faultText, rows: markedRows }) {
	const rowsOfKind = (kindName) => markedRows.filter(({ row: [rowKind] }) => rowKind === kindName);
	const featureTitles = new Map(rowsOfKind("feature").map(({ row: [, featureId, , , titleText] }) => [featureId, titleText]));
	const wordTitle = (keywordText) => featureTitles.get(keywordText.replace(/^(?:feature:)/u, "")) ?? keywordText;
	const markOf = (markName) => stateName === "changed" && markName !== "kept" ? { "data-mark": markName } : null;
	const markNode = (markName) => markOf(markName) && el("i", { "data-t": `mark-${markName}` });
	const viewPart = (partName, partNodes) => partNodes.length ? el("section", { "data-part": partName }, el("h3", { "data-t": partName }), ...partNodes) : null;
	return el("project-view", null,
		whoText ? el("p", { class: "by" }, el("span", { "data-t": "project-by" }), ` ${hubModel.get("people", whoText.replace("contact:", ""))?.name ?? whoText}, `, momentNode(whenText)) : null,
		faultText ? el("p", { "data-t": "s-project-fault" }) : null, faultText ? el("p", { class: "fault" }, faultText) : null,
		stateName === "changed" && !faultText && markedRows.every(({ mark: markName }) => markName === "kept") ? el("p", { "data-t": "s-project-programs" }) : null,
		viewPart("access-features", rowsOfKind("feature").map(({ mark: markName, row: [, , defaultText, , titleText, purposeText] }) => el("p", markOf(markName), el("b", null, titleText), " ", markNode(markName), el("span", null, purposeText),
			el("small", null, ...(defaultText === "nobody" ? [el("span", { "data-t": "default-closed" })] : defaultText === "everyone" ? [el("span", { "data-t": "default-everyone" })] : [el("span", { "data-t": "default-tier" }), el("span", { "data-t": defaultText })]))))),
		viewPart("access-roles", [...Map.groupBy(rowsOfKind("role"), ({ row: [, roleId] }) => roleId)].map(([roleId, roleRows]) => {
			const titleRow = roleRows.findLast(({ row: [, , fieldName] }) => fieldName === "title");
			return el("div", null, el("p", titleRow && markOf(titleRow.mark), el("b", null, titleRow?.row[3] ?? roleId), " ", titleRow && markNode(titleRow.mark)),
				...roleRows.filter(({ row: [, , fieldName] }) => fieldName !== "title").map(({ mark: markName, row: [, , fieldName, fieldText] }) => el("p", markOf(markName), el("small", { "data-t": `project-${fieldName}` }), " ", el("span", null, fieldName === "meta" ? fieldText : fieldText.split(/[\s,]+/u).map(wordTitle).join(", ")), " ", markNode(markName))));
		})),
		viewPart("access-words", rowsOfKind("keyword").map(({ mark: markName, row: [, keywordText, , , , titleText] }) => el("p", markOf(markName), el("b", null, titleText || keywordText), " ", markNode(markName), el("span", null, keywordText)))),
		viewPart("project-tools", [...Map.groupBy([...rowsOfKind("part"), ...rowsOfKind("call")], ({ row: [, partId] }) => partId)].map(([partId, partRows]) => {
			const nameRow = partRows.findLast(({ row: [rowKind] }) => rowKind === "part");
			return el("div", null, el("p", nameRow && markOf(nameRow.mark), el("b", null, nameRow?.row[2] || partId), " ", nameRow && markNode(nameRow.mark)),
				el("ul", null, ...partRows.filter(({ row: [rowKind] }) => rowKind === "call").map(({ mark: markName, row: [, , callId, accessWord, neededText, titleText] }) => el("li", markOf(markName), el("span", null, titleText || callId), " ", accessWord === "write" ? el("i", { "data-t": "project-writes" }) : null, " ", markNode(markName),
					el("small", null, el("span", { "data-t": "project-requires" }), neededText.startsWith("tier-") ? el("span", { "data-t": neededText }) : el("span", null, wordTitle(neededText)))))));
		})),
		faultText ? null : el("p", { "data-t": "s-project-outside" }));
}
const dropApproval = async (projectName) => { await hubRig.send("project-drop", { project: projectName }); closePane(); };

/* ---- boxes ---- */
/** A box longer than the screen stands at its top, with the keyboard on its text. Any other starts on the command. */
function startBox(boxNode, commandNode) {
	const bodyNode = boxNode.querySelector("modal-body");
	const isLong = bodyNode.scrollHeight > bodyNode.clientHeight;
	if (isLong) { bodyNode.tabIndex = -1; }
	(isLong ? bodyNode : commandNode).focus();
}
function openBox({ screen: boxScreen = new ScreenModal(hubTemplates), id: formId = null, title: titleKey, name: titleName = null, text: textKey, fields: formFields = [], values: formValues = {}, extra: extraNode = null, ok: okName = "ok", danger: isDanger = false, icon: iconName = isDanger ? "warn" : "info", word: neededWord, plan: planName, planOf, blocksOf, then: onValues, showsResult = false, done: doneBox }) {
	boxScreen.screen.querySelector("header-body").append(titleName ? el("b", null, titleName) : el("b", { "data-t": titleKey }));
	boxScreen.screen.dataset.tone = isDanger ? "warn" : iconName;
	boxScreen.screen.querySelector("view-image").dataset.i = iconName;
	textKey && (boxScreen.screen.querySelector("view-text").dataset.t = textKey);
	extraNode && boxScreen.screen.querySelector("view-text").after(...[extraNode].flat());
	const formPlace = boxScreen.screen.querySelector("portal-form");
	if (!onValues) {
		formPlace.replaceWith(el("view-commands", null, buttonNode("ok", "close", { look: "main" })));
		hubPlane.enter(boxScreen);
		boxScreen.focusNode ? boxScreen.focusNode.focus() : startBox(boxScreen.screen, boxScreen.screen.querySelector("view-commands > button"));
		return;
	}
	const boxForm = new Form({ id: formId ?? titleKey, fields: formFields, commands: [{ name: okName, isDanger, word: neededWord, plan: planName }] }, { templates: hubTemplates, controls: formControls, blocks: blocksOf, values: formValues, plan: planOf, send: async (_, sentValues) => { const sentAnswer = await onValues(sentValues); closeBox(); const nextBox = typeof doneBox === "function" ? doneBox(sentAnswer) : doneBox; if (nextBox) { openBox(nextBox); } else if (!showsResult) { hubPlane.say(el("b", { "data-t": okName }), el("span", { "data-t": "s-done" })); } } });
	boxForm.node.querySelector("form-commands").prepend(buttonNode("cancel", "close"));
	keptForms.set(boxForm.node, boxForm);
	formPlace.replaceWith(boxForm.node);
	hubPlane.enter(boxScreen);
	// a box that cannot be undone starts on Cancel, so a stray Enter key does nothing
	isDanger ? startBox(boxScreen.screen, boxForm.node.querySelector("form-commands > button")) : boxForm.focus();
	// with nothing to fill in first, the word and the plan are there at once
	(neededWord || planName) && !formFields.length && boxForm.submit(okName);
}
const closeBox = () => { if (hubPlane.view !== currentScreen) { hubPlane.enter(currentScreen); } };

/* ---- commands ---- */
/** Shows a session. One that the page does not list is asked for first, and a refusal is the answer of the press. */
async function bringSession(sessionId) {
	if (!rowOf(`sessions/${sessionId}`)) { await hubRig.openSession(sessionId); }
	showSession(sessionId);
}
/** The row that a row is about: for what does not move, and for a run, where it is settled, and for a closed session the session. None gives an empty text. */
function targetPath(rowPath) {
	const [setName] = rowPath.split("/"), modelRow = rowOf(rowPath), mayBring = mayCall("session-open") && !isHidden("sessions");
	if (modelRow && setName === "closed") { return mayBring ? `sessions/${modelRow.id}` : ""; }
	if (!modelRow || !["stuck", "runs"].includes(setName)) { return modelRow ? rowPath : ""; }
	const { kind: stuckKind, source: sourceId, device: deviceId } = modelRow;
	if (stuckKind === "question" && rowOf(`questions/${sourceId}`)) { return `questions/${sourceId}`; }
	if (stuckKind === "review" || stuckKind === "item") { return `board/${sourceId}`; }
	const sessionIds = [deviceId, stuckKind === "question" ? "" : sourceId].filter(Boolean), sessionId = sessionIds.find((knownId) => rowOf(`sessions/${knownId}`)) ?? (mayBring && sessionIds[0]);
	return sessionId ? `sessions/${sessionId}` : "";
}
/** The one way to open a row, for the entry of its menu and for a second press. A row that opens nowhere gives `null`. */
function openWay(rowPath) {
	const wantedPath = targetPath(rowPath), [setName, rowId] = wantedPath.split("/");
	if (setName === "sessions") { return () => bringSession(rowId); }
	if (setName === "tasks") { return () => showTask(rowId); }
	if (setName === "board") { return mayCall("dispatch-open") ? () => showItem(rowId) : null; }
	if (OUTSIDE_SETS.includes(setName)) { const { link: siteAddress, name: siteName } = rowOf(wantedPath); return mayCall("outside-read") ? () => showOutside(wantedPath) : isFramed(siteAddress) ? () => showFrame(siteAddress, siteName) : () => openBeside(siteAddress); }
	if (FOUND_SETS.includes(setName)) { return () => showDocument(wantedPath); }
	// an answer opens in the list of what was asked, and is read by that
	if (setName === "asks" && hubState.indexMode !== "asks") { return () => { hubState.pickedPath = null; commandActions.mode("asks"); commandActions.pick(wantedPath); return isUnseenAnswer(rowOf(wantedPath)) && mayCall("ask-seen") ? commandActions["ask-seen"](rowId) : undefined; }; }
	if (setName === "questions" && wantedPath !== rowPath) { return () => { commandActions.mode("questions"); commandActions.pick(wantedPath); }; }
	return ["questions", "nodes"].includes(setName) && rowOf(wantedPath).call ? async () => {
		const { part: partId, call: callName, values: callValues, name: entryName } = rowOf(wantedPath), answeredBlocks = await callBlocks(partId, callName, callValues);
		closePane();
		return answeredBlocks.length ? showPart(partId, answeredBlocks) : sayDone(entryName);
	} : null;
}
/** The address that opens a row in any window. A row with none gives an empty text. */
function addressOf(rowPath) {
	const wantedPath = targetPath(rowPath), [setName, rowId] = wantedPath.split("/");
	return setName === "sessions" || setName === "tasks" ? `${location.origin}${location.pathname}#${setName === "tasks" ? "task" : "manage"}:${encodeURIComponent(rowId)}` : OUTSIDE_SETS.includes(setName) ? rowOf(wantedPath).link : "";
}
const startTask = (actionId, startedBy) => {
	const actionRow = hubModel.get("actions", actionId), taskId = `t${Date.now()}`;
	const isBusy = hubModel.all("tasks").some((taskRow) => taskRow.line === actionRow.line && taskRow.state === "running");
	hubModel.put("tasks", { id: taskId, name: actionRow.name, action: actionId, line: actionRow.line, note: startedBy, state: isBusy ? "queued" : "running", log: isBusy ? [] : ["Started."] });
	return taskId;
};
/** No command leads the Hub itself away: an address opens in a tab beside it, and where the browser blocks that tab a box shows the link. */
const openBeside = (tabAddress) => { openTab(tabAddress) || openBox({ screen: new ScreenLink(hubTemplates, tabAddress), title: "open-tab", icon: "link", text: "s-tab-blocked" }); };
const commandActions = {
	close: () => { if (hubPlane.view !== currentScreen) { closeBox(); } else { closePane(); } },
	// Escape, and a click beside a box: neither throws away what a box holds, its own buttons do. On a screen it clears the search, and else takes the selection off.
	"click-button-close": (_, pressedNode) => {
		if (hubPlane.view !== currentScreen) { return hasTouchedForm(hubPlane.view.screen) || closeBox(); }
		if (pressedNode?.type === "search" && pressedNode.value) { return commandActions["clear-find"](); }
		closePane();
		commandActions.unpick();
	},
	menu: () => openPane(),
	"menu-language": () => { paneMenus.open("status/language"); openPane(); },
	"menu-group": (groupId) => { hubState.productCards.delete(groupId); hubState.pickedPath = null; hubState.openGroup = groupId; openPane(); drawAll(); },
	mode: (modeName) => { hubState.indexMode = modeName; hubState.findKind = ""; keptValues.set("mode", modeName); showIndex(); closePane(); return modeName === "dispatch" ? loadBoard() : undefined; },
	/** A count of a product opens its list in the role of that product, where the list holds the same rows. */
	"product-list": (listPath) => {
		const [groupId, listName, stateName] = listPath.split("/");
		const openList = async () => {
			groupId === hubState.roleId || await commandActions["take-role"](groupId);
			hubState.boardState = stateName ?? hubState.boardState;
			resetPane();
			return commandActions.mode(listName);
		};
		if (groupId !== hubState.roleId && hubState.askedRole !== null) { return undefined; }
		return groupId !== hubState.roleId && hasUnsentText() ? openBox({ title: "roles", icon: "warn", text: "q-role", ok: "take-role", showsResult: true, then: openList }) : openList();
	},
	"board-more": () => loadBoard(hubModel.all("board").at(-1).id),
	"tasks-more": () => hubRig.readOlderTasks(),
	"actions-folder": (folderPath) => { hubState.openFolders.delete(folderPath) || hubState.openFolders.add(folderPath); drawAll(); },
	"board-state": (stateName) => { hubState.boardState = stateName; return loadBoard(); },
	"runs-more": () => hubState.runState === "closed" ? loadClosed(hubState.closedPage.next) : loadRuns(hubModel.all("runs").at(-1).id),
	"asks-more": () => loadAsks(hubModel.all("asks").at(-1).id),
	"ask-seen": async (askId) => {
		await hubRig.send("ask-seen", { ask: askId });
		hubModel.put("asks", { id: askId, isSeen: true });
	},
	"asks-fold": (stateName, pressedNode) => { hubState.askFolds.set(stateName, pressedNode.getAttribute("aria-expanded") !== "true"); drawAll(); },
	"ask-team": () => openBox({ title: "ask-team", icon: "message", text: "q-ask-team", ok: "send", fields: [{ name: "text", kind: "long", required: true }], showsResult: true, then: async (formValues) => {
		await hubRig.send("question-ask", formValues);
		hubState.askFolds.clear();
		// the list counts as opened anew, so it is read once, the new ask with it
		currentScreen.shownMode = "";
		commandActions.mode("asks");
	} }),
	"runs-state": (stateName) => { hubState.runState = stateName; hubState.runsPage = hubState.closedPage = null; drawAll(); return (stateName === "closed" ? loadClosed : loadRuns)(); },
	pick: (rowPath, pressedNode) => {
		if (hubState.pickedPath === rowPath) { return (openWay(rowPath) ?? openPane)(); }
		hubState.pickedPath = rowPath; hubState.openGroup = pressedNode?.dataset?.group || "";
		resetPane();
		openPane();
		drawAll();
	},
	node: (rowPath) => { const [setName, rowId] = rowPath.split("/"); setName === "groups" && hubState.productCards.delete(rowId); paneMenus.openCard(() => rowOf(rowPath) && menuOf(SET_MENU[setName], setName === "groups" ? rowId : rowPath)); },
	/** The prompt of the browser serves once. With none, the box says the steps: Safari has the install in its own menus. */
	"ask-install": () => {
		if (installOffer) {
			const heldOffer = installOffer;
			installOffer = null;
			return heldOffer.prompt();
		}
		// an iPad says that it is a Mac, and a Mac has no touch
		const isTouched = /iPhone|iPad/u.test(navigator.userAgent) || (/Macintosh/u.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
		openBox({ title: "install", icon: "install", text: isTouched ? "s-install-ios" : /Macintosh.*Version\/\S+ Safari/u.test(navigator.userAgent) ? "s-install-mac" : "s-install-other" });
	},
	"open-find": () => { showIndex(); currentScreen.screen.querySelector("input").focus(); },
	"find-kind": (setName) => { hubState.findKind = hubState.findKind === setName ? "" : setName; drawAll(); },
	"clear-find": () => { hubState.findText = ""; hubState.findKind = ""; const findInput = currentScreen.screen.querySelector("input"); findInput.value = ""; findInput.focus(); drawAll(); },
	"group-focus": (groupId) => commandActions.scope(hubState.onlyGroup === groupId ? "" : groupId),
	scope: (groupId = "") => { hubState.onlyGroup = groupId; signedPerson.lookedId || windowValues.set("only", groupId); hubState.pickedPath = null; hubState.openGroup = ""; drawAll(); },
	"open-roles": () => {
		resetPane();
		openPane();
		hubState.roleFind = "";
		paneMenus.openCard(rolesMenu);
		hubPlane.contextBody.querySelector("[aria-checked=true]").focus();
	},
	role: (roleId) => {
		resetPane();
		closePane();
		if (roleId === hubState.roleId || hubState.askedRole !== null) { return undefined; }
		if (hasUnsentText()) { return openBox({ title: "roles", icon: "warn", text: "q-role", ok: "take-role", showsResult: true, then: () => commandActions["take-role"](roleId) }); }
		return commandActions["take-role"](roleId);
	},
	"take-role": async (roleId) => {
		hubState.askedRole = roleId;
		drawAll();
		try { await hubRig.actAs(roleId); } finally { hubState.askedRole = null; drawAll(); }
	},
	"open-linked": (_, pressedLink, rowPath) => showOutside(rowPath, pressedLink.href, true),
	"open-frame": (siteAddress) => showFrame(siteAddress), "open-beside": (siteAddress) => openBeside(siteAddress),
	"close-frame": (siteAddress) => { hubState.openFrames.get(siteAddress).release(); hubState.openFrames.delete(siteAddress); showIndex(); },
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
		if (!menuItem.fields?.length && !menuItem.isDanger && !menuItem.word && !menuItem.plan) { closePane(); return callPart(menuItem.call, menuItem.values, menuItem.name); }
		return openBox({ id: `part-${hubState.openPart.id}-${menuItem.call}`, title: "confirm", name: menuItem.name, ok: "confirm", danger: menuItem.isDanger, extra: menuItem.text && el("p", null, menuItem.text), fields: menuItem.fields, word: menuItem.word, plan: menuItem.plan, planOf: planOfPart(menuItem.values), blocksOf: blocksOfPart(hubState.openPart.id), showsResult: true, then: (formValues) => callPart(menuItem.call, { ...menuItem.values, ...formValues }, menuItem.name) });
	},
	unpick: () => { if (hubState.pickedPath || hubState.openGroup) { hubState.pickedPath = null; hubState.openGroup = ""; drawAll(); } },
	open: (rowPath) => openWay(rowPath)?.(), "open-tab": (rowPath) => openBeside(addressOf(rowPath)),
	"open-address": (rowPath) => openBox({ screen: new ScreenLink(hubTemplates, addressOf(rowPath)), title: "open-address", icon: "link", text: "q-open-address" }),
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
		hubState.showAgain = showIndex; stateScreens.connecting(); setTimeout(() => hubRig.signIn(wayWord), 500);
	},
	"show-profile": () => openBox({ title: "profile", icon: "person", text: "q-profile", ok: "save-person", fields: hubRig.isLive ? [{ name: "name", kind: "text", required: true }] : [], values: { name: signedPerson.name }, then: hubRig.isLive ? async (formValues) => { await hubRig.send("account-save", formValues); signedPerson = { ...signedPerson, name: formValues.name }; } : undefined, extra: itemNode({ icon: "person", name: signedPerson.name || signedPerson.note, lines: [signedPerson.name && signedPerson.note, el("span", { "data-t": signedPerson.tier })] }) }),
	"show-keys": async () => {
		const { keys: ownKeys } = await hubRig.send("account-keys", {});
		openBox({ title: "keys", icon: "key", text: ownKeys.length ? "q-keys" : "q-no-keys", extra: el("div", null, ...ownKeys.map((keyRow) => {
			const keyNode = itemNode({ icon: "key", name: keyRow.name, lines: [keyRow.fingerprint, keyRow.state !== "active" ? el("span", { "data-t": "key-revoked" }) : keyRow.isUsed && el("span", { "data-t": "key-used" })] });
			hubRig.isLive && keyRow.state === "active" && keyNode.append(buttonNode("revoke-key", "ask-key-drop", { look: "command danger", argument: keyRow.id }));
			return keyNode;
		})) });
	},
	"open-setup-link": (linkKey) => hubSetup[linkKey].startsWith("https:") ? openBeside(hubSetup[linkKey]) : openBox({ screen: new ScreenLink(hubTemplates, hubSetup[linkKey]), title: "contact", icon: "message" }),
	soon: () => openBox({ title: "menu", text: "q-soon" }),
	"ask-logout": () => openBox({ title: "logout", icon: "logout", text: "q-logout", ok: "logout", showsResult: true, then: async () => { await hubRig.signOut(); hubRig.isLive || commandActions.login(); } }),
	"ask-reset": () => openBox({ title: "reset", icon: "reset", text: "q-reset", ok: "reset", danger: true, showsResult: true, then: async () => { removeEventListener("beforeunload", askLeaving); await dropFiles(); keptValues.clear(); location.hash = ""; location.reload(); } }),
	"clear-caches": async () => { await dropFiles(); location.reload(); },
	"new-version": () => isTyping() ? openBox({ title: "new-version", icon: "reset", text: "q-new-version", ok: "new-version", showsResult: true, then: startVersion }) : startVersion(),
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
		paneMenus.openCard(() => hubState.shownAccess && { id: "who-has-what", icon: "key", blocks: [...offerBlocks(hubState.shownAccess.offers, "show-holders", "key"), [menuEntry("another-keyword", "ask-holders")]] });
		openPane();
	},
	"ask-holders": () => openBox({ id: "keyword", title: "who-has", icon: "search", ok: "who-has", fields: [{ name: "keyword-text", kind: "text", required: true }], showsResult: true, then: ({ "keyword-text": wholeText }) => commandActions["show-holders"](wholeText.trim()) }),
	"show-holders": async (keywordText) => {
		const { people: peopleRows } = await hubRig.send("access-holders", { keyword: keywordText });
		paneMenus.openCard(() => hubState.shownAccess && { id: "who-has", icon: "person", about: aboutBlock("key", { name: titleOfKeyword(keywordText), note: keywordText }), blocks: [...(peopleRows.length ? peopleRows.map((personRow) => [dataEntry(personRow.name, "show-access", "person", personRow.id),
			...personRow.ways.map((wayRow) => wayLine(wayRow, wayRow.keyword === keywordText ? "" : `${wayRow.keyword.startsWith(keywordText) ? wayRow.keyword.slice(keywordText.length) : wayRow.keyword}: `))]) : [[{ id: "s-nobody-has", isHeading: true }]]),
			keywordText.startsWith("role:") ? [menuEntry("role-access", "show-access", { argument: keywordText }), mayCall("look-at") && menuEntry("look-as", "ask-look", { argument: keywordText })] : []] });
		openPane();
	},
	"ask-look": (lookedId) => openBox({ title: "look-as", icon: "look", text: "q-look", ok: "look-as", extra: lookedId.startsWith("role:") ? aboutBlock("key", { name: titleOfKeyword(lookedId), note: lookedId }) : aboutBlock("person", hubModel.get("people", lookedId)), showsResult: true, then: () => hubRig.send("look-at", { person: lookedId }) }),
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
		openBox({ title: wordName, icon: answerWord === "yes" ? "check" : "close", text: "q-person-others", ok: wordName, danger: answerWord === "no", extra: el("view-changes", null, aboutBlock("person", requestRow), ...changeLines), ...answerWord === "yes" && requestRow.action === "person-keyword" && keywordPlan(askedValues.id, askedValues.act, () => askedValues.keyword), then: async () => { const requestAnswer = await hubRig.send("person-request-answer", { request: requestId, answer: answerWord }); closePane(); return requestAnswer; }, done: personAsked });
	},
	"ask-person-withdraw": (requestId) => openBox({ title: "withdraw-request", icon: "remove", text: "q-withdraw-request", ok: "withdraw-request", danger: true, extra: aboutBlock("person", hubModel.get("questions", requestId)), then: () => commandActions["forget-request"](requestId) }),
	"forget-request": async (requestId) => { await hubRig.send("person-request-drop", { request: requestId }); closePane(); },
	"ask-drop-account": () => openBox({ title: "drop-account", icon: "trash", text: "q-drop-account", ok: "drop-account", danger: true, showsResult: true, then: async () => { if (!hubRig.isLive) { return commandActions.login(); } await hubRig.send("drop-account", {}); await hubRig.signOut(); } }),
	"ask-stop": (rowPath) => { const [setName, rowId] = rowPath.split("/"); openBox({ title: "stop", icon: "stop", text: "q-stop", ok: "stop", danger: true, extra: aboutBlock(SET_ICON[setName], hubModel.get(setName, rowId)), then: () => setName === "tasks" ? hubRig.send("task-stop", { task: rowId }) : sendAction("stop", rowId),
		// the stop of a session says first which runs it reaches
		...setName === "sessions" && mayCall("stop-plan") && { plan: "stop-plan", planOf: async () => {
			const { runs: reachedRuns } = await hubRig.send("stop-plan", { device: rowId });
			return reachedRuns.length ? [el("p", { "data-t": "s-stop-plan" }), el("ul", { class: "plan-runs" }, ...reachedRuns.map((reachedRun) => el("li", null, el("b", null, reachedRun.member), el("span", null, reachedRun.routine), momentNode(reachedRun.started), el("i", { class: "state", "data-state": reachedRun.state === "working" ? "running" : "idle" }))))] : el("p", { "data-t": "s-stop-plan-none" });
		} } }); },
	"ask-restart": (rowPath) => { const runRow = rowOf(rowPath); openBox({ title: "start-again", icon: "run", text: "q-start-again", ok: "start-again", extra: aboutBlock("runs", runRow), then: async () => { await sendAction("restart", runRow.device, { run: runRow.run ?? runRow.id }); (hubState.indexMode === "stuck" ? loadStuck : loadRuns)(); }, done: { title: "start-again", icon: "check", text: "s-run-started" } }); },
	"foreign-projects": async () => {
		const { items: projectItems } = await hubRig.send("project-read", {});
		paneMenus.openCard(() => ({ id: "foreign-projects", icon: "key", blocks: [projectItems.length ? projectItems.map(({ project: projectName, state: stateName }) => dataEntry(projectName, "ask-project", "look", projectName, { id: "look-project", value: el("span", { "data-t": `project-${stateName}` }) })) : [{ id: "s-no-projects", isHeading: true }]] }));
		openPane();
	},
	"ask-project": async (projectName) => {
		const projectData = await hubRig.send("project-read", { project: projectName }), isApproved = projectData.state === "approved";
		// a foreign program is let in here, so the box starts on Cancel
		const boxOptions = isApproved && mayCall("project-drop") ? { text: "q-drop-approval", ok: "drop-approval", danger: true, then: () => dropApproval(projectName) }
			: !isApproved && !projectData.fault && mayCall("project-approve") ? { text: "q-approve", ok: "approve", danger: true, then: async () => { await hubRig.send("project-approve", { project: projectName, digest: projectData.digest }); closePane(); } } : {};
		openBox({ title: "look-project", name: projectName, extra: projectView(projectData), ...boxOptions, icon: "key" });
	},
	"ask-drop-approval": (projectName) => openBox({ title: "drop-approval", icon: "ban", text: "q-drop-approval", ok: "drop-approval", danger: true, extra: aboutBlock("key", { name: projectName }), then: () => dropApproval(projectName) }),
	"ask-dismiss": (questionId) => { const askedRow = hubModel.get("questions", questionId), isFeature = askedRow.kind === "feature-request"; openBox({ title: "dismiss", icon: "remove", text: isFeature ? "q-dismiss-feature" : "q-dismiss", ok: "dismiss", danger: true, extra: aboutBlock("question", askedRow), then: async () => { await (isFeature ? hubRig.send("feature-request-drop", { request: questionId }) : hubRig.send("access-request-drop", { address: askedRow.name })); closePane(); } }); },
	"ask-give-feature": (questionId) => { const askedRow = hubModel.get("questions", questionId); openBox({ title: "give-feature", icon: "check", text: "q-give-feature", ok: "give-feature", extra: aboutBlock("person", askedRow), ...keywordPlan(askedRow.person, "give", () => askedRow.keyword), then: async () => { const giveAnswer = await hubRig.send("person-keyword", { id: askedRow.person, keyword: askedRow.keyword, act: "give" }); closePane(); return giveAnswer; }, done: personAsked }); },
	"ask-unlink": (sessionId) => openBox({ title: "unlink", icon: "remove", text: "q-unlink", ok: "unlink", danger: true, extra: aboutBlock("session", hubModel.get("sessions", sessionId)), then: async () => { await hubRig.send("unlink-device", { device: sessionId }); hubState.openWindows = hubState.openWindows.filter((openId) => openId !== sessionId); showIndex(); } }),
	"ask-leave-group": (groupId) => openBox({ title: "leave-group", icon: "logout", text: "q-leave-group", ok: "leave-group", danger: true, extra: aboutBlock("group", { ...hubModel.get("groups", groupId), note: "" }), then: async () => { await hubRig.send("leave-group", { group: groupId }); hubState.onlyGroup = ""; showIndex(); } }),
	"ask-create-group": () => openBox({ title: "create-group", icon: "group", text: "q-create-group", fields: [{ name: "name", kind: "text", required: true }], showsResult: true, then: async (formValues) => { await hubRig.send("create-group", formValues); commandActions.mode("groups"); } }),
	"ask-choose-group": (sessionId) => openBox({ title: "add-to-group", icon: "add", text: "q-choose-group", extra: aboutBlock("session", rowOf(`sessions/${sessionId}`)), fields: [{ name: "group", kind: "choice", options: hubModel.all("groups"), required: true }], then: (formValues) => hubRig.send("link-device", { device: sessionId, group: formValues.group }) }),
	"ask-invite": (groupId) => openBox({ title: "invite", icon: "add", text: "q-invite", fields: [{ name: "who", kind: "text", required: true }], then: (formValues) => hubRig.send("group-invite-member", { group: groupId, ...formValues }) }),
	"ask-link": () => openBox({ title: "link", icon: "link", text: "q-link", fields: [{ name: "rig", kind: "text", required: true }], then: (formValues) => hubRig.send("try-link", formValues) }),
	"ask-message": (sessionId) => openBox({ title: "message", icon: "message", text: "q-message", ok: "send", extra: aboutBlock("session", rowOf(`sessions/${sessionId}`)), fields: [{ name: "text", kind: "long", required: true }], then: (formValues) => sendAction("message", sessionId, formValues) }),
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
	"ask-give-work": () => openBox({ title: "give-work", icon: "line", text: "q-give-work", ok: "send", fields: [{ name: "member", kind: "choice", options: ["", ...hubModel.all("people").filter((personRow) => personRow.role === "member").map((personRow) => personRow.name)] }, { name: "text", kind: "long", required: true }], then: (formValues) => askWork({ ask: "give", ...formValues }), done: WORK_ASKED }),
	"ask-work-order": (itemId) => askAboutItem("order", itemId),
	"ask-work-withdraw": (itemId) => askAboutItem("withdraw", itemId),
	"ask-launch": () => openBox({ title: "launch", icon: "add", text: "q-launch", ok: "launch", fields: [{ name: "member", kind: "choice", options: hubModel.all("people").filter((personRow) => personRow.role === "member").map((personRow) => personRow.name), required: true }, { name: "goal", kind: "long", required: true }], showsResult: true, then: async (formValues) => { const { device: sessionId } = await hubRig.send("execute-action", { action: "launch", ...formValues }); await rowAppears("sessions", sessionId); hubModel.get("sessions", sessionId) && showSession(sessionId); } }),
	"ask-run": (actionId, _, formValues = {}) => { const actionRow = hubModel.get("actions", actionId); openBox({ id: `run-${actionId}`, title: "run", icon: "run", text: actionRow.fields.length ? "q-run" : null, ok: "run", extra: aboutBlock("action", actionRow), fields: actionRow.fields, values: formValues, blocksOf: blocksOfPart(actionRow.part), showsResult: true, then: async (sentValues) => {
		if (!actionRow.part) { return showTask(startTask(actionId, "Rig owner")); }
		const answeredBlocks = await callBlocks(actionRow.part, actionRow.call, sentValues);
		return answeredBlocks.length ? showPart(actionRow.part, answeredBlocks) : sayDone(actionRow.name);
	} }); },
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
const askPerson = (personId, personData) => {
	const knownOrganisations = hubModel.all("groups").filter((groupRow) => groupRow.kind === "organisation").map((groupRow) => ({ id: groupRow.id.replace(/^organisation:/, ""), name: groupRow.name }));
	return openBox({ id: "person", title: personId ? "change-person" : "add-person", icon: "person", text: personData.asksOthers ? "q-person-others" : "q-person", ok: "save-person", values: personData, fields: [
		{ name: "name", kind: "text", required: true }, { name: "email", kind: "text", required: !personId },
		{ name: "organisation", ...knownOrganisations.length ? { kind: "choice", options: knownOrganisations } : { kind: "text" }, required: true },
		{ name: "position", kind: "text" }, { name: "language", kind: "text" },
		{ name: "tier", kind: "choice", options: ["tier-moot", "tier-contact", "tier-client", "tier-admin", ...(mayCall("person-save:tier-owner") ? ["tier-owner"] : [])], required: true }, { name: "scopes", kind: "text" }],
		then: (formValues) => hubRig.send("person-save", { id: personId, ...formValues }), done: personAsked });
};
/** Planned work is written by the coordinator, so what a person asks of it is left there and the person is told so. */
const WORK_ASKED = { title: "give-work", icon: "check", text: "s-work-asked" };
const askWork = async (askValues) => {
	await hubRig.send("dispatch-ask", askValues);
	mayCall("asks-read") && loadAsks();
};
const askAboutItem = (askName, itemId) => openBox({ title: `work-${askName}`, icon: "line", text: `q-work-${askName}`, ok: "send", extra: aboutBlock("record", hubModel.get("board", itemId)), fields: [{ name: "text", kind: "long", required: true }], then: (formValues) => askWork({ ask: askName, item: itemId, ...formValues }), done: WORK_ASKED });
const sendAction = (actionName, sessionId, actionValues = {}) => hubRig.send("execute-action", { action: actionName, device: sessionId, ...actionValues });
/** The answer of a command may come before the pushed change it caused. */
const rowAppears = (setName, rowId) => new Promise((endWait) => {
	const lookForRow = () => { if (hubModel.get(setName, rowId)) { hubModel.removeEventListener("change", lookForRow); endWait(); } };
	hubModel.addEventListener("change", lookForRow);
	setTimeout(() => { hubModel.removeEventListener("change", lookForRow); endWait(); }, 5000);
	lookForRow();
});
hubPlane.onCommand((commandEvent) => { const { command: commandName, target: pressedNode, data: commandData } = commandEvent.detail, commandAnswer = commandActions[commandName]?.(pressedNode?.dataset?.arg, pressedNode, commandData); if (!(commandAnswer instanceof Promise)) { return; } hubPlane.waitFor(pressedNode, commandAnswer); commandAnswer.catch((commandError) => openBox({ title: "refused", icon: "warn", ...(commandError.isUnsent ? { text: "s-offline" } : { extra: [el("p", null, commandError.detail ?? commandError.message), ...commandError.siteLink ? [el("div", { class: "address" }, linkNode(commandError.siteLink, commandError.siteLink))] : []] }) })); });
hubModel.addEventListener("change", drawAll);
// the icon of the installed application: not every browser has the number, and one may refuse it
hubModel.addEventListener("change", () => navigator.setAppBadge?.(waitingCount()).catch(() => {}));

/* ---- the install as an application ---- */
let installOffer = null, isInstalled = false;
/** Whether the Hub runs in a browser that does not have it as an application yet, as far as the browser says. */
const isInstallable = () => hubRig.isLive && !isInstalled && matchMedia("(display-mode: browser)").matches;
// the offer of the browser waits until a person asks for it
addEventListener("beforeinstallprompt", (offerEvent) => { offerEvent.preventDefault(); installOffer = offerEvent; });
addEventListener("appinstalled", () => { isInstalled = true; paneMenus.draw(); });

/* ---- the files kept in the browser, and a new version of them ---- */
let hubWorker = null;
/** Whether the line of a session, or a form anywhere in the page, holds text that is not sent. */
const isWriting = () => currentScreen?.screen.querySelector("[name=say]")?.value || hasTouchedForm(hubPlane.element);
const hasUnsentText = () => isWriting() || [...hubState.unsentLines.values()].some(Boolean);
const isTyping = () => currentScreen && (hubPlane.view !== currentScreen || isWriting());
/** A text not sent is asked about before another page takes the place of this one. */
const askLeaving = (leaveEvent) => { hasUnsentText() && leaveEvent.preventDefault(); };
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
hubPlane.element.append(el("net-line", { class: "offline", role: "status" }, el("span", { "data-t": "s-offline" }), buttonNode("retry", "retry", { look: "command" })));
hubPlane.element.append(el("net-line", { class: "version", role: "status" }, el("span", { "data-t": "s-new-version" }), buttonNode("new-version", "new-version", { look: "command" })));
const lookedName = el("b");
hubPlane.element.append(el("net-line", { class: "look", role: "status" }, el("span", { "data-t": "s-looking" }), lookedName, buttonNode("look-end", "look-end", { look: "command" })));
isDemo && hubPlane.element.append(el("net-line", { class: "demo", role: "status" }, el("span", { "data-t": "s-demo" }), buttonNode("login", "login", { look: "command" })));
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
	if (addressKind === "manage") {
		const sessionId = decodeURIComponent(addressRest);
		if (rowOf(`sessions/${sessionId}`) || !mayCall("session-open") || isHidden("sessions")) { return showSession(sessionId); }
		showIndex();
		await bringSession(sessionId).catch((openError) => openError.isUnsent || stateScreens.unknown());
	} else if (addressKind === "open") {
		// the start of the installed Hub, and the shortcuts of its icon. The address goes, so that the same one opens again
		history.replaceState(history.state, "", location.pathname + location.search);
		if (addressRest === "questions" && !isHidden("questions")) { return commandActions.mode("questions"); }
		if (addressRest === "find") { return commandActions["open-find"](); }
		showIndex();
		addressRest === "ask-team" && mayCall("question-ask") && commandActions["ask-team"]();
	} else if (addressKind === "task") {
		if (!mayCall("tasks-read")) { return stateScreens.unknown(); }
		showTask(decodeURIComponent(addressRest));
	} else if (addressKind === "run") {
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
const signInWord = new URLSearchParams(location.search).get("sign-in");
let refusedAddress = signInWord === "refused" ? new URLSearchParams(`who=${location.hash.slice(1)}`).get("who") : null;
/** The way of a sign-in that the service no longer knows, empty where none was kept, or null with no such sign-in. */
let expiredWay = signInWord === "expired" ? sessionStorage.getItem("portal.way") ?? "" : null;
sessionStorage.removeItem("portal.way");
if (refusedAddress !== null || expiredWay !== null) { history.replaceState(null, "", location.pathname); }
// a sign-in at a provider comes back to the start page: the address asked for before it stands again
const askedAddress = sessionStorage.getItem("portal.asked");
sessionStorage.removeItem("portal.asked");
if (askedAddress && location.hash.length < 2) { history.replaceState(null, "", location.pathname + location.search + askedAddress); }
/** The box of a refused sign-in: why, the address where the provider proved one, and who is signed in now, or nobody. */
const showRefusal = (signedNow) => {
	if (refusedAddress === null) { return; }
	const isAddress = /^[^\s@]+@[^\s@]+$/.test(refusedAddress);
	openBox({ title: "refused", icon: "warn", text: "s-sign-refused", extra: el("dl", { class: "card menu-facts" },
		isAddress ? el("div", null, el("dt", { "data-t": "refused-address" }), el("dd", null, el("span", { class: "address" }, refusedAddress))) : null,
		el("div", null, el("dt", { "data-t": "signed-now" }), el("dd", null, signedNow ? el("span", { class: "signed-now" }, [...new Set([signedNow.name, signedNow.email])].filter(Boolean).join(", ")) : el("span", { "data-t": "nobody-signed" })))
	), ...isAddress && { text: "s-address", ok: "ask-access", fields: [{ name: "access-note", kind: "long" }], then: ({ "access-note": noteText }) => hubRig.send("access-request", { note: noteText ?? "" }), done: { title: "ask-access", icon: "check", text: "s-asked" } } });
	refusedAddress = null;
};
/** Nothing that a person has chosen, opened or found stays for the next one. */
const leavePerson = () => {
	clearTimeout(searchTimer);
	dropFrames();
	Object.assign(hubState, { ownSites: {}, listPlaces: new Map(), unsentLines: new Map(), outsideWords: new Map(), showAgain: null, findText: "", findKind: "", pickedPath: null, openGroup: "", onlyGroup: "", openFolders: new Set(), openWindows: [], roleList: [], boardState: "running", boardPage: { counts: {}, more: false }, stuckPage: null, runState: "failed", runsPage: null, closedPage: null, asksPage: null, asksLoad: null, askFolds: new Map(), partList: [], openPart: null, partBrought: new Map(), broughtLoads: new Map(), heldItems: new Map(), productCards: new Map(), loadFaults: new Map() });
};
/** A link to a task or a page of the rig's own sites opens it here, and a link to a site of the frames opens as a window. A press that asks the browser for a tab stays its own, and so does the link in a box. */
document.addEventListener("click", (clickEvent) => {
	const pressedLink = clickEvent.target.closest("a[target]");
	if (!pressedLink || clickEvent.metaKey || clickEvent.ctrlKey || clickEvent.shiftKey || pressedLink.closest("modal-screen")) { return; }
	const { origin: linkOrigin, pathname: linkPath } = new URL(pressedLink.href), isRead = mayCall("outside-read") && !pressedLink.closest("screen.document .address");
	const [, taskId] = isRead && linkOrigin === hubState.ownSites.jira && linkPath.match(/^\/browse\/([A-Z][A-Z0-9_]*-\d+)$/) || [];
	const [, pageId, spaceKey, pageTitle] = isRead && linkOrigin === hubState.ownSites.confluence && linkPath.match(/^\/wiki\/(?:spaces\/[^/]+\/pages\/(\d+)(?:\/.*)?|display\/(~?[A-Za-z0-9]+)\/([^/]+))$/) || [];
	if (!taskId && !pageId && !spaceKey && !isFramed(pressedLink.href)) { return; }
	clickEvent.preventDefault();
	if (taskId || pageId || spaceKey) {
		// a title in an address has a plus for each space
		pressedLink.mltAnswer || hubPlane.command("open-linked", pressedLink, taskId ? `jira/${taskId}` : `confluence/${pageId ?? `${spaceKey}/${new URLSearchParams(`title=${pageTitle.replaceAll("&", "%26")}`).get("title")}`}`);
		return;
	}
	const linkText = pressedLink.textContent.trim();
	showFrame(pressedLink.href, linkText && !linkText.startsWith("https://") ? linkText : pressedLink.host, true);
});
hubRig.open({
	// nobody waits for it: the setup kept from last time is on screen already, and stays where the rig cannot read its own
	onConnect: () => {
		// the files of the Hub are deployed with the service, so its return is the moment to look for a new version
		hubWorker?.update().catch(() => {});
		return hubRig.readSetup(hubSetup.stamp ?? null).then(async (rigSetup) => { if (rigSetup) { await applySetup(rigSetup); paneMenus.draw(); } }, () => {});
	},
	onSession(signedUser) {
		hubState.codeRequest = null;
		const lookedId = signedUser.looker ? signedUser.account : "", isLookChanged = lookedId !== signedPerson.lookedId, isArriving = isLookChanged || !hubState.showAgain;
		// a look begins or ends: the window starts anew, and the own one with what was chosen there
		if (isLookChanged) {
			stateScreens.connecting();
			leavePerson();
			Object.assign(hubState, { showAgain: showIndex, roleId: "", ...!lookedId && { roleId: windowValues.get("role", ""), onlyGroup: windowValues.get("only", "") } });
			dropBrought([]);
			[...FOUND_SETS, "board", "stuck", "runs", "closed", "asks", "actions"].forEach((setName) => hubModel.fill(setName, []));
		}
		const isKept = signedUser.role === keptRole(), isRoleChanged = signedUser.role !== hubState.roleId;
		signedPerson = { id: "me", account: signedUser.account, name: signedUser.name, note: signedUser.email, tier: signedUser.type, lists: signedUser.lists, offers: signedUser.offers, lookedId };
		hubPlane.element.dataset.look = lookedId && "open"; setText(lookedName, signedUser.name);
		Object.assign(hubState, { loadFaults: new Map(), productCards: new Map(), pickedPath: null, openGroup: "", shownAccess: null, roleId: signedUser.role, roleList: signedUser.roles.map((roleRow) => ({ ...roleRow, group: hubModel.get("groups", roleRow.id)?.id ?? "" })) });
		hubState.onlyGroup = roleNow()?.group || (isKept && rowOf(`groups/${hubState.onlyGroup}`) ? hubState.onlyGroup : "");
		// in a look the own choice stays kept for the way back
		if (!lookedId) { windowValues.set("role", signedUser.role); windowValues.set("only", hubState.onlyGroup); }
		if (isHidden(hubState.indexMode)) { hubState.indexMode = "home"; }
		if (hubState.runState === "closed" && !mayCall("closed-read")) { hubState.runState = "failed"; }
		// what was asked for in the role before goes, and is asked for again
		if (isRoleChanged) {
			dropFrames();
			Object.assign(hubState, { heldItems: new Map(), partList: [], stuckPage: null, runsPage: null, closedPage: null, asksPage: null, asksLoad: null });
			dropBrought([]);
			if (hubRig.isLive) { [...FOUND_SETS, "board", "stuck", "runs", "closed", "asks"].forEach((setName) => hubModel.fill(setName, [])); searchRig(); }
			(["document", "frame"].includes(currentScreen?.name) || (currentScreen?.name === "session" && !rowOf(`sessions/${currentScreen.recordId}`))) && showIndex();
		}
		if (signedUser.type === "tier-moot") { stateScreens.account(); return showRefusal(signedUser); }
		// a list on screen counts as opened anew, so it is asked for again
		currentScreen?.name === "index" && (currentScreen.shownMode = "");
		["index", "session", "task", "lines", "document", "part", "frame"].includes(currentScreen?.name) ? drawAll() : (hubState.showAgain ?? openAddress)();
		showRefusal(signedUser.looker ?? signedUser);
		// without them a link to the rig's own sites opens in a tab, as any other
		mayCall("outside-sites") && hubRig.readSites().then((ownSites) => { hubState.ownSites = ownSites; }, () => {});
		// a list of asks on screen has asked by itself
		const isAsksShown = currentScreen?.name === "index" && hubState.indexMode === "asks";
		// nobody asked for these by hand, so one that fails is said on the dashboard and covers nothing
		const partsLoad = loadParts().then(() => {
			if (isRoleChanged && currentScreen?.name === "part") { return showPart(hubState.openPart.id); }
			const openTools = hubState.partList.filter((offeredPart) => offeredPart.start !== "");
			// one tool and none of the team's work: the person stands in that tool at once, unless they have begun something here
			return isArriving && openTools.length === 1 && !mayCall("tasks-read") && hubModel.all("sessions").length === 0 && currentScreen.name === "index" && hubState.indexMode === "home" && !hubState.pickedPath && !hubState.findText && !isTyping() ? showPart(openTools[0].id) : undefined;
		});
		for (const [loadName, startedLoad] of [["parts", partsLoad], ["tasks", hubRig.readTasks(signedUser)], ["asks", mayCall("asks-read") && !isAsksShown ? loadAsks(undefined, false) : Promise.resolve()]]) { startedLoad.catch((loadError) => { if (loadError.isUnsent) { return; } hubState.loadFaults.set(loadName, loadError.detail ?? loadError.message); drawAll(); }); }
		hubState.indexMode === "dispatch" && loadBoard().catch((loadError) => openBox({ title: "refused", icon: "warn", extra: el("p", null, loadError.detail ?? loadError.message) }));
	},
	onAccount: ({ providers: offeredWays }) => {
		leavePerson();
		Object.assign(hubState, { signInWays: offeredWays, keyLine: "", keyWay: "", loginEmail: "" });
		signedPerson.lookedId = ""; hubPlane.element.dataset.look = "";
		// the connection may drop while the person reads the mail: the code they type is still for the same ask
		hubState.codeRequest ? currentScreen?.name === "login" || commandActions["login-step"]("mail-code") : commandActions.login();
		showRefusal(null);
		if (expiredWay !== null) {
			const wayName = expiredWay;
			openBox({ title: "login", icon: "key", text: "s-sign-expired", ...offeredWays.includes(wayName) && { ok: wayName, then: () => hubRig.signIn(wayName) } });
			expiredWay = null;
		}
	},
	onState(netState) {
		hubPlane.element.dataset.net = netState;
		// what the person reads or types stays on screen, with a line that says there is no connection
		if (netState === "offline" && !hubState.showAgain && !isTyping() && currentScreen?.name !== "offline") { stateScreens.offline(); }
		if (netState === "connecting" && !currentScreen) { stateScreens.connecting(); }
	}
});
addEventListener("hashchange", openAddress);
// a screen over the list, the pane where it covers the screen, and a box: each is a step for Back
const paneShade = hubPlane.element.querySelector("pane-shade");
const isPaneOver = () => getComputedStyle(paneShade).display !== "none";
const backSteps = new BackSteps({
	readDepth: () => (currentScreen?.name !== "index" && WORK_SCREENS.includes(currentScreen?.name)) + hubState.linkTrail.length + isPaneOver() + (hubPlane.view !== currentScreen),
	stepBack: () => {
		if (hubPlane.view !== currentScreen) {
			if (hasTouchedForm(hubPlane.view.screen)) { return false; }
			closeBox();
		} else if (isPaneOver()) { closePane(); } else if (hubState.linkTrail.length > 0) {
			const { trailScreen, pickedPath, showAgain } = hubState.linkTrail.at(-1);
			// before the screen is taken: where it is closed to the person by now, the list says what holds instead
			Object.assign(hubState, { pickedPath, showAgain });
			takeScreen(trailScreen, hubState.linkTrail.slice(0, -1));
			trailScreen.release();
			// a line not sent stands in its field again
			hubState.unsentLines.delete(trailScreen.recordId);
			resetPane();
		} else { showIndex(); }
		return true;
	}
});
const stepObserver = new MutationObserver(() => backSteps.update());
stepObserver.observe(hubPlane.element, { childList: true });
stepObserver.observe(hubPlane.context, { attributes: true, attributeFilter: ["class"] });
addEventListener("beforeunload", askLeaving);

hubRig.isLive ||
// Stands in for pushed changes: a running task writes, ends, and lets the next one in its line start.
setInterval(() => {
	for (const taskRow of hubModel.all("tasks").filter((otherTask) => otherTask.state === "running")) {
		if (taskRow.log.length > 14) {
			hubModel.put("tasks", { id: taskRow.id, state: "done", exitStatus: 0, log: [...taskRow.log, "Exit status 0."] });
			const nextTask = hubModel.all("tasks").find((otherTask) => otherTask.line === taskRow.line && otherTask.state === "queued");
			nextTask && hubModel.put("tasks", { id: nextTask.id, state: "running", log: ["Started."] });
		} else { hubModel.put("tasks", { id: taskRow.id, log: [...taskRow.log, `Step ${taskRow.log.length} of 14 is done.`] }); }
	}
}, 1500);
