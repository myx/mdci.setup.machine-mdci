// The service worker of the Hub: it keeps the files of one version in the browser, so the Hub opens with no connection.
// Prepare writes the address and the hash of every file into the line below. With none there, the worker keeps nothing.
const HUB_FILES = { version: "", files: {} };
const CACHE_PREFIX = "hub-files:";
const versionCache = CACHE_PREFIX + HUB_FILES.version;
const keptAddresses = new Set(Object.keys(HUB_FILES.files).map((filePath) => new URL(filePath, location.href).href));

// a file that does not match its hash fails the whole install, so two versions are never mixed
addEventListener("install", (installEvent) => installEvent.waitUntil(caches.open(versionCache).then((openedCache) =>
	openedCache.addAll(Object.entries(HUB_FILES.files).map(([filePath, fileHash]) => new Request(filePath, { cache: "reload", integrity: fileHash }))))));

addEventListener("activate", (activateEvent) => activateEvent.waitUntil(caches.keys().then((cacheNames) =>
	Promise.all(cacheNames.filter((cacheName) => cacheName.startsWith(CACHE_PREFIX) && cacheName !== versionCache).map((cacheName) => caches.delete(cacheName))))));

addEventListener("message", (messageEvent) => { if (messageEvent.data === "take-over") { skipWaiting(); } });

addEventListener("fetch", (fetchEvent) => {
	const askedRequest = fetchEvent.request;
	// the page is the same whatever its query and its hash say
	const askedAddress = askedRequest.mode === "navigate" ? askedRequest.url.split(/[?#]/u)[0] : askedRequest.url;
	if (askedRequest.method === "GET" && keptAddresses.has(askedAddress)) {
		fetchEvent.respondWith(caches.open(versionCache).then((openedCache) => openedCache.match(askedAddress, { ignoreVary: true })).then((keptAnswer) => keptAnswer ?? fetch(askedRequest)));
	}
});
