/** The three numbers of a version, "3.10.0"; null for anything else. */
const partsOf = (version: string): number[] | null =>
  /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version) ? version.split('.').map(Number) : null;

/** Whether `version` comes after `than`: 3.10.0 after 3.9.2. What is no version comes after nothing. */
export const isNewerVersion = (version: string, than: string): boolean => {
  const [a, b] = [partsOf(version), partsOf(than)];
  if (!a || !b) {
    return false;
  }
  const at = a.findIndex((part, i) => part !== b[i]);
  return at >= 0 && (a[at] ?? 0) > (b[at] ?? 0);
};
