#!/usr/bin/env bash
# MdciHubAccountsCheck -- fixture account projects in, the list of the accounts of a Hub out, compared byte for byte. Offline.
# The fixtures are indexed by myx.distro's own BuildSingleIndex.awk, and the builder runs over that index.
[ -z "${LC_ALL:-}" ] || { LANG="$LC_ALL" ; export LANG ; unset LC_ALL ; } ; LC_COLLATE=C ; export LC_COLLATE
set -u

rigRefuse(){ echo "⛔ ERROR: $1 -- refusing to report a result" >&2 ; exit 1 ; }
rigPackage="$( cd "$( dirname "$0" )/.." && pwd )" || exit 1
rigBuilder="$( find "$rigPackage/builders/image-prepare" -name '*-hub-accounts.sh' 2> /dev/null )"
[ -f "$rigBuilder" ] || rigRefuse "no builder of the accounts of a Hub"
[ -f "${MDLT_ORIGIN:-}/myx/myx.distro-system/sh-lib/system-context/BuildSingleIndex.awk" ] || rigRefuse "no index program at MDLT_ORIGIN"
[ -n "${MMDAPP:-}" ] || rigRefuse "MMDAPP is not set"
mkdir -p "$MMDAPP/.local/temp" || exit 1
rigTmp="$( mktemp -d "$MMDAPP/.local/temp/MdciHubAccountsCheck.XXXXXX" )" || exit 1
trap 'rm -rf -- "$rigTmp"' EXIT

rigPassCount=0 rigFailCount=0
rigAssert(){ ## what is asserted, got, want
	if [ "$2" = "$3" ] ; then printf '  PASS  %s\n' "$1" ; rigPassCount=$(( rigPassCount + 1 ))
	else printf '  FAIL  %s\n        got:  %s\n        want: %s\n' "$1" "$2" "$3" ; rigFailCount=$(( rigFailCount + 1 )) ; fi
}
rigProject(){ ## project, Requires, Provides, Declares -- each a list of values
	mkdir -p "$rigTmp/source/$1"
	{
		printf 'Name: %s\n' "${1##*/}"
		[ -z "$2" ] || { printf 'Requires: \\\n' ; printf '\t%s \\\n' $2 ; echo ; }
		[ -z "$3" ] || { printf 'Provides: \\\n' ; printf '\t%s \\\n' $3 ; echo ; }
		[ -z "$4" ] || { printf 'Declares: \\\n' ; printf '\t%s \\\n' $4 ; echo ; }
	} > "$rigTmp/source/$1/project.inf"
}
## the index rows the way IndexNoCacheDistroOwned.include cuts them
rigRows(){
	local indexKey indexStart=2
	case "$1" in
		--index-requires) indexKey=PRJ-REQ- ; indexStart=1 ;;
		--index-provides) indexKey=PRJ-PRV- ;;
		--index-declares) indexKey=PRJ-DCL- ;;
		*) echo "unexpected index: $1" >&2 ; return 1 ;;
	esac
	( cd "$rigTmp/source" && find . -name project.inf | sed -e 's|^\./||' -e 's|/project.inf$||' | sort ) \
	| awk -v source="$rigTmp/source" -f "$MDLT_ORIGIN/myx/myx.distro-system/sh-lib/system-context/BuildSingleIndex.awk" \
	| awk -v indexKey="$indexKey" -v indexStart="$indexStart" '
		index($0, indexKey) == 1 {
			lineText = substr($0, 9) ; sub(/=/, " ", lineText) ; gsub(/\\:/, ":", lineText) ;
			partCount = split(lineText, partList) ;
			for (partNo = indexStart ; partNo <= partCount ; partNo++) print partList[1] " " partList[partNo] ;
		}
	'
}
## $1 index, then the command, as the system context runs it: cached, the command takes the index file
## last; with rigNoCache set, the rows come on stdin and echo answers /dev/stdin
DistroSystemContext(){
	local indexName="$1" ; shift
	echo "$indexName $1" >> "$rigTmp/index-reads"
	if [ -z "${rigNoCache:-}" ] ; then
		rigRows "$indexName" > "$rigTmp/index$indexName" && "$@" "$rigTmp/index$indexName"
	elif [ "$1" = echo ] ; then
		printf '%s' /dev/stdin
	else
		[ "$indexName" != "${rigFailIndex:-}" ] || { rigRows "$indexName" | "$@" ; return 1 ; }
		rigRows "$indexName" | "$@"
	fi
}
rigBuild(){ ## -- runs the builder as the prepare stage does: status in rigRc, its words in the file log
	rm -rf -- "$rigTmp/export" ; rigRc=0
	( MDSC_SOURCE="${rigPackage%/myx/mdci-packages-myx/setup.machine-mdci}" ; EXPORT_PATH="$rigTmp/export" ; . "$rigBuilder" ) > "$rigTmp/log" 2>&1 || rigRc=$?
}
rigRefused(){ ## what is asserted, a part of the reason -- the build stops, says why, and leaves no list
	rigBuild
	rigAssert "$1" "$rigRc $( grep -c -F -e "⛔ ERROR: HubAccounts: fx/setup.instance-hub: $2" "$rigTmp/log" ) $( find "$rigTmp/export" -type f 2> /dev/null )" "1 1 "
}

rigProject fx/setup.instance-hub "accounts/user.outside" "" "image-prepare:hub-accounts:accounts/group.admins image-prepare:hub-accounts:accounts/user.delta"
rigProject fx/setup.instance-other "accounts/group.admins" "" ""
rigProject fx/group.admins "accounts/user.alpha:admins accounts/group.inner" "accounts/group.admins" ""
rigProject fx/group.inner "accounts/user.bravo accounts/user.robot accounts/user.alpha" "accounts/group.inner" ""
rigProject fx/user.alpha "" "accounts/user.alpha" "mdci-account:username:alpha mdci-account:email:a.alpha@fx.test mdci-account:email-alias:Alpha@Old.test mdci-account:email-alias:al@fx.test"
rigProject fx/user.bravo "" "accounts/user.bravo" "mdci-account:fullname:Boris+Bravo mdci-account:email:b@fx.test mdci-account:username:b.bravo"
rigProject fx/user.robot "" "accounts/user.robot" "mdci-account:username:robot"
rigProject fx/user.delta "" "accounts/user.delta" "mdci-account:username:delta mdci-account:email:d@fx.test"
rigProject fx/user.outside "" "accounts/user.outside" "mdci-account:username:outside mdci-account:email:o@fx.test"
rigBuild
rigAssert "the accounts the host names are listed, groups followed, each with its addresses, and nobody else" "$rigRc $( cat "$rigTmp/export/fx/setup.instance-hub/accounts.list" 2>&1 )" \
	$'0 delta\td@fx.test\nalpha\ta.alpha@fx.test\nalpha\tAlpha@Old.test\nalpha\tal@fx.test\nb.bravo\tb@fx.test'
rigAssert "a host that names no accounts gets no list" "$( find "$rigTmp/export" -type f )" "$rigTmp/export/fx/setup.instance-hub/accounts.list"
rigAssert "no index is copied through cat" "$( grep -c ' cat$' "$rigTmp/index-reads" )" "0"

## two hosts and no cache: each turn reads every index again
rigProject fx/setup.instance-more "" "" "image-prepare:hub-accounts:accounts/user.bravo"
rigNoCache=1
rigBuild
rigNoCache=
rigAssert "with no cache every host still gets its list" "$rigRc $( cat "$rigTmp/export/fx/setup.instance-hub/accounts.list" "$rigTmp/export/fx/setup.instance-more/accounts.list" 2>&1 )" \
	$'0 delta\td@fx.test\nalpha\ta.alpha@fx.test\nalpha\tAlpha@Old.test\nalpha\tal@fx.test\nb.bravo\tb@fx.test\nb.bravo\tb@fx.test'
rigNoCache=1 rigFailIndex=--index-provides
rigBuild
rigNoCache= rigFailIndex=
rigAssert "with no cache a failed index stops the build" "$rigRc" 1
rm -rf -- "$rigTmp/source/fx/setup.instance-more"

rigProject fx/user.delta "" "accounts/user.delta" "mdci-account:username:delta mdci-account:email:alpha@old.test"
rigRefused "an address two accounts declare in another case stops the build" "address Alpha@Old.test is declared twice: fx/user.delta, fx/user.alpha"
rigProject fx/user.delta "" "accounts/user.delta" "mdci-account:username:alpha mdci-account:email:d@fx.test"
rigRefused "a login two accounts declare stops the build" "two accounts with the login alpha"
rigProject fx/user.delta "" "accounts/user.delta" "mdci-account:username:delta mdci-account:email:d.fx.test"
rigRefused "an address that is none stops the build" "fx/user.delta: no mail address: d.fx.test"
rigProject fx/user.delta "" "" "mdci-account:username:delta mdci-account:email:d@fx.test"
rigRefused "an account no project provides stops the build" "no project provides accounts/user.delta"
rigProject fx/setup.instance-hub "" "" "image-prepare:hub-accounts:accounts/user.robot"
rigRefused "accounts with no address at all stop the build" "no account with a login and an address"

echo "MdciHubAccountsCheck: $rigPassCount passed, $rigFailCount failed"
[ "$rigFailCount" -eq 0 ]
