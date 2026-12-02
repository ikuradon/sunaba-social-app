import {TID} from '@atproto/common-web'

import {TIMELINE_SAVED_FEED} from '#/lib/constants'
import {DEFAULT_FEEDS_DID} from '#/env'
import {type app} from '#/lexicons'

/**
 * The feeds a new account is given, at sign-up and again when onboarding
 * finishes: Following, and the feeds of the starter pack the person chose, if
 * any. sunaba provides no other feed (Discover, videos), so none is added.
 */
export function getInitialSavedFeeds(
  starterPack?: Pick<app.bsky.graph.defs.StarterPackView, 'feeds'>,
): app.bsky.actor.defs.SavedFeed[] {
  const feeds: app.bsky.actor.defs.SavedFeed[] = [
    {
      ...TIMELINE_SAVED_FEED,
      id: TID.nextStr(),
    },
  ]

  // Starter pack feeds are pinned after Following
  for (const f of starterPack?.feeds ?? []) {
    feeds.push({
      type: 'feed',
      value: f.uri,
      pinned: true,
      id: TID.nextStr(),
    })
  }

  return feeds
}

/**
 * Whether a saved feed is one of Bluesky's default feeds (Discover, videos...),
 * i.e. published by `DEFAULT_FEEDS_DID`, which sunaba does not provide. Accounts
 * made by an older build can still have them saved on the PDS.
 */
export function isUnprovidedDefaultFeed(
  feed: Pick<app.bsky.actor.defs.SavedFeed, 'type' | 'value'>,
): boolean {
  return (
    feed.type === 'feed' && feed.value.startsWith(`at://${DEFAULT_FEEDS_DID}/`)
  )
}

/** Drops the saved feeds sunaba does not provide, see {@link isUnprovidedDefaultFeed}. */
export function removeUnprovidedDefaultFeeds<
  T extends Pick<app.bsky.actor.defs.SavedFeed, 'type' | 'value'>,
>(feeds: T[]): T[] {
  return feeds.filter(f => !isUnprovidedDefaultFeed(f))
}
