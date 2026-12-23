const assert = require("assert"), fs = require("fs"), path = require("path");
const { createRecent, build, monthWindow } = require("../recent");
const G = require("../public/data/guides.json"), blog = path.join(__dirname, "../public/blog");

// guides.json: every linked article exists, has a name, and every single-movie article is linked
for (const [tok, { slug, age }] of Object.entries(G.movies)) {
  assert(age >= 2 && age <= 17, slug + " needs an age");
  assert(new RegExp(`\\b(ages? )?${age}(\\+| and up| and older)|age ${age}\\b|around ${age}\\b`).test(fs.readFileSync(path.join(blog, slug + ".html"), "utf8")), `${slug} never mentions age ${age}`);
  assert(/^m\d+$/.test(tok), tok); assert(fs.existsSync(path.join(blog, slug + ".html")), "missing article " + slug);
}
for (const slug of Object.keys(G.names)) assert(fs.existsSync(path.join(blog, slug + ".html")), "missing article " + slug);
const linked = new Set(Object.values(G.movies).map(x => x.slug));
for (const f of fs.readdirSync(blog)) { const s = f.replace(".html", "");
  assert(G.names[s], s + " has no name: run python3 tools/build_guide_names.py");
  if (/appropriate-for-kids$/.test(s)) assert(linked.has(s), s + " is not linked to a movie in public/data/guides.json"); }

assert.deepStrictEqual(monthWindow(new Date("2026-12-23T03:00Z")), { key: "2026-12", from: "2026-11-01", to: "2026-12-31", searchFrom: "2026-10-11" });
assert.deepStrictEqual(monthWindow(new Date("2027-01-31T12:00Z")).from + monthWindow(new Date("2027-01-31T12:00Z")).to, "2026-12-012027-01-31");

const mk = (id, date, cert, o = {}) => ({ id, title: "T" + id, poster_path: "/p", popularity: 10, runtime: 90,
  release_dates: { results: [{ iso_3166_1: "US", release_dates: [{ type: 1, certification: "", release_date: "2020-01-01T00" }, { type: 3, certification: cert, release_date: date + "T00" }] }] }, ...o });
const DB = [mk(1, "2026-12-18", "PG-13", { popularity: 5 }), mk(2, "2026-07-10", "PG"), mk(3, "2026-12-23", "PG", { popularity: 90 }), mk(4, "2026-12-01", "PG-13"),
  mk(5, "2026-12-01", ""), mk(6, "2026-12-01", "G", { runtime: 7 }), mk(7, "2026-10-20", "PG"), mk(8, "2026-11-01", "G"), mk(9, "2026-12-05", "PG"), mk(10, "2026-12-05", "PG", { poster_path: null })];
let calls = 0, down = false;
const get = async p => { calls++; if (down) throw new Error("down"); if (p.startsWith("discover")) return { results: DB.map(x => ({ id: x.id })) }; return DB.find(x => p === "movie/" + x.id) || (() => { throw new Error("404"); })(); };
const guides = { movies: { m1: { slug: "a", age: 10 }, m2: { slug: "b", age: 5 }, m99: { slug: "gone", age: 5 } }, hide: ["m9"] };
(async () => {
  const r = await build(get, guides, new Date("2026-12-22T12:00Z"));
  // article first even at PG-13; then G/PG by popularity; old article fills; unrated, shorts, hidden, posterless, out-of-window dropped
  assert.deepStrictEqual(r.items.map(x => x.token), ["m1", "m3", "m8", "m2"]);
  assert.strictEqual(r.items[0].guide, "a"); assert.strictEqual(r.items[0].age, 10); assert.strictEqual(r.items[0].date, "2026-12-18"); assert.strictEqual(r.items[1].guide, null);

  let now = new Date("2026-12-02T00:00Z"); calls = 0;
  const recent = createRecent(get, guides, () => now), quiet = console.error; console.error = () => {};
  await Promise.all([recent(), recent(), recent()]); const once = calls;
  now = new Date("2026-12-31T23:00Z"); await recent(); assert.strictEqual(calls, once, "one build per month");
  now = new Date("2027-01-01T01:00Z"); down = true; assert.strictEqual((await recent()).month, "2026-12", "keeps last list when TMDb is down");
  const failed = calls; await recent(); assert.strictEqual(calls, failed, "waits before retrying");
  down = false; now = new Date("2027-01-01T03:00Z"); assert.strictEqual((await recent()).month, "2027-01");
  down = true; assert.deepStrictEqual((await createRecent(get, guides, () => now)()).items, []);
  console.error = quiet; console.log("recent movies tests ok");
})().catch(e => { console.error(e); process.exit(1); });
