/* WatchWithKids shared helpers: scare/sad meters, runtime, one-call title details,
   and the shareable shortlist link format. Plain script, no dependencies.
   Used by index.html and list.html. Pure functions are exported for tests via module.exports. */
(function (root) {
  "use strict";
  var API = "/api/tmdb";
  var LEVELS = ["Low", "Medium", "High"];

  /* ---------- text + time ---------- */
  function norm(t) {
    return String(t || "").toLowerCase().replace(/&/g, "and")
      .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtRuntime(min) {
    min = Math.round(Number(min) || 0);
    if (!min) return "";
    if (min < 60) return min + " min";
    var h = Math.floor(min / 60), m = min % 60;
    return h + "h" + (m ? " " + m + "m" : "");
  }

  /* ---------- meters ---------- */
  var metersP = null;
  function loadMeters() {
    if (!metersP) {
      metersP = fetch("/data/meters.json").then(function (r) { return r.ok ? r.json() : { titles: {} }; })
        .catch(function () { return { titles: {} }; });
    }
    return metersP;
  }
  function editorial(meters, title, year) {
    var r = meters && meters.titles && meters.titles[norm(title)];
    if (!r) return null;
    if (r.year && year && Number(r.year) !== Number(year)) return null; // remakes with the same title
    return r;
  }

  var CERT_SCARE = { "G": 0, "TV-Y": 0, "TV-G": 0, "TV-Y7": 0.5, "TV-Y7-FV": 1, "PG": 1, "TV-PG": 1, "PG-13": 2, "TV-14": 2, "R": 3, "TV-MA": 3, "NC-17": 3 };
  var SCARY_WORDS = /\b(monster|ghost|haunted|zombie|demon|vampire|witch|skeleton|serial killer|murder|kidnapp|slasher|supernatural|nightmare|possession|creepy|scary|horror|evil spirit|werewolf)/i;
  var SAD_WORDS = /\b(death|dies|grief|loss of|orphan|funeral|cancer|terminal|sacrifice|tragedy|bereave|heartbreak|mourning|widow|abandon|dying|euthan|suicide|passed away|passes away|tearjerker|tear jerker|heartbreaking|terminal illness|dog dies|pet death)/i;

  function count(words, list) { var n = 0; (list || []).forEach(function (k) { if (words.test(k)) n++; }); return n; }
  function lvl(score, lo, hi) { return score <= lo ? 0 : score <= hi ? 1 : 2; }

  // info: { cert, genres:[tmdb genre ids], keywords:[names] }  ->  { scare:0-2, sad:0-2 }
  function estimate(info) {
    var g = info.genres || [], has = function (id) { return g.indexOf(id) !== -1; };
    var cert = String(info.cert || "").toUpperCase();
    var base = Object.prototype.hasOwnProperty.call(CERT_SCARE, cert) ? CERT_SCARE[cert] : 1;
    var soft = (has(16) ? 0.5 : 0) + (has(10751) ? 0.5 : 0) + (has(35) ? 0.5 : 0) + (has(10762) ? 0.5 : 0);
    var s = base;
    if (has(27)) s += 1.5;
    if (has(53)) s += 1;
    if (has(9648)) s += 0.5;
    if (has(10752)) s += 1;
    if (has(80)) s += 0.5;
    if (base <= 1) s -= Math.min(1, soft);
    var ks = count(SCARY_WORDS, info.keywords);
    s += ks >= 2 ? 1 : ks === 1 ? 0.5 : 0;
    var d = 0;
    if (has(18)) d += 1;
    if (has(10749)) d += 0.5;
    if (has(10752)) d += 1;
    if (has(36)) d += 0.5;
    var kd = count(SAD_WORDS, info.keywords);
    d += kd >= 2 ? 1.5 : kd === 1 ? 1 : 0;
    if (d > 0 && (has(16) || has(35))) d -= Math.min(0.5, soft / 2); // family DRAMAS (no animation/comedy) keep their weight
    return { scare: lvl(s, 0.75, 2.25), sad: lvl(d, 0.75, 1.75) };
  }

  // Combine our editorial rating (preferred, per axis) with the estimate.
  function meterFor(meters, info) {
    var ed = editorial(meters, info.title, info.year);
    var es = estimate(info);
    function axis(k) {
      if (ed && typeof ed[k] === "number") return { lvl: ed[k], src: "ed" };
      return { lvl: es[k], src: "est" };
    }
    return { scare: axis("scare"), sad: axis("sad"), title: info.title || "", year: info.year || null };
  }

  function pips(n) { return [0, 1, 2].map(function (i) { return "<i" + (i <= n ? ' class="on"' : "") + "></i>"; }).join(""); }
  function meterRow(label, a) {
    var tip = a.src === "ed" ? "Our rating, from our guides." : "Estimated from age rating, genre and themes. We have not reviewed this one yet.";
    return '<span class="m-row ' + (a.src === "ed" ? "ed" : "est") + ' lv' + a.lvl + '" title="' + esc(tip) + '">' +
      '<span class="m-label">' + label + '</span><span class="m-pips" aria-hidden="true">' + pips(a.lvl) + '</span>' +
      '<span class="m-lv">' + LEVELS[a.lvl] + (a.src === "est" ? ' <small>(est.)</small>' : "") + '</span></span>';
  }
  function reportHref(m) {
    var t = (m.title || "this title") + (m.year ? " (" + m.year + ")" : "");
    var body = "Title: " + t + "\nShown as: Scary " + LEVELS[m.scare.lvl] + (m.scare.src === "est" ? " (est.)" : "") +
      ", Sad " + LEVELS[m.sad.lvl] + (m.sad.src === "est" ? " (est.)" : "") + "\nWhat looks wrong:\n";
    return "mailto:hello@watchwithkids.com?subject=" + encodeURIComponent("Rating feedback: " + t) + "&body=" + encodeURIComponent(body);
  }
  // report=true adds a small "Wrong rating?" mail link (only where the meter is not already inside a link).
  function meterHtml(m, report) {
    var anyEd = m.scare.src === "ed" || m.sad.src === "ed";
    return '<div class="wwk-meter' + (anyEd ? " has-ed" : "") + '" role="group" aria-label="Scary: ' + LEVELS[m.scare.lvl] + ', Sad: ' + LEVELS[m.sad.lvl] + '">' +
      meterRow("Scary", m.scare) + meterRow("Sad", m.sad) +
      (report && m.title ? '<a class="m-report" href="' + esc(reportHref(m)) + '" onclick="event.stopPropagation()" rel="nofollow">Wrong rating?</a>' : "") + "</div>";
  }

  /* "Why this pick": plain facts about the filters that produced the card, plus a parent heads-up. */
  function whyParts(c) {
    var kids = (c.kids || []).filter(function (n) { return n > 0 || n === 0; });
    var out = [];
    if (kids.length) out.push("Picked for " + (kids.length === 1 ? "age " + kids[0] : "ages " + kids.slice().sort(function (a, b) { return a - b; }).join(", ")));
    var moods = (c.moods || []).filter(Boolean);
    if (moods.length) out.push("matches your " + moods.join(" + ") + " mood");
    if (c.maxLen && c.runtime && c.runtime <= c.maxLen) out.push(fmtRuntime(c.runtime) + ", within your time limit");
    var warn = [];
    var m = c.meter;
    if (m) {
      if (m.sad.lvl === 2) warn.push("sad themes");
      if (m.scare.lvl === 2) warn.push("intense or scary scenes");
      if (warn.length) warn = ["Heads-up: " + warn.join(" and ") + ((m.sad.lvl === 2 && m.sad.src === "est") || (m.scare.lvl === 2 && m.scare.src === "est") ? " (our estimate, not reviewed yet)" : "")];
    }
    return { why: out.length ? out.join(" · ") : "", warn: warn[0] || "" };
  }
  function whyHtml(c) {
    var p = whyParts(c);
    if (!p.why && !p.warn) return "";
    return (p.why ? '<p class="why-pick">' + esc(p.why) + "</p>" : "") + (p.warn ? '<p class="why-warn">' + esc(p.warn) + "</p>" : "");
  }

  /* ---------- one-call title details ---------- */
  var cache = new Map();
  function tmdbType(t) { return t === "movie" ? "movie" : "tv"; } // site uses "show" for TV

  function pickUS(list, key) {
    var r = (list || []).filter(function (x) { return x.iso_3166_1 === "US"; })[0];
    return r || null;
  }

  // Works on both an append_to_response payload and the legacy shape.
  function parseDetails(type, d) {
    d = d || {};
    var out = { id: d.id, title: d.title || d.name || "", poster: d.poster_path || null, vote: d.vote_average || 0,
      overview: d.overview || "", genres: (d.genres || []).map(function (g) { return g.id; }).concat(d.genre_ids || []) };
    var date = d.release_date || d.first_air_date || "";
    out.year = date ? Number(date.slice(0, 4)) : null;
    out.runtime = type === "movie" ? (d.runtime || null) : ((d.episode_run_time || [])[0] || null);
    var kw = d.keywords || {};
    out.keywords = (kw.keywords || kw.results || []).map(function (k) { return k.name; });
    var cert = null;
    if (type === "movie") {
      var rel = pickUS((d.release_dates || {}).results);
      if (rel) (rel.release_dates || []).some(function (x) { if (x.certification) { cert = x.certification; return true; } return false; });
    } else {
      var cr = pickUS((d.content_ratings || {}).results);
      if (cr && cr.rating) cert = cr.rating;
    }
    out.cert = cert;
    var wp = ((d["watch/providers"] || {}).results || {}).US;
    out.watchLink = wp && wp.link || null;
    out.providers = wp ? (wp.flatrate || []).slice(0, 4).map(function (p) {
      return { name: p.provider_name || "Watch", logo: p.logo_path ? "https://image.tmdb.org/t/p/w45" + p.logo_path : null, link: wp.link || "#", isAmazon: /amazon|prime/i.test(p.provider_name || "") };
    }) : [];
    if (!out.providers.length && wp) {
      var fb = (wp.rent && wp.rent[0]) || (wp.buy && wp.buy[0]);
      if (fb) out.fallbackProvider = { name: fb.provider_name, logo: null, link: wp.link || "#", isAmazon: /amazon|prime/i.test(fb.provider_name || "") };
    }
    return out;
  }

  function provList(arr) {
    return (arr || []).slice(0, 12).map(function (p) {
      return { name: p.provider_name || "Watch", logo: p.logo_path ? "https://image.tmdb.org/t/p/w45" + p.logo_path : null,
        isAmazon: /amazon|prime/i.test(p.provider_name || "") };
    });
  }
  // All US availability groups for the title page.
  function parseProviders(d) {
    var wp = ((d && d["watch/providers"] || {}).results || {}).US;
    if (!wp) return { link: null, stream: [], free: [], ads: [], rent: [], buy: [] };
    return { link: wp.link || null, stream: provList(wp.flatrate), free: provList(wp.free), ads: provList(wp.ads),
      rent: provList(wp.rent), buy: provList(wp.buy) };
  }
  function parseVideo(d) {
    var v = ((d && d.videos || {}).results || []).filter(function (x) { return x.site === "YouTube" && /^[\w-]{6,20}$/.test(x.key || ""); });
    var t = v.filter(function (x) { return x.type === "Trailer" && x.official; })[0] || v.filter(function (x) { return x.type === "Trailer"; })[0] || v[0];
    return t ? t.key : null;
  }
  function parseRecs(type, d) {
    return ((d && d.recommendations || {}).results || []).slice(0, 20).map(function (r) {
      return { type: type, id: r.id, title: r.title || r.name || "", poster: r.poster_path || null, genres: r.genre_ids || [],
        year: Number(String(r.release_date || r.first_air_date || "").slice(0, 4)) || null, vote: r.vote_average || 0,
        lang: r.original_language, adult: !!r.adult };
    });
  }

  /* ---------- age advice ----------
     Rough guide only. Base age from the scare level, bumped by heavy sadness.
     Used for the "Best from age N+" verdict; always shown with the meter's source (ours vs estimate). */
  var BASE_AGE = [3, 7, 12]; // scare Low / Medium / High
  // Lowest age we ever suggest for a US rating, whatever the meters say. PG-13 and TV-14 follow the ratings' own wording
  // ("may be inappropriate for children under 13" / "under 14"). The PG-level and unrated minimums give way to a full hand rating.
  var CERT_MIN = { "PG-13": 13, "TV-14": 14 }, SOFT_MIN = { "PG": 6, "TV-PG": 8, "TV-Y7": 7, "TV-Y7-FV": 7 };
  function ageAdvice(meter, cert) {
    var c = String(cert || "").toUpperCase(), reviewed = meter.scare.src === "ed" && meter.sad.src === "ed";
    var a = BASE_AGE[meter.scare.lvl] + (meter.sad.lvl === 2 ? 2 : meter.sad.lvl === 1 && meter.scare.lvl > 0 ? 1 : 0);
    if (/^(R|NC-17|TV-MA)$/i.test(cert || "")) a = 16; // adult ratings are never presented as kid picks
    var known = /^(G|TV-Y|TV-G)$/.test(c) || CERT_MIN[c] || SOFT_MIN[c] || a === 16;
    a = Math.max(a, CERT_MIN[c] || 0, reviewed ? 0 : SOFT_MIN[c] || (known ? 0 : 8));
    a = Math.min(a, 16);
    var perAge = [];
    for (var age = 3; age <= 12; age++) perAge.push({ age: age, status: age >= a ? "ok" : age >= a - 1 ? "maybe" : "wait" });
    return { minAge: a, notForKids: a >= 14, perAge: perAge, unrated: !known };
  }

  var THEME_SKIP = /^(based on|woman director|aftercreditsstinger|duringcreditsstinger|sequel|remake|3d|imax)/i;
  function themeChips(keywords) {
    var out = [];
    (keywords || []).forEach(function (k) { if (!THEME_SKIP.test(k) && out.length < 8 && out.indexOf(k) === -1) out.push(k); });
    return out;
  }
  function spoilerish(k) { return SAD_WORDS.test(k) || SCARY_WORDS.test(k); }

  /* ---------- search ---------- */
  function parseSearch(data) {
    return ((data && data.results) || []).filter(function (r) {
      return (r.media_type === "movie" || r.media_type === "tv") && !r.adult;
    }).slice(0, 8).map(function (r) {
      var date = r.release_date || r.first_air_date || "";
      return { type: r.media_type === "movie" ? "movie" : "show", id: r.id, title: r.title || r.name || "",
        year: date ? Number(date.slice(0, 4)) : null, poster: r.poster_path || null, pop: r.popularity || 0 };
    }).filter(function (r) { return r.title; });
  }
  function searchTitles(q) {
    q = String(q || "").trim();
    if (q.length < 2) return Promise.resolve([]);
    return getJson(API + "/search/multi?query=" + encodeURIComponent(q.slice(0, 80))).then(parseSearch).catch(function () { return []; });
  }
  function tokenFor(t) { return (t.type === "movie" ? "m" : "t") + t.id; }
  function parseToken(tok) {
    var m = /^([mt])(\d{1,8})$/.exec(String(tok || ""));
    return m ? { type: m[1] === "m" ? "movie" : "show", id: m[2] } : null;
  }

  function getJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }

  function fetchDetails(type, id, full) {
    var key = type + "-" + id + (full ? "-full" : "");
    if (cache.has(key)) return cache.get(key);
    var ep = tmdbType(type);
    var extra = ep === "movie" ? "keywords,release_dates,watch/providers" : "keywords,content_ratings,watch/providers";
    if (full) extra += ",videos,recommendations";
    var p = getJson(API + "/" + ep + "/" + id + "?append_to_response=" + encodeURIComponent(extra))
      .then(function (d) {
        var o = parseDetails(type, d);
        if (full) { o.all = parseProviders(d); o.trailer = parseVideo(d); o.recs = parseRecs(type, d); o.tagline = d.tagline || ""; o.backdrop = d.backdrop_path || null; o.seasons = d.number_of_seasons || null; }
        return o;
      })
      .catch(function () { return null; });
    cache.set(key, p);
    return p;
  }

  /* ---------- shareable shortlist link ----------
     /list?i=m550,t1399&n=Friday%20night&v=Sam.uud~Alex.udu
       i = ids (m = movie, t = show), n = list name,
       v = votes per person, "Name.codes" joined by "~"; codes: u yes, d no, - no vote  */
  var MAX_ITEMS = 30;
  function cleanName(s, max) { return String(s || "").replace(/[^A-Za-z0-9 '\-]/g, "").trim().slice(0, max || 16); }

  function parseList(search) {
    var p = new URLSearchParams(search || "");
    var items = [];
    String(p.get("i") || "").split(",").forEach(function (tok) {
      var m = /^([mt])(\d{1,8})$/.exec(tok.trim());
      if (m && items.length < MAX_ITEMS && !items.some(function (x) { return x.token === tok.trim(); })) {
        items.push({ token: tok.trim(), type: m[1] === "m" ? "movie" : "show", id: m[2] });
      }
    });
    var voters = {};
    String(p.get("v") || "").split("~").slice(0, 8).forEach(function (part) {
      var dot = part.indexOf(".");
      if (dot < 1) return;
      var name = cleanName(part.slice(0, dot));
      var codes = part.slice(dot + 1).replace(/[^ud\-]/g, "").slice(0, items.length);
      if (name && codes) voters[name] = codes;
    });
    return { items: items, name: cleanName(p.get("n"), 40), voters: voters };
  }

  function buildListUrl(origin, items, name, voters) {
    var p = new URLSearchParams();
    p.set("i", items.map(function (x) { return x.token; }).join(","));
    if (name) p.set("n", cleanName(name, 40));
    var v = Object.keys(voters || {}).map(function (k) { return cleanName(k) + "." + voters[k]; });
    if (v.length) p.set("v", v.join("~"));
    return origin + "/list?" + p.toString().replace(/%2C/g, ",").replace(/%7E/g, "~");
  }

  // Everyone who voted said yes -> "match"; any "no" -> vetoed.
  function tally(items, voters) {
    var names = Object.keys(voters);
    return items.map(function (it, idx) {
      var yes = 0, no = 0;
      names.forEach(function (n) { var c = voters[n][idx] || "-"; if (c === "u") yes++; else if (c === "d") no++; });
      return { token: it.token, yes: yes, no: no, voters: names.length, match: names.length > 0 && no === 0 && yes === names.length };
    });
  }

  var api = { norm: norm, esc: esc, fmtRuntime: fmtRuntime, loadMeters: loadMeters, editorial: editorial, estimate: estimate,
    meterFor: meterFor, meterHtml: meterHtml, whyParts: whyParts, whyHtml: whyHtml, reportHref: reportHref, parseDetails: parseDetails, fetchDetails: fetchDetails,
    parseProviders: parseProviders, parseVideo: parseVideo, parseRecs: parseRecs, ageAdvice: ageAdvice, themeChips: themeChips,
    spoilerish: spoilerish, parseSearch: parseSearch, searchTitles: searchTitles, tokenFor: tokenFor, parseToken: parseToken, parseList: parseList, buildListUrl: buildListUrl, tally: tally, cleanName: cleanName, MAX_ITEMS: MAX_ITEMS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WWK = api;
})(typeof window !== "undefined" ? window : this);
