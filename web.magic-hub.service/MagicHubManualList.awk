## MagicHubManualList.awk -- the manuals of one kind, a line each: the project, a TAB, the file, as the frame `manual-names` of the Hub: {kind, entries}, each entry {name, title}, the title the first heading of the file.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubManualList.awk`, with MANUAL_KIND in the environment.
BEGIN { FS = "\t" ; printf "{\"command\":\"manual-names\",\"arguments\":{\"kind\":\"%s\",\"entries\":[", ENVIRON["MANUAL_KIND"] ; }
$1 == "" { next ; }
{
	manualTitle = ""
	while ( manualTitle == "" && ( getline manualLine < $2 ) > 0 ) {
		if ( manualLine ~ /^#[ \t]/ ) { manualTitle = manualLine ; gsub( /^#[ \t]+|[ \t]+$/, "", manualTitle ) ; }
	}
	close( $2 )
	printf "%s{\"name\":\"", ( manualCount++ ? "," : "" ) ; emitText( $1 )
	printf "\",\"title\":\"" ; emitText( manualTitle ) ; printf "\"}"
}
END { print "]}}" ; }
