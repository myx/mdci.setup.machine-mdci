## MagicHubDeploys.awk -- the rows of LocalTools.ManagerDeploy.include as a frame of the Hub. With no DEPLOY_NAME the rows of its target list, `deploy-projects` {entries: [{name, targets, last}], hosts: [{name, projects, state, at, reached}]}, where `last` {way, state, at, by} stands for a project that was deployed from here, `state` and `at` for a host that was checked from here, and `reached` for one that ever answered. With one, those of the read of that project, `deploy-facts` {name, plan, compare, commit, isCheckout, hosts, folders, steps, settings, scripts, runs, keys, requires, changes, files, uningested, uncommitted, settingFile}, each group in the order of its rows and empty where it has none, as the plan, `compare` and `commit` are with no host. `isCheckout` stands where DEPLOY_CHECKOUT says that the project is a checkout of its own. The place of a key comes only where the key is missing. `isFree` stands at a setting that takes a new value, and with one `settingFile` is the digest of the file that such a value goes into.
## Use as `LC_ALL=C awk -f MagicHubJsonEmit.awk -f MagicHubDeploys.awk`, with DEPLOY_NAME in the environment.
BEGIN {
	FS = "\t" ; isRead = ENVIRON["DEPLOY_NAME"] != ""
	groupCount = split( "hosts folders steps settings scripts runs keys requires changes files uningested uncommitted faults", groupNames, " " )
	## the kind of a row: its group, and the names of its fields
	rowGroup["deploy-host"] = 1 ; rowFields["deploy-host"] = "target"
	rowGroup["deploy-folder"] = 2 ; rowFields["deploy-folder"] = "folder place by"
	rowGroup["deploy-step"] = 3 ; rowFields["deploy-step"] = "script by"
	rowGroup["deploy-setting"] = 4 ; rowFields["deploy-setting"] = "name does by"
	rowGroup["deploy-script"] = 5 ; rowFields["deploy-script"] = "kind made"
	rowGroup["deploy-run"] = 6 ; rowFields["deploy-run"] = "task way state at by"
	rowGroup["deploy-key"] = 7 ; rowFields["deploy-key"] = "target state where"
	rowGroup["deploy-require"] = 8 ; rowFields["deploy-require"] = "name"
	rowGroup["deploy-change"] = 9 ; rowFields["deploy-change"] = "change kind what"
	rowGroup["deploy-file"] = 10 ; rowFields["deploy-file"] = "change path"
	rowGroup["deploy-not-ingested"] = 11 ; rowFields["deploy-not-ingested"] = "file"
	rowGroup["deploy-uncommitted"] = 12 ; rowFields["deploy-uncommitted"] = "change path"
	rowGroup["deploy-fault"] = 13 ; rowFields["deploy-fault"] = "host step reason"
}
$1 == "deploy-target" {
	if ( ! targetCount[$2]++ ) { projectNames[++projectCount] = $2 ; }
	if ( ! ( $3 in hostProjects ) ) { hostNames[++hostCount] = $3 ; }
	if ( ! hostSeen[$3, $2]++ ) { hostProjects[$3] = hostProjects[$3] ( hostProjects[$3] != "" ? FS : "" ) $2 ; }
	next
}
$1 == "host-check" { hostCheck[$2] = $0 ; next ; }
$1 == "deploy-last" { lastDeploy[$2] = $0 ; next ; }
$1 == "deploy-plan" { planDigest = $2 ; next ; }
$1 == "deploy-compare" { compareState = $2 ; next ; }
$1 == "deploy-commit" { commitState = $2 ; next ; }
$1 == "deploy-setting-free" { freeSettings[$2] ; next ; }
$1 == "deploy-setting-file" { settingFile = $2 ; next ; }
$1 == "deploy-key" && $3 == "found" { $0 = $1 FS $2 FS $3 FS ; }
$1 in rowGroup { groupRows[rowGroup[$1], ++rowCount[rowGroup[$1]]] = $0 ; }
END {
	if ( ! isRead ) {
		printf "{\"command\":\"deploy-projects\",\"arguments\":{\"entries\":["
		for ( rowAt = 1 ; rowAt <= projectCount ; rowAt++ ) {
			printf "%s{\"name\":\"", ( rowAt > 1 ? "," : "" ) ; emitText( projectNames[rowAt] )
			printf "\",\"targets\":%d", targetCount[projectNames[rowAt]]
			if ( projectNames[rowAt] in lastDeploy ) {
				split( lastDeploy[projectNames[rowAt]], rowValues, "\t" )
				printf ",\"last\":{\"way\":\"" ; emitText( rowValues[3] ) ; printf "\",\"state\":\"" ; emitText( rowValues[4] )
				printf "\",\"at\":%d,\"by\":\"", rowValues[5] ; emitText( rowValues[6] ) ; printf "\"}"
			}
			printf "}"
		}
		printf "],\"hosts\":["
		for ( rowAt = 1 ; rowAt <= hostCount ; rowAt++ ) {
			printf "%s{\"name\":\"", ( rowAt > 1 ? "," : "" ) ; emitText( hostNames[rowAt] ) ; printf "\",\"projects\":["
			fieldCount = split( hostProjects[hostNames[rowAt]], rowValues, FS )
			for ( fieldAt = 1 ; fieldAt <= fieldCount ; fieldAt++ ) { printf "%s\"", ( fieldAt > 1 ? "," : "" ) ; emitText( rowValues[fieldAt] ) ; printf "\"" ; }
			printf "]"
			if ( hostNames[rowAt] in hostCheck ) {
				split( hostCheck[hostNames[rowAt]], rowValues, FS )
				printf ",\"state\":\"" ; emitText( rowValues[3] ) ; printf "\",\"at\":%d", rowValues[4]
				if ( rowValues[5] != "" ) { printf ",\"reached\":%d", rowValues[5] ; }
			}
			printf "}"
		}
		print "]}}"
		exit
	}
	printf "{\"command\":\"deploy-facts\",\"arguments\":{\"name\":\"" ; emitText( ENVIRON["DEPLOY_NAME"] ) ; printf "\",\"plan\":\"" ; emitText( planDigest ) ; printf "\",\"compare\":\"" ; emitText( compareState ) ; printf "\",\"commit\":\"" ; emitText( commitState ) ; printf "\"%s", ( ENVIRON["DEPLOY_CHECKOUT"] != "" ? ",\"isCheckout\":true" : "" )
	for ( groupAt = 1 ; groupAt <= groupCount ; groupAt++ ) {
		printf ",\"%s\":[", groupNames[groupAt]
		for ( rowAt = 1 ; rowAt <= rowCount[groupAt] ; rowAt++ ) {
			split( groupRows[groupAt, rowAt], rowValues, "\t" )
			fieldCount = split( rowFields[rowValues[1]], fieldNames, " " )
			printf "%s{", ( rowAt > 1 ? "," : "" )
			for ( fieldAt = 1 ; fieldAt <= fieldCount ; fieldAt++ ) {
				printf "%s\"%s\":", ( fieldAt > 1 ? "," : "" ), fieldNames[fieldAt]
				if ( fieldNames[fieldAt] == "made" || fieldNames[fieldAt] == "at" ) { printf "%d", rowValues[fieldAt + 1] ; continue ; }
				printf "\"" ; emitText( rowValues[fieldAt + 1] ) ; printf "\""
			}
			if ( rowValues[1] == "deploy-setting" && rowValues[2] in freeSettings ) { printf ",\"isFree\":true" ; }
			printf "}"
		}
		printf "]"
	}
	if ( settingFile != "" ) { printf ",\"settingFile\":\"" ; emitText( settingFile ) ; printf "\"" ; }
	print "}}"
}
