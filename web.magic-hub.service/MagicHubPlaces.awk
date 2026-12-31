## MagicHubPlaces.awk -- the rows of LocalTools.ManagerPlace.include as a frame of the Hub. With no PLACE_NAME the list of the places, `place-names` {entries}. With one, the rows of its read and then those of its commands, `place-facts`: the fields of an entry with {facts, stands, members, commands}.
## An entry is {name, label, kind, ceiling, path, state, isHere, sessions}, `sessions` null where none are counted. A field `-` is empty.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubPlaces.awk`, with PLACE_NAME in the environment.
BEGIN {
	FS = "\t" ; isRead = ENVIRON["PLACE_NAME"] != ""
	split( "facts stands members commands", groupNames, " " )
	printf "{\"command\":\"%s\",\"arguments\":{%s", ( isRead ? "place-facts" : "place-names" ), ( isRead ? "" : "\"entries\":[" )
}
## the fields of the row from the second on, by their names; that of `wordName` has the blanks back that its row wrote as `_`
function emitFields( fieldNames, wordName,   nameList, nameCount, nameAt, nameText ){
	nameCount = split( fieldNames, nameList, " " )
	for ( nameAt = 1 ; nameAt <= nameCount ; nameAt++ ) {
		nameText = $( nameAt + 1 ) == "-" ? "" : $( nameAt + 1 )
		if ( nameList[nameAt] == wordName ) { gsub( /_/, " ", nameText ) ; }
		printf "%s\"%s\":\"", ( nameAt > 1 ? "," : "" ), nameList[nameAt] ; emitText( nameText ) ; printf "\""
	}
}
## the rows come group by group in the order of the names, so a group is closed when a later one begins, and one with no row is empty
function openGroup( groupWanted ){
	while ( groupAt < groupWanted ) { printf "%s,\"%s\":[", ( groupAt ? "]" : "" ), groupNames[++groupAt] ; rowCount = 0 ; }
}
$1 == "place" {
	if ( ! isRead ) { printf "%s{", ( placeCount++ ? "," : "" ) ; }
	emitFields( "name label kind ceiling path state", "label" )
	printf ",\"isHere\":%s,\"sessions\":%s", ( $8 == "yes" ? "true" : "false" ), ( $9 == "-" ? "null" : $9 + 0 )
	if ( ! isRead ) { printf "}" ; }
}
$1 == "info" { openGroup( 1 ) ; printf "%s{", ( rowCount++ ? "," : "" ) ; emitFields( "name value" ) ; printf "}" ; }
$1 == "stands" { openGroup( 2 ) ; printf "%s{", ( rowCount++ ? "," : "" ) ; emitFields( "kind name path" ) ; printf "}" ; }
## the rows of the commands end with the same members once more
$1 == "member" && ! isListed { openGroup( 3 ) ; printf "%s{", ( rowCount++ ? "," : "" ) ; emitFields( "name kind home setup folder" ) ; printf "}" ; }
$1 == "here" { isListed = 1 ; }
$1 == "command" { openGroup( 4 ) ; printf "%s{", ( rowCount++ ? "," : "" ) ; emitFields( "name package runs", "name" ) ; printf "}" ; }
END {
	if ( isRead ) { openGroup( 4 ) ; }
	print "]}}"
}
