import { randomUUID, createHash } from 'node:crypto';
import { access, can } from './organization.mjs';
import { applies } from '../src/flowRules.mjs';
import {revision,attachedFile} from './documentVersions.mjs';
import {attachable,record} from './lifecycle.mjs';
const text = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
const amount = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1e14;
const array = (v, n) => Array.isArray(v) && v.length <= n;
import { signatures } from './signatures.mjs';
import {supply} from './supply.mjs';
import {hr} from './hr.mjs';
import {secretariat,deadline} from './secretariat.mjs';
export function flows(app, db, { audit, atomic }) {
  db.exec(`CREATE TABLE IF NOT EXISTS routes(id TEXT PRIMARY KEY,org TEXT NOT NULL,name TEXT NOT NULL,enabled INTEGER NOT NULL,version INTEGER NOT NULL,config TEXT NOT NULL,UNIQUE(org,name)) STRICT;
 CREATE TABLE IF NOT EXISTS correspondence(id TEXT PRIMARY KEY,org TEXT NOT NULL,serial INTEGER NOT NULL,author TEXT NOT NULL,version INTEGER NOT NULL,payload TEXT NOT NULL,UNIQUE(org,serial)) STRICT;`);
  db.exec('CREATE TABLE IF NOT EXISTS route_history(org TEXT,route TEXT,rev INTEGER,payload TEXT,PRIMARY KEY(org,route,rev)) STRICT');
  const { unlock, history } = signatures(db);
  const templates = (org) =>
    db
      .prepare('SELECT * FROM routes WHERE org=? ORDER BY rowid DESC')
      .all(org)
      .map((r) => ({ ...r, ...JSON.parse(r.config), config: undefined }));
  const get = (org, id) => {
    const row = db.prepare('SELECT * FROM correspondence WHERE org=? AND id=?').get(org, id);
    return row && { ...JSON.parse(row.payload), id, author: row.author, version: row.version };
  };
  const targets = (u, f) => {
    const s = f.steps[f.index];
    if (
      !s ||
      f.state !== 'waiting' ||
      u.id === f.author ||
      !can(u, 'inbox', 'approve') ||
      u.role === 'viewer'
    )
      return false;
    if (s.target === 'parallel') return s.members.includes(u.id) && !f.votes?.includes(u.id);
    if (s.target === 'ceo') return u.role === 'ceo';
    if (s.target === 'person') return u.id === s.person;
    const node = db.prepare('SELECT name FROM org_nodes WHERE org=? AND id=?').get(u.org, s.node);
    return !!node && node.name === u.unit && (u.role === 'unit_manager' || u.acting.some(c=>c.scope!=='tickets'));
  };
  function eligible(org, s, author, votes = []) {
    if (s.target === 'parallel')
      return s.members.every(
        (person) => votes.includes(person) || eligible(org, { target: 'person', person }, author),
      );
    const people = db
      .prepare("SELECT id,role,unit,org FROM members WHERE org=? AND active=1 AND role!='viewer' AND id<>?")
      .all(org, author);
    return people.some((m) =>
      targets(access(db, m, ['inbox'], []), { steps: [s], index: 0, state: 'waiting', author }),
    );
  }
  function eligibleBackupIsTarget(org, s) {
    const m = db.prepare('SELECT id,role,unit,org FROM members WHERE org=? AND id=?').get(org, s.backup);
    return (
      !!m && targets(access(db, m, ['inbox'], []), { steps: [s], index: 0, state: 'waiting', author: '' })
    );
  }
  function replaceTarget(s, person, votes, replace) {
    if (s.target !== 'parallel') return { ...s, target: 'person', person };
    if (!s.members.includes(replace) || votes.includes(replace) || s.members.includes(person)) return null;
    return { ...s, members: s.members.map((id) => (id === replace ? person : id)) };
  }
  const full = (u,f)=>
    (u.role==='ceo'&&(!f.registry||f.registry.classification==='عادی')) ||
    u.id === f.author ||
    targets(u, f) ||
    f.log.some((h) => !h.system && h.actor === u.id);
  const visible=(u,f)=>full(u,f)||desk.copy(u,f);
  const desk=secretariat(app,db,{audit,atomic,visible,targets,get});
  const store = (u, f, action, note, extra = {}, signer, keep = false, at = Date.now()) => {
    const entry = { actor: u.id, action, note, at, index: f.index, ...extra };
    if (signer) {
      entry.stage = f.steps[extra.from];
      entry.version = f.version;
      entry.outcome = f.state;
      entry.signature = signer(f, entry);
    }
    f.log.push(entry);
    if (!keep) {
      f.stageStarted = f.state === 'waiting' ? at : null;
      f.votes = [];
      f.notice = '';
      f.escalated = false;
      f.due = f.state === 'waiting' ? deadline(at,f.steps[f.index].days,desk.calendar(u.org)) : null;
    }
    atomic(() => {
      if (!f.version) {
        const serial = db
          .prepare('SELECT coalesce(max(serial),0)+1 n FROM correspondence WHERE org=?')
          .get(u.org).n;
        f.number =
          new Date(at)
            .toLocaleDateString('en-US-u-ca-persian', { year: 'numeric', timeZone: 'Asia/Tehran' })
            .split(' ')[0] +
          '/' +
          String(serial).padStart(6, '0');
        db.prepare('INSERT INTO correspondence VALUES(?,?,?,?,1,?)').run(
          f.id,
          u.org,
          serial,
          u.id,
          JSON.stringify(f),
        );
      } else {
        const result = db
          .prepare('UPDATE correspondence SET version=version+1,payload=? WHERE org=? AND id=? AND version=?')
          .run(JSON.stringify(f), u.org, f.id, f.version);
        if (!result.changes) throw Error('Concurrent update');
      }
      audit(u, action, f.number);
    });
  };
  supply(app,db,{store,eligible,audit,atomic});
  hr(app,db,{store,eligible,audit,atomic,calendar:desk.calendar});
  app.use('/api/flows', (req, res, next) =>
    can(res.locals.user, 'inbox', 'read') ? next() : res.sendStatus(403),
  );
  function delegates(u,f){
    const s=f.steps[f.index];
    if(!targets(u,f)||!['own','unit','person','parallel'].includes(s.target)||s.delegatedBy||s.signed||f.hr||f.supply||f.doc||f.registry?.classification!=='عادی')return [];
    return db.prepare("SELECT id FROM members WHERE org=? AND unit=? AND active=1 AND role!='viewer' AND id NOT IN (?,?)").all(u.org,u.unit,u.id,f.author)
      .map(m=>m.id).filter(id=>!s.members?.includes(id)&&id!==s.backup&&eligible(u.org,{target:'person',person:id},f.author));
  }
  app.get('/api/flows', (req, res) => {
    const u = res.locals.user;
    const forms = templates(u.org).filter((r) => u.role === 'ceo' || r.enabled);
    const cases = db
      .prepare('SELECT id FROM correspondence WHERE org=? ORDER BY rowid DESC')
      .all(u.org)
      .map((r) => get(u.org, r.id))
      .filter((f) => visible(u, f))
      .map(f=>!full(u,f)?{
 ...desk.decorate(u,f),id:f.id,title:f.title,body:f.body,number:f.number,unit:f.unit,author:f.author,organization:f.organization,priority:f.priority,category:f.category,name:f.name,party:f.party,value:f.value,fields:f.fields,answers:f.answers,state:f.state,registry:{...f.registry,cc:[]},steps:[],index:0,log:[{at:f.log[0].at,actor:f.author,action:'ثبت'},{at:f.log.at(-1).at,actor:f.log.at(-1).actor,action:'تأیید نهایی'}]
 }:({
        ...f,...desk.decorate(u,f),
        reminder:desk.reminder(u.org,f),
        log: history(u.org, f),
        actionable: targets(u, f),delegates:delegates(u,f),
        blocked:
          u.role === 'ceo' && f.state === 'waiting' && !eligible(u.org, f.steps[f.index], f.author, f.votes),
      }));
    const revisions=u.role==='ceo'?db.prepare('SELECT payload FROM route_history WHERE org=? ORDER BY rowid DESC LIMIT 100').all(u.org).map(r=>JSON.parse(r.payload)):[];
    res.json({ forms, cases, revisions });
  });
  app.post('/api/flows/forms', (req, res) => {
    const u = res.locals.user;
    if (u.role !== 'ceo') return res.sendStatus(403);
    const { id, name, steps, fields, enabled, version, category } = req.body;
    if (
      !text(name, 80) ||
      !['درخواست', 'نامه داخلی', 'نامه وارده', 'نامه صادره'].includes(category) ||
      !array(steps, 12) ||
      !steps.length ||
      !array(fields, 12) ||
      typeof enabled !== 'boolean'
    )
      return res.sendStatus(400);
    const existing = templates(u.org);
    const old = existing.find((r) => r.id === id);
    if (id && !old) return res.sendStatus(404);
    if ((old && old.version !== version) || existing.some((r) => r.id !== id && r.name === name.trim()))
      return res.sendStatus(409);
    const config = { category, steps: [], fields: [] };
    for (const s of steps) {
      if (
        !s ||
        !text(s.label, 60) ||
        !['own', 'unit', 'person', 'ceo', 'parallel'].includes(s.target) ||
        !amount(s.min) ||
        !Number.isInteger(s.days) ||
        s.days < 1 ||
        s.days > 365
      )
        return res.sendStatus(400);
      if (
        s.target === 'unit' &&
        (!text(s.node, 60) || !db.prepare('SELECT 1 FROM org_nodes WHERE org=? AND id=?').get(u.org, s.node))
      )
        return res.sendStatus(400);
      if (s.target === 'person' && (!text(s.person, 40) || !eligible(u.org, s, '')))
        return res.sendStatus(422);
      const members = s.target === 'parallel' ? s.members : [];
      if (
        !array(members, 12) ||
        members.some((id) => !text(id, 40)) ||
        new Set(members).size !== members.length ||
        (s.target === 'parallel' && members.length < 2)
      )
        return res.sendStatus(400);
      if (s.target === 'parallel' && !eligible(u.org, s, '')) return res.sendStatus(422);
      const backup = s.backup ?? '',
        hours = s.hours ?? 0;
      if (
        !Number.isInteger(hours) ||
        hours < 0 ||
        hours >= 24 * s.days ||
        typeof backup !== 'string' ||
        (s.signed != null && typeof s.signed !== 'boolean')
      )
        return res.sendStatus(400);
      if (
        backup &&
        (!text(backup, 40) ||
          members.includes(backup) ||
          (s.target === 'person' && backup === s.person) ||
          !eligible(u.org, { target: 'person', person: backup }, ''))
      )
        return res.sendStatus(422);
      config.steps.push({
        members,
        backup,
        hours,
        signed: s.signed === true,
        label: s.label,
        target: s.target,
        min: s.min,
        days: s.days,
        node: s.target === 'unit' ? s.node : '',
        person: s.target === 'person' ? s.person : '',
      });
    }
    if (!steps.some((s) => s.min === 0 && !s.condition)) return res.sendStatus(400);
    for (const field of fields) {
      if (
        !field ||
        !text(field.label, 60) ||
        !['text', 'number', 'date','select'].includes(field.type) ||
        typeof field.required !== 'boolean'
      )
        return res.sendStatus(400);
      const options = field.type === 'select' ? field.options : undefined;
      if (field.type === 'select' && (!array(options,20) || options.length<2 ||
        options.some(v=>!text(v,60)||v!==v.trim()) || new Set(options).size!==options.length))
        return res.sendStatus(400);
      const {help='',min,max}=field;
      if(typeof help!=='string'||help.length>150||[min,max].some(x=>x!=null&&(field.type!=='number'||!Number.isFinite(x)))||min!=null&&max!=null&&min>max)return res.sendStatus(400);
      let when;
      if(field.when!=null){
        const {index,value}=field.when;
        const parent=config.fields[index];
        if(!Number.isInteger(index)||!parent?.required||parent.when||parent.type!=='select'||!parent.options.includes(value))return res.sendStatus(400);
        when={index,value};
      }
      config.fields.push({when,help,min,max, label: field.label, type: field.type, required: field.required, options });
    }
    for (const [i,s] of steps.entries()) {
      if (s.condition == null) continue;
      const {index,op,value}=s.condition;
      const field=config.fields[index];
      if (!Number.isInteger(index)||!field?.required||!text(value,60)) return res.sendStatus(400);
      const valid=field.type==='select' ? op==='eq'&&field.options.includes(value) :
        field.type==='number'&&['gte','lt','gt','lte','equal'].includes(op)&&Number.isFinite(Number(value));
      if (!valid) return res.sendStatus(400);
      config.steps[i].condition={index,op,value};
    }
    atomic(() => {
      db.prepare(
        'INSERT INTO routes VALUES(?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,enabled=excluded.enabled,config=excluded.config,version=routes.version+1',
      ).run(old?.id ?? randomUUID(), u.org, name.trim(), +enabled, JSON.stringify(config));
      if(old)db.prepare('INSERT INTO route_history VALUES(?,?,?,?)').run(u.org,old.id,old.version,JSON.stringify(old));
      audit(u, 'تنظیم گردش کار', name.trim());
    });
    res.sendStatus(204);
  });
  app.post('/api/flows', (req, res) => {
    const u = res.locals.user;
    if (u.role === 'viewer' || !can(u, 'inbox', 'create')) return res.sendStatus(403);
    const { form, version, title, body, priority, value, answers, attachment, party } = req.body;
    const route = templates(u.org).find((r) => r.id === form && r.enabled);
    if (!route || route.version !== version) return res.sendStatus(409);
    if (
      !text(title, 150) ||
      !text(body, 3000) ||
      !text(party, 120) ||
      !['عادی', 'فوری', 'خیلی فوری'].includes(priority) ||
      !amount(value) ||
      !array(answers, 12) ||
      answers.length !== route.fields.length
    )
      return res.sendStatus(400);
    for (const [i, field] of route.fields.entries()) {
      const v = answers[i];
      if(field.when&&answers[field.when.index]!==field.when.value){
        if(v!=='')return res.sendStatus(400);
        continue;
      }
      if (!field.required && v === '') continue;
      if (
        !text(v, 300) ||
        (field.type === 'select' && !field.options.includes(v)) ||
        (field.type === 'number' && (!Number.isFinite(Number(v))||field.min!=null&&Number(v)<field.min||field.max!=null&&Number(v)>field.max)) ||
        (field.type === 'date' &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(v) ||
            !Number.isFinite(Date.parse(v)) ||
            new Date(v).toISOString().slice(0, 10) !== v))
      )
        return res.sendStatus(400);
    }
    let doc = null;
    if (attachment) {
      if (!can(u, 'documents', 'share') || !text(attachment, 60)) return res.sendStatus(403);
      doc = db
        .prepare('SELECT id,title,content FROM documents WHERE org=? AND owner=? AND id=?')
        .get(u.org, u.id, attachment);
      if (!doc) return res.sendStatus(403);
      if(!attachable(db,attachment))return res.sendStatus(409);
      doc.digest = createHash('sha256').update(doc.content).digest('hex');
      doc.rev=revision(db,doc.id);
      delete doc.content;
    }
    const node = db.prepare('SELECT id FROM org_nodes WHERE org=? AND name=?').get(u.org, u.unit);
    const steps = route.steps
      .filter((s) => applies(s,value,answers))
      .map((s) => (s.target === 'own' ? { ...s, node: node.id } : s));
    if (
      steps.some(
        (s) =>
          !eligible(u.org, s, u.id) ||
          (s.backup &&
            (!eligible(u.org, { target: 'person', person: s.backup }, u.id) ||
              eligibleBackupIsTarget(u.org, s))),
      )
    )
      return res.sendStatus(422);
    const registry=desk.register(u,req.body,doc);
 if(!registry)return res.sendStatus(400);
 const f = {
      registry,id: randomUUID(),
      author: u.id,
      unit: u.unit,
      organization: u.name,
      title,
      body,
      priority,
      value,
      party,
      answers,
      doc,
      steps,
      form,
      formVersion: version,
      category: route.category,
      name: route.name,
      fields: route.fields,
      index: 0,
      state: 'waiting',
      log: [],
    };
    store(u, f, 'ثبت', '');
    res.status(201).json({ id: f.id, number: f.number });
  });
  app.get('/api/flows/:id/file', (req, res) => {
    const u = res.locals.user,
      f = get(u.org, req.params.id);
    if (!f?.doc || !full(u, f) || !can(u, 'documents', 'download')) return res.sendStatus(404);
    const doc = attachedFile(db,u.org,f.doc);
    if (!doc) return res.sendStatus(404);
    if (f.doc.digest && createHash('sha256').update(doc.content).digest('hex') !== f.doc.digest)
      return res.sendStatus(409);
    record(db,u,f.doc.id,f.doc.rev??1,'دانلود پیوست گردش کار');
    res.attachment(doc.filename).type('application/octet-stream').send(Buffer.from(doc.content));
  });
  app.post('/api/flows/:id/remind', (req,res)=>{
    const u=res.locals.user;
    let status=409;
    atomic(()=>{
      const f=get(u.org,req.params.id);
      if(!f||f.author!==u.id){status=404;return}
      if(f.state!=='waiting'||f.version!==req.body.version)return;
      if(desk.reminder(u.org,f)?.next>Date.now())return;
      if(!eligible(u.org,f.steps[f.index],f.author,f.votes)){status=422;return}
      desk.remind(u.org,f);
      audit(u,'پیگیری مکاتبه',f.number);
      status=204;
    });
    res.sendStatus(status);
  });
  app.post('/api/flows/:id', (req, res) => {
    const u = res.locals.user,
      f = get(u.org, req.params.id);
    if (!f || !full(u, f)) return res.sendStatus(404);
    const { action, note, version, body, person } = req.body;
    if (!text(note, 600)) return res.sendStatus(400);
    if (f.version !== version || !['waiting', 'returned'].includes(f.state)) return res.sendStatus(409);
    const index = f.index;
    const extra = { from: index };
    let label,
      signer,
      keep = false;
    const current = f.steps[index];
    if (action === 'withdraw' && f.author === u.id) {
      f.state = 'withdrawn';
      label = 'انصراف';
    } else if (
      action === 'resubmit' &&
      f.author === u.id &&
      f.state === 'returned' &&
      can(u, 'inbox', 'create')
    ) {
      if (!text(body, 3000)) return res.sendStatus(400);
      extra.previous = f.body;
      f.body = body;
      f.index = 0;
      f.state = 'waiting';
      label = 'ارسال مجدد';
    } else if(action==='delegate'){
      if(!delegates(u,f).includes(person))return res.sendStatus(403);
      extra.previousTarget=current;
      const next=replaceTarget(current,person,f.votes??[],u.id);
      if(!next)return res.sendStatus(409);
      f.steps[index]={...next,delegatedBy:u.id};
      keep=true;
      label='تفویض این مرحله به '+person;
    } else if (action === 'redirect' && u.role === 'ceo' && f.state === 'waiting' && f.author !== u.id) {
      if (!text(person, 40) || !eligible(u.org, { target: 'person', person }, f.author))
        return res.sendStatus(422);
      extra.previousTarget = f.steps[index];
      const next = replaceTarget(current, person, f.votes ?? [], req.body.replace);
      if (!next) return res.sendStatus(400);
      f.steps[index] = next;
      keep = true;
      f.notice = '';
      f.escalated = true;
      f.due = deadline(Date.now(),current.days,desk.calendar(u.org));
      label = 'ارجاع به ' + person;
    } else {
      if (!targets(u, f)) return res.sendStatus(403);
      if (['own','unit'].includes(current.target) && u.role !== 'unit_manager' && u.acting.some(c=>c.scope!=='tickets'))
        extra.delegated = true;
      if (current.signed || req.body.signPassword) {
        if(req.body.reviewed!=='yes')return res.sendStatus(412);
        if(f.doc&&!db.prepare("SELECT 1 FROM doc_events WHERE org=? AND doc=? AND rev=? AND actor=? AND action='دانلود پیوست گردش کار'").get(u.org,f.doc.id,f.doc.rev??1,u.id))return res.sendStatus(412);
        if (f.doc?.digest) {
          const file = attachedFile(db,u.org,f.doc);
          if (!file || createHash('sha256').update(file.content).digest('hex') !== f.doc.digest)
            return res.sendStatus(409);
        }
        signer = unlock(u, req.body.signPassword);
        if (typeof signer === 'number') return res.sendStatus(signer);
      }
      if (action === 'reject') {
        f.state = 'rejected';
        label = 'رد';
      } else if (action === 'return') {
        f.state = 'returned';
        label = 'بازگشت برای اصلاح';
      } else if (action === 'approve') {
        if (current.target === 'parallel') {
          (f.votes ??= []).push(u.id);
          keep = f.votes.length < current.members.length;
        }
        if (!keep) f.index++;
        label = keep ? 'تأیید موازی' : 'تأیید';
        if (f.index === f.steps.length) {
          f.state = 'approved';
          label = 'تأیید نهایی';
        }
      } else return res.sendStatus(400);
    }
    if (
      f.state === 'waiting' &&
      action !== 'redirect' &&
      !keep &&
      !eligible(u.org, f.steps[f.index], f.author)
    )
      return res.sendStatus(422);
    store(u, f, label, note.trim(), extra, signer, keep);
    res.sendStatus(204);
  });
  return function tick(now = Date.now()) {
    const rows = db
      .prepare(
        "SELECT org,id FROM correspondence WHERE json_extract(payload,'$.state')='waiting' AND json_extract(payload,'$.due')<=? + coalesce(json_extract(payload,'$.steps['||json_extract(payload,'$.index')||'].hours'),0)*3600000",
      )
      .all(now);
    for (const { org, id } of rows) {
      const f = get(org, id),
        s = f.steps[f.index];
      const system = { org, id: 'سامانه' },
        extra = { system: true, from: f.index };
      if (now < f.due) {
        if (!f.notice && s.hours && now >= f.due - s.hours * 3600000) {
          f.notice = 'نزدیک مهلت';
          store(system, f, 'یادآوری مهلت', s.label, extra, null, true, now);
        }
        continue;
      }
      if (s.backup && !f.escalated) {
        const replace = s.members?.find((m) => !f.votes?.includes(m));
        const next = replaceTarget(s, s.backup, f.votes ?? [], replace);
        if (
          next &&
          !eligibleBackupIsTarget(org, s) &&
          eligible(org, { target: 'person', person: s.backup }, f.author)
        ) {
          f.escalated = true;
          f.notice = 'ارجاع خودکار';
          f.steps[f.index] = next;
          f.due = deadline(now,s.days,desk.calendar(org));
          store(
            system,
            f,
            'ارجاع خودکار به ' + s.backup,
            s.label,
            { ...extra, previousTarget: s },
            null,
            true,
            now,
          );
          continue;
        }
      }
      const notice = s.backup && !f.escalated ? 'ارجاع ناموفق' : 'مهلت گذشته';
      if (f.notice !== notice) {
        f.notice = notice;
        store(system, f, notice, s.label, extra, null, true, now);
      }
    }
  };
}
