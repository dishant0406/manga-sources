# Source audit and new sources

Date: 2026-12-28.

## 1. What was checked

Every shipped source was tested against the live site: popular or latest list, search, detail, chapters, pages, and the first page image with the referer the app sends.

| Source | Live result on 2026-12-28 |
| --- | --- |
| `arenascans` | List URLs were dead (returned zero cards); search, detail, chapters and pages worked. Fixed. |
| `asurascans` | Works: lists, search, detail, 78 chapters, 25 pages; first image HTTP 200. |
| `atumoe` | Works: lists, search, detail, 114 chapters, 142 pages; first image HTTP 200. |
| `demonicscans` | Works: lists, search, detail, 211 chapters, 2 pages; first image HTTP 200. |
| `dynastyscans` | Works: latest, search, detail, 10 chapters, 23 pages; first image HTTP 200. No popular list by design. |
| `mangadot` | Works: lists, search, detail, 1311 chapters, 27 pages; first image HTTP 200. |
| `mangafire` | Works: lists, search, detail, 224 chapters, 17 pages; first image HTTP 200. |
| `mangakatana` | Works: lists, search, detail, 37 chapters, 16 pages; first image HTTP 200 with the source referer. |
| `weebcentral` | Works: lists, search, detail, 201 chapters, 49 pages; first image HTTP 200. |

No source was fully dead, so none were removed.

## 2. Corrections to existing sources

`arenascans` moved its catalogue markup and paths:

- Popular and latest are no longer at `/manga/page/{page}/?order=...` (that path returns no cards). They are at `/?order=popular&paged={page}` and `/?order=update&paged={page}`; page 2 returns different cards.
- Home cards now put the newest chapter number in `.chfiv .fivchap`; search cards still use `.epxs`. The card `chapters` selector now handles both.
- Search still works at `/page/{page}/?s={term}` and the genre filter still works.
- Version raised from 6 to 7; fixtures re-recorded, including the genre filter.

The other eight sources needed no changes.

## 3. Candidates researched

Search was done across reader discussions (Reddit indexed results), publisher/platform lists, and community extension catalogues (Mihon/Keiyoushi, Inkdex, Kotatsu).

### Blocked or dead

| Candidate | Result |
| --- | --- |
| kagane.org, mangago.me, vyvymanga.net, manhuafast.net, toonily.com, kunmanga.com, manhwaclan.com | HTTP 403 Cloudflare `Just a moment...` check page. Cannot be read by the app. |
| bato.to | Closed page ("THIS WEBSITE HAS BEEN CLOSED"). |
| mangadex.org / api.mangadex.org | Browser verification challenge page. |
| manganato.com | Domain does not resolve. |
| mangakakalot.com, manganelo.com, mangareader.to | Timeout. |
| mangakakalot.gg | Home loads, but series page returned HTTP 403. |
| manhuasus.com | Redirects to an unrelated `choto.click` page. |
| mangabuddy.com | Redirects to `comizy.io`, a landing page with no readable catalogue in the response. |
| fanfox.net / mangafox.com | Timed out during probing. |
| manhwaz.com | Madara site; lists work for two pages, but page 3 returned 502 and page 200 returned 200, and search/list pagination is not exposed reliably. Not added. |
| mangaread.org | Same catalogue/template as manhwaz; same pagination issue. Not added. |

### Added (all live-verified with fixtures)

1. **ManhwaHQ** (`manhwahq.com`) — manhwa-focused, JSON API `/api/local-manga`:
   - popular: `?page={page}&per_page=24&sort=popular`
   - latest: `?page={page}&per_page=24&sort=latest`
   - search: `?page={page}&per_page=24&search={term}`
   - detail and all chapters: `?id={id}` (286 chapters for The Beginning After the End; 291 for Solo Max-Level Newbie)
   - pages: `img#page-*` on `/title/{series}/{urlCode}-{slug}`
   - Marked `nsfw: true` because the catalogue includes an Adult genre and explicit/uncensored entries.
2. **Mgeko** (`www.mgeko.cc`) — mixed manga/manhwa/manhua:
   - popular: `/browse-comics/?order=views&page={page}` (24 cards)
   - latest: `/jumbo/manga/?page={page}`
   - search: `/browse-comics/?page={page}&q={term}`
   - chapters: `/manga/{id}/all-chapters/` (complete list; tested with 82 and 41 chapters)
   - pages: `img.mgr-page` on `/reader/en/{id}/`; images come from two CDN path shapes (`/sv2/` and `/fastcdn/`), both handled; the credits image is excluded.
3. **ManhuaPlus** (`manhuaplus.com`) — manhua:
   - extends the `madara` theme
   - popular/latest/search/detail/chapters work with the theme
   - pages overridden to `div.reading-content img` because the reader uses several image wrappers (`.chapter-video-frame`, plain `.text-left`, gallery blocks)
   - tested Tales Of Demons And Gods (528 chapters, 9 pages) and Magic Emperor (956 chapters, 8 pages on latest, 214 on chapter 1)
4. **Mangapill** (`mangapill.com`) — manga only (site states it removed all manhwas):
   - latest: `/mangas/new` (50 cards; no next page)
   - search: `/search?q={term}`
   - detail/chapters: series page `/manga/{id}` (148 chapter links for Kagurabachi)
   - pages: `img.js-page` in `/chapters/{id}`; 16 pages tested; image CDN requires the Mangapill referer, which is the app default
   - no popular section because the site has no paginated popular list in the HTML.

## 4. Final working set

13 sources with live fixtures, in preference order for the request:

- Manhwa-heavy / mixed: `asurascans`, `atumoe`, `arenascans`, `demonicscans`, `mangadot`, `manhwahq`, `mgeko`, `mangafire`, `mangakatana`, `weebcentral`
- Manga (also mixed): `dynastyscans`, `mangapill`, `mgeko`, `weebcentral`, `mangafire`, `mangakatana`
- Manhua: `manhuaplus`, plus manhua titles inside the mixed sources

Every source has at least one list and search, detail, chapters and pages verified live. Fixtures are recorded from the live sites and `check-all.sh` passes.
