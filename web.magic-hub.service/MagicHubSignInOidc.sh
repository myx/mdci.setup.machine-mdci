#!/usr/bin/env bash
## MagicHubSignInOidc.sh challenge|verify|check <peer id> <provider> -- the sign-in program of the Hub for an OpenID Connect provider, such as Google or KeyCloak (MagicHubApi.py names the contract).
## The provider proves an address, and only the one contact of this rig that holds it is let in, with the tier recorded here. The arguments come as one JSON object on stdin:
##   challenge   nothing                 answers {"url"}, the address of the provider the browser is sent to
##   verify      {"code", "state"}       what the provider sent the browser back with; answers the person
##   check       the person              answers the person as the rig knows them now
## MDAT_RIG_PORTAL_PROVIDERS is the folder of the settings, a file `<provider>.conf` each, with the lines `issuer: `, `client-id: `, `client-secret: ` and `return-url: `.
## The identity token comes from the provider itself over TLS, so its signature needs no check of its own (OpenID Connect Core, 3.1.3.7). Exit 1 refuses.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
set -u
: "${MMDAPP:?⛔ ERROR: MMDAPP is not set}" "${MDLT_ORIGIN:?⛔ ERROR: MDLT_ORIGIN is not set}" "${MDAT_DATA_ROOT:?⛔ ERROR: MDAT_DATA_ROOT is not set}"
MDSC_CMD="rig-portal-oidc"
OidField(){ ## text, path -- a field of a JSON object, empty where it is absent
	printf '%s' "$1" | LC_ALL=C awk -v jsonPath="$2" -v optionalFlag=1 -f "$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/harness/AgentsHarnessJsonField.awk" || :
}
OidRefuse(){ echo "$1" >&2 ; exit 1 ; }
oidInput="$( < /dev/stdin )"
if [ "$1" = "check" ] ; then
	oidEmail="$( OidField "$oidInput" email )" oidAccount="$( OidField "$oidInput" account )"
	[ -n "$oidAccount" ] || OidRefuse "the person has no account"
else
	oidAccount=""
	case "$2:$3" in *[!A-Za-z0-9:-]*) OidRefuse "the peer or the provider has a wrong name" ;; esac
	oidIssuer="" oidClient="" oidSecret="" oidReturn=""
	while IFS= read -r oidLine || [ -n "$oidLine" ] ; do
		case "$oidLine" in
			'issuer: '*) oidIssuer="${oidLine#*: }" ;;
			'client-id: '*) oidClient="${oidLine#*: }" ;;
			'client-secret: '*) oidSecret="${oidLine#*: }" ;;
			'return-url: '*) oidReturn="${oidLine#*: }" ;;
		esac
	done < "${MDAT_RIG_PORTAL_PROVIDERS:?⛔ ERROR: MDAT_RIG_PORTAL_PROVIDERS is not set}/$3.conf" || exit 2
	[ -n "$oidClient" ] && [ -n "$oidReturn" ] || { echo "⛔ ERROR: $3.conf needs client-id and return-url" >&2 ; exit 2 ; }
	case "$oidIssuer" in https://*|http://127.0.0.1:*) ;; *) echo "⛔ ERROR: $3.conf needs an issuer with https" >&2 ; exit 2 ;; esac
	oidFolder="$MMDAPP/.local/agents/rig-portal-oidc"
	oidKnown="$( curl -fsS --max-time 10 "$oidIssuer/.well-known/openid-configuration" )" || { echo "⛔ ERROR: $3 gave no configuration" >&2 ; exit 2 ; }
fi
case "$1" in
	challenge)
		( umask 077 && mkdir -p "$oidFolder" ) || exit 2
		find "$oidFolder" -type f -mmin +10 -exec rm -f {} +
		oidRandom="$( od -An -v -tx1 -N 96 /dev/urandom | tr -d ' \n' )"
		oidState="${oidRandom:0:64}" oidNonce="${oidRandom:64:64}" oidVerifier="${oidRandom:128:64}"
		( umask 077 && printf '%s %s %s %s\n' "$oidState" "$oidNonce" "$oidVerifier" "$3" > "$oidFolder/$2" ) || exit 2
		oidProof="$( printf '%s' "$oidVerifier" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=' )"
		oidStart="$( OidField "$oidKnown" authorization_endpoint )"
		case "$oidStart" in *'?'*) oidStart="$oidStart&" ;; *) oidStart="$oidStart?" ;; esac
		OID_CLIENT="$oidClient" OID_RETURN="$oidReturn" OID_START="$oidStart" OID_REST="state=$oidState&nonce=$oidNonce&code_challenge=$oidProof" \
			LC_ALL=C awk -f "${0%/*}/MagicHubJsonEmit.awk" -f "${0%/*}/MagicHubOidcUrl.awk"
		exit 0
	;;
	verify)
		IFS=' ' read -r oidState oidNonce oidVerifier oidName 2> /dev/null < "$oidFolder/$2" || OidRefuse "no sign-in was begun on this connection"
		rm -f "$oidFolder/$2"
		[ "$oidName" = "$3" ] && [ "$( OidField "$oidInput" state )" = "$oidState" ] || OidRefuse "the reply is for another sign-in"
		oidCode="$( OidField "$oidInput" code )"
		case "$oidCode" in ''|*[!A-Za-z0-9._~/+=-]*) OidRefuse "the code has a wrong form" ;; esac
		oidTokenUrl="$( OidField "$oidKnown" token_endpoint )"
		case "$oidTokenUrl" in https://*|http://127.0.0.1:*) ;; *) echo "⛔ ERROR: the token address of $3 is not https" >&2 ; exit 2 ;; esac
		## the secret and the code go by the standard input, never in the words of a process
		oidSecret="${oidSecret//\\/\\\\}"
		oidAnswer="$( printf 'data-urlencode = "%s"\n' "grant_type=authorization_code" "code=$oidCode" "redirect_uri=$oidReturn" "client_id=$oidClient" "client_secret=${oidSecret//\"/\\\"}" "code_verifier=$oidVerifier" \
			| curl -fsS --max-time 15 --config - "$oidTokenUrl" )" || OidRefuse "the provider took no code"
		oidToken="$( OidField "$oidAnswer" id_token )" ; oidToken="${oidToken#*.}" ; oidToken="$( printf '%s' "${oidToken%%.*}" | tr -- '-_' '+/' )"
		while [ $(( ${#oidToken} % 4 )) -ne 0 ] ; do oidToken="$oidToken=" ; done
		oidClaims="$( printf '%s' "$oidToken" | openssl base64 -d -A )" || OidRefuse "the token has a wrong form"
		[ "$( OidField "$oidClaims" iss )" = "$oidIssuer" ] || OidRefuse "the token is of another issuer"
		[ "$( OidField "$oidClaims" aud )" = "$oidClient" ] || OidRefuse "the token is for another client"
		[ "$( OidField "$oidClaims" nonce )" = "$oidNonce" ] || OidRefuse "the token is for another sign-in"
		oidExpires="$( OidField "$oidClaims" exp )"
		case "$oidExpires" in ''|*[!0-9]*) OidRefuse "the token has no end" ;; esac
		[ "$oidExpires" -gt "$( date +%s )" ] || OidRefuse "the token is over"
		[ "$( OidField "$oidClaims" email_verified )" = "true" ] || OidRefuse "the provider has not proved the address"
		oidEmail="$( OidField "$oidClaims" email )"
	;;
	check) ;;
	*) echo "⛔ ERROR: ${0##*/}: challenge, verify or check" >&2 ; exit 2 ;;
esac
. "$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/rig/AgentsTools.RigPortalAddress.decl.include" || exit 2
AgentsToolsRigPortalAddress "$oidEmail" "$3" "$oidAccount"
