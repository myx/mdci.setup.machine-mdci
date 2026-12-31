## MagicHubSubsystems.awk -- the rows of `--manager-subsystem-list` as the frame `subsystem-names` {isMissing, entries} of the Hub. An entry is {name, state, role, acts}: `state` installed or missing, `role` base, shared, console, runner or empty, `acts` those of install, update and uninstall that are offered, in this order.
## `isMissing` with RUNNER_MISSING in the environment: nothing here runs tasks, so no act is offered. `source` has the role `runner`, since it runs the tasks of the Hub, and is never uninstalled from it.
BEGIN {
	FS = "\t" ; isMissing = ENVIRON["RUNNER_MISSING"] != ""
	split( "install update uninstall", actNames, " " ) ; split( "5 7 6", actFields, " " )
	printf "{\"command\":\"subsystem-names\",\"arguments\":{\"isMissing\":%s,\"entries\":[", ( isMissing ? "true" : "false" )
}
$1 == "subsystem" {
	if ( $2 == "source" ) { $4 = "runner" ; $6 = "no" ; }
	printf "%s{\"name\":\"%s\",\"state\":\"%s\",\"role\":\"%s\",\"acts\":[", ( rowCount++ ? "," : "" ), $2, $3, ( $4 == "-" ? "" : $4 )
	actCount = 0
	for ( actAt = 1 ; actAt <= 3 && ! isMissing ; actAt++ ) {
		if ( $( actFields[actAt] ) == "yes" ) { printf "%s\"%s\"", ( actCount++ ? "," : "" ), actNames[actAt] ; }
	}
	printf "]}"
}
END { print "]}}" ; }
