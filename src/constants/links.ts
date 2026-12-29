/**
 * Every outbound destination the app can open, in one place.
 *
 * These are the only URLs Spent ever hands to the OS: opening one is a hand-off
 * to the browser, never a request made by the app itself. (The one request it
 * can make, for a newer version, has its address in GitHub.kt.) Keeping them here means a moved
 * repository is a one-line edit with one place to review.
 */
export const GITHUB_REPO_URL = 'https://github.com/Noivkovceg/spent';

/** Where a bug is reported: the repository's public issues (Settings → Report a bug). */
export const BUG_REPORT_URL = `${GITHUB_REPO_URL}/issues`;

/** The newest version's page: what is new, and its file (Settings → Updates). */
export const NEWEST_RELEASE_URL = `${GITHUB_REPO_URL}/releases/latest`;

/** zero's own pages, which only its Pro sheet links to; Spent sells nothing and never shows it. */
export const PRIVACY_POLICY_URL = 'https://lossless.dev/zero/privacy';
export const TERMS_URL = 'https://lossless.dev/zero/terms';
