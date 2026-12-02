export type LogoVariant = 'default' | 'kawaii'

/**
 * sunaba has a single logo. The mascot variant belonged to Bluesky's logo and is
 * not offered, so this is always `default`; the hook stays so the callers do not
 * have to change.
 */
export function useLogoVariant(_allowVariants = true): LogoVariant {
  return 'default'
}
