// Runs in hub-worker.html: the service worker of the Hub, with its file list filled as prepare fills it. The caches and the network are stand-ins.

import { assertEqual, runCases } from "./hub-stage.js";

const HUB_ORIGIN = "https://rig.example";
const HUB_FILES = { version: "v2", files: { "/": "sha256-page", "/portal.js": "sha256-script", "https://cdn.example/hub/portal.css": "sha256-style" } };

/** Starts the worker. `keptCaches` are those of the browser, by name, and `changedFiles` come from the network with another content than the list says. */
async function startWorker({ keptCaches = {}, changedFiles = [], hubFiles = HUB_FILES } = {}) {
	const workerRig = { cacheMap: new Map(Object.entries(keptCaches)), loadedRequests: [], isTakenOver: false, listeners: {} };
	const workerCaches = {
		keys: async () => [...workerRig.cacheMap.keys()],
		delete: async (cacheName) => workerRig.cacheMap.delete(cacheName),
		async open(cacheName) {
			if (!workerRig.cacheMap.has(cacheName)) {
				workerRig.cacheMap.set(cacheName, {});
			}
			const keptFiles = workerRig.cacheMap.get(cacheName);
			return {
				async addAll(askedRequests) {
					workerRig.loadedRequests.push(...askedRequests);
					if (askedRequests.some((askedRequest) => changedFiles.includes(askedRequest.integrity))) {
						throw new TypeError("a file is not the one the list names");
					}
					askedRequests.forEach((askedRequest) => { keptFiles[askedRequest.url] = `kept ${askedRequest.url}`; });
				},
				match: async (askedAddress) => keptFiles[askedAddress]
			};
		}
	};
	const workerText = (await (await fetch("../hub-worker.js")).text()).replace(/^const HUB_FILES = .*$/m, `const HUB_FILES = ${JSON.stringify(hubFiles)};`);
	new Function("caches", "location", "Request", "fetch", "addEventListener", "skipWaiting", workerText)(
		workerCaches,
		new URL(`${HUB_ORIGIN}/hub-worker.js`),
		class { constructor(fileUrl, fileOptions) { Object.assign(this, { url: new URL(fileUrl, HUB_ORIGIN).href, ...fileOptions }); } },
		async (askedRequest) => `network ${askedRequest.url}`,
		(eventName, eventListener) => { workerRig.listeners[eventName] = eventListener; },
		() => { workerRig.isTakenOver = true; }
	);
	workerRig.raise = async (eventName, eventData = {}) => {
		let awaitedWork;
		workerRig.listeners[eventName]({ ...eventData, waitUntil: (eventWork) => { awaitedWork = eventWork; }, respondWith: (eventWork) => { awaitedWork = eventWork; } });
		return awaitedWork;
	};
	workerRig.ask = (askedPath, askedMode = "cors", askedMethod = "GET") => workerRig.raise("fetch", { request: { url: new URL(askedPath, HUB_ORIGIN).href, mode: askedMode, method: askedMethod } });
	return workerRig;
}

runCases({
	async "every file of the list is loaded anew, and checked against its hash"() {
		const workerRig = await startWorker();
		await workerRig.raise("install");
		assertEqual(workerRig.loadedRequests, [
			{ url: `${HUB_ORIGIN}/`, cache: "reload", integrity: "sha256-page" },
			{ url: `${HUB_ORIGIN}/portal.js`, cache: "reload", integrity: "sha256-script" },
			{ url: "https://cdn.example/hub/portal.css", cache: "reload", integrity: "sha256-style" }
		], "the files asked for");
		assertEqual(Object.keys(workerRig.cacheMap.get("hub-files:v2")).length, 3, "the files kept");
	},

	async "a version with a file of another version is not taken"() {
		const workerRig = await startWorker({ changedFiles: ["sha256-script"] });
		const installFault = await workerRig.raise("install").then(() => null, (caughtError) => caughtError.name);
		assertEqual(installFault, "TypeError", "the install");
	},

	async "the page opens from what is kept, whatever its query and its hash say"() {
		const workerRig = await startWorker();
		await workerRig.raise("install");
		assertEqual([await workerRig.ask("/?sign-in=refused", "navigate"), await workerRig.ask("/#open:app", "navigate"), await workerRig.ask("/?a=b#task:t1", "navigate"), await workerRig.ask("/portal.js"), await workerRig.ask("https://cdn.example/hub/portal.css")],
			[`kept ${HUB_ORIGIN}/`, `kept ${HUB_ORIGIN}/`, `kept ${HUB_ORIGIN}/`, `kept ${HUB_ORIGIN}/portal.js`, "kept https://cdn.example/hub/portal.css"], "the answers");
	},

	async "the service, the return of a sign-in and an unknown address are left to the network"() {
		const workerRig = await startWorker();
		await workerRig.raise("install");
		assertEqual([await workerRig.ask("/rig/portal"), await workerRig.ask("/", "cors", "POST"), await workerRig.ask("/sign-in-return?code=1", "navigate"), await workerRig.ask("/portal.js?other", "cors"), await workerRig.ask("/none", "navigate")],
			[undefined, undefined, undefined, undefined, undefined], "what the worker answers");
	},

	async "a file that the browser has dropped comes from the network"() {
		const workerRig = await startWorker();
		await workerRig.raise("install");
		workerRig.cacheMap.clear();
		assertEqual(await workerRig.ask("/portal.js"), `network ${HUB_ORIGIN}/portal.js`, "the answer");
	},

	async "a new version waits until it is told to start, and then drops the older ones alone"() {
		const workerRig = await startWorker({ keptCaches: { "hub-files:v1": {}, "of another": {} } });
		await workerRig.raise("install");
		assertEqual([workerRig.isTakenOver, [...workerRig.cacheMap.keys()]], [false, ["hub-files:v1", "of another", "hub-files:v2"]], "while it waits");
		await workerRig.raise("message", { data: "other" });
		assertEqual(workerRig.isTakenOver, false, "after another message");
		await workerRig.raise("message", { data: "take-over" });
		await workerRig.raise("activate");
		assertEqual([workerRig.isTakenOver, [...workerRig.cacheMap.keys()]], [true, ["of another", "hub-files:v2"]], "after the start");
	},

	async "with no list filled in, everything comes from the network"() {
		const workerRig = await startWorker({ hubFiles: { version: "", files: {} } });
		await workerRig.raise("install");
		assertEqual([workerRig.loadedRequests, await workerRig.ask("/", "navigate")], [[], undefined], "files and answer");
	}
});
