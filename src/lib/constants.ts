import {type Insets, Platform} from 'react-native'
import {type Service} from '@atproto/lex'

import {
  APP_URL,
  APPVIEW_URL,
  BLUESKY_PROXY_DID,
  CHAT_PROXY_DID,
  CHAT_URL,
  DEFAULT_FEEDS_DID,
  EMBED_URL,
  MOD_PROXY_DID,
  SERVICE_DID,
  SERVICE_URL,
} from '#/env'
import {type app} from '#/lexicons'

export const LOCAL_DEV_SERVICE =
  Platform.OS === 'android' ? 'http://10.0.2.2:2583' : 'http://localhost:2583'
/**
 * sunaba has no staging PDS in the app; the constant is kept so that
 * `IS_PROD_SERVICE` still means "not a local dev server".
 */
export const STAGING_SERVICE = 'https://staging.invalid'
export const BSKY_SERVICE = SERVICE_URL
export const BSKY_SERVICE_DID = SERVICE_DID
export const PUBLIC_BSKY_SERVICE = APPVIEW_URL
export const DEFAULT_SERVICE = BSKY_SERVICE
export const CHAT_SERVICE = CHAT_URL
export const EMBED_SERVICE = EMBED_URL
export const EMBED_SCRIPT = `${EMBED_SERVICE}/static/embed.js`
export const BSKY_DOWNLOAD_URL = APP_URL
export const STARTER_PACK_DEFAULT_SIZE = 150
export const STARTER_PACK_MAX_SIZE = 500
export const CARD_ASPECT_RATIO = 1200 / 630

// HACK
// Yes, this is exactly what it looks like. It's a hard-coded constant
// reflecting the number of new users in the last week. We don't have
// time to add a route to the servers for this so we're just going to hard
// code and update this number with each release until we can get the
// server route done.
// -prf
export const JOINED_THIS_WEEK = 560000 // estimate as of 12/18/24

export const DISCOVER_DEBUG_DIDS: Record<string, true> = {}

export const MAX_DISPLAY_NAME = 64
export const MAX_DESCRIPTION = 256
export const MAX_PRONOUNS = 20

export const MAX_GRAPHEME_LENGTH = 300

export const MAX_DRAFT_GRAPHEME_LENGTH = 1000

export const MAX_DM_GRAPHEME_LENGTH = 1000

export const MAX_GROUP_NAME_GRAPHEME_LENGTH = 50

// Recommended is 100 per: https://www.w3.org/WAI/GL/WCAG20/tests/test3.html
// but increasing limit per user feedback
export const MAX_ALT_TEXT = 2000

export const MAX_REPORT_REASON_GRAPHEME_LENGTH = 2000

/** Moderation inbox badges display 99+ at or above this unread count. */
export const UNREAD_NOTIFICATION_CAP = 100

export function IS_TEST_USER(handle?: string) {
  return handle && handle?.endsWith('.test')
}

export function IS_PROD_SERVICE(url?: string) {
  return url && url !== STAGING_SERVICE && !url.startsWith(LOCAL_DEV_SERVICE)
}

export const PROD_DEFAULT_FEED = (rkey: string) =>
  `at://${DEFAULT_FEEDS_DID}/app.bsky.feed.generator/${rkey}`

export const STAGING_DEFAULT_FEED = PROD_DEFAULT_FEED

export const PROD_FEEDS = [
  `feedgen|${PROD_DEFAULT_FEED('whats-hot')}`,
  `feedgen|${PROD_DEFAULT_FEED('thevids')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-activity')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-articles')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-publications')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-galleries')}`,
]

export const STAGING_FEEDS: string[] = []

export const IMAGE_SIZE_CONFIG_POSTS = {
  maxDimension: 4000,
  maxSize: 2000000,
}

export const IMAGE_SIZE_CONFIG_2K_1MB = {
  maxDimension: 2000,
  maxSize: 1000000,
}

/**
 * The link-card metadata service (`<origin>/v1/extract?url=`). Empty means link
 * cards are off: sunaba does not run one yet, and the app must not send the
 * links people paste to a third party.
 */
const LINK_META_URL: string = process.env.EXPO_PUBLIC_LINK_META_URL || ''
const LINK_META_ORIGIN = LINK_META_URL.replace(/\/+$/, '')

export function LINK_META_PROXY(_serviceUrl: string) {
  return LINK_META_ORIGIN ? `${LINK_META_ORIGIN}/v1/extract?url=` : ''
}

/** Serves a page's favicon as a PNG, at most 64px. Empty when disabled. */
export function LINK_FAVICON_PROXY() {
  return LINK_META_ORIGIN ? `${LINK_META_ORIGIN}/v1/favicon?url=` : ''
}

// Hitslop constants
export const createHitslop = (size: number): Insets => ({
  top: size,
  left: size,
  bottom: size,
  right: size,
})
export const HITSLOP_10 = createHitslop(10)
export const HITSLOP_20 = createHitslop(20)
export const HITSLOP_30 = createHitslop(30)
export const LANG_DROPDOWN_HITSLOP = {top: 10, bottom: 10, left: 4, right: 4}
export const BACK_HITSLOP = HITSLOP_30
export const MAX_POST_LINES = 25

export const BSKY_APP_ACCOUNT_DID = DEFAULT_FEEDS_DID

export const BSKY_FEED_OWNER_DIDS: readonly string[] = [BSKY_APP_ACCOUNT_DID]

export const TRENDING_DID = DEFAULT_FEEDS_DID
export const TRENDING_HANDLE = 'feeds.sunaba.network'

/**
 * Service DIDs of our own feed generators, mirroring the appview's
 * `BSKY_FEEDGEN_DIDS` (bsky-infra `appview_bsky_feedgen_dids`). The appview
 * only forwards `x-atproto-*` headers to these. Upstream also lists Bluesky's
 * discover and recs services; sunaba does not talk to them.
 */
export const BSKY_FEEDGEN_DIDS: string[] = [TRENDING_DID, BSKY_APP_ACCOUNT_DID]

export const DISCOVER_FEED_URI =
  `at://${DEFAULT_FEEDS_DID}/app.bsky.feed.generator/whats-hot` as const
export const VIDEO_FEED_URI =
  `at://${DEFAULT_FEEDS_DID}/app.bsky.feed.generator/thevids` as const
export const VIDEO_FEED_URIS: readonly string[] = [VIDEO_FEED_URI]
export const DISCOVER_SAVED_FEED = {
  type: 'feed',
  value: DISCOVER_FEED_URI,
  pinned: true,
}
export const TIMELINE_SAVED_FEED = {
  type: 'timeline',
  value: 'following',
  pinned: true,
}
export const VIDEO_SAVED_FEED = {
  type: 'feed',
  value: VIDEO_FEED_URI,
  pinned: true,
}

/*
 * sunaba has no discovery feed yet, so a fresh account starts on Following only.
 */
export const RECOMMENDED_SAVED_FEEDS: Pick<
  app.bsky.actor.defs.SavedFeed,
  'type' | 'value' | 'pinned'
>[] = [TIMELINE_SAVED_FEED]

export const KNOWN_SHUTDOWN_FEEDS: string[] = []

/**
 * Bluesky's GIF search proxy and video service are not used. The composer
 * buttons that reach them are hidden, see `FEATURES` in `#/env/sunaba`.
 */
export const GIF_SERVICE = ''

export const GIF_KLIPY_SEARCH = (params: string) =>
  `${GIF_SERVICE}/klipy/v2/search?${params}`
export const GIF_KLIPY_FEATURED = (params: string) =>
  `${GIF_SERVICE}/klipy/v2/featured?${params}`

export const MAX_LABELERS = 20

export const VIDEO_SERVICE = ''
export const VIDEO_SERVICE_DID = 'did:web:video.invalid'

export const VIDEO_MAX_DURATION_MS = 10 * 60 * 1000 // 10 minutes in milliseconds
/**
 * Maximum size of a video in megabytes, _not_ mebibytes. Backend uses
 * ISO megabytes.
 */
export const VIDEO_MAX_SIZE_MB = 300
export const VIDEO_MAX_SIZE = VIDEO_MAX_SIZE_MB * 1000 * 1000 // 300mb

export const SUPPORTED_MIME_TYPES = [
  'video/mp4',
  'video/mpeg',
  'video/webm',
  'video/quicktime',
  'image/gif',
] as const

export type SupportedMimeTypes = (typeof SUPPORTED_MIME_TYPES)[number]

export const EMOJI_REACTION_LIMIT = 5

/*
 * Bluesky's blog and support pages describe Bluesky's own policies and
 * programmes, so they are not linked. sunaba has no equivalent pages yet; until
 * it does, these point at the app itself.
 */
export const urls = {
  website: {
    blog: {
      findFriendsAnnouncement: APP_URL,
      initialVerificationAnnouncement: APP_URL,
      searchTipsAndTricks: APP_URL,
    },
    support: {
      findFriendsPrivacyPolicy: APP_URL,
    },
  },
}

export const PUBLIC_APPVIEW = APPVIEW_URL
export const PUBLIC_APPVIEW_DID = BLUESKY_PROXY_DID
export const PUBLIC_STAGING_APPVIEW_DID = BLUESKY_PROXY_DID

export const DEV_ENV_APPVIEW =
  process.env.EXPO_PUBLIC_DEV_ENV_APPVIEW_URL || 'http://localhost:2584'

// temp hack for e2e - esb
export const BLUESKY_PROXY_HEADER = {
  value: `${BLUESKY_PROXY_DID}#bsky_appview`,
  get() {
    return this.value as Service
  },
  set(value: string) {
    this.value = value
  },
}

/**
 * The chat service's proxy target, in the `did#service_id` form a lex client's
 * `service` option takes. A client constructed with it emits `atproto-proxy:
 * <this value>` on every request, which is what routes `chat.bsky.*` calls to
 * the chat service.
 *
 * The DID comes from the env-configurable `CHAT_PROXY_DID` (via
 * `EXPO_PUBLIC_CHAT_PROXY_DID`) rather than a hard-coded constant, so the
 * target can be retargeted per environment.
 */
export const CHAT_PROXY_SERVICE: Service = `${CHAT_PROXY_DID}#bsky_chat`

/**
 * Moderation service, in the `did#service_id` form a lex client's per-call
 * `service` option takes. Passing it emits `atproto-proxy: <this value>` on that
 * one request. The DID is sunaba's Ozone (`EXPO_PUBLIC_MOD_PROXY_DID`).
 *
 * Reports and appeals aimed at a DIFFERENT labeler build their own value from
 * that labeler's creator did instead, so this is a per-call option rather than a
 * client-level one like {@link CHAT_PROXY_SERVICE}.
 */
export const MOD_PROXY_SERVICE: Service = `${MOD_PROXY_DID}#atproto_labeler`

/**
 * The build's own moderation service ({@link MOD_PROXY_DID}), the one that
 * gets the first-party proxy client. In a sunaba build that is sunaba's Ozone.
 */
export function isBlueskyModerationService(did: string) {
  return did === MOD_PROXY_DID
}

/**
 * The notification service's proxy target, in the `did#service_id` form a lex
 * client's per-call `service` option takes. Passing it emits `atproto-proxy:
 * <this value>` on that one request, which is what routes push registration to
 * the notification service (replaces the old
 * `BLUESKY_NOTIF_SERVICE_HEADERS`).
 */
export const NOTIF_SERVICE: Service = `${BLUESKY_PROXY_DID}#bsky_notif`

/** See {@link urls}: sunaba does not link Bluesky's terms and policies. */
export const webLinks = {
  tos: APP_URL,
  privacy: APP_URL,
  community: APP_URL,
  communityDeprecated: APP_URL,
}
