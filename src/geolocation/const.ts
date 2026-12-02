import {GEOLOCATION_URL} from '#/env'
import {type Geolocation} from '#/geolocation/types'

/**
 * Empty unless `EXPO_PUBLIC_GEOLOCATION_URL` is set: the client IP is never sent
 * to Bluesky's geolocation service, so the country is unknown by default.
 */
export const GEOLOCATION_SERVICE_URL = GEOLOCATION_URL
  ? `${GEOLOCATION_URL}/geolocation`
  : ''

/**
 * Default geolocation config.
 */
export const FALLBACK_GEOLOCATION_SERVICE_RESPONSE: Geolocation = {
  countryCode: undefined,
  regionCode: undefined,
  city: undefined,
}
