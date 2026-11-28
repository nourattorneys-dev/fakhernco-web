#!/usr/bin/env node
/**
 * Every URL the WordPress site advertises must work on the Next.js site.
 *
 *   SITE=http://localhost:3001 node scripts/verify-wp-parity.mjs [--refresh]
 *
 * Reads WordPress's sitemaps (sitemap_index.xml and the Arabic
 * /ar-sitemap.xml), maps each URL onto SITE, and requests it, following up to
 * three redirects. A URL passes when it ends on a 200; a 404/410/5xx, a loop
 * or a chain longer than three hops fails. Exit code is the failure count.
 *
 * Why it exists: before the domain moves back from WordPress, every page
 * Google has indexed and every URL in an ad must still land somewhere real.
 *
 * The WordPress URL list is cached in scripts/.wp-sitemap-urls.json, so the
 * check can be re-run against a local build without touching the WordPress
 * host (one CPU core — see fakhernco-cms/migration/scripts/sync-from-wp.mjs).
 * --refresh re-reads the sitemaps, one request at a time.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SITE = (process.env.SITE ?? 'http://localhost:3001').replace(/\/$/, '');
const WP = 'https://fakhernco.com';
const CACHE = path.join(import.meta.dirname, '.wp-sitemap-urls.json');
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));

async function wpUrls() {
  if (existsSync(CACHE) && !process.argv.includes('--refresh')) {
    return JSON.parse(await readFile(CACHE, 'utf8'));
  }
  const get = async (u) => {
    const res = await fetch(u, { headers: { 'User-Agent': UA } });
    await sleep(800);
    return res.ok ? res.text() : '';
  };
  const urls = new Set();
  for (const index of [`${WP}/sitemap_index.xml`, `${WP}/ar-sitemap.xml`]) {
    const xml = await get(index);
    const children = locs(xml).filter((u) => u.endsWith('.xml'));
    for (const u of locs(xml).filter((u) => !u.endsWith('.xml'))) urls.add(u);
    for (const child of children) for (const u of locs(await get(child))) urls.add(u);
  }
  const list = [...urls].sort();
  await writeFile(CACHE, JSON.stringify(list, null, 2) + '\n');
  return list;
}

async function resolve(url) {
  const hops = [];
  let current = url;
  for (let i = 0; i <= 3; i += 1) {
    const res = await fetch(current, { redirect: 'manual' });
    hops.push(res.status);
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location');
      if (!next) return { ok: false, hops, final: current };
      current = new URL(next, current).toString();
      continue;
    }
    return { ok: res.status === 200, hops, final: current };
  }
  return { ok: false, hops, final: current, note: 'more than 3 redirects' };
}

const list = await wpUrls();
console.log(`WordPress sitemap URLs: ${list.length} (${list.filter((u) => u.includes('/ar/')).length} Arabic)`);

const failures = [];
const redirected = [];
for (const u of list) {
  const local = u.replace(WP, SITE);
  const r = await resolve(local);
  if (!r.ok) failures.push({ url: u, ...r });
  else if (r.hops.length > 1) redirected.push({ url: u, to: r.final.replace(SITE, ''), hops: r.hops.length - 1 });
}

const multi = redirected.filter((r) => r.hops > 1);
console.log(`ok: ${list.length - failures.length}   via redirect: ${redirected.length} (${multi.length} with 2+ hops)`);
if (multi.length) {
  console.log('\nchains (work, but cost a round trip each):');
  for (const r of multi.slice(0, 20)) console.log(`  ${r.url.replace(WP, '')} -> ${r.to} (${r.hops} hops)`);
}
if (failures.length) {
  console.log(`\nFAILED (${failures.length}):`);
  for (const f of failures) console.log(`  ${f.url.replace(WP, '')}  [${f.hops.join(' > ')}]${f.note ? ` ${f.note}` : ''}`);
}
process.exit(failures.length ? 1 : 0);
