# setup.machine-mdci

The `mdci` team work-server machine for FreeBSD. It gives the host one main workspace, the installed `myx.distro-agents` (the magic-team), and `mdcid`, a daemon that runs the unattended main loop. The workspace holds the sources the host's own project names, and none by default.

The account home (`MDCI_HOME`, `/usr/local/mdci`) is the account home only: keys, credentials, user settings, machine registries. The main workspace is `$MDCI_HOME/workspace.mdci`, found at that path. The home itself is never a workspace.

Maintainer notes: `MAGIC.md`.

## Requires

- `standard/setup.machine-freebsd` — the FreeBSD floor.
- `standard/setup.feature-myx.common` — `setup.feature-myx.common`, which installs `myx.common`.
- `standard/setup.feature-monit` — monit, which watches `mdcid`.

## What it installs and configures

Install steps, in this order (`host/install/common-mdci.<n>.<step>.txt`):

| # | step | does |
|---|---|---|
| 0 | `prepare` | packages (`git`, `python3`), `myx.common setup/server`, the shell setup of root, the `MDCI_ACCOUNT` account, the `workspace.mdci` folder, no `MMDAPP` export in `/etc/profile`, the shell setup and the console line of the account and each `USER_LIST` user, the authorised key, group passage through the home, the github https rewrite |
| 1 | `deploy-keys` | moves the deploy key to `$MDCI_HOME/deploy-keys` and sets the git ssh command |
| 2 | `install` | runs the workspace installer when the source console is missing |
| 3 | `sources` | registers source roots, syncs repositories, pulls the registry of each cloned seed repository, prepares and pulls |
| 4 | `agents` | runs the workspace installer again with the config line `agents install tooling`, adding the agents tooling to the existing workspace when it is missing |
| 5 | `team-config` | writes team and member settings; a plus in the author name and the worktime is written as a space |
| 6 | `workspace` | seeds claude settings, installs workspace integrations and restrictions |
| 7 | `spawn` | sets up the spawn credential for `MDCI_SPAWN_CLI_SERVICE` |
| 8 | `ownership` | ownership of the home, the group-shared mode of the workspace |
| 9 | `team-data` | team data storage, Slack |
| 10 | `daemon` | sets `mdcid_user`/`mdcid_group`; enables and starts `mdcid` where no enable state exists yet, else leaves the enable state as it is and restarts `mdcid` unless it was disabled |
| 11 | `workspaces` | installs each `MDCI_EXTRA_WORKSPACES` entry as a workspace at `Workspaces/<name>` in the account home: the workspace installer pulls its seed repository, with no agents tooling, then the installer the seed carries, `sh-scripts/<name>.workspace-install.sh`, sets its roots, its toolsets and its repositories |
| 12 | `muws` | the Hub of a team rig, only where `MDCI_MUWS_DOMAIN` is set: the service `muwsd`, its monit watch, its Google settings, and nginx in front of it |

Deployed files:

- `data/os-services-rc.d/mdcid` — the rc.d script of the daemon.
- `data/os-commands/mdci-*` — commands in `/usr/local/sbin` (see below).
- `data/monit/monitrc-mdci.conf` — the root-only monit control socket, which `mdci-daemon-enable` and `mdci-daemon-disable` need, and monit checks `mdcid` and `mdcid-progress`; `slackServiceAlert.sh` sends the alerts.
- `data/deploy-keys/` — the landing place for the deploy key. See `data/deploy-keys/README.md`.

A missing optional value is a `🙋 WARNING: mdci:<step>: …` and the deploy goes on. A deploy stops only where the services cannot be installed.

## Inputs

Defaults declared here (override with `define:`):

| variable | default |
|---|---|
| `MDCI_HOME` | `/usr/local/mdci` |
| `MDCI_ACCOUNT` | `mdci` |
| `MDCI_ACCOUNT_UID` | `181` |
| `MDCI_SPAWN_CLI_SERVICE` | `scaleway` (also `claude`, `copilot`) |
| `MDCI_EMAIL_IMAP_HOST` | `imap.gmail.com` |
| `MDCI_EMAIL_SMTP_HOST` | `smtp.gmail.com` |
| `MDCI_EMAIL_SMTP_PORT` | `587` |
| `MDCI_MUWS_ETC` | `/usr/local/etc` |
| `MDCI_MUWS_PAGE_ROOT` | `/usr/local/www/muws` |

Required, with no default:

- `MDCI_PKEY` — the ssh public key authorised for the account.

Optional:

- Sources: `MDCI_SOURCE_ROOTS` (space separated), `MDCI_SOURCE_REPOS` (`project,url` entries).
- Further workspaces: `MDCI_EXTRA_WORKSPACES`, entries `util.repository-<namespace>,<seed-url>[,<branch>[,<roots>]]`. The branch defaults to `main`, and the roots are joined by a plus. Each is installed at `Workspaces/<name>` in the account home. It keeps no team data.
- Team data: `MDCI_TEAM_DATA_GIT_REMOTE`, `MDCI_TEAM_DATA_BRANCH`, `MDCI_TEAM_DATA_DIRECTORY`, and the author of its commits, `MDCI_TEAM_DATA_GIT_USER_NAME` and `MDCI_TEAM_DATA_GIT_USER_EMAIL`.
- Slack: `MDCI_SLACK_CHANNEL_MAGIC_TEAM` and `MDCI_SLACK_CHANNEL_HUMAN_OWNER` (both needed for the Slack setup), `MDCI_SLACK_CHANNEL_EVENT_TRACK`, `MDCI_SLACK_CHANNEL_EVENT_ALERT`, `MDCI_SLACK_APP_TOKEN`, `MDCI_SLACK_BOT_TOKEN`, `MDCI_SLACK_WORKSPACE_DOMAIN`.
- Spawn credentials: `MDCI_SCALEWAY_DEEPSEEK`, `MDCI_SCALEWAY_GEMMA` (scaleway); `MDCI_ANTHROPIC_API_KEY`, `MDCI_CLAUDE_CODE_OAUTH_TOKEN` (claude); `MDCI_COPILOT_GITHUB_TOKEN` (copilot). `MDCI_XAI_API_KEY` is stored for the team; no `MDCI_SPAWN_CLI_SERVICE` value selects it.
- Confluence: `MDCI_CONFLUENCE_SPACE`, the key of the team space.
- Members: `MDCI_TEAM_MEMBERS` (names: lower case letters, digits, dashes). Each member key is read from `MDCI_<MEMBER>_<KEY>` (dashes as underscores), else from the flat `MDCI_<KEY>`. Keys: `SLACK_USER_TOKEN`, `SLACK_BOT_TOKEN`, `SLACK_WORKSPACE_DOMAIN`, `EMAIL_IMAP_HOST`, `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_USER`, `EMAIL_APP_PASSWORD`, `TRELLO_KEY`, `TRELLO_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `CONFLUENCE_SITE`, `CONFLUENCE_USER`, `CONFLUENCE_API_TOKEN`. The two Slack bot keys have no flat form. The `human-owner` scope takes its one setting from `MDCI_HUMAN_OWNER_EMAIL_USER`.
- The Hub: `MDCI_MUWS_DOMAIN`, its public host name, and `MDCI_MUWS_MODE`:
  - `front`: TLS ends on a gateway, and nginx answers plain HTTP on `MDCI_MUWS_HTTP_PORT` (`24080`). `MDCI_MUWS_TRUSTED_PROXIES` names the addresses whose `X-Forwarded-For` counts, joined by commas. With none, the header is not trusted. Every request is sent to HTTPS, a direct connection included, unless a trusted address says `X-Forwarded-Proto: https`. With no address named, that header alone decides.
  - `standalone`: nginx answers on ports 80 and 443 with a Let’s Encrypt certificate of its own, renewed daily. It needs port 80 open to the internet. The notices of the certificate go to the mail address of `magic-coordinator`, else to `MDCI_EMAIL_USER`. `MDCI_MUWS_ACME_EMAIL` names another.
  - `MDCI_MUWS_SETUP` is the first setup of the Hub, one JSON object. Keep it as a file of the instance project, and take it with `MDCI_MUWS_SETUP:import:<project>:data/muws-setup.json`. A later deploy replaces the setup it gave, and leaves one that was saved on the rig. A key the Hub does not know changes nothing, so a new setting needs no change of this package. The keys today, each optional:
    - `look`: `baseline`, `soft`, `simple`, `desktop` or `boring`. `closedLooks`: a list of the looks that are not offered.
    - `side`: the side of the menu, `left` or `right`.
    - `colourBack`, `colourFront`, `colourPane`, `colourInk`: the background, the front, the menu and the text, as `#rrggbb`. They hold on the default look alone. A person who takes another look sees it in its own colours, with the name, the logo, the font and the line at the foot of the organisation.
    - `footLine`: a line at the foot of the screen.
    - `privacyLink`, `contactLink`: what the account menu opens for the privacy policy and for a contact, an `https://` or `mailto:` address. An entry with no address is not shown.
    - `isDemoOffered`: `true` offers a look round as a guest on the sign-in page. It shows made-up records alone, and nothing of the rig.
    - `logo` and `font`: a file as a `data:` address. `isLogoTinted`: `true` gives the logo the colour of the text.
  - Google sign-in takes `MDCI_MUWS_GOOGLE_CLIENT_ID` and `MDCI_MUWS_GOOGLE_CLIENT_SECRET`, the web client the services of the team share. The client must accept the return address `https://<domain>/sign-in-return`. With no client, Google is not offered.
  - Keycloak sign-in is optional and takes three settings together: `MDCI_MUWS_KEYCLOAK_ISSUER`, the address of the realm such as `https://<host>/realms/<realm>`, `MDCI_MUWS_KEYCLOAK_CLIENT_ID` and `MDCI_MUWS_KEYCLOAK_CLIENT_SECRET`. The client must accept the same return address. The realm must have the mail address of the person verified.
  - Sign-in by a code sent by e-mail needs no setting of its own. The codes go from the mail account in the settings of `magic-coordinator`, which the `team-config` step writes. A code goes only to an address that a contact of the rig holds. Where the settings hold no address or no password, codes are not offered. A changed account counts from the next start of `muwsd`.
  - The accounts of the infrastructure may sign in by the addresses they declare, with no second list of them. A proved address that no contact of the rig holds is looked for among the accounts the host names. Its person is the one contact with the keyword `login:<username>`, `<username>` as in `mdci-account:username`, and it has the tier of that contact. With no such contact, or with two, the sign-in is refused. A host names its accounts with four lines:
    - `image-prepare:hub-accounts:accounts/<name>` in `Declares`, repeated for more names. The accounts behind the name are taken, groups followed, each with its `mdci-account:email` and every `mdci-account:email-alias`. The accounts get nothing else on the host.
    - `image-prepare:sync-export-files:<project path>:hub-accounts` in `Provides`.
    - `image-install:deploy-sync-files:hub-accounts:/usr/local/mdci-files/hub-accounts` in `Provides`.
    - `image-install:context-variable:MDCI_MUWS_ACCOUNTS:define:/usr/local/mdci-files/hub-accounts` in `Provides`. Without this one the Hub has no accounts, and a list of an earlier deploy is taken away.
  - The page is the folder `web.magic-hub` of this package. A host takes it with a variable of the prepare stage, which names the project and its folder: `image-prepare:context-variable:MDCI_MUWS_PAGE:define:myx/mdci-packages-myx/setup.machine-mdci/web.magic-hub`. Without that variable no file of the page leaves the workspace, and the host gets an empty `/usr/local/www/muws`. The value may name a folder of another project.
  - The pages and the manifest are templates. Prepare writes the values of the host over the example names in them, and prints an error where one is left:
    - `image-prepare:context-variable:MDCI_MUWS_DOMAIN:define:<host name>` goes over `magic.example.org`. It is needed, and is the same name as the one of the install stage.
    - `image-prepare:context-variable:MDCI_MUWS_CDN:define:https://<cdn>/<folder>/` goes over `https://static.example.org/magic-hub/`. It is optional. With it a browser takes only the pages and the manifest from the host, and every script, style and icon from that folder. The host keeps a copy of all files. The CDN must hold the same files, and answer with `Access-Control-Allow-Origin`. Without it the files of the host are used.
  - `image-prepare:context-variable:MDCI_MUWS_FONT:define:<project>/<folder>/<font file>` gives the Hub a font, served by the host. It is optional. The whole folder, a licence in it included, is served as `font/`, so it holds nothing else. A font saved in the setup of the Hub wins over it.
  - `image-prepare:context-variable:MDCI_MUWS_NAME:define:<name>` goes over `Magic Hub` in the two pages and the manifest. It is optional. A name longer than 40 characters, or one with `| & < > " ' \` or a line break, is refused. A value in `project.inf` holds no spaces, so a name with spaces comes from a file: `image-prepare:context-variable:MDCI_MUWS_NAME:import:<project>:<path>`.
  - `image-prepare:context-variable:MDCI_MUWS_MARK:define:<project>/<folder>/<file>.svg` goes over `i/hub-mark.svg`, the mark of the Hub. It is optional. A name that does not end in `.svg`, or no such file, is refused.
  - `image-prepare:context-variable:MDCI_MUWS_FRAMES:define:https://<site>[:<port>][,https://<site>…]` names the sites whose pages open in a window of the Hub, which can be minimised. It is optional. A page of any other site opens in a tab beside the Hub. The site itself must also allow the Hub to frame it. The host of the Hub and a path are refused.
  - `image-prepare:context-variable:MDCI_MUWS_COLOUR:define:#<rrggbb>` goes over `#737392`, the theme colour in the manifest. It is optional. Anything but `#` and six hex digits is refused.
  - `image-prepare:context-variable:MDCI_MUWS_SATURATION:define:<per cent>` is how much of its colour the default look keeps on this host, from `0` to `100`. It is optional, and `100` without it. Prepare writes the real colours into a style of the host, beside each bundled one. Texts, pictures, marks of a state and the colours of the setup stay as they are, and so do the other looks. Anything but a whole number from 0 to 100 is refused.
  - `image-prepare:context-variable:MDCI_MUWS_SHORT:define:<name>` is the name under the icon of the installed Hub. It is optional, and without it the full name serves. A name longer than 12 characters, or one with `| & < > " ' \` or a control character, is refused. A name with spaces comes from a file, as the full name does.
  - `image-prepare:context-variable:MDCI_MUWS_ABOUT:import:<project>:<path>` is the description in the manifest. It is optional. A text longer than 200 characters, or one with `| & < > " ' \` or a control character, is refused.
  - `image-prepare:context-variable:MDCI_MUWS_BACKGROUND:define:#<rrggbb>` goes over `#ffffff`, the colour while the installed Hub starts. It is optional. Anything but `#` and six hex digits is refused.
  - `image-prepare:context-variable:MDCI_MUWS_LANGUAGE:define:<language>` is the language of the manifest and of the page before its script runs. It is optional, and `en` without it. A language with no `portal-lang-<language>.css` in the page is refused.
  - The icons of the installed Hub are four PNG files beside the `.svg` of `MDCI_MUWS_MARK`, named after it: `-192.png`, `-512.png`, `-maskable.png` and `-180.png`, the last for iOS. Make them on a Mac with `python3 web.magic-hub.source/make-icons.py <mark.svg> <#rrggbb>` of this package, and keep them with the mark. A missing one is named in a warning and left out. With no `MDCI_MUWS_MARK` the Hub has its own.
  - A host changes its copy of the page with a script of its own: `image-prepare:target-patch-script:.:host/scripts/<name>.txt:web.magic-hub`. It runs in the folder of the page, after the page is pulled, with the `image-prepare` variables of the host in its environment.
  - A Hub with no page still answers its WebSocket.

    The lines of a host behind a gateway, in its `project.inf`:

    ```
    image-prepare:context-variable:MDCI_MUWS_PAGE:define:myx/mdci-packages-myx/setup.machine-mdci/web.magic-hub \
    image-prepare:context-variable:MDCI_MUWS_DOMAIN:define:rig.example.org \
    image-install:context-variable:MDCI_MUWS_DOMAIN:define:rig.example.org \
    image-install:context-variable:MDCI_MUWS_MODE:define:front \
    image-install:context-variable:MDCI_MUWS_TRUSTED_PROXIES:define:192.0.2.1 \
    image-install:context-variable:MDCI_MUWS_SETUP:import:setup.instance-rig.example.org:data/muws-setup.json \
    ```

    Its `data/muws-setup.json`:

    ```json
    {
    	"look": "soft",
    	"side": "left",
    	"closedLooks": ["boring"],
    	"footLine": "Example rig"
    }
    ```
- `USER_LIST` — the users of the host, filled by the account projects it requires. Each joins the account group and gets the console line.

Deployed files, not variables: `data/deploy-keys/mdci` (private key), `mdci.pub`, `known_hosts`. The project that requires this one may supply them. The `deploy-keys` step makes each one it does not supply.

## Commands

On the host, in `/usr/local/sbin`:

| command | does |
|---|---|
| `mdci-daemon-enable` | enables and starts `mdcid`, then tells monit to watch it |
| `mdci-daemon-disable` | stops monit watching (and warns if monit cannot be told), disables and stops `mdcid` |
| `mdci-status` | `service mdcid status` |
| `mdci-daemon-progress` | fails when the main loop made no progress in 70 minutes (used by monit) |
| `mdci-main-loop-once` | runs one main-loop iteration |
| `mdci-update` | upgrades the installed tooling (deploy, source, remote and agents toolsets, pulled to the latest `master`) in the workspace `.local`; the account runs it itself, root is run as the account, nobody else may |
| `mdci-workspace-rows <namespace> <seed>` | prints the project and url of each readable repository a workspace seed lists in its remotes list, for `DistroImageSync --execute-from-stdin-repo-list` |
| `mdci-console` | a console session of the workspace: as the account for root, as themself for a `USER_LIST` user |
| `mdci-settings-apply <domain>` | applies settings from stdin (`KEY=VALUE` lines) on a running host |
| `mdci-public-keys` | prints the public deploy key of the rig with the repositories it is meant for and whether each can be read now, the ssh host keys of the rig for `known_hosts`, and the git servers the account trusts; root runs it as the account |

Use `mdci-daemon-disable` to stop the daemon. A plain `service mdcid stop` is undone by monit.

## Git access

The account `MDCI_ACCOUNT` reaches git with the rig's own deploy key, in `$MDCI_HOME/deploy-keys`. The `deploy-keys` step provides it:

- The key is named after `MDCI_ACCOUNT`. A key held there already is kept, and so is one that the project requiring this one supplies in its `data/deploy-keys/`, as `data/deploy-keys/README.md` describes.
- With no key, the step makes an ed25519 pair with the comment `magic-team-board-<namespace>`.
- With no `known_hosts`, it pins the host keys of `github.com`, `bitbucket.org` and `ssh.bitbucket.org`.
- Every deploy prints the public key.

An operator lists the key once:

1. Deploy, and take the public key that the `deploy-keys` step prints.
2. Register it on each repository that needs it: write access on the team-data remote, read access on every private source repository.
3. Run `mdci-public-keys` on the host as root. It prints the fingerprints of the pinned git servers, and which declared repositories and team-data remote the key reads now. Check each fingerprint against the ones the server publishes.
4. Run `DeployProjectSsh` on the instance project again. The `sources` step clones what the key can now read, then prepares and pulls the registries.

Repositories under `github.com/myx/` and `github.com/myx-distro-libs/` need no key. The `prepare` step rewrites their `git@` remotes to public HTTPS.

GitHub accepts one key as a deploy key on one repository only. Where the rig needs more than one private GitHub repository, register the key on a machine user that has access to all of them. This is GitHub's rule, not checked against its current documentation here.

The `deploy-keys` step then sets, for the account:

- `core.sshCommand`: the key, that `known_hosts`, `StrictHostKeyChecking=yes` and `GlobalKnownHostsFile=/dev/null`.
- `pull.rebase false`.
- a managed block in `$MDCI_HOME/.ssh/config`, with the same key for `github.com`, `bitbucket.org` and `ssh.bitbucket.org`.

With no deploy key, the `sources` step generates `$MDCI_HOME/.ssh/id_ed25519` and prints its public key in a warning.

Team-data commits carry the author `MDCI_TEAM_DATA_GIT_USER_NAME` and `MDCI_TEAM_DATA_GIT_USER_EMAIL`. The `team-config` step writes them to the team settings, and the tooling sets them in the team-data repository before it commits.

## Sessions

- The account and each `USER_LIST` user get a console session in each new screen window: the Source console of `workspace.mdci`, started by the last line of their `.bash_profile`. That line sits below the login line of `myx.common`, which starts screen first.
- Root gets the shell setup of `myx.common` and no console line. Root types `mdci-console` to get a console session as the account.
- A `USER_LIST` user may type `mdci-console` too, and gets the same console as that user. Anyone else is refused.
- The workspace has three consoles: `DistroLocalConsole.sh`, `DistroSourceConsole.sh` and `DistroAgentsConsole.sh`.
- The `USER_LIST` users reach the workspace as members of the account group: they pass through the home without listing it, and the workspace is group read-write.

## Checks

`sh-test/MdciFragmentsCheck.test.sh` and `sh-test/MdciDaemonToggleCheck.test.sh` run offline against stub commands. They are not shipped to hosts.
