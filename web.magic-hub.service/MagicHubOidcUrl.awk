## MagicHubOidcUrl.awk -- the address a browser is sent to for an OpenID Connect sign-in, as the JSON object {"url"}. It reads no input, only the environment:
## OID_START the provider's address, ending in ? or &, OID_CLIENT and OID_RETURN as they are, OID_REST the parameters that need no escape.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubOidcUrl.awk`.
function escapeText( plainText,   escapedText, charAt, oneChar ){
	for ( charAt = 1 ; charAt <= length( plainText ) ; charAt++ ) {
		oneChar = substr( plainText, charAt, 1 )
		escapedText = escapedText ( oneChar ~ /[A-Za-z0-9._~-]/ ? oneChar : sprintf( "%%%02X", charCodes[oneChar] ) )
	}
	return escapedText
}
BEGIN {
	for ( codeNumber = 1 ; codeNumber < 256 ; codeNumber++ ) { charCodes[sprintf( "%c", codeNumber )] = codeNumber ; }
	printf "{\"url\":\""
	emitText( ENVIRON["OID_START"] "response_type=code&scope=openid%20email&code_challenge_method=S256&client_id=" escapeText( ENVIRON["OID_CLIENT"] ) "&redirect_uri=" escapeText( ENVIRON["OID_RETURN"] ) "&" ENVIRON["OID_REST"] )
	print "\"}"
	exit
}
