#!/usr/bin/env python3
## run-tests.py [<page>...] -- runs the test pages of this folder against the page in web.magic-hub, in the WebKit of macOS, with nothing to install, and prints one line a page and every failed test.
## `--cdn` first: every file but the page comes from a second host, as from a CDN. With no page it runs them all. A page may carry a query: `forms.html?library=../src/copy`. Exit 0 with every test passed, 1 with one failed, 2 where a page did not finish.

import functools
import glob
import http.server
import os
import subprocess
import sys
import threading

testFolder = os.path.dirname(os.path.abspath(__file__))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, requestPath):
        ## the tests stand beside the page, not inside it, since a rig serves that folder whole
        if requestPath.startswith("/test/"):
            return os.path.join(testFolder, os.path.basename(requestPath.partition("?")[0]))
        ## a style of the instance, which prepare makes from the bundled one
        return super().translate_path(requestPath.replace("-own.css", ".css"))

    def do_GET(self):
        if self.server is pageServer and not self.path.startswith("/test/"):
            hostPaths.add(self.path.partition("?")[0])
        pageName = self.path.partition("?")[0].lstrip("/")
        if pageName not in ("index.html", "page-unknown.html"):
            super().do_GET()
            return
        ## the page is a template, filled here as prepare fills it
        with open(os.path.join(self.directory, pageName), encoding="utf-8") as pageFile:
            pageText = pageFile.read()
        if not shareAddress:
            pageText = pageText.replace(" https://static.example.org/magic-hub/", "")
        pageBytes = pageText.replace("https://static.example.org/magic-hub/", shareAddress).replace("magic.example.org", "127.0.0.1").replace('<meta name="hub-service" content="/rig/portal">\n', "").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(pageBytes)))
        self.end_headers()
        self.wfile.write(pageBytes)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        if self.server is not pageServer:
            self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, *messageParts):
        pass


class PageServer(http.server.ThreadingHTTPServer):
    ## a page opens many files at once, and the 5 waiting connections of the default refuse some of them
    request_queue_size = 128


pageServer = PageServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=os.path.join(os.path.dirname(os.path.dirname(testFolder)), "web.magic-hub")))
threading.Thread(target=pageServer.serve_forever, daemon=True).start()
shareAddress = ""
hostPaths = set()
pageNames = sys.argv[1:]
if pageNames[:1] == ["--cdn"]:
    del pageNames[0]
    shareServer = PageServer(("127.0.0.1", 0), pageServer.RequestHandlerClass)
    threading.Thread(target=shareServer.serve_forever, daemon=True).start()
    shareAddress = "http://127.0.0.1:%d/" % shareServer.server_port
exitStatus = 0
for pageName in pageNames or sorted(os.path.basename(pagePath) for pagePath in glob.glob(os.path.join(testFolder, "*.html"))):
    pageRun = subprocess.run(["osascript", "-l", "JavaScript", os.path.join(testFolder, "run-page.js"), "http://127.0.0.1:%d/test/%s" % (pageServer.server_port, pageName)], capture_output=True, text=True)
    pageResult, *reportLines = pageRun.stdout.splitlines() or ["UNFINISHED"]
    failedLines = [reportLine for reportLine in reportLines if reportLine.startswith("FAIL")]
    ## a page that passed no test has proven nothing
    if pageResult == "PASS" and not reportLines:
        pageResult = "UNFINISHED"
    print("%s %s: %d passed, %d failed" % (pageResult, pageName, len(reportLines) - len(failedLines), len(failedLines)), flush=True)
    for reportLine in failedLines + pageRun.stderr.splitlines():
        print("  " + reportLine)
    exitStatus = max(exitStatus, {"PASS": 0, "FAIL": 1}.get(pageResult, 2))
extraPaths = sorted(hostPaths - {"/index.html", "/page-unknown.html", "/manifest.webmanifest", "/hub-worker.js", "/words.css", "/words-de.css", "/words-it.css", "/words-ru.css"})
if shareAddress and extraPaths:
    print("FAIL with a CDN the host was asked for more than its pages, their words, the manifest and the worker: " + " ".join(extraPaths))
    exitStatus = max(exitStatus, 1)
sys.exit(exitStatus)
