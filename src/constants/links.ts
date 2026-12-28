/**
 * Every outbound destination the app can open, in one place.
 *
 * These are the only URLs Spent ever hands to the OS, and the release APK has
 * no INTERNET permission, so opening one is always a hand-off to the browser,
 * never a request made by the app itself. Keeping them here means a moved
 * repository is a one-line edit with one place to review.
 */
export const GITHUB_REPO_URL = 'https://github.com/Noivkovceg/spent';

/** Where a bug is reported: the repository's public issues (Settings → Report a bug). */
export const BUG_REPORT_URL = `${GITHUB_REPO_URL}/issues`;

/** zero's own pages, which only its Pro sheet links to; Spent sells nothing and never shows it. */
export const PRIVACY_POLICY_URL = 'https://lossless.dev/zero/privacy';
export const TERMS_URL = 'https://lossless.dev/zero/terms';
