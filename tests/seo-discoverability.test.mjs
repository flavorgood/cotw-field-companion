import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,copyFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {buildPortable} from '../tools/build-portable.mjs';

const source=fileURLToPath(new URL('../',import.meta.url));
const SITE='https://flavorgood.github.io/cotw-field-companion/';

function parseJsonLd(html){
 const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 assert.ok(match,'JSON-LD script is present');
 return JSON.parse(match[1]);
}

test('public build emits crawlable GrindZone metadata, robots.txt, sitemap.xml and catalog summaries',()=>{
 const root=mkdtempSync(path.join(tmpdir(),'cotw-seo-build-'));
 try{
  const checkout=path.join(root,'site');
  buildPortable(source,checkout);
  mkdirSync(path.join(checkout,'tools'));
  copyFileSync(path.join(source,'tools/build-web.mjs'),path.join(checkout,'tools/build-web.mjs'));
  execFileSync(process.execPath,[path.join(checkout,'tools/build-web.mjs')],{timeout:10000,stdio:'pipe'});
  const html=readFileSync(path.join(checkout,'docs/index.html'),'utf8');
  const robots=readFileSync(path.join(checkout,'docs/robots.txt'),'utf8');
  const sitemap=readFileSync(path.join(checkout,'docs/sitemap.xml'),'utf8');
  const rating=JSON.parse(readFileSync(path.join(checkout,'lib/rating-data.json'),'utf8'));
  const maps=JSON.parse(readFileSync(path.join(checkout,'lib/maps-data.json'),'utf8'));
  const gear=JSON.parse(readFileSync(path.join(checkout,'lib/gear-data.json'),'utf8'));
  const poi=maps.reserves.reduce((sum,reserve)=>sum+(reserve.poi?.length||0),0);
  const furs=rating.species.reduce((sum,animal)=>sum+(animal.furs?.length||0),0);
  const weapons=gear.items.filter(item=>item.kind==='weapons').length;
  const ammo=gear.items.filter(item=>item.kind==='ammo').length;

  assert.match(html,/<link rel="canonical" href="https:\/\/flavorgood\.github\.io\/cotw-field-companion\/">/);
  assert.match(html,/<link rel="sitemap" type="application\/xml" title="Sitemap" href="https:\/\/flavorgood\.github\.io\/cotw-field-companion\/sitemap\.xml">/);
  assert.match(html,/<title>GrindZone — theHunter: Call of the Wild field companion<\/title>/);
  assert.match(html,/<meta name="description" content="[^"]*19 reserve maps[^"]*127 animal references[^"]*">/);
  assert.match(html,/<meta property="og:title" content="GrindZone — theHunter: Call of the Wild field companion">/);
  assert.match(html,/<meta property="og:description" content="[^"]+">/);
  assert.match(html,/<meta property="og:type" content="website">/);
  assert.match(html,/<meta property="og:url" content="https:\/\/flavorgood\.github\.io\/cotw-field-companion\/">/);
  assert.match(html,/<meta name="twitter:card" content="summary">/);
  assert.match(html,/<meta name="twitter:title" content="GrindZone — theHunter: Call of the Wild field companion">/);
  assert.match(html,/<meta name="twitter:description" content="[^"]+">/);
  assert.equal(html.includes('__COTW_'),false);
  assert.equal(html.includes('Loading the library'),false);

  const data=parseJsonLd(html);
  assert.equal(data['@context'],'https://schema.org');
  const types=data['@graph'].map(node=>node['@type']);
  assert.deepEqual(types,['WebSite','WebApplication']);
  assert.equal(data['@graph'][0].url,SITE);
  assert.equal(data['@graph'][1].url,SITE);
  assert.equal(data['@graph'][1].isAccessibleForFree,true);
  assert.equal(data['@graph'][1].offers.price,'0');
  assert.match(data['@graph'][1].description,new RegExp(`${rating.reserves.length} reserve maps`));
  assert.match(data['@graph'][1].featureList.join(' '),new RegExp(`${poi} named reference locations`));

  for(const reserve of rating.reserves)assert.match(html,new RegExp(reserve.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  for(const animal of rating.species)assert.match(html,new RegExp(animal.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  assert.match(html,new RegExp(`${poi} named reference locations`));
  assert.match(html,new RegExp(`${furs} species and sex fur-template entries`));
  assert.match(html,new RegExp(`${weapons} weapon variants and ${ammo} ammunition rows`));
  assert.match(html,/<main id="content"[^>]*>[\s\S]*<h1>GrindZone field companion<\/h1>[\s\S]*Hirschfelden Hunting Reserve[\s\S]*Whitetail Deer[\s\S]*<\/main>/);
  assert.match(html,/<noscript>GrindZone needs JavaScript for interactive maps and tools\. The public library summary above remains available without JavaScript\.<\/noscript>/);
  assert.equal((html.match(/<h1>GrindZone field companion<\/h1>/g)||[]).length,1);
  assert.equal((html.match(/Hirschfelden Hunting Reserve/g)||[]).length,1);
  assert.match(html,/<script type="module" src="\.\/public\.js\?v=[a-f0-9]{16}"><\/script>/);

  assert.equal(robots,'User-agent: *\nAllow: /\n\nSitemap: https://flavorgood.github.io/cotw-field-companion/sitemap.xml\n');
  assert.match(sitemap,/^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(sitemap,/<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.match(sitemap,/<loc>https:\/\/flavorgood\.github\.io\/cotw-field-companion\/<\/loc>/);
  assert.equal(sitemap.includes('#'),false);
  assert.equal((sitemap.match(/<url>/g)||[]).length,1);
  assert.equal((sitemap.match(/<loc>/g)||[]).length,1);
  assert.equal(existsSync(path.join(checkout,'docs/build.json')),true);
  const manifest=JSON.parse(readFileSync(path.join(checkout,'docs/build.json'),'utf8'));
  for(const name of ['index.html','robots.txt','sitemap.xml'])assert.ok(manifest.files.some(file=>file.path===name),name+' is in the public build manifest');
 }finally{
  assert.ok(path.resolve(root).startsWith(path.resolve(tmpdir())+path.sep+'cotw-seo-build-'));
  rmSync(root,{recursive:true,force:true});
 }
});
