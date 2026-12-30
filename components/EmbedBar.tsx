import { FjorrWordmark } from '@/components/brand/FjorrMarks';

/** Top of the embedded player: the film's name, and the Fjorr mark that opens it on fjorr.com. */
export default function EmbedBar({
  href,
  label,
  title,
  visible = true,
}: {
  href: string;
  /** What the mark does, for screen readers, e.g. "Watch on Fjorr". */
  label: string;
  title?: string | null;
  visible?: boolean;
}) {
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-4 bg-gradient-to-b from-black/60 to-transparent px-4 pb-10 pt-3.5 transition-opacity duration-300 ease-out sm:px-6 sm:pt-5 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden={!visible}
    >
      <span className="min-w-0 truncate font-sans text-[14px] font-semibold leading-[20px] tracking-tight text-white">
        {title}
      </span>
      <a
        data-ui-control="true"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        title={label}
        tabIndex={visible ? 0 : -1}
        className={`shrink-0 text-white transition-opacity hover:opacity-70 ${
          visible ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <FjorrWordmark className="h-[20px] w-[33px]" />
      </a>
    </div>
  );
}
