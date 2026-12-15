import { readFileSync } from "node:fs";
import pg from "pg";
const env = Object.fromEntries(readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf("=");return [l.slice(0,i), l.slice(i+1).replace(/^"|"$/g,"")]}));
const url = process.argv[2]==="mig" ? env.DATABASE_URL_MIGRATIONS : env.DATABASE_URL;
const c = new pg.Client({connectionString:url, options:"-c timezone=UTC"}); await c.connect();
const sql = readFileSync(0,"utf8");
for (const q of sql.split(/;\s*\n/).map(s=>s.trim()).filter(Boolean)) { const r = await c.query(q); const rows = Array.isArray(r)?r.at(-1).rows:r.rows; console.log("-- "+q.slice(0,80).replace(/\s+/g," ")); for (const row of rows) console.log(Object.values(row).join(" | ")); }
await c.end();
