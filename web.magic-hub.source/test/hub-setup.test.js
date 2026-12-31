// Runs in hub-setup.html: the pages that need no script, and the setup of the Hub for everyone. A case passes when its function returns, and fails when it throws.

import { assertEqual, loadFrame, runCases } from "./hub-stage.js";

const SVG_LOGO = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"40\" height=\"10\"><path d=\"M0 0h40v10H0z\"/></svg>";
const styleOf = (hubStage, nodeSelector) => hubStage.frameWindow.getComputedStyle(hubStage.findAll(nodeSelector)[0]);
const lookNow = (hubStage) => hubStage.findAll("link#look")[0].getAttribute("href").split("/").pop();
const isPaneLeft = (hubStage) => hubStage.findAll("context-screen")[0].getBoundingClientRect().left < 1;

/** How well a text is read on its background, from 1 to 21. Both are as the browser gives them, `rgb(1, 2, 3)`. */
function contrastOf(...colourTexts) {
	const [greaterLight, lesserLight] = colourTexts.map((colourText) => {
		const [redPart, greenPart, bluePart] = colourText.match(/[\d.]+/g).map((partText) => partText / 255).map((partLevel) => partLevel <= 0.04045 ? partLevel / 12.92 : ((partLevel + 0.055) / 1.055) ** 2.4);
		return 0.2126 * redPart + 0.7152 * greenPart + 0.0722 * bluePart;
	}).sort((oneLight, otherLight) => otherLight - oneLight);
	return (greaterLight + 0.05) / (lesserLight + 0.05);
}

/** A page in a frame that runs no script, as in a browser with JavaScript switched off. */
async function openWithoutScript(pageAddress) {
	const frameNode = document.createElement("iframe");
	frameNode.setAttribute("sandbox", "allow-same-origin");
	await loadFrame(frameNode, pageAddress);
	const { contentDocument: pageDocument, contentWindow: pageWindow } = frameNode;
	const shownScreen = pageDocument.elementFromPoint(640, 425).closest("screen"), wordsLink = pageDocument.querySelector("link[href$='words.css']");
	return {
		shownScreen, headStyle: pageWindow.getComputedStyle(shownScreen.querySelector("screen-head")), iconStyle: pageWindow.getComputedStyle(shownScreen.querySelector("view-image"), "::before"),
		textOf: (nodeSelector) => [...shownScreen.querySelectorAll(nodeSelector)].filter((textNode) => textNode.checkVisibility()).map((textNode) => textNode.textContent),
		/** Loads the words the web server gives a browser that asks for this language first. */
		askLanguage(hubStage, wordsAddress) {
			wordsLink.href = wordsAddress;
			return hubStage.until(() => wordsLink.sheet?.href.endsWith(wordsAddress), "the words");
		}
	};
}

async function openSetup(hubStage, keptSetup) {
	await hubStage.open(keptSetup && { keptValues: { "sample.setup": JSON.stringify(keptSetup) } });
	await hubStage.pressEntry("this-rig/hub-setup");
	await hubStage.find("screen.setup form");
}
const fieldInput = (fieldName, inputPart = "input") => `screen.setup form-row:has(> label.label-${fieldName}) ${inputPart}`;

/** Saves, and gives what the rig then holds. The form is made anew after it. */
async function saveSetup(hubStage) {
	const oldForm = await hubStage.find("screen.setup form");
	await hubStage.press("screen.setup button.button-save");
	await hubStage.until(() => !oldForm.isConnected && hubStage.findAll("screen.setup form")[0], "the form after it is saved");
	return JSON.parse(localStorage.getItem("sample.setup"));
}

async function chooseFile(hubStage, fieldName, fileParts, fileName, fileType) {
	const { frameWindow } = hubStage, fileList = new frameWindow.DataTransfer();
	fileList.items.add(new frameWindow.File(fileParts, fileName, { type: fileType }));
	const inputNode = await hubStage.find(fieldInput(fieldName));
	inputNode.files = fileList.files;
	inputNode.dispatchEvent(new frameWindow.Event("input", { bubbles: true }));
}

const footHeight = (hubStage) => hubStage.findAll("screen.setup screen-foot")[0].offsetHeight;

await runCases({
	async "with no JavaScript a whole screen says so"(hubStage) {
		const { shownScreen, headStyle, iconStyle, textOf, askLanguage } = await openWithoutScript("../index.html");
		assertEqual([shownScreen.className, textOf("header-logo"), textOf("screen-foot")], ["javascript", ["Magic Hub"], [location.hostname]], "the screen");
		assertEqual(textOf("status-body p"), ["Magic Hub needs JavaScript. Please switch it on in your browser."], "what it says");
		for (const [languageName, saidText] of [["ru", "Для Magic Hub нужен JavaScript. Пожалуйста, включите его в браузере."], ["de", "Magic Hub braucht JavaScript. Bitte schalten Sie es im Browser ein."], ["it", "Magic Hub richiede JavaScript. Attivalo nel browser."]]) {
			await askLanguage(hubStage, `words-${languageName}.css`);
			assertEqual(textOf("status-body p"), [saidText], `what it says in ${languageName}`);
		}
		assertEqual(headStyle.backgroundColor, "rgb(153, 0, 0)", "its head");
		assertEqual([iconStyle.maskImage.includes("/i/tools.svg"), iconStyle.opacity], [true, "1"], "its icon, in the full colour");
	},

	async "an address that does not exist has a page of its own, with no script"(hubStage) {
		const { shownScreen, headStyle, textOf, askLanguage } = await openWithoutScript("../page-unknown.html");
		assertEqual([shownScreen.className, textOf("header-logo"), textOf("screen-foot")], ["unknown", ["Magic Hub"], [location.hostname]], "the screen");
		assertEqual(textOf("p, a"), ["There is nothing at this address, or the rig does not answer now.", "Open Magic Hub"], "what it says");
		for (const [languageName, ...saidTexts] of [["ru", "По этому адресу ничего нет, или машина сейчас не отвечает.", "Открыть Magic Hub"], ["de", "Unter dieser Adresse gibt es nichts, oder die Maschine antwortet gerade nicht.", "Magic Hub öffnen"], ["it", "A questo indirizzo non c’è nulla, oppure la macchina ora non risponde.", "Apri Magic Hub"]]) {
			await askLanguage(hubStage, `words-${languageName}.css`);
			assertEqual(textOf("p, a"), saidTexts, `what it says in ${languageName}`);
		}
		assertEqual(headStyle.backgroundColor, "rgb(119, 85, 85)", "its head");
	},

	async "what concerns the whole rig is a menu of the owner alone"(hubStage) {
		await hubStage.open();
		await hubStage.findEntry("this-rig/hub-setup");
		assertEqual(hubStage.entryKeys("this-rig"), ["hub-setup", "operations:actions", "administration:people", "foreign-projects", "configuration:config", "rig-consoles:consoles"], "entries");
		await hubStage.pressEntry("this-rig/configuration:config");
		await hubStage.find("index-menu button[data-arg=config][aria-pressed=true]");
		await hubStage.pressEntry("this-rig/hub-setup");
		await hubStage.find("screen.setup");
		await hubStage.actIn("tier-client:tier-client:product-g1");
		await hubStage.find("screen.index");
		await hubStage.absent("[data-menu=this-rig]");
	},

	async "what the owner sets is the default of whoever chose nothing"(hubStage) {
		await openSetup(hubStage);
		await hubStage.type(fieldInput("colour-back", "input[type=text]"), "#ffffff");
		await hubStage.type(fieldInput("colour-front", "input[type=text]"), "#0099dd");
		await hubStage.type(fieldInput("colour-pane", "input[type=text]"), "#003355");
		await hubStage.press(fieldInput("default-look", "input[value=simple]"));
		await hubStage.press(fieldInput("default-side", "input[value=left]"));
		await hubStage.press(fieldInput("look-boring"));
		const savedSetup = await saveSetup(hubStage);
		assertEqual(savedSetup, { colourBack: "#ffffff", colourFront: "#0099dd", colourPane: "#003355", look: "simple", side: "left", closedLooks: ["boring"] }, "what the rig holds");

		await hubStage.open({ keptValues: { "sample.setup": JSON.stringify(savedSetup) } });
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-simple.css" && hubStage.findAll("screen.index").length === 1, "the default look");
		assertEqual([styleOf(hubStage, "screen.index > screen-head").backgroundColor, styleOf(hubStage, "screen.index").backgroundColor, styleOf(hubStage, "context-screen").backgroundColor], ["rgb(0, 153, 221)", "rgb(255, 255, 255)", "rgb(0, 51, 85)"], "the colours");
		assertEqual(isPaneLeft(hubStage), true, "the side of the menu");
		await hubStage.findEntry("interface/interface-look-everyone:");
		assertEqual(hubStage.entryKeys("interface").filter((entryKey) => entryKey.startsWith("interface-look")), ["interface-look-everyone:", "interface-look:baseline", "interface-look:soft", "interface-look:simple", "interface-look:desktop"], "the looks offered");
	},

	async "a person's own choice goes first, and never brings back a look that is not offered"(hubStage) {
		const keptSetup = { "sample.setup": JSON.stringify({ look: "simple", side: "left", closedLooks: ["boring", "simple"] }) };
		await hubStage.open({ keptValues: { ...keptSetup, "portal.look": "desktop", "portal.side": "right" } });
		await hubStage.find("screen.index");
		await hubStage.until(() => localStorage.getItem("portal.setup") === keptSetup["sample.setup"], "the setup read");
		assertEqual([lookNow(hubStage), isPaneLeft(hubStage)], ["mlt-style-desktop.css", false], "own choice");
		await hubStage.findEntry("interface/interface-look-everyone:");
		assertEqual(hubStage.entryKeys("interface").filter((entryKey) => /^interface-look:(simple|boring)/.test(entryKey)), ["interface-look:simple"], "the default is offered whatever its box says");
		await hubStage.pressEntry("interface/interface-look-everyone:");
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-simple.css", "the common look again");
		await hubStage.pressEntry("interface/interface-side-everyone:");
		await hubStage.until(() => isPaneLeft(hubStage), "the common side again");
		await hubStage.open({ keptValues: { ...keptSetup, "portal.look": "boring" } });
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-simple.css", "the default in place of a look taken away");
	},

	async "a side that the page kept in its earlier words holds, and is the one marked"(hubStage) {
		await hubStage.open({ keptValues: { "sample.setup": JSON.stringify({ side: "right" }), "portal.side": "left" } });
		await hubStage.until(() => hubStage.findAll("screen.index").length === 1 && isPaneLeft(hubStage), "the side chosen before");
		assertEqual((await hubStage.findEntry("interface/interface-side-start:start")).getAttribute("aria-checked"), "true", "the choice marked");
		await hubStage.pressEntry("interface/interface-side-end:end");
		await hubStage.until(() => !isPaneLeft(hubStage), "the other side");
	},

	async "on another style the name, the logo and the line at the foot stay, and the colours are those of the style"(hubStage) {
		const keptSetup = { "sample.setup": JSON.stringify({ colourFront: "#0099dd", colourPane: "#003355", footLine: "Lamps and Sons", logo: `data:image/svg+xml,${encodeURIComponent(SVG_LOGO)}` }) };
		const readPage = () => ["screen.index > screen-head", "context-screen"].map((backSelector) => styleOf(hubStage, backSelector).backgroundColor);
		await hubStage.open({ keptValues: keptSetup });
		await hubStage.find("screen.index > screen-head");
		await hubStage.until(() => readPage()[0] === "rgb(0, 153, 221)", "the colours of the organisation on the default style");
		await hubStage.pressEntry("interface/interface-look:desktop");
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-desktop.css" && ["rgb(0, 34, 170)", "rgb(20, 47, 143)"].includes(readPage()[0]), "the head in the colour of the other style, in the light or in the dark");
		assertEqual([readPage()[1] === "rgb(0, 51, 85)", hubStage.findAll("screen.index header-logo img").length, hubStage.texts("screen.index screen-foot")[0]], [false, 1, "Lamps and Sons"], "the pane, the logo, the line");
		await hubStage.pressEntry("interface/interface-look-everyone:");
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-baseline.css" && readPage()[1] === "rgb(0, 51, 85)", "the colours again on the default style");
	},

	async "a page made with styles of its own takes them for the default style alone"(hubStage) {
		const openOwn = (keptValues) => hubStage.open({ keptValues, changePage: (pageText) => pageText.replaceAll("mlt-style-baseline.css", "mlt-style-baseline-own.css") });
		await openOwn({});
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-baseline-own.css" && hubStage.findAll("screen.index").length === 1, "the own style where nothing is set");
		await hubStage.findEntry("interface/interface-look-everyone:");
		assertEqual(hubStage.entryKeys("interface").filter((entryKey) => entryKey.includes("-own")), [], "a style of its own is no choice");
		await hubStage.pressEntry("interface/interface-look:soft");
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-soft.css", "another style as it is bundled");
		await openOwn({ "sample.setup": JSON.stringify({ look: "soft" }) });
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-soft-own.css", "the own one of another default style");
		await openOwn({ "sample.setup": JSON.stringify({ look: "soft" }), "portal.look": "baseline" });
		await hubStage.until(() => lookNow(hubStage) === "mlt-style-baseline.css" && hubStage.findAll("screen.index").length === 1, "baseline as it is bundled, where another one is the default");
	},

	async "a text stays readable on every colour entered"(hubStage) {
		await hubStage.open();
		await hubStage.findEntry("interface/interface-look-everyone:");
		const lookNames = hubStage.entryKeys("interface").filter((entryKey) => /^interface-look:./.test(entryKey)).map((entryKey) => entryKey.split(":")[1]);
		assertEqual(lookNames.length > 1, true, "the styles were read from the menu");
		const enteredBrands = [["#ffffff", "#ffee00", "#eeeeee", "#fafafa"], ["#ffffff", "#0099dd"], ["#101418", "#0a1a2a", "#0099dd", "#222222"], [undefined, "#777777", "#808080"]];
		for (const [lookName, [colourBack, colourFront, colourPane, colourInk]] of lookNames.flatMap((offeredLook) => enteredBrands.map((enteredBrand) => [offeredLook, enteredBrand]))) {
			await hubStage.open({ keptValues: { "sample.setup": JSON.stringify({ look: lookName, colourBack, colourFront, colourPane, colourInk }) } });
			await hubStage.until(() => lookNow(hubStage) === `mlt-style-${lookName}.css` && hubStage.findAll("index-header > span").length > 0, "the list");
			for (const [textSelector, backSelector, leastContrast = 4.5] of [["screen.index > screen-head", "screen.index > screen-head", 3], ["context-screen", "context-screen"], ["screen.index", "screen.index"], ["index-header", "index-header", 3], ["menu-block button", "menu-block button"], ["index-menu > button[aria-pressed=true]", "index-menu > button[aria-pressed=true]", 3]]) {
				const readContrast = contrastOf(styleOf(hubStage, textSelector).color, styleOf(hubStage, backSelector).backgroundColor);
				assertEqual(readContrast >= leastContrast, true, `${textSelector} in ${lookName} with ${colourBack}, ${colourFront}, ${colourPane}, ${colourInk}: ${readContrast.toFixed(2)}`);
			}
		}
	},

	async "a logo stands in the head of every screen, until it is taken away"(hubStage) {
		await openSetup(hubStage);
		await chooseFile(hubStage, "logo", ["no picture"], "logo.svg", "image/svg+xml");
		await new Promise((resolve) => setTimeout(resolve, 100));
		await hubStage.press("screen.setup button.button-save");
		await hubStage.find(fieldInput("logo", "form-error.wrong"));
		await chooseFile(hubStage, "logo", [SVG_LOGO], "logo.svg", "image/svg+xml");
		await hubStage.press(fieldInput("logo-tint"));
		await hubStage.until(() => hubStage.findAll(fieldInput("logo", "form-error.wrong")).length === 0, "the mark gone");
		await new Promise((resolve) => setTimeout(resolve, 100));
		const savedSetup = await saveSetup(hubStage);
		assertEqual([savedSetup.logo, savedSetup.isLogoTinted], [`data:image/svg+xml;base64,${btoa(SVG_LOGO)}`, true], "the logo kept");
		assertEqual(hubStage.findAll("header-logo").filter((logoPlace) => !logoPlace.querySelector("img")).length, 0, "heads left without the logo");
		await hubStage.press("screen.setup header-side button.button-close");
		const logoNode = await hubStage.find("screen.index header-logo img");
		await logoNode.decode();
		assertEqual([logoNode.alt, logoNode.title, logoNode.className, logoNode.naturalWidth, hubStage.texts("screen.index header-logo")], ["Magic Hub", "Magic Hub", "tinted", 40, [""]], "the logo shown");
		await hubStage.pressEntry("this-rig/hub-setup");
		await hubStage.press(fieldInput("drop-logo"));
		assertEqual((await saveSetup(hubStage)).logo, undefined, "the logo gone");
		await hubStage.showTexts("screen.setup header-logo", ["Magic Hub"]);
	},

	async "the Hub shows the name its page gives it"(hubStage) {
		// the first such meta of the document is the one read, so this one stands for a changed one
		const prepareWindow = ({ document: frameDocument }) => frameDocument.head.append(Object.assign(frameDocument.createElement("meta"), { name: "application-name", content: "Rig Hub" }));
		await hubStage.open({ prepareWindow });
		await hubStage.showTexts("screen.index header-logo", ["Rig Hub"]);
		await hubStage.open({ prepareWindow, keptValues: { "sample.setup": JSON.stringify({ logo: `data:image/svg+xml;base64,${btoa(SVG_LOGO)}` }) } });
		assertEqual((await hubStage.find("screen.index header-logo img")).alt, "Rig Hub", "the name of the logo");
	},

	async "a line of the organisation stands at the foot of a screen, as text, until it is emptied"(hubStage) {
		await openSetup(hubStage);
		assertEqual(footHeight(hubStage), 0, "a foot with nothing in it");
		await hubStage.type(fieldInput("foot-line"), "© House <b>of</b> Lamps");
		assertEqual((await saveSetup(hubStage)).footLine, "© House <b>of</b> Lamps", "the line kept");
		await hubStage.showTexts("screen.setup screen-foot", ["© House <b>of</b> Lamps"]);
		await hubStage.press("screen.setup header-side button.button-close");
		await hubStage.showTexts("screen.index screen-foot", ["© House <b>of</b> Lamps"]);
		await hubStage.press("index-menu button[data-arg=questions]");
		const [footBottom, bodyBottom] = ["screen-foot", "screen-body"].map((partTag) => Math.round(hubStage.findAll(`screen.index ${partTag}`)[0].getBoundingClientRect().bottom));
		assertEqual(footBottom, bodyBottom, "the end of the foot, on a screen with a short list");
		await hubStage.pressEntry("this-rig/hub-setup");
		await hubStage.type(fieldInput("foot-line"), "");
		assertEqual((await saveSetup(hubStage)).footLine, undefined, "the line gone");
		assertEqual(hubStage.texts("screen.setup screen-foot"), [""], "the foot after it");
	},

	async "the policy of the organisation is a link at the foot, beside its line or alone, in the language of the page"(hubStage) {
		const footLinks = (screenName) => hubStage.findAll(`screen.${screenName} screen-foot a`).map((footLink) => [footLink.getAttribute("href"), footLink.target, footLink.querySelector("[data-t=privacy]") !== null]);
		await openSetup(hubStage);
		await hubStage.type(fieldInput("foot-line"), "© House of Lamps");
		await hubStage.type(fieldInput("privacy-link"), "https://lamps.example.org/privacy");
		await saveSetup(hubStage);
		assertEqual([footLinks("setup"), hubStage.texts("screen.setup screen-foot")], [[["https://lamps.example.org/privacy", "_blank", true]], ["© House of Lamps"]], "the foot of the screen that is open");
		await hubStage.press("screen.setup header-side button.button-close");
		assertEqual(footLinks("index"), [["https://lamps.example.org/privacy", "_blank", true]], "the foot of another screen");
		await hubStage.pressEntry("this-rig/hub-setup");
		await hubStage.type(fieldInput("foot-line"), "");
		await saveSetup(hubStage);
		assertEqual([footLinks("setup").length, footHeight(hubStage) > 0], [1, true], "the link alone");
		await hubStage.type(fieldInput("privacy-link"), "");
		await saveSetup(hubStage);
		assertEqual([footLinks("setup"), footHeight(hubStage)], [[], 0], "neither");
	},

	async "an address of the policy that is none stands as no link at the foot"(hubStage) {
		await hubStage.open({ keptValues: { "sample.setup": JSON.stringify({ footLine: "House of Lamps", privacyLink: "javascript:alert(1)" }) } });
		await hubStage.showTexts("screen.index screen-foot", ["House of Lamps"]);
		assertEqual(hubStage.findAll("screen.index screen-foot > *").length, 0, "beside the line");
	},

	async "the look round as a guest is offered, and withdrawn"(hubStage) {
		await openSetup(hubStage);
		await hubStage.press(fieldInput("demo-offer"));
		assertEqual((await saveSetup(hubStage)).isDemoOffered, true, "the offer kept");
		await hubStage.press(fieldInput("demo-offer"));
		assertEqual((await saveSetup(hubStage)).isDemoOffered, undefined, "the offer gone");
	},

	async "the addresses of the privacy page and of the contact are kept, and one that runs a script is not taken"(hubStage) {
		await openSetup(hubStage);
		await hubStage.type(fieldInput("privacy-link"), "https://example.org/privacy");
		const keptSetup = await saveSetup(hubStage);
		assertEqual([keptSetup.privacyLink, keptSetup.contactLink], ["https://example.org/privacy", undefined], "the addresses kept");
		await hubStage.type(fieldInput("contact-link"), "javascript:alert(1)");
		await hubStage.press("screen.setup button.button-save");
		await hubStage.find(`${fieldInput("contact-link")}[aria-invalid=true]`);
		assertEqual(JSON.parse(localStorage.getItem("sample.setup")), keptSetup, "the setup after the refusal");
	},

	async "the foot takes no room from a line to type in or an output, and leaves a status in the middle"(hubStage) {
		const keptValues = { "sample.setup": JSON.stringify({ footLine: "House of Lamps" }) };
		await hubStage.open({ keptValues });
		const shownFeet = {};
		for (const [modeName, tileArgument, screenName] of [["sessions", "sessions/s1", "session"], ["tasks", "tasks/t2", "task"]]) {
			await hubStage.press(`index-menu button[data-arg="${modeName}"]`);
			const tileSelector = `index-list button.tile[data-arg="${tileArgument}"]`;
			await hubStage.press(tileSelector);
			if (!hubStage.findAll(`screen.${screenName}`).length) { await hubStage.press(tileSelector); }
			await hubStage.find(`screen.${screenName}`);
			shownFeet[screenName] = styleOf(hubStage, `screen.${screenName} screen-foot`).display;
			await hubStage.press(`screen.${screenName} header-side button.button-close`);
			await hubStage.find("screen.index");
		}
		await hubStage.pressEntry("index-mode/command-line");
		await hubStage.find("screen.lines");
		shownFeet.lines = styleOf(hubStage, "screen.lines screen-foot").display;
		assertEqual(shownFeet, { session: "none", task: "none", lines: "none" }, "the foot of the screens that end with their own line");
		await hubStage.open({ keptValues, addressTail: "#nothing" });
		await hubStage.showTexts("screen.unknown screen-foot", ["House of Lamps"]);
		const [bodyBox, statusBox, footBox] = ["screen-body", "status-body", "screen-foot"].map((partTag) => hubStage.findAll(`screen.unknown ${partTag}`)[0].getBoundingClientRect());
		assertEqual(Math.abs((statusBox.top - bodyBox.top) - (footBox.top - statusBox.bottom)) < 2, true, "the status is in the middle of the room above the foot");
	},

	async "a file that is no font is refused, and the setup stays"(hubStage) {
		await openSetup(hubStage, { side: "left" });
		await chooseFile(hubStage, "font", ["no font"], "house.woff2", "font/woff2");
		await new Promise((resolve) => setTimeout(resolve, 100));
		await hubStage.press("screen.setup button.button-save");
		await hubStage.find(fieldInput("font", "form-error.wrong"));
		assertEqual(localStorage.getItem("sample.setup"), "{\"side\":\"left\"}", "what the rig holds");
	}
});
