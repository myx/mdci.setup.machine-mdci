// One reader document from data: detached elements, a full HTML source, and plain text for a log.

import { el, safeUrl } from "../mlt261/markup.js";
import { blockNode } from "./block-kinds.js";

const SKIPPED_KINDS = "script, style, button, input, select, textarea, form, [hidden]";
const BLOCK_KINDS = new Set(["address", "article", "aside", "blockquote", "div", "dl", "fieldset", "figcaption", "figure", "footer", "header", "main", "nav", "ol", "section", "ul"]);

const oneLine = (node) => node.textContent.replace(/\s+/gu, " ").trim();

/** One line each for a field, an item and a row. A detail table keeps its cells apart with a tab. */
function textOf(readerNode) {
	const lines = [];
	let line = "", pendingLabel = "";
	const flushLine = () => {
		const trimmedLine = line.replace(/\s+/gu, " ").trim();
		trimmedLine && lines.push(trimmedLine);
		line = "";
	};
	const walk = (node) => {
		if (node.nodeType === Node.TEXT_NODE) {
			line += node.data;
			return;
		}
		if (node.nodeType !== Node.ELEMENT_NODE || node.matches(SKIPPED_KINDS)) {
			return;
		}
		const kindName = node.localName;
		if (kindName === "br") {
			flushLine();
			return;
		}
		if (/^h[1-6]$/u.test(kindName) || kindName === "p" || kindName === "blockquote" || kindName === "figcaption") {
			flushLine();
			const shownLine = oneLine(node);
			shownLine && lines.push(shownLine);
			return;
		}
		if (kindName === "pre") {
			flushLine();
			const shownText = node.textContent.replace(/\n+$/u, "");
			shownText && lines.push(shownText);
			return;
		}
		if (kindName === "tr") {
			flushLine();
			const shownLine = [...node.children].filter((cellNode) => /^(td|th)$/u.test(cellNode.localName)).map(oneLine).join("\t");
			shownLine.trim() && lines.push(shownLine);
			return;
		}
		if (kindName === "dt") {
			flushLine();
			pendingLabel = oneLine(node);
			return;
		}
		if (kindName === "dd") {
			flushLine();
			const shownValue = oneLine(node);
			const shownLine = pendingLabel ? `${pendingLabel}: ${shownValue}` : shownValue;
			shownLine && lines.push(shownLine);
			pendingLabel = "";
			return;
		}
		if (kindName === "li") {
			flushLine();
			const shownLine = oneLine(node);
			shownLine && lines.push(`- ${shownLine}`);
			return;
		}
		for (const childNode of node.childNodes) {
			walk(childNode);
		}
		BLOCK_KINDS.has(kindName) && flushLine();
	};
	walk(readerNode);
	flushLine();
	return lines.join("\n");
}

/** `blocks` is one block or a list of them. `styles` are the stylesheet addresses of the page that made it. `tools` may add a drawing, while reader presentation is always in force. */
export function readerDocument(blocks, { title = "", lang = document.documentElement.lang || "en", dir = document.documentElement.dir, styles = [], path = "document", tools = {} } = {}) {
	const blockList = blocks === null || blocks === undefined ? [] : Array.isArray(blocks) ? blocks : [blocks];
	const readerTools = { ...tools, isReader: true };
	const blockNodes = blockList.map((blockData, blockIndex) => blockNode(blockData, `${path}/${blockIndex}`, readerTools)).filter(Boolean);
	const node = el("view-document", { lang, dir: dir || null }, title && el("h1", null, title), ...blockNodes);

	const htmlDocument = document.implementation.createHTMLDocument("");
	htmlDocument.documentElement.lang = lang;
	dir && (htmlDocument.documentElement.dir = dir);
	const charsetNode = htmlDocument.createElement("meta");
	charsetNode.setAttribute("charset", "utf-8");
	const viewportNode = htmlDocument.createElement("meta");
	viewportNode.setAttribute("name", "viewport");
	viewportNode.setAttribute("content", "width=device-width, initial-scale=1");
	const titleNode = htmlDocument.createElement("title");
	titleNode.textContent = title;
	const styleNodes = styles.filter(Boolean).map((styleAddress) => {
		const safeAddress = safeUrl(styleAddress);
		if (!safeAddress || !/^https?:/iu.test(safeAddress)) {
			return null;
		}
		const linkNode = htmlDocument.createElement("link");
		linkNode.setAttribute("rel", "stylesheet");
		linkNode.setAttribute("href", safeAddress);
		return linkNode;
	}).filter(Boolean);
	htmlDocument.head.append(charsetNode, viewportNode, titleNode, ...styleNodes);
	htmlDocument.body.append(htmlDocument.importNode(node, true));
	return { node, html: `<!doctype html>\n${htmlDocument.documentElement.outerHTML}\n`, text: textOf(node) };
}
