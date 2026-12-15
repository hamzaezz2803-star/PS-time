import { readFileSync } from "node:fs";
import pg from "pg";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf("=");return [l.slice(0,i), l.slice(i+1).replace(/^"|"$/g,"")]}));
const c = new pg.Client({connectionString:(process.env.AUDIT_COMPTE==="app"?env.DATABASE_URL:env.DATABASE_URL_MIGRATIONS), options:"-c timezone=UTC"}); await c.connect();
const split = (f) => readFileSync(f,"utf8").split(/;\s*\n/).map(s=>s.trim()).filter(Boolean);
await c.query("begin");
try {
  let t = Date.now();
  for (const q of split(process.argv[2])) await c.query(q);
  console.log(`# volume: ${Date.now()-t} ms`);
  for (const q of split(process.argv[3])) {
    if (q.startsWith("--")) { const [titre, ...reste] = q.split("\n"); console.log("\n### " + titre.slice(2).trim()); if (!reste.join("").trim()) continue; var corps = reste.join("\n"); } else corps = q;
    if (/^(create|drop|set|analyze)/i.test(corps.trim())) { await c.query(corps); console.log("(exécuté) " + corps.trim().slice(0,90)); continue; }
    const r = await c.query("explain (analyze, buffers, costs off, summary on) " + corps);
    console.log(r.rows.map(x=>x["QUERY PLAN"]).join("\n"));
  }
} finally { await c.query("rollback"); await c.end(); }
