import {useProjects} from '../../../pages/Central';
import {useNavigate} from 'react-router-dom';
import {useApp} from '../../../context/AppContext';
import {SharedDeputyCommandHero,SharedDeputyCommandBoard,type WorkspaceSource} from '../../components/deputy/DeputyCommandWorkspace';
import type {DeputyKey} from '../../types';
import type {Model,Operation} from '../../../pages/Office';
export type Inputs={model:Model;deputy:DeputyKey;title:string};
export function useDashboard({model,deputy,title}:Inputs){
 const navigate=useNavigate(),{theme,openAssistantWithPrompt}=useApp();
 const projectActions=useProjects();
 const projects=model.projects.filter(p=>p.deputyKey===deputy);
 const all=model.office.records.filter(r=>r.deputy===deputy&&r.step>=0);
 const rows=(kind:string)=>all.filter(r=>r.kind===kind);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
 const days=(r:Operation)=>Math.round((Date.parse(r.deadline)-Date.parse(today))/86400000);
 const open=(kind:string,id='')=>navigate('/deputies/'+deputy+'/'+kind+(id?'#'+id:''));
 const select=(r:Operation)=>open(r.kind,r.id);
 const link=(destination:string)=>{
   const [key,filter]=destination.split('?');
   if(key==='portfolio')return model.user.sections.includes('projects')?()=>navigate('/projects?unit='+deputy+(filter?'&'+filter:'')):undefined;
   if(!model.office.schemas[deputy]?.[key])return undefined;
   return ()=>navigate('/deputies/'+deputy+'/'+key+(filter?'?'+filter:''));
 };
 const go={navigate,link,create:(kind:string)=>open(kind,model.user.rights.includes(deputy+'.create')?'new':''),open,today,days,ask:(prompt:string)=>model.user.sections.includes('assistant')?openAssistantWithPrompt(prompt):navigate('/desk'),status:(r:Operation)=>model.office.schemas[deputy][r.kind].steps[r.step]??'—',months:(data:Operation[])=>Array.from(new Set(data.map(r=>r.deadline.slice(0,7)))).sort()};
 const pending=all.filter(r=>r.step<model.office.schemas[deputy][r.kind].steps.length-1);
 const late=pending.filter(r=>days(r)<0).length;
 const agenda=()=>navigate('/meetings'),inbox=()=>navigate('/inbox');
 const staff=model.schedule.people.filter(m=>m.unit===title||m.unit===deputy||m.unit===title.replace('معاونت ',''));
 const tasks=model.schedule.work.filter(w=>staff.some(m=>m.id===w.assignee));
 const source:WorkspaceSource={
  central:()=>navigate('/meetings#new-task'),canCreate:model.user.rights.includes('meetings.create'),canMove:projectActions.currentRoleDef.canEdit,openWork:id=>navigate('/meetings#work-'+id),currentUserName:model.user.id,projects,requests:model.data.tickets.filter(t=>(t.unit===title||t.unit===deputy||t.unit===title.replace('معاونت ',''))&&['review','final'].includes(t.stage)).map(t=>({id:t.id,title:t.title,code:t.id,type:'درخواست خرید',box:'ورودی',stage:t.stage,description:t.body,attachments:[],history:[],unit:t.unit,requester:t.author,deputyKey:deputy,date:t.history.length?new Date(t.history[0].at).toLocaleDateString('fa-IR'):'',priority:'عادی',status:'در انتظار تأیید'})),
  meetings:model.schedule.meetings.map(m=>({id:m.id,code:m.id,title:m.title,date:m.day,time:m.time,location:m.place,organizer:'',attendees:m.participants,agenda:[m.agenda],minutes:'',status:m.day===today?'امروز':m.day<today?'برگزارشده':'برنامه‌ریزی‌شده',resolutions:tasks.filter(w=>w.meeting===m.id).map(w=>({id:w.id,code:w.id,title:w.title,assignee:w.assignee,deputy:title,deadline:w.deadline,progress:w.progress,overdue:w.deadline<today&&w.progress<100,status:w.progress===100?'تکمیل‌شده':w.deadline<today?'عقب‌افتاده':'در حال اجرا'}))})),deputyTasks:tasks.filter(w=>!w.meeting).map(w=>({id:w.id,deputyKey:deputy,title:w.title,assignee:w.assignee,dueDate:w.deadline,priority:'متوسط',status:w.progress===100?'تکمیل‌شده':w.progress?'در حال انجام':'انجام‌نشده'})),
  deputies:[{key:deputy,title,headName:staff.find(m=>m.role==='unit_manager')?.fullName??'',health:pending.length?Math.round(100*(1-late/pending.length)):0,openTasks:0,pendingApprovals:0,activeProjects:projects.length,topAlert:pending.length?pending.length+' پرونده باز · '+late+' معوق · سلامت بر اساس سهم پرونده‌های بدون تأخیر':'پرونده بازی ثبت نشده است',trend:[],trendDelta:'',route:'/deputies/'+deputy,budgetUtilization:0}],
  settings:{fiscalYear:new Date().toLocaleDateString('fa-IR',{year:'numeric'})},
  openAssistantWithPrompt:go.ask,addDeputyTask:agenda,updateDeputyTaskStatus:agenda,deleteDeputyTask:agenda,moveProjectTask:projectActions.moveProjectTask,handleRequestAction:id=>navigate('/inbox#'+id),updateResolutionProgress:id=>navigate('/meetings#'+id)
 };
 return {hero:<SharedDeputyCommandHero source={source} deputyKey={deputy}/>,board:<SharedDeputyCommandBoard source={source} deputyKey={deputy}/>,theme,settings:{currencyUnit:'تومان' as const},go,rows,projects,model,select,isCustomSetup:true};
}