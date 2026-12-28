# Manga and manhwa source research

Research date: 2026-11-28.

## 1. Scope and method

This report supports a decision about new sources for the Akidev source repository. It compares current reader favorites with the rules in `README.md:43-47`.

A source plugin is a JSON definition that asks a website for catalog data, chapter data, and page images. The repository permits a public API that welcomes third-party readers or work under an open license.

The research used four evidence channels:

- Public web search and current service pages.
- Reddit reader discussions found through search results.
- Mihon, Inkdex, Paperback, and Kotatsu source catalogs.
- Official API documents, terms, licenses, and shutdown notices.

Reddit returned a browser block when fetched directly. Reddit evidence in this report comes from indexed search excerpts. No account was created. No access control was bypassed.

A Fact has direct source support. An Inference is a conclusion from the evidence. An Assumption is a working choice that needs review.

## 2. Current repository baseline

Fact: `index.json` contains six sources:

- Arena Scans.
- Asura Scans.
- Atsumaru.
- Demonic Scans.
- Dynasty Scans.
- Flame Comics.

Fact: commit `db77092` added MangaDex to this repository. Fact: `.claude/skills/manga-sources/references/engine.md:91` also identifies an older copy in the Akidev repository at `74f6723^`. This makes MangaDex cheaper to restore than a new port.

Inference: Keep the current six sources. Add MangaDex first if its policy conditions can be met. Do not replace the current sources with general aggregators.

## 3. Ranked legal source shortlist

### 1. Pepper&Carrot

Site: https://www.peppercarrot.com/

Best use: Open-license fantasy webcomics in 70 languages.

Facts:

- The comic uses Creative Commons Attribution 4.0.
- The official API documentation supports third-party applications.
- The catalog returns 39 episodes.
- Episode pages return ordered page images in the initial HTML.
- The source is implemented and verified.

Evidence:

- https://www.peppercarrot.com/en/about/index.html#license
- https://peppercarrot.com/en/documentation/130_API.html
- https://www.peppercarrot.com/0_sources/episodes.json

### 2. MangaDex

Site: https://mangadex.org/

Best use: General manga, several languages, fan translations, and some official uploads.

Facts:

- The API docs explicitly welcome third-party projects: https://api.mangadex.org/docs
- The API requires credit for MangaDex and scanlation groups. It also requires support for group removal requests.
- The API prohibits ads and paid access to API content. Donations are allowed.
- `GET /manga` supports catalog search without authentication: https://api.mangadex.org/docs/03-manga/search
- `GET /manga/{id}/feed` returns chapter data: https://api.mangadex.org/docs/04-chapter/feed
- `GET /at-home/server/{chapterId}` returns the image base URL, hash, and ordered filenames: https://api.mangadex.org/docs/04-chapter/retrieving-chapter
- The API allows about five requests per second per IP address: https://api.mangadex.org/docs/2-limitations
- A live API request on 2026-11-28 returned manga data without an account.
- MangaDex now limits guests to ten chapters per day and restricts advanced search: https://forums.mangadex.org/threads/mangadex-development-update-api-abuse-enforcement.2632314

Inference: This is the strongest new legal candidate. It can supply catalog, detail, chapter, and page metadata. The app must remain free and ad-free for this content. It must show credits and provide a removal-request path.

Risk: MangaDex requires image proxying for distributed clients. Akidev has no image proxy. Direct native-app image loads need a policy answer before release. The current at-home flow also differs from older definitions.

Reader signal: Readers often recommend MangaDex for language choice and its reader. They also report takedowns and maintenance.

Evidence:

- https://reddit.com/r/manga/comments/1rets1m/guys_where_do_you_read_manga_for_free
- https://reddit.com/r/manga/comments/1og1qrt/best_site_to_read_manga

### 3. MangaUpdates, metadata only

Site: https://www.mangaupdates.com/

API: https://api.mangaupdates.com/

Best use: Series discovery, metadata, release tracking, and scanlator information.

Fact: MangaUpdates states that most API functions are public and need no account. Fact: its staff announced the API for third-party development.

Inference: This is a useful discovery or metadata service. It does not supply licensed chapter page images. It cannot replace a reading source in the current six-section format.

Evidence:

- https://api.mangaupdates.com/
- https://www.mangaupdates.com/topic/f0ghpti/mangaupdates-api-released

### 4. Wikimedia Commons, limited historical collection

Site: https://commons.wikimedia.org/

Best use: A small collection of public-domain historical manga images.

Fact: Commons accepts public-domain and freely licensed media. Fact: it holds Hokusai Manga pages.

Evidence:

- https://commons.wikimedia.org/wiki/Commons:Licensing
- https://commons.wikimedia.org/wiki/File:Hokusai-MangaBathingPeople.jpg

Inference: A historical collection needs item-level license checks and manual page order. It does not meet the need for modern manga or manhwa.

### 5. Internet Archive, limited historical collection

Site: https://archive.org/

Best use: Public-domain historical manga scans.

Fact: the developer portal supports API integration. Fact: automated requests need a descriptive User-Agent and rate-limit compliance.

Evidence:

- https://archive.org/developers/
- https://archive.org/developers/bots.html

Inference: A curated collection needs item-level rights checks and page-order work. It is not a general modern manga or manhwa source.

## 4. Popular legal reading services

These services are good reader recommendations. They are not approved plugin candidates under the current repository rule.

| Rank | Service | Best content | Reader opinion | Repository decision |
| --- | --- | --- | --- | --- |
| 1 | MANGA Plus | Shueisha manga and simulpub | Readers praise update speed and catalog breadth. They report ads, desktop navigation problems, and image quality concerns. | Needs written permission and an engine change. The current community parser uses protobuf, XOR decoding, and image descrambling. |
| 2 | VIZ Manga and Shonen Jump | Jump catalog and broader VIZ manga | Readers value backlog access and the subscription catalog. They report regional limits and desktop interface problems. | VIZ requires prior written consent for robots, scraping, and data mining. |
| 3 | WEBTOON | Korean webtoons, manhwa, and Canvas | Readers praise free access and catalog size. They report ads, coin costs, and locked completed series. | WEBTOON prohibits unauthorized crawling, scraping, and automated compilation. |
| 4 | Omoi, formerly Azuki | Licensed manga | Readers like the subscription model and Kodansha expansion. Some report a smaller catalog and incomplete series coverage. | Its terms prohibit robots, scrapers, automated access, and data extraction. |
| 5 | Manta | Manhwa, especially romance | Readers like its subscription catalog. Current readers report mixed membership and gem rules, plus a changing Unlimited library. | Good reader service. No third-party reader API grant was found. |
| 6 | Tappytoon | Official manhwa and webtoons | Readers recommend its catalog. They report high costs for long catch-up reading. | Its terms prohibit automated systems and offline readers. |
| 7 | INKR Comics | Manga, manhua, and webtoons | Readers like the mixed catalog. They report coin complexity and incomplete catalogs. | GlobalComix acquired INKR. GlobalComix prohibits automated readers and data extraction. |
| 8 | K MANGA | Kodansha manga | Readers criticize points, ads, costs, and regional limits. Some praise zoom and pan. | Not a first-choice source. No third-party reader API grant was found. |
| 9 | Lezhin Comics | Manhwa and adult webtoons | Readers report high coin costs and regional differences. | Its terms grant personal use only and do not welcome third-party readers. |

Official and reader evidence:

- MANGA Plus: https://mangaplus.shueisha.co.jp/ and https://reddit.com/r/manga/comments/1knj4hk/best_digital_platform
- VIZ: https://www.viz.com/vizmanga and https://www.viz.com/shonenjump
- VIZ terms: https://viz.com/terms
- WEBTOON: https://www.webtoons.com/en/ and https://reddit.com/r/manhwa/comments/1tv6mdp/meme_just_let_me_do_my_own_thing
- WEBTOON terms: https://www.webtoons.com/en/terms
- Omoi: https://www.omoi.com/ and https://omoi.com/faq and https://www.omoi.com/terms
- Omoi reader discussion: https://reddit.com/r/manga/comments/1p93t83/news_omoi_kicks_off_black_friday_with_hundreds_of
- Manta: https://manta.net/en and https://reddit.com/r/MantaComics/comments/1wd38sn/new_to_manta_dont_understand_the_membership_and
- Tappytoon: https://www.tappytoon.com/en/comics/discover
- Tappytoon terms: https://app.tappytoon.com/terms
- INKR Comics: https://comics.inkr.com/
- INKR reader discussion: https://reddit.com/r/manga/comments/1d6hdm9/best_options_to_read_manag
- K MANGA: https://kmanga.kodansha.com/ and https://reddit.com/r/manga/comments/1p6m4yb/has_k_manga_gotten_better
- Lezhin: https://www.lezhinus.com/en and https://www.lezhinus.com/en/policy/terms

MANGA Plus parser evidence:

- https://github.com/Kotatsu-Redo/kotatsu-parsers-redo/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/all/MangaPlusParser.kt
- The parser states that responses use protobuf. It also uses XOR decoding and image descrambling.
- Akidev supports none of these methods today. See `README.md:438-451`.

GlobalComix policy evidence:

- https://globalcomix.com/terms-of-use
- The terms prohibit robots, offline readers, scraping, data mining, and data extraction.
- https://globalcomix.com/forums/threads/13401/faq-regarding-globalcomix-s-acquisition-of-inkr

Other official services that need permission:

- Manga UP. Its browser terms prohibit copying, scraping, redisplay, and unauthorized data mining: https://global.manga-up.com/webview/rule_web
- LINE Manga, Naver Series, KakaoPage, and Ridibooks. No public catalog-and-page API that welcomes third-party readers was found.
- BOOKWALKER. Its official CSV and RSS feeds provide catalog metadata, not chapter images: https://help.bookwalker.jp/faq/301

## 5. Popular scanlation and aggregation sites

These sites have strong reader communities. Their presence in an extension catalog does not prove legality or permission.

| Rank | Site | Reader signal | Main concern | Repository decision |
| --- | --- | --- | --- | --- |
| 1 | Weeb Central | Repeated praise for curation, translation, and image quality. | Legal status and automated-access permission remain unproven. | Research lead only. Needs permission before a source is written. |
| 2 | MangaKatana | Frequent use for English manga. | Page images come from a script array. Legal status remains unproven. | Research lead only. Needs permission and a live extraction test. |
| 3 | MangaHub | Readers report a broad English catalog. | Public pages responded during the eligibility audit. Legal status remains unproven. | Do not port. Revisit only after permission. |
| 4 | Qi Manga | Current manhwa releases and chapter pages. | The domain changed from QiScans and `qimanhwa.com`. Legal status remains unproven. | Research lead only. Record the domain change before any probe. |
| 5 | ComicK | Readers liked the former reader. | The official status page names `comick.dev` as the only official domain. It now operates as a tracker, not a chapter reader. | Exclude as a reader. Catalog API access does not grant image redistribution rights. |
| 6 | Naver Webtoon | Strong official Korean catalog. | Paid DailyPass episodes and regional rules. | Needs permission. A source must exclude paid episodes. |
| 7 | MangaFire | Frequent reader recommendations for English manga. | Aggregator rights and access controls remain unresolved. | Research lead only. |
| 8 | Mangakakalot | Frequent reader recommendations. | Aggregator rights and current domain identity remain unresolved. | Research lead only. |
| 9 | ManhuaTop | Readers report a large manhua catalog. | Rights and current domain identity remain unresolved. | Research lead only. |

Evidence:

- Weeb Central: https://weebcentral.com/ and https://reddit.com/r/mangapiracy/comments/1t0f868/best_mihon_sources_2026/
- MangaKatana: https://mangakatana.com/ and https://github.com/Kotatsu-Redo/kotatsu-parsers-redo/blob/master/src/main/kotlin/org/koitharu/kotatsu/parsers/site/en/MangaKatana.kt
- MangaHub: https://mangahub.io/ and https://reddit.com/r/PiracyBackup/comments/1sx80lg/title_please_tell_me_any_and_all_trusted_sources/
- Qi Manga: https://qimanga.com/ and https://github.com/inkdex/general-extensions/blob/0.9/stable/README.md
- ComicK status and current service: https://comick.statuspage.io/ and https://comick.dev/landing
- Naver Webtoon: https://comic.naver.com/ and https://github.com/keiyoushi/extensions-source/tree/main/src/ko/navercomic
- MangaFire and Mangakakalot discussion: https://reddit.com/r/mangapiracy/comments/1ru1ko5/what_are_some_good_manga_piracy_sites_mine_are_so

Extension catalogs used for discovery:

- https://github.com/keiyoushi/extensions-source
- https://github.com/inkdex/general-extensions
- https://github.com/Kotatsu-Redo/kotatsu-parsers-redo
- https://github.com/PaperbackExtensionRepo/Paperback-Extension-Repo-Compilation-List

Inference: These catalogs show that readers use the sites. They do not grant Akidev permission to read them.

## 6. Sites to exclude

### Closed or closing services

- Tapas. Fact: Tapas ends service on March 31, 2027. Existing Ink and unlocked content do not transfer to another Kakao service. Exclude it from a long-term source plan. Evidence: https://tapas.io/newsfeed/272 and https://tapas.io/newsfeed/271
- Pocket Comics. Fact: its English and French services ended on October 31, 2025. The former domain now serves unrelated football content. Evidence: https://animenewsnetwork.com/news/2025-06-16/pocket-comics-platform-ends-english-french-korean-services-on-october-31/.225638 and https://pocketcomics.com/
- NETCOMICS. Fact: its Android, iOS, and web services ended on December 29, 2024. Evidence: https://netcomics.com/announcement
- Reaper Scans. Fact: the group announced a permanent shutdown after a cease-and-desist notice. Evidence: https://reddit.com/r/manga/comments/1kiiqyd/reaperscans_is_shutting_down_after_cease_and

### Poor integration or policy fit

- GlobalComix. Its terms prohibit automated readers and data extraction. Do not integrate without written permission.
- ComicFury. Fact: staff stated that no public API exists. Its terms also limit reuse to personal viewing and prohibit public display or mirroring. Evidence: https://comicfury.com/forum/viewthread.php?id=51155 and https://comicfury.com/tos.php
- MangaDex without the required policy conditions. A paid app, ads, missing credits, or no removal process does not meet its API rules.
- Sites behind a browser block. Akidev has no web view and must not bypass access controls.
- Sites that fill chapters or pages only after browser JavaScript runs. Akidev cannot run that code.

## 7. Recommended action

1. Restore the old MangaDex definition from commit `db77092` for reference. Do not restore it unchanged. Re-probe the current API and record fresh fixtures.
2. Resolve the MangaDex image-proxy rule. Keep MangaDex content free and ad-free. Add credits, group names, and a removal-request process.
3. Use MangaUpdates for metadata or discovery if the app adds a metadata feature. Do not treat it as a chapter reader.
4. Ask official services for written API permission. Start with MANGA Plus, VIZ, and WEBTOON because readers recommend them most often.
5. Keep the scanlation sites on a research list. Do not write sources for them without clear permission.
6. Do not add Tapas, Pocket Comics, or NETCOMICS.

Assumption: Akidev can add credits, a removal process, and an image proxy without changing its core product model. This needs confirmation before MangaDex ships.

## 8. Evidence gaps

- Reddit pages could not be fetched directly. Reader opinions come from indexed excerpts.
- No subscriber counts or traffic ranks were used.
- No current title-by-title price comparison was done.
- No official public reader API was found for MANGA Plus, VIZ, WEBTOON, Omoi, Manta, K MANGA, LINE Manga, Naver Series, KakaoPage, or Ridibooks.
- The legal status of Weeb Central, MangaKatana, MangaHub, Qi Manga, MangaFire, Mangakakalot, and ManhuaTop was not established.
- A source catalog entry proves neither legality nor Akidev compatibility.

Final Step:

1. Build a private MangaDex technical probe. Do not ship it or use direct image loading in the app.
2. Draft permission requests for official services.
3. Probe MangaKatana and Weeb Central after permission.
4. Examine the evidence gaps.
