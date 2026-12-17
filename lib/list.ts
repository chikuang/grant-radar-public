import type {Grant} from './grants';

export const statuses = ['All', 'Upcoming', 'Rolling', 'Undated', 'Closed'] as const;
export type Filter = typeof statuses[number];
type Status = Exclude<Filter, 'All'>;
export type Column = 'agency' | 'title' | 'support' | 'deadline';
export type Row = { grant: Grant; status: Status; days: number | null };

const clocks = new Map<string,Intl.DateTimeFormat>();
function clock(now: Date, zone?: string) {
  const key = zone || 'local';
  if (!clocks.has(key)) clocks.set(key, new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }));
  const part = Object.fromEntries(clocks.get(key)!.formatToParts(now).map(t => [t.type,t.value]));
  return part.year+'-'+part.month+'-'+part.day+'T'+part.hour+':'+part.minute;
}

export function classify(grant: Grant, now: Date): Row {
  const {deadline, deadlineType, deadlineTimezone, deadlineNote} = grant;
  if (deadlineType === 'rolling') return {grant,status:'Rolling',days:null};
  if (!deadline || deadlineType === 'pending' || deadlineType === 'unknown') {
    return {grant,status:/^Closed\b/i.test(deadlineNote) ? 'Closed' : 'Undated',days:null};
  }

  // Compare wall times at the funder. Date-only listings stay visible for
  // that calendar day without implying a midnight submission deadline.
  const current = clock(now, deadlineTimezone);
  const days = (Date.parse(deadline.slice(0,10)) - Date.parse(current.slice(0,10))) / 86400000;
  const passed = deadlineType === 'fixed' ? current >= deadline : days < 0;
  return {grant,days,status:passed ? 'Closed' : 'Upcoming'};
}

export function compareRows(a:Row,b:Row,column:Column,reverse:boolean) {
  const dir = reverse ? -1 : 1;
  if (column === 'deadline') {
    const rank = statuses.indexOf(a.status) - statuses.indexOf(b.status);
    if (rank) return rank;
    const byDate = a.grant.deadline.slice(0,10).localeCompare(b.grant.deadline.slice(0,10));
    if (byDate) return dir * (a.status === 'Closed' ? -byDate : byDate);
  } else {
    const byField = a.grant[column].localeCompare(b.grant[column]);
    if (byField) return dir * byField;
  }
  return a.grant.agency.localeCompare(b.grant.agency) || a.grant.title.localeCompare(b.grant.title);
}

export function matches(g:Grant, query:string, collection:string, audience:string, support:string, region='', overseas=false) {
  if (region && !g.collections.includes(region)) return false;
  if (overseas && !g.overseasFaculty) return false;
  if (collection && !g.collections.includes(collection)) return false;
  if (audience && g.audience !== 'both' && g.audience !== audience) return false;
  if (support && g.support !== support) return false;
  const text = [g.title,g.agency,g.code,g.support,g.summary,g.route,...g.tags,...g.collections].join(' ').toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every(word => text.includes(word));
}

export function cutoff(g:Grant) {
  if (g.deadlineType === 'fixed') {
    const [hour,minute] = g.deadline.slice(11).split(':');
    const zones:Record<string,string> = {'America/Los_Angeles':'PT','America/Toronto':'ET','America/New_York':'ET','Asia/Taipei':'Taipei'};
    const zone = g.deadlineTimezone || '';
    return (+hour % 12 || 12)+':'+minute+(+hour>=12?' pm ':' am ')+(zones[zone] || zone);
  }
  if (g.cutoffLabel) return g.cutoffLabel;
  if (g.deadlineTimezone === 'Asia/Taipei') return 'Taiwan · check time';
  if (/5 pm.*local time/i.test(g.deadlineNote)) return '5 pm institution local';
  return 'Check cutoff';
}

// Keep the two sections separate even when the visitor sorts by funder or type.
export function sectionsFor(rows: Row[]) {
  const current = rows.filter(r => r.status !== 'Closed');
  const past = rows.filter(r => r.status === 'Closed');
  const undated = current.filter(r => r.status === 'Undated').length;
  const title = !undated ? 'Ongoing' : undated === current.length ? 'Watchlist' : 'Ongoing & watchlist';
  return [
    {id:'ongoing', title, rows:current},
    {id:'past-due', title:'Past due & closed', rows:past}
  ].filter(section => section.rows.length);
}
