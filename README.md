![PaperBoy — Your news. Your rhythm.](docs/images/hero.png)

# PaperBoy

A personal RSS newspaper for any topic you choose. Dispatch puts the lead, short reads and stories worth your time in editorial columns. Condensed offers a focused headline stream.

**[Open PaperBoy on Sites](https://nocturne-news.benclawbot.chatgpt.site)** · Public app, with ChatGPT sign-in (each reading library remains private)

## Read your way

| Magazine | Condensed |
| --- | --- |
| A serif newspaper layout with a lead, briefs, a reading column and publisher photography. | A focused stream of headlines, source names and small thumbnails. |

![Dispatch newspaper layout](docs/images/dispatch.png)

![Automatic RSS suggestions for a new topic](docs/images/topics.png)

![Light condensed layout](docs/images/condensed-light.jpg)

<details>
<summary>See the phone layout</summary>

<img src="docs/images/mobile.jpg" alt="PaperBoy magazine at phone width" width="390" />

</details>

- Dark and light themes; appearance and layout remembered on your device.
- Add and remove your own topics, starting with AI, Tech and Crypto; Saved, personalized and newest-first views.
- Adding a topic automatically searches for matching RSS feeds and validates readable, recent content before suggesting sources to follow.
- Twelve curated sources, seven followed initially, plus your own RSS and Atom feeds.
- Website feed discovery, categories, pause controls and removal.
- Publisher excerpts, original-story links, bookmarks and likes. Removing a topic unfollows its feeds and keeps saved stories.
- More stories and article previews find missing publisher images, download them through the server, and retain their metadata across refreshes. Direct images have a server download fallback; publishers without accessible images keep a placeholder.
- Recommendations that adapt to stories you open and like. Pause or reset learning at any time.
- Responsive layouts, accessible controls, and loading, empty and error states.

## Good sources come first

The initial mix includes MIT Technology Review, Simon Willison, The Verge, Ars Technica, BBC Technology, CoinDesk and Decrypt. Discover also offers Hugging Face, the Ethereum Foundation, OpenAI, TechCrunch AI and WIRED. Independent reporting, expert analysis and company sources are labelled separately.

All twelve catalog feeds were retrieved and parsed during validation. PaperBoy uses actual dates and image metadata, removes tracking parameters, combines repeated URLs or matching headlines, and filters explicitly sponsored categories and coupon-code posts. It does not fact-check articles. Publisher availability, metadata and paywalls vary.

Read the [source notes](docs/feeds.md) for selection criteria and limitations.

## Personalization and privacy

Ranking balances freshness, topic keywords, source affinity and variety. Likes carry more weight than opened previews; older signals decay. The first fifteen stories allow at most three from a source when enough alternatives exist. Bookmarks preserve story snapshots even after a feed is removed.

Ranking runs on the server without an external AI model or API key. Opening a preview records an interest signal. Reading time and activity on publishers’ websites are not tracked. Reset clears openings and likes while keeping sources and bookmarks.

Feeds refresh on opening and every ten minutes while the app is visible. A shared cache holds public feed content; followed feeds and reading signals are account-specific. Failed refreshes can use the last successful cache and display a source status.

## Architecture

| Layer | Implementation |
| --- | --- |
| Interface | React 19, TypeScript, Fraunces, Manrope, Space Mono, Lucide and accessible Radix primitives |
| Framework | Vinext and Vite, with Next-compatible App Router APIs |
| Hosting | Sites, deployed as a Cloudflare Worker |
| Storage | D1 SQLite; Drizzle schema and tracked SQL migrations |
| RSS | Server-side HTTPS fetching and `fast-xml-parser` for RSS, Atom and RDF |
| Identity | ChatGPT sign-in through Sites; user-scoped data |

Optional WebMCP tools expose reading-library inspection, validated feed addition and layout selection in supporting browsers.

## Develop

Requirements: Node.js 22.13+ and pnpm 11.25.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The portable profile uses port 5173. Sites-managed workspaces use the supervised preview. The execution profile and local database are ignored checkout-local state. Build the Worker configuration and initialize the local database with the tracked migration:

```sh
pnpm build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_past_killer_shrike.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_ordinary_nomad.sql
```

Production authentication relies on Sites dispatch validating identity and stripping untrusted headers. Do not expose this app through an arbitrary server that trusts caller-supplied identity headers. The internal `terminal.local` development preview has an isolated preview identity; it is disabled in production builds.

## Check and publish

```sh
pnpm check:news
pnpm exec tsc --noEmit
pnpm build
```

The news checks exercise the parser, ranking, discovery, image downloads and authenticated API against SQLite. They verify topic persistence and removal, saved images, legacy initialization and account isolation. The SQLite check needs Node.js 22.13+; newer Node releases may print an experimental SQLite notice. See the [validation report](docs/testing.md) for browser and persistence coverage.

Sites publishing uses its bundled workflow: build, commit and push the exact source state, package Worker output, save a version, and deploy to the selected audience. The portable public `.openai/hosting.json` preserves logical binding names; use your own Sites project identity for deployment, not the owner's live database.

## Project map

| Path | Purpose |
| --- | --- |
| `app/nocturne.tsx` | Reading interface and feed manager |
| `app/api/news/` | Authenticated news and preference API |
| `app/globals.css` | Responsive dark/light editorial design |
| `lib/rss.ts` | Parsing, discovery and bounded retrieval |
| `lib/ranking.ts` | Personalization and source variety |
| `lib/sources.ts` | Curated catalog |
| `db/` and `drizzle/` | Schema and SQL migrations |
| `docs/` | Source notes, validation and screenshots |

Internal `nocturne` filenames retain the design concept’s working name. The published app is **PaperBoy**.

[Asset credits](docs/asset-credits.md) · Game artwork and publisher imagery belong to their respective rights holders.
