/** Saves text or a Blob under a file name, through the download action of the browser. Call it in the turn of a person's press, so the browser lets the file go. */
export function saveFile(fileName, content, { type = "text/plain;charset=utf-8" } = {}) {
	const fileBlob = content instanceof Blob ? content : new Blob([content], { type });
	const fileAddress = URL.createObjectURL(fileBlob);
	const saveNode = document.createElement("a");
	saveNode.href = fileAddress;
	saveNode.download = fileName;
	saveNode.hidden = true;
	document.body.append(saveNode);
	try {
		saveNode.click();
	} finally {
		saveNode.remove();
		setTimeout(() => URL.revokeObjectURL(fileAddress), 0);
	}
}
