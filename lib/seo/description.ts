const MAX = 160;

/** Teaser, then as many whole sentences of the longer text as fit in a search result. */
export function searchDescription(teaser?: string | null, body?: string | null): string {
  let out = clean(teaser);
  const sentences = clean(body).match(/[^.!?。！？।]+(?:[.!?。！？।]+["”’»)」』]*|$)/g) ?? [];
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence || out.includes(sentence)) continue;
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > MAX) {
      if (out.length >= 60) break;
      return shorten(next);
    }
    out = next;
  }
  return out;
}

/** One line, without the *italics* marks. */
export function clean(text?: string | null): string {
  return (text ?? '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
}

function shorten(text: string): string {
  const cut = text.slice(0, MAX - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > MAX * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–—]+$/, '')}…`;
}
