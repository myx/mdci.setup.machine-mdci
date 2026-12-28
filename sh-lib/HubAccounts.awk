#!/usr/bin/awk -f
# The accounts that may sign in at one Hub: a row "<login><TAB><mail address>" for each address, in the order the accounts are named.
# Takes: -v hubProject= , then three index files of "<project> <value>" rows, each after its word: listKind=requires, listKind=provides, listKind=declares.
# Prints nothing when anything is refused.

function refuse(refuseText) {
	print "⛔ ERROR: HubAccounts: " hubProject ": " refuseText > "/dev/stderr" ;
	hasRefused = 1 ;
	exit 1 ;
}

listKind == "requires" && index($2, "accounts/") == 1 { sub(/:.*/, "", $2) ; requireList[$1] = requireList[$1] " " $2 ; next ; }
listKind == "provides" && index($2, "accounts/") == 1 { providerList[$2] = providerList[$2] " " $1 ; next ; }
listKind == "declares" && $1 == hubProject && index($2, "image-prepare:hub-accounts:") == 1 { queueList[++queueTail] = substr($2, 28) ; next ; }
listKind == "declares" && index($2, "mdci-account:username:") == 1 { loginName[$1] = substr($2, 23) ; next ; }
listKind == "declares" && $2 ~ /^mdci-account:email(-alias)?:/ { sub(/^mdci-account:email(-alias)?:/, "", $2) ; mailList[$1] = mailList[$1] " " $2 ; next ; }

END {
	if (hasRefused) exit 1 ;
	for (queueHead = 1 ; queueHead <= queueTail ; queueHead++) {
		accountsValue = queueList[queueHead] ;
		if (accountsValue in seenValue) continue ;
		seenValue[accountsValue] ;
		if (!(accountsValue in providerList)) refuse("no project provides " accountsValue) ;
		projectCount = split(providerList[accountsValue], projectList, " ") ;
		for (projectNo = 1 ; projectNo <= projectCount ; projectNo++) {
			projectName = projectList[projectNo] ;
			if (projectName in seenProject) continue ;
			seenProject[projectName] ;
			valueCount = split(requireList[projectName], valueList, " ") ;
			for (valueNo = 1 ; valueNo <= valueCount ; valueNo++) queueList[++queueTail] = valueList[valueNo] ;
			if (!(projectName in loginName)) continue ;
			accountLogin = loginName[projectName] ;
			if (accountLogin !~ /^[A-Za-z0-9._-]+$/) refuse(projectName ": no login: " accountLogin) ;
			if (accountLogin in loginOwner) refuse("two accounts with the login " accountLogin ": " loginOwner[accountLogin] ", " projectName) ;
			loginOwner[accountLogin] = projectName ;
			mailCount = split(mailList[projectName], mailNames, " ") ;
			for (mailNo = 1 ; mailNo <= mailCount ; mailNo++) {
				mailAddress = mailNames[mailNo] ;
				if (mailAddress !~ /^[^@]+@[^@]+$/) refuse(projectName ": no mail address: " mailAddress) ;
				if (tolower(mailAddress) in mailOwner) refuse("address " mailAddress " is declared twice: " mailOwner[tolower(mailAddress)] ", " projectName) ;
				mailOwner[tolower(mailAddress)] = projectName ;
				rowText = rowText accountLogin "\t" mailAddress "\n" ;
			}
		}
	}
	if (rowText == "") refuse("no account with a login and an address") ;
	printf "%s", rowText ;
}
