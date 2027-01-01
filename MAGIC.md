# MAGIC.md — setup.machine-mdci

Team-owned rules for `mdci`, the universal team rig installer: it gives a FreeBSD host a configured main workspace, the installed `myx.distro-agents`, and a daemon running the unattended main loop. It sits on the `setup.machine-freebsd` floor. Nothing in this package names a host or a client. Users read `README.md`; how the packages compose is in `../MAGIC.md`.

## What the machine is

- A host gets one configurable main workspace, the installed `myx.distro-agents`, and `mdcid`, a daemon running `--intern-main-loop --run`.
- The account home `MDCI_HOME` is the account home only: its keys, credentials, user settings, machine registries and the service files of `mdcid`. The main workspace is `workspace.mdci` inside it, found at that path and never by a setting; the home itself is never a workspace. Further workspaces, when a rig has any, live beside it in `Workspaces/<name>`.
- The machine carries no build farm: no actions, no settings catalogue, no sh-lib of its own on the host.
- The machine names no source of its own. A dependent project names its roots in `MDCI_SOURCE_ROOTS` and its repositories in `MDCI_SOURCE_REPOS`, and `3.sources` syncs them; with neither the workspace stays empty. The team reaches the rig through the `skillset/` directory inside the installed `myx.distro-agents`.
- The installer installs `myx.common`, so the fragments call it without a check.

## The machine holds the machine; the dependent project holds the identity

- Everything a second rig also needs is here. Everything true of one machine — its team-data remote, Slack channel ids, deploy key, spawn credential, source repositories — belongs to the project that requires this one.
- Defaults here use `create`, so a dependent project's own `define` wins in either merge order.
- The machine declares nothing for a per-host secret: no `define:`, no `create:`, no placeholder. A credential inlined in a shared machine is one credential for every host, and rotating it edits shared code.
- No default here is one customer's identity: no email address, Slack domain or channel id.

## Fragments

`project.inf` lists the `exec-update-before` fragments of `host/install/`, numbered in the order they run. The number in a file name is the position in `project.inf`. Each fragment holds either server-floor work (the account, the home, the workspace, its consoles, ownership) or team work (the agents tooling, team and member settings, the workspaces beside the main one, team data, Slack, the daemon), never both.

| # | step | does | stops the deploy |
|---|---|---|---|
| 0 | `prepare` | packages, `setup/server`, the shell setup of root, the account, the `workspace.mdci` folder, `MMDAPP` retired from `/etc/profile`, the shell setup and the console line of the account and each `USER_LIST` user, the authorised key, ownership, group passage through the home, the github https rewrite | every step |
| 1 | `deploy-keys` | second hop of the deploy key, the git ssh command, and the managed block of the account's ssh config that gives a plain ssh the same key for `github.com`, `bitbucket.org` and `ssh.bitbucket.org` | never |
| 2 | `install` | the workspace installer on every deploy, reinstalling the console idempotently: installed where missing, brought up to date where present | download or installer failure, missing source artifacts |
| 3 | `sources` | source roots, repository sync, the registry of each cloned seed repository, prepare and pull | never |
| 4 | `agents` | the workspace installer again on every deploy, with the config line `agents install tooling`, reinstalling the agents tooling idempotently: installed where missing, brought up to date where present | download failure, an installer failure with no agents tooling after it, missing agents artifact (an installer that ends late with the tooling in place is a warning) |
| 5 | `team-config` | team and member settings into the config scopes, a plus in the author name and the worktime written as a space | never |
| 6 | `workspace` | claude settings seed, workspace integrations and restrictions | never |
| 7 | `spawn` | the presets of `MDCI_SPAWN_PRESETS` (base presets first, then the extending ones), each base preset's `MDCI_PRESET_<NAME>_<KEY>` credentials moved into it and out of `magic-team`, the three `MDCI_SPAWN_TIER_*`, and the workspace integrations; no `SPAWN_CLI_SERVICE` | never |
| 8 | `ownership` | ownership of the home, the group-shared mode of the workspace | `chown`, `chmod` |
| 9 | `team-data` | team data storage, Slack | never |
| 10 | `daemon` | `sysrc` for `mdcid_user`/`mdcid_group` always, and for `mdcid_enable` only where no state is stored yet; `service mdcid restart` and its status, skipped where the stored state is disabled | toolchain missing, `sysrc`, `service restart` |
| 11 | `workspaces` | each `MDCI_EXTRA_WORKSPACES` entry installed as a workspace at `Workspaces/<name>` in the account home by the workspace installer, on a config of its roots, its seed with its branch, with no agents tooling, then by the installer the seed carries, `sh-scripts/<name>.workspace-install.sh`, each with the deploy key as its git ssh command | never |
| 12 | `muws` | the Hub of a team rig, only where `MDCI_MUWS_DOMAIN` is set: `muwsd` on `127.0.0.1:24081`, its monit watch, its sign-in providers, the page, put in place beside that service, and nginx, which serves the page and passes `/rig/portal` on to `muwsd`, in `front` or `standalone` mode | a wrong setting, a missing agents toolchain, an `nginx.conf` of another hand, `pkg install`, `nginx -t`, no certificate in `standalone` |

- **The installer sets up the services; everything after is configuration that can change later.** A missing checkout, key, integration, permission, credential or setting is a warning that names the problem, and the deploy goes on. A fragment ending early on a warning exits 0: it stops itself, never the deploy.
- **A fragment stops the deploy only where the services cannot be installed.** The base variables are guarded in every fragment; the stops are the ones in the table.
- Tolerated non-final failures: `chflags -R nouchg ... || :` in `0.prepare` (the flag clear is optional and the `chown -R` after it fails loudly) and `ls ... || :` in `2.install` and `4.agents` (a listing in a path that exits 1 anyway).
- `12.muws` reaches every machine with its text, since a deploy carries files whatever the variables say. What the variable decides is that the step ends at once. It runs last, so a certificate that is refused leaves the team services installed. In `standalone` mode nginx first answers port 80 alone, because it cannot start on a certificate that is not there yet.
- nginx serves the files of the Hub itself, so `page-unknown.html` keeps its styles while `muwsd` is stopped. It answers an unknown address with 404 and a stopped service with 502. That page is shown at any address, so its own addresses start with `/` or with the CDN. nginx names the types of the files in its own settings, and a new kind of file needs a line there.
- The page of the Hub is `web.magic-hub`, outside `data/`, and travels only to a host that names it in `MDCI_MUWS_PAGE`. That is an `image-prepare` variable: `host/scripts/mdci-muws-page.txt` reads it from the environment at prepare and fills the output folder. The `sync-source-files` line with the filter `.none` only makes that folder, because a patch script runs only where a synced folder matches, and `deploy-sync-files` stops on a missing one. The pull is a `source-patch-script`, because prepare runs those before every `target-patch-script`, so a host's own target patch finds the page in place. The same script fills the templates: the names of `example.org` in the two pages and the manifest are the marks, so a page never carries another address of that domain. An error in that script is printed and does not stop the deploy, and the host then keeps the page it has.
- The service of the Hub and its page are uploaded to `mdci-muws-service` and `mdci-muws-page` in `/usr/local/mdci-files`, never to the folders in use. Step 12 puts them in `MDCI_MUWS_SERVICE_ROOT` and `MDCI_MUWS_PAGE_ROOT` right before it restarts `muwsd`, because a page cannot open with the service of an earlier deploy. A deploy that stops before that step leaves both as they are, and one that brings no service stops there. A page that meets a service of another version says so, and goes on when the service restarts.
- With `MDCI_MUWS_SATURATION` the same script writes `mlt-style-<name>-own.css` beside each bundled style, and the pages name the one of `baseline`. The page then takes an `-own` file for the default look alone. The program is `web.magic-hub.source/saturate-style.awk`, a copy of the file in the `mlt` library, where it is changed first. A page of another project needs it at the same place beside its folder.
- The same script writes the address and the hash of every file into `hub-worker.js`, and a browser keeps a version only where all of them match. So a host’s own `target-patch-script` that changes a file of the page must write its new hash there too: otherwise browsers stay on the version they have, with no error on the host.
- A host-name and root guard that keeps one host's keys from reaching another is not in this package; it belongs to the dependent project.
- `3.sources` runs `git ls-remote` as the account from the workspace folder. From the installer's own directory, root's home, git fails on `.git` for every repository, public ones included, and each is reported as unreadable.
- A cloned `util.repository-<namespace>` seed lists the rest of its namespace in its registry. `3.sources` pulls those rows with `mdci-workspace-rows`. An extra workspace takes its roots, its toolsets and its rows from the installer its seed carries, which `11.workspaces` runs as the account. A seed with no such installer is left as seeded, with a warning. An installer holding an `agents exec` line is not run, because that line starts a model session on a rig.

### Message grammar

- Every message to stderr is emoji first: `⛔ ERROR: mdci:<step>: <what>` or `🙋 WARNING: mdci:<step>: <what>`, with the step name from the table. Progress lines are `mdci:<step>: <what>`.
- A guard states the missing variable and stops: `[ -n "${NAME:-}" ] || { echo "⛔ ERROR: mdci:<step>: NAME is not set" >&2 ; exit 1 ; }`. Every variable a fragment cannot run without is guarded this way, at the top, before any work.
- A warning that follows a failed command carries its exit status: `(exit $?)`.

### Variables, not literals

- Fragments use variables only: `MDCI_HOME`, `MDCI_ACCOUNT` and the rest. No fragment holds a literal install path.
- Deployed files — the rc.d script, the os-commands, `monitrc-mdci.conf` — carry the default path `/usr/local/mdci` literally and know nothing of variables.

### Comments and prose

- A comment states a rule or a fact that holds at any time. It carries no date, no account of a change, no member name and no tenant name.
- A comment holds no straight apostrophe: a generated installer passes through `bash 3.2` on the operator machine, which mis-parses an odd count inside the wrapped heredoc. An apostrophe in a comment is written ’ (U+2019), which the shell reads as text.

## Secrets are chosen by shape

- **File-shaped**, a key, travels as deployed material: `data/deploy-keys/` collected by the `**` sync from whichever project supplies it, placed by `1.deploy-keys`.
- **String-shaped**, a bearer token, travels as a context variable of the dependent project: an `:import:` of a file that project holds, or a plain `define:`.
- A context variable is emitted into the generated installer as `export NAME=%q`, so a value is data, never code, and any value may be routed through one. It still reaches the installer on disk, the deploy log, and the environment of every fragment and child.
- Every credential a fragment writes goes in on stdin, never as a flag: `ps` is world readable, so argv leaks to every local account for the life of a call.
- `mdci-settings-apply` inspects or overrides a stored setting on a running rig. No install step calls it and nothing depends on it.
- `mdci-public-keys` prints only public data, read as the account (root is run as the account, anyone else is refused, since the deploy keys directory is the account's alone). It names the key that the git ssh command of the account uses, else the generated default; the repositories that key is for, taken from `$MDCI_HOME/.mdci-source-repos.txt` (the list `3.sources` keeps on every deploy, one `project<TAB>url` per line, so a repository that failed to clone is still named) and from `TEAM_DATA_GIT_REMOTE` in the team settings, each with the host and path to list the key on and the answer of `git ls-remote` for it; the tool repositories that `mdci-update` pulls with the same key, taken from the origin of each clone under `.local/myx` of the workspace, so no list is repeated here; the ssh host keys of the rig as `known_hosts` lines; and the fingerprints of the git servers in the two `known_hosts` files of the account. Secrets in the team settings are never read out. No install step calls it.
- The deploy configures the rig completely. There is no second command and no manual step on the host.

## Deployed secrets arrive in two hops

- The sync lands material in `/usr/local/mdci-files/<name>` with `mkdir -p -m 770` and `--chmod=ug+rwX`. That only adds bits, so a private key can arrive readable by the staging group; the `770` holds only on a directory the run created.
- `1.deploy-keys` is the second hop: it re-syncs to `$MDCI_HOME/deploy-keys` with `--chmod=u=rX,go=` and `--chown`, then asserts both with `chown -R` and `chmod -R`. The staging directory is never a destination.
- `1.deploy-keys` makes a missing key, public half and `known_hosts` in the staging folder, before its sync: the sync deletes every file the staging folder lacks. A key the landing already holds is copied into staging first, so a redeploy keeps the key the forge lists.
- The sync excludes dot-named paths, so a key lives under a non-dot path. `README.md` is excluded by every sync contract, which is how `data/<contract>/` carries a placeholder without shipping it.
- The git ssh command is set only when the private key `deploy-keys/$MDCI_ACCOUNT` exists. `known_hosts` is pinned, `StrictHostKeyChecking` is on and `GlobalKnownHostsFile` is `/dev/null`: a forge absent from `known_hosts` cannot be reached.
- `3.sources` clones with that key, else with a key it generates at the ssh default path under `$MDCI_HOME/.ssh`. When a sync or pull fails it prints the public key the clones use. Before the sync each declared repository is probed with `git ls-remote` as the account. One the key cannot read yet is named in a single warning with the public key and is left out of the sync, so the tools print no error of their own for a deploy key that is still to be listed on the repository. Source prepare and pull runs only when a repository is in the workspace, because the tool refuses an empty one; with none, the step ends with a warning (or with the unreadable-repository warning that already says why). The key is a step of the human-owner, and the deploy goes on.

## Data directories are collected by the floor

- The floor declares `image-prepare:sync-source-files:**:data/<dir>:<dir>` for `os-commands`, `os-services-rc.d`, `sudoers.d`, `cron.d` and the rest. `**` matches every project in the host's index sequence, so a file placed in `data/<dir>/` is installed without a declaration here.
- `*` in the same position matches only projects that depend on the declaring project. Reading one as the other makes a file look undeclared when it is collected, or collected when it is not.
- `data/deploy-keys` is the one sync this project declares, because the floor has no such contract. It uses `**` so a dependent project supplying its own `data/deploy-keys/` merges into the same landing directory.

## Settings: two writers

- A key some `--owner-setup-<domain>` declares is written by that domain, one call per domain, values on stdin: `9.team-data` carries Slack and storage, `7.spawn` the spawn service `MDCI_SPAWN_CLI_SERVICE` selects.
- Every other key is written by `5.team-config` through `--agents-config-option <scope> --upsert-from-stdin <KEY>`: the team keys into `magic-team`, each per-member key into that member's scope. An undeclared value writes nothing, because the upsert refuses empty input.
- A member value is `MDCI_<MEMBER>_<KEY>` (dashes as underscores), else the flat `MDCI_<KEY>`; the Slack bot token and workspace domain have no flat form. A member name holds lower case letters, digits and dashes only, because it reaches `eval`.
- `AgentsToolsOwnerSetupOptionSpec` in the agents package is the single definition of every key a domain may declare; the engine refuses a name no domain declared.
- Scopes are not interchangeable. The Slack tokens and channel ids and `TEAM_DATA_GIT_REMOTE` are the team's own and live in `magic-team`; `SLACK_USER_TOKEN`, the `EMAIL_*`, `TRELLO_*` and `GOOGLE_*` keys and `TEAM_DATA_DIRECTORY` are a member's own. A value in the wrong scope is stored and never read.
- `SLACK_WORKSPACE` and `TEAM_ID` are not declared here: they are resolved from a token and persisted by the tooling.
- Every `--owner-setup-*` value is written to `$MMDAPP/.local/.agents/<scope>.agent.env`. Settings do not live in the team-data checkout.
- The sub-operation `--apply` stays last on an `--owner-setup-*` call; a flag after it is an error.
- `--agents-config-option <member> --select <key>` does not fall back to `magic-team`, and a wrong scope and an unset key both return the empty string.

### Team data

- `TEAM_DATA_DIRECTORY` unset is the normal case: the tooling uses `$MMDAPP/.local/agents/team-data-root`. A project that defines `MDCI_TEAM_DATA_DIRECTORY` overrides it; this project declares no default for it.
- `9.team-data` resolves the directory (the variable, relative values against the workspace root, else the tooling default), creates it as the account, and calls `--owner-setup-storage` with `--team-data-directory` only when the variable is set and `--team-data-git-remote` only when `MDCI_TEAM_DATA_GIT_REMOTE` is set. The storage domain accepts a call with neither.
- The installer never clones team data. The tool obtains the checkout, and the main loop maintains and pulls it.

## `OS_PACKAGES`

- Declaring `image-install:context-variable:OS_PACKAGES:insert:<pkg>` puts the name in the installer environment and nothing else. `0.prepare` calls `myx.common lib/installEnsurePackage $OS_PACKAGES` whenever it is non-empty; the call is idempotent.
- `OS_PACKAGES` is emitted with ANSI-C quoting (`$'...'`), which FreeBSD `/bin/sh` supports.
- An entry is a utility name: `installEnsurePackage` skips it when `command -v` finds it, else maps it through `package-name-map.<uname>.txt`, falling back to the name itself.
- `python3` is declared here and only here. `unzip` is not declared: `workspace-install.sh` falls back to `bsdtar`.

## The workspace bootstrap is captured, never piped

- `2.install` and `4.agents` each fetch the workspace installer into a variable, then run `bash -c "$var" -- --force --git-clone --config-stdin` as the account, one with `source exec true` on its stdin and the other with `agents install tooling`. A pipeline `fetch | sh` reports the status of its last element, so a failed download would install nothing and report success; the assignment is what `set -e` sees, and an empty capture stops the fragment.
- An `agents exec` line in an installer config is piped into `DistroAgentsConsole.sh`, which is the model harness on a rig, so each such line starts a paid session. Any agents line of three or more fields installs the agents tooling, and only an `exec` line runs, so the configs use `agents install tooling`.
- It is bash, not `sh`: the installer begins `set -euo pipefail`, which FreeBSD `sh` rejects, and capturing the body discards its shebang.
- `--` is not removable: it becomes `$0`, which puts `--force` at `$1`. `env` carries `TGT_APP_PATH` through `sudo`.
- A process substitution `<( )` is not used: stock FreeBSD devfs offers only `/dev/fd/0,1,2` and `fdescfs` is not mounted.

## The github rewrite is narrow

- Every `myx.distro` subsystem clones over `git@github.com:`. `0.prepare` rewrites `git@github.com:myx/` and `git@github.com:myx-distro-libs/` to https in the account's global git config, run from `/` so a global write never walks into a checkout.
- It is not a blanket `git@github.com:` rewrite: the team-data remote is private and reached with the deploy key, and a blanket rewrite would turn a missing key into an anonymous https refusal.

## The home and the workspace

- The home keeps `.ssh`, `deploy-keys`, `.gitconfig`, `.claude.json`, the user `.claude` (`settings.json` of the permissions op, skills links, projects, credentials), `.copilot`, `.agents` (machine registries and user skills links), `.vscode/extensions`, the shell files, `.daemon.pid` and `.daemon.progress`, and the vendor `.local/bin`, `.local/share` and `.local/state`.
- `workspace.mdci` holds the consoles, `source`, the project `.claude` (`settings.json` with the hooks, `hooks`, `rules`, the copilot fragment), `.mcp.json`, `.vscode` without `extensions`, the code-workspace file, and its own `.local`: the tooling, the agents data, the settings stores, scratch and caches.
- `6.workspace` seeds the user settings file in the home, which the permissions op fills; the restrictions op writes the project settings in the workspace, so the home holds no hooks of a workspace.
- The workspace has three consoles: `DistroLocalConsole.sh`, which every workspace has, and `DistroSourceConsole.sh` and `DistroAgentsConsole.sh` of the two subsystems `2.install` asks for.
- The workspace is shared by the account group. `installUser` leaves the home at mode `700`; `0.prepare` adds `g+x`, so a member passes through the home to `workspace.mdci` and cannot list the home, and `8.ownership` sets `ug=rwX` on the whole workspace. A session of the account or of a member runs with umask `002`, which the shell setup of `myx.common` sets.

## A console session in each screen window

- `0.prepare` calls `myx.common setup/server`, which installs `screen`, and `myx.common setup/client` for root, for the account and for each `USER_LIST` user. `setup/client` writes the profile lines of `myx.common` and a `.screenrc` in which every screen window runs a login shell.
- The account and each `USER_LIST` user also get the console line, in `.bash_profile` only: `USER_LIST` is the array the account projects of the host fill, one `ensure` per user. Root gets the shell setup and no console line.
- `mdci-console` gives a console session on demand to root and to the members of the account group, who are the `USER_LIST` users. It refuses everyone else.
- For root it runs `sudo -u <account> -H -i bash -l`, so root gets the session of the account. `lib/installUser` gives the account the shell `/bin/sh`, whose `.profile` has no console line, so the command names a login bash, which reads `.bash_profile`. `sudo -i` keeps `TERM` and drops `SSH_CONNECTION`, and the login line starts screen only over ssh and outside screen, so no second screen starts.
- For a member it starts `DistroSourceConsole.sh` of `workspace.mdci` as that member, with `MMDAPP` set: the console the profile line of the member starts. No sudo rule lets the account group act as the account, and this machine ships no `data/sudoers.d`.
- The login line of `setup/console` in `.bash_profile` starts screen when the login comes over ssh outside screen. A screen window is a login shell again: it reads the same profile, skips the screen start, and goes on to the lines below it.
- The console line starts `DistroSourceConsole.sh` of `workspace.mdci`, and it is the last line of the profile, below that login line. So a login starts screen first, and the console starts in each screen window. A console line above the login line would start the console before screen, or instead of it.
- `0.prepare` holds that order on every deploy. `lib/replaceLine` removes the line it matches and appends the new one, so every writer moves its own line to the end, and `0.prepare` writes the console line after `setup/client` in the same pass.
- The line sets `MMDAPP` to `workspace.mdci` before it sources the console. A console sourced by a login shell takes its folder from `$0`, which is the name of the shell, and ends up in the home; no login exports `MMDAPP`. The `/etc/profile` export is replaced with a `# removed by mdci-setup` marker, so every other tool takes its workspace from its own location.
- The line holds no dollar sign. `sudo -s` escapes every other special character and leaves `$` for its own shell, which would expand it during the deploy.
- A `.profile` console line is replaced with the `# removed by mdci-setup` marker, not deleted, so a host that has it loses it on the next deploy.
- Membership of the account group is for the `USER_LIST` users only.

## The daemon

- `mdcid` runs the loop under `daemon(8)` through `rc.subr`. `mdcid_user` and `mdcid_group` come from `rc.conf`; `10.daemon` sets them with `sysrc`. `rc.subr` starts the whole command as that account; there is no `daemon -u`.
- The workspace, its chdir, the command and `MMDAPP` are set after `load_rc_config` from the path `/usr/local/mdci/workspace.mdci`, so no `rc.conf` value moves them. `mdci-main-loop-once`, `mdci-settings-apply` and `mdci-update` find the workspace the same way.
- `command_args` is `-P <pidfile> -r -f -S -T mdci`, then `DistroAgentsTools.fn.sh --intern-main-loop --run`. `-S -T mdci` sends the loop output to syslog under the tag `mdci`.
- `daemon -r` is crash-only by intent: the loop owns its backoff in-process, 29 seconds doubling to a 1200-second ceiling, and never exits between iterations, so a longer restart delay here would race it. The two delay keys are not in the option catalogue; they change with `--agents-config-option magic-coordinator --upsert`.
- The pidfile and the progress flag live in the service home. `start_precmd` touches both on every start, chowns them to `mdcid_user` and sets 644; a start resets the flag age. The `;`-separated chain reports only its last command's status.
- The script exports `HOME`, `PATH`, `MMDAPP` and `MDAT_MAIN_LOOP_PROGRESS_FILE` itself.
- `mdci-daemon-enable` runs `sysrc mdcid_enable=YES`, `service mdcid start`, then `monit monitor` for `mdcid` and `mdcid-progress`; a failed start ends it before monit is told to watch anything. `mdci-daemon-disable` unmonitors both, then `sysrc mdcid_enable=NO`, then `service mdcid onestop`; a failed unmonitor does not block the stop.
- Monit's `check process mdcid` restarts the daemon whenever it is down, so a plain `service mdcid stop` is undone at the next cycle. Stop with `mdci-daemon-disable`, start with `mdci-daemon-enable`.
- `monit unmonitor` and `monit monitor` reach the running monit through its HTTP interface, and `/usr/local/etc/monitrc`, written by `myx.common install/monit`, has no `set httpd` line. So `monitrc-mdci.conf` opens one: `set httpd unixsocket /var/run/monit.sock`, root-owned, mode 700, no TCP port, and one `allow mdci:mdcimonitcli`. The `allow` line is not optional: monit 6.0.0, the FreeBSD port version, logs "Monit httpd not started since no connections are allowed" and creates no socket without one, and its CLI needs one cleartext `user:password` to connect. The credential is not a secret and guards nothing: the root-only socket is the access control. `monit -t` passes without the `allow`, so it proves syntax only, never that the socket is up. Without the socket every monit call from the two commands fails, `mdci-daemon-disable` still stops the daemon, and monit restarts it at every cycle. The socket is read from the included file by the CLI as well; that is from the monit manual, not measured on a rig.
- `mdci-daemon-disable` says a failed `monit unmonitor` on stderr, one `WARNING` line per check, and still runs the stop. It does not change its exit status.
- While `mdcid` is disabled `slackServiceAlert.sh` exits 1 and sends nothing, so a monit that keeps restarting a disabled daemon raises no alert. The silence is that script's own rule, not a fault in monit.
- Monit keeps the unmonitored state across its own restart through its state file; not measured on a rig. A deploy that adds the socket restarts monit with the check still monitored on a host where the earlier unmonitor failed, so one `mdci-daemon-disable` run after that deploy is what makes the state stick.
- `mdci-main-loop-once` is a work command, not a check: one iteration, its status returned, delegable through `sudoers.d` and invocable by monit. `mdci-update` upgrades the installed tooling as the rig account: `DistroLocalTools.fn.sh --upgrade-installed-tools`, a clone-or-pull of the toolsets to their latest `master`, not a reinstall of the host, written only under the workspace `.local`. It needs no sudo rule: the account runs the tool directly (a `sudo -u` to itself would need a rule that nothing installs), root is run as the account, and anyone else is refused. It starts the tool without `MMDAPP` and `MDLT_ORIGIN`, so a console's variables cannot move it from the rig workspace.

### `HOME` and `PATH`

- `service(8)` sets `HOME=/` and a `PATH` without `/usr/local/bin`, at boot and from an interactive root shell alike. The rig needs both.
- A CLI domain's `--owner-setup-*` writes the workspace integrations under `$HOME`. Every install-side call that writes into the rig home runs `sudo -u "$MDCI_ACCOUNT" -H`, and `mdcid` exports the home itself.
- A hand-run `--intern-main-loop --one` over ssh inherits the caller's `HOME` and can succeed while the daemon cannot start. Monit starts the daemon through `service(8)`, in the environment the daemon gets.

## How the rig is verified

- `service mdcid status` reports the supervisor and passes while the loop crash-loops. `10.daemon` runs it after a restart, as a warning only; a stored disabled state skips the restart and this check alike.
- The monit progress check is the check that reads work done. `--intern-main-loop --run` touches `$MDAT_MAIN_LOOP_PROGRESS_FILE` after each iteration whose spawn succeeded; `--one` never touches it. `check program mdcid-progress` runs `mdci-daemon-progress`, which exits 0 when `mdcid` is not enabled and fails when the flag is missing or older than 70 minutes. On failure monit runs `slackServiceAlert.sh mdcid`, repeating every 240 cycles; it restarts nothing.
- 70 minutes is the loop backoff: each failed pass doubles the delay from 29 s toward 1200 s, and a flag older than the whole backoff means the loop failed through all of it, or a pass hung.
- Whatever touches a liveness flag is the thing that did the work, not a wrapper around it; the action on a stale flag never restarts the loop, since `if ... then exec` fires every cycle the condition holds and would pin the backoff at its floor.
- The flag lives beside the pidfile in the service home: not `/tmp`, which FreeBSD clears at boot, and not `.local/temp`, which is scratch.
- A permanent misconfiguration does not show as a crash: the rig starts, reports ready, fails every iteration and goes quiet at the ceiling. Process liveness reads that as healthy; the progress check reads it as stale.

## `set -e` and AND-OR lists

- The rule, and the wrong short form of it, are in `../setup.machine-freebsd/MAGIC.md`.

## The generator

- Each fragment is wrapped `( set -e ; eval "$( cat << 'BLK' ... )" )`, the status is captured on the next line and tested, so a failing fragment stops the deploy. The capture line stays directly against the subshell: an echo between them changes what `$?` reports.
- **Check a generated installer with `dash -n` on the installer for the wrapping, and `dash -n` on each fragment file for its contents.** Neither substitutes for the other: the heredoc body is literal to the installer parse, and `bash -n` reports false failures on an odd apostrophe count.
- Check the form by capturing the status and testing it, not by `sh -n file || echo bad`.
- **`--project` takes the full project path.** A bare name half-resolves into a complete-looking installer with no context variables and the generator still returns 0.
- **Judge a generation by stderr, not by exit status.** `--print-script` returns 0 when a declared fragment file is missing and emits an installer with it absent.
- **The `Deploy` console generates from the cache, not from the files just edited.** `Deploy InstallPrepareScript` resolves fragments from `.local/source-cache/sources/`; the fragment header lines in the generated file name that path, which is the only visible tell. The same cache feeds the file sync, so a new `data/` file is not collected until the cache is refreshed. `Source BuildCachedFromSource` refreshes it; `Source CleanSourceToCached` alone only empties it.
- Generate from live source when checking:

  ```
  export MDSC_NO_INDEX=--no-index
  export MDSC_SOURCE="$MMDAPP/source"
  DistroSystemContext --distro-from-source
  Require ListProjectSequence ; Require InstallPrepareScript
  Distro InstallPrepareScript --project <full/project/path> --print-script
  ```

- A success status can describe a different operation than the one the caller invoked: a pipeline's last element, a wrapper that returns its logger's status, an untested subshell, a cache read reported as a source read. Ask what the mechanism did: which byte it returned, which file it read, which stage the status came from.

## Checks

- The package check lives in `sh-test/` of this project and is not shipped to hosts. It runs the fragments offline against stub commands, under `/bin/sh` and `dash`; FreeBSD `ash`, a real `sudo`, `rc.subr` and monit are out of its reach.
- The check holds no tenant string. The full-installer row takes its project path from `RIG_MDCI_INSTANCE_PROJECT`, and is skipped when it is unset.
- The page of the Hub has its makers and its browser tests in `web.magic-hub.source`, beside the page and outside it. A rig serves `web.magic-hub` whole, so nothing that is not served stands there.
  - `make-chrome.py` writes the icons and the language files of `web.magic-hub`. A text of the page is changed in `lang/<language>.list`, in every language, never in `portal-lang-*.css`.
  - A new language takes its own `lang/<language>.list`, its name in itself in `LANG_LABELS` of `portal.js`, its `status-words` in `index.html` and `page-unknown.html` with a `words-<language>.css`, and its row in the `$muws_words` map of nginx. The words of a question stand in `AgentsRigPortalQuestion.awk` of `myx.distro-agents`.
  - `test/run-tests.py [--cdn] [<page>...]` runs the tests in the WebKit of macOS against the page as it stands. `UNFINISHED` is not a pass.

## The accounts of the Hub come from the host's project


A person signs in to the Hub by the address of an account, and the host's project names those accounts. The four lines it declares are in `docs/hub-setup.md`, "Accounts of the infrastructure".

- `builders/image-prepare/3885-hub-accounts.sh` writes `accounts.list` at image prepare. The list is made from the project index, so it follows the groups an account stands in.
- The list only links an address to an account. A contact of the team with the Keyword `login:<account>` gives the tier. An account without such a contact signs in to nothing.
- A project file that is missing from the source cache gives an empty list with only a warning. Read the prepared `accounts.list` before a deploy that changes accounts.
- Without the `context-variable` line the Hub has no accounts, and a list of an earlier deploy is taken away.
- `MdciHubAccountsCheck` holds the builder and the install step.

## The Hub: where each part stands, and what is planned

- `docs/hub.md` is for the people who work in the Hub, and `docs/hub-setup.md` for whoever sets up a host. A new list, command or setting of the Hub changes them in the same work.
- The page is `web.magic-hub`. It draws only through the libraries `ui-mlt-library` (what is drawn and pressed) and `ui-mpa-library` (transport, session, sign-in steps, kept files). Their copies stand in the page. A copy is taken from a commit of its library and never edited here. It leaves out the guides, `library-files.txt`, `mlt-check.js` and `mpa-worker.js`, which the page does not load. The words of the library come with the stylesheet of each language, which `make-chrome.py` writes. A word of the Hub takes the place of one of the library only on the same side, `::before` or `::after`, or the page shows both. `OWN_PLACES` in `make-chrome.py` names the side, and a case of `hub-sample.test.js` finds a word that is said twice.
- The service is `web.magic-hub.service`: the start `MagicHubStart.sh`, the carriers `MagicHubService.py`, the API `MagicHubApi.py` and the lists every Hub has. It decides what a person sees. The page shows what it gets and adds no rule of its own.
- `MagicHubTool.sh` answers a command that needs the base of the tooling alone: the help, the manuals, the places, the subsystems, the builds, the tasks and the deploys. With no agents it answers the Dashboard too, with the machine and the disk. With them the Dashboard is theirs, for their list says which tier sees which panel. It uses the operations of `myx.distro-.local` and the task runner of `myx.distro-source`. An act gets its lines in the log of the workspace. The commands that need no agents are declared in `magic-hub-commands.list`, and their features in `magic-hub-features.list`, which `project.inf` names as a file of access. The start joins that list with the one of the agents. A command that stands in both has the same row in both, and `MdciHubServiceCheck` holds that. On a rig the two may differ for a while, because the agents come by a pull and the Hub by a deploy. The row of the Hub then counts, and the log names the command. It hands every other command to the agents, where they are installed.
- `MagicHubSignInOidc.sh` signs a person in by an OpenID Connect provider, and asks the agents who holds the address it proved. The browser key and the code by e-mail are programs of the agents, for they need the contacts and the mail of the team.
- The start hands the service the programs of the agents: the commands, the model and those two ways to sign in. They stand in `sh-lib/rig` of `myx.distro-agents`, with their checks. The service and its own programs need no folder of the agents, and `MdciHubServiceCheck` holds that.
- `myx.distro-agents` keeps an older copy of the service with its own start, for a host that has no deploy of this package with the service in it yet. A change of the service lands in both, and `MdciHubServiceCheck` compares them. The copy goes once every host runs this start.
- A list that one command of the service gives whole, such as the manuals and the places, takes one row in `WHOLE_LISTS` and one in `listCommands` of `portal.js`. The first reads it when it opens and with a search, and empties it on a change of the person or the role. The second shows it only to a person who may call that command.
- `MdciMuwsCheck` tries the written settings on a real nginx only where nginx is on `PATH`. Without it the check passes with fewer assertions.
- Planned: who the people are is asked of a program that any subsystem can bring, so that a host with none of the agents, deploy, source and remote tooling has a Hub. Each installed subsystem then declares its own lists and commands.
- Planned: whatever the Manager Console can show or do, the Hub can too, by the same operation. `AgentsHubConsoleParityCheck` of `myx.distro-agents` names what is missing, and its limit only goes down.

## The Hub: what it is for, and the rules of its design

Audience: whoever changes the page or its service. What each list does for a person stands in `docs/hub.md`.

**The intent**

- The Hub is a workstation for each role. It shows what the person can act on, with the facts they need to act.
- The Hub and the Manager Console show the same facts and offer the same acts. A piece is done when both have it.
- It is never less than the floors it was measured on: the Manager Console, the older browser apps, and the field kinds of the ae3 layouts. A floor is no plan, and doing better is wanted.
- It works on a phone as an app does, and in a wide window as a desk does.

**Who decides**

- The service sends a person only what their tier, role and features allow. The page hides nothing by a rule of its own.
- A request is sent now or refused now. The page queues no act for later.
- A person acts under their own name. No secret reaches the page, a log or an address.
- A person acts in one role and sees what that role holds, never the sum of all their roles. The page draws the list of roles as the service sends it, and `allNode` marks one held for several products.
- The top bar holds the mark, the name and the search. The role stands in the pane alone, so that a narrow bar keeps its room for the search.
- Every setting of the look has a value of the Hub itself, so a host with none, or with some, still gets a whole page. The mark is then the one of the Conclave, `i/hub-mark.svg` with its four pictures. It is a copy with round corners, so the page needs nothing of the agents package. `make-icons.py` draws the pictures again, with `#12162B` as the colour.
- What a person sees belongs to one person, one role and one screen. An answer that arrives after a change of any of them is dropped.
- The lists kept for work without a connection leave the device at sign-out.

**Everything has an ID and can be replaced by it**

- Buttons, dialogs, states, fields, forms and blocks are entries of a record, each under its ID. A later entry of the same ID takes the place of the earlier one.
- The calls are `addButtons`, `addFieldKinds`, `addForms`, `addBlockKinds`, and `addDialogs` and `addStates` of the plane.
- The set of buttons is closed. Each has one icon and one word, the same on every screen. A server names a button by its ID and never sends its text.

**Moving about**

- Nothing leads the person away from the Hub. `Open` stands only where the Hub has a view of the thing, and any other web address has `Open in a new tab`.
- The box with an address to copy opens only where the browser refused a tab.
- `Back` goes through the steps of the browser's history, and an open box is one of those steps.
- Typed text is never lost without a question.
- A site opens in a window of the Hub only where `MDCI_MUWS_FRAMES` names it. The page reads the names from its own content policy (`FRAME_SITES` in `portal.js`).
- The last five windows used keep their site in the page (`HELD_FRAMES`), because each site holds memory of its own. An older one stays in the menu and loads its site anew.
- The last ten screens of a trail of links stay in the page (`TRAIL_LENGTH` of the library `mpa261`). `Back` puts an older one there again, with what was typed.

**Look**

- Three layers stand apart: what is drawn (the library), the look (`mlt261-styles`), and the organisation (the settings `MDCI_MUWS_*` and what the owner saves for everyone).
- A person's own choices stay in their browser and win over the common look.
- The menus stand from the nearest thing to the widest: the open window, the item picked, its workspace, the index, the rig, the account, and last the menu Interface.
- The title of the menu Interface is signs and no word (`LANGUAGE_SIGNS` in `make-chrome.py`), so a person finds it in a language they do not read. A reader of the screen says its word.
- A folder of the machine is shown only on the page of a place. The Dashboard and the lists hold none. On the Dashboard a number is drawn as a figure, and a fact in words as a line of its own size.
- The menu Interface is `interfaceMenu` of the library: language, look, side of the menu and size of the text. The Hub gives it what is set for everyone, and adds Install, the tools for finding a fault and the reset.
- After another language is chosen, `drawAll` draws the lists again, and a chart in its own view asks for its figures again. The words follow by the sheet alone. The library writes the times of every open document again. The numbers of one follow when it is opened again.
- The setup of the Hub says `left` and `right` for the side, and the library `start` and `end`. `SIDE_NAMES` in `portal.js` translates, also for a side that a browser kept under the older words.
- `applyLook` gives a look its colours of the organisation, on the look set for everyone alone. A setup that changes only the colours runs it again, because the library applies only what differs.
- A stylesheet that does not come never stops the start. The page keeps the sheet it has.
- The `id` of the manifest stays `/` for good, because it is the identity of an installed app.

**Figures of the rig**

- `panels.js` turns what the command `dashboard-read` gives into panels. Where the page has no word for a panel or a figure, it shows the English label of the service. So a new figure needs no change of the page.
- A word stands in `lang/<language>.list` as `panel-<name>` or `figure-<panel>-<name>`, and its name in `WORDED_FIGURES`.
- The figures are read when the Dashboard opens, and every half a minute while it is on screen. A hidden page reads nothing. A board that is being arranged is left alone.
- A panel whose figures are the same is not drawn again.
- A panel with the field `chart` is drawn by the block `chart` of the library. The service gives the figures, the days and the names. `panels.js` adds the label, the id and `isFixed`, so a panel has no buttons that change its form.
- `openChart` in `portal.js` shows a chart in its own view, with the controls of the library. The service says with `askFields` what may be asked, and the page only draws it. The address `#chart:` holds the chart and the settings. It goes when the view closes. A changed setting asks the service anew, and the last figures stay until the answer comes.
- The chart on the Dashboard and the one in its own view have different ids. So a member that a person hides in the view still stands on the Dashboard, which has no button to bring it back.
- A level is told by words and a picture, never by its colour alone.
- The order and the hidden panels stay in the browser as `portal.panels`.
- A figure with the field `limit` is drawn by the block `gauges`, above the other figures of its panel. Its share is counted from the value and the limit, so a load past its limit says more than 100 percent.
- The panel `top-sessions` is drawn by the block `ranked`. Its figures `top-<n>` are the rows, and `rest` with `rest-sessions` is what the block shows as The Rest.
- The states of the board stay plain figures. The block `parts` folds a part below one twenty-fifth of the whole into The Rest, so the few items that run or are blocked would vanish.
- Planned: charts of other figures over time, a comparison with the time before, and a chart of a person's own choice on the Dashboard.

**Deploy pages**

- A value of a setting is never shown, only its name and what is done with it.
- A start carries the digest of the plan that was read. Where the plan changed since, nothing starts.
- The page names what changed since the last deploy from here, the files that were not taken in yet, and those not committed. A list folds after its fifth row.
- Where a host has no ssh key, no start is offered. The service tells the folder of a key only where the key is missing.
- `Check now` asks each host of the project by ssh and runs nothing there. A host with no answer is unknown, and is never shown as well. The check keeps its answer, so every screen shows when a host was asked and when it last answered. No host is asked by itself.
- The hosts come with the list of deploys, in one read. The first screen shows those that gave no answer to their last check. `check-hosts` asks at most four hosts at once.
- A deploy counts as done only with exit 0 and with no `⛔ ERROR:` line in its output.
- Where the newest deploy failed, the page of the project begins with each host that did not take it, the step and the reason. The service reads them from the end of the output, and only for the newest deploy.
- The first screen shows the projects whose last deploy from here failed. It asks for the list of deploys each time it opens. The group is gone once a later deploy went well.
- The start and the end stand on record under the name of the person.
- The routing is a list of its own. What an apply takes off the router stands first on the page, and by name in the box that asks for the typed name. A router with no apply from here says so, and shows no count.
- A press on an alarm whose panel the person hid asks first, then brings the panel back to its place.

**Known limits**

- The Hub has not been tried on a real phone, or with a real site in a window.
