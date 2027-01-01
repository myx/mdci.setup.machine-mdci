// The service worker of an application: it keeps the files of one version in the browser, so the application opens with no connection. See docs/browser.md, "The files, and a new version".
// The build writes the name of the application, the version, and the address and hash of every file into the line below. With none there, the worker keeps nothing.
const APP_FILES = { name: "", version: "", files: {} };
const cachePrefix = `${APP_FILES.name}-files:`;
const versionCache = cachePrefix + APP_FILES.version;
const keptAddresses = new Set(Object.keys(APP_FILES.files).map((filePath) => new URL(filePath, location.href).href));

// a file that does not match its hash fails the whole install, so two versions are never mixed
addEventListener("install", (installEvent) => installEvent.waitUntil(caches.open(versionCache).then((openedCache) =>
	openedCache.addAll(Object.entries(APP_FILES.files).map(([filePath, fileHash]) => new Request(filePath, { cache: "reload", integrity: fileHash }))))));

addEventListener("activate", (activateEvent) => activateEvent.waitUntil(caches.keys().then((cacheNames) =>
	Promise.all(cacheNames.filter((cacheName) => cacheName.startsWith(cachePrefix) && cacheName !== versionCache).map((cacheName) => caches.delete(cacheName))))));

addEventListener("message", (messageEvent) => { messageEvent.data === "take-over" && skipWaiting(); });

addEventListener("fetch", (fetchEvent) => {
	const askedRequest = fetchEvent.request;
	// the page is the same whatever its query and its hash say
	const askedAddress = askedRequest.mode === "navigate" ? askedRequest.url.split(/[?#]/)[0] : askedRequest.url;
	if (askedRequest.method === "GET" && keptAddresses.has(askedAddress)) {
		// to open the cache here would bring back an empty one after it was dropped
		fetchEvent.respondWith(caches.match(askedAddress, { cacheName: versionCache, ignoreVary: true }).then((keptAnswer) => keptAnswer ?? fetch(askedRequest)));
	}
});
