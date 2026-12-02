import {type Client} from '@atproto/lex'
import {type DidString} from '@atproto/syntax'

import {MOD_PROXY_DID} from '#/env'
import {account as accountStorage} from '#/storage'
import {
  configureGlobalAppLabelers,
  filterAllowedLabelers,
} from './additional-moderation-authorities'
import {type SessionAccount} from './types'

/** The moderation surface of a session bundle. */
type ModerationSession = {appviewClient: Client; chatClient: Client}

/**
 * Cache an account's subscribed labeler DIDs. Called on every preferences
 * fetch, so the cache is eventually consistent with the server.
 */
export function saveLabelers(did: string, value: string[]) {
  accountStorage.set([did, 'labelers'], filterAllowedLabelers(value))
}

/**
 * Read the cached labeler DIDs for an account, or `undefined` if none have
 * been cached yet (first session on this device) or the entry is unreadable.
 */
export function readLabelers(did: string): string[] | undefined {
  try {
    const cached = accountStorage.get([did, 'labelers'])
    /* caches written by other builds may hold DIDs outside the allow-list */
    return cached && filterAllowedLabelers(cached)
  } catch {
    /* a corrupt entry fails JSON.parse inside Storage.get; treat as no cache */
    return undefined
  }
}

/**
 * Apply an account's labeler subscriptions to the appview client, without
 * duplicating the globally redacted sunaba moderation authority.
 *
 * Subscriptions come from the user's preferences on the PDS and from the local
 * cache, so they can name any DID, including Bluesky's official labeler that an
 * account carried over from elsewhere. Only allow-listed labelers get through
 * (see `isAllowedLabeler`).
 *
 * The sunaba Ozone DID is filtered out because it already flows through the
 * global `Client.appLabelers`, which lex emits with a `;redact` suffix. Listing
 * it per-instance would add a second, non-redacting entry for the same
 * authority: lex collects the two lists into a `Set` keyed on the suffixed
 * string, so neither dedupes against the other.
 *
 * Appview and chat both take subscriptions. The PDS suppresses labelers because
 * repo and identity requests do not hydrate moderated content (see clients.ts).
 */
export function applyLabelersToClient(
  client: Client,
  subscribedDids: string[],
) {
  client.setLabelers(
    filterAllowedLabelers(subscribedDids).filter(
      did => did !== MOD_PROXY_DID,
    ) as DidString[],
  )
}

export function configureModerationForGuest() {
  // This global mutation is *only* OK because this code is only relevant for testing.
  // Don't add any other global behavior here!
  switchToAppLabeler()
}

/**
 * Configure global app labelers and the account's cached labeler
 * subscriptions. Fully synchronous so session setup can apply labeler headers
 * in the same tick, before any request goes out.
 */
export function configureModerationForAccount(
  bundle: ModerationSession,
  account: SessionAccount,
) {
  // This global mutation is *only* OK because this code is only relevant for testing.
  // Don't add any other global behavior here!
  switchToAppLabeler()

  // The code below is actually relevant to production (and isn't global).
  const labelerDids = readLabelers(account.did)
  if (labelerDids) {
    applyLabelersToClient(bundle.appviewClient, labelerDids)
    applyLabelersToClient(bundle.chatClient, labelerDids)
  } else {
    // If there are no headers in the storage, we'll not send them on the initial requests.
    // If we wanted to fix this, we could block on the preferences query here.
  }
}

function switchToAppLabeler() {
  configureGlobalAppLabelers([MOD_PROXY_DID])
}
