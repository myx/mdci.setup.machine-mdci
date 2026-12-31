## MagicHubSubsystemRead.awk -- what `--manager-subsystem-read` prints, as the frame `subsystem-text` {name, repository, text} of the Hub. Its second row, the place of the manual on the machine, is left out.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubSubsystemRead.awk`, with SUBSYSTEM_NAME in the environment.
NR == 1 {
	sub( /^repository\t/, "" )
	printf "{\"command\":\"subsystem-text\",\"arguments\":{\"name\":\"%s\",\"repository\":\"", ENVIRON["SUBSYSTEM_NAME"]
	emitText( $0 == "-" ? "" : $0 ) ; printf "\",\"text\":\""
}
NR > 2 { if ( NR > 3 ) { printf "\\n" ; } emitText( $0 ) ; }
END { print "\"}}" ; }
