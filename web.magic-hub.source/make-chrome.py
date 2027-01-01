"""Writes the language stylesheets of the Hub from the texts in lang/, one file a language, and its icons from the table below."""
import pathlib
import re
import sys
here = pathlib.Path(__file__).resolve().parent.parent / "web.magic-hub"
## where a text stands that no `data-t`, button, label or menu names, and with `::before` where it takes the place of a word of the library
OWN_PLACES = {"line:demo": "net-line.demo > span", "line:look": "net-line.look > span::before", "form:person-name": "form:is([data-form=person], [data-form=own-name]) label.label-name", "form:add-key-line": "form[data-form=add-key] label.label-key",
              "code": "label.label-code::before", "password": "label.label-password::before", "form:review-word": "form-review label.label-word::before", "form:copied": "value-copy.copied", "form:blocked": "value-copy.blocked", "form:refused": "value-copy.refused", "form:no-option": ":is(label, list-option).option-none > option-name::before", "form:all-options": "label.option-all > option-name::before", "form:nothing-found": "search-none::before", "form:yes": "label.option-yes > option-name::before", "form:no": "label.option-no > option-name::before", "form:map-name": "label.label-mapName::before", "form:map-value": "label.label-mapValue::before", "form:unanswered": "span.flag-unanswered", "form:more-items": "summary.more-items", "form:more-detail": "summary.more-detail", "form:all-fields": "summary.all-fields", "hint:search": "[data-hint=search]:placeholder-shown + span"}
## what is found by signs that need no language, and is read aloud by its word
LANGUAGE_SIGNS = {"interface": "ABC ᭆ ✍\ufe0e"}
langTexts = {}
for langPath in sorted((pathlib.Path(__file__).resolve().parent / "lang").glob("*.list")):
    langTexts[langPath.stem] = dict(langLine.split("|") for langLine in langPath.read_text(encoding="utf-8").splitlines() if not langLine.startswith("#"))
namelessFields = sorted(set(re.findall(r'\{ name: "([a-z-]+)", kind: "', (here / "portal.js").read_text(encoding="utf-8"))) - set(langTexts["en"]))
if namelessFields:
    sys.exit("portal.js: a field that lang/en.list has no word for: %s" % " ".join(namelessFields))
for langName, saidTexts in langTexts.items():
    wrongKeys = sorted(saidTexts.keys() ^ langTexts["en"].keys()) + [textKey for textKey, saidText in saidTexts.items() if not saidText.strip() or '"' in saidText or "\\" in saidText]
    if wrongKeys:
        sys.exit("lang/%s.list: a key that is missing, that en.list does not have, or whose text is empty or holds a quote mark or a backslash: %s" % (langName, " ".join(wrongKeys)))
    css = ['@charset "UTF-8";', "/* Written by make-chrome.py. Chrome text only: data never comes from here. The words of the library come first, so that those of the Hub win. */",
           f'@import url("mlt261/mlt-lang-{langName}.css");', f'@import url("mlt261-forms/mlt-forms-lang-{langName}.css");', "@layer mlt.lang {"]
    for textKey, saidText in saidTexts.items():
        keyKind, _, keyName = textKey.partition(":")
        textPlace = (OWN_PLACES[textKey] if textKey in OWN_PLACES else f"form-error.{keyName}" if keyKind == "fault" else f'[data-state="{keyName}"]' if keyKind == "state"
                     else f':is([data-t="{textKey}"], button.button-{textKey}, label.label-{textKey}, .menu-{textKey})')
        signsRead = f'content: "{LANGUAGE_SIGNS[textKey]}" / "{saidText}"; ' if textKey in LANGUAGE_SIGNS else ""
        css.append(f'\t{textPlace}{"" if textPlace.endswith("::before") else "::after"} {{ content: "{LANGUAGE_SIGNS.get(textKey, saidText)}"; {signsRead}}}')
    (here / f"portal-lang-{langName}.css").write_text("\n".join(css + ["}"]) + "\n", encoding="utf-8")
ICON = {
 "session": "M4 5h16v11H9l-5 4z", "group": "M3 7h7l2 2h9v10H3z", "person": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-5 16-5 16 0",
 "question": "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "action": "M13 2 5 14h6l-1 8 9-13h-6z",
 "task": "M5 4h14v16H5zM8 9h8M8 13h8M8 17h4", "record": "M6 3h9l4 4v14H6zM14 3v5h5", "home": "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
 "menu": "M4 6h16M4 12h16M4 18h16", "close": "M5 5l14 14M19 5 5 19", "back": "M20 12H5M11 5l-7 7 7 7", "minimise": "M5 18h14",
 "install": "M12 3v12M7 10l5 5 5-5M4 20h16",
 "more": "M9 5l7 7-7 7", "open": "M4 4h16v16H4zM9 15l6-6M10 9h5v5", "message": "M3 5h18v13H3zM3 6l9 7 9-7", "pause": "M8 5v14M16 5v14",
 "run": "M7 4l13 8-13 8z", "runs": "M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2", "stop": "M6 6h12v12H6z", "add": "M12 5v14M5 12h14", "remove": "M5 12h14", "logout": "M14 4h6v16h-6M4 12h11M11 8l4 4-4 4",
 "settings": "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4", "language": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18",
 "calendar": "M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4M8 14h3M13 14h3",
 "translate": "M3 6h11M8.5 3v3M12 6c-1 5-4 8-9 10M5 9c2 4 4 6 7 7M12.5 21 17 10l4.5 11M14 17.5h6",
 "key": "M8 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 11h9v4M17 11v3", "retry": "M19 12a7 7 0 1 1-2-5M20 4v5h-5", "connect": "M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M12 8a4 4 0 0 0-4 4M12 16a4 4 0 0 0 4-4", "debug": "M8 8h8v8a4 4 0 0 1-8 0zM9 8a3 3 0 0 1 6 0M4 11h4M16 11h4M4 18h4M16 18h4",
 "search": "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5", "check": "M4 12l6 6L20 6", "copy": "M9 8h11v13H9zM15 8V3H4v13h5", "trash": "M5 7h14M10 7V4h4v3M7 7l1 14h8l1-14", "link": "M9 15l6-6M8 11l-3 3a4 4 0 0 0 5 5l3-3M16 13l3-3a4 4 0 0 0-5-5l-3 3",
 "look": "M2 12c5-9 15-9 20 0-5 9-15 9-20 0M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
 "info": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7v.5", "ban": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8", "line": "M4 6h6M4 12h10M4 18h16", "offline": "M4 4l16 16M7 17h10a4 4 0 0 0 1-7M6 10a4 4 0 0 0 0 7", "warn": "M12 3 2 20h20zM12 10v4M12 17v.5",
 "tools": "M5 3l3.5 3.5-2 2L3 5a4.5 4.5 0 0 0 6 6l8.5 8.5a2.1 2.1 0 0 0 3-3L12 8a4.5 4.5 0 0 0-7-5M14.5 7.5l3-3L21 3l-1.5 3.5-3 3M7.5 13.5l-4 4a2.1 2.1 0 0 0 3 3l4-4"}
for name, path in ICON.items():
    (here / "i" / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="{path}"/></svg>\n')
(here / "portal-icons.css").write_text("@layer mlt.app {\n" + "".join(f'\t:is([data-i="{n}"], [data-icon="{n}"])::before {{ mask-image: url(i/{n}.svg); }}\n' for n in ICON) + "}\n")
