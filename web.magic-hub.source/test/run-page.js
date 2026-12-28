// Opens one test page in the WebKit of macOS and prints its results. Run by run-tests.sh: osascript -l JavaScript run-page.js <address>
// The first line it gives is PASS, FAIL or UNFINISHED, and then a line a test.

ObjC.import("Cocoa");
ObjC.import("WebKit");

function run([pageAddress]) {
	// no icon in the Dock, and no window
	$.NSApplication.sharedApplication.setActivationPolicy($.NSApplicationActivationPolicyProhibited);
	const pageView = $.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0, 0, 1300, 900), $.WKWebViewConfiguration.new);
	pageView.loadRequest($.NSURLRequest.requestWithURL($.NSURL.URLWithString(pageAddress)));
	const waitTurn = () => $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.1));
	// a page has no limit as a whole: it is given up after a minute with no new result
	let lastMoment = Date.now() + 60000;
	let pageAnswer = null;
	let isAsked = false;
	while (Date.now() < lastMoment && !/^(pass|fail)\n/.test(pageAnswer)) {
		if (!isAsked) {
			isAsked = true;
			pageView.evaluateJavaScriptCompletionHandler(
				"[document.documentElement.dataset.testResult, ...[...document.querySelectorAll('#testReport li')].map((reportItem) => reportItem.textContent)].join('\\n')",
				(answerObject) => {
					if (pageAnswer !== String(ObjC.unwrap(answerObject))) {
						pageAnswer = String(ObjC.unwrap(answerObject));
						lastMoment = Date.now() + 60000;
					}
					isAsked = false;
				}
			);
		}
		waitTurn();
	}
	const [pageResult, ...reportLines] = (pageAnswer ?? "").split("\n");
	return [/^(pass|fail)$/.test(pageResult) ? pageResult.toUpperCase() : "UNFINISHED", ...reportLines].join("\n");
}
