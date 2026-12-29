#!/usr/bin/env python3
## make-icons.py <mark.svg> <#rrggbb> -- writes beside the mark, named after it: -192.png and -512.png, the mark on a clear ground;
## -maskable.png and -180.png, the mark on a square of the colour. Runs on a Mac, in the WebKit of macOS, with nothing to install.

import base64
import http.server
import json
import os
import re
import subprocess
import sys
import threading

if len(sys.argv) != 3:
    print("usage: make-icons.py <mark.svg> <#rrggbb>", file=sys.stderr)
    sys.exit(2)
markPath, markColour = sys.argv[1:]
if not os.path.isfile(markPath):
    sys.exit("make-icons.py: no such file: " + markPath)
if not markPath.endswith(".svg"):
    sys.exit("make-icons.py: the mark is no .svg file: " + markPath)
if not re.fullmatch("#[0-9A-Fa-f]{6}", markColour):
    sys.exit("make-icons.py: the colour is not # and six hex digits: " + markColour)
sourceFolder = os.path.dirname(os.path.abspath(__file__))
with open(markPath, encoding="utf-8", errors="replace") as markFile:
    ## a < in the mark must not end the script that holds it
    markValues = json.dumps([markFile.read(), markColour]).replace("<", "\\u003c")
with open(os.path.join(sourceFolder, "make-icons.html"), encoding="utf-8") as pageFile:
    pageBytes = pageFile.read().replace("[/* mark and colour */]", markValues).encode()


class PageHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(pageBytes)))
        self.end_headers()
        self.wfile.write(pageBytes)

    def log_message(self, *messageParts):
        pass


pageServer = http.server.ThreadingHTTPServer(("127.0.0.1", 0), PageHandler)
threading.Thread(target=pageServer.serve_forever, daemon=True).start()
try:
    pageRun = subprocess.run(["osascript", "-l", "JavaScript", os.path.join(sourceFolder, "test", "run-page.js"), "http://127.0.0.1:%d/" % pageServer.server_port], capture_output=True, text=True)
except FileNotFoundError:
    sys.exit("make-icons.py: there is no osascript here, it runs on a Mac")
pageResult, *pictureLines = pageRun.stdout.splitlines() or ["UNFINISHED"]
if pageResult != "PASS" or len(pictureLines) != 4:
    sys.stderr.write(pageRun.stderr)
    sys.exit("make-icons.py: %s does not draw as a picture" % markPath)
for pictureLine in pictureLines:
    pictureName, _, pictureAddress = pictureLine.partition(" ")
    with open("%s-%s.png" % (markPath[: -len(".svg")], pictureName), "wb") as pictureFile:
        pictureFile.write(base64.b64decode(pictureAddress.partition(",")[2]))
