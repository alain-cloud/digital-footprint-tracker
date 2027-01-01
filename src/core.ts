export function parse(raw: string, mode: number) {
  const s = raw.trim();
  const profile = s.match(/^https:\/\/github\.com\/([a-z0-9-]{1,39})\/?$/i);
  const handle = s.match(/^@([a-z0-9_-]{1,39})$/i);
  if (profile || handle)
    return {
      name: (profile || handle)![1]!,
      type: profile ? "profile" : "handle",
    };
  if (mode || !/^\p{L}[\p{L}\p{M} ’'.-]{1,79}$/u.test(s)) return null;
  return { name: s, type: "name" };
}
export function compare(job: string, docs: string[]) {
  const words = (s: string) =>
    new Set(s.toLowerCase().match(/[\p{L}\d]+(?:[+#]+|\.\w+)?/gu));
  const vocabulary = words(
    "typescript javascript python java rust go c++ c# react astro vue docker kubernetes sql terraform aws css html node.js php angular swift kotlin ruby linux git graphql postgresql azure",
  );
  const offer = words(job),
    index = docs.map(words);
  return [...offer]
    .filter((w) => vocabulary.has(w))
    .map((w) => ({
      w,
      refs: index.flatMap((d, i) => (d.has(w) ? [i + 1] : [])),
    }));
}
