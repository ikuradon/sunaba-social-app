/**
 * Addresses and DIDs for sunaba.network. Everything here is fixed at build
 * time through `EXPO_PUBLIC_*` variables (see `docs/sunaba-build.md`); the
 * defaults are the production values.
 *
 * Expo only inlines `process.env.EXPO_PUBLIC_*` when the variable is spelled
 * out in full, so do not alias `process.env` or build the names dynamically.
 *
 * Everything that talks to a Bluesky-operated service should read its address
 * from here. `scripts/sunaba-audit.sh` fails if a hard-coded one appears
 * anywhere else.
 */

import {type DidString} from '@atproto/syntax'

/*
 * Callers write `process.env.EXPO_PUBLIC_X || 'default'` inline, so that in a
 * build that sets the variable the minifier folds the expression to that value
 * and the production default is not left behind in the bundle.
 */
function origin(value: string): string {
  return value.replace(/\/+$/, '')
}

function didWebFromOrigin(url: string): DidString {
  return `did:web:${new URL(url).host}`
}

/**
 * The PDS (entryway) that new accounts are created on and that login defaults
 * to.
 */
export const SERVICE_URL: string = origin(
  process.env.EXPO_PUBLIC_SERVICE_URL || 'https://sunaba.io',
)

/**
 * The did:web of {@link SERVICE_URL}.
 */
export const SERVICE_DID: DidString = didWebFromOrigin(SERVICE_URL)

/**
 * The AppView's public HTTP origin. Used for logged-out reads and for the few
 * calls that bypass the PDS proxy.
 */
export const APPVIEW_URL: string = origin(
  process.env.EXPO_PUBLIC_APPVIEW_URL || 'https://api.sunaba.network',
)

/**
 * The DID of the AppView to proxy to (`atproto-proxy: <did>#bsky_appview`).
 */
export const BLUESKY_PROXY_DID: DidString = (process.env
  .EXPO_PUBLIC_BLUESKY_PROXY_DID || 'did:web:api.sunaba.network') as DidString

/**
 * The PLC directory the app resolves `did:plc` identifiers against. Production
 * keeps the official directory because sunaba accounts are registered there;
 * every non-production build points this at its own directory.
 */
export const PLC_URL: string = origin(
  process.env.EXPO_PUBLIC_PLC_URL || 'https://plc.directory',
)

/**
 * The public origin of this web app. Used for share links, deep links and the
 * "is this one of ours" checks.
 */
export const APP_URL = origin(
  process.env.EXPO_PUBLIC_APP_URL || 'https://sunaba.network',
) as `${string}:${string}`

/**
 * The hostname of {@link APP_URL}.
 */
export const APP_HOST: string = new URL(APP_URL).hostname

/**
 * The embed service (`embed.js` and post iframes).
 */
export const EMBED_URL: string = origin(
  process.env.EXPO_PUBLIC_EMBED_URL || 'https://embed.sunaba.network',
)

/**
 * The image CDN that the AppView's `cdn.*` URLs point to.
 */
export const CDN_URL: string = origin(
  process.env.EXPO_PUBLIC_CDN_URL || 'https://cdn.sunaba.network',
)

/**
 * The service that renders starter pack images. sunaba does not run one, so it
 * is empty by default: no image is requested, the share dialog shows the link
 * and QR code straight away, and "save image" is hidden.
 */
export const OGCARD_URL: string = origin(
  process.env.EXPO_PUBLIC_OGCARD_URL || '',
)

/**
 * The DID of sunaba's Ozone instance. It is the one moderation authority the
 * app asks the AppView for (`atproto-accept-labelers`), where reports are sent
 * (`atproto-proxy: <did>#atproto_labeler`), and the only labeler allowed
 * anywhere, see `isAllowedLabeler`.
 */
export const MOD_PROXY_DID: DidString = (process.env
  .EXPO_PUBLIC_MOD_PROXY_DID || 'did:plc:hjhlwomi2kwyrss5w5i5l7xq') as DidString

/**
 * The DID of the chat (DM) service to proxy to. Intentionally left on
 * Bluesky's chat service in production builds, see `docs/sunaba-build.md`.
 */
export const CHAT_PROXY_DID: DidString = (process.env
  .EXPO_PUBLIC_CHAT_PROXY_DID || 'did:web:api.bsky.chat') as DidString

/**
 * The chat service's HTTP origin, used for unauthenticated invite-link reads.
 */
export const CHAT_URL: string = origin(
  process.env.EXPO_PUBLIC_CHAT_URL || 'https://api.bsky.chat',
)

/**
 * The publisher of the default feeds (what's hot, videos, ...). sunaba does not
 * run these yet, so the default is a placeholder identity of its own rather than
 * Bluesky's.
 */
export const DEFAULT_FEEDS_DID: DidString = (process.env
  .EXPO_PUBLIC_DEFAULT_FEEDS_DID || 'did:web:feeds.sunaba.network') as DidString

/**
 * Feature gates this build turns on by itself. sunaba never fetches GrowthBook,
 * so every gate not named here stays off. A comma separated list of gate keys
 * (see `src/analytics/features/types.ts`); empty means the default, and a value
 * that names no gate, such as `none`, turns them all off.
 */
export const DEFAULT_ON_GATES: string =
  process.env.EXPO_PUBLIC_DEFAULT_ON_GATES || 'post_editing:enable'

/**
 * Features that need a Bluesky-operated service sunaba does not use. They are
 * switched off here so the entry points are hidden instead of failing.
 */
export const FEATURES = {
  /** GIF search runs through Bluesky's GIF proxy. */
  gif: false,
  /**
   * Following runs out into Bluesky's Discover feed. sunaba provides no such
   * feed, so Following simply ends.
   */
  discoverFallback: false,
  /**
   * Native push notifications. The registration names Bluesky's app id and
   * there is no push service for sunaba yet, so no token is requested or
   * registered and the OS permission prompt is not shown.
   */
  push: false,
  /** Video upload and processing run through Bluesky's video service. */
  video: false,
}

/**
 * Hostnames that proxy Tenor and Klipy GIFs. Bluesky runs these for its own
 * app, so there is no default; GIF embeds only render when {@link FEATURES.gif}
 * is on and these are set.
 */
export const GIF_TENOR_PROXY_HOST: string =
  process.env.EXPO_PUBLIC_GIF_TENOR_PROXY_HOST || ''
export const GIF_KLIPY_PROXY_HOST: string =
  process.env.EXPO_PUBLIC_GIF_KLIPY_PROXY_HOST || ''
