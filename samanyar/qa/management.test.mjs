// node --experimental-strip-types --test qa/management.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {management, breakdown} from '../src/pages/management.ts';

const now=Date.parse('2026-12-30T20:31:00Z');
function sample(){
  return {
    user:{sections:['inbox','meetings'],role:'ceo',rights:['inbox.approve']},
    data:{users:[{id:'user',unit:'A',fullName:'Test'}],
      tickets:[{id:'open',stage:'final',unit:'A'},{id:'closed',stage:'done'}],
      flows:{cases:[{id:'later',due:now+60000,actionable:true,unit:'B',priority:'فوری'},
        {id:'late',due:now-1000,actionable:true,unit:'B'},{id:'other',actionable:false}]}},
    schedule:{people:[],work:[{id:'today',title:'Review',assignee:'user',progress:50,deadline:'2026-12-31'},
      {id:'done',progress:100,deadline:'2026-12-01'}],
      meetings:[{day:'2026-12-30'},{day:'2026-12-31',time:'12:00'},{day:'2026-12-31',time:'08:00'}]}
  };
}
test('Tehran rollover, current day and exact workflow deadlines',()=>{
  const {rows,sessions,today,end}=management(sample(),now);
  assert.equal(today,'2026-12-31');
  assert.equal(end,'2027-01-06');
  assert.deepEqual(sessions.map(m=>m.time),['08:00','12:00']);
  assert.deepEqual(rows.map(r=>r.path),['/inbox#late','/inbox#later','/meetings#work-today','/inbox#open']);
  assert.equal(rows[2].owner,'Test');
  assert.deepEqual(breakdown(rows),[{name:'B',total:2,late:1},{name:'A',total:2,late:0}]);
});
test('only visible sections and actionable decisions contribute',()=>{
  const model=sample();
  model.user.rights=[];
  assert.equal(management(model,now).rows.some(r=>r.path==='/inbox#open'),false);
  model.user.sections=[];
  const {rows,sessions}=management(model,now);
  assert.deepEqual(rows,[]);
  assert.deepEqual(sessions,[]);
  assert.deepEqual(breakdown(rows),[]);
});
