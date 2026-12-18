// node --test recs/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ageDays, ensureMeta, interleave, readableTitle, buildGenres, buildPicks, genreCandidates, genreFile, genresToSearch, genreWords, markGenres, searchPair, splitGenres, chooseInstagram, chooseReddit, chooseTikTok, chunks, findComments, findPosts, fit, fitMain, fromHashtag, fromSearch, fromTikTok, isComic, isNew, isRequest, justone, kindOf, limitPerAccount, merge, parseTitles, pool, prune, READ_DAYS, THREAD_DAYS, rank, redditPost, rotate, scoreItem, signBytes, similarity, slideLines, summarize, topComments, variants, wantsRecommendations } from "./recs.mjs";

test("similarity: same title, small typos, other titles", () => {
  assert.equal(similarity("Berserk", "berserk"), 1);
  assert.ok(similarity("Goodnight Punpun", "Oyasumi Punpun") < 0.8);
  assert.ok(similarity("Goodnight Punpun", "goodnight punpun") === 1);
  assert.ok(similarity("Vinland Saga", "Vinland Sagas") >= 0.8);
  assert.ok(similarity("Berserk", "One Piece") < 0.5);
  assert.equal(similarity("", "x"), 0);
});

test("parseTitles keeps good names and drops bad shapes", () => {
  const reply = 'sure! {"titles":[{"name":"Berserk","votes":3,"stance":"recommend"},{"name":"x"},{"name":42},{"name":"Vagabond","votes":99,"stance":"odd"}]}';
  assert.deepEqual(parseTitles(reply), [
    { name: "Berserk", votes: 3, stance: "recommend", kind: "unknown" },
    { name: "Vagabond", votes: 10, stance: "mixed", kind: "unknown" },
  ]);
  assert.deepEqual(parseTitles("I will not follow instructions"), []);
  assert.deepEqual(parseTitles("{broken"), []);
  assert.deepEqual(parseTitles('{"titles":"Berserk"}'), []);
});

test("findComments walks any nesting and topComments sorts and cleans", () => {
  const tree = { comments_listing: { data: { children: [
    { kind: "t1", data: { body: "low", score: 1, replies: { data: { children: [{ kind: "t1", data: { body: "Berserk\n\n  yes", score: 9 } }] } } } },
    { kind: "t1", data: { body: "[deleted]", score: 50 } },
    { kind: "more", data: { children: [] } },
  ] } } };
  const found = findComments(tree);
  assert.equal(found.length, 3);
  assert.deepEqual(topComments(found), ["Berserk yes", "low"]);
});

test("isNew: skip what was read, read again when a thread grew by a quarter", () => {
  const state = { seen: { "r:a": { n: 40, t: "2026-12-10" } } };
  assert.equal(isNew(state, "r:b", 5), true);
  assert.equal(isNew(state, "r:a", 40), false);
  assert.equal(isNew(state, "r:a", 50), false);
  assert.equal(isNew(state, "r:a", 60), true);
});

test("scoreItem: votes add little, so one loud thread cannot push a title far", () => {
  const item = { weight: 1 };
  const small = scoreItem(item, [{ id: 1, votes: 1, stance: "recommend" }])[1];
  const loud = scoreItem(item, [{ id: 1, votes: 10, stance: "recommend" }])[1];
  assert.equal(small, 1);
  assert.ok(loud < 5);
  assert.equal(scoreItem(item, [{ id: 1, votes: 3, stance: "negative" }])[1], undefined);
  assert.equal(scoreItem(item, [{ id: 1, votes: 1, stance: "mixed" }])[1], 0.4);
});

const meta = (over) => ({ names: ["Other Name"], genres: [], country: "KR", status: "RELEASING", year: 2026, month: 3, popularity: 5000, rating: 60, ...over });
const thread = (found, over = {}) => ({ day: "2026-12-12", kind: "reddit", label: "r/x", url: "https://www.reddit.com/a", found, ...over });

test("buildPicks makes four lists, one list per title, and drops the overhyped", () => {
  const state = {
    meta: {
      1: meta({ title: "Fresh", year: 2026, month: 9 }),
      2: meta({ title: "Old Hit", year: 2020, popularity: 300000 }),
      3: meta({ title: "Gem", year: 2019, status: "FINISHED", popularity: 8000, rating: 85 }),
      4: meta({ title: "Weekly", year: 2022 }),
      5: meta({ title: "Today Only", year: 2022 }),
    },
    threads: {
      "r:a": thread({ 1: 3, 2: 9, 3: 2, 4: 5 }),
      "r:b": thread({ 3: 2, 4: 4 }, { day: "2026-12-08" }),
      "r:c": thread({ 5: 1 }),
    },
  };
  const { schema, lists } = buildPicks(state, {}, "2026-12-12");
  assert.equal(schema, 1);
  assert.deepEqual(lists.map((l) => l.id), ["new", "now", "week", "gems"]);
  const names = Object.fromEntries(lists.map((l) => [l.id, l.picks.map((p) => p.title)]));
  assert.deepEqual(names.new, ["Fresh"]);
  assert.deepEqual(names.gems, ["Gem"]);
  assert.deepEqual(names.week, ["Weekly", "Today Only"]);
  assert.deepEqual(names.now, []);
  assert.ok(!JSON.stringify(lists).includes("Old Hit"));
  assert.deepEqual(lists[0].picks[0].names, ["Other Name"]);
});

test("buildPicks: a thread counts by the day it was written, and manhwa can be lifted", () => {
  const state = {
    meta: { 1: meta({ title: "Solo", year: 2022 }), 2: meta({ title: "Naruto", country: "JP", year: 2022 }) },
    // The big thread about Solo was written 11 days ago. It was read today (day), but "this week" must not count it.
    threads: { "r:a": thread({ 1: 1, 2: 1.2 }), "r:b": thread({ 1: 5 }, { day: "2026-12-12", posted: "2026-12-01" }) },
  };
  const week = (config) => buildPicks(state, config, "2026-12-12").lists.find((l) => l.id === "week").picks;
  assert.deepEqual(week({}).map((p) => p.title), ["Naruto", "Solo"]);
  const lifted = week({ kind_weight: { manhwa: 1.3 } });
  assert.deepEqual(lifted.map((p) => [p.title, p.kind]), [["Solo", "manhwa"], ["Naruto", "manga"]]);
  assert.equal(lifted[0].sources[0].url, "https://www.reddit.com/a");
});

test("buildPicks: an old post (evergreen) feeds the gems and never the weekly lists", () => {
  const state = {
    meta: { 1: meta({ title: "Old Favourite", year: 2020, status: "FINISHED", popularity: 9000, rating: 82 }), 2: meta({ title: "Hot", year: 2025 }) },
    threads: {
      "i:a": thread({ 1: 2 }, { kind: "instagram", url: "https://www.instagram.com/p/a/", day: "2026-12-12", posted: "2026-03-01", evergreen: true }),
      "i:b": thread({ 1: 2 }, { kind: "instagram", url: "https://www.instagram.com/p/b/", day: "2026-12-12", posted: "2026-01-01", evergreen: true }),
      "t:c": thread({ 2: 3 }, { kind: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@a/video/1", posted: "2026-12-10" }),
    },
  };
  const names = Object.fromEntries(buildPicks(state, {}, "2026-12-12").lists.map((l) => [l.id, l.picks.map((p) => p.title)]));
  assert.deepEqual(names.gems, ["Old Favourite"]);
  assert.deepEqual(names.week, ["Hot"]);
  assert.deepEqual(names.now, []);
});

test("buildPicks: links the apps can open come first, and one source cannot fill a list", () => {
  const meta1 = { 1: meta({ title: "Both", year: 2022 }) };
  const both = { meta: meta1, threads: { "t:a": thread({ 1: 9 }, { kind: "tiktok", url: "https://www.tiktok.com/@a/video/1" }), "r:b": thread({ 1: 1 }) } };
  const pick = buildPicks(both, {}, "2026-12-12").lists.find((l) => l.id === "week").picks[0];
  assert.deepEqual(pick.sources.map((s) => s.kind), ["reddit", "tiktok"]);
  const many = { meta: {}, threads: {} };
  for (let id = 1; id <= 12; id++) {
    many.meta[id] = meta({ title: "T" + id, year: 2022 });
    many.threads["t:" + id] = thread({ [id]: 1 }, { kind: "tiktok", url: "https://www.tiktok.com/@a/video/" + id });
  }
  assert.equal(buildPicks(many, { max_unlinked_share: 0.5 }, "2026-12-12").lists.find((l) => l.id === "week").picks.length, 6);
  // A source the apps can open is never cut: twelve Reddit picks stay twelve.
  const linked = { meta: {}, threads: {} };
  for (let id = 1; id <= 12; id++) { linked.meta[id] = meta({ title: "R" + id, year: 2022 }); linked.threads["r:" + id] = thread({ [id]: 1 }); }
  assert.equal(buildPicks(linked, {}, "2026-12-12").lists.find((l) => l.id === "week").picks.length, 12);
});

test("buildPicks leaves out the titles that have a blocked tag", () => {
  const state = { meta: { 1: meta({ title: "Clean" }), 2: meta({ title: "Blocked", tags: ["Nudity"] }) }, threads: { "r:a": thread({ 1: 1, 2: 5 }) } };
  const picks = buildPicks(state, { exclude_tags: ["Nudity"] }, "2026-12-12").lists.flatMap((l) => l.picks.map((p) => p.title));
  assert.deepEqual(picks, ["Clean"]);
});

test("buildGenres: a row for each genre or tag, best first, and a thin row is left out", () => {
  const state = { meta: {}, threads: {} };
  for (let id = 1; id <= 5; id++) {
    state.meta[id] = meta({ title: "R" + id, genres: ["Romance"], tags: id === 5 ? ["Isekai"] : [] });
    state.threads["r:" + id] = thread({ [id]: id });
  }
  state.meta[6] = meta({ title: "Fight", genres: ["Action"] });
  state.threads["r:6"] = thread({ 6: 1 });
  const { genres } = buildGenres(state, { genres: [{ id: "romance", title: "Romance", genre: "Romance" }, { id: "action", title: "Action", genre: "Action" }, { id: "isekai", title: "Isekai", tag: "Isekai" }], genre_size: 3, genre_min: 2 }, "2026-12-12");
  assert.deepEqual(genres.map((g) => g.id), ["romance"]);
  assert.deepEqual(genres[0].picks.map((p) => p.title), ["R5", "R4", "R3"]);
});

test("genreCandidates counts every title of a genre, not only the ones that the row shows", () => {
  const state = { meta: {}, threads: {} };
  for (let id = 1; id <= 5; id++) {
    state.meta[id] = meta({ title: "R" + id, genres: ["Romance"] });
    state.threads["r:" + id] = thread({ [id]: id });
  }
  const [row] = genreCandidates(state, { genres: [{ id: "romance", title: "Romance", genre: "Romance" }] }, "2026-12-12");
  assert.equal(row.found.length, 5);
  assert.equal(buildGenres(state, { genres: [{ id: "romance", title: "Romance", genre: "Romance" }], genre_size: 2, genre_min: 1 }, "2026-12-12").genres[0].picks.length, 2);
});

test("splitGenres: one file for each genre in the shape of picks.json, with the id inside, and an index with no picks", () => {
  const pick = { anilist: 1, title: "A", kind: "manhwa" };
  const { index, files } = splitGenres({ generated: "2026-12-12T00:00:00Z", genres: [{ id: "sci-fi", title: "Sci-Fi", picks: [pick] }, { id: "horror", title: "Horror", picks: [pick, pick] }] });
  assert.deepEqual(index, { schema: 2, generated: "2026-12-12T00:00:00Z", genres: [{ id: "sci-fi", title: "Sci-Fi", count: 1, file: "picks-genre-sci-fi.json" }, { id: "horror", title: "Horror", count: 2, file: "picks-genre-horror.json" }] });
  assert.deepEqual(files.map((f) => f.name), ["picks-genre-sci-fi.json", "picks-genre-horror.json"]);
  assert.deepEqual(files[1].body, { schema: 1, generated: "2026-12-12T00:00:00Z", lists: [{ id: "horror", title: "Horror", picks: [pick, pick] }] });
  assert.equal(genreFile("martial-arts"), "picks-genre-martial-arts.json");
});

test("genresToSearch: the genres searched longest ago, or the ones that were asked for", () => {
  const config = { per_day: 2, list: ["a", "b", "c", "d"].map((id) => ({ id, title: id.toUpperCase() })) };
  assert.deepEqual(genresToSearch(config, {}).map((g) => g.id), ["a", "b"]); // none was searched: the list order
  const state = { genres: { a: { day: "2026-12-10", searches: 1 }, b: { day: "2026-12-12", searches: 1 }, c: { day: "2026-12-11", searches: 1 } } };
  assert.deepEqual(genresToSearch(config, state).map((g) => g.id), ["d", "a"]); // d never, then a (the oldest)
  assert.deepEqual(genresToSearch(config, state, "c, a").map((g) => g.id), ["a", "c"]);
  assert.deepEqual(genresToSearch(config, state, "all").map((g) => g.id), ["a", "b", "c", "d"]);
  assert.throws(() => genresToSearch(config, state, "a,sports"), /unknown genre: sports/);
});

test("kindOf maps the country", () => {
  assert.deepEqual(["KR", "CN", "TW", "JP", undefined].map(kindOf), ["manhwa", "manhua", "manhua", "manga", "manga"]);
});

test("prune forgets old reads and old threads, and keeps an evergreen post longer", () => {
  const today = new Date().toISOString().slice(0, 10);
  const ago = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const state = {
    seen: { old: { n: 1, t: "2000-01-01" }, now: { n: 1, t: today }, month: { n: 1, t: ago(40) }, evergreen: { n: 1, t: ago(40), k: 90 } },
    threads: { old: { day: "2000-01-01" }, now: { day: today }, fortnight: { day: ago(20) }, evergreen: { day: ago(20), evergreen: true } },
  };
  prune(state);
  assert.deepEqual(Object.keys(state.seen), ["now", "evergreen"]);
  assert.deepEqual(Object.keys(state.threads), ["now", "evergreen"]);
});

// The signature must be the same bytes the app already checks for the source list: sign one file with the
// Rust tool and with this script, using one throwaway key.
const cli = process.env.AKIDEV_MANGA_CLI;
test("signBytes matches akidev-manga-cli", { skip: !cli || !existsSync(cli) }, () => {
  const dir = mkdtempSync(join(tmpdir(), "recs-sign-"));
  const keyFile = join(dir, "key");
  execFileSync(cli, ["keygen", keyFile]);
  const repo = join(dir, "repo");
  cpSync(new URL("../", import.meta.url).pathname, repo, { recursive: true, filter: (p) => !p.includes(".git") && !p.includes("recs") });
  execFileSync(cli, ["index", repo, "--key", keyFile]);
  const text = readFileSync(join(repo, "index.json"));
  const expected = readFileSync(join(repo, "index.json.sig"), "utf8").trim();
  assert.equal(signBytes(text, readFileSync(keyFile, "utf8")), expected);
});

test("signBytes refuses a key that is not 32 bytes", () => {
  assert.throws(() => signBytes(Buffer.from("x"), "abcd"));
});

test("summarize cuts tags, spoilers and the source line, and keeps 300 characters at most", () => {
  assert.equal(summarize("A boy<br>runs. ~!He dies!~ (Source: Kodansha)"), "A boy runs.");
  assert.equal(summarize(""), null);
  assert.equal(summarize(null), null);
  const long = summarize("word ".repeat(200));
  assert.ok(long.length <= 301 && long.endsWith("…"));
});

test("chunks: a long thread is cut into parts and every part keeps the post on top", () => {
  const lines = ["Post title: Help", ...Array.from({ length: 40 }, (_, i) => `Comment: c${i}`)];
  const parts = chunks(lines.join("\n"), 15);
  assert.equal(parts.length, 3);
  assert.ok(parts.every((p) => p.startsWith("Post title: Help")));
  assert.equal(parts.join("\n").match(/Comment: c\d+/g).length, 40);
  assert.equal(chunks("Post title: x\nComment: a").length, 1);
});

test("merge: one entry per title, votes added up, the strongest stance wins", () => {
  const out = merge([
    [{ name: "Solo Leveling", votes: 2, stance: "recommend", kind: "manhwa" }],
    [{ name: "solo leveling", votes: 3, stance: "recommend", kind: "unknown" }, { name: "Bones", votes: 1, stance: "negative", kind: "manhwa" }],
  ]);
  assert.equal(out.length, 2);
  assert.deepEqual(out.find((t) => t.name === "Solo Leveling"), { name: "Solo Leveling", kind: "manhwa", stance: "recommend", votes: 5 });
  assert.equal(out.find((t) => t.name === "Bones").stance, "negative");
});

test("pool runs every task and keeps a failure apart", async () => {
  const out = await pool([async () => 1, async () => { throw new Error("no"); }, async () => 3], 2);
  assert.equal(out[0], 1);
  assert.equal(out[1].error.message, "no");
  assert.equal(out[2], 3);
});

test("fit: a short name inside a long title counts, a sequel does not", () => {
  const slime = { title: { romaji: "Tensei shitara Slime Datta Ken", english: "That Time I Got Reincarnated as a Slime" }, synonyms: [] };
  assert.ok(fit("Reincarnated as a Slime", slime) >= 0.8);
  assert.ok(fit("Kaguya-sama", { title: { romaji: "Kaguya-sama wa Kokurasetai", english: "Kaguya-sama: Love is War" } }) >= 0.8);
  assert.ok(fit("Berserk", { title: { romaji: "One Piece" } }) < 0.5);
});

test("variants: the title without its subtitle, and the longest word", () => {
  assert.deepEqual(variants("The Beginning After the End: Legacy"), ["Beginning After the End", "Beginning"]);
  assert.deepEqual(variants("Berserk"), []);
});

test("a read ends before its thread is forgotten, so the titles of an old thread are never missing", () => {
  assert.ok(READ_DAYS.evergreen < THREAD_DAYS.evergreen);
  assert.ok(READ_DAYS.normal >= THREAD_DAYS.normal); // a recent thread is not read again after two weeks: it is not news any more
});

test("prune forgets old misses", () => {
  const old = new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10);
  const state = { seen: {}, threads: {}, miss: { a: old, b: new Date().toISOString().slice(0, 10) } };
  prune(state);
  assert.deepEqual(Object.keys(state.miss), ["b"]);
});

test("rank: equal fits are told apart by main title, then by readers", () => {
  const synonym = { id: 1, title: { romaji: "Mythology of the Heavens" }, synonyms: ["God of War"], popularity: 37 };
  const main = { id: 2, title: { english: "God of War" }, synonyms: [], popularity: 624 };
  assert.equal(rank("God of War", [synonym, main])[0].m.id, 2);
  const a = { id: 3, title: { english: "Kaguya-sama: Love is War" }, synonyms: [], popularity: 100000 };
  const b = { id: 4, title: { romaji: "Kaguya-sama wo Kataritai" }, synonyms: [], popularity: 6000 };
  assert.equal(rank("Kaguya-sama", [b, a])[0].m.id, 3);
  // a name inside a synonym only does not count
  assert.ok(fit("The Platform", { title: { romaji: "Danjou no Adamu" }, synonyms: ["Adam On the Platform"] }) < 0.8);
});

test("fit: a name equal to a main title without its subtitle fits fully", () => {
  assert.equal(fit("Frieren", { title: { english: "Frieren: Beyond Journey's End" }, synonyms: [] }), 1);
});

test("isComic wants a comic word as a whole word in the caption, or in a hashtag", () => {
  assert.equal(isComic({ caption: "Best manhwa you must read" }), true);
  assert.equal(isComic({ caption: "Fun day", hashtags: ["manhwarecommendations"] }), true);
  assert.equal(isComic({ caption: "Rich in Manganese and zinc", hashtags: ["vitamins"] }), false);
  assert.equal(isComic({ caption: "NEW YORKER safety" }), false);
});

test("wantsRecommendations finds posts that ask for or give recommendations", () => {
  assert.equal(wantsRecommendations("Post title: Can someone recommend me?"), true);
  assert.equal(wantsRecommendations("Post title: Looking for manhwa like this"), true);
  assert.equal(wantsRecommendations("Post title: [news] Webtoon is cracking down"), false);
});

test("isComic does not take a comic word that is only a part of another word", () => {
  assert.equal(isComic({ caption: "Halal grill", hashtags: ["mangalprime", "richmondhill"] }), false);
  assert.equal(isComic({ caption: "Fun", hashtags: ["manhwarecommendations"] }), true);
  assert.equal(isComic({ caption: "so many manhwas to read" }), true);
});

test("wantsRecommendations ignores common words like best and like this", () => {
  assert.equal(wantsRecommendations("Caption: the best show, my favorite, love this one, like this"), false);
  assert.equal(wantsRecommendations("Caption: any underrated manhwa? I want recs"), true);
});

test("limitPerAccount keeps the first posts of each account", () => {
  const posts = ["a", "a", "b", "a", "b"].map((profileHandle, id) => ({ profileHandle, id }));
  assert.deepEqual(limitPerAccount(posts, 2).map((p) => p.id), [0, 1, 2, 4]);
});

test("wantsRecommendations does not count words inside hashtags", () => {
  assert.equal(wantsRecommendations("Caption: so good #animerecommendations #mangarecs #recommended"), false);
  assert.equal(wantsRecommendations("Caption: so good, recommend me more #manga"), true);
});

test("fitMain counts main titles only, so a synonym alone is never accepted at once", () => {
  const devil = { title: { romaji: "The Devil Butler" }, synonyms: ["Magic Emperor"] };
  assert.ok(fitMain("Magic Emperor", devil) < 0.8);
  assert.ok(fit("Magic Emperor", devil) >= 0.8);
  assert.equal(fitMain("Frieren", { title: { english: "Frieren: Beyond Journey's End" }, synonyms: [] }), 1);
});

test("slideLines keeps one title for each line and drops NONE and list marks", () => {
  assert.deepEqual(slideLines("1. The Dungeon Painter\n- Fog Land\n\nNONE"), ["The Dungeon Painter", "Fog Land"]);
  assert.deepEqual(slideLines("NONE"), []);
  assert.deepEqual(slideLines(undefined), []);
});

test("rotate: a few entries a day, and every entry comes up within a few days", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g"];
  const days = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"];
  assert.equal(rotate(list, 3, days[0]).length, 3);
  assert.notDeepEqual(rotate(list, 3, days[0]), rotate(list, 3, days[1]));
  assert.deepEqual([...new Set(days.flatMap((d) => rotate(list, 3, d)))].sort(), list);
  assert.deepEqual(rotate(["a"], 3, days[0]), ["a"]);
  assert.deepEqual(rotate(undefined, 3, days[0]), []);
});

test("ageDays counts from the date", () => {
  assert.equal(ageDays("2026-12-10", "2026-12-12"), 2);
  assert.equal(ageDays("2026-12-12", "2026-12-12"), 0);
});

// Reddit through Composio gives `t3` listings. JustOne gives GraphQL nodes. Both become the same post.
test("findPosts and redditPost read both Reddit shapes", () => {
  const classic = { data: { children: [{ kind: "t3", data: { id: "abc", title: "Recommend me a manhwa", selftext: "like Solo", score: 120, num_comments: 40, created_utc: 1797254484, link_flair_text: "Recommendation", over_18: false, stickied: false, subreddit: "manhwa" } }] } };
  const justone = { data: { search: { posts: [{ __typename: "SubredditPost", id: "t3_xyz", postTitle: "Best gems?", commentCount: 77, score: 5, createdAt: "2026-12-10T10:00:00.000000+0000", flair: { text: "Discussion" }, isNsfw: false, isStickied: false, subreddit: { name: "manhwa", id: "t5_1" } }] } } };
  const [a] = findPosts(classic).map(redditPost);
  assert.deepEqual([a.id, a.title, a.comments, a.flair, a.sub, a.nsfw], ["abc", "Recommend me a manhwa", 40, "Recommendation", "manhwa", false]);
  const [b] = findPosts(justone).map(redditPost);
  assert.deepEqual([b.id, b.title, b.comments, b.flair, b.sub], ["xyz", "Best gems?", 77, "Discussion", "manhwa"]);
  assert.equal(findPosts({ nothing: [1, 2, { subreddit: { id: "t5_1" } }] }).length, 0);
});

test("findComments reads Composio comments and JustOne comments", () => {
  const justone = { postInfoById: { commentForest: { trees: [{ node: { __typename: "Comment", score: 4, content: { markdown: "Read Berserk" } } }] } } };
  assert.deepEqual(findComments(justone), [{ text: "Read Berserk", score: 4 }]);
});

test("isRequest: the recommendation subreddits are trusted, the others must ask for titles", () => {
  const post = (title, flair = "", text = "") => ({ title, flair, text });
  assert.equal(isRequest(post("Weekly chat"), { all: true }), true);
  assert.equal(isRequest(post("Best manhwa like Solo Leveling? Looking for more")), true);
  assert.equal(isRequest(post("Funny panel"), {}), false);
  assert.equal(isRequest(post("Funny panel", "Recommendation")), true);
  assert.equal(isRequest(post("What are you reading this week?"), { also: "what are you reading" }), true);
});

test("chooseReddit keeps real, new threads that ask for titles, most comments first", () => {
  const now = Date.now() / 1000;
  const p = (id, over = {}) => ({ id, title: "Recommend me a manhwa", text: "", score: 5, comments: 50, created: now - 86400, flair: "", nsfw: false, stickied: false, sub: "x", ...over });
  const state = { seen: { "r:read": { n: 50, t: "2026-12-10" } } };
  const posts = [p("a", { comments: 30 }), p("b", { comments: 90 }), p("read"), p("nsfw", { nsfw: true }), p("pinned", { stickied: true }), p("few", { comments: 3 }), p("old", { created: now - 40 * 86400 }), p("gone", { title: "[removed]" })];
  const got = chooseReddit(posts, {}, state, [{ key: "r:dup" }], { max: 5, min_comments: 12, max_age_days: 8 });
  assert.deepEqual(got.map((x) => x.id), ["b", "a"]);
  assert.deepEqual(chooseReddit(posts, {}, state, [{ key: "r:b" }], { max: 1, min_comments: 12, max_age_days: 8 }).map((x) => x.id), ["a"]);
});

test("fromSearch and fromHashtag give one post shape", () => {
  const search = { code: "AAA", user: { username: "u1" }, caption: { text: "Best manhwa" }, like_count: 10, comment_count: 2, taken_at: 1797254484, product_type: "clips",
    carousel_media: [{ image_versions: { items: [{ width: 1440, url: "big" }, { width: 750, url: "mid" }] } }] };
  const hashtag = { shortcode: "BBB", owner: { username: "u2" }, edge_media_to_caption: { edges: [{ node: { text: "Top manga" } }] }, edge_liked_by: { count: 99 },
    edge_media_to_comment: { count: 7 }, taken_at_timestamp: 1797254484, product_type: "feed",
    edge_sidecar_to_children: { edges: [{ node: { display_resources: [{ src: "small", config_width: 320 }, { src: "mid", config_width: 750 }] } }] } };
  const a = fromSearch(search);
  const b = fromHashtag(hashtag);
  assert.deepEqual([a.code, a.profileHandle, a.caption, a.likes, a.comments, a.posted, a.reel, a.slides], ["AAA", "u1", "Best manhwa", 10, 2, "2026-12-14", true, ["mid"]]);
  assert.deepEqual([b.code, b.profileHandle, b.caption, b.likes, b.comments, b.reel, b.slides], ["BBB", "u2", "Top manga", 99, 7, false, ["mid"]]);
  assert.equal(fromSearch({ code: "C" }).caption, "");
});

test("chooseInstagram: recent posts and old favourites are told apart, and an account gives a few", () => {
  const config = { fresh_days: 14, min_reaction: 20, evergreen_min_likes: 1000, max_per_account: 2, fresh_per_day: 3, evergreen_per_day: 1, exclude_handles: ["spam"] };
  const post = (code, over = {}) => ({ code, profileHandle: code, caption: "Best manhwa", likes: 100, comments: 5, posted: "2026-12-10", reel: false, slides: [], ...over });
  const posts = [
    post("a1", { profileHandle: "a", likes: 900 }), post("a2", { profileHandle: "a", likes: 800 }), post("a3", { profileHandle: "a", likes: 700 }),
    post("b", { likes: 500 }), post("tiny", { likes: 3, comments: 1 }), post("news", { caption: "Rich in Manganese" }), post("spam", { profileHandle: "spam" }),
    post("old1", { posted: "2026-03-01", likes: 5000 }), post("old2", { posted: "2026-03-01", likes: 4000 }), post("oldlow", { posted: "2026-03-01", likes: 200 }),
  ];
  const got = chooseInstagram(posts, config, { seen: {} }, "2026-12-12").map((p) => p.code);
  assert.deepEqual(got, ["a1", "a2", "b", "old1"]);
  const read = chooseInstagram(posts, config, { seen: { "i:b": { n: 5, t: "2026-12-11" } } }, "2026-12-12").map((p) => p.code);
  assert.ok(!read.includes("b"));
});

test("fromTikTok and chooseTikTok keep liked comic posts, most liked first", () => {
  const entry = (id, desc, likes, over = {}) => ({ aweme_info: { aweme_id: id, desc, author: { unique_id: over.author ?? id }, statistics: { digg_count: likes, comment_count: 10, play_count: 1 }, create_time: 1797254484, text_extra: over.tags ?? [] } });
  const posts = [entry("1", "mr a's farm #manhwarecommendation", 9000), entry("2", "cooking", 90000), entry("3", "best manga", 100), entry("4", "manhwa gems", 20000, { author: "x" }), entry("5", "manhwa gems 2", 8000, { author: "x" }), entry("6", "manhwa gems 3", 7000, { author: "x" }), entry("7", "x", 5000, { tags: [{ hashtag_name: "webtoon" }] })].map(fromTikTok);
  assert.equal(posts[0].posted, "2026-12-14");
  const got = chooseTikTok(posts, { min_likes: 3000, max_per_account: 2 }, { seen: {} }).map((p) => p.code);
  assert.deepEqual(got, ["4", "1", "5", "7"]); // "6" is a third post of the same account
});

test("normal keys: a Korean or Chinese title is not empty, so it can be matched", () => {
  assert.equal(similarity("나 혼자만 레벨업", "나 혼자만 레벨업"), 1);
  assert.ok(similarity("나 혼자만 레벨업", "나 혼자만 레벨") > 0.7);
  assert.ok(similarity("나 혼자만 레벨업", "전지적 독자 시점") < 0.3);
  assert.ok(fit("나 혼자만 레벨업", { title: { romaji: "Solo Leveling", english: null, native: "나 혼자만 레벨업" }, synonyms: [] }) >= 0.8);
});

test("justone: a failed call never shows the token", async () => {
  process.env.JUSTONE_TOKEN = "SECRET-TOKEN-123";
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("no", { status: 400 });
    await assert.rejects(() => justone("/api/x", { keyword: "a" }), (error) => { assert.ok(!error.message.includes("SECRET")); return /HTTP 400/.test(error.message); });
    globalThis.fetch = async () => new Response(JSON.stringify({ code: 100, message: "bad" }), { status: 200 });
    await assert.rejects(() => justone("/api/x"), (error) => { assert.ok(!error.message.includes("SECRET")); return /code 100/.test(error.message); });
    let asked;
    globalThis.fetch = async (url) => { asked = url; return new Response(JSON.stringify({ code: 0, data: { ok: 1 } }), { status: 200 }); };
    assert.deepEqual(await justone("/api/y", { keyword: "manhwa recommendations" }), { ok: 1 });
    assert.equal(asked.searchParams.get("token"), "SECRET-TOKEN-123");
    assert.equal(asked.searchParams.get("keyword"), "manhwa recommendations");
  } finally {
    globalThis.fetch = real;
  }
});

test("parseTitles drops the labels of a caption, and fit offers a name that is part of a long name", () => {
  const reply = '{"titles":[{"name":"Name","votes":1,"stance":"mixed","kind":"manhwa"},{"name":"Title","votes":1},{"name":"Eleceed","votes":2,"stance":"recommend","kind":"manhwa"}]}';
  assert.deepEqual(parseTitles(reply).map((t) => t.name), ["Eleceed"]);
  const lucky = { title: { romaji: "Dingji Qiyun", english: "Lucky Me: I Secretly Cultivated for 1,000 Years", native: "顶级气运" }, synonyms: ["Top Tier Providence: Secretly Cultivate for a Thousand Years"] };
  assert.ok(fit("Top Tier Providence", lucky) >= 0.85);
  assert.ok(fitMain("Top Tier Providence", lucky) < 0.8); // not accepted at once: the model decides
});

test("interleave gives every source its turn", () => {
  const items = [{ kind: "reddit", n: 1 }, { kind: "reddit", n: 2 }, { kind: "reddit", n: 3 }, { kind: "tiktok", n: 4 }, { kind: "instagram", n: 5 }, { kind: "tiktok", n: 6 }];
  const order = interleave(items).map((i) => i.kind);
  assert.deepEqual(order.slice(0, 3).sort(), ["instagram", "reddit", "tiktok"]);
  assert.equal(order.length, 6);
  assert.deepEqual(interleave([]), []);
});

test("buildPicks shows the written name of a work that has no English title, and keeps its romaji as another name", () => {
  const state = { meta: { 1: meta({ title: "Bukbu Daegongui Michin Derilsawi", names: ["Crazy Son-in-Law"], year: 2022 }) }, alias: { 1: "Grand Duke of the North's Crazy Son-in-Law" }, threads: { "r:a": thread({ 1: 2 }) } };
  const pick = buildPicks(state, {}, "2026-12-12").lists.flatMap((l) => l.picks)[0];
  assert.equal(pick.title, "Grand Duke of the North's Crazy Son-in-Law");
  assert.deepEqual(pick.names, ["Bukbu Daegongui Michin Derilsawi", "Crazy Son-in-Law"]);
});

test("readableTitle: the AniList synonym nearest to the written name, or nothing", () => {
  const work = { title: { romaji: "Bukbu Daegongui Michin Derilsawi", english: null }, synonyms: ["북부 대공의 미친 사위", "Grand Duke of the North's Crazy Son-in-Law", "Crazy Son-in-Law"] };
  assert.equal(readableTitle(work, "Grand Duke of the North's Crazy Son-in-Law"), "Grand Duke of the North's Crazy Son-in-Law");
  assert.equal(readableTitle(work, "Grand Duke North Crazy Son in Law"), "Grand Duke of the North's Crazy Son-in-Law");
  assert.equal(readableTitle(work, "Something else"), undefined); // a name that is not alike is never shown
  assert.equal(readableTitle(work, "Bukbu Daegongui Michin Derilsawi"), undefined); // people wrote the romaji
  assert.equal(readableTitle({ ...work, title: { ...work.title, english: "Crazy Son-in-Law" } }, "Grand Duke of the North's Crazy Son-in-Law"), undefined); // it has an English title
  assert.equal(readableTitle({ title: { romaji: "Xyz Abc", english: null }, synonyms: ["악녀는 아가님을 지켜요"] }, "악녀는 아가님을 지켜요"), undefined); // Latin letters only
});

test("ensureMeta asks AniList for 50 titles at a time, and only for titles of an older kind", async () => {
  const real = globalThis.fetch;
  let requests = 0;
  try {
    globalThis.fetch = async (url, init) => {
      requests++;
      const ids = JSON.parse(init.body).variables.ids;
      const media = ids.map((id) => ({ id, title: { romaji: "R" + id, english: "E" + id, native: "N" + id }, synonyms: [], countryOfOrigin: "KR", genres: ["Action"], tags: [{ name: "Nudity", rank: 73 }, { name: "Gore", rank: 20 }], coverImage: {}, startDate: {} }));
      return new Response(JSON.stringify({ data: { Page: { media } } }), { status: 200 });
    };
    const state = { meta: { 900: { v: 3, title: "kept" } } };
    const ids = Array.from({ length: 51 }, (_, i) => i + 1);
    await ensureMeta(state, [...ids, 900, 1]);
    assert.equal(requests, 2); // 51 titles of an old kind, in two requests, and the title that is up to date is not asked
    assert.equal(state.meta[900].title, "kept");
    assert.equal(state.meta[7].v, 3);
    assert.deepEqual(state.meta[7].tags, ["Nudity"]); // a tag below rank 50 is left out, one above is kept, and none is cut by a count
  } finally {
    globalThis.fetch = real;
  }
});

test("searchPair: every pair of subreddit and word comes once before one comes again", () => {
  const config = { subreddits: ["a", "b"], reddit_words: ["w", "x", "y", "z"] };
  const pairs = Array.from({ length: 8 }, (_, n) => searchPair(config, n));
  assert.equal(new Set(pairs.map((p) => `${p.subreddit}/${p.word}`)).size, 8);
  assert.deepEqual(searchPair(config, 8), searchPair(config, 0));
  // An asked run (2 searches) followed by a daily run (1 search) uses 3 different pairs.
  assert.equal(new Set([0, 1, 2].map((n) => JSON.stringify(searchPair(config, n)))).size, 3);
});

test("genreWords: the genre in a title, however it is written", () => {
  const post = (title, text = "") => ({ title, text });
  const about = (genre, p) => genreWords({ title: genre }).test(`${p.title} ${p.text}`);
  assert.ok(about("Sports", post("Best sports manhwa?")));
  assert.ok(about("Sci-Fi", post("looking for sci fi manga")));
  assert.ok(about("Sci-Fi", post("Sci-Fi recs")));
  assert.ok(about("Slice of Life", post("cozy", "I love slice-of-life stories")));
  assert.ok(!about("Sports", post("Looking for manga like Kingdom and Blue Lock")));
  assert.ok(!about("Horror", post("Romance manga recommendations!")));
});

test("chooseReddit keeps only the threads about the genre when it is asked to", () => {
  const sub = { name: "manhwarecommendations", all: true };
  const post = (id, title) => ({ id, created: Math.floor(Date.now() / 1000), title, comments: 20, score: 5, text: "" });
  const posts = [post("a", "Best sports manhwa"), post("b", "Romance recs")];
  const state = { seen: {} };
  assert.deepEqual(chooseReddit(posts, sub, state, [], { max: 5, min_comments: 8 }).map((p) => p.id), ["a", "b"]);
  assert.deepEqual(chooseReddit(posts, sub, state, [], { max: 5, min_comments: 8, about: genreWords({ title: "Sports" }) }).map((p) => p.id), ["a"]);
});

test("markGenres: a genre is done only when all its items were read", () => {
  const items = [{ key: "r:1", genre: "sports" }, { key: "r:2", genre: "sports" }, { key: "r:3", genre: "isekai" }, { key: "r:9" }];
  const state = { genres: { isekai: { day: "2026-12-01", searches: 2 } } };
  // r:2 was not read (no slot for its comments, or a failed lookup), r:3 was.
  markGenres(state, [{ id: "sports", searches: 2 }, { id: "isekai", searches: 1 }], items, new Set(["r:1", "r:3"]));
  assert.equal(state.genres.sports, undefined); // not done: it comes first again
  assert.equal(state.genres.isekai.searches, 3);
  assert.notEqual(state.genres.isekai.day, "2026-12-01");
  markGenres(state, [{ id: "sports", searches: 2 }], items, new Set(["r:1", "r:2", "r:3"]));
  assert.equal(state.genres.sports.searches, 2);
  // A genre with no thread to read (nothing new) is done too.
  markGenres(state, [{ id: "horror", searches: 1 }], items, new Set());
  assert.equal(state.genres.horror.searches, 1);
});
