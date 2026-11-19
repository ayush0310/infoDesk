/** Lower-case, strip accents and punctuation so "Dr. Meena" matches "meena". */
export function normalise(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Every word of the query must appear in one of the fields. */
export function matches(query: string, fields: (string | null | undefined)[]): boolean {
  const words = normalise(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalise(fields.filter(Boolean).join(' '));
  return words.every((w) => haystack.includes(w));
}
