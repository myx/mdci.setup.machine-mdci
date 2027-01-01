#!/usr/bin/env bash
## MagicHubTool.sh <command> -- the programs of the Hub that need the base of the tooling alone, one command a call: {"person", "role", "arguments"} on stdin, one frame on stdout. Exit 1 is a refusal, its reason the last line of stderr, and any other a fault.
## A command with no arm here, and the Dashboard, go to the agents, where they are installed, with the same input.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
set -u
: "${MMDAPP:?⛔ ERROR: MMDAPP is not set}" "${MDLT_ORIGIN:?⛔ ERROR: MDLT_ORIGIN is not set}"
MDSC_CMD="magic-hub-tool"
toolFolder="$( cd "$( dirname "$0" )" && pwd -P )" || exit 2
case "${1:-}" in
	help-search|help-read|manual-list|manual-read|place-list|place-read|subsystem-list|subsystem-read|subsystem-run|build-start|tasks-read|task-output|task-stop|deploy-list|deploy-read|deploy-start|deploy-sync|deploy-setting-set|deploy-host-check|routing-read|routing-apply) toolInput="$( < /dev/stdin )" ;;
	*)
		[ ! -f "$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/rig/AgentsRigPortalTool.sh" ] || exec bash "$MDLT_ORIGIN/myx/myx.distro-agents/sh-lib/rig/AgentsRigPortalTool.sh" "$@"
		[ "${1:-}" = dashboard-read ] || { echo "nothing that is installed here answers that command" >&2 ; exit 1 ; }
	;;
esac
MagicHubField(){ ## path -- one text field of the input, empty where it is absent
	python3 -B "$toolFolder/MagicHubField.py" "$1" <<< "$toolInput"
}
ToolInclude(){ ## its include, which uses `local` and `return`, and the command as an operation where the include serves several
	set -- "${2:-}" "$1"
	. "$toolFolder/$2"
}
ToolWrite(){ ## its include, the command, the argument that says for whom or for what or `-`, those that say what of it -- the act, with its lines in the log
	local writeFile="$1" writeCommand="$2" writeWhom="" writeLine="" writeText writeStart writePerson writeRole writeAnswer="" writeState=done writeRc=0
	writeStart="$( date -u +%Y-%m-%dT%H:%M:%SZ )"
	[ "${3:--}" = - ] || writeWhom="$( MagicHubField "arguments.$3" )"
	for writeText in "${@:4}" ; do
		writeText="$( MagicHubField "arguments.$writeText" )"
		writeLine+="${writeText:+ $writeText}"
	done
	## the answers of the others, where the act waited for them
	writeText="$( MagicHubField answers )"
	case "$writeText" in *\ *) writeLine+=" [$writeText]" ;; esac
	## who answers the request of another is the one who acts
	writePerson="$( MagicHubField actor.account )" writeRole="$( MagicHubField actor.role )"
	if [ -z "$writePerson" ] ; then
		writePerson="$( MagicHubField person.account )" writeRole="$( MagicHubField keywordRole )"
		[ -n "$writeRole" ] || writeRole="$( MagicHubField role )"
	fi
	type LocalToolsPartsLog > /dev/null 2>&1 || . "$MDLT_ORIGIN/myx/myx.distro-.local/sh-lib/parts/LocalTools.PartsLog.include"
	LocalToolsPartsLog asked "$writeStart" "$writePerson" "$writeRole" - "$writeCommand" "$writeWhom" "${writeLine# }" || return 2
	writeAnswer="$( ToolInclude "$writeFile" "--$writeCommand" )" || writeRc=$?
	case "$writeRc:$writeAnswer" in
		0:'{"command":"person-request","arguments":{"state":"refused"'*|1:*) writeState=refused ;;
		0:'{"command":"person-request"'*) writeState=waits ;;
		0:*) ;;
		*) writeState=failed ;;
	esac
	LocalToolsPartsLog "$writeState" "$writeStart" "$writePerson" "$writeRole" - "$writeCommand" "$writeWhom" "${writeLine# }" || return 2
	[ -z "$writeAnswer" ] || printf '%s\n' "$writeAnswer"
	return "$writeRc"
}
case "$1" in
	dashboard-read) ToolInclude MagicHubDashboard.include ;;
	help-search) ToolInclude MagicHubHelpSearch.include ;;
	help-read) ToolInclude MagicHubHelpRead.include ;;
	manual-list) ToolInclude MagicHubManualList.include ;;
	manual-read) ToolInclude MagicHubManualRead.include ;;
	place-list) ToolInclude MagicHubPlaceList.include ;;
	place-read) ToolInclude MagicHubPlaceRead.include ;;
	subsystem-list) ToolInclude MagicHubSubsystemList.include ;;
	subsystem-read) ToolInclude MagicHubSubsystemRead.include ;;
	subsystem-run) ToolWrite MagicHubSubsystemRun.include "$1" name act ;;
	build-start) ToolWrite MagicHubBuildStart.include "$1" - way ;;
	tasks-read|task-output) ToolInclude MagicHubTasks.include "--$1" ;;
	task-stop) ToolWrite MagicHubTasks.include "$1" task ;;
	deploy-list) ToolInclude MagicHubDeployList.include ;;
	deploy-read) ToolInclude MagicHubDeployRead.include ;;
	deploy-start) ToolWrite MagicHubDeployStart.include "$1" name way ;;
	deploy-sync) ToolWrite MagicHubDeploySync.include "$1" name ;;
	deploy-setting-set) ToolWrite MagicHubDeploySettingSet.include "$1" name setting ;;
	deploy-host-check) ToolWrite MagicHubDeployHostCheck.include "$1" name ;;
	routing-read) ToolInclude MagicHubRoutingRead.include ;;
	routing-apply) ToolWrite MagicHubRoutingApply.include "$1" name ;;
esac
