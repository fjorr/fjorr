# Fjorr

Short films about the world's greatest stories, plus an archive of related cultural artifacts and a paid membership ("Fjorr membership"; the code and database still say "bureaux", its old name). Production: www.fjorr.com.

Stack: Next.js 16 (App Router) + React 19, TypeScript, Tailwind 3, Supabase (Postgres + auth + Edge Functions), Mux video, Stripe, next-intl, GSAP. Hosted on Vercel.

README.md has deeper background but is partly outdated (it still describes `app/(main)/` and a root `middleware.ts`). Trust the code over the README.

## Commands

```bash
npm run dev          # http://localhost:3000
npm run build
npm run lint
npx tsc --noEmit     # type-check
npm test             # node test runner via tsx; files are listed explicitly in package.json
```

When adding a `*.test.ts`, add it to the `test` script — it is not globbed.

## Layout

- `app/[locale]/` — all localized pages. Route groups: `(main)` (standard chrome: home, film, search, account, membership, slate, nominate, legal…) and `(exhibition)` (artifact pages with their own themed chrome).
- `app/(gate)` site password, `app/(embed)` embeddable player, `app/(mock)` temporary pitch pages for another client (Story Inc; not part of Fjorr, remove only when Thor says), `app/api/*` route handlers (gate, stripe, bureaux, feed, film-view…).
- `proxy.ts` (root) — Next 16's middleware: apex→www redirect, site password gate, next-intl routing, Supabase session refresh, security headers.
- `components/` — flat list of feature components; `components/house/` is the current home/film/sheet "house" design; `components/ui/` shadcn primitives.
- `lib/` — server actions (`*-actions.ts`), domain logic, Supabase clients (`lib/supabase/`).
- `messages/*.json` — UI strings for 11 locales (`i18n/config.ts`). English is the source; add new keys to every locale file.
- `supabase/migrations/` — SQL migrations; `supabase/functions/translate-*` — Edge Functions that fill `*_translation` tables. See `supabase/README.md` (always pass `--workdir /Users/thor/code/fjorr` to the CLI).

## Conventions

- Branch flow: work lands on `staging` first, then is promoted to `main` (production). Don't push to `main` without being asked.
- Commit messages: one plain-English sentence in imperative mood ending with a period, describing the user-visible change (e.g. "Ship browse under the home hero, titled artifact rails, and the centered film column to staging.").
- Site gate (`SITE_GATE_ENABLED`, `SITE_PASSWORD`) stays on for staging and production until public launch.
- Secrets live in `.env.local` (git-ignored). Never commit env files or expose `SUPABASE_SERVICE_ROLE_KEY` / Stripe secret keys to client code.
- Media (posters, heroes) is served from `media.fjorr.com`; image fields: `blok_tall` poster, `blok_ogrf` OG image, `hero_wide`/`hero_clsx`/`hero_tall` heroes.
- Film "why it's here" copy follows the `fjorr-curatorial-voice` skill.
