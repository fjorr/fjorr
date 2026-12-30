/** "Book 2016" under an artifact poster: the label leads in semibold, the date follows. */
export default function ArtifactCaption({ meta, onDark = false }: { meta: string; onDark?: boolean }) {
  const [lead, ...rest] = meta.split(' · ');
  return (
    <span
      className={`mt-2 flex min-w-0 items-center gap-2 font-sans text-[12px] font-medium leading-snug tracking-tight ${
        onDark ? 'text-white/55' : 'text-black/55'
      }`}
    >
      <span className={`truncate font-semibold ${onDark ? 'text-white' : 'text-[#0B0B0C]'}`}>
        {lead}
      </span>
      {rest.length ? <span className="shrink-0">{rest.join(' ')}</span> : null}
    </span>
  );
}
