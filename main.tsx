import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {Archive, CalendarDays, ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ChevronDown, Search, X} from 'lucide-react';
import {publicCatalog} from './lib/catalog';
import {collections, type Grant} from './lib/grants';
import {classify, compareRows, cutoff, matches, sectionsFor, statuses, type Column, type Filter, type Row} from './lib/list';
import {funderLogo} from './lib/funders';
import './app/list.css';

declare const __LAST_UPDATE__: string;
const types = [...new Set(publicCatalog.map(g => g.support))].sort();
const format = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const date = (d:string) => format.format(new Date(d.slice(0,10)));
const linked = new URLSearchParams(location.hash.slice(1)).get('grant');
const initial = publicCatalog.find(g => g.id === linked)?.id;
// Old sign-in callbacks are obsolete. Drop their fragment without reading a token.
if (location.hash.startsWith('#code=') || location.hash.startsWith('#state=')) {
  history.replaceState(null, '', location.pathname);
}
const regions = ['georgia','canada','taiwan'];
const params = new URLSearchParams(location.search);
const selectedRegion = regions.find(key => key === params.get('region')) || '';
const labels = {agency:'Funder',title:'Program',support:'Type',deadline:'Deadline'};
const audienceNames = {students:'Students',faculty:'Faculty',both:'Faculty and students'};

function FilterMenu({name, value, change, children}:{
  name:string; value:string; change:(s:string)=>void; children:ReactNode;
}) {
  return <label className="chooser">
    <select aria-label={name} value={value} onChange={e => change(e.target.value)}>
      <option value="">{name}</option>{children}
    </select>
    <ChevronDown size={15} aria-hidden/>
  </label>;
}

function Deadline({grant:g,status,days}:Row) {
  if (!g.deadline) return <span className={'status '+status}>{
    status==='Undated' ? (g.deadlineType==='pending'?'On hold':'Check intake') : status
  }</span>;
  const stage = /^(Required )?LOI\b/i.test(g.deadlineNote) ? 'LOI' :
    /^(Host institutional|Institutional submission)/i.test(g.deadlineNote) ? 'Host' :
    /^Pre-proposal/i.test(g.deadlineNote) ? 'Pre-proposal' : '';
  const soon = status==='Upcoming' && days!==null && days<=7;
  return <div className={'date '+status+(soon?' soon':'')}>
    <time dateTime={g.deadline.slice(0,10)}>{date(g.deadline)}</time>
    {stage && <abbr title={stage==='LOI'?'Letter of intent':stage==='Host'?'Host institution submission':'Required pre-proposal'}>{stage}</abbr>}
    <small>{status==='Closed'?'Closed':cutoff(g)}{soon && ' · '+(days===0?'Today':days===1?'Tomorrow':days+' days')}</small>
  </div>;
}

function Entry({row,open,toggle}:{row:Row;open:boolean;toggle:()=>void}) {
  const g = row.grant;
  const id = 'grant-'+g.id;
  const logo = funderLogo(g.agency);
  return <tbody id={id} className={open?'expanded':''}>
    <tr className="listing" onClick={e => {if (!(e.target as Element).closest('a,button')) toggle();}}>
      <td className="agency">
        <span className="funder">
          {logo && <img src={logo} width="32" height="32" alt="" loading="lazy" decoding="async"
            onError={event => {event.currentTarget.hidden = true;}}/>}
          <span>{g.agency}</span>
        </span>
      </td>
      <td className="program">
        <a href={g.url} target="_blank" rel="noopener noreferrer">{g.title}&nbsp;<ArrowUpRight size={14} aria-hidden/></a>
        {g.route && <small className="route">{g.route}</small>}
      </td>
      <td className="type"><span data-kind={g.support}>{g.support}</span></td>
      <td className="funds"><span title={g.amount}>{g.amountLabel || g.amount}</span></td>
      <td className="due"><Deadline {...row}/></td>
      <td className="more">
        <button aria-label={'Details for '+g.title} aria-expanded={open} aria-controls={open?id+'-details':undefined} onClick={toggle}>
          <ChevronDown size={17} aria-hidden/>
        </button>
      </td>
    </tr>
    {open && <tr className="details" id={id+'-details'}><td colSpan={6}>
      <div className="detail-wrap">
        <p className="summary"><b>{g.code}</b> · {g.summary}</p>
        <dl>
          <dt>Timing</dt><dd>{g.deadlineNote}</dd>
          <dt>Funding</dt><dd>{g.amount}</dd>
          <dt>Eligibility</dt><dd>{audienceNames[g.audience]} · {g.eligibility}</dd>
        </dl>
        <div className="links">
          <a href={g.url} target="_blank" rel="noopener noreferrer">Official page <ArrowUpRight size={13} aria-hidden/></a>
          {g.relatedSources?.map(s => <a key={s.url+s.label} href={s.url} target="_blank" rel="noopener noreferrer">{s.label} <ArrowUpRight size={13} aria-hidden/></a>)}
          <span>Last Update {date(g.checked)}</span>
        </div>
      </div>
    </td></tr>}
  </tbody>;
}

function List() {
  const [query,search] = useState('');
  const [region,setRegion] = useState(selectedRegion);
  const [overseas,setOverseas] = useState(selectedRegion==='canada' && params.get('overseas')==='1');
  const [topic,setTopic] = useState('');
  const [audience,setAudience] = useState('');
  const [support,setSupport] = useState('');
  const [status,filter] = useState<Filter>('All');
  const [column,sortBy] = useState<Column>('deadline');
  const [reverse,setReverse] = useState(false);
  const [open,expand] = useState(initial);
  const [now,tick] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => tick(new Date());
    const timer = setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    if (initial) document.getElementById('grant-'+initial)?.scrollIntoView({block:'center'});
    else if (['#ongoing','#past-due'].includes(location.hash)) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
    return () => {clearInterval(timer); window.removeEventListener('focus',refresh);};
  },[]);
  function selectRegion(key:string, abroad=false) {
    setRegion(key);
    setOverseas(abroad);
    expand(undefined);
    const url = new URL(location.href);
    if (key) url.searchParams.set('region',key);
    else url.searchParams.delete('region');
    if (abroad) url.searchParams.set('overseas','1');
    else url.searchParams.delete('overseas');
    url.hash = '';
    history.replaceState(null,'',url);
  }
  const rows = useMemo(() => publicCatalog.map(g => classify(g,now)),[now]);
  const pool = rows.filter(r => matches(r.grant,query,topic,audience,support,region,overseas));
  const group = (key:Filter) => key==='All'?pool:pool.filter(r => r.status===key);
  const shown = group(status).sort((a,b) => compareRows(a,b,column,reverse));
  const sections = sectionsFor(shown);
  function reset() {
    search(''); selectRegion(''); setTopic(''); setAudience(''); setSupport(''); filter('All');
    sortBy('deadline'); setReverse(false); expand(undefined);
  }
  function heading(key:Column) {
    const active = key===column;
    const Icon = !active ? ArrowUpDown : reverse ? ArrowDown : ArrowUp;
    return <th scope="col" aria-sort={active?(reverse?'descending':'ascending'):undefined}>
      <button onClick={() => {sortBy(key); setReverse(active && !reverse);}}>
        {labels[key]} <Icon size={14} aria-hidden/>
      </button>
    </th>;
  }
  return <main>
    <header>
      <img width="76" height="76" alt="" src="./grant-radar-kawaii.png"/>
      <div><h1>Grant Radar</h1><p>Research grants, fellowships and computing resources</p></div>
      <div className="credit">
        <div>Built by <a href="https://chikuang.github.io/#home">Chi-Kuang Yeh</a></div>
        <div>Assistant Professor in Statistics, Georgia State University</div>
      </div>
    </header>
    <section aria-label="Filter opportunities">
      <div className="filters">
        <div className="search">
          <Search size={18} aria-hidden/>
          <input type="text" inputMode="search" aria-label="Search opportunities" placeholder="Search programs, funders or topics" value={query} onChange={e=>search(e.target.value)}/>
          {query && <button aria-label="Clear search" onClick={()=>search('')}><X size={16}/></button>}
        </div>
        <FilterMenu name="All regions" value={region} change={selectRegion}>
          {regions.map(k=><option key={k} value={k}>{collections[k]}</option>)}
        </FilterMenu>
        <FilterMenu name="All topics" value={topic} change={setTopic}>
          {Object.entries(collections).filter(([k])=>k!=='all' && !regions.includes(k)).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </FilterMenu>
        <FilterMenu name="All types" value={support} change={setSupport}>
          {types.map(t=><option key={t}>{t}</option>)}
        </FilterMenu>
        <FilterMenu name="Everyone" value={audience} change={value=>{
          setAudience(value);
          if (value==='students' && overseas) selectRegion(region);
        }}>
          <option value="faculty">Faculty</option><option value="students">Students</option>
        </FilterMenu>
      </div>
      {region==='canada' && audience!=='students' && <label className="overseas">
        <input type="checkbox" checked={overseas} onChange={e=>selectRegion(region,e.target.checked)}/>
        Faculty based outside Canada · includes host nominations and partnerships
      </label>}
      <div className="groups" role="group" aria-label="Deadline status">
        {statuses.map(k=><button key={k} data-filter={k} aria-pressed={status===k} onClick={()=>filter(k)}>{k==='Closed'?'Past due':k} <span>{group(k).length}</span></button>)}
        <span className="updated">Last Update <time dateTime={__LAST_UPDATE__}>{date(__LAST_UPDATE__)}</time></span>
        {(query||region||topic||audience||support||status!=='All'||column!=='deadline'||reverse) && <button className="reset" onClick={reset}>Reset</button>}
      </div>
    </section>
    <div role="status" className="sr">{shown.length} opportunities</div>
    {sections.map(section => {
      const past = section.id === 'past-due';
      const Icon = past ? Archive : CalendarDays;
      const other = sections.find(item => item !== section);
      return <section key={section.id} className="funding-section" id={section.id}
        aria-labelledby={section.id+'-title'}>
        <div className="section-bar">
          <h2 id={section.id+'-title'}><Icon size={18} aria-hidden/>{section.title}
            <span>{section.rows.length}</span>
          </h2>
          {other && <a href={'#'+other.id}>
            {past ? <><ArrowUp size={14} aria-hidden/>{other.title.split(' & ')[0]}</> :
              <>Past due<ArrowDown size={14} aria-hidden/></>}
          </a>}
        </div>
        <table aria-labelledby={section.id+'-title'}>
          <colgroup><col/><col/><col/><col/><col/><col/></colgroup>
          <thead><tr>{heading('agency')}{heading('title')}{heading('support')}<th scope="col">Funding</th>{heading('deadline')}<th scope="col"><span className="sr">Details</span></th></tr></thead>
          {section.rows.map(row => <Entry key={row.grant.id} row={row} open={open===row.grant.id}
            toggle={() => expand(open===row.grant.id?undefined:row.grant.id)}/>)}
        </table>
      </section>;
    })}
    {!shown.length && <p className="empty">No matches. <button onClick={reset}>Show all opportunities</button></p>}
    <footer>Check eligibility and deadlines on the funder’s website. <a href="#top">Back to top ↑</a></footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<List/>);
