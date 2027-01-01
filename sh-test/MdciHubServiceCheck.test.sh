#!/usr/bin/env bash
## MdciHubServiceCheck -- the service of the Hub as this package holds it, run over a scratch workspace, offline. Held: with no folder of the agents it serves the page and the API from made-up programs; the start refuses wrong words and a
## workspace with no agents, with the reason; with the agents it offers a browser key always, a provider for each settings file and codes by e-mail where the coordinator has a mail account, and keeps its state for the account alone; a command that needs the base alone is answered with no agents, an act stands in the log, and every other command is handed to them.
## Until every rig runs this start, the agents keep the older copy, and the two hold the same code.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
set -u
rigHere="$( cd "$( dirname "$0" )" && pwd -P )" || exit 1
rigService="${rigHere%/sh-test}/web.magic-hub.service"
rigRefuse(){ echo "⛔ ERROR: $1 -- refusing to report a result" >&2 ; exit 1 ; }
[ -n "${MMDAPP:-}" ] || rigRefuse "MMDAPP is not set"
[ -f "${MDLT_ORIGIN:-}/myx/myx.distro-agents/sh-lib/rig/AgentsRigPortalTool.sh" ] || rigRefuse "MDLT_ORIGIN names no tree with the agents"
rigAgents="$MDLT_ORIGIN/myx/myx.distro-agents"
for rigTool in python3 curl ; do command -v "$rigTool" > /dev/null || rigRefuse "this machine has no $rigTool" ; done
mkdir -p "$MMDAPP/.local/temp" || exit 1
rigTmp="$( mktemp -d "$MMDAPP/.local/temp/MdciHubServiceCheck.XXXXXX" )" || exit 1
rigServicePid=""
trap '[ -z "$rigServicePid" ] || kill "$rigServicePid" 2> /dev/null ; rm -rf -- "$rigTmp" 2> /dev/null || { sleep 2 ; rm -rf -- "$rigTmp" ; }' EXIT ## a program the service started may still write
rigFails=0 rigPasses=0
rigAssert(){ ## what is asserted, got, want
	if [ "$2" = "$3" ] ; then printf '  PASS  %s\n' "$1" ; rigPasses=$(( rigPasses + 1 ))
	else printf '  FAIL  %s\n        got:  %s\n        want: %s\n' "$1" "$2" "$3" ; rigFails=$(( rigFails + 1 )) ; fi
}
rigServe(){ ## command words... -- runs the service, and sets rigServicePid and rigPort, which is empty where it did not start
	: > "$rigTmp/service.out"
	( cd "$rigTmp/ws" && exec env -i MDAT_WORKSPACE_MODE=team-rig HOME="$rigTmp/home" PATH="$PATH" MMDAPP="$rigTmp/ws" MDAT_DATA_ROOT="$rigTmp/data" PYTHONDONTWRITEBYTECODE=1 "$@" ) > "$rigTmp/service.out" 2> "$rigTmp/service.err" < /dev/null &
	rigServicePid=$!
	local rigTurn=0
	while [ ! -s "$rigTmp/service.out" ] && kill -0 "$rigServicePid" 2> /dev/null && [ "$rigTurn" -lt 300 ] ; do sleep 0.1 ; rigTurn=$(( rigTurn + 1 )) ; done
	rigPort="" ; read -r _ rigPort < "$rigTmp/service.out" || :
}
rigStop(){ kill "$rigServicePid" 2> /dev/null ; wait "$rigServicePid" 2> /dev/null ; }
rigAsk(){ ## origin -- a guest asks for its session: the status
	curl -s -o /dev/null -w '%{http_code}' -H "Origin: $1" -c "$rigTmp/jar" -d '{"serial":1,"frame":{"sequence":1,"command":"restore-session"}}' "http://127.0.0.1:$rigPort/rig/portal"
}
rigWays(){ ## the ways to sign in that the session of the last rigAsk is told of
	curl -s -b "$rigTmp/jar" -H "Origin: https://rig.example" -H "X-Portal-After: 0" -H "X-Portal-Wait: 10" "http://127.0.0.1:$rigPort/rig/portal" | sed -n 's/.*"providers":\(\[[^]]*\]\).*/\1/p'
}
rigRefusal(){ ## tooling tree, words of the start... -- its exit status and its last error line, without the mark
	local rigOrigin="$1" ; shift
	rigServe env MDLT_ORIGIN="$rigOrigin" bash "$rigService/MagicHubStart.sh" "$@"
	[ -z "$rigPort" ] || { rigStop ; echo "it started" ; return 0 ; }
	wait "$rigServicePid" ; echo "$? $( sed -n '$s/^⛔ ERROR: //p' "$rigTmp/service.err" )"
}

mkdir -p "$rigTmp/ws/.local/.agents" "$rigTmp/ws/.local/temp" "$rigTmp/home" "$rigTmp/data" "$rigTmp/page" "$rigTmp/bare/myx" "$rigTmp/made-up"
printf 'HUMAN_OWNER_CONSOLE_ACCOUNT=%s\n' "$( id -un )" > "$rigTmp/ws/.local/.agents/magic-team.agent.env"
printf '<p>The Hub</p>\n' > "$rigTmp/page/index.html"

echo "-- 1. the core with programs of nobody, and no agents --"
printf 'restore-session\tapi\ttier-moot\trole\tlook\t-\n' > "$rigTmp/made-up/commands.list"
printf 'echo "{}"\n' > "$rigTmp/made-up/program.sh"
rigServe python3 "$rigService/MagicHubService.py" --listen 127.0.0.1:0 --path /rig/portal --allow-origin https://rig.example --commands "$rigTmp/made-up/commands.list" --state-root "$rigTmp/made-up/state" \
	--model-program "$rigTmp/made-up/program.sh" --tool-program "$rigTmp/made-up/program.sh" --sign-in "own=$rigTmp/made-up/program.sh" --static-root "$rigTmp/page"
rigAssert "the core starts with no folder of the agents" "$( [ -n "$rigPort" ] && echo started || tail -n 1 "$rigTmp/service.err" )" started
rigAssert "it serves the page, refuses another origin, and offers the way to sign in that it was given" "$( curl -s "http://127.0.0.1:$rigPort/" ) $( rigAsk https://other.example ) $( rigAsk https://rig.example ) $( rigWays )" '<p>The Hub</p> 403 200 ["own"]'
rigStop

rigLists(){ ## the lists of commands -- the commands that the core takes from them, or why it does not start
	( cd "$rigService" && python3 -B -c 'import sys, MagicHubApi ; print( *sorted( MagicHubApi.PortalApi( sys.argv[2:], sys.argv[1], "", "", {}, "" ).commandRows ) )' "$rigTmp/made-up/state" "$@" 2>&1 | tail -n 1 )
}
printf 'restore-session\tapi\ttier-moot\trole\tlook\t-\nnews-read\ttool\ttier-contact\trole\tlook\t-\n' > "$rigTmp/made-up/more.list"
printf 'restore-session\tapi\ttier-owner\trole\tlook\t-\n' > "$rigTmp/made-up/other.list"
rigAssert "the lists of several packages are joined, and a command may stand in two of them with one row" "$( rigLists "$rigTmp/made-up/commands.list" "$rigTmp/made-up/more.list" )" "news-read restore-session"
rigAssert "of two rows that differ the first list wins, and the errors name the command" "$( cd "$rigService" && python3 -B -c 'import sys, MagicHubApi ; print( MagicHubApi.PortalApi( sys.argv[2:], sys.argv[1], "", "", {}, "" ).commandRows["restore-session"][1] )' "$rigTmp/made-up/state" "$rigTmp/made-up/commands.list" "$rigTmp/made-up/other.list" 2>&1 | tr '\n' ' ' )" "⚠️ WARNING: $rigTmp/made-up/other.list: another list gives restore-session another row, which stands tier-moot "
rigAssert "the Hub declares the commands that it answers with no agents" "$( rigLists "$rigService/magic-hub-commands.list" | tr ' ' '\n' | grep -cxE 'restore-session|sign-in-verify|help-read|place-list|subsystem-run|tasks-read|deploy-start' )" 7

rigAccess(){ ## feature lists -- what an admin has by them, each list as one of a project of its own, and what the errors say
	local accessList accessRows=$'tiers\ttier-moot tier-contact tier-client tier-admin tier-owner\nperson\tivy\ttier-admin\t\t\tIvy'
	for accessList in "$@" ; do accessRows+=$'\n'"layer"$'\t'"projects"$'\t'"${accessList##*/}"$'\t'"$accessList" ; done
	awk -f "$MDLT_ORIGIN/myx/myx.distro-.local/sh-lib/parts/LocalPartsAccess.awk" - "$@" <<< "$accessRows" 2>&1 | awk -F '\t' '$1 == "feature" { print $2, $3, $4 ; } /^access: / { print ; }'
}
rigAssert "the package declares its features as a file of access" "$( grep -c '^	magic-team:access:web\.magic-hub\.service/magic-hub-features\.list \\$' "$rigService/../project.inf" )" 1
rigAssert "it declares the features that the commands of the Hub name, and no other" "$( awk -F '\t' '$1 == "feature" { print $2 ; }' "$rigService/magic-hub-features.list" | sort )" "$( awk -F '\t' '! /^#/ && $6 != "-" { print $6 ; }' "$rigService/magic-hub-commands.list" | sort -u )"
rigAssert "and is open to everyone until a keyword hides it" "$( rigAccess "$rigService/magic-hub-features.list" | grep '^hub-deploy ' )" "hub-deploy open magic-hub-features.list"
rigAssert "a feature that two packages declare in one way is said once, with no warning" "$( rigAccess "$rigService/magic-hub-features.list" "$rigAgents/sh-lib/rig/rig-portal-features.list" | grep 'hub-deploy' )" "hub-deploy open magic-hub-features.list"
printf 'feature\thub-deploy\tnobody\ttier-admin\tDeploys\tAnother one\n' > "$rigTmp/made-up/features.list"
rigAssert "one that they declare in two ways is as the first says, with a warning" "$( rigAccess "$rigService/magic-hub-features.list" "$rigTmp/made-up/features.list" | grep 'hub-deploy' | sort )" "access: features.list: the feature hub-deploy is declared by magic-hub-features.list already: passed over
hub-deploy open magic-hub-features.list"

echo "-- 2. a wrong start --"
rigAssert "a start with no name of the rig is refused" "$( rigRefusal "$MDLT_ORIGIN" --listen 127.0.0.1:0 )" "1 MagicHubStart.sh: syntax is --listen <loopback host:port> --rig-name <name> --allow-origin <origin> [--path <path>] [--static-root <folder>]"
rigAssert "a public address is refused" "$( rigRefusal "$MDLT_ORIGIN" --listen 0.0.0.0:0 --rig-name rig.example --allow-origin https://rig.example )" "1 MagicHubStart.sh: it listens on the loopback only, behind the web server of the host"
rigAssert "a page that is not there is refused" "$( rigRefusal "$MDLT_ORIGIN" --listen 127.0.0.1:0 --rig-name rig.example --allow-origin https://rig.example --static-root "$rigTmp/none" )" "1 MagicHubStart.sh: there is no page in $rigTmp/none"
rigAssert "a workspace with no agents is refused by name, because nothing there says who may sign in" "$( rigRefusal "$rigTmp/bare" --listen 127.0.0.1:0 --rig-name rig.example --allow-origin https://rig.example )" "1 MagicHubStart.sh: the agents are not installed in $rigTmp/bare, and they alone say who may sign in"

echo "-- 3. the start with the agents --"
rigTools(){ ## words of the tool... -- the agents tooling on the scratch workspace
	( cd "$rigTmp/ws" && exec env -i MDAT_WORKSPACE_MODE=team-rig HOME="$rigTmp/home" PATH="$PATH" MMDAPP="$rigTmp/ws" MDLT_ORIGIN="$MDLT_ORIGIN" MDAT_DATA_ROOT="$rigTmp/data" bash "$rigAgents/sh-scripts/DistroAgentsTools.fn.sh" "$@" ) > /dev/null 2>&1
}
mkdir -p "$rigTmp/ws/.local/agents/rig-portal/providers"
: > "$rigTmp/ws/.local/agents/mdci-daemon-disabled.flag"
printf 'issuer: https://sso.example\n' > "$rigTmp/ws/.local/agents/rig-portal/providers/google.conf"
rigTools --agents-config-option magic-coordinator --upsert EMAIL_USER rig@rig.invalid || rigRefuse "the mail address of the coordinator was not written"
rigStart=( env MDLT_ORIGIN="$MDLT_ORIGIN" bash "$rigService/MagicHubStart.sh" --listen 127.0.0.1:0 --rig-name rig.example --allow-origin https://rig.example --static-root "$rigTmp/page" )
rigServe "${rigStart[@]}"
rigAssert "it starts while the daemon of the team is disabled" "$( [ -n "$rigPort" ] && echo started || tail -n 1 "$rigTmp/service.err" )" started
rigAssert "a browser key and the provider of the settings are offered, and no codes from a mail account with no password" "$( rigAsk https://rig.example ) $( rigWays )" '200 ["google","key"]'
rigAssert "its state is for the account alone" "$( ls -ld "$rigTmp/ws/.local/agents/rig-portal/state" 2> /dev/null | cut -c1-10 )" "drwx------"
rigStop
rigTools --agents-config-option magic-coordinator --upsert-from-stdin EMAIL_APP_PASSWORD <<< none || rigRefuse "the mail password of the coordinator was not written"
rigServe "${rigStart[@]}"
rigAssert "codes by e-mail are offered where the coordinator has a mail account" "$( rigAsk https://rig.example ) $( rigWays )" '200 ["email","google","key"]'
rigStop

echo "-- 4. the programs of the Hub that read the base --"
rigHubTool(){ ## tooling tree, tool program, command, input -- its exit status, its answer and the last line it says to the errors
	local rigRc=0 rigSaid
	rigSaid="$( cd "$rigManuals" && env -i MDAT_WORKSPACE_MODE=team-rig HOME="$rigTmp/home" PATH="${rigToolPath:-$rigPath}" MMDAPP="$rigManuals" MDLT_ORIGIN="$1" MDLT_OPTION="--run-from-path $1" MDAT_DATA_ROOT="$rigTmp/data" bash "$2" "$3" <<< "$4" 2> "$rigTmp/tool.err" )" || rigRc=$?
	echo "$rigRc $rigSaid$( [ "$rigRc" = 0 ] || tail -n 1 "$rigTmp/tool.err" )"
}
rigCount(){ ## the answer of rigHubTool, the frame, its list -- the frame where it is that one, and whether its list holds a row
	python3 -c 'import json, sys ; frameData = json.loads( sys.argv[1].split( " ", 1 )[1] ) ; print( frameData["command"], "rows" if frameData["arguments"][sys.argv[2]] else "none" )' "$1" "$2" 2>&1 | tail -n 1
}
. "$rigAgents/sh-test/check-fixtures/rig-distro-workspace.include.sh" || exit 1
rigPath="$( rigDistroPath )" || rigRefuse "no PATH with myx.common could be made"
rigManuals="$rigTmp/manuals"
rigDistroWorkspace "$rigManuals" rigrepo || rigRefuse "the workspace with manuals could not be made"
rigDistroProject "$rigManuals" rigrepo aa-app ""
## before the first read that works, which leaves an index behind
rigAssert "routers that cannot be read are a fault, and no answer that there are none" "$( rigToolPath=/usr/bin:/bin rigHubTool "$MDLT_ORIGIN" "$rigService/MagicHubTool.sh" routing-read '{"arguments":{}}' | grep -c '^2 .*could not be read' )" 1
printf 'A badge line.\n\n# The "app" \\ of all\n\nIts text.\n' > "$rigManuals/source/rigrepo/aa-app/README.md"
rsync -a --exclude=.git "$MDLT_ORIGIN/myx/myx.distro-.local" "$MDLT_ORIGIN/myx/myx.distro-system" "$MDLT_ORIGIN/myx/myx.distro-source" "$rigTmp/bare/myx/" || rigRefuse "the base was not copied"
rigAssert "with no agents the help is searched" "$( rigCount "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" help-search '{"arguments":{"query":"upgrade"}}' )" entries )" "help-found rows"
rigAssert "with no agents a help that is not there is refused" "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" help-read '{"arguments":{"name":"NoSuchTool.fn.sh"}}' )" "1 no such command"
rigAssert "with no agents the places are listed" "$( rigCount "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" place-list '{"arguments":{}}' )" entries )" "place-names rows"
rigAssert "with no agents the manuals are listed, each with its first heading" "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" manual-list '{"arguments":{"kind":"user"}}' )" '0 {"command":"manual-names","arguments":{"kind":"user","entries":[{"name":"rigrepo/aa-app","title":"The \"app\" \\ of all"}]}}'
rigAssert "with no agents an act that is refused is refused by the Hub, and stands in the log of the workspace" "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" build-start '{"person":{"account":"ivy"},"role":"","arguments":{"way":"other"}}' | cut -c1-2 )$( awk -F'\t' '$4 == "ivy" && $7 == "build-start" { printf "%s %s;", $3, $9 ; }' "$rigManuals/.local/parts"/writes.*.log )" "1 asked other;refused other;"
rigAssert "with no agents the tasks are read" "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" tasks-read '{"arguments":{}}' | cut -c1-24 )" '0 {"command":"task-items'
rigPanels(){ ## the answer of rigHubTool -- the frame, its panels, the figures that every host has, and how many fields each figure holds
	python3 -c 'import json, sys ; frameData = json.loads( sys.argv[1].split( " ", 1 )[1] ) ; panelRows = frameData["arguments"]["panels"] ; figureRows = [figureRow for panelRow in panelRows for figureRow in panelRow["figures"]] ; print( frameData["command"], [panelRow["name"] for panelRow in panelRows], sorted( set( figureRow["name"] for figureRow in figureRows ) & { "load-1", "workspace-used" } ), set( len( figureRow ) for figureRow in figureRows ) )' "$1" 2>&1 | tail -n 1
}
rigAssert "with no agents the Dashboard has the machine and the disk" "$( rigPanels "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" dashboard-read '{"arguments":{}}' )" )" "dashboard-panels ['machine', 'disk'] ['load-1', 'workspace-used'] {9}"
rigAssert "with them it is that of the agents, by the tier of the person" "$( rigPanels "$( rigHubTool "$MDLT_ORIGIN" "$rigService/MagicHubTool.sh" dashboard-read '{"person":{"account":"ivy","tier":"tier-contact"},"arguments":{}}' )" )" "dashboard-panels [] [] set()"
rigAssert "a command that only the agents answer is refused without them" "$( rigHubTool "$rigTmp/bare" "$rigService/MagicHubTool.sh" plan-list '{"arguments":{}}' )" "1 nothing that is installed here answers that command"
rigAssert "a command of the agents is handed to them" "$( rigHubTool "$MDLT_ORIGIN" "$rigService/MagicHubTool.sh" no-such-command '{"arguments":{}}' )" "1 this rig does not take that command yet"
while IFS=$'\t' read -r rigCommand rigInput ; do
	rigAssert "$rigCommand $rigInput answers as the older copy does" "$( rigHubTool "$MDLT_ORIGIN" "$rigService/MagicHubTool.sh" "$rigCommand" "$rigInput" )" "$( rigHubTool "$MDLT_ORIGIN" "$rigAgents/sh-lib/rig/AgentsRigPortalTool.sh" "$rigCommand" "$rigInput" )"
done <<-'EOF_COMMANDS'
	help-search	{"arguments":{"query":"upgrade"}}
	help-search	{"arguments":{"query":"x"}}
	help-read	{"arguments":{"name":"DistroLocalTools.fn.sh"}}
	manual-list	{"arguments":{"kind":"user"}}
	manual-list	{"arguments":{"kind":"other"}}
	manual-read	{"arguments":{"kind":"user","name":"no \"such\" \u0434"}}
	manual-read	{"arguments":{"kind":"user","name":"rigrepo/aa-app"}}
	manual-read	{"arguments":{"kind":"maintainer","name":"rigrepo/aa-app"}}
	place-list	{"arguments":{}}
	place-read	{"arguments":{"name":"no-such-place"}}
	subsystem-list	{"arguments":{}}
	subsystem-read	{"arguments":{"name":"agents"}}
	subsystem-read	{"arguments":{"name":"none"}}
	subsystem-run	{"person":{"account":"ivy"},"arguments":{"name":"none","act":"install"}}
	build-start	{"person":{"account":"ivy"},"arguments":{"way":"other"}}
	tasks-read	{"arguments":{}}
	task-output	{"arguments":{"task":"none"}}
	task-stop	{"person":{"account":"ivy"},"arguments":{"task":"none"}}
	deploy-list	{"arguments":{}}
	deploy-read	{"arguments":{"name":"none"}}
	deploy-start	{"person":{"account":"ivy"},"arguments":{"name":"none","way":"full","plan":"x"}}
	deploy-sync	{"person":{"account":"ivy"},"arguments":{"name":"none"}}
	deploy-host-check	{"person":{"account":"ivy"},"arguments":{"name":"none"}}
	deploy-setting-set	{"person":{"account":"ivy"},"arguments":{"name":"none","setting":"RIG_NAME","value":"x","file":"1-1"}}
	routing-read	{"arguments":{}}
	routing-read	{"arguments":{"name":"none"}}
	routing-apply	{"person":{"account":"ivy"},"arguments":{"name":"none","plan":"x"}}
EOF_COMMANDS

echo "-- 5. the older copy in the agents --"
rigAssert "each command of the Hub has the same row in the list of the agents" "$( grep -v '^#' "$rigService/magic-hub-commands.list" | grep -vxFf "$rigAgents/sh-lib/rig/rig-portal-commands.list" )" ""
rigAssert "each feature of the Hub has the same row in the list of the agents" "$( grep -v '^#' "$rigService/magic-hub-features.list" | grep -vxFf "$rigAgents/sh-lib/rig/rig-portal-features.list" )" ""
rigCode(){ ## file -- its code with the names of either place, and no header
	sed -e 's/AgentsRigPortalService/MagicHubService/g ; s/AgentsRigPortalApi/MagicHubApi/g ; s/AgentsRigWebSocket/MagicHubWebSocket/g ; s/rig-portal-lists\.list/magic-hub-lists.list/g' -e 's|"$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/rig/AgentsRigJsonEmit.awk"|"${0%/*}/MagicHubJsonEmit.awk"| ; s|"$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/rig/AgentsRigPortalOidcUrl.awk"|"${0%/*}/MagicHubOidcUrl.awk"|' -e '/^##/d' "$1"
}
rigAssert "magic-hub-lists.list and rig-portal-lists.list hold the same rows" "$( cmp <( rigCode "$rigService/magic-hub-lists.list" ) <( rigCode "$rigAgents/sh-lib/rig/rig-portal-lists.list" ) 2>&1 && echo same )" same
for rigPair in SignInOidc.sh:AgentsRigPortalSignInOidc.sh OidcUrl.awk:AgentsRigPortalOidcUrl.awk JsonEmit.awk:AgentsRigJsonEmit.awk ; do
	[ -f "$rigAgents/sh-lib/rig/${rigPair#*:}" ] || continue
	rigAssert "MagicHub${rigPair%%:*} and ${rigPair#*:} hold the same code" "$( cmp <( rigCode "$rigService/MagicHub${rigPair%%:*}" ) <( rigCode "$rigAgents/sh-lib/rig/${rigPair#*:}" ) 2>&1 && echo same )" same
done
rigAssert "the start signs in with a provider by the program of the Hub" "$( grep -c -F '=$startFolder/MagicHubSignInOidc.sh"' "$rigService/MagicHubStart.sh" )" 1
for rigPair in Service:AgentsRigPortalService Api:AgentsRigPortalApi WebSocket:AgentsRigWebSocket ; do
	[ -f "$rigAgents/sh-lib/rig/${rigPair#*:}.py" ] || continue
	rigAssert "MagicHub${rigPair%%:*}.py and ${rigPair#*:}.py hold the same code" "$( cmp <( rigCode "$rigService/MagicHub${rigPair%%:*}.py" ) <( rigCode "$rigAgents/sh-lib/rig/${rigPair#*:}.py" ) 2>&1 && echo same )" same
done
echo "$rigPasses passed, $rigFails failed"
[ "$rigFails" = 0 ]
