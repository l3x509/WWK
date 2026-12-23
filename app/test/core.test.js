const assert = require("assert");
const W = require("../public/wwk-core.js");
const meters = require("../public/data/meters.json");

// normalisation matches the Python builder
assert.strictEqual(W.norm("Ernest & Célestine"), "ernestandcelestine");
assert(meters.titles[W.norm("Ernest & Célestine")]);
assert.strictEqual(W.fmtRuntime(98), "1h 38m"); assert.strictEqual(W.fmtRuntime(120), "2h"); assert.strictEqual(W.fmtRuntime(25), "25 min"); assert.strictEqual(W.fmtRuntime(null), "");

// editorial wins per axis; year guards remakes
let m = W.meterFor(meters, { title: "Coco", year: 2017, cert: "PG", genres: [16, 10751], keywords: [] });
assert.deepStrictEqual([m.scare.src, m.sad.src, m.sad.lvl], ["ed", "ed", 2]);
m = W.meterFor(meters, { title: "The Addams Family", year: 1991, cert: "PG-13", genres: [35, 14], keywords: [] });
assert.strictEqual(m.scare.src, "est", "1991 must not take the 2019 rating");
m = W.meterFor(meters, { title: "The Addams Family", year: 2019, cert: "PG", genres: [16, 35], keywords: [] });
assert.strictEqual(m.scare.src, "ed");
// Halloween entries only rate scare; sad stays an estimate
m = W.meterFor(meters, { title: "Hocus Pocus", year: 1993, cert: "PG", genres: [14, 35, 10751], keywords: [] });
assert.deepStrictEqual([m.scare.src, m.sad.src], ["ed", "est"]);

// estimator sanity
const E = W.estimate;
assert.strictEqual(E({ cert: "G", genres: [16, 10751] }).scare, 0);
assert.strictEqual(E({ cert: "PG", genres: [16, 35, 10751] }).scare, 0);
assert.strictEqual(E({ cert: "PG", genres: [27, 35, 10751] }).scare, 1);          // kid horror-comedy
assert.strictEqual(E({ cert: "PG-13", genres: [27, 53] }).scare, 2);
assert.strictEqual(E({ cert: "PG-13", genres: [28, 12] }).scare, 1);
assert.strictEqual(E({ cert: "PG", genres: [18], keywords: ["death of mother", "grief"] }).sad, 2);
assert.strictEqual(E({ cert: "G", genres: [16, 35] }).sad, 0);
assert.strictEqual(E({ cert: "", genres: [] }).scare, 1, "unknown rating is cautious (medium)");


// sad-skew fixes: a family DRAMA is not scored Low, and extra grief words count
assert.strictEqual(E({ cert: "G", genres: [18, 10751], keywords: ["dog", "loyalty"] }).sad, 1, "G family drama = Medium sad estimate");
assert.strictEqual(E({ cert: "PG", genres: [16, 10751, 35], keywords: [] }).sad, 0, "animated family comedy stays Low");
assert.strictEqual(E({ cert: "PG", genres: [18, 10751], keywords: ["dog dies", "tearjerker"] }).sad, 2);
// hand-rated sad titles win over the estimate
m = W.meterFor(meters, { title: "Hachi: A Dog's Tale", year: 2009, cert: "G", genres: [18, 10751], keywords: [] });
assert.deepStrictEqual([m.sad.src, m.sad.lvl, m.scare.src], ["ed", 2, "est"]);
m = W.meterFor(meters, { title: "Bridge to Terabithia", year: 2007, cert: "PG", genres: [12, 18, 10751, 14], keywords: [] });
assert.strictEqual(m.sad.lvl, 2);
m = W.meterFor(meters, { title: "Charlotte's Web", year: 1973, cert: "G", genres: [16], keywords: [] });
assert.strictEqual(m.sad.src, "est", "2006 rating must not apply to the 1973 film");

// report link + why-this-pick
m = W.meterFor(meters, { title: 'Tom & "Jerry"', year: 2021, cert: "PG", genres: [16, 35], keywords: [] });
assert(!/m-report/.test(W.meterHtml(m)), "no report link unless asked");
const rh = W.meterHtml(m, true);
assert(/class="m-report" href="mailto:hello@watchwithkids.com\?subject=/.test(rh));
assert(!/Tom & "Jerry"/.test(rh), "title must be escaped/encoded in the link");
assert(/%22Jerry%22/.test(W.reportHref(m)));
let why = W.whyParts({ meter: W.meterFor(meters, { title: "Hachi: A Dog's Tale", cert: "G", genres: [18], keywords: [] }), kids: [8, 5], moods: ["calm"], maxLen: 120, runtime: 93 });
assert.strictEqual(why.why, "Picked for ages 5, 8 \u00b7 matches your calm mood \u00b7 1h 33m, within your time limit");
assert.strictEqual(why.warn, "Heads-up: sad themes");
why = W.whyParts({ meter: { scare: { lvl: 2, src: "est" }, sad: { lvl: 0, src: "est" } }, kids: [6], moods: [], maxLen: 0, runtime: 90 });
assert.strictEqual(why.why, "Picked for age 6");
assert.strictEqual(why.warn, "Heads-up: intense or scary scenes (our estimate, not reviewed yet)");
assert.strictEqual(W.whyHtml({ meter: { scare: { lvl: 0, src: "ed" }, sad: { lvl: 0, src: "ed" } }, kids: [], moods: [] }), "");
assert(!/<script/.test(W.whyHtml({ meter: { scare: { lvl: 0 }, sad: { lvl: 0 } }, kids: [6], moods: ["<script>"] })));

// details parsing: append_to_response shapes (movie + tv)
const mv = W.parseDetails("movie", { id: 1, title: "X", release_date: "2020-05-01", runtime: 98, genres: [{ id: 16 }],
  keywords: { keywords: [{ name: "ghost" }] }, release_dates: { results: [{ iso_3166_1: "US", release_dates: [{ certification: "" }, { certification: "PG" }] }] },
  "watch/providers": { results: { US: { link: "https://x", flatrate: [{ provider_name: "Netflix", logo_path: "/n.png" }] } } } });
assert.deepStrictEqual([mv.cert, mv.runtime, mv.year, mv.keywords[0], mv.providers[0].name], ["PG", 98, 2020, "ghost", "Netflix"]);
const tv = W.parseDetails("show", { id: 2, name: "S", first_air_date: "2019-01-01", episode_run_time: [22], content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-Y7" }] }, keywords: { results: [{ name: "monster" }] } });
assert.deepStrictEqual([tv.cert, tv.runtime, tv.keywords[0], tv.providers.length], ["TV-Y7", 22, "monster", 0]);

// share link round trip + hostile input
const parsed = W.parseList("?i=m550,t1399,m550,x9,m<script>,m12&n=Fri%20night!&v=Sam.uud~Al%3Cex.udu~.ud");
assert.deepStrictEqual(parsed.items.map(x => x.token), ["m550", "t1399", "m12"]);
assert.strictEqual(parsed.name, "Fri night");
assert.deepStrictEqual(parsed.voters, { Sam: "uud", Alex: "udu" });
const url = W.buildListUrl("https://watchwithkids.com", parsed.items, "Fri night", { Sam: "uud", Alex: "udu" });
assert.strictEqual(url, "https://watchwithkids.com/list?i=m550,t1399,m12&n=Fri+night&v=Sam.uud~Alex.udu");
assert.deepStrictEqual(W.parseList("?" + url.split("?")[1]).items.length, 3);
const big = "m1," .repeat(60);
assert.strictEqual(W.parseList("?i=" + big).items.length, 1, "dupes dropped"); 
assert.strictEqual(W.parseList("?i=" + Array.from({length: 60}, (_, i) => "m" + (i + 1)).join(",")).items.length, W.MAX_ITEMS);

// tally
const t = W.tally(parsed.items, parsed.voters);
assert.deepStrictEqual(t.map(x => x.match), [true, false, false]);   // m550 both yes; show: u/d; m12: d/u
assert.deepStrictEqual(t[1].no, 1);
console.log("core tests ok");

// ---- single-title lookup ----
assert.deepStrictEqual(W.parseToken("m862"), { type: "movie", id: "862" });
assert.deepStrictEqual(W.parseToken("t1399"), { type: "show", id: "1399" });
assert.strictEqual(W.parseToken("x1"), null); assert.strictEqual(W.parseToken("m1;drop"), null);
assert.strictEqual(W.tokenFor({ type: "show", id: 5 }), "t5");
const S = W.parseSearch({ results: [
  { media_type: "movie", id: 1, title: "A", release_date: "2001-02-03", poster_path: "/a.jpg" },
  { media_type: "person", id: 2, name: "B" },
  { media_type: "tv", id: 3, name: "C", first_air_date: "2010-01-01" },
  { media_type: "movie", id: 4, title: "X", adult: true }] });
assert.deepStrictEqual(S.map(x => x.type + x.id), ["movie1", "show3"]);
assert.strictEqual(S[0].year, 2001);
const mk = (s, d) => ({ scare: { lvl: s }, sad: { lvl: d } });
assert.strictEqual(W.ageAdvice(mk(0, 0), "G").minAge, 3);
assert.strictEqual(W.ageAdvice(mk(1, 0), "G").minAge, 7);
assert.strictEqual(W.ageAdvice(mk(0, 2), "G").minAge, 5);
assert.strictEqual(W.ageAdvice(mk(1, 1)).minAge, 8);
assert.strictEqual(W.ageAdvice(mk(2, 2)).notForKids, true);
assert.strictEqual(W.ageAdvice(mk(0, 0), "R").notForKids, true);
assert.strictEqual(W.ageAdvice(mk(2, 0), "PG-13").notForKids, false);
// the US rating sets a floor: a low estimate must never make a PG-13 movie look fine for an 8-year-old
for (const s of [0, 1, 2]) for (const d of [0, 1, 2]) {
  assert(W.ageAdvice(mk(s, d), "PG-13").minAge >= 13); assert(W.ageAdvice(mk(s, d), "TV-14").minAge >= 14); assert(W.ageAdvice(mk(s, d), "PG").minAge >= 6);
}
assert.strictEqual(W.ageAdvice(mk(0, 0), null).minAge, 8); assert.strictEqual(W.ageAdvice(mk(0, 0), null).unrated, true); assert.strictEqual(W.ageAdvice(mk(0, 0), "NR").unrated, true);
assert.strictEqual(W.ageAdvice({ scare: { lvl: 0, src: "ed" }, sad: { lvl: 0, src: "ed" } }, "PG").minAge, 3, "a full hand rating outranks the PG minimum");
const ps = W.ageAdvice(mk(1, 0), "G").perAge;
assert.deepStrictEqual([ps[0].status, ps[3].status, ps[4].status], ["wait", "maybe", "ok"]); // ages 3, 6, 7
const pr = W.parseProviders({ "watch/providers": { results: { US: { link: "https://x", flatrate: [{ provider_name: "Netflix", logo_path: "/n.png" }], rent: [{ provider_name: "Amazon Video" }] } } } });
assert.strictEqual(pr.stream[0].name, "Netflix"); assert.strictEqual(pr.rent[0].isAmazon, true); assert.strictEqual(pr.buy.length, 0);
assert.strictEqual(W.parseProviders({}).stream.length, 0);
assert.strictEqual(W.parseVideo({ videos: { results: [{ site: "Vimeo", key: "zzzzzzzz" }, { site: "YouTube", type: "Teaser", key: "teaser123" }, { site: "YouTube", type: "Trailer", official: true, key: "trail1234" }] } }), "trail1234");
assert.strictEqual(W.parseVideo({ videos: { results: [{ site: "YouTube", type: "Trailer", key: "bad key!" }] } }), null);
assert(W.spoilerish("death of mother") && !W.spoilerish("toy"));
assert.deepStrictEqual(W.themeChips(["based on novel", "toy", "toy", "friendship"]), ["toy", "friendship"]);
console.log("title lookup tests ok");
