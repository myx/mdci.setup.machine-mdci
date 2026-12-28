#!/bin/sh
## Takes nothing. Gives: every FreeBSD package of the lancedb feature is declared by the rig, which installs as root.
mdciPkgDir="$( cd "$( dirname "$0" )/.." && pwd )"
mdciList="$( sed -n 's/^LANCEDB_FREEBSD_PKGS="\(.*\)"$/\1/p' "$mdciPkgDir/../setup.feature-lancedb/host/install/feature-lancedb.common.txt" )"
[ -n "$mdciList" ] || { echo "FAIL no package list found in the lancedb feature" >&2 ; exit 1 ; }
mdciMissing=""
for mdciName in $mdciList ; do
	grep -q -E "OS_PACKAGES:insert:$mdciName([^A-Za-z0-9_-]|\$)" "$mdciPkgDir/project.inf" || mdciMissing="$mdciMissing $mdciName"
done
[ -z "$mdciMissing" ] || { echo "FAIL not declared by the rig:$mdciMissing" >&2 ; exit 1 ; }
echo "ok   the rig declares the lancedb packages"
grep -q -E 'OS_PACKAGES:insert:openjdk25([^A-Za-z0-9_-]|$)' "$mdciPkgDir/project.inf" || { echo "FAIL the rig declares no JDK: a workspace of it builds Java projects" >&2 ; exit 1 ; }
echo "ok   the rig declares its JDK"
