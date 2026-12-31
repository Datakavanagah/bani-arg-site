import type {Model} from './Office';

const tehran = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'});
export type FollowUp = {
  path:string; title:string; owner:string; unit:string; kind:string;
  deadline:string; late:boolean; urgent:boolean; decision:boolean; progress?:number;
};

export function management(model:Model, now:number) {
  const {user,data,schedule}=model;
  const today=tehran.format(now);
  const end=new Date(Date.parse(today)+6*86400000).toISOString().slice(0,10);
  const people=new Map([...schedule.people,...data.users].map(p=>[p.id,p]));
  const name=(id:string)=>people.get(id)?.fullName||id;
  const rows:FollowUp[]=[];
  const meetings=user.sections.includes('meetings');
  if(meetings) for(const w of schedule.work) {
    if(w.progress>=100)continue;
    rows.push({path:'/meetings#work-'+w.id,title:w.title,owner:name(w.assignee),
      unit:people.get(w.assignee)?.unit||'بدون واحد مشخص',kind:w.meeting?'مصوبه':'وظیفه',
      deadline:w.deadline,late:!!w.deadline&&w.deadline<today,urgent:false,decision:false,progress:w.progress});
  }
  if(user.sections.includes('inbox')){
    if(user.role==='ceo'&&user.rights.includes('inbox.approve'))for(const t of data.tickets){
      if(t.stage!=='final')continue;
      rows.push({path:'/inbox#'+t.id,title:t.title,owner:name(t.author),unit:t.unit||'بدون واحد مشخص',kind:'درخواست',
        deadline:'',late:false,urgent:false,decision:true});
    }
    for(const f of data.flows?.cases||[]){
      if(!f.actionable)continue;
      rows.push({path:'/inbox#'+f.id,title:f.title,owner:name(f.author),unit:f.unit||'بدون واحد مشخص',kind:f.category,
        deadline:f.due?tehran.format(f.due):'',late:!!f.due&&f.due<now,urgent:f.priority==='فوری',decision:true});
    }
  }
  rows.sort((a,b)=>Number(b.late)-Number(a.late)||Number(b.urgent)-Number(a.urgent)||
    (a.deadline||'9999').localeCompare(b.deadline||'9999')||a.title.localeCompare(b.title,'fa'));
  const sessions=meetings?schedule.meetings.filter(m=>m.day===today).sort((a,b)=>a.time.localeCompare(b.time)):[];
  return {today,end,rows,sessions};
}

export function breakdown(rows:FollowUp[]){
  const units=new Map<string,{name:string;total:number;late:number}>();
  for(const row of rows){
    const group=units.get(row.unit)??{name:row.unit,total:0,late:0};
    group.total++;
    if(row.late)group.late++;
    units.set(row.unit,group);
  }
  return [...units.values()].sort((a,b)=>b.late-a.late||b.total-a.total);
}
