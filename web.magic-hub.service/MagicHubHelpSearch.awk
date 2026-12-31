## MagicHubHelpSearch.awk -- the tooling commands, a line each: the name, a TAB, the file or `-`, as the frame `help-found` of the Hub: {query, entries, more}, each entry {name, project, summary, isNamed}.
## An entry holds every word of HELP_QUERY in its name, its syntax lines or its help. First stand those whose name alone holds them, `isNamed`. `more` is true where some were left out for their number.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubHelpSearch.awk`, with HELP_QUERY, MMDAPP and MDLT_ORIGIN in the environment.
BEGIN {
	FS = "\t" ; entryLimit = 50
	wordCount = split( tolower( ENVIRON["HELP_QUERY"] ), queryWords, " " )
}
## marks the words this text holds, so that a long help is never kept whole
function noteWords( heldText,   wordIndex ){
	if ( foundCount == wordCount ) { return ; }
	heldText = tolower( heldText )
	for ( wordIndex = 1 ; wordIndex <= wordCount ; wordIndex++ ) {
		if ( foundWords[wordIndex] != NR && index( heldText, queryWords[wordIndex] ) ) { foundWords[wordIndex] = NR ; foundCount++ ; }
	}
}
$1 == "" { next ; }
{
	helpSummary = projectName = "" ; foundCount = 0
	noteWords( $1 )
	isNamed = foundCount == wordCount
	if ( $2 != "-" ) {
		helpStem = $1 ; sub( /\.fn\.sh$/, "", helpStem )
		helpFolder = $2 ; sub( /\/[^\/]*$/, "", helpFolder ) ; sub( /\/[^\/]*$/, "", helpFolder )
		if ( index( helpFolder, ENVIRON["MDLT_ORIGIN"] "/" ) == 1 ) { projectName = substr( helpFolder, length( ENVIRON["MDLT_ORIGIN"] ) + 2 ) ; }
		else if ( index( helpFolder, ENVIRON["MMDAPP"] "/source/" ) == 1 ) { projectName = substr( helpFolder, length( ENVIRON["MMDAPP"] ) + 9 ) ; }
		helpFile = helpFolder "/sh-lib/help/Help." helpStem ".include"
		while ( ( getline helpLine < helpFile ) > 0 ) { if ( helpLine ~ /^[ \t]*echo "📘 syntax: / ) { noteWords( helpLine ) ; } }
		close( helpFile )
		helpFile = helpFolder "/sh-lib/help/Help." helpStem ".help.md"
		inSummary = 0
		while ( ( getline helpLine < helpFile ) > 0 ) {
			noteWords( helpLine )
			if ( helpLine ~ /^#+[ \t]*Summary:/ ) { inSummary = 1 ; continue ; }
			if ( ! inSummary ) { continue ; }
			gsub( /^[ \t]+|[ \t]+$/, "", helpLine )
			if ( helpLine != "" ) { helpSummary = helpSummary ( helpSummary != "" ? " " : "" ) helpLine ; } else if ( helpSummary != "" ) { inSummary = 0 ; }
		}
		close( helpFile )
	}
	if ( foundCount < wordCount ) { next ; }
	if ( isNamed ) { namedOrder[++namedCount] = NR ; } else { otherOrder[++otherCount] = NR ; }
	entryNames[NR] = $1 ; entryProjects[NR] = projectName ; entrySummaries[NR] = helpSummary
}
END {
	printf "{\"command\":\"help-found\",\"arguments\":{\"query\":\"" ; emitText( ENVIRON["HELP_QUERY"] ) ; printf "\",\"entries\":["
	for ( entryIndex = 1 ; entryIndex <= namedCount + otherCount && entryIndex <= entryLimit ; entryIndex++ ) {
		entryRow = entryIndex <= namedCount ? namedOrder[entryIndex] : otherOrder[entryIndex - namedCount]
		printf "%s{\"name\":\"", ( entryIndex > 1 ? "," : "" ) ; emitText( entryNames[entryRow] )
		printf "\",\"project\":\"" ; emitText( entryProjects[entryRow] )
		printf "\",\"summary\":\"" ; emitText( entrySummaries[entryRow] )
		printf "\",\"isNamed\":%s}", ( entryIndex <= namedCount ? "true" : "false" )
	}
	printf "],\"more\":%s}}\n", ( namedCount + otherCount > entryLimit ? "true" : "false" )
}
