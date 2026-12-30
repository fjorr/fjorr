/** Film log loading — title, subhead, then a grid of posters. */
export default function FilmLogLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-56px)] w-full flex-col bg-[#F5F5F7] text-[#0B0B0C]">
      <main className="mx-auto w-full min-w-0 flex-1 px-5 py-8 sm:px-8 md:px-10 md:py-10">
        <div className="flex w-full flex-col items-center gap-8">
          <header className="flex w-full flex-col items-center gap-3">
            <div className="h-9 w-36 rounded bg-black/[0.06] sm:h-10 sm:w-44" />
            <div className="h-5 w-72 max-w-full rounded bg-black/[0.05]" />
          </header>

          <ul className="m-0 grid w-full list-none grid-cols-2 gap-x-3 gap-y-5 p-0 md:grid-cols-4 md:gap-x-4 md:gap-y-6 xl:grid-cols-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <li key={i} aria-hidden>
                <div className="aspect-[2/3] w-full rounded-[8px] bg-black/[0.06]" />
                <div className="mt-2 h-[17px] w-20 rounded bg-black/[0.05]" />
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
