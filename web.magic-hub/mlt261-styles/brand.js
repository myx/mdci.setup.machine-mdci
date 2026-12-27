// The colours of an organisation, laid over whichever look is in use. A look reads the `--ui-*` properties, and the root element's own win over it.

/** How bright a colour `#rrggbb` is, from 0 to 1, as contrast is measured. */
function lightOf(colourCode) {
	const [redLevel, greenLevel, blueLevel] = [1, 3, 5].map((digitPlace) => parseInt(colourCode.slice(digitPlace, digitPlace + 2), 16) / 255).map((partLevel) => partLevel <= 0.04045 ? partLevel / 12.92 : ((partLevel + 0.055) / 1.055) ** 2.4);
	return 0.2126 * redLevel + 0.7152 * greenLevel + 0.0722 * blueLevel;
}

/** Black or white, whichever is read better. One of them always has a contrast of 4.5. */
const plainInk = (backCode) => lightOf(backCode) > 0.179 ? "#000000" : "#ffffff";

/** White on the front colour, unless it is too bright: a head and a main button are large and bold, and 3 is enough for them. */
const frontInk = (frontCode) => lightOf(frontCode) > 0.3 ? "#000000" : "#ffffff";

/** The wanted colour for a text, or a plain one where its contrast is under the least one. */
function readableInk(wantedCode, backCode, leastContrast = 4.5) {
	const [greaterLight, lesserLight] = [lightOf(wantedCode), lightOf(backCode)].sort((oneLight, otherLight) => otherLight - oneLight);
	return (greaterLight + 0.05) / (lesserLight + 0.05) >= leastContrast ? wantedCode : plainInk(backCode);
}

const mixColours = (baseCode, addedCode, addedShare) => `#${[1, 3, 5].map((digitPlace) => {
	const [basePart, addedPart] = [baseCode, addedCode].map((colourCode) => parseInt(colourCode.slice(digitPlace, digitPlace + 2), 16));
	return Math.round(basePart + (addedPart - basePart) * addedShare).toString(16).padStart(2, "0");
}).join("")}`;

/** The properties that a brand sets. What it does not name stays as the look has it. */
export function brandProperties({ colourBack, colourFront, colourPane, colourInk }) {
	const isDark = colourBack && plainInk(colourBack) === "#ffffff";
	/** With no background entered the browser chooses a light or a dark one, so a text needs an answer for each. */
	const inkOnBack = (wantedCode, leastContrast) => colourBack ? readableInk(wantedCode, colourBack, leastContrast) : `light-dark(${readableInk(wantedCode, "#ffffff", leastContrast)}, ${readableInk(wantedCode, "#14161c", leastContrast)})`;
	const brandValues = {};
	if (colourBack) {
		const inkCode = inkOnBack(colourInk ?? (isDark ? "#e9ecf3" : "#23262e")), titleCode = inkOnBack(colourFront ?? (isDark ? "#9db4ff" : "#1f3fb8"), 3), commandCode = mixColours(colourBack, inkCode, 0.14);
		Object.assign(brandValues, {
			"color-scheme": isDark ? "dark" : "light",
			"--ui-back": colourBack,
			"--ui-login-back": colourBack,
			"--ui-raised": isDark ? mixColours(colourBack, "#ffffff", 0.06) : colourBack,
			"--ui-sunken": mixColours(colourBack, inkCode, 0.08),
			"--ui-ink": inkCode,
			"--ui-line": mixColours(colourBack, inkCode, 0.4),
			"--ui-title": titleCode,
			"--ui-pick": mixColours(colourBack, titleCode, 0.18),
			"--ui-command": commandCode,
			"--ui-command-ink": readableInk(inkCode, commandCode)
		});
	} else if (colourInk) {
		brandValues["--ui-ink"] = inkOnBack(colourInk);
	}
	if (colourFront) {
		Object.assign(brandValues, {
			"--ui-front": colourFront, "--ui-front-ink": frontInk(colourFront), "--ui-head": colourFront, "--ui-head-ink": frontInk(colourFront), "--ui-main": colourFront, "--ui-main-ink": frontInk(colourFront), "--ui-title": inkOnBack(colourFront, 3)
		});
	}
	if (colourPane) {
		const paneInk = plainInk(colourPane);
		// the stripe goes away from the text, so the text is read on it as well as beside it
		Object.assign(brandValues, { "--ui-pane": colourPane, "--ui-pane-ink": paneInk, "--ui-pane-stripe": mixColours(colourPane, paneInk === "#ffffff" ? "#000000" : "#ffffff", 0.16) });
	}
	return brandValues;
}
