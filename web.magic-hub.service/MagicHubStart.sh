#!/usr/bin/env bash
## MagicHubStart.sh --listen <loopback host:port> --rig-name <name> --allow-origin <origin> [--path <path>] [--static-root <folder>] -- starts the service of the Hub (MagicHubService.py), behind the web server of the host, which ends TLS.
## MMDAPP is the workspace it serves, and MDLT_ORIGIN the tree of the tooling, `.local` of that workspace by default. The path is /rig/portal by default. `--static-root` is the folder of the page.
## The agents bring the commands, the model, the tools and the ways to sign in. A browser key always signs in, a provider with each file `<provider>.conf` in `.local/agents/rig-portal/providers`, and codes by e-mail where the settings of
## magic-coordinator hold a mail account. It runs with or without the daemon of the team, and stays in the foreground until it is ended.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
MagicHubStop(){ echo "⛔ ERROR: ${0##*/}: $1" >&2 ; exit 1 ; }
startFolder="$( cd "$( dirname "$0" )" && pwd -P )" || MagicHubStop "its own folder cannot be read"
startPath="/rig/portal" startListen="" startName="" startOrigin="" startPage=()
while [ $# -gt 0 ] ; do
	case "$1:${2:-}" in
		--listen:?*) startListen="$2" ;;
		--rig-name:?*) startName="$2" ;;
		--allow-origin:http://?*|--allow-origin:https://?*) startOrigin="$2" ;;
		--path:/*) startPath="$2" ;;
		--static-root:?*) startPage=( --static-root "$2" ) ;;
		*) startListen="" ; break ;;
	esac
	shift 2
done
[ -n "$startListen" ] && [ -n "$startName" ] && [ -n "$startOrigin" ] || MagicHubStop "syntax is --listen <loopback host:port> --rig-name <name> --allow-origin <origin> [--path <path>] [--static-root <folder>]"
case "$startListen" in 127.0.0.1:*|localhost:*) ;; *) MagicHubStop "it listens on the loopback only, behind the web server of the host" ;; esac
case "$startName" in *[!A-Za-z0-9.:_-]*) MagicHubStop "the rig name is letters, digits, dot, colon, hyphen and underscore" ;; esac
case "${startOrigin#*://}" in *[!A-Za-z0-9.:-]*) MagicHubStop "an origin is https://host[:port], no more" ;; esac
[ "${#startPage[@]}" = 0 ] || [ -f "${startPage[1]}/index.html" ] || MagicHubStop "there is no page in ${startPage[1]}"
case "${MMDAPP:-}" in /?*) ;; *) MagicHubStop "MMDAPP is not the path of a workspace" ;; esac
command -v python3 > /dev/null 2>&1 || MagicHubStop "python3 is not on the path"
export MMDAPP MDLT_ORIGIN="${MDLT_ORIGIN:-$MMDAPP/.local}"
startAgents="$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib"
[ -f "$startAgents/rig/AgentsRigPortalTool.sh" ] || MagicHubStop "the agents are not installed in $MDLT_ORIGIN, and they alone say who may sign in"

## the programs of the agents inherit the data root and the skillset root that this sets
. "$startAgents/harness/AgentsContext.UseAgentsTools.exec.include" --intern-rig-portal || MagicHubStop "the tooling of the agents did not start"
startWays=( --sign-in "key=$startAgents/rig/AgentsRigPortalSignInKey.sh" )
for startFile in "$MMDAPP/.local/agents/rig-portal/providers"/*.conf ; do
	[ ! -f "$startFile" ] || { startFile="${startFile##*/}" ; startWays+=( --sign-in "${startFile%.conf}=$startAgents/rig/AgentsRigPortalSignInOidc.sh" ) ; }
done
type AgentsToolsConfigOption > /dev/null 2>&1 || . "$startAgents/settings/AgentsTools.ConfigOption.decl.include" || MagicHubStop "the settings of the agents cannot be read"
[ -z "$( AgentsToolsConfigOption magic-coordinator --select EMAIL_USER 2> /dev/null )" ] || [ -z "$( AgentsToolsConfigOption magic-coordinator --select EMAIL_APP_PASSWORD 2> /dev/null )" ] \
	|| startWays+=( --sign-in "email=$startAgents/rig/AgentsRigPortalSignInMail.sh" )
export MDAT_RIG_PORTAL_NAME="$startName" MDAT_RIG_PORTAL_PROVIDERS="$MMDAPP/.local/agents/rig-portal/providers"
exec python3 "$startFolder/MagicHubService.py" --listen "$startListen" --path "$startPath" --allow-origin "$startOrigin" --commands "$startFolder/magic-hub-commands.list" --commands "$startAgents/rig/rig-portal-commands.list" --state-root "$MMDAPP/.local/agents/rig-portal/state" \
	--model-program "$startAgents/rig/AgentsRigPortalModel.sh" --tool-program "$startFolder/MagicHubTool.sh" --runner-program "$MDLT_ORIGIN/myx/myx.distro-source/sh-scripts/DistroSourceRunner.fn.sh" \
	--console-program "$startAgents/rig/AgentsRigPortalConsolePerson.sh" "${startWays[@]}" ${startPage[@]+"${startPage[@]}"}
