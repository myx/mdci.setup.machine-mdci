## MagicHubJsonEmit.awk -- `emitText( textValue )` writes text as the inside of a JSON string, no quotes: backslash, quote and control characters escaped.
## It writes at once, in pieces of 256 characters, so the cost grows with the length. Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f <caller>`.
BEGIN {
	emitSpecials = "[\\\\\"" sprintf( "%c", 1 ) "-" sprintf( "%c", 31 ) "]"
	for ( emitCode = 1 ; emitCode <= 31 ; emitCode++ ) { emitMap[sprintf( "%c", emitCode )] = sprintf( "\\u%04x", emitCode ) ; }
	emitMap["\t"] = "\\t" ; emitMap["\r"] = "\\r" ; emitMap["\\"] = "\\\\" ; emitMap["\""] = "\\\""
}
function emitText( textValue,   emitStart, emitSize, emitPiece, emitAt, emitWidth, emitMark ){
	if ( textValue !~ emitSpecials ) { printf "%s", textValue ; return ; }
	emitSize = length( textValue )
	for ( emitStart = 1 ; emitStart <= emitSize ; emitStart += 256 ) {
		emitPiece = substr( textValue, emitStart, 256 )
		if ( emitPiece !~ emitSpecials ) { printf "%s", emitPiece ; continue ; }
		emitWidth = length( emitPiece )
		for ( emitAt = 1 ; emitAt <= emitWidth ; emitAt++ ) {
			emitMark = substr( emitPiece, emitAt, 1 )
			if ( emitMark in emitMap ) { printf "%s", emitMap[emitMark] ; } else { printf "%s", emitMark ; }
		}
	}
}
