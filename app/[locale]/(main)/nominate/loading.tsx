import HouseScrollFooter from '@/components/HouseScrollFooter';

/**
 * Nominate loading — a clean page the moment the link is clicked.
 * Left empty so the page's own entrance plays once.
 */
export default function NominateLoading() {
  return (
    <div className="relative flex min-h-[calc(100dvh-56px)] w-full flex-col bg-white text-[#0B0B0C]">
      <div className="flex-1" />
      <HouseScrollFooter />
    </div>
  );
}
