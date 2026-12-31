## MagicHubManualRead.awk -- one manual of a project, as it is, as the frame `manual-text` of the Hub: {kind, name, text}.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubManualRead.awk`, with MANUAL_KIND and MANUAL_NAME in the environment.
BEGIN { printf "{\"command\":\"manual-text\",\"arguments\":{\"kind\":\"%s\",\"name\":\"", ENVIRON["MANUAL_KIND"] ; emitText( ENVIRON["MANUAL_NAME"] ) ; printf "\",\"text\":\"" ; }
{ if ( NR > 1 ) { printf "\\n" ; } emitText( $0 ) ; }
END { print "\"}}" ; }
