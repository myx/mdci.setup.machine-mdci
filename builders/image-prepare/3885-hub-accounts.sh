#!/usr/bin/env bash
# ^^^ for syntax checking in the editor only

# For each project declaring image-prepare:hub-accounts:accounts/<name>, writes accounts.list, the accounts behind those names, into its
# export folder. The runner sources this file inside an `if`, so every failure returns by itself.

hubProjects="$( DistroSystemContext --index-declares awk 'index($2, "image-prepare:hub-accounts:") == 1 && !seenProject[$1]++ { print $1 ; }' )" || return 1

if [ -n "$hubProjects" ] ; then
	hubRequiresPath="$( DistroSystemContext --index-requires echo )" || return 1
	hubProvidesPath="$( DistroSystemContext --index-provides echo )" || return 1
	hubDeclaresPath="$( DistroSystemContext --index-declares echo )" || return 1
	# with no cache the rows are read once, here, where a failed index still stops the build
	[ "$hubRequiresPath" != "/dev/stdin" ] || hubRequiresText="$( DistroSystemContext --index-requires cat )" || return 1
	[ "$hubProvidesPath" != "/dev/stdin" ] || hubProvidesText="$( DistroSystemContext --index-provides cat )" || return 1
	[ "$hubDeclaresPath" != "/dev/stdin" ] || hubDeclaresText="$( DistroSystemContext --index-declares cat )" || return 1

	while IFS= read -r hubProject ; do
		echo "hub-accounts: $hubProject" >&2
		hubRequires="$hubRequiresPath" ; [ "$hubRequires" != "/dev/stdin" ] || hubRequires=<( printf '%s\n' "$hubRequiresText" )
		hubProvides="$hubProvidesPath" ; [ "$hubProvides" != "/dev/stdin" ] || hubProvides=<( printf '%s\n' "$hubProvidesText" )
		hubDeclares="$hubDeclaresPath" ; [ "$hubDeclares" != "/dev/stdin" ] || hubDeclares=<( printf '%s\n' "$hubDeclaresText" )
		hubAccounts="$( LC_ALL=C awk -v hubProject="$hubProject" -f "$MDSC_SOURCE/myx/mdci-packages-myx/setup.machine-mdci/sh-lib/HubAccounts.awk" \
			listKind=requires "$hubRequires" \
			listKind=provides "$hubProvides" \
			listKind=declares "$hubDeclares" )" \
			|| return 1
		mkdir -p "$EXPORT_PATH/$hubProject" && printf '%s\n' "$hubAccounts" > "$EXPORT_PATH/$hubProject/accounts.list" || return 1
	done <<<"$hubProjects"
fi
