## MagicHubDashboard.awk -- the rows of LocalTools.ManagerDashboard.include as the frame `dashboard-panels` {panels}: a panel is {name, label, figures, words}, where `words` stand for a panel with no figure.
## A figure is {name, label, value, unit, level, share, limit, warnFrom, badFrom}: unit count|bytes|seconds, level ok|warn|bad, share a percent or null, and the last three numbers in the unit of the value, or null where it has no limit.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubDashboard.awk`.
BEGIN { FS = "\t" ; printf "{\"command\":\"dashboard-panels\",\"arguments\":{\"panels\":[" ; }
function emitField( fieldName, fieldText ){
	if ( fieldText == "-" ) { fieldText = "" ; }
	gsub( /_/, " ", fieldText )
	printf "\"%s\":\"", fieldName ; emitText( fieldText ) ; printf "\""
}
function closePanel(){
	if ( panelCount ) { printf "]," ; emitField( "words", panelWords ) ; printf "}" ; }
	figureCount = 0 ; panelWords = ""
}
function numberOf( fieldText ){ return fieldText ~ /^[0-9]+$/ ? fieldText : "null" ; }
$1 == "block" {
	closePanel()
	printf "%s{\"name\":\"%s\",", ( panelCount++ ? "," : "" ), $2 ; emitField( "label", $3 ) ; printf ",\"figures\":["
}
## a folder of the machine says nothing to a person at a page
$1 == "figure" && $5 !~ /^\// {
	printf "%s{\"name\":\"%s\",", ( figureCount++ ? "," : "" ), $3
	emitField( "label", $4 ) ; printf "," ; emitField( "value", $5 ) ; printf "," ; emitField( "unit", $6 ) ; printf "," ; emitField( "level", $7 )
	printf ",\"share\":%s,\"limit\":%s,\"warnFrom\":%s,\"badFrom\":%s}", numberOf( $8 ), numberOf( $9 ), numberOf( $10 ), numberOf( $11 )
}
$1 == "lead" { panelWords = $4 ; }
END { closePanel() ; print "]}}" ; }
