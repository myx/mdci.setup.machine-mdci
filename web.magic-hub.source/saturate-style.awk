## saturate-style.awk -- takes a style on stdin and STYLE_SATURATION, 0 to 100, and gives the style with that part of its colour left.
## A colour moves towards the grey that is as bright, so a text is read on it as well as before.
## Texts, the pictures that take their colour, and the marks of a state or a danger and the screens of a state stay as they are.

BEGIN {
	colourShare = ENVIRON["STYLE_SATURATION"] / 100;
}

function channelLight(hexDigits, channelLevel) {
	channelLevel = ( ( index("0123456789abcdef", substr(hexDigits, 1, 1)) - 1 ) * 16 + index("0123456789abcdef", substr(hexDigits, 2, 1)) - 1 ) / 255;
	return channelLevel <= 0.04045 ? channelLevel / 12.92 : ( ( channelLevel + 0.055 ) / 1.055 ) ^ 2.4;
}

function channelDigits(greyLight, channelValue) {
	channelValue = greyLight + ( channelValue - greyLight ) * colourShare;
	return sprintf("%02x", int(( channelValue <= 0.0031308 ? channelValue * 12.92 : 1.055 * channelValue ^ ( 1 / 2.4 ) - 0.055 ) * 255 + 0.5));
}

function fadeColour(colourCode, redLight, greenLight, blueLight, greyLight) {
	colourCode = tolower(substr(colourCode, 2));
	if (length(colourCode) < 6) {
		gsub(/./, "&&", colourCode);
	}
	redLight = channelLight(substr(colourCode, 1, 2));
	greenLight = channelLight(substr(colourCode, 3, 2));
	blueLight = channelLight(substr(colourCode, 5, 2));
	greyLight = 0.2126 * redLight + 0.7152 * greenLight + 0.0722 * blueLight;
	return "#" channelDigits(greyLight, redLight) channelDigits(greyLight, greenLight) channelDigits(greyLight, blueLight) substr(colourCode, 7);
}

{
	restText = $0;
	newText = "";
	while (match(restText, inComment ? "[*]/" : "/[*]|[{};:]|#[0-9a-fA-F]+")) {
		pieceText = substr(restText, 1, RSTART - 1);
		markText = substr(restText, RSTART, RLENGTH);
		restText = substr(restText, RSTART + RLENGTH);
		openText = openText pieceText;
		if (markText == "/*" || markText == "*/") {
			inComment = markText == "/*";
			openText = "";
		} else if (markText == ":") {
			## a selector has colons too, and its brace drops what was taken for a name here
			if (propertyName == "") {
				propertyName = openText;
				gsub(/[[:space:]]/, "", propertyName);
			}
			openText = openText markText;
		} else if (substr(markText, 1, 1) == "#") {
			if (propertyName != "" && !isState && propertyName !~ /^color$|-ink$|^--(ui-(title|ok|ask|bad)|tone-danger)/) {
				markText = fadeColour(markText);
			}
		} else {
			if (markText != ";") {
				isState = markText == "{" && openText ~ /screen\.(offline|connecting|unknown|obsolete|error|javascript)/;
			}
			openText = "";
			propertyName = "";
		}
		newText = newText pieceText markText;
	}
	openText = openText restText " ";
	print newText restText;
}
