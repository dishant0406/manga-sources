# Source eligibility audit

Audit date: 2026-11-28.

## 1. Decision

Pepper&Carrot passed every repository gate and is now implemented.

MangaDex is the closest modern-manga candidate. It permits third-party projects under conditions, but its current API rules require image proxying. Akidev's mobile clients load image URLs directly. No manga image proxy exists in Akidev.

## 2. Implemented source: Pepper&Carrot

Permission: explicit open license.

License: Creative Commons Attribution 4.0.

Policy: https://www.peppercarrot.com/en/about/index.html#license

API documentation: https://peppercarrot.com/en/documentation/130_API.html

Facts:

- The official API documentation invites applications to use the episode index and image paths.
- The catalog returns all 39 episodes with titles, covers, and publication dates.
- Each episode page returns its ordered page image URLs without browser JavaScript.
- The source supports 70 language options.
- The series details show David Revoy, the CC BY 4.0 license, the official website, and a no-changes notice.
- The episode pages retain their translation and contributor credits.
- `robots.txt` excludes cache and maintenance paths, not the comic pages used by this source.

Verification:

- Popular and latest return 39 cards and correctly report no next page.
- Chapters return 39 unique entries, newest first, with dates.
- Episode 39 returns 13 ordered images.
- Episode 20 returns eight ordered images.
- Episode 1 returns five valid JPEG images.
- A French episode page returns eight French page images.
- Five live fixture calls passed.

No search section is present because the site has no search endpoint.

## 3. MangaDex

Permission: conditional.

Policy: https://api.mangadex.org/docs

Required conditions:

- Credit MangaDex.
- Credit scanlation groups when chapters are shown.
- Honor written removal requests from active group leaders.
- Run no ads.
- Sell no access to API content.
- Respect request limits.
- Use a descriptive User-Agent.
- Proxy image requests for users.

Akidev meets the no-ads and no-paid-content conditions. Its manga clients contain no advertising or billing code.

Technical evidence from 2026-11-28:

- `GET /manga` returned catalog data without an account.
- `GET /manga/{id}/feed` returned chapter data.
- `GET /at-home/server/{chapterId}` returned an image base URL, hash, and filenames.
- A direct image request returned HTTP 200 and a valid PNG page.
- The request used only the descriptive client User-Agent.

Policy blocker: https://api.mangadex.org/docs/2-limitations/

The policy says that hotlinked images receive a wrong response and that clients must proxy image requests. A successful command-line request does not grant a native-app exception.

Required action before implementation:

1. Add a compliant manga image proxy, or obtain written permission for direct native-app image loads.
2. Add MangaDex and scanlation-group credit to the app.
3. Add a process for group removal requests.
4. Add image success and failure reporting, or obtain written confirmation that it is optional for this client.
5. Re-probe and record fresh fixtures.
6. Recheck guest limits and authentication support.
7. Keep `chapter.data` in its returned order. Do not apply the expression `sort` step.

The old source in commit `db77092` used direct image URLs. Do not restore it unchanged.

## 4. Official services

| Service | Permission result | Technical result | Decision |
| --- | --- | --- | --- |
| MANGA Plus | No independent reader grant | JavaScript app and protobuf API. XOR and image descrambling are unsupported. | Exclude. |
| VIZ Manga and Shonen Jump | Written consent required for robots and scraping | No public reader API found. | Exclude. |
| WEBTOON | Unauthorized crawling and scraping prohibited | Viewer image URLs were not found in the initial HTML. | Exclude. |
| Omoi | Robots, scrapers, automated access, and data extraction prohibited | Public metadata exists. Page image lists were not found. | Exclude. |
| Manta | No third-party reader grant | App shell and access checks prevented a complete plain-response path. | Exclude. |
| Tappytoon | Automated systems and offline readers prohibited | No public reader API found. | Exclude. |
| INKR Comics and GlobalComix | Automated readers and data extraction prohibited | No complete chapter image API found. | Exclude. |
| K MANGA | Copying and reproduction prohibited | Chapter page ended with a JavaScript loading state. | Exclude. |
| Lezhin | Personal use only, with no reader sublicense | No public reader API found. | Exclude. |
| Manga UP | Copying, scraping, and unauthorized data mining prohibited | Chapter page returned a JavaScript bootstrap. | Exclude. |
| LINE Manga | Use beyond the service and improper bots prohibited | Regional access check returned HTTP 412. | Exclude. |
| Naver Series and Naver Webtoon | No third-party reader grant | Chapter lists did not load in the tested response. | Exclude. |
| KakaoPage | No third-party reader grant | Only navigation and account markup appeared in the tested response. | Exclude. |
| Ridibooks | Bots, scraping, and unauthorized extraction prohibited | No public reader API found. | Exclude. |
| BOOKWALKER | Official catalog feeds only | RSS contains catalog and cover data, not chapter images. | Metadata only. |

Policy sources:

- MANGA Plus: https://mangaplus.shueisha.co.jp/static/terms/eng
- VIZ: https://www.viz.com/terms
- WEBTOON: https://www.webtoons.com/en/terms
- Omoi: https://www.omoi.com/terms
- Manta: https://help.manta.net/hc/en-us/articles/360056568354-Terms-of-Service
- Tappytoon: https://app.tappytoon.com/terms
- GlobalComix: https://globalcomix.com/terms-of-use
- K MANGA: https://cdn.kmanga.kodansha.com/static/etc/rule_20250618110820faeeb8300e85b22557a755bc29219194.html
- Lezhin: https://www.lezhinus.com/en/policy/terms
- Manga UP: https://global.manga-up.com/webview/rule_web
- LINE Manga: https://terms2.line.me/linemanga_agree?lang=ja
- Naver: https://member.webtoon.naver.com/policy/terms
- KakaoPage: https://page.kakao.com/policy/terms
- Ridibooks: https://policy.ridi.com/legal/terms/
- BOOKWALKER: https://bookwalker.jp/info/eula/ and https://help.bookwalker.jp/faq/301

## 5. Scanlation and aggregation sites

On 2026-11-28, the user explicitly requested these sources before confirming legal permission. MangaFire, MangaKatana, and Weeb Central were therefore implemented for technical verification. Their publisher or owner permission remains pending. Their presence in this repository is not evidence of a license.

| Site | Current result | Permission result | Decision |
| --- | --- | --- | --- |
| Weeb Central | Active website | No content license or third-party reader grant found. | Added at the user's request. Permission pending. |
| MangaKatana | Active website | No content license or third-party reader grant found. | Added at the user's request. Permission pending. |
| MangaHub | Cloudflare check blocks public reading. | No reader grant found. | Not added. |
| Qi Manga | Public catalog and pages work. Chapter API uses cursor pagination, which the engine does not support. | Terms claim content rights. No reader grant found. | Not added. A complete chapter list cannot be returned. |
| MangaFire | Active website with chapters and pages | Third-party aggregated content. No reader grant found. | Added at the user's request. Permission pending. |
| Mangakakalot | Chapter page returns a Cloudflare check. | MangaGoku permits personal use only. No reader grant found. | Not added. |
| ManhuaTop | Public series page returns HTTP 503 with a Cloudflare challenge. | No open license or reader grant found. | Not added. |
| Naver Webtoon | Korean official service | No reader grant. Robots rules exclude important paths. | Exclude. |

Implemented-source verification:

- MangaFire: 18 fixture calls, 0 failed. Two series return 204 and 815 chapters. Latest and middle chapters return ordered pages.
- MangaKatana: 8 fixture calls, 0 failed. Martial Peak returns 3,847 chapters. Latest, middle, and first chapters return 13, 12, and 20 ordered pages.
- Weeb Central: 8 fixture calls, 0 failed. Solo Leveling returns 201 chapters. Latest, middle, and first chapters return 49, 51, and 12 ordered pages.

Hard blockers:

- MangaHub: HTTP 403 with `Just a moment...` and `cf-chl`.
- Qi Manga: `the-hero-returns` has 181 chapters. The first response returns 30. The API rejects offsets and requires a cursor for the next response.
- Mangakakalot: `/manga/damn-reincarnation/chapter-102` returns HTTP 403 with `Just a moment...` and `cf-chl`.
- ManhuaTop: `/manga/solo-leveling/` returns HTTP 503 with a Cloudflare challenge script.

No access control, captcha, login, or paywall was bypassed.

Evidence:

- Weeb Central: https://weebcentral.com/faq and https://weebcentral.com/robots.txt
- MangaKatana: https://mangakatana.com/ and https://mangakatana.com/robots.txt
- MangaHub: https://mangahub.io/terms and https://mangahub.io/robots.txt
- Qi Manga: https://qimanga.com/terms-of-service and https://qimanga.com/dmca-policy
- ComicK: https://comick.statuspage.io/ and https://comick.dev/landing and https://api.comick.dev/docs/
- MangaFire: https://mangafire.cc/about and https://mangafire.cc/terms
- MangaGoku: https://www.mangagoku.com/terms-condition
- ManhuaTop: https://manhuatop.org/digital-millennium-copyright-act

## 6. Open-license alternatives

Wikimedia Commons and Internet Archive contain historical public-domain material. They do not provide a modern manga or manhwa reading catalog with ordered chapters.

The Metropolitan Museum of Art permits unrestricted use of its Open Access data and public-domain images under CC0. Its API needs no key and allows 80 requests per second. Evidence: https://metmuseum.github.io/

Fact: the Hokusai manga search returned 20 objects. Eighteen were public-domain Hokusai works with images. One result was unrelated, and one was not public domain.

Blocker: the Met search endpoint returns only object IDs. Card titles, authors, covers, and dates need a second object-record request. The current source format cannot join those two responses. A fixed ID list would become stale and would hide new records. Do not add one.

The National Diet Library exposes ordered IIIF page URLs, but its manifest uses keys that contain dots. The current expression engine cannot address those keys. A normalized mirror would add infrastructure without a current requirement.

Pepper&Carrot needs no such workaround because its catalog and episode pages provide all required fields directly.

Manga109 does not qualify. Its license limits use to academic research and forbids redistribution. Evidence: https://manga109.github.io/manga109-project-website/en/index.html

ComicFury does not qualify. Staff stated that no public API exists. Its terms prohibit public display and mirroring. Evidence: https://comicfury.com/forum/viewthread.php?id=51155 and https://comicfury.com/tos.php

Third-party manga APIs do not qualify when they scrape content without a rights grant.

## 7. Closed services

- Tapas ends service on March 31, 2027. Evidence: https://tapas.io/newsfeed/272
- Pocket Comics ended its English and French services on October 31, 2025. Evidence: https://animenewsnetwork.com/news/2025-06-16/pocket-comics-platform-ends-english-french-korean-services-on-october-31/.225638
- NETCOMICS ended its web and app services on December 29, 2024. Evidence: https://netcomics.com/announcement
- Reaper Scans announced a permanent shutdown. Evidence: https://reddit.com/r/manga/comments/1kiiqyd/reaperscans_is_shutting_down_after_cease_and

## 8. Delivered changes

- Added `sources/peppercarrot.json` and its live fixtures.
- Added `sources/mangafire.json`, `sources/mangakatana.json`, and `sources/weebcentral.json` with live fixtures.
- Added all four sources to the generated index and README source table.
- Repaired `.claude/skills/manga-sources/scripts/_cli.sh` to support the current engine path.
- Preserved support for the old engine path.
- Updated CI to build from the Akidev workspace root.
- Updated stale engine paths in the README and skill references.
- Added this eligibility report.

No source was created for a blocked site. No temporary source or fixture was left in the repository.

## 9. Verification

The full repository fixture suite passed:

- Arena Scans: 7 calls, 0 failed.
- Asura Scans: 19 calls, 0 failed.
- Atsumaru: 6 calls, 0 failed.
- Demonic Scans: 6 calls, 0 failed.
- Dynasty Scans: 10 calls, 0 failed.
- Flame Comics: 4 calls, 0 failed.
- Madara example: 5 calls, 0 failed.
- Madara protected example: 1 call, 0 failed.
- Pepper&Carrot: 5 calls, 0 failed.
- MangaFire: 18 calls, 0 failed.
- MangaKatana: 8 calls, 0 failed.
- Weeb Central: 8 calls, 0 failed.

Total: 102 calls, 0 failed.

The index freshness check passed.
