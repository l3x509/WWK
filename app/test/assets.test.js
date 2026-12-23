// Every page must link shared CSS/JS with the current content hash (python3 tools/stamp_assets.py).
const fs = require("fs"), path = require("path"), crypto = require("crypto"), assert = require("assert");
const pub = path.join(__dirname, "../public");
const pages = ["", "blog"].flatMap(d => fs.readdirSync(path.join(pub, d)).filter(f => f.endsWith(".html")).map(f => path.join(pub, d, f)));
let links = 0;
for (const p of pages) for (const m of fs.readFileSync(p, "utf8").matchAll(/(?:href|src)="\/(wwk-[\w-]+\.(?:css|js))(?:\?v=(\w*))?"/g)) {
  const want = crypto.createHash("sha256").update(fs.readFileSync(path.join(pub, m[1]))).digest("hex").slice(0, 8);
  assert.strictEqual(m[2], want, `${path.relative(pub, p)}: ${m[1]} stamp is out of date, run python3 tools/stamp_assets.py`);
  links++;
}
assert(links > 0);
console.log("asset stamps ok");
