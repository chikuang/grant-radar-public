import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

async function load(file) {
  const {outputText} = ts.transpileModule(readFileSync(file,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}
  });
  return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
}
const {classify, compareRows, cutoff, matches}=await load('lib/list.ts');
const {publicCatalog}=await load('lib/catalog.ts');
const fixed={deadline:'2026-12-17T23:59',deadlineType:'fixed',deadlineTimezone:'America/Los_Angeles'};
test('the public list is independent of the old account and browser workspace',()=>{
  const entry=readFileSync('main.tsx','utf8');
  assert.match(entry,/publicCatalog\.map/);
  assert.doesNotMatch(entry,/localStorage|sessionStorage|fetch\(|client-api|local-store|[Ww]orkspace|[Pp]rofile|[Ll]ogin/);
  assert.equal(new Set(publicCatalog.map(g=>g.id)).size,publicCatalog.length);
  for(const g of publicCatalog) {
    assert.equal(new URL(g.url).protocol,'https:');
    assert.ok(!g.reason && !g.nextStep && g.amount && g.checked);
    if(g.deadlineType==='fixed') assert.ok(g.deadlineTimezone);
    if(g.amountLabel) assert.ok(g.amountLabel.length<60);
  }
});
test('Pacific cutoff remains open across UTC midnight, then closes at the stated minute',()=>{
  assert.equal(classify(fixed,new Date('2026-12-18T07:58Z')).status,'Upcoming');
  assert.equal(classify(fixed,new Date('2026-12-18T07:59Z')).status,'Closed');
  assert.equal(cutoff(fixed),'11:59 pm PT');
});
test('date-only host dates use the host calendar day without inventing a time',()=>{
  const g={deadline:'2026-12-24',deadlineType:'date',deadlineTimezone:'Asia/Taipei'};
  assert.equal(classify(g,new Date('2026-12-24T15:59Z')).days,0);
  assert.equal(classify(g,new Date('2026-12-24T16:00Z')).status,'Closed');
  assert.match(cutoff(g),/check time/);
});
test('next deadlines sort ahead of rolling, undated and closed records',()=>{
  const rows=[{deadlineType:'pending',deadlineNote:'Closed: exhausted'}, {deadlineType:'pending'}, {deadlineType:'rolling'},fixed,{...fixed,deadline:'2026-12-20T23:59'}]
    .map(g=>classify(g,new Date('2026-12-16T10:30Z'))).sort((a,b)=>compareRows(a,b,'deadline',false));
  assert.deepEqual(rows.map(r=>r.status),['Upcoming','Upcoming','Rolling','Undated','Closed']);
  assert.equal(rows[0].grant.deadline,fixed.deadline);
});
test('topic, search terms, audience and support intersect without setup',()=>{
  const g={title:'AI Fellowship',agency:'Agency',tags:['Learning'],collections:['ml'],audience:'both',support:'Fellowship'};
  assert.ok(matches(g,' LEARNING   agency ','ml','students','Fellowship'));
  assert.ok(!matches(g,'learning','ml','students','Grant'));
  assert.ok(!matches(g,'agency','industry','',''));
  assert.ok(!matches({...g,audience:'students'},'','','faculty',''));
});

test('logo matching uses a reviewed local file or leaves the name alone', async () => {
  const {funderLogo} = await load('lib/funders.ts');
  assert.equal(funderLogo('NIH'), './funders/nih.svg');
  assert.equal(funderLogo('NIH STRIDES'), funderLogo('NIH'));
  assert.equal(funderLogo('NVIDIA'), './funders/nvidia.ico');
  assert.equal(funderLogo('NSF / NIH'), funderLogo('NSF'));
  assert.equal(funderLogo('Unknown'), undefined);
  assert.equal(funderLogo('NIH lookalike'), undefined);
  assert.equal(funderLogo('constructor'), undefined);
  const notices = readFileSync('FUNDER_LOGOS.md','utf8');
  for (const {agency} of publicCatalog) {
    const logo = funderLogo(agency);
    if (!logo) continue;
    assert.match(logo,/^\.\/funders\/[a-z0-9-]+\.(png|svg|ico|webp|jpeg)$/);
    const path = 'public/' + logo.slice(2);
    assert.ok(readFileSync(path).length > 0);
    assert.ok(notices.includes('(' + path + ')'));
  }
});

test('sorting never mixes expired entries into the current section and filters remove empty sections',async()=>{
  const {sectionsFor}=await load('lib/list.ts');
  const mixed=['Closed','Upcoming','Closed','Rolling','Undated'].map(status=>({status}));
  const [current,past]=sectionsFor(mixed);
  assert.deepEqual(current.rows,[mixed[1],mixed[3],mixed[4]]);
  assert.deepEqual(past.rows,[mixed[0],mixed[2]]);
  assert.equal(sectionsFor([mixed[0]])[0].id,'past-due');
  assert.equal(sectionsFor([mixed[4]])[0].title,'Watchlist');
  assert.equal(sectionsFor([]).length,0);
  assert.equal(sectionsFor([classify(fixed,new Date('2026-12-18T07:58Z'))])[0].id,'ongoing');
  assert.equal(sectionsFor([classify(fixed,new Date('2026-12-18T07:59Z'))])[0].id,'past-due');
});
