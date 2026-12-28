# Validation report

## Dispatch update — 30 September 2026

- TypeScript validation and a production Worker build passed. New discovery, topic, image and persistence modules passed ESLint; existing UI/parser lint findings remain in the inherited code.
- Extended `check:news` runs the actual API SQL against SQLite: normalized topic names, duplicate prevention, arbitrary categories, removing default/custom topics without reseeding, preserved bookmarks, resolved images, legacy initialization and account isolation.
- Local D1 and browser: added Astronomy, automatically found working feeds from ScienceDaily, Nature, A&A and Astronomy Now, followed a suggestion, read the topic, reloaded it, removed it and confirmed the saved story remained.
- Real TechCrunch Minecraft article: recovered the missing publisher image, downloaded 70,282 bytes as WebP, and verified its URL survived refresh. The Dots article also displayed its downloaded image in the browser preview. More stories revealed another 25 rows and started missing-image lookup.
- Dispatch checked at desktop, 390px and 320px; magazine, condensed, topics and article dialogs, themes, source follow controls and viewport overflow. These are browser viewport checks, not physical-device tests.
- Original validation below describes the previous layout and its earlier environment limits.

## Automated checks

- TypeScript validation: `tsc --noEmit`.
- Production Vinext/Worker build with the Sites build helper.
- `scripts/check-news.mjs`: RSS, Atom, encoded images, excerpt cleanup, website discovery, unsafe URLs, private redirects, DTD rejection, canonical links, deduplication, source variety, learning relevance and paused learning.
- Separate publisher audit: downloaded and parsed all twelve catalog feeds. Raw publisher snapshots are excluded from the repository.

## Local API and persistence

Using isolated development identities and D1 state:

- Unauthenticated requests rejected before enabling the internal browser-preview identity.
- Seven initial feeds loaded. Opening, liking and saving persisted across reads.
- A second identity had no signals or bookmarks from the first. Mutating another user’s feed returned 404.
- Learning preference persisted; reset cleared openings and likes and preserved bookmarks.
- Pausing and removing feeds persisted. Removed defaults were not automatically re-created.
- Cross-origin mutations, unsafe URLs and invalid preference values rejected.

The supervised preview Worker could not reach external publishers. Persistence and browser tests used a local cache of actual feed responses retrieved in the separate publisher audit. This cache and local identities are excluded from deployment. Live production fetching depends on publisher accessibility from the hosted Worker.

## Browser checks

- Desktop dark magazine and light condensed layouts, publisher images and no horizontal overflow.
- Theme/layout switches, curated feed discovery, saving a story and the Saved view.
- Article preview with publisher excerpt, original-story link and subscription notice.
- App in real 390px and 320px iframe viewports, including condensed reading and feed preferences. No horizontal overflow in checked views. This is a viewport test, not a physical-device test.
- Phone layout refined to place the headline before the feature image.
- Actual screenshots saved in `docs/images/`.

The session advertised no WebMCP runtime, so optional tools were not tested end-to-end. Browser-extension metadata warnings were excluded from app error findings.
