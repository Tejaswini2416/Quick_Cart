/**
 * Escapes regex metacharacters so user search input can never trigger
 * unintended regex behavior or ReDoS patterns.
 */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generates a URL-safe slug from a product title.
 */
export function slugify(value = '') {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Tokenizes a string into lowercase alphanumeric words.
 */
export function tokenize(value = '') {
  return String(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

/**
 * Builds deduplicated word-prefix tokens (edge prefixes) for B-tree/multikey
 * autocomplete and prefix searches.
 *
 * NOTE: Prefix tokens match the START of words (e.g., "cam" matches "camera"),
 * NOT arbitrary mid-word substrings (e.g., "era" does NOT match "camera").
 */
export function buildSearchPrefixes({ name = '', brand = '', category = '', tags = [] }) {
  const sourceText = [name, brand, category, ...tags].join(' ');
  const tokens = tokenize(sourceText);
  const prefixes = new Set();

  for (const token of tokens) {
    const maxLen = Math.min(token.length, 15);
    for (let i = 2; i <= maxLen; i += 1) {
      prefixes.add(token.slice(0, i));
      if (prefixes.size >= 80) {
        return Array.from(prefixes);
      }
    }
  }

  return Array.from(prefixes);
}
