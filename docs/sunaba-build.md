# Building the sunaba web app

This fork of `bluesky-social/social-app` is the web app for sunaba.network. This
page is what you need to build the image, point it at an environment, and check
that it does not talk to anything it should not.

Nothing here is secret. Do not put credentials in build args: every
`EXPO_PUBLIC_*` value ends up in the JavaScript that is sent to browsers.

## The image

| | |
|---|---|
| Image | `sunaba-social-app:local` for the local stack (any tag for other environments) |
| Contents | `bskyweb` (Go) with the web bundle compiled into it (`go:embed`) |
| Port | `8100` (`HTTP_ADDRESS`, default `:8100`) |
| Health | `GET /_health` returns `{"status":"ok"}` and touches nothing outside the process |
| Command | `bskyweb serve` (the image's `CMD`) |

The addresses and DIDs are fixed **at build time**, because the bundle is
static. Each environment is therefore its own image: the image that passed in
the local stack cannot be promoted to staging or production. Rebuild with that
environment's build args.

## Build args

Every arg is optional. An empty or missing value means the production default.
They are read in `src/env/sunaba.ts` (and `app.config.js` for the native config).

| Build arg | What it is | Production default | Local value |
|---|---|---|---|
| `EXPO_PUBLIC_SERVICE_URL` | PDS / entryway that accounts are created on and login defaults to | `https://sunaba.io` | `https://pds.sunaba.test` |
| `EXPO_PUBLIC_APPVIEW_URL` | AppView HTTP origin (logged-out reads, health check) | `https://api.sunaba.network` | `https://api.sunaba.test` |
| `EXPO_PUBLIC_BLUESKY_PROXY_DID` | AppView DID for `atproto-proxy: <did>#bsky_appview` | `did:web:api.sunaba.network` | `did:web:api.sunaba.test` |
| `EXPO_PUBLIC_PLC_URL` | PLC directory the browser resolves `did:plc` against (login) | `https://plc.directory` (the official one: sunaba accounts live there) | `https://plc.sunaba.test` |
| `EXPO_PUBLIC_APP_URL` | Public origin of this app (share links, deep links) | `https://sunaba.network` | `https://app.sunaba.test` |
| `EXPO_PUBLIC_EMBED_URL` | Embed service origin | `https://embed.sunaba.network` | `https://embed.sunaba.test` |
| `EXPO_PUBLIC_CDN_URL` | Image CDN origin | `https://cdn.sunaba.network` | `https://cdn.sunaba.test` |
| `EXPO_PUBLIC_MOD_PROXY_DID` | **sunaba's Ozone DID.** The only moderation authority in `atproto-accept-labelers`, and where reports go (`atproto-proxy: <did>#atproto_labeler`) | `did:plc:hjhlwomi2kwyrss5w5i5l7xq` | set by the Ozone setup (see below) |
| `EXPO_PUBLIC_CHAT_PROXY_DID` | DM service DID | `did:web:api.bsky.chat` (kept on purpose) | `did:web:chat.disabled.sunaba.test` (does not exist) |
| `EXPO_PUBLIC_CHAT_URL` | DM service origin | `https://api.bsky.chat` (kept on purpose) | `https://chat.disabled.sunaba.test` (does not exist) |
| `EXPO_PUBLIC_OGCARD_URL` | Starter-pack image service. Empty (the default) means no image is requested: the share dialog shows the link and QR code straight away and "save image" is hidden | empty | empty |
| `EXPO_PUBLIC_DEFAULT_FEEDS_DID` | Publisher of the default feeds. sunaba has none yet | `did:web:feeds.sunaba.network` | `did:web:feeds.sunaba.test` (does not exist) |
| `EXPO_PUBLIC_DEFAULT_ON_GATES` | Feature gates that are on without GrowthBook, comma separated. Every other gate is off. `none` turns them all off | `post_editing:enable` | (default) |
| `EXPO_PUBLIC_ENV` | `production` for anything that is served | `development` unless set | `production` |

The app never calls Ozone directly: reports and appeals go through the user's
PDS with `atproto-proxy: <EXPO_PUBLIC_MOD_PROXY_DID>#atproto_labeler`. Ozone's
own URL (`https://mod.sunaba.test` locally, `https://mod.sunaba.network` in
production) is therefore not a build arg; the DID document of that DID must
point `#atproto_labeler` at it.

Off by default and not meant to be set (they exist so a build can opt in later):
`EXPO_PUBLIC_LINK_META_URL` (link-card service), `EXPO_PUBLIC_GIF_TENOR_PROXY_HOST`
and `EXPO_PUBLIC_GIF_KLIPY_PROXY_HOST`, `EXPO_PUBLIC_GEOLOCATION_URL`,
`EXPO_PUBLIC_APP_CONFIG_URL`, `EXPO_PUBLIC_LIVE_EVENTS_URL`,
`EXPO_PUBLIC_METRICS_API_HOST`, `EXPO_PUBLIC_GROWTHBOOK_API_HOST` and
`EXPO_PUBLIC_GROWTHBOOK_CLIENT_KEY`. Sentry has no setting at all.

For the local stack the DM destination is an address that does not exist, so the
local build makes no outbound request that is not to a `*.sunaba.test` name.

### Local build

The local Ozone DID is only known after the Ozone setup creates it, so the
order is: stand up the stack, run the Ozone setup, then build this image with
that DID. To check that the build works before then, pass any well-formed
`did:plc` (the one below is a dummy; it is **not** a real account).

```sh
# Build scratch space must not be /tmp (tmpfs). The Docker data root is under /home.
export TMPDIR=$HOME/.cache/sunaba-tmp && mkdir -p "$TMPDIR"

OZONE_DID=did:plc:sunabalocalozone234567ab   # replace with the real DID after Ozone setup

DOCKER_BUILDKIT=1 docker build \
  -t sunaba-social-app:local \
  --build-arg EXPO_PUBLIC_ENV=production \
  --build-arg EXPO_PUBLIC_SERVICE_URL=https://pds.sunaba.test \
  --build-arg EXPO_PUBLIC_APPVIEW_URL=https://api.sunaba.test \
  --build-arg EXPO_PUBLIC_BLUESKY_PROXY_DID=did:web:api.sunaba.test \
  --build-arg EXPO_PUBLIC_PLC_URL=https://plc.sunaba.test \
  --build-arg EXPO_PUBLIC_APP_URL=https://app.sunaba.test \
  --build-arg EXPO_PUBLIC_EMBED_URL=https://embed.sunaba.test \
  --build-arg EXPO_PUBLIC_CDN_URL=https://cdn.sunaba.test \
  --build-arg EXPO_PUBLIC_MOD_PROXY_DID="$OZONE_DID" \
  --build-arg EXPO_PUBLIC_CHAT_PROXY_DID=did:web:chat.disabled.sunaba.test \
  --build-arg EXPO_PUBLIC_CHAT_URL=https://chat.disabled.sunaba.test \
  --build-arg EXPO_PUBLIC_DEFAULT_FEEDS_DID=did:web:feeds.sunaba.test \
  .
```

The build needs network access to pull the base images and npm / Go modules.
It takes roughly 10 to 15 minutes the first time and needs about 8 GB of memory
for the Metro bundle step (`NODE_OPTIONS=--max-old-space-size=8192` is set in the
Dockerfile). `.dockerignore` keeps `node_modules` and `.git` out of the context.

### Production and staging

Build with no args to get production, or pass the staging hosts. Staging must
also pass `EXPO_PUBLIC_PLC_URL` for its own PLC directory: the default is the
official `plc.directory`, and a staging PDS must not write there.

## Running it

`bskyweb` reads these at run time:

| Variable | Meaning | Local value |
|---|---|---|
| `ATP_APPVIEW_HOST` | AppView it fetches from for server-rendered pages | `https://api.sunaba.test` |
| `APP_ORIGIN` | Public origin, in canonical / Open Graph / JSON-LD URLs. Same as `EXPO_PUBLIC_APP_URL` | `https://app.sunaba.test` |
| `EMBED_ORIGIN` | Embed origin for the oEmbed link. Same as `EXPO_PUBLIC_EMBED_URL` | `https://embed.sunaba.test` |
| `SSL_CERT_FILE` | **Go trusts only this file** if set, so it must be the system CAs plus the local CA | a bundle that includes the local CA |
| `HTTP_ADDRESS` | Listen address | `:8100` (default) |
| `BSKY_CANONICAL_INSTANCE` | `true` serves `/.well-known/*` and `/ips-v4`. Production only | `false` |
| `ROBOTS_DISALLOW_ALL` | `true` for anything not public | `true` |

`bskyweb`'s only outbound request is to `ATP_APPVIEW_HOST`. With the defaults
there is no GrowthBook fetch (`FEATURE_GATE_BOOTSTRAP=false`). Leave
`BSKY_APP_VERSION` unset: it switches to loading the app from an S3 bucket.

In the browser, the bundle calls these (so they must be reachable, with a
certificate the browser trusts, and CORS allowing `APP_ORIGIN` where the call is
cross-origin): the PDS, the AppView, the PLC directory (login fetches the DID
document from it directly), the CDN (images) and, for embeds, the embed service.
It calls nothing else.

## What this fork changes

The commits on top of upstream `main`, by area (see `git log`):

1. Addresses and DIDs become build variables, with sunaba as the default.
2. Moderation: the app asks for sunaba's Ozone only, filters everything else
   out wherever it comes from, drops the regional labelers and geolocation, and
   sends reports to sunaba's Ozone. `@bsky/sdk` is patched
   (`patches/@bsky__sdk@1.5.0.patch`) so its `api` constants no longer name
   Bluesky's AppView, chat service or labeler.
3. Measurement and outbound telemetry removed (metrics, GrowthBook, Sentry,
   Bitdrift, the app-config and live-events workers, OTA updates).
4. Features that need Bluesky-operated services are hidden or pointed
   elsewhere: link cards, GIFs, video, the default feeds, Bluesky's terms and
   help pages. The onboarding steps that need Bluesky's suggestions
   (`getSuggestedOnboardingUsers`, `getOnboardingSuggestedStarterPacks`) are
   left out.
5. Brand "A": sand and amber, the bucket-and-shovel mark (logo d3), the notice
   "これは sunaba.network です。Bluesky 公式のアプリではありません。".
6. Build: Dockerfile, bskyweb, templates, `.well-known`, the audit, and a
   gitleaks workflow.
7. Post editing is turned on (see [Feature gates](#feature-gates)).

### Labelers

The only allowed labeler is sunaba's Ozone, `EXPO_PUBLIC_MOD_PROXY_DID`, and
nothing else (there is no setting to add to it): `isAllowedLabeler` is
`did === MOD_PROXY_DID`. It is applied in one place
(`src/state/session/additional-moderation-authorities.ts`) to everything that
could reach `atproto-accept-labelers` or the UI: the global app labelers, the
subscriptions saved in the user's PDS preferences, and the local cache. An
account that arrives with a subscription to Bluesky's labeler keeps it on the
PDS, but the app neither sends nor shows it. Subscribing to any other labeler
has no effect in this build. The tests are in
`src/state/session/__tests__/moderation-test.ts`.

The AppView must also restrict which issuers it serves (its own
`BSKY_LABELS_FROM_ISSUER_DIDS`): a client that sends its own header bypasses
this app.

### Hidden or off

GIF picker and GIF embeds, video upload and playback (`FEATURES` in
`src/env/sunaba.ts`), link cards, the default Discover feed on new accounts,
Terms / Privacy / Copyright / Community Guidelines, Help, Feedback, Status page,
the mascot logo variant. The policy and legal pages show a short notice instead.

Related behaviour, each one a deliberate choice:

- **Feeds.** sunaba provides no feed other than Following. Onboarding saves
  Following (plus the feeds of a starter pack the person chose) and follows
  nobody by itself. The signed-out home tab shows a sign-in prompt instead of
  a feed. Following does not run out into Bluesky's Discover
  (`FEATURES.discoverFallback` is off, in both Following implementations).
- **Reports.** A report always goes to this build's Ozone
  (`EXPO_PUBLIC_MOD_PROXY_DID`): the selected service is checked, and a report
  to any other DID is refused, not redirected. The NCII question (the person
  depicted, or their representative) no longer leads to Bluesky's form: both
  answers go on to the in-app report to Ozone, until sunaba has an intake of its own.
- **Persisted data.** The persisted preferences and labeler-info query keys were
  bumped (`persistedVersion`), so what an older build stored in the browser is
  not read.
- **Starter-pack images.** Not requested unless `EXPO_PUBLIC_OGCARD_URL` is set.
- **Storybook and the debug pages** (`/sys/debug`, `/sys/debug-mod`) are registered
  only when `__DEV__` is true, so a release bundle contains neither.
- **Source maps** are not served: `scripts/post-web-build.js` does not copy
  `*.map` into `bskyweb/static` and drops the `sourceMappingURL` comments.
- **Web manifest.** `bskyweb/static/manifest.json` (name sunaba, theme color
  amber `#D9822B`, sunaba icons) is generated by `scripts/sunaba-brand.mjs` and
  linked from `bskyweb/templates/base.html`.
- **Push notifications (native).** Not supported: the registration names
  Bluesky's app id and there is no push service for sunaba. `FEATURES.push` is
  off, so a native build neither asks for the OS permission nor registers a
  token. The web app does not use push.

## Feature gates

Upstream hides unreleased features behind GrowthBook gates, and sunaba never
fetches GrowthBook, so they are all off. `EXPO_PUBLIC_DEFAULT_ON_GATES` names the
exceptions; the default is `post_editing:enable` (editing a post).

Editing writes the record on the account's PDS (`com.atproto.repo.getRecord`,
then `putRecord` with `swapRecord`) and then asks the AppView to confirm it
(`app.bsky.feed.getPosts`). The edit history page reads
`app.bsky.feed.getPostVersions`, so the AppView must serve that. The app offers
an edit only within five minutes of posting, once per post, and only to
accounts at least seven days old.

`post_editing:nux:enable` (the announcement dialog) is not needed and stays off.

## Audit

```sh
scripts/sunaba-audit.sh                          # source only
scripts/sunaba-audit.sh --env production --bundle DIR
scripts/sunaba-audit.sh --env local --ozone-did "$OZONE_DID" --bundle DIR
scripts/sunaba-audit-selftest.sh                 # the audit's positive controls
```

What it forbids, skips and accepts is in `scripts/sunaba-audit/` (each entry has
a reason). An exception is judged per matched string, not per line: an entry
names the label, the file and the exact literal, so another official host on the
same line still fails. The DM service is listed in `dm-intentional.txt`: only the
two strings `https://api.bsky.chat` and `did:web:api.bsky.chat`, in
`src/env/sunaba.ts` and in the app bundle's `index-*.js`; any other string that
contains `bsky.chat` fails, and so does a listed one that is gone. The source
scan covers everything Go serves (`bskyweb/static`, including `iframe/`, and the
templates), not only `src`.

The audit fails, rather than passes, when it cannot do its job: an unknown
`--env`, `--bundle` without `--env`, `--env local` without `--ozone-did`, a
missing config file or scan target, an invalid pattern, a grep error, an empty or
missing bundle. For a bundle it also requires: no `*.map` file and no
`sourceMappingURL`, sunaba's `manifest.json`, and the expected addresses
(`expect-<env>.txt`). A local bundle must contain the disabled chat URL and DID
and the Ozone DID passed with `--ozone-did`, and no DM string at all; a production
bundle must not contain a `*.sunaba.test` address. `sunaba-audit-selftest.sh`
breaks a small fixture one way at a time and checks that each one fails; the
`sunaba audit` workflow runs it together with the source audit.

To get a bundle to scan, build the first stage and copy the output out:

```sh
docker build --target web-build -t sunaba-web-build:audit <same build args> .
id=$(docker create sunaba-web-build:audit) \
  && docker cp "$id:/app/bskyweb/static" ./audit-bundle && docker rm "$id"
```

## Secrets

`.github/workflows/sunaba-gitleaks.yml` runs gitleaks on `upstream/main..HEAD`
(only this fork's own commits) for every push and pull request. Locally:

```sh
git fetch upstream main
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks:v8.30.0 \
  git --log-opts="upstream/main..HEAD" --redact --no-banner /repo
```

## Brand assets

`node scripts/sunaba-brand.mjs` regenerates the SVG masters in `assets/sunaba/`,
the favicons, touch icon, social cards, app icons, splash images and the
wordmark paths in `src/view/icons/sunabaWordmark.ts`. The mark is logo d3: a
bucket with a shovel stood in it and an arc of sand as the ground. Below 32px it
uses a simpler version without the handle (`assets/sunaba/mark-light-simple.svg`).
The app icon, favicons and touch icons are on an amber ground
(`assets/sunaba/app-icon.svg`). The mark's geometry lives
in that script and in `src/view/icons/SunabaMark.tsx`; keep them in step.
Colours are in `src/alf/themes.ts` (light accent `#D9822B`, dark `#F0A04B`).

## Upstream workflows

This repository keeps Bluesky's `.github/workflows` as they are, apart from four
files that get a one-line `if:` guard (below), so that upstream merges stay easy, and stops the ones that cannot work here without Bluesky's
secrets or infrastructure.

Kept (they pass here): `asset-notices`, `golang-test-lint`, `icons`, `lint`,
`verify-pnpm-lock`, `zizmor`, `build-and-push-bskyweb-ghcr` (its PR job only
builds the Dockerfiles), `PR Tests` (bundle size and the native fingerprint), and
sunaba's own `sunaba-audit` and `sunaba-gitleaks`.

Stopped with `gh workflow disable --repo ikuradon/sunaba-social-app <file>`, no
file change:

| Workflow | Why |
| --- | --- |
| `claude-review.yml` | Needs Bluesky's agent gateway key. |

GitHub only lets a workflow be disabled once it is registered, and a workflow
registers the first time its trigger fires. The rest are therefore either
already guarded upstream with `if: github.repository == 'bluesky-social/social-app'`
(`build-and-push-*-aws`, `build-submit-*`, `bundle-deploy-eas-update`,
`nightly-changelog`, `nightly-e2e`, `publish-web-statics`, `sync-internal`) or
get that one line from us: `claude-mention.yml` (`mention`),
`nightly-update-source-languages.yaml`, `prepare-cactus-release.yml` and the
`publish-pr-ota` job in `pull-request-commit.yml` (Publish PR OTA to denis,
which needs Bluesky's EAS and AWS access; its comment job is skipped with it).

To undo: `gh workflow enable --repo ikuradon/sunaba-social-app claude-review.yml`
and delete the added `if:` lines (`git grep -n "bluesky-social/social-app" .github`).

## Not done

- Native extensions and alternate icons, out of scope while sunaba is
  distributed on the web only: the iOS widget (`BlueskyButterfly` in
  `src/features/trendingWidget/TrendingTopicsWidget.ios.tsx`), the App Clip's
  icon (`modules/BlueskyClip/Images.xcassets/AppIcon.appiconset/`), the
  alternate app icon sets (`app.config.js`, `expo-dynamic-app-icon`), and the
  unused Icon Composer files `assets/app-icons/ios_icon_{default,testflight}.icon`.
- Native (iOS / Android) builds: identifiers, extensions, widgets and the App
  Clip still carry Bluesky's names and domains. Only the web artifact is covered.
- `bskyweb/cmd/embedr`, `bskylink`, `bskyogcard`, `bskyembed`: separate services
  that this image does not contain.
- Announcement and onboarding artwork under `assets/images` is Bluesky's.
