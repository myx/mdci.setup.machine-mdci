## MagicHubHelpRead.awk -- the help of one tooling command, as it is, as the frame `help-text` of the Hub: {name, text}.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubHelpRead.awk`, with HELP_NAME in the environment.
BEGIN { printf "{\"command\":\"help-text\",\"arguments\":{\"name\":\"" ; emitText( ENVIRON["HELP_NAME"] ) ; printf "\",\"text\":\"" ; }
{ if ( NR > 1 ) { printf "\\n" ; } emitText( $0 ) ; }
END { printf "\"}}\n" ; }
