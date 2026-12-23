// "New movies to check" row on /title. Rebuilt once per calendar month (and after a restart).
//   window  = first day of last month .. last day of this month, by US release date
//   order   = movies with one of our articles first (any rating), then popular G/PG releases
//   filler  = if a month is thin, our most recent single-movie articles
const MAX = 8, MAX_GUIDED = 6, CHECK = 24;

function monthWindow(now) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), iso = t => new Date(t).toISOString().slice(0, 10);
  return { key: iso(Date.UTC(y, m, 1)).slice(0, 7), from: iso(Date.UTC(y, m - 1, 1)), to: iso(Date.UTC(y, m + 1, 0)),
    // TMDb's main date can be an earlier overseas release, so search a little wider and filter by US date after
    searchFrom: iso(Date.UTC(y, m - 1, 1) - 21 * 864e5) };
}

function toItem(d) {
  const us = ((d.release_dates || {}).results || []).find(r => r.iso_3166_1 === "US");
  const rel = (us && us.release_dates) || [];
  const dates = rel.filter(r => r.type !== 1).map(r => String(r.release_date || "").slice(0, 10)).filter(Boolean).sort(); // 1 = premiere
  const cert = (rel.find(r => r.certification) || {}).certification || null;
  return { token: "m" + d.id, title: d.title, poster: d.poster_path || null, cert, date: dates[0] || null,
    pop: d.popularity || 0, runtime: d.runtime || 0 };
}

// get(path, params) -> parsed TMDb JSON (throws on failure)
async function build(get, guides, now) {
  const w = monthWindow(now), hide = new Set(guides.hide || []), linked = guides.movies || {};
  const detail = async id => { try { return toItem(await get(`movie/${id}`, { append_to_response: "release_dates" })); } catch { return null; } };
  const found = await get("discover/movie", { language: "en-US", include_adult: "false", sort_by: "popularity.desc",
    with_genres: "10751|16", "primary_release_date.gte": w.searchFrom, "primary_release_date.lte": w.to });
  const ids = (found.results || []).map(x => x.id).filter(id => !linked["m" + id] && !hide.has("m" + id)).slice(0, CHECK);
  const ours = Object.keys(linked).filter(t => !hide.has(t)).map(t => t.slice(1));
  const [others, guided] = await Promise.all([Promise.all(ids.map(detail)), Promise.all(ours.map(detail))]);

  const usable = x => x && x.title && x.poster && x.date;
  const inWindow = x => x.date >= w.from && x.date <= w.to;
  const byPop = (a, b) => b.pop - a.pop;
  const g = guided.filter(usable);
  const list = g.filter(inWindow).sort(byPop).slice(0, MAX_GUIDED);
  list.push(...others.filter(x => usable(x) && inWindow(x) && (x.cert === "G" || x.cert === "PG") && x.runtime >= 40).sort(byPop).slice(0, MAX - list.length));
  if (list.length < MAX) list.push(...g.filter(x => !list.includes(x) && x.date < w.from).sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX - list.length));
  return { month: w.key, items: list.map(({ token, title, poster, cert, date }) => ({ token, title, poster, cert, date,
    guide: linked[token] ? linked[token].slug : null, age: linked[token] ? linked[token].age : null })) };
}

// Keeps one list per month in memory. If TMDb fails, serves the previous list and tries again in an hour.
function createRecent(get, guides, clock = () => new Date()) {
  let good = null, pending = null, retryAt = 0;
  return async function recent() {
    const now = clock();
    if (good && good.month === monthWindow(now).key) return good;
    if (now.getTime() < retryAt) return good || { month: null, items: [] };
    if (!pending) pending = build(get, guides, now)
      .then(r => { if (!r.items.length) throw new Error("empty list"); good = r; })
      .catch(e => { console.error("Recent movies:", String(e.message).replace(/api_key=[^&\s]*/g, "api_key=***")); retryAt = now.getTime() + 36e5; }) // the replace keeps the API key out of the log
      .finally(() => { pending = null; });
    await pending;
    return good || { month: null, items: [] };
  };
}
module.exports = { createRecent, build, monthWindow };
