#!/bin/sh
## Behavioural check of the known_hosts section of data/os-commands/mdci-public-keys, which lists the git servers the account trusts. The deploy
## keys folder holds the file the account's git ssh command uses; the account's own .ssh folder holds a file only on the fallback path. Held, run
## rather than read, as the account (this user), with a home of this check's own:
##   1. THE DEPLOY KEYS FILE ALONE is listed with its fingerprint, and nothing warns: a rig set up as its installer sets it up is quiet.
##   2. THE .ssh FILE ALONE is listed too, and nothing warns.
##   3. BOTH are listed, and nothing warns.
##   4. NEITHER: one warning, naming both places. This is the control: a rig that trusts no server says so.
## Run as `sh MdciPublicKeysCheck.test.sh`, as a user other than root (the command runs a root caller as the account).
## Offline: a home of this check's own under its own scratch folder; no repository is declared, so no server is asked.
set -u
rigPkg="$( cd "$( dirname "$0" )/.." && pwd )"
[ "$( id -u )" != 0 ] || { echo "⛔ ERROR: run as a user other than root -- refusing to report a result" >&2 ; exit 1 ; }
rigTmp="$( mktemp -d "$rigPkg/sh-test/.rig-public-keys.XXXXXX" )" || exit 1
trap 'rm -rf -- "$rigTmp"' EXIT
rigPass=0 ; rigFail=0
rigAssert(){ ## what, got, want
	if [ "$2" = "$3" ] ; then printf '  PASS  %s\n' "$1" ; rigPass=$(( rigPass + 1 ))
	else printf '  FAIL  %s\n        got:  %s\n        want: %s\n' "$1" "$2" "$3" ; rigFail=$(( rigFail + 1 )) ; fi
}
rigUser="$( id -un )"
rigHome="$rigTmp/home" ; rigBin="$rigTmp/bin" ; rigAccount="$rigTmp/account"
mkdir -p "$rigHome" "$rigBin" "$rigAccount/deploy-keys" "$rigAccount/.ssh" || exit 1
printf '#!/bin/sh\ncase "$*" in "-n mdcid_user") echo "%s" ;; esac\n' "$rigUser" > "$rigBin/sysrc" && chmod +x "$rigBin/sysrc"
## A host key line as a known_hosts file holds it, made by ssh-keygen from a key of this check's own.
ssh-keygen -q -t ed25519 -N '' -f "$rigTmp/hostkey" || exit 1
rigLine="github.com $( cut -d ' ' -f 1,2 "$rigTmp/hostkey.pub" )"
cp "$rigTmp/hostkey" "$rigAccount/deploy-keys/$rigUser" ; cp "$rigTmp/hostkey.pub" "$rigAccount/deploy-keys/$rigUser.pub"
rigRun(){ ## deploy keys file (yes|no), .ssh file (yes|no) -- stdout in $rigTmp/out, stderr in $rigTmp/err
	rm -f "$rigAccount/deploy-keys/known_hosts" "$rigAccount/.ssh/known_hosts"
	[ "$1" != yes ] || printf '%s\n' "$rigLine" > "$rigAccount/deploy-keys/known_hosts"
	[ "$2" != yes ] || printf '%s\n' "$rigLine" > "$rigAccount/.ssh/known_hosts"
	env -i PATH="$rigBin:/usr/bin:/bin" HOME="$rigHome" MDCI_HOME="$rigAccount" /bin/sh "$rigPkg/data/os-commands/mdci-public-keys" > "$rigTmp/out" 2> "$rigTmp/err"
}
rigListed(){ ## how many known_hosts files the output lists
	grep -c "known_hosts\$" "$rigTmp/out" || :
}
rigWarned(){ ## how many known_hosts warnings the error output holds
	grep -c 'known_hosts' "$rigTmp/err" || :
}

echo "-- 1. the deploy keys file alone --"
rigRun yes no
rigAssert "it is listed, and nothing warns about a known_hosts file" "$( rigListed ) $( rigWarned )" "1 0"
rigAssert "with the fingerprint of its host key" "$( grep -c 'github.com (ED25519)' "$rigTmp/out" || : )" 1

echo "-- 2. the .ssh file alone --"
rigRun no yes
rigAssert "it is listed, and nothing warns" "$( rigListed ) $( rigWarned )" "1 0"

echo "-- 3. both --"
rigRun yes yes
rigAssert "both are listed, and nothing warns" "$( rigListed ) $( rigWarned )" "2 0"

echo "-- 4. neither: the control --"
rigRun no no
rigAssert "none is listed, and one warning names the places" "$( rigListed ) $( rigWarned )" "0 1"

if [ "$rigFail" -ne 0 ] ; then
	echo "⛔ PUBLIC KEYS CHECK FAILED: $rigFail of $(( rigPass + rigFail ))" >&2 ; exit 1
fi
printf 'PUBLIC_KEYS: OK (%d assertions, offline)\n' "$rigPass"
