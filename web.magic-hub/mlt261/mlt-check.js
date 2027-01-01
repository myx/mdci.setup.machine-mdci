/* Tells a person whose browser is too old, before any module loads. A plain script after the plane, in words that every browser reads. See docs/page.md, "Browser floor". */
(function () {
	var cssSupport = window.CSS && CSS.supports ? CSS : null;
	if (cssSupport && Object.hasOwn && window.CSSLayerBlockRule && window.CSSContainerRule && "noModule" in document.createElement("script")
		&& cssSupport.supports("selector(:has(a))") && cssSupport.supports("color", "light-dark(#000, #fff)") && cssSupport.supports("grid-template-rows", "subgrid") && cssSupport.supports("height", "1dvh")) {
		return;
	}
	var wordsNode = document.querySelector("plane-obsolete");
	if (!wordsNode) {
		wordsNode = document.createElement("plane-obsolete");
		wordsNode.appendChild(document.createTextNode("This browser is too old for this page. Please update it, or use another one."));
		document.body.appendChild(wordsNode);
	}
	wordsNode.removeAttribute("hidden");
	wordsNode.style.cssText = "display: block; padding: 2em; text-align: center;";
	document.querySelector("plane").style.display = "none";
	document.documentElement.setAttribute("data-browser", "obsolete");
})();
