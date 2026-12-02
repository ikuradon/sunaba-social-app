import {DISCOVER_FEED_URI, VIDEO_FEED_URI} from '#/lib/constants'
import {
  getInitialSavedFeeds,
  isUnprovidedDefaultFeed,
  removeUnprovidedDefaultFeeds,
} from './saved-feeds'

const DISCOVER_URI =
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot'
const VIDEO_URI =
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/thevids'
const PACK_FEED =
  'at://did:plc:somecreator234567abcdefg/app.bsky.feed.generator/pack-feed'

describe('getInitialSavedFeeds', () => {
  it('saves Following alone for a new account', () => {
    const feeds = getInitialSavedFeeds()
    expect(feeds).toHaveLength(1)
    expect(feeds[0]).toMatchObject({
      type: 'timeline',
      value: 'following',
      pinned: true,
    })
    expect(feeds[0].id).toEqual(expect.any(String))
  })

  it('never adds Discover or the video feed', () => {
    const values = getInitialSavedFeeds().map(f => f.value)
    expect(values).not.toContain(DISCOVER_URI)
    expect(values).not.toContain(VIDEO_URI)
  })

  it('pins the feeds of a chosen starter pack after Following', () => {
    const feeds = getInitialSavedFeeds({
      feeds: [{uri: PACK_FEED}],
    } as unknown as Parameters<typeof getInitialSavedFeeds>[0])
    expect(feeds.map(f => f.value)).toEqual(['following', PACK_FEED])
    expect(feeds[1]).toMatchObject({type: 'feed', pinned: true})
  })

  it('handles a starter pack without feeds', () => {
    expect(getInitialSavedFeeds({})).toHaveLength(1)
  })
})

describe('unprovided default feeds', () => {
  const following = {type: 'timeline', value: 'following'}
  const discover = {type: 'feed', value: DISCOVER_URI}
  const video = {type: 'feed', value: VIDEO_URI}
  const other = {type: 'feed', value: PACK_FEED}

  it('recognises the placeholders from the default feeds DID', () => {
    // DISCOVER_URI above is Bluesky's publisher, a different one
    expect(isUnprovidedDefaultFeed(following)).toBe(false)
    expect(isUnprovidedDefaultFeed(other)).toBe(false)
    expect(
      isUnprovidedDefaultFeed({type: 'feed', value: DISCOVER_FEED_URI}),
    ).toBe(true)
    expect(isUnprovidedDefaultFeed({type: 'feed', value: VIDEO_FEED_URI})).toBe(
      true,
    )
  })

  it('removes them and keeps the rest in order', () => {
    const feeds = [
      {type: 'feed', value: DISCOVER_FEED_URI},
      following,
      {type: 'feed', value: VIDEO_FEED_URI},
      other,
      discover,
      video,
    ]
    expect(removeUnprovidedDefaultFeeds(feeds)).toEqual([
      following,
      other,
      discover,
      video,
    ])
  })
})
