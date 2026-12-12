// Readable ids for things people name: "Ana Souza" → "ana-souza", "Pix
// through the chatbot" → "pix-through-the-chatbot". They make the database,
// the URLs and the tests easy to read, and they never change once given,
// even if the thing is renamed or removed.

// `isTaken` says whether an id is already used; the first free one of
// "name", "name-2", "name-3"… is returned.
export function readableId(name: string, isTaken: (id: string) => boolean): string {
  const base: string = slugOf(name);
  let candidate: string = base;
  let suffix: number = 2;
  while (isTaken(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function slugOf(name: string): string {
  // NFD splits "ã" into "a" plus a combining tilde (U+0303); the combining
  // marks (U+0300 to U+036F) are then dropped, leaving plain letters.
  const withoutAccents: string = name.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const slug: string = withoutAccents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug === "" ? "item" : slug;
}
