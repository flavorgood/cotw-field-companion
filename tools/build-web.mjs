/** Deterministic public projection. Never reads the installed app, saves, or private journal. */
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'docs');
const files=['public.js','feedback.js','species-style.js','data-client.js','reference.js','reference-core.js','field-library.js','career.js','studio.js','screenshot-decode.js','capture-source.js','capture-source.css','style.css','field-theme.css','icon.svg','map.js','route-stops.js','map-geometry.js','terrain-layer.js','map-atlas.js','maps.css'];
const SITE='https://flavorgood.github.io/cotw-field-companion/';
const REPO='https://github.com/flavorgood/cotw-field-companion';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function catalogFacts(){
 const rating=JSON.parse(readFileSync(path.join(root,'lib/rating-data.json'),'utf8'));
 const maps=JSON.parse(readFileSync(path.join(root,'lib/maps-data.json'),'utf8'));
 const gear=JSON.parse(readFileSync(path.join(root,'lib/gear-data.json'),'utf8'));
 if(!Array.isArray(rating.reserves)||!Array.isArray(rating.species)||!Array.isArray(maps.reserves)||!Array.isArray(gear.items))throw Error('Public catalogs are missing reserve, animal, map, or gear rows');
 const mapsById=new Map(maps.reserves.map(reserve=>[reserve.id,reserve]));
 const reserves=rating.reserves.map(reserve=>{
  const mapped=mapsById.get(reserve.id);
  const animals=(reserve.species||[]).map(key=>rating.species.find(species=>species.key===key)).filter(Boolean);
  return {id:reserve.id,name:reserve.name,speciesCount:animals.length,poiCount:mapped?.poi?.length||0,mapName:mapped?.name||reserve.name};
 });
 const species=rating.species.map(animal=>({key:animal.key,name:animal.name,animalClass:animal.animalClass,greatOne:animal.greatOne?.eligible===true}));
 const weapons=gear.items.filter(item=>item.kind==='weapons').length;
 const ammo=gear.items.filter(item=>item.kind==='ammo').length;
 const furs=rating.species.reduce((sum,animal)=>sum+(animal.furs?.length||0),0);
 const poi=maps.reserves.reduce((sum,reserve)=>sum+(reserve.poi?.length||0),0);
 const greatOnes=species.filter(animal=>animal.greatOne).map(animal=>animal.name);
 const stamps=[rating.builtAt,maps.observedAt,gear.observedAt].filter(value=>typeof value==='string'&&Number.isFinite(Date.parse(value))).sort();
 const lastmod=(stamps.at(-1)||'').slice(0,10);
 return {reserves,species,weapons,ammo,furs,poi,greatOnes,lastmod,reserveCount:reserves.length,speciesCount:species.length};
}
function metaDescription(facts){
 return `GrindZone is a free unofficial companion for theHunter: Call of the Wild. Browse ${facts.reserveCount} reserve maps, ${facts.speciesCount} animal references, ${facts.furs} fur-template entries, ${facts.weapons} weapons and ${facts.ammo} ammunition rows, plus trophy-card tools. No account or player save required.`;
}
function crawlableHtml(facts){
 const reserveItems=facts.reserves.map(reserve=>`<li><strong>${esc(reserve.name)}</strong> — ${reserve.speciesCount} species, ${reserve.poiCount} named map locations</li>`).join('');
 const animalItems=facts.species.map(animal=>`<li>${esc(animal.name)}${Number.isInteger(animal.animalClass)?` · class ${animal.animalClass}`:''}${animal.greatOne?' · Great One species':''}</li>`).join('');
 return `<article class="panel crawl-summary">
  <div class="eyebrow">UNOFFICIAL THEHUNTER: CALL OF THE WILD COMPANION</div>
  <h1>GrindZone field companion</h1>
  <p>${esc(metaDescription(facts))}</p>
  <p>GrindZone is an independent fan project. It is not affiliated with, endorsed by, or an official DLC from Avalanche Studios Group or Expansive Worlds. Interactive maps, filters and the share studio need JavaScript; this summary lists the public reference library.</p>
  <h2>Public field companion tools</h2>
  <ul>
   <li>Real reserve maps with ${facts.poi} named reference locations across outposts, lookouts, landmarks and hunting structures</li>
   <li>Reserve rosters for all ${facts.reserveCount} included hunting grounds</li>
   <li>Animal score, weight, difficulty and class references for ${facts.speciesCount} animals</li>
   <li>Rare-fur guide covering ${facts.furs} species and sex fur-template entries</li>
   <li>Weapons and ammunition comparisons for ${facts.weapons} weapon variants and ${facts.ammo} ammunition rows</li>
   <li>Share studio for square, portrait, wide, collage and hunting-thumbnail trophy cards</li>
   <li>Career companion preview using clearly labeled fictional sample data</li>
  </ul>
  <h2>Included reserves</h2>
  <ul>${reserveItems}</ul>
  <h2>Animal references</h2>
  <p>${facts.speciesCount} animal entries. Great One species in this snapshot: ${facts.greatOnes.map(esc).join(', ')}.</p>
  <ul>${animalItems}</ul>
  <p>Source and local Windows companion instructions: <a href="${REPO}">${REPO}</a>.</p>
 </article>`;
}
function jsonLd(facts){
 const description=metaDescription(facts);
 return JSON.stringify({
  '@context':'https://schema.org',
  '@graph':[
   {
    '@type':'WebSite',
    '@id':SITE+'#website',
    name:'GrindZone',
    url:SITE,
    description,
    inLanguage:'en',
    publisher:{'@type':'Organization',name:'flavorgood',url:'https://github.com/flavorgood'}
   },
   {
    '@type':'WebApplication',
    '@id':SITE+'#app',
    name:'GrindZone',
    url:SITE,
    description,
    applicationCategory:'GameApplication',
    operatingSystem:'Web browser',
    browserRequirements:'Requires JavaScript for interactive maps and tools. A static library summary is present in the page HTML.',
    isAccessibleForFree:true,
    offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},
    featureList:[
     `${facts.reserveCount} reserve maps with ${facts.poi} named reference locations`,
     `${facts.speciesCount} animal score, weight and class references`,
     `${facts.furs} species and sex fur-template entries`,
     `${facts.weapons} weapon-variant rows and ${facts.ammo} ammunition rows`,
     'Share studio for customizable trophy cards',
     'Public career companion with fictional sample data'
    ],
    about:{'@type':'VideoGame',name:'theHunter: Call of the Wild'},
    isPartOf:{'@id':SITE+'#website'},
    sameAs:REPO
   }
  ]
 }).replace(/</g,'\\u003c');
}
function robotsTxt(){
 return `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`;
}
function sitemapXml(facts){
 const pages=[
  ['', '1.0'],
  ['#maps','0.8'],
  ['#reserves','0.8'],
  ['#reference','0.8'],
  ['#rares','0.7'],
  ['#gear','0.7'],
  ['#studio','0.6'],
  ['#career','0.6'],
  ['#faq','0.5']
 ];
 const lastmod=facts.lastmod?`<lastmod>${xml(facts.lastmod)}</lastmod>`:'';
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(([hash,priority])=>`  <url><loc>${xml(SITE+hash)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>${priority}</priority></url>`).join('\n')}\n</urlset>\n`;
}
function applyPublicHtml(html,facts){
 const description=metaDescription(facts);
 const crawlable=crawlableHtml(facts);
 const replacements={
  '__COTW_META_DESCRIPTION__':esc(description),
  '__COTW_JSONLD__':jsonLd(facts),
  '__COTW_CRAWLABLE__':crawlable,
  '__COTW_NOSCRIPT__':`<p>GrindZone needs JavaScript for interactive maps and tools. This public library summary remains available without JavaScript.</p>${crawlable}`
 };
 for(const [token,value] of Object.entries(replacements)){
  if(!html.includes(token))throw Error('Public HTML is missing '+token);
  html=html.replaceAll(token,value);
 }
 if(/__COTW_[A-Z0-9_]+__/.test(html.replace('__COTW_FEEDBACK_ENDPOINT__','')))throw Error('Public HTML still contains an unresolved SEO placeholder');
 return html;
}
const facts=catalogFacts();
const outputs={'index.html':readFileSync(path.join(root,'public/public.html'))};
const configuredFeedbackEndpoint=process.env.COTW_FEEDBACK_ENDPOINT?.trim()||'';
let feedbackOrigin='';
if(configuredFeedbackEndpoint){let parsed;try{parsed=new URL(configuredFeedbackEndpoint);}catch{throw Error('COTW_FEEDBACK_ENDPOINT must be an absolute HTTP(S) origin');}if(!['http:','https:'].includes(parsed.protocol)||parsed.pathname!=='/'||parsed.search||parsed.hash)throw Error('COTW_FEEDBACK_ENDPOINT must be an origin without a path');feedbackOrigin=parsed.origin;}
outputs['index.html']=Buffer.from(applyPublicHtml(outputs['index.html'].toString(),facts).replace('__COTW_FEEDBACK_ENDPOINT__',configuredFeedbackEndpoint).replace("connect-src 'self'","connect-src 'self'"+(feedbackOrigin?' '+feedbackOrigin:'')));
for(const name of files)outputs[name]=readFileSync(path.join(root,'public',name));
outputs['catalog/reference.json']=readFileSync(path.join(root,'lib/rating-data.json'));
outputs['catalog/gear.json']=readFileSync(path.join(root,'lib/gear-data.json'));
outputs['catalog/maps.json']=readFileSync(path.join(root,'lib/maps-data.json'));
outputs['robots.txt']=Buffer.from(robotsTxt());
outputs['sitemap.xml']=Buffer.from(sitemapXml(facts));
outputs['.nojekyll']=Buffer.from('');
outputs['APC-MIT.txt']=readFileSync(path.join(root,'licenses/APC-MIT.txt')); 
// Every allowlisted asset is UTF-8 text. Normalize checkout line endings before
// hashing so Windows and Linux publish the same files and cache identities.
for(const name of Object.keys(outputs))outputs[name]=Buffer.from(outputs[name].toString('utf8').replace(/\r\n/g,'\n'));
const buildTag=createHash('sha256').update(Object.entries(outputs).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([n,b])=>n+':'+createHash('sha256').update(b).digest('hex')).join('\n')).digest('hex').slice(0,16);
for(const [name,bytes]of Object.entries(outputs)){let text=bytes.toString();if(name.endsWith('.js'))text=text.replace(/(from\s*['"]\.\/[^'"]+\.js)(['"])/g,'$1?v='+buildTag+'$2');if(name==='index.html')text=text.replace(/((?:src|href)="\.\/[^"]+\.(?:js|css|svg))(")/g,'$1?v='+buildTag+'$2');if(name.endsWith('.js')||name==='index.html')outputs[name]=Buffer.from(text);}
const forbidden=/765611\d{11}|[A-Za-z]:\\Users\\|gh[pousr]_[A-Za-z0-9]{20}|github_pat_|journal\.sqlite|"sourceFolder"\s*:|"HarvestHistory"\s*:|"StatsData"\s*:/;
for(const [name,bytes] of Object.entries(outputs)){if(forbidden.test(bytes.toString()))throw Error('Private content in public projection: '+name);}
if(existsSync(out)){const walk=d=>readdirSync(d).flatMap(n=>{const p=path.join(d,n);if(lstatSync(p).isSymbolicLink())throw Error('No public symlinks');return lstatSync(p).isDirectory()?walk(p):[path.relative(out,p).replaceAll('\\','/')];});for(const n of walk(out))if(!Object.hasOwn(outputs,n)&&n!=='build.json')throw Error('Unreviewed public output: '+n);}
mkdirSync(out,{recursive:true});const manifest=[];
for(const [name,bytes]of Object.entries(outputs)){const p=path.join(out,name);mkdirSync(path.dirname(p),{recursive:true});writeFileSync(p,bytes);manifest.push({path:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
writeFileSync(path.join(out,'build.json'),JSON.stringify({schema:'field.public_build.v1',version:JSON.parse(readFileSync(path.join(root,'package.json'))).version,mode:'public_no_player_data',buildTag,files:manifest},null,2)+'\n');
console.log(JSON.stringify({publicFiles:manifest.length,bytes:manifest.reduce((s,f)=>s+f.bytes,0),output:'docs',privateDataIncluded:false}));
