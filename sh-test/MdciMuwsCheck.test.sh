#!/usr/bin/env bash
## The install step 12.muws of setup.machine-mdci, run rather than read, offline, under /bin/sh and under dash: the host commands are stubs that log
## their argv, and the folder of the host settings is a temp folder. Held: a host that sets no MDCI_MUWS_DOMAIN gets no file and no call; the mode
## behind a front and the standalone mode each write their own nginx settings; a proxy header is trusted only from a named address; the client secret
## is for the account alone and is never printed; a foreign nginx.conf is left as it is. Where nginx is on PATH, it reads the written settings too.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
set -u
rigHere="$( cd "$( dirname "$0" )" && pwd -P )" || exit 1
rigFeature="${RIG_FEATURE:-${rigHere%/sh-test}}"
rigStep="$rigFeature/host/install/common-mdci.12.muws.txt"
rigRefuse(){ echo "⛔ ERROR: $1 -- refusing to report a result" >&2 ; exit 1 ; }
[ -f "$rigStep" ] || rigRefuse "missing: $rigStep"
[ -x /bin/dash ] || rigRefuse "no /bin/dash on this machine"
[ -n "${MMDAPP:-}" ] || rigRefuse "MMDAPP is not set"
mkdir -p "$MMDAPP/.local/temp" || exit 1
rigTmp="$( mktemp -d "$MMDAPP/.local/temp/MdciMuwsCheck.XXXXXX" )" || exit 1
trap 'rm -rf -- "$rigTmp"' EXIT

rigPassCount=0 rigFailCount=0
rigAssert(){ ## what is asserted, got, want
	if [ "$2" = "$3" ] ; then printf '  PASS  %s\n' "$1" ; rigPassCount=$(( rigPassCount + 1 ))
	else printf '  FAIL  %s\n        got:  %s\n        want: %s\n' "$1" "$2" "$3" ; rigFailCount=$(( rigFailCount + 1 )) ; fi
}

mkdir -p "$rigTmp/stubs"
printf '%s\n' '#!/bin/sh' 'echo "${0##*/} $*" >> "$RIG_LOG"' 'case " ${RIG_FAIL:-} " in *" ${0##*/} "*) exit 1 ;; esac' \
	'case "${0##*/} $*" in' \
	'	"sysrc -n muwsd_enable") [ -n "${RIG_ENABLE:-}" ] || exit 1 ; echo "$RIG_ENABLE" ;;' \
	'	"certbot certonly "*) mkdir -p "$MDCI_MUWS_ETC/letsencrypt/live/$MDCI_MUWS_DOMAIN" ; : > "$MDCI_MUWS_ETC/letsencrypt/live/$MDCI_MUWS_DOMAIN/fullchain.pem" ;;' \
	'esac' > "$rigTmp/stub"
chmod +x "$rigTmp/stub"
for rigTool in pkg sysrc service monit nginx certbot chown ; do cp "$rigTmp/stub" "$rigTmp/stubs/$rigTool" ; done

rigNew(){ ## run name -- a host of its own, with the toolchain and the settings file nginx is installed with
	rigRoot="$rigTmp/$1" ; rigEtc="$rigRoot/etc"
	mkdir -p "$rigEtc/nginx" "$rigEtc/rc.d" "$rigRoot/home/workspace.mdci/.local/myx/myx.distro-agents/sh-scripts"
	printf '#!/bin/sh\n' > "$rigRoot/home/workspace.mdci/.local/myx/myx.distro-agents/sh-scripts/DistroAgentsTools.fn.sh"
	chmod +x "$rigRoot/home/workspace.mdci/.local/myx/myx.distro-agents/sh-scripts/DistroAgentsTools.fn.sh"
	printf 'events {}\n' > "$rigEtc/nginx/nginx.conf" ; cp "$rigEtc/nginx/nginx.conf" "$rigEtc/nginx/nginx.conf-dist"
	: > "$rigRoot/log"
	mkdir -p "$rigRoot/files/mdci-muws-page/i" "$rigRoot/page"
	echo new > "$rigRoot/files/mdci-muws-page/index.html" ; echo mark > "$rigRoot/files/mdci-muws-page/i/mark.svg" ; chmod -R o-rwx "$rigRoot/files/mdci-muws-page"
	mkdir -p "$rigRoot/files/mdci-muws-service" "$rigRoot/service" ; echo new > "$rigRoot/files/mdci-muws-service/MagicHubStart.sh" ; chmod 600 "$rigRoot/files/mdci-muws-service/MagicHubStart.sh" ; echo old > "$rigRoot/service/MagicHubStart.sh" ; echo gone > "$rigRoot/service/gone.py"
	echo old > "$rigRoot/page/index.html" ; echo gone > "$rigRoot/page/gone.js"
}
rigRun(){ ## shell, NAME=value... -- the step on the host of the last rigNew: status in rigRc
	local rigShell="$1" ; shift ; rigRc=0
	env -i PATH="$rigTmp/stubs:/usr/bin:/bin" RIG_LOG="$rigRoot/log" MDCI_HOME="$rigRoot/home" MDCI_ACCOUNT=acct MDCI_FILES_PATH="$rigRoot/files" MDCI_MUWS_ETC="$rigEtc" MDCI_MUWS_PAGE_ROOT="$rigRoot/page" MDCI_MUWS_SERVICE_ROOT="$rigRoot/service" "$@" \
		"$rigShell" "$rigStep" > "$rigRoot/out" 2>&1 < /dev/null || rigRc=$?
}
rigHas(){ ## file, fixed text -- how many lines hold it
	grep -c -F -e "$2" "$1" 2> /dev/null || :
}
rigFiles(){ ## -- every file below the settings folder
	( cd "$rigEtc" && find . -type f | sort | tr '\n' ' ' )
}

for rigShell in /bin/sh /bin/dash ; do
	rigWord="${rigShell##*/}"
	echo "-- under $rigShell --"
	rigNew "$rigWord-off" ; rigRun "$rigShell"
	rigAssert "[$rigWord] no MDCI_MUWS_DOMAIN: exit 0, no call and no file" "$rigRc $( wc -l < "$rigRoot/log" | tr -d ' ' ) $( rigFiles )" "0 0 ./nginx/nginx.conf ./nginx/nginx.conf-dist "
	rigAssert "[$rigWord] no MDCI_MUWS_DOMAIN: the folder of the page is left as it is" "$( cat "$rigRoot/page/index.html" "$rigRoot/page/gone.js" | tr '\n' ' ' )" "old gone "

	rigNew "$rigWord-front"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_HTTP_PORT=24080 MDCI_MUWS_TRUSTED_PROXIES=192.0.2.1,192.0.2.0/28 MDCI_MUWS_GOOGLE_CLIENT_ID=client-one MDCI_MUWS_GOOGLE_CLIENT_SECRET=secret-one
	rigConf="$rigEtc/nginx/nginx.conf"
	rigAssert "[$rigWord] front: exit 0, nginx installed, no certificate asked for" "$rigRc $( rigHas "$rigRoot/log" 'pkg install -y nginx' ) $( rigHas "$rigRoot/log" certbot )" "0 1 0"
	rigAssert "[$rigWord] front: clear text on its port, no other listen" "$( grep -E '^[[:space:]]*listen' "$rigConf" | tr -s ' \t' ' ' | tr -d '\n' )" " listen 24080; listen [::]:24080;"
	rigAssert "[$rigWord] front: proxy headers trusted from each named address, and from nowhere else" "$( grep -E 'set_real_ip_from|real_ip_header' "$rigConf" | tr -s ' \t' ' ' | tr -d '\n' )" " set_real_ip_from 192.0.2.1; set_real_ip_from 192.0.2.0/28; real_ip_header X-Forwarded-For;"
	rigAssert "[$rigWord] front: the service gets the address nginx established, never the header as it came" "$( rigHas "$rigConf" 'X-Forwarded-For $remote_addr;' ) $( rigHas "$rigConf" 'proxy_add_x_forwarded_for' )" "1 0"
	rigAssert "[$rigWord] the WebSocket passes: version, upgrade, connection" "$( rigHas "$rigConf" 'proxy_http_version 1.1;' ) $( rigHas "$rigConf" 'Upgrade $http_upgrade;' ) $( rigHas "$rigConf" 'Connection $muws_connection;' )" "1 1 1"
	rigAssert "[$rigWord] front: nginx has the files of the page, and passes on the address of the service alone" "$( rigHas "$rigConf" "root $rigRoot/page;" ) $( grep -E '^[[:space:]]*(location|proxy_pass) ' "$rigConf" | grep -B1 proxy_pass | tr -s ' \t' ' ' | tr -d '\n' )" "1  location /rig/portal { proxy_pass http://127.0.0.1:24081;"
	rigAssert "[$rigWord] front: the page of this deploy is in place, whole, and nginx may read it" "$( cd "$rigRoot/page" && cat index.html i/mark.svg | tr '\n' ' ' ; ls -l index.html | cut -c1-10 ; ls -ld i | cut -c1-10 ; ls )" "new mark -rw-r--r--
drwxr-xr-x
i
index.html"
	rigAssert "[$rigWord] the return address of a provider leads to the service, its reply kept" "$( rigHas "$rigConf" 'location = /sign-in-return { return 302 https://rig.example/rig/portal/sign-in-return$is_args$args; }' )" 1
	rigAssert "[$rigWord] the service is enabled and started before nginx" "$( grep -E '^(service|sysrc (muwsd|nginx)_enable)' "$rigRoot/log" | tr '\n' '|' )" "sysrc muwsd_enable=YES|service muwsd restart|sysrc nginx_enable=YES|service nginx restart|"
	rigAssert "[$rigWord] the service of this deploy is in place, whole, and its account can run it and not change it" "$( cat "$rigRoot/service/MagicHubStart.sh" ) $( ls -l "$rigRoot/service/MagicHubStart.sh" | cut -c1-10 ) $( ls "$rigRoot/service" )" "new -rwxr-xr-x MagicHubStart.sh"
	rigAssert "[$rigWord] the start of the host is told where the service stands" "$( rigHas "$rigRoot/log" "muwsd_service=$rigRoot/service" )" 1
	rigNew "$rigWord-stopped" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front RIG_FAIL=pkg
	rigAssert "[$rigWord] a deploy that stops before the service leaves that service and its page" "$rigRc $( cat "$rigRoot/page/index.html" "$rigRoot/service/MagicHubStart.sh" | tr '\n' ' ' )" "1 old old "
	rigNew "$rigWord-nopage" ; rm -r "$rigRoot/files/mdci-muws-page" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front
	rigAssert "[$rigWord] a deploy that brings no page says so and keeps the one there is" "$rigRc $( cat "$rigRoot/page/index.html" ) $( rigHas "$rigRoot/out" 'WARNING: mdci:muws: this deploy brought no page' )" "0 old 1"
	rigNew "$rigWord-noservice" ; rm -r "$rigRoot/files/mdci-muws-service" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front
	rigAssert "[$rigWord] a deploy that brings no service stops, and the service and the page of before stay together" "$rigRc $( cat "$rigRoot/page/index.html" "$rigRoot/service/MagicHubStart.sh" | tr '\n' ' ' )$( rigHas "$rigRoot/out" '⛔ ERROR: mdci:muws: this deploy brought no service of the Hub' ) $( rigHas "$rigRoot/log" 'service muwsd' )" "1 old old 1 0"
	rigRoot="$rigTmp/$rigWord-front" ; rigEtc="$rigRoot/etc"
	rigAssert "[$rigWord] the rc.d script parses, is executable, and starts the Hub" "$( "$rigShell" -n "$rigEtc/rc.d/muwsd" 2>&1 && [ -x "$rigEtc/rc.d/muwsd" ] && rigHas "$rigEtc/rc.d/muwsd" 'muwsd_command="$muwsd_service/MagicHubStart.sh"' ) $( rigHas "$rigEtc/rc.d/muwsd" DistroAgentsTools )" "1 0"
	rigAssert "[$rigWord] monit watches it" "$( rigHas "$rigEtc/monitrc-muwsd.conf" 'check process muwsd' ) $( rigHas "$rigRoot/log" 'monit reload' )" "1 1"
	rigGoogle="$rigRoot/home/workspace.mdci/.local/agents/rig-portal/providers/google.conf"
	rigAssert "[$rigWord] Google signs in with the client the host names, and comes back to this host" "$( tr '\n' '|' < "$rigGoogle" 2> /dev/null )" "issuer: https://accounts.google.com|client-id: client-one|client-secret: secret-one|return-url: https://rig.example/sign-in-return|"
	rigAssert "[$rigWord] its secret is for the account alone, and is not printed" "$( ls -l "$rigGoogle" | cut -c1-10 ) $( rigHas "$rigRoot/out" secret-one ) $( rigHas "$rigRoot/log" secret-one )" "-rw------- 0 0"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_HTTP_PORT=24080 RIG_ENABLE=NO
	rigAssert "[$rigWord] a second deploy with no trusted address trusts no header" "$rigRc $( rigHas "$rigConf" real_ip )" "0 0"
	rigAssert "[$rigWord] and a service its owner disabled stays stopped" "$( rigHas "$rigRoot/log" 'service muwsd restart' ) $( rigHas "$rigRoot/log" 'muwsd_enable=YES' )" "1 1"
	rigNew "$rigWord-keycloak" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_KEYCLOAK_ISSUER=https://id.example/realms/one MDCI_MUWS_KEYCLOAK_CLIENT_ID=client-two MDCI_MUWS_KEYCLOAK_CLIENT_SECRET=secret-two
	rigKeycloak="$rigRoot/home/workspace.mdci/.local/agents/rig-portal/providers/keycloak.conf"
	rigAssert "[$rigWord] Keycloak signs in with the realm and the client the host names, and no warning says otherwise" "$rigRc $( cat "$rigKeycloak" 2> /dev/null | tr '\n' '|' ) $( rigHas "$rigRoot/out" 'no Google client is set' )" "0 issuer: https://id.example/realms/one|client-id: client-two|client-secret: secret-two|return-url: https://rig.example/sign-in-return| 0"
	rigAssert "[$rigWord] the secret of Keycloak is for the account alone, and is not printed" "$( ls -l "$rigKeycloak" 2> /dev/null | cut -c1-10 ) $( rigHas "$rigRoot/out" secret-two ) $( rigHas "$rigRoot/log" secret-two )" "-rw------- 0 0"

	rigNew "$rigWord-own" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MAGIC_COORDINATOR_GOOGLE_CLIENT_ID=client-one MDCI_MAGIC_COORDINATOR_GOOGLE_CLIENT_SECRET=secret-one
	rigAssert "[$rigWord] the mail client of the coordinator signs nobody in: no Google settings, and a warning" "$rigRc $( [ -e "$rigRoot/home/workspace.mdci/.local/agents/rig-portal/providers/google.conf" ] && echo there || echo none ) $( rigHas "$rigRoot/out" '🙋 WARNING: mdci:muws: no Google client' )" "0 none 1"

	rigNew "$rigWord-alone" ; rigConf="$rigEtc/nginx/nginx.conf"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=standalone MDCI_MUWS_ACME_EMAIL=owner@rig.example MDCI_MUWS_TRUSTED_PROXIES=192.0.2.1
	rigAssert "[$rigWord] standalone: one certificate for the one name, proved over HTTP" "$rigRc $( grep '^certbot' "$rigRoot/log" )" "0 certbot certonly --webroot -w $rigEtc/nginx/muws-acme -d rig.example -m owner@rig.example --agree-tos -n"
	rigAssert "[$rigWord] standalone: nginx answers on port 80 before the certificate is asked for" "$( grep -n -E '^(service nginx|certbot)' "$rigRoot/log" | cut -d: -f2 | cut -d' ' -f1-3 | tr '\n' '|' )" "service nginx restart|certbot certonly --webroot|service nginx restart|"
	rigAssert "[$rigWord] standalone: HTTPS on 443, and port 80 sends all but the proof there" "$( rigHas "$rigConf" 'listen 443 ssl;' ) $( rigHas "$rigConf" 'location /.well-known/acme-challenge/' ) $( rigHas "$rigConf" 'return 301 https://rig.example$request_uri;' )" "1 1 1"
	rigAssert "[$rigWord] standalone: no proxy header is trusted, whatever is named" "$( rigHas "$rigConf" real_ip ) $( rigHas "$rigConf" muws_plain )" "0 0"
	rigAssert "[$rigWord] standalone: the return address of a provider leads to the service" "$( rigHas "$rigConf" 'location = /sign-in-return {' )" 1
	rigAssert "[$rigWord] standalone: the renewal runs daily and reloads nginx" "$( [ -x "$rigEtc/periodic/daily/muws-certbot" ] && rigHas "$rigEtc/periodic/daily/muws-certbot" 'certbot renew' )" 1
	: > "$rigRoot/log" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=standalone MDCI_MUWS_ACME_EMAIL=owner@rig.example
	rigAssert "[$rigWord] standalone, again: the certificate it has is kept" "$rigRc $( rigHas "$rigRoot/log" 'certbot certonly' )" "0 0"
	rigNew "$rigWord-proof" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=standalone MDCI_MUWS_ACME_EMAIL=owner@rig.example RIG_FAIL=certbot
	rigAssert "[$rigWord] standalone: a name that is not proved stops the step with its own ERROR line" "$rigRc $( rigHas "$rigRoot/out" '⛔ ERROR: mdci:muws: ' )" "1 1"

	rigNew "$rigWord-mail" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=standalone MDCI_EMAIL_USER=rig@rig.example
	rigAssert "[$rigWord] standalone: the certificate takes the mail address the rig has" "$rigRc $( rigHas "$rigRoot/log" ' -m rig@rig.example ' )" "0 1"
	rigNew "$rigWord-mails" ; rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=standalone MDCI_EMAIL_USER=rig@rig.example MDCI_MAGIC_COORDINATOR_EMAIL_USER=lead@rig.example
	rigAssert "[$rigWord] standalone: the address of the coordinator goes before the one of the rig" "$rigRc $( rigHas "$rigRoot/log" ' -m lead@rig.example ' )" "0 1"

	rigNew "$rigWord-setup" ; rigSetup="$rigRoot/home/workspace.mdci/.local/agents/rig-portal/state/setup.json"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front
	rigAssert "[$rigWord] with no setup given, none is written" "$rigRc $( [ -e "$rigSetup" ] && echo there || echo none )" "0 none"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_SETUP='{"look": "soft", "footLine": "A “b” \\ c"}'
	rigAssert "[$rigWord] the setup of the instance is the first setup of the Hub, character by character" "$rigRc $( cat "$rigSetup" 2> /dev/null )" '0 {"look": "soft", "footLine": "A “b” \\ c"}'
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_SETUP='{"look": "simple"}'
	rigAssert "[$rigWord] a later setup of the instance replaces the one it gave" "$( cat "$rigSetup" 2> /dev/null )" '{"look": "simple"}'
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_SETUP='{"look": '
	rigAssert "[$rigWord] a setup that is no JSON is named, and the Hub keeps the one it has" "$rigRc $( rigHas "$rigRoot/out" '🙋 WARNING: mdci:muws: MDCI_MUWS_SETUP' ) $( cat "$rigSetup" 2> /dev/null )" '0 1 {"look": "simple"}'
	mkdir -p "${rigSetup%/*}" ; printf '%s\n' '{"look": "boring"}' > "$rigSetup"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_SETUP='{"look": "desktop"}'
	rigAssert "[$rigWord] a setup saved on the rig stays" "$rigRc $( cat "$rigSetup" )" '0 {"look": "boring"}'

	rigNew "$rigWord-accounts" ; mkdir -p "$rigRoot/given" ; printf 'alpha\ta@rig.example\n' > "$rigRoot/given/accounts.list"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_ACCOUNTS="$rigRoot/given"
	rigAssert "[$rigWord] the Hub gets the list of the accounts of the host, for its own account alone" "$rigRc $( cat "$rigRoot/home/workspace.mdci/.local/agents/rig-portal/accounts.list" 2>&1 ) $( find "$rigRoot/home/workspace.mdci/.local/agents/rig-portal/accounts.list" -perm 600 2> /dev/null | grep -c . )" $'0 alpha\ta@rig.example 1'
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_ACCOUNTS="$rigRoot/none"
	rigAssert "[$rigWord] a folder with no list stops the step, and the Hub keeps the one it has" "$rigRc $( rigHas "$rigRoot/out" '⛔ ERROR: mdci:muws: MDCI_MUWS_ACCOUNTS' ) $( cat "$rigRoot/home/workspace.mdci/.local/agents/rig-portal/accounts.list" 2>&1 )" $'1 1 alpha\ta@rig.example'
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front
	rigAssert "[$rigWord] a host that names no accounts any more takes the list away" "$rigRc $( [ -e "$rigRoot/home/workspace.mdci/.local/agents/rig-portal/accounts.list" ] && echo there || echo none )" "0 none"

	rigNew "$rigWord-foreign" ; printf 'events { worker_connections 7; }\n' > "$rigEtc/nginx/nginx.conf"
	rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front
	rigAssert "[$rigWord] an nginx.conf of somebody else stops the step and stays as it is" "$rigRc $( rigHas "$rigRoot/out" '⛔ ERROR: mdci:muws: ' ) $( cat "$rigEtc/nginx/nginx.conf" )" "1 1 events { worker_connections 7; }"
	for rigWrong in "MDCI_MUWS_MODE=" "MDCI_MUWS_MODE=other" "MDCI_MUWS_MODE=standalone" "MDCI_MUWS_MODE=front MDCI_MUWS_DOMAIN=a;b" "MDCI_MUWS_MODE=front MDCI_MUWS_HTTP_PORT=8x" "MDCI_MUWS_MODE=front MDCI_MUWS_TRUSTED_PROXIES=1.2.3.4;x" "MDCI_MUWS_MODE=front MDCI_MUWS_PAGE_ROOT=/a;b" "MDCI_MUWS_MODE=front MDCI_MUWS_SERVICE_ROOT=/a;b" \
		"MDCI_MUWS_MODE=front MDCI_MUWS_KEYCLOAK_ISSUER=https://id.example/realms/one" "MDCI_MUWS_MODE=front MDCI_MUWS_KEYCLOAK_CLIENT_ID=a MDCI_MUWS_KEYCLOAK_CLIENT_SECRET=b" \
		"MDCI_MUWS_MODE=front MDCI_MUWS_KEYCLOAK_ISSUER=http://id.example/realms/one MDCI_MUWS_KEYCLOAK_CLIENT_ID=a MDCI_MUWS_KEYCLOAK_CLIENT_SECRET=b" ; do
		rigNew "$rigWord-wrong" ; rm -rf -- "$rigTmp/$rigWord-wrong" ; rigNew "$rigWord-wrong"
		# shellcheck disable=SC2086 -- each row is a list of settings
		rigRun "$rigShell" MDCI_MUWS_DOMAIN=rig.example $rigWrong
		rigAssert "[$rigWord] refused before anything is installed: $rigWrong" "$rigRc $( rigHas "$rigRoot/out" '⛔ ERROR: mdci:muws: ' ) $( wc -l < "$rigRoot/log" | tr -d ' ' )" "1 1 0"
	done
done

echo "-- the page is pulled into the output only for a host that names it --"
rigPull(){ ## run name, NAME=value... -- the prepare script on stdin of bash, in an empty output folder, as prepare runs it: status in rigRc
	rigOut="$rigTmp/page-$1" ; shift ; rigRc=0 ; mkdir -p "$rigOut"
	( cd "$rigOut" && env -i PATH="$PATH" MDSC_SOURCE="$rigFeature" "$@" bash < "$rigFeature/host/scripts/mdci-muws-page.txt" ) > "$rigTmp/page-log" 2>&1 || rigRc=$?
}
rigPull silent
rigAssert "no MDCI_MUWS_PAGE: exit 0, the output stays empty" "$rigRc $( find "$rigOut" -type f | wc -l | tr -d ' ' )" "0 0"
rigPull beside MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test
rigAssert "every file but the pages, the manifest and the worker is the one of the folder" "$rigRc $( diff -rq "$rigFeature/web.magic-hub" "$rigOut" 2>&1 | sed 's/.* and .*\/\(.*\) differ/\1/' | tr '\n' ' ' )" "0 hub-worker.js index.html manifest.webmanifest page-unknown.html "
rigFiles(){ ## output folder -- each file of the worker's list with its hash, one a line
	sed -n 's/^const HUB_FILES = .*"files":{\(.*\)}};$/\1/p' "$1/hub-worker.js" | tr ',' '\n' | tr -d '"'
}
rigHash(){ ## file -- its hash, as the worker's list writes it
	printf 'sha256-%s' "$( openssl dgst -sha256 -binary "$1" | openssl base64 -A )"
}
rigAssert "the worker keeps the filled page and every other file of the application, each once" "$( rigFiles "$rigOut" | sed 's/:sha256-.*//' | sort | tr '\n' ' ' )" "$( cd "$rigFeature/web.magic-hub" && find . -type f ! -name '*.html' ! -name hub-worker.js | sed 's/^\.//' | { cat ; echo / ; } | sort | tr '\n' ' ' )"
rigAssert "each hash is that of the file as it is served" "$( rigFiles "$rigOut" | grep -E '^/(portal\.js|manifest\.webmanifest)?:' | sort | tr '\n' ' ' )" "$( printf '%s\n' "/:$( rigHash "$rigOut/index.html" )" "/manifest.webmanifest:$( rigHash "$rigOut/manifest.webmanifest" )" "/portal.js:$( rigHash "$rigOut/portal.js" )" | sort | tr '\n' ' ' )"
rigVersion(){ ## output folder -- the version the worker names
	sed -n 's/^const HUB_FILES = {"version":"\([^"]*\)".*/\1/p' "$1/hub-worker.js"
}
rigFirst="$( rigVersion "$rigOut" )"
rigPull again MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test
rigAgain="$( rigVersion "$rigOut" )"
rigPull other MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=other.rig.test
rigAssert "the version stays while the files do, and is another one with another file" "${#rigFirst} $( [ "$rigFirst" = "$rigAgain" ] && echo same ) $( [ "$rigFirst" = "$( rigVersion "$rigOut" )" ] || echo other )" "64 same other"
rigOut="$rigTmp/page-beside"
rigAssert "with no CDN the page takes its files from its own host, whatever address it is shown at" "$( rigHas "$rigOut/index.html" 'src="/portal.js"' ) $( rigHas "$rigOut/index.html" "script-src 'self';" ) $( rigHas "$rigOut/manifest.webmanifest" '"src": "/i/' ) $( grep -oE '(src|href)="[^"]*"' "$rigOut/page-unknown.html" | grep -vc '="/' || : )" "1 1 4 0"
rigAssert "the host stands in the policy and in the name of the application, and no example is left" "$( rigHas "$rigOut/index.html" ' wss://hub.rig.test;' ) $( rigHas "$rigOut/manifest.webmanifest" '"name": "Magic Hub, hub.rig.test"' ) $( grep -rl 'example\.org' "$rigOut" --include='*.html' --include='*.webmanifest' | grep -vc '/mlt261/' || : )" "1 1 0"
## a person asks for a tab by a press or a link, and each has its place in the library
rigAssert "a tab is opened by the link of an address and by the one function of a press, and nowhere else" "$( grep -roE 'window\.open|_blank' "$rigOut" | sed "s,^$rigOut/,," | sort | tr '\n' '|' )" 'mlt261/copy.js:_blank|mlt261/markup.js:_blank|mlt261/markup.js:window.open|mlt261/values.js:_blank|'
rigAssert "nothing leads the page itself away, save the sign-in at a provider, which leads back" "$( grep -rnE 'location\.(assign|replace)\(|location(\.href)? = ' "$rigOut" --include='*.js' | sed -E "s,^$rigOut/([^:]*):.*,\1," | sort | tr '\n' '|' )" 'mpa261/mpa.js|rig-live.js|'
rigAssert "every link the page makes says where it opens" "$( grep -rhoE 'el\("a", \{[^}]*\}' "$rigOut" --include='*.js' | grep -vc 'target: ' || : )" 0
rigAssert "the box of an item is made in the library alone" "$( grep -rlE 'el\("pane-block"|class: "tile"' "$rigOut" --include='*.js' | sed "s,^$rigOut/,," | sort | tr '\n' '|' )" 'mlt261/items.js|'
rigButtons="$( sed -n '/^addButtons({/,/^});/p' "$rigOut/portal.js" "$rigOut/mlt261/buttons.js" )"
rigNames="$( sed 's/"[a-z-]*": //' <<< "$rigButtons" | grep -oE '"[a-z-]+"' | tr -d '"' | sort )"
rigAssert "the set of buttons is there, and each stands in it once" "$( grep -cxE 'ok|cancel|send' <<< "$rigNames" ) $( uniq -d <<< "$rigNames" )" "3 "
rigAssert "every button of the set has its words" "$( grep -vxFf <( ( cd "$rigOut" && cat portal-lang-en.css $( sed -n 's/^@import url("\(.*\)");$/\1/p' portal-lang-en.css ) ) | grep -oE '(button|menu)-[a-z-]+' | sed -E 's/^(button|menu)-//' ) <<< "$rigNames" | tr '\n' ' ' )" ""
rigAssert "every button of the set has its picture" "$( grep -oE '[a-z]+: \[' <<< "$rigButtons" | sed 's/: \[//' | sort -u | grep -vxFf <( grep -ohE 'data-i="[a-z-]+"' "$rigOut/portal-icons.css" "$rigOut/mlt261/mlt.css" | sed 's/^data-i="//; s/"$//' ) | tr '\n' ' ' )" ""
rigAssert "no button of the set is made by hand beside it" "$( grep -rhoE 'el\("button", \{[^}]*"?class"?: "button-[a-z-]+' "$rigOut" --include='*.js' | sed 's/.*"button-//' | sort | tr '\n' ' ' )" "back clear close go "
rigPull cdn MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_CDN=https://cdn.rig.test/hub-1/
rigAssert "with a CDN every script, style and icon comes from it, save the words the host picks, and the policy names it" "$rigRc $( rigHas "$rigOut/index.html" 'src="https://cdn.rig.test/hub-1/portal.js"' ) $( grep -E '(src|rel="stylesheet".* href)="[^h]' "$rigOut/index.html" | grep -cvF 'href="words.css"' || : ) $( rigHas "$rigOut/index.html" "script-src 'self' https://cdn.rig.test/hub-1/;" ) $( rigHas "$rigOut/manifest.webmanifest" '"src": "https://cdn.rig.test/hub-1/i/' )" "0 1 0 1 4"
rigAssert "with a CDN the worker takes the page and the manifest from the host, and the rest from the CDN" "$( rigFiles "$rigOut" | grep -v '^https://cdn\.rig\.test/hub-1/' | sed 's/:sha256-.*//' | sort | tr '\n' ' ' )$( rigFiles "$rigOut" | grep -c '^https://cdn\.rig\.test/hub-1/portal\.js:sha256-' )" "/ /manifest.webmanifest 1"
rigAssert "with a CDN the manifest stays with the host, and so does a copy of every file" "$( rigHas "$rigOut/index.html" 'href="manifest.webmanifest"' ) $( [ -f "$rigOut/portal.js" ] && echo there )" "1 there"
rigPull frames MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=https://wiki.rig.test,https://board.rig.test:8443
rigAssert "the sites of MDCI_MUWS_FRAMES are let into a frame, and with none the page lets nobody" "$rigRc $( rigHas "$rigOut/index.html" "; frame-src https://wiki.rig.test https://board.rig.test:8443; " ) $( rigHas "$rigTmp/page-cdn/index.html" 'frame-src' )" "0 1 0"
for rigWrong in "MDCI_MUWS_DOMAIN=" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=http://wiki.rig.test" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=https://wiki.rig.test/" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=https://*.rig.test" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=https://hub.rig.test" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FRAMES=https://a;b" "MDCI_MUWS_DOMAIN=a|b" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_CDN=http://cdn.rig.test/" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_CDN=https://cdn.rig.test/hub" "MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_CDN=https://cdn.rig.test/a&b/" ; do
	rm -rf -- "$rigTmp/page-refused"
	# shellcheck disable=SC2086 -- each row is a list of settings
	rigPull refused MDCI_MUWS_PAGE=web.magic-hub $rigWrong
	rigAssert "refused, with nothing pulled: $rigWrong" "$rigRc $( rigHas "$rigTmp/page-log" '⛔ ERROR: mdci:muws-page: ' ) $( find "$rigOut" -type f | wc -l | tr -d ' ' )" "1 1 0"
mkdir -p "$rigTmp/fonted/rig.font" ; cp -R "$rigFeature/web.magic-hub" "$rigTmp/fonted/" ; printf 'font' > "$rigTmp/fonted/rig.font/Rig-wght.ttf" ; printf 'licence' > "$rigTmp/fonted/rig.font/OFL.txt"
rigPull font MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FONT=rig.font/Rig-wght.ttf
rigAssert "a font of the rig is served with its licence, named by the style and allowed by both policies" "$rigRc $( cat "$rigOut/font/Rig-wght.ttf" "$rigOut/font/OFL.txt" 2> /dev/null ) $( rigHas "$rigOut/portal.css" 'url("font/Rig-wght.ttf")' ) $( rigHas "$rigOut/index.html" "font-src 'self';" ) $( rigHas "$rigOut/page-unknown.html" "font-src 'self';" )" "0 fontlicence 1 1 1"
rigAssert "the worker keeps the font, and the hash of the style that names it" "$( rigFiles "$rigOut" | grep -E '^/(font/Rig-wght\.ttf|portal\.css):' | sort | tr '\n' ' ' )" "$( printf '%s\n' "/font/Rig-wght.ttf:$( rigHash "$rigOut/font/Rig-wght.ttf" )" "/portal.css:$( rigHash "$rigOut/portal.css" )" | sort | tr '\n' ' ' )"
rigPull fontcdn MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_CDN=https://cdn.rig.test/hub-1/ MDCI_MUWS_FONT=rig.font/Rig-wght.ttf
rigAssert "with a CDN the policy takes the font from it" "$rigRc $( rigHas "$rigOut/index.html" "font-src 'self' https://cdn.rig.test/hub-1/;" )" "0 1"
rigAssert "with no font the policy names none" "$( rigHas "$rigTmp/page-beside/index.html" 'font-src' )" "0"
rigPull nofont MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_FONT=rig.font/absent.ttf
rigAssert "a font that is no file is refused, with nothing pulled" "$rigRc $( rigHas "$rigTmp/page-log" '⛔ ERROR: mdci:muws-page: MDCI_MUWS_FONT' ) $( find "$rigOut" -type f | wc -l | tr -d ' ' )" "1 1 0"
done
mkdir -p "$rigTmp/fonted/rig.mark" ; cp -R "$rigFeature/web.magic-hub" "$rigTmp/fonted/" ; printf '<svg xmlns="http://www.w3.org/2000/svg"/>\n' > "$rigTmp/fonted/rig.mark/mark.svg" ; printf 'png' > "$rigTmp/fonted/rig.mark/mark.png"
## 40 characters, more than 40 bytes: the longest name taken
rigName='Rïg Hub of the Söuth Street Lamp House 1'
rigPull named MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_NAME="$rigName" MDCI_MUWS_MARK=rig.mark/mark.svg MDCI_MUWS_COLOUR='#1a2B3c'
rigAssert "the name of the host stands in the title, the meta and the head of the page" "$rigRc $( rigHas "$rigOut/index.html" "<title>$rigName, hub.rig.test</title>" ) $( rigHas "$rigOut/index.html" "<meta name=\"application-name\" content=\"$rigName\">" ) $( rigHas "$rigOut/index.html" "<header-logo>$rigName</header-logo>" )" "0 1 1 1"
rigAssert "it stands in the page for an unknown address and in both names of the manifest" "$( rigHas "$rigOut/page-unknown.html" "<header-logo>$rigName</header-logo>" ) $( rigHas "$rigOut/manifest.webmanifest" "\"name\": \"$rigName, hub.rig.test\"" ) $( rigHas "$rigOut/manifest.webmanifest" "\"short_name\": \"$rigName\"" )" "1 1 1"
rigAssert "the name of the package is left in none of the three" "$( cat "$rigOut/index.html" "$rigOut/page-unknown.html" "$rigOut/manifest.webmanifest" | grep -c -F 'Magic Hub' || : )" "0"
rigAssert "the mark is the file of the host, and the worker has its hash" "$( cmp "$rigTmp/fonted/rig.mark/mark.svg" "$rigOut/i/hub-mark.svg" > /dev/null 2>&1 && echo same ) $( rigFiles "$rigOut" | grep '^/i/hub-mark\.svg:' )" "same /i/hub-mark.svg:$( rigHash "$rigTmp/fonted/rig.mark/mark.svg" )"
rigAssert "the theme colour of the manifest is the one of the host" "$( rigHas "$rigOut/manifest.webmanifest" '"theme_color": "#1a2B3c"' )" "1"
for rigWrong in 'MDCI_MUWS_NAME=a|b' 'MDCI_MUWS_NAME=a&b' 'MDCI_MUWS_NAME=a<b' 'MDCI_MUWS_NAME=a>b' 'MDCI_MUWS_NAME=a"b' "MDCI_MUWS_NAME=a'b" 'MDCI_MUWS_NAME=a\b' $'MDCI_MUWS_NAME=a\nb' "MDCI_MUWS_NAME=${rigName}2" \
	'MDCI_MUWS_MARK=rig.mark/mark.png' 'MDCI_MUWS_MARK=rig.mark/absent.svg' 'MDCI_MUWS_COLOUR=#12345' 'MDCI_MUWS_COLOUR=#1234567' 'MDCI_MUWS_COLOUR=#12345g' 'MDCI_MUWS_COLOUR=123456' 'MDCI_MUWS_COLOUR=red' ; do
	rm -rf -- "$rigTmp/page-refused"
	rigPull refused MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test "$rigWrong"
	rigAssert "refused, with nothing pulled: $rigWrong" "$rigRc $( rigHas "$rigTmp/page-log" "⛔ ERROR: mdci:muws-page: ${rigWrong%%=*}" ) $( find "$rigOut" -type f | wc -l | tr -d ' ' )" "1 1 0"
done
rigPull wrong MDCI_MUWS_PAGE=web.absent MDCI_MUWS_DOMAIN=hub.rig.test
rigAssert "a folder with no page is an ERROR line that names it" "$rigRc $( rigHas "$rigTmp/page-log" '⛔ ERROR: mdci:muws-page: web.absent' )" "1 1"
mkdir -p "$rigTmp/other/web.other" ; printf '<a href="https://sign-in.example.org/">\n' > "$rigTmp/other/web.other/index.html" ; printf '{}\n' | tee "$rigTmp/other/web.other/page-unknown.html" > "$rigTmp/other/web.other/manifest.webmanifest"
rigPull unfilled MDSC_SOURCE="$rigTmp/other" MDCI_MUWS_PAGE=web.other MDCI_MUWS_DOMAIN=hub.rig.test
rigAssert "an example name that nothing filled is an ERROR line that names it" "$rigRc $( rigHas "$rigTmp/page-log" 'sign-in.example.org' )" "1 1"

echo "-- the Hub installs as an application, with the icons, names and colours of the instance --"
rigField(){ ## output folder, key of the manifest -- its text
	sed -n "s/^[[:space:]]*\"$2\": \"\(.*\)\",\{0,1\}\$/\1/p" "$1/manifest.webmanifest"
}
rigFields(){ ## output folder -- every text field of the manifest, in one row
	local rigKey
	for rigKey in name short_name description lang background_color theme_color display scope start_url id ; do printf '%s|' "$( rigField "$1" "$rigKey" )" ; done
}
rigIcons(){ ## output folder -- address, size and purpose of each icon of the manifest
	sed -n 's/.*"src": "\([^"]*\)".*"sizes": "\([^"]*\)", "purpose": "\([^"]*\)".*/\1 \2 \3/p' "$1/manifest.webmanifest" | sort | tr '\n' '|'
}
rigHead(){ ## output folder -- the tags of the page that an installed application reads
	sed -n -e '/^<html /p' -e '/^<meta name="theme-color"/p' -e '/^<meta name="apple-mobile-web-app-title"/p' -e '/^<meta name="mobile-web-app-capable"/p' -e '/^<link rel="apple-touch-icon"/p' "$1/index.html" | sort | tr -d '\n'
}
rigShortcuts(){ ## output folder -- name and address of each shortcut of the icon
	sed -n 's/.*"name": "\([^"]*\)", "url": "\([^"]*\)".*/\1 \2/p' "$1/manifest.webmanifest" | tr '\n' '|'
}
rigJson(){ ## output folder -- whether the manifest is JSON
	python3 -m json.tool "$1/manifest.webmanifest" > /dev/null 2>&1 && echo json
}
mkdir -p "$rigTmp/fonted/rig.app"
for rigMark in full bare part ; do cp "$rigTmp/fonted/rig.mark/mark.svg" "$rigTmp/fonted/rig.app/$rigMark.svg" ; done
for rigSize in 192 512 maskable 180 ; do printf 'png %s\n' "$rigSize" > "$rigTmp/fonted/rig.app/full-$rigSize.png" ; done
for rigSize in 192 512 maskable ; do printf 'png %s\n' "$rigSize" > "$rigTmp/fonted/rig.app/part-$rigSize.png" ; done
rigAbout='Sessions and runs of the Söuth Street rig; 100% of Magic Hub #737392.'
rigPull full MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_NAME="$rigName" MDCI_MUWS_MARK=rig.app/full.svg MDCI_MUWS_COLOUR='#1a2B3c' \
	MDCI_MUWS_SHORT='Söuth Hüb 12' MDCI_MUWS_ABOUT="$rigAbout" MDCI_MUWS_BACKGROUND='#0A0b0C' MDCI_MUWS_LANGUAGE=de
rigAssert "with every icon and setting: prepared, with no warning, and the manifest is JSON" "$rigRc $( rigHas "$rigTmp/page-log" 'WARNING' ) $( rigJson "$rigOut" )" "0 0 json"
rigAssert "the manifest has the names, the texts and the colours of the instance, and its id stays" "$( rigFields "$rigOut" )" "$rigName, hub.rig.test|Söuth Hüb 12|$rigAbout|de|#0A0b0C|#1a2B3c|standalone|/|/#open:app|/|"
rigAssert "the manifest names the mark and its pictures, each with its size and purpose" "$( rigIcons "$rigOut" )" "/i/hub-mark-192.png 192x192 any|/i/hub-mark-512.png 512x512 any|/i/hub-mark-maskable.png 512x512 maskable|/i/hub-mark.svg any any|"
rigAssert "the head of the page has the language, the colour, the short name and the icon of the instance" "$( rigHead "$rigOut" )" '<html lang="de"><link rel="apple-touch-icon" href="/i/hub-mark-180.png"><meta name="apple-mobile-web-app-title" content="Söuth Hüb 12"><meta name="mobile-web-app-capable" content="yes"><meta name="theme-color" content="#1a2B3c">'
rigAssert "the shortcuts of the icon are named in the language of the instance, in the words of its page" "$( rigShortcuts "$rigOut" )" "Eingang /#open:questions|Das Team fragen /#open:ask-team|Suche /#open:find|"
rigAssert "each icon of the instance is in the page, byte for byte" "$( for rigSize in 192 512 maskable 180 ; do cmp -s "$rigTmp/fonted/rig.app/full-$rigSize.png" "$rigOut/i/hub-mark-$rigSize.png" && printf '%s ' "$rigSize" ; done )" "192 512 maskable 180 "
rigAssert "and the worker keeps each with its hash" "$( rigFiles "$rigOut" | grep '^/i/hub-mark-' | sort | tr '\n' ' ' )" "$( for rigSize in 180 192 512 maskable ; do printf '/i/hub-mark-%s.png:%s ' "$rigSize" "$( rigHash "$rigTmp/fonted/rig.app/full-$rigSize.png" )" ; done )"

rigPull bare MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_MARK=rig.app/bare.svg
rigAssert "a mark with no pictures: prepared, one warning line on the error output for each, and the manifest is JSON" "$rigRc $( grep -c '^🙋 WARNING: mdci:muws-page: no rig\.app/bare-[a-z0-9]*\.png' "$rigTmp/page-log" || : ) $( rigJson "$rigOut" )" "0 4 json"
rigAssert "with no new setting the fields are the ones of the package, and the id is the same" "$( rigFields "$rigOut" )" 'Magic Hub, hub.rig.test|Magic Hub|The team rig hub.rig.test|en|#ffffff|#737392|standalone|/|/#open:app|/|'
rigAssert "and its shortcuts are named in English" "$( rigShortcuts "$rigOut" )" "Inbox /#open:questions|Ask the team /#open:ask-team|Search /#open:find|"
rigAssert "the icon of the Hub never stands in: the manifest names the mark alone" "$( rigIcons "$rigOut" )" "/i/hub-mark.svg any any|"
rigAssert "and no picture of the Hub is in the page or in the list of the worker" "$( find "$rigOut" -name '*.png' | wc -l | tr -d ' ' ) $( rigFiles "$rigOut" | grep -c '\.png:' || : )" "0 0"
rigAssert "the head has no touch icon then, and the full name under it" "$( rigHead "$rigOut" )" '<html lang="en"><meta name="apple-mobile-web-app-title" content="Magic Hub"><meta name="mobile-web-app-capable" content="yes"><meta name="theme-color" content="#737392">'

rigPull part MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_MARK=rig.app/part.svg MDCI_MUWS_NAME="$rigName"
rigAssert "one missing picture is left out alone, and the full name serves as the short one" "$rigRc $( rigHas "$rigTmp/page-log" 'WARNING' ) $( rigHas "$rigOut/index.html" 'apple-touch-icon' ) $( find "$rigOut" -name '*.png' | wc -l | tr -d ' ' ) $( rigField "$rigOut" short_name )" "0 1 0 3 $rigName"
rigOut="$rigTmp/page-beside"
rigAssert "with no mark of its own the instance has the icons of the Hub" "$( rigIcons "$rigOut" ) $( rigHas "$rigOut/index.html" '<link rel="apple-touch-icon" href="/i/hub-mark-180.png">' ) $( for rigSize in 192 512 maskable 180 ; do cmp -s "$rigFeature/web.magic-hub/i/hub-mark-$rigSize.png" "$rigOut/i/hub-mark-$rigSize.png" && printf '%s ' "$rigSize" ; done )" "/i/hub-mark-192.png 192x192 any|/i/hub-mark-512.png 512x512 any|/i/hub-mark-maskable.png 512x512 maskable|/i/hub-mark.svg any any| 1 192 512 maskable 180 "
rigAssert "the pictures of the Hub have the sizes their headers say, the mark of the Conclave in the middle, and a clear corner or its ground" \
	"$( while read -r rigSize rigMiddle ; do python3 -B "$rigHere/check-fixtures/png-pixels.py" "$rigOut/i/hub-mark-$rigSize.png" "$rigMiddle" "$rigMiddle" 0 0 2> /dev/null | tr '\n' ' ' ; done <<< $'192 96\n512 256\nmaskable 256\n180 90' )" \
	"192x192 f5b93bff 00000000 512x512 f5b93bff 00000000 512x512 f5b93bff 12162bff 180x180 f5b93bff 12162bff "
rigAssert "and its .svg is the mark of the Conclave: five segments in a ring around a centre" "$( grep -o '<path ' "$rigOut/i/hub-mark.svg" | wc -l | tr -d ' ' ) $( rigHas "$rigOut/i/hub-mark.svg" 'stroke="#48D6C8"' ) $( rigHas "$rigOut/i/hub-mark.svg" '<circle cx="256" cy="256" r="80" fill="#F5B93B"/>' )" "5 1 1"

rigRefused(){ ## NAME=value, the sentence after the name -- refused with it, and nothing pulled
	rm -rf -- "$rigTmp/page-refused"
	rigPull refused MDSC_SOURCE="$rigTmp/fonted" MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test "$1"
	rigAssert "refused, with its sentence: $1" "$rigRc $( rigHas "$rigTmp/page-log" "⛔ ERROR: mdci:muws-page: ${1%%=*} $2" ) $( find "$rigOut" -type f | wc -l | tr -d ' ' )" "1 1 0"
}
rigRefused 'MDCI_MUWS_SHORT=Söuth Hüb 123' 'is longer than 12 characters'
for rigText in 'a"b' "a'b" 'a<b' 'a>b' 'a&b' 'a|b' 'a\b' $'a\tb' $'a\nb' ; do
	rigRefused "MDCI_MUWS_SHORT=$rigText" 'holds one of'
	rigRefused "MDCI_MUWS_ABOUT=$rigText" 'holds one of'
done
printf -v rigLong '%0200d' 0
rigRefused "MDCI_MUWS_ABOUT=${rigLong}1" 'is longer than 200 characters'
rigPull long MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_ABOUT="$rigLong"
rigAssert "a description of 200 characters is taken" "$rigRc $( rigField "$rigOut" description )" "0 $rigLong"
for rigText in red '#12345' '#1234567' '#12345g' ; do rigRefused "MDCI_MUWS_BACKGROUND=$rigText" 'is not # and six hex digits' ; done
for rigText in fr EN '../en' 'en.css' ; do rigRefused "MDCI_MUWS_LANGUAGE=$rigText" 'is no language of the page' ; done

rigPull faded MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_SATURATION=17
rigStyles="$( cd "$rigFeature/web.magic-hub/mlt261-styles" && ls mlt-style-*.css )"
rigAssert "with 17 per cent each style has one of the instance beside it, and the bundled ones stay" "$rigRc $( cd "$rigOut/mlt261-styles" && ls mlt-style-*-own.css | sed 's/-own//' ) $( diff -rq "$rigFeature/web.magic-hub/mlt261-styles" "$rigOut/mlt261-styles" | grep -vc '^Only in .*-own\.css$' || : )" "0 $rigStyles 0"
rigAssert "a colour of the instance's style is the faded one" "$( grep -oE -- '--tone-person: #[0-9a-f]+' "$rigOut/mlt261-styles/mlt-style-baseline-own.css" | head -1 )" "--tone-person: #e5e2e8"
rigAssert "both pages start with the style of the instance" "$( grep -ohE 'mlt-style-[a-z-]*\.css' "$rigOut/index.html" "$rigOut/page-unknown.html" | tr '\n' ' ' )" "mlt-style-baseline-own.css mlt-style-baseline-own.css "
rigAssert "and the worker keeps it with its hash" "$( rigFiles "$rigOut" | grep '/mlt-style-baseline-own\.css:' )" "/mlt261-styles/mlt-style-baseline-own.css:$( rigHash "$rigOut/mlt261-styles/mlt-style-baseline-own.css" )"
rigPull whole MDCI_MUWS_PAGE=web.magic-hub MDCI_MUWS_DOMAIN=hub.rig.test MDCI_MUWS_SATURATION=100
rigAssert "with 100 per cent the page is the one with no setting" "$rigRc $( diff -rq "$rigTmp/page-beside" "$rigOut" )" "0 "
for rigText in -1 101 017 17% 1.5 full ; do rigRefused "MDCI_MUWS_SATURATION=$rigText" 'is no whole number from 0 to 100' ; done
rigRefused 'MDCI_MUWS_SATURATION=17' 'needs web.magic-hub.source/saturate-style.awk'

echo "-- make-icons.py draws the pictures of a mark --"
if ! command -v osascript > /dev/null 2>&1 ; then
	echo "   skipped: no osascript on this machine, so no picture was drawn"
else
	mkdir -p "$rigTmp/icons"
	printf '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="#ff0000"/></svg>\n' > "$rigTmp/icons/round.svg"
	rigIconRun(){ ## words of make-icons.py -- status and said text in one row
		local rigIconRc=0 rigSaid=""
		rigSaid="$( python3 -B "$rigFeature/web.magic-hub.source/make-icons.py" "$@" 2>&1 )" || rigIconRc=$?
		printf '%s %s' "$rigIconRc" "$rigSaid"
	}
	rigLook(){ ## size word, x y ... -- size and pixels of one written picture
		python3 -B "$rigHere/check-fixtures/png-pixels.py" "$rigTmp/icons/round-$1.png" "${@:2}" 2> /dev/null
	}
	rigDrawn="$( rigIconRun "$rigTmp/icons/round.svg" '#1a2b3c' )"
	rigAssert "it writes the four pictures beside the mark" "${rigDrawn%% *} $( cd "$rigTmp/icons" && echo *.png )" "0 round-180.png round-192.png round-512.png round-maskable.png"
	rigAssert "192: the mark over the whole square, on a clear ground" "$( rigLook 192 0 0 191 0 0 191 191 191 96 96 96 3 )" "192x192 00000000 00000000 00000000 00000000 ff0000ff ff0000ff"
	rigAssert "512: the same" "$( rigLook 512 0 0 511 511 256 256 256 8 )" "512x512 00000000 00000000 ff0000ff ff0000ff"
	rigAssert "maskable: no clear corner, the colour around, the mark inside the middle 80%" "$( rigLook maskable 0 0 511 0 0 511 511 511 256 45 256 60 256 256 )" "512x512 1a2b3cff 1a2b3cff 1a2b3cff 1a2b3cff 1a2b3cff ff0000ff ff0000ff"
	rigAssert "180: the square filled with the colour" "$( rigLook 180 0 0 179 0 0 179 179 179 90 90 )" "180x180 1a2b3cff 1a2b3cff 1a2b3cff 1a2b3cff ff0000ff"
	printf '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#00ff00"/></svg>\n' > "$rigTmp/icons/round.svg"
	rigDrawn="$( rigIconRun "$rigTmp/icons/round.svg" '#1a2b3c' )"
	rigAssert "a mark with a size and no viewBox is scaled, not cut" "${rigDrawn%% *} $( rigLook 192 0 0 191 191 )" "0 192x192 00ff00ff 00ff00ff"
	rigAssert "with other than two words it says how it is run" "$( rigIconRun "$rigTmp/icons/round.svg" )" "2 usage: make-icons.py <mark.svg> <#rrggbb>"
	rigAssert "a file that is not there is named" "$( rigIconRun "$rigTmp/icons/absent.svg" '#1a2b3c' )" "1 make-icons.py: no such file: $rigTmp/icons/absent.svg"
	rigAssert "a file that is no .svg is named" "$( rigIconRun "$rigTmp/icons/round-192.png" '#1a2b3c' )" "1 make-icons.py: the mark is no .svg file: $rigTmp/icons/round-192.png"
	rigAssert "a wrong colour is named" "$( rigIconRun "$rigTmp/icons/round.svg" red )" "1 make-icons.py: the colour is not # and six hex digits: red"
	printf 'no picture\n' > "$rigTmp/icons/broken.svg"
	rigAssert "a mark that does not draw is named, and nothing is written" "$( rigIconRun "$rigTmp/icons/broken.svg" '#1a2b3c' ) $( cd "$rigTmp/icons" && echo broken* )" "1 make-icons.py: $rigTmp/icons/broken.svg does not draw as a picture broken.svg"
fi

echo "-- nginx reads the settings --"
if ! command -v nginx > /dev/null 2>&1 ; then
	echo "   skipped: nginx is not on PATH, so no written file was read by it"
else
	rigNew real ; rigRun /bin/sh MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_TRUSTED_PROXIES=192.0.2.1
	rigAssert "front: nginx -t passes" "$( nginx -t -p "$rigRoot/" -g "error_log stderr; pid $rigRoot/pid;" -c "$rigEtc/nginx/nginx.conf" 2>&1 | grep -c 'test is successful' || : )" 1
	echo "-- nginx answers: 502 is the service it passed to, which does not run here --"
	rigServed(){ ## trusted address, curl words... -- the status and the target nginx answers with, asked from 127.0.0.1; its head and its text stay in served.head and served.text
		local rigTrusted="$1" rigPort=$(( 20000 + RANDOM % 20000 )) ; shift
		rigNew served ; rigRun /bin/sh MDCI_MUWS_DOMAIN=rig.example MDCI_MUWS_MODE=front MDCI_MUWS_HTTP_PORT="$rigPort" MDCI_MUWS_TRUSTED_PROXIES="$rigTrusted"
		mkdir -p "$rigRoot/page" && cp -R "$rigTmp/page-beside/" "$rigRoot/page/"
		nginx -p "$rigRoot/" -g "error_log $rigRoot/error; pid $rigRoot/pid;" -c "$rigEtc/nginx/nginx.conf" > /dev/null 2>&1
		curl -s -o "$rigTmp/served.text" -D "$rigTmp/served.head" --max-time 5 --retry 5 --retry-connrefused --retry-delay 1 -w '%{http_code} %{redirect_url}' "$@" "http://127.0.0.1:$rigPort/${rigAsked-rig/portal?b=c}"
		kill "$( cat "$rigRoot/pid" )" 2> /dev/null || :
	}
	rigAssert "front: a request the trusted gateway took over HTTPS passes" "$( rigServed 127.0.0.1 -H 'X-Forwarded-Proto: https' )" "502 "
	rigAssert "front: one it took over plain HTTP is sent to HTTPS" "$( rigServed 127.0.0.1 -H 'X-Forwarded-Proto: http' )" "308 https://rig.example/rig/portal?b=c"
	rigAssert "front: a direct connection is sent to HTTPS" "$( rigServed 192.0.2.1 )" "308 https://rig.example/rig/portal?b=c"
	rigAssert "front: a direct connection that claims HTTPS is sent there too" "$( rigServed 192.0.2.1 -H 'X-Forwarded-Proto: https' )" "308 https://rig.example/rig/portal?b=c"
	rigAssert "front: with no trusted address named, the header alone decides" "$( rigServed '' -H 'X-Forwarded-Proto: https' ) $( rigServed '' )" "502  308 https://rig.example/rig/portal?b=c"
	rigAssert "the reply of a provider goes on to the service whole" "$( rigAsked='sign-in-return?code=a%2Fb&state=c' rigServed 127.0.0.1 -H 'X-Forwarded-Proto: https' )" "302 https://rig.example/rig/portal/sign-in-return?code=a%2Fb&state=c"
	rigShown(){ ## asked address, curl words... -- the status, the file of the page whose text came, its type and its freshness
		rigAsked="$1" rigServed 127.0.0.1 -H 'X-Forwarded-Proto: https' "${@:2}"
		for rigFile in index.html page-unknown.html portal.js portal.css manifest.webmanifest words.css words-de.css words-it.css words-ru.css ; do cmp -s "$rigTmp/served.text" "$rigTmp/page-beside/$rigFile" && printf '%s ' "$rigFile" ; done
		tr -d '\r' < "$rigTmp/served.head" | sed -n -e 's/^[Cc]ontent-[Tt]ype: //p' -e 's/^[Cc]ache-[Cc]ontrol: //p' | tail -n 2 | tr '\n' ' '
	}
	rigAssert "the first address shows the Hub, asked anew each time" "$( rigShown '' )" "200 index.html text/html no-cache "
	rigAssert "a script, a style and the manifest have their types" "$( rigShown portal.js )$( rigShown portal.css )$( rigShown manifest.webmanifest )" "200 portal.js text/javascript no-cache 200 portal.css text/css no-cache 200 manifest.webmanifest application/manifest+json no-cache "
	rigAssert "an unknown address, at any depth, and a folder show the page for it" "$( rigShown no/such ) $( rigShown i/ )" "404 page-unknown.html text/html no-cache  404 page-unknown.html text/html no-cache "
	rigAssert "a stopped service shows it too" "$( rigShown rig/portal/sign-in/google )" "502 page-unknown.html text/html no-cache "
	rigAssert "a browser that asks for Russian first gets the Russian words" "$( rigShown words.css -H 'Accept-Language: ru-RU,ru;q=0.9,en;q=0.8' )$( rigShown words.css -H 'Accept-Language: RU' )" "200 words-ru.css text/css no-cache 200 words-ru.css text/css no-cache "
	rigAssert "one that asks for German or Italian first gets those" "$( rigShown words.css -H 'Accept-Language: de-CH,de;q=0.9,it;q=0.8' )$( rigShown words.css -H 'Accept-Language: it;q=0.9,de;q=0.8' )" "200 words-de.css text/css no-cache 200 words-it.css text/css no-cache "
	rigAssert "any other browser gets the English ones, one that also reads Russian among them" "$( rigShown words.css -H 'Accept-Language: en-GB,ru-NZ;q=0.9' )$( rigShown words.css -H 'Accept-Language: run' )$( rigShown words.css )" "200 words.css text/css no-cache 200 words.css text/css no-cache 200 words.css text/css no-cache "
	rigAssert "every kind of file the page has is a kind nginx knows" "$( find "$rigTmp/page-beside" -type f | sed 's/.*\.//' | sort -u | while read -r rigKind ; do grep -qE "^[[:space:]]*(text|image|application)/[^;]*[[:space:]]$rigKind[;[:space:]]" "$rigEtc/nginx/nginx.conf" || printf '%s ' "$rigKind" ; done )" ""
fi

[ "$rigFailCount" -eq 0 ] || { echo "⛔ MDCI MUWS CHECK FAILED: $rigFailCount of $(( rigPassCount + rigFailCount )) assertion(s)" >&2 ; exit 1 ; }
printf 'MDCI_MUWS: OK (%d assertions, offline, stubs only, the step run under /bin/sh and dash)\n' "$rigPassCount"
