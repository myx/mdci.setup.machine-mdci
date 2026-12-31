# Set up the Hub

[Back to the README](../README.md)

For whoever sets up the Hub of a host by the host's own project. What people do in it stands in [The Hub](hub.md).

The Hub is installed where `MDCI_MUWS_DOMAIN`, its public host name, is set. The needed settings are that name in both stages, `MDCI_MUWS_MODE` and `MDCI_MUWS_PAGE`. All others are optional. A setting that begins with `image-prepare:` counts when the image of the host is prepared, and any other when it is installed.

## Name and mode

`MDCI_MUWS_MODE` is one of:

- `front`: TLS ends on a gateway, and nginx answers plain HTTP on `MDCI_MUWS_HTTP_PORT` (`24080`). `MDCI_MUWS_TRUSTED_PROXIES` names the addresses whose `X-Forwarded-For` counts, joined by commas. With none, the header is not trusted. Every request is sent to HTTPS, a direct connection included, unless a trusted address says `X-Forwarded-Proto: https`. With no address named, that header alone decides.
- `standalone`: nginx answers on ports 80 and 443 with a Let’s Encrypt certificate of its own, renewed daily. It needs port 80 open to the internet. The notices of the certificate go to the mail address of `magic-coordinator`, else to `MDCI_EMAIL_USER`. `MDCI_MUWS_ACME_EMAIL` names another.

## First setup

- `MDCI_MUWS_SETUP` is the first setup of the Hub, one JSON object. Keep it as a file of the instance project, and take it with `MDCI_MUWS_SETUP:import:<project>:data/muws-setup.json`. A later deploy replaces the setup it gave, and leaves one that was saved on the rig. A key the Hub does not know changes nothing, so a new setting needs no change of this package. The keys today, each optional:
  - `look`: `baseline`, `soft`, `simple`, `desktop` or `boring`. `closedLooks`: a list of the looks that are not offered.
  - `side`: the side of the menu, `left` or `right`.
  - `colourBack`, `colourFront`, `colourPane`, `colourInk`: the background, the front, the menu and the text, as `#rrggbb`. They hold on the default look alone. A person who takes another look sees it in its own colours, with the name, the logo, the font and the line at the foot of the organisation.
  - `footLine`: a line at the foot of the screen, on the sign-in page too, such as the copyright line of the organisation.
  - `privacyLink`, `contactLink`: what the account menu opens for the privacy policy and for a contact, an `https://` or `mailto:` address. An entry with no address is not shown. The privacy policy is also a link at the foot of the screen, so it is there before sign-in.
  - `isDemoOffered`: `true` offers a look round as a guest on the sign-in page. It shows made-up records alone, and nothing of the rig.
  - `logo` and `font`: a file as a `data:` address. `isLogoTinted`: `true` gives the logo the colour of the text.

## Sign-in

The key of the browser and a passkey need no setting. These are the other ways:

- Google sign-in takes `MDCI_MUWS_GOOGLE_CLIENT_ID` and `MDCI_MUWS_GOOGLE_CLIENT_SECRET`, the web client the services of the team share. The client must accept the return address `https://<domain>/sign-in-return`. With no client, Google is not offered.
- Keycloak sign-in is optional and takes three settings together: `MDCI_MUWS_KEYCLOAK_ISSUER`, the address of the realm such as `https://<host>/realms/<realm>`, `MDCI_MUWS_KEYCLOAK_CLIENT_ID` and `MDCI_MUWS_KEYCLOAK_CLIENT_SECRET`. The client must accept the same return address. The realm must have the mail address of the person verified.
- Sign-in by a code sent by e-mail needs no setting of its own. The codes go from the mail account in the settings of `magic-coordinator`, which the `team-config` step writes. A code goes only to an address that a contact of the rig holds. Where the settings hold no address or no password, codes are not offered. A changed account counts from the next start of `muwsd`.

## Accounts of the infrastructure

- The accounts of the infrastructure may sign in by the addresses they declare, with no second list of them. A proved address that no contact of the rig holds is looked for among the accounts the host names. Its person is the one contact with the keyword `login:<username>`, `<username>` as in `mdci-account:username`, and it has the tier of that contact. With no such contact, or with two, the sign-in is refused. A host names its accounts with four lines:
  - `image-prepare:hub-accounts:accounts/<name>` in `Declares`, repeated for more names. The accounts behind the name are taken, groups followed, each with its `mdci-account:email` and every `mdci-account:email-alias`. The accounts get nothing else on the host.
  - `image-prepare:sync-export-files:<project path>:hub-accounts` in `Provides`.
  - `image-install:deploy-sync-files:hub-accounts:/usr/local/mdci-files/hub-accounts` in `Provides`.
  - `image-install:context-variable:MDCI_MUWS_ACCOUNTS:define:/usr/local/mdci-files/hub-accounts` in `Provides`. Without this one the Hub has no accounts, and a list of an earlier deploy is taken away.

## The page and its look

- The page is the folder `web.magic-hub` of this package. A host takes it with a variable of the prepare stage, which names the project and its folder: `image-prepare:context-variable:MDCI_MUWS_PAGE:define:myx/mdci-packages-myx/setup.machine-mdci/web.magic-hub`. Without that variable no file of the page leaves the workspace, and the host keeps the page it has in `/usr/local/www/muws`. The value may name a folder of another project.
- The pages and the manifest are templates. Prepare writes the values of the host over the example names in them, and prints an error where one is left:
  - `image-prepare:context-variable:MDCI_MUWS_DOMAIN:define:<host name>` goes over `magic.example.org`. It is needed, and is the same name as the one of the install stage.
  - `image-prepare:context-variable:MDCI_MUWS_CDN:define:https://<cdn>/<folder>/` goes over `https://static.example.org/magic-hub/`. It is optional. With it a browser takes only the pages and the manifest from the host, and every script, style and icon from that folder. The host keeps a copy of all files. The CDN must hold the same files, and answer with `Access-Control-Allow-Origin`. Without it the files of the host are used.
- `image-prepare:context-variable:MDCI_MUWS_FONT:define:<project>/<folder>/<font file>` gives the Hub a font, served by the host. It is optional. The whole folder, a licence in it included, is served as `font/`, so it holds nothing else. A font saved in the setup of the Hub wins over it.
- `image-prepare:context-variable:MDCI_MUWS_NAME:define:<name>` goes over `Magic Hub` in the two pages and the manifest. It is optional. A name longer than 40 characters, or one with `| & < > " ' \` or a line break, is refused. A value in `project.inf` holds no spaces, so a name with spaces comes from a file: `image-prepare:context-variable:MDCI_MUWS_NAME:import:<project>:<path>`.
- `image-prepare:context-variable:MDCI_MUWS_MARK:define:<project>/<folder>/<file>.svg` goes over `i/hub-mark.svg`, the mark of the Hub. It is the icon of the browser tab, and stands in the head before the name. A narrow window shows it alone. A `logo` of the setup takes the place of both. It is optional, and without it the mark of the Conclave, the team behind the Hub, serves. A name that does not end in `.svg`, or no such file, is refused.
- `image-prepare:context-variable:MDCI_MUWS_FRAMES:define:https://<site>[:<port>][,https://<site>…]` names the sites whose pages open in a window of the Hub, which can be minimised. It is optional. A page of any other site opens in a tab beside the Hub. The site itself must also allow the Hub to frame it. The host of the Hub and a path are refused.
- `image-prepare:context-variable:MDCI_MUWS_COLOUR:define:#<rrggbb>` goes over `#737392`, the theme colour in the manifest. It is optional. Anything but `#` and six hex digits is refused.
- `image-prepare:context-variable:MDCI_MUWS_SATURATION:define:<per cent>` is how much of its colour the default look keeps on this host, from `0` to `100`. It is optional, and `100` without it. Prepare writes the real colours into a style of the host, beside each bundled one. Texts, pictures, marks of a state and the colours of the setup stay as they are, and so do the other looks. Anything but a whole number from 0 to 100 is refused.
- `image-prepare:context-variable:MDCI_MUWS_SHORT:define:<name>` is the name under the icon of the installed Hub. It is optional, and without it the full name serves. A name longer than 12 characters, or one with `| & < > " ' \` or a control character, is refused. A name with spaces comes from a file, as the full name does.
- `image-prepare:context-variable:MDCI_MUWS_ABOUT:import:<project>:<path>` is the description in the manifest. It is optional. A text longer than 200 characters, or one with `| & < > " ' \` or a control character, is refused.
- `image-prepare:context-variable:MDCI_MUWS_BACKGROUND:define:#<rrggbb>` goes over `#ffffff`, the colour while the installed Hub starts. It is optional. Anything but `#` and six hex digits is refused.
- `image-prepare:context-variable:MDCI_MUWS_LANGUAGE:define:<language>` is the language of the manifest and of the page before its script runs. It is optional, and `en` without it. A language with no `portal-lang-<language>.css` in the page is refused.
- The icons of the installed Hub are four PNG files beside the `.svg` of `MDCI_MUWS_MARK`, named after it: `-192.png`, `-512.png`, `-maskable.png` and `-180.png`, the last for iOS. Make them on a Mac with `python3 web.magic-hub.source/make-icons.py <mark.svg> <#rrggbb>` of this package, and keep them with the mark. A missing one is named in a warning and left out, so one application never shows two marks. With no `MDCI_MUWS_MARK` all four show the mark of the Conclave.
- A host changes its copy of the page with a script of its own: `image-prepare:target-patch-script:.:host/scripts/<name>.txt:web.magic-hub`. It runs in the folder of the page, after the page is pulled, with the `image-prepare` variables of the host in its environment.
- Only the page and its host name are needed. Every other line may be left out, alone or with the rest, and the Hub is then whole with its own value for that line: the mark of the Conclave, the name `Magic Hub`, its own colours, the font of the system, English.
- A Hub with no page still answers its WebSocket.

## Example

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
