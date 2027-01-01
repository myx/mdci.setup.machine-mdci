## MagicHubRouting.awk -- the rows of `--manager-deploy-route-read` as the frame `routing-facts` {routers: [{name, host, file, at, added, changed, removed}], plan, changes: [{change, section, name, fields}], entries: [{section, name}]}.
## `at` is left out where nothing was applied from here, and `plan`, `changes` and `entries` where no router was named. Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubRouting.awk`.
BEGIN {
	FS = "\t"
	printf "{\"command\":\"routing-facts\",\"arguments\":{\"routers\":["
}
$1 == "route-router" {
	printf "%s{\"name\":\"", ( routerCount++ ? "," : "" ) ; emitText( $2 ) ; printf "\",\"host\":\"" ; emitText( $3 ) ; printf "\",\"file\":\"" ; emitText( $4 )
	printf "\"%s,\"added\":%d,\"changed\":%d,\"removed\":%d}", ( $5 == "none" ? "" : ",\"at\":" ( $5 + 0 ) ), $6, $7, $8
}
$1 == "route-plan" { planText = $2 ; }
$1 == "route-change" { changeRows[++changeCount] = $0 ; }
$1 == "route-entry" { entryRows[++entryCount] = $0 ; }
END {
	printf "]"
	if ( planText != "" ) {
		printf ",\"plan\":\"" ; emitText( planText ) ; printf "\",\"changes\":["
		for ( rowAt = 1 ; rowAt <= changeCount ; rowAt++ ) {
			split( changeRows[rowAt], rowValues, FS )
			printf "%s{\"change\":\"", ( rowAt > 1 ? "," : "" ) ; emitText( rowValues[2] ) ; printf "\",\"section\":\"" ; emitText( rowValues[3] )
			printf "\",\"name\":\"" ; emitText( rowValues[4] ) ; printf "\",\"fields\":\"" ; emitText( rowValues[5] ) ; printf "\"}"
		}
		printf "],\"entries\":["
		for ( rowAt = 1 ; rowAt <= entryCount ; rowAt++ ) {
			split( entryRows[rowAt], rowValues, FS )
			printf "%s{\"section\":\"", ( rowAt > 1 ? "," : "" ) ; emitText( rowValues[2] ) ; printf "\",\"name\":\"" ; emitText( rowValues[3] ) ; printf "\"}"
		}
		printf "]"
	}
	print "}}"
}
