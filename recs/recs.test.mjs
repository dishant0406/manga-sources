// node --test recs/
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildPicks, summarize, findComments, isRelevant, kindOf, isNew, parseTitles, prune, scoreItem, signBytes, similarity, topComments } from "./recs.mjs";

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
    { name: "Berserk", votes: 3, stance: "recommend" },
    { name: "Vagabond", votes: 10, stance: "mixed" },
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
