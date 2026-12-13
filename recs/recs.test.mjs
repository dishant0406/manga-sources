// node --test recs/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { slideLines, buildPicks, chunks, fit, fitMain, rank, merge, pool, variants, summarize, findComments, instagramText, isComic, limitPerAccount, isRelevant, wantsRecommendations, kindOf, isNew, parseTitles, prune, scoreItem, signBytes, similarity, topComments } from "./recs.mjs";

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

test("buildPicks: 'now' counts only the last days, and manhwa can be lifted", () => {
  const state = {
    meta: { 1: meta({ title: "Solo", year: 2022 }), 2: meta({ title: "Naruto", country: "JP", year: 2022 }) },
    threads: { "r:a": thread({ 1: 1, 2: 1.2 }), "r:b": thread({ 1: 5 }, { day: "2026-12-01" }) },
  };
  const week = (config) => buildPicks(state, config, "2026-12-12").lists.find((l) => l.id === "week").picks;
  assert.deepEqual(week({}).map((p) => p.title), ["Solo", "Naruto"]);
  const lifted = buildPicks(state, { kind_weight: { manhwa: 1.3 } }, "2026-12-12").lists.find((l) => l.id === "week").picks;
  assert.deepEqual(lifted.map((p) => [p.title, p.kind]), [["Solo", "manhwa"], ["Naruto", "manga"]]);
  assert.equal(lifted[0].sources[0].url, "https://www.reddit.com/a");
});

test("kindOf maps the country", () => {
  assert.deepEqual(["KR", "CN", "TW", "JP", undefined].map(kindOf), ["manhwa", "manhua", "manhua", "manga", "manga"]);
});

test("isRelevant keeps comic posts from a search and drops the rest", () => {
  assert.equal(isRelevant({ title: "Best manhwa for beginners?" }), true);
  assert.equal(isRelevant({ title: "Help", selftext: "any webtoon like this" }), true);
  assert.equal(isRelevant({ title: "Best horror movies", subreddit: "horror" }), false);
});

test("prune forgets old reads and old threads", () => {
  const old = "2000-01-01";
  const state = { seen: { a: { n: 1, t: old }, b: { n: 1, t: new Date().toISOString().slice(0, 10) } }, threads: { a: { day: old }, b: { day: new Date().toISOString().slice(0, 10) } } };
  prune(state);
  assert.deepEqual(Object.keys(state.seen), ["b"]);
  assert.deepEqual(Object.keys(state.threads), ["b"]);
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

test("instagramText joins the caption, the picture text and the speech", () => {
  const text = instagramText({ caption: "Top manhwa", onScreenText: ["Doom Breaker", "Omniscient Reader"], transcript: "read Tower of God" });
  assert.match(text, /^Caption: Top manhwa/);
  assert.match(text, /Text on the pictures: Doom Breaker Omniscient Reader/);
  assert.match(text, /Speech: read Tower of God/);
  assert.equal(instagramText({ caption: "x" }), "Caption: x");
});

test("isRelevant reads the text field Perigon uses", () => {
  assert.equal(isRelevant({ title: "Help", text: "any manhwa like this" }), true);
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
