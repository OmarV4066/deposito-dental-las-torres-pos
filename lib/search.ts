export function normalizeSearch(value: string) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function fuzzyScore(query: string, values: Array<string | null | undefined>) {
  const needle = normalizeSearch(query);
  if (!needle) return 1;

  const haystack = normalizeSearch(values.filter(Boolean).join(" "));
  if (!haystack) return 0;
  if (haystack.includes(needle)) return 100 - Math.min(haystack.indexOf(needle), 40);

  let score = 0;
  let cursor = 0;

  for (const char of needle) {
    const index = haystack.indexOf(char, cursor);
    if (index === -1) return 0;
    score += index === cursor ? 4 : 1;
    cursor = index + 1;
  }

  return score;
}

export function matchesSearch(
  query: string,
  values: Array<string | null | undefined>,
  threshold = 1
) {
  return fuzzyScore(query, values) >= threshold;
}
