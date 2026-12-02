import {logger} from '#/logger'
import {GIF_KLIPY_PROXY_HOST, GIF_TENOR_PROXY_HOST} from '#/env'

/**
 * Rewrites a provider's CDN URL (Tenor or Klipy) to the corresponding
 * configured proxy hostname. Leaves unrecognized hosts untouched.
 */
export function gifPreviewUrl(gifUrl: string) {
  try {
    const url = new URL(gifUrl)
    if (url.hostname === 'media.tenor.com' && GIF_TENOR_PROXY_HOST) {
      url.hostname = GIF_TENOR_PROXY_HOST
      return url.href
    }
    if (url.hostname === 'static.klipy.com' && GIF_KLIPY_PROXY_HOST) {
      url.hostname = GIF_KLIPY_PROXY_HOST
      return url.href
    }
    return gifUrl
  } catch (e) {
    logger.debug('invalid url passed to gifPreviewUrl()')
    return ''
  }
}

/**
 * Rewrites a KLIPY static CDN URL through the configured proxy so
 * downstream consumers can route requests through it.
 */
export function klipyUrlToBskyGifUrl(klipyUrl: string) {
  let url
  try {
    url = new URL(klipyUrl)
  } catch (e) {
    logger.debug('invalid url passed to klipyUrlToBskyGifUrl()')
    return ''
  }
  if (GIF_KLIPY_PROXY_HOST) url.hostname = GIF_KLIPY_PROXY_HOST
  return url.href
}
