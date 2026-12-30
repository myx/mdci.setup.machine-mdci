// A picture that a press opens large. See docs/controls.md, "A picture that opens large".

import { el } from "./markup.js";

// the addresses a picture is loaded from: an SVG in a `data:` address is none of them
const IMAGE_SHAPE = /^(?:https:\/\/|blob:|data:image\/(?!svg)[a-z0-9.+-]+[;,])/i;

/** The picture as a button, or `null` for an address that is not loaded. */
export function pictureNode(pictureAddress, pictureText = "") {
	if (!IMAGE_SHAPE.test(pictureAddress)) {
		return null;
	}
	// the address is set here, since `el` keeps no `data:` or `blob:` address, and after `loading`, which holds only so
	const drawImage = (imageProps) => Object.assign(el("img", { ...imageProps, decoding: "async", referrerpolicy: "no-referrer" }), { src: pictureAddress });
	return el("button", { type: "button", class: "picture-open", "aria-haspopup": "dialog", onClick({ currentTarget: pictureButton }) {
		const pictureBox = el("dialog", {
			class: "picture-box", "aria-label": pictureText || null,
			onClick: ({ target: pressedNode }) => pressedNode.localName === "img" || pictureBox.close(),
			onClose() {
				pictureBox.remove();
				// Safari gives a pressed button no focus, so the browser has none to give back
				pictureButton.focus({ preventScroll: true });
			}
		}, el("button", { type: "button", class: "button-close", "data-i": "close" }), drawImage({ alt: "" }), pictureText && el("picture-text", null, pictureText));
		// outside the plane, whose Escape would close the box under this one
		document.body.append(pictureBox);
		pictureBox.showModal();
	} }, drawImage({ alt: pictureText, loading: "lazy" }));
}
