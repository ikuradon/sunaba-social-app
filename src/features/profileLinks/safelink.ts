/**
 * The Safelink rule for a URL, from the same lookup that guards link taps, so
 * blocks T&S manage in Ozone apply when a link is added. Fails open: taps are
 * still checked, so a missing answer shouldn't stop someone saving.
 */
export function checkSafelink(
  url: string,
): Promise<'block' | 'warn' | 'whitelist' | 'none'> {
  /*
   * The lookup is Bluesky's (go.bsky.app), which sunaba does not use, so every
   * link has no rule.
   */
  void url
  return Promise.resolve('none')
}
