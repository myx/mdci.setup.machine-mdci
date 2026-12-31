#!/usr/bin/env python3
## MagicHubField.py <path> -- one scalar of the JSON object on stdin, at a path such as `arguments.name`; nothing where it is absent, null, a list or an object. Standard library only.
import json
import sys

fieldValue = json.loads(sys.stdin.buffer.read().decode("utf-8"))
for fieldName in sys.argv[1].split("."):
    fieldValue = fieldValue.get(fieldName) if isinstance(fieldValue, dict) else None
if fieldValue is not None and not isinstance(fieldValue, (dict, list)):
    sys.stdout.buffer.write((fieldValue if isinstance(fieldValue, str) else json.dumps(fieldValue)).encode("utf-8", "replace"))
