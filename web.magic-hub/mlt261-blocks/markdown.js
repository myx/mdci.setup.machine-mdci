// A text of Markdown as elements. Nothing of the text is ever markup: HTML in it is shown as it was written.

import { copyNode } from "../mlt261/copy.js";
import { el } from "../mlt261/markup.js";
import { linkNode } from "../mlt261/values.js";

const NEST_LIMIT = 12;
const FENCE_LINE = /^\s*(`{3,}|~{3,})/;
const HEADING_LINE = /^(#{1,6})\s+(\S.*)$/;
const RULE_LINE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE_LINE = /^\s{0,3}> ?/;
const ITEM_LINE = /^(\s*)([-*+]|\d{1,9}[.)])(\s+)(?=\S)/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
/** What ends a paragraph with no empty line before it. A number does only as `1.`, so a year at the start of a line begins no list. */
const PARAGRAPH_END = /^(?:\s*$|#{1,6}\s+\S|\s*(?:`{3,}|~{3,})|\s{0,3}>|\s*(?:[-*+]|1[.)])\s+\S)/;

const INLINE_MARK = new RegExp([
	/\\(?<plainSign>[!-/:-@[-`{-~])/,
	/``(?<longCode>(?:[^`]|`(?!`))+)``/,
	/`(?<shortCode>[^`]+)`/,
	/\*\*(?<starStrong>(?:[^*]|\*(?!\*))+)\*\*/,
	/(?<!\w)__(?<lineStrong>(?:[^_]|_(?!_))+)__(?!\w)/,
	/\*(?<starStress>[^\s*](?:[^*]*[^\s*])?)\*/,
	/(?<!\w)_(?<lineStress>[^\s_](?:[^_]*[^\s_])?)_(?!\w)/,
	/~~(?<droppedText>[^~]+)~~/,
	/!?\[(?<linkText>[^[\]]+)\]\((?<linkAddress>[^()\s]+)(?:\s+"[^"]*")?\)/,
	/<(?<framedAddress>https:\/\/[^<>\s]+)>/,
	/(?<bareAddress>https:\/\/[^\s<>()"]*[^\s<>()".,;:!?'*_])/
].map((markPattern) => markPattern.source).join("|"), "g");

function inlineNodes(lineText) {
	const madeNodes = [];
	let plainFrom = 0;
	for (const markMatch of lineText.matchAll(INLINE_MARK)) {
		const markParts = markMatch.groups;
		madeNodes.push(lineText.slice(plainFrom, markMatch.index));
		plainFrom = markMatch.index + markMatch[0].length;
		if (markParts.plainSign) {
			madeNodes.push(markParts.plainSign);
		} else if (markParts.longCode ?? markParts.shortCode) {
			madeNodes.push(el("code", null, markParts.longCode ?? markParts.shortCode));
		} else if (markParts.linkText) {
			madeNodes.push(markMatch[0].startsWith("!") ? el("span", { class: "picture-name", title: markParts.linkAddress }, markParts.linkText) : linkNode(markParts.linkAddress, ...inlineNodes(markParts.linkText)));
		} else if (markParts.framedAddress ?? markParts.bareAddress) {
			madeNodes.push(linkNode(markParts.framedAddress ?? markParts.bareAddress, markParts.framedAddress ?? markParts.bareAddress));
		} else {
			const strongText = markParts.starStrong ?? markParts.lineStrong, stressText = markParts.starStress ?? markParts.lineStress;
			madeNodes.push(el(strongText ? "strong" : stressText ? "em" : "del", null, ...inlineNodes(strongText ?? stressText ?? markParts.droppedText)));
		}
	}
	madeNodes.push(lineText.slice(plainFrom));
	return madeNodes.filter((madeNode) => madeNode !== "");
}

const cellTexts = (tableLine) => tableLine.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((cellText) => cellText.trim());

/** The items of the list that starts at `firstLine`, and the line after it. An item holds its lines without the indent of its text. */
function listItems(textLines, firstLine) {
	const [, listIndent, listSign] = ITEM_LINE.exec(textLines[firstLine]), isNumbered = /\d/.test(listSign), itemList = [];
	let lineIndex = firstLine, textIndent = 0;
	for (; lineIndex < textLines.length; lineIndex += 1) {
		const textLine = textLines[lineIndex], itemMatch = ITEM_LINE.exec(textLine), lineIndent = textLine.search(/\S/);
		if (itemMatch && itemMatch[1].length < listIndent.length + 2) {
			if (/\d/.test(itemMatch[2]) !== isNumbered || RULE_LINE.test(textLine)) { break; }
			textIndent = itemMatch[1].length + itemMatch[2].length + Math.min(itemMatch[3].length, 4);
			itemList.push([textLine.slice(textIndent)]);
		} else if (lineIndent < 0) {
			itemList.at(-1).push("");
		} else if (lineIndent >= textIndent) {
			itemList.at(-1).push(textLine.slice(textIndent));
		} else if (itemList.at(-1).at(-1) !== "" && !PARAGRAPH_END.test(textLine)) {
			itemList.at(-1).push(textLine.trimStart());
		} else {
			break;
		}
	}
	return { itemList, nextLine: lineIndex, startNumber: isNumbered ? parseInt(listSign, 10) : null };
}

function lineNodes(textLines, nestDepth) {
	const madeNodes = [];
	for (let lineIndex = 0; lineIndex < textLines.length;) {
		const textLine = textLines[lineIndex], firstLine = lineIndex, fenceMatch = FENCE_LINE.exec(textLine), headingMatch = HEADING_LINE.exec(textLine);
		lineIndex += 1;
		if (textLine.trim() === "") { continue; }
		if (fenceMatch) {
			while (lineIndex < textLines.length && !textLines[lineIndex].trimStart().startsWith(fenceMatch[1])) { lineIndex += 1; }
			const codeText = textLines.slice(firstLine + 1, lineIndex).join("\n");
			madeNodes.push(copyNode(codeText, el("pre", null, el("code", null, codeText))));
			lineIndex += 1;
		} else if (headingMatch) {
			// the block has its title at the second level, so a text begins at the third
			madeNodes.push(el(`h${Math.min(headingMatch[1].length + 2, 6)}`, null, ...inlineNodes(headingMatch[2].trimEnd().replace(/(?<=\s)#+$/, "").trimEnd())));
		} else if (RULE_LINE.test(textLine)) {
			madeNodes.push(el("hr"));
		} else if (QUOTE_LINE.test(textLine) && nestDepth < NEST_LIMIT) {
			while (lineIndex < textLines.length && QUOTE_LINE.test(textLines[lineIndex])) { lineIndex += 1; }
			madeNodes.push(el("blockquote", null, ...lineNodes(textLines.slice(firstLine, lineIndex).map((quoteLine) => quoteLine.replace(QUOTE_LINE, "")), nestDepth + 1)));
		} else if (ITEM_LINE.test(textLine) && nestDepth < NEST_LIMIT) {
			const { itemList, nextLine, startNumber } = listItems(textLines, firstLine);
			madeNodes.push(el(startNumber === null ? "ul" : "ol", { start: startNumber }, ...itemList.map((itemLines) => {
				const [, taskSign, taskText] = /^\[([ xX])\]\s+(.*)$/.exec(itemLines[0]) ?? [], itemNodes = lineNodes(taskSign ? [taskText, ...itemLines.slice(1)] : itemLines, nestDepth + 1);
				// the first text stands in the item itself, so a plain list has no paragraphs
				return el("li", { class: taskSign && (taskSign === " " ? "open" : "done") }, ...(itemNodes[0]?.localName === "p" ? [...itemNodes[0].childNodes] : itemNodes.slice(0, 1)), ...itemNodes.slice(1));
			})));
			lineIndex = nextLine;
		} else if (textLine.includes("|") && textLines[lineIndex]?.includes("|") && TABLE_RULE.test(textLines[lineIndex])) {
			const columnTexts = cellTexts(textLine);
			lineIndex += 1;
			while (textLines[lineIndex]?.includes("|")) { lineIndex += 1; }
			madeNodes.push(el("block-table", null, el("table", null,
				el("thead", null, el("tr", null, ...columnTexts.map((columnText) => el("th", null, ...inlineNodes(columnText))))),
				el("tbody", null, ...textLines.slice(firstLine + 2, lineIndex).map((tableLine) => {
					const rowTexts = cellTexts(tableLine);
					return el("tr", null, ...columnTexts.map((columnText, cellIndex) => el("td", { "data-column": columnText }, ...inlineNodes(rowTexts[cellIndex] ?? ""))));
				})))));
		} else {
			while (lineIndex < textLines.length && !PARAGRAPH_END.test(textLines[lineIndex]) && !RULE_LINE.test(textLines[lineIndex])) { lineIndex += 1; }
			madeNodes.push(el("p", null, ...textLines.slice(firstLine, lineIndex).flatMap((paragraphLine, wordsIndex) => {
				const isLast = firstLine + wordsIndex === lineIndex - 1, isBroken = !isLast && /(?: {2}|\\)$/.test(paragraphLine);
				return [...inlineNodes((isBroken ? paragraphLine.replace(/\\$/, "") : paragraphLine).trim()), isLast ? "" : isBroken ? el("br") : " "];
			})));
		}
	}
	return madeNodes;
}

/** The elements a text of Markdown gives, in their order. */
export const markdownNodes = (markdownText) => lineNodes(String(markdownText).split(/\r?\n/), 0);
