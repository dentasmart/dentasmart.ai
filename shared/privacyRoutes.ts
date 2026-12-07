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
