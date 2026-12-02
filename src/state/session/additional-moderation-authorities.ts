import {Client} from '@atproto/lex'
import {type DidString} from '@atproto/syntax'

import {MOD_PROXY_DID} from '#/env'

/**
 * Whether a labeler may appear in `atproto-accept-labelers`. Only sunaba's own
 * Ozone (`MOD_PROXY_DID`) is allowed; every other DID is dropped, wherever it came from.
 */
export function isAllowedLabeler(did: string): boolean {
  return did === MOD_PROXY_DID
}

/**
 * Apply the labeler allow-list. This is the single filter that subscriptions
 * from the PDS preferences, the local cache and the global app labelers all go
 * through before they can reach a request header or the UI.
 */
export function filterAllowedLabelers<T extends string>(
  dids: readonly T[],
): T[] {
  return dids.filter(isAllowedLabeler)
}

/**
 * Apply the labeler allow-list to the `moderationPrefs` read from the PDS, so a
 * saved subscription to any other labeler never reaches the UI, the cache or a
 * request header.
 */
export function filterModerationPrefsLabelers<
  T extends {labelers: {did: string}[]},
>(moderationPrefs: T): T {
  return {
    ...moderationPrefs,
    labelers: moderationPrefs.labelers.filter(l => isAllowedLabeler(l.did)),
  }
}

/**
 * Bluesky's regional moderation authorities are not used, so no authority is
 * non-configurable.
 */
export function isNonConfigurableModerationAuthority(_did: string) {
  return false
}

/**
 * Set the global app labelers on the lex `Client` static, which every client
 * reads, so a request carries the same `;redact` authorities whether or not
 * there is a session behind it. Anything outside the allow-list is dropped.
 *
 * It is a single global producer by design. The PDS client opts out with
 * `appLabelers: null` (see `clients.ts`) because that service takes no
 * moderation authorities. Appview and chat requests each carry one copy from
 * their respective clients.
 */
export function configureGlobalAppLabelers(dids: string[]) {
  Client.configure({appLabelers: filterAllowedLabelers(dids) as DidString[]})
}
