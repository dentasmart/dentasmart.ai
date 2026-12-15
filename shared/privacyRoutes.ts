export const EMAIL_UNSUBSCRIBE_PATH_PATTERN = /^\/email\/unsubscribe\/[^/]+\/?$/;

export function isEmailUnsubscribePath(path: string): boolean {
  const cleanPath = path.split(/[?#]/, 1)[0];
  return EMAIL_UNSUBSCRIBE_PATH_PATTERN.test(cleanPath);
}

/** Calculator assumptions stay local even when general website tracking consent exists. */
export function isDentalCalculatorPath(path: string): boolean {
  const cleanPath = path.split(/[?#]/, 1)[0];
  return /^\/us\/compare-dental-costs\/?$/.test(cleanPath);
}

/** Resource navigators and quote inputs are private regardless of stored consent. */
export function isPrivateResourcePath(path: string): boolean {
  const cleanPath = path.split(/[?#]/, 1)[0];
  return /^\/us(?:\/(?:resources|treatment-plan-review|affordable-dental-care|dental-discount-plan-vs-insurance|organizations|personal-ai-dentist))?\/?$/.test(cleanPath)
    || /^\/guides\/how-to-read-dental-treatment-plan\/?$/.test(cleanPath)
    || /^\/dental-costs\/(?:dental-crown-cost|root-canal-cost|dental-implant-cost|dentures-cost)\/?$/.test(cleanPath);
}

/** Shared browser tracking boundary; unrelated routes retain their consent policy. */
export function isTrackingRestrictedPath(path: string): boolean {
  return isEmailUnsubscribePath(path) || isDentalCalculatorPath(path) || isPrivateResourcePath(path);
}
