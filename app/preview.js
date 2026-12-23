// Link previews for /title?id=m123. Messaging and social apps don't run our JavaScript, so for them only,
// the page is served with the movie's name, age advice and poster in the preview tags. People get the normal page.
const W = require("./public/wwk-core.js");
const BOTS = /facebookexternalhit|facebot|twitterbot|whatsapp|slackbot|discordbot|telegrambot|linkedinbot|pinterest|redditbot|skypeuripreview|applebot|snapchat|vkshare/i;

function answer(d, tok, meters, guides) {
  const m = W.meterFor(meters, d), own = (guides.movies || {})[W.tokenFor(tok)];
  const adv = W.ageAdvice(m, d.cert), age = own ? own.age : adv.minAge;
  return !own && adv.notForKids ? "not really for kids" : `best from age ${age}+`;
}
function tags(html, d, tok, meters, guides) {
  const name = d.title + (d.year ? ` (${d.year})` : ""), a = answer(d, tok, meters, guides);
  const set = { "og:title": `${name}: ${a}`, "og:description": `${d.cert ? `Rated ${d.cert} in the US. ` : ""}See how scary and sad it is, and where to stream it.`,
    "og:url": `https://watchwithkids.com/title?id=${W.tokenFor(tok)}`, "twitter:card": d.poster ? "summary" : null };
  set["twitter:title"] = set["og:title"]; set["twitter:description"] = set["og:description"];
  if (d.poster) set["og:image"] = set["twitter:image"] = `https://image.tmdb.org/t/p/w500${d.poster}`;
  html = html.replace(/[ \t]*<meta (?:property|name)="(?:og|twitter):[^>]*>\n?/g, "");
  const out = Object.entries(set).filter(([, v]) => v).map(([k, v]) => `  <meta ${k.startsWith("og:") ? "property" : "name"}="${k}" content="${W.esc(v)}"/>`).join("\n");
  return html.replace("</head>", () => out + "\n</head>");
}
module.exports = { BOTS, tags, answer };
