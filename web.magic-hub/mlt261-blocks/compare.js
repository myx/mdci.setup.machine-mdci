// Two texts compared, line beside line. See docs/blocks.md, "Two texts compared".

import { buttonNode } from "../mlt261/buttons.js";
import { el } from "../mlt261/markup.js";

// with more changes than this between two like ends, what lies between them counts as wholly another
const CHANGE_LIMIT = 1000;

/** The places `[beforeIndex, afterIndex]` of what is the same in two lists of texts, by the fewest changes (Myers, O(ND)). */
function samePairs(beforeParts, afterParts) {
	const pairList = [], endPairs = [];
	let startCount = 0, beforeCount = beforeParts.length, afterCount = afterParts.length;
	while (startCount < beforeCount && startCount < afterCount && beforeParts[startCount] === afterParts[startCount]) {
		pairList.push([startCount, startCount]);
		startCount += 1;
	}
	while (beforeCount > startCount && afterCount > startCount && beforeParts[beforeCount - 1] === afterParts[afterCount - 1]) {
		beforeCount -= 1;
		afterCount -= 1;
		endPairs.push([beforeCount, afterCount]);
	}
	const changeLimit = Math.min(CHANGE_LIMIT, beforeCount + afterCount - 2 * startCount), reachCentre = changeLimit + 1;
	const reachList = new Int32Array(2 * changeLimit + 3).fill(startCount), roundList = [], innerPairs = [];
	// a diagonal is the lead of the place before over the place after
	const isFromAbove = (readReach, wayDiagonal, roundNumber) => wayDiagonal === -roundNumber || (wayDiagonal !== roundNumber && readReach(wayDiagonal - 1) < readReach(wayDiagonal + 1));
	const readNow = (wayDiagonal) => reachList[reachCentre + wayDiagonal];
	let isMet = beforeCount === startCount || afterCount === startCount;
	for (let roundNumber = 0; !isMet && roundNumber <= changeLimit; roundNumber += 1) {
		roundList.push(reachList.slice(reachCentre - roundNumber - 1, reachCentre + roundNumber + 2));
		for (let wayDiagonal = -roundNumber; !isMet && wayDiagonal <= roundNumber; wayDiagonal += 2) {
			let beforePlace = isFromAbove(readNow, wayDiagonal, roundNumber) ? readNow(wayDiagonal + 1) : readNow(wayDiagonal - 1) + 1;
			while (beforePlace < beforeCount && beforePlace - wayDiagonal < afterCount && beforeParts[beforePlace] === afterParts[beforePlace - wayDiagonal]) {
				beforePlace += 1;
			}
			reachList[reachCentre + wayDiagonal] = beforePlace;
			isMet = beforePlace >= beforeCount && beforePlace - wayDiagonal >= afterCount;
		}
	}
	if (isMet) {
		let beforePlace = beforeCount, afterPlace = afterCount;
		for (let roundNumber = roundList.length - 1; roundNumber >= 0; roundNumber -= 1) {
			const readRound = (wayDiagonal) => roundList[roundNumber][wayDiagonal + roundNumber + 1], wayDiagonal = beforePlace - afterPlace;
			const fromDiagonal = isFromAbove(readRound, wayDiagonal, roundNumber) ? wayDiagonal + 1 : wayDiagonal - 1, fromPlace = readRound(fromDiagonal);
			while (beforePlace > fromPlace && afterPlace > Math.max(startCount, fromPlace - fromDiagonal)) {
				beforePlace -= 1;
				afterPlace -= 1;
				innerPairs.push([beforePlace, afterPlace]);
			}
			beforePlace = fromPlace;
			afterPlace = fromPlace - fromDiagonal;
		}
	}
	return [...pairList, ...innerPairs.reverse(), ...endPairs.reverse()];
}

/** A carriage return at the end of a line would differ and not be seen. */
const textLines = (wholeText) => wholeText ? wholeText.replaceAll("\r", "\u240d").split("\n") : [];
const lineWords = (lineText) => lineText.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) ?? [];

/** Both lines with the words that differ marked. No mark where less than half of the longer one is the same: that is another line. */
function markedLines(beforeText, afterText) {
	const wordLists = [lineWords(beforeText), lineWords(afterText)], wordPairs = samePairs(...wordLists);
	if (wordPairs.reduce((sameLength, [beforeIndex]) => sameLength + wordLists[0][beforeIndex].trim().length, 0) * 2 < Math.max(beforeText.replace(/\s/g, "").length, afterText.replace(/\s/g, "").length)) {
		return [[beforeText], [afterText]];
	}
	return wordLists.map((wordList, sideIndex) => {
		const lineNodes = [];
		let shownCount = 0;
		for (const wordIndex of [...wordPairs.map((wordPair) => wordPair[sideIndex]), wordList.length]) {
			wordIndex > shownCount && lineNodes.push(el("mark", null, wordList.slice(shownCount, wordIndex).join("")));
			lineNodes.push(wordList[wordIndex] ?? "");
			shownCount = wordIndex + 1;
		}
		return lineNodes;
	});
}

/** `before` and `after` side by side, with `around` lines that are the same about each change. The others fold. The head counts the lines that go and come, and leads to each place where lines go. A reader sees every line and no lead. */
export function compareNodes({ before: beforeText, after: afterText, beforeName, afterName, around: aroundCount = 3 }, blockTools = {}) {
	const beforeLines = textLines(beforeText), afterLines = textLines(afterText);
	if ((beforeText ?? "") === (afterText ?? "")) {
		return el("p", { class: "compare-same" });
	}
	const rowParts = [], sameRows = [], goneRows = [];
	let beforeShown = 0, afterShown = 0, goneCount = 0, newCount = 0;
	const lineRow = (changeWord, beforeIndex, afterIndex, beforeNode, afterNode) => el("tr", { "data-change": changeWord },
		el("td", { class: "line-number" }, beforeNode && String(beforeIndex + 1)), el("td", { class: "line-before" }, beforeNode),
		el("td", { class: "line-number" }, afterNode && String(afterIndex + 1)), el("td", { class: "line-after" }, afterNode));
	/** The lines that are the same since the last change: some stand before and after a change, the rest under a button. */
	const closeSame = (isLast) => {
		if (blockTools.isReader) {
			sameRows.length > 0 && rowParts.push(el("tbody", null, ...sameRows));
			sameRows.length = 0;
			return;
		}
		const headCount = rowParts.length > 0 ? aroundCount : 0, foldedRows = sameRows.slice(headCount, isLast ? undefined : Math.max(headCount, sameRows.length - aroundCount));
		if (foldedRows.length > 1) {
			const foldedPart = el("tbody", { hidden: true }, ...foldedRows);
			rowParts.push(el("tbody", null, ...sameRows.slice(0, headCount)),
				el("tbody", null, el("tr", null, el("td", { colspan: "4" }, el("button", { type: "button", class: "same-lines", "data-count": String(foldedRows.length), "aria-expanded": "false", onClick({ currentTarget: foldButton }) {
					foldedPart.hidden = !foldedPart.hidden;
					foldButton.setAttribute("aria-expanded", String(!foldedPart.hidden));
				} })))),
				foldedPart, el("tbody", null, ...sameRows.slice(headCount + foldedRows.length)));
		} else if (sameRows.length > 0) {
			rowParts.push(el("tbody", null, ...sameRows));
		}
		sameRows.length = 0;
	};
	for (const [beforeIndex, afterIndex] of [...samePairs(beforeLines, afterLines), [beforeLines.length, afterLines.length]]) {
		const goneLines = beforeLines.slice(beforeShown, beforeIndex), newLines = afterLines.slice(afterShown, afterIndex);
		if (goneLines.length + newLines.length > 0) {
			const changedRows = [];
			closeSame(false);
			for (let lineIndex = 0; lineIndex < Math.max(goneLines.length, newLines.length); lineIndex += 1) {
				const hasGone = lineIndex < goneLines.length, hasNew = lineIndex < newLines.length;
				const [goneNodes, newNodes] = hasGone && hasNew ? markedLines(goneLines[lineIndex], newLines[lineIndex]) : [[goneLines[lineIndex]], [newLines[lineIndex]]];
				changedRows.push(lineRow(hasGone && hasNew ? "changed" : hasGone ? "gone" : "new", beforeShown + lineIndex, afterShown + lineIndex, hasGone && el("del", null, ...goneNodes), hasNew && el("ins", null, ...newNodes)));
			}
			rowParts.push(el("tbody", null, ...changedRows));
			goneLines.length > 0 && goneRows.push(changedRows[0]);
			goneCount += goneLines.length;
			newCount += newLines.length;
		}
		if (beforeIndex < beforeLines.length) {
			sameRows.push(lineRow(null, beforeIndex, afterIndex, el("span", null, beforeLines[beforeIndex]), el("span", null, beforeLines[beforeIndex])));
		}
		beforeShown = beforeIndex + 1;
		afterShown = afterIndex + 1;
	}
	closeSame(true);
	const jumpButton = buttonNode("next-gone", null, { look: "command" }), placeNode = el("output");
	let currentPlace = -1;
	jumpButton.addEventListener("click", () => {
		goneRows[currentPlace]?.removeAttribute("aria-current");
		currentPlace = (currentPlace + 1) % goneRows.length;
		goneRows[currentPlace].setAttribute("aria-current", "true");
		goneRows[currentPlace].scrollIntoView({ block: "center" });
		placeNode.textContent = `${currentPlace + 1} / ${goneRows.length}`;
	});
	return el("text-compare", null, el("compare-head", null,
		el("compare-count", { class: "count-gone", "data-count": String(goneCount) }), el("compare-count", { class: "count-new", "data-count": String(newCount) }),
		goneRows.length > 0 && !blockTools.isReader && [jumpButton, placeNode]), el("table", null,
		el("colgroup", null, el("col", { class: "line-number" }), el("col"), el("col", { class: "line-number" }), el("col")),
		(beforeName || afterName) && el("thead", null, el("tr", null, el("th", { colspan: "2", scope: "colgroup" }, beforeName), el("th", { colspan: "2", scope: "colgroup" }, afterName))),
		...rowParts));
}
