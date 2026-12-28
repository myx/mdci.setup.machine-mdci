#!/usr/bin/env bash
# ^^^ for syntax checking in the editor only

# For each project declaring image-prepare:hub-accounts:accounts/<name>, writes accounts.list, the accounts behind those names, into its
# export folder. The runner sources this file inside an `if`, so every failure returns by itself.

hubDeclares="$( DistroSystemContext --index-declares cat )" || return 1
hubProjects="$( awk 'index($2, "image-prepare:hub-accounts:") == 1 && !seenProject[$1]++ { print $1 ; }' <<<"$hubDeclares" )" || return 1

if [ -n "$hubProjects" ] ; then
	hubRequires="$( DistroSystemContext --index-requires cat )" || return 1
	hubProvides="$( DistroSystemContext --index-provides cat )" || return 1

	while IFS= read -r hubProject ; do
		echo "hub-accounts: $hubProject" >&2
		hubAccounts="$( LC_ALL=C awk -v hubProject="$hubProject" -f "$MDSC_SOURCE/myx/mdci-packages-myx/setup.machine-mdci/sh-lib/HubAccounts.awk" \
			listKind=requires <( printf '%s\n' "$hubRequires" ) \
			listKind=provides <( printf '%s\n' "$hubProvides" ) \
			listKind=declares <( printf '%s\n' "$hubDeclares" ) )" \
			|| return 1
		mkdir -p "$EXPORT_PATH/$hubProject" && printf '%s\n' "$hubAccounts" > "$EXPORT_PATH/$hubProject/accounts.list" || return 1
	done <<<"$hubProjects"
fi
