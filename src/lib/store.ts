import { demoProcesses, type AppSettings, type Process, type Todo, type WorkLog } from "./types";

type DB = { prepare:(sql:string)=>{bind:(...args:unknown[])=>{all:()=>Promise<{results:Record<string,unknown>[]}>;run:()=>Promise<unknown>;first:()=>Promise<Record<string,unknown>|null>}} };
const fallback = globalThis as typeof globalThis & { __taskProcesses?:Process[]; __taskLogs?:WorkLog[]; __taskState?:Record<string,string>; __taskTodos?:Todo[]; __taskSettings?:AppSettings };
fallback.__taskProcesses ??= demoProcesses;
fallback.__taskLogs ??= [
 {id:"seed-1",process_id:"receive",process_label:"データ受領",person_tag:"@B（Bさん流）",status:"confirmed",fact:"取引先コード空欄のまま処理したら差し戻された",insight:"受領時に止める方が後工程が楽になる",slot_start:null,slot_end:null,user_id:"demo-user",role:"member",created_at:"2026-11-24T09:15:00.000Z",helpful_count:3},
 {id:"seed-2",process_id:"import",process_label:"システム取込",person_tag:"@ル（公式仕様）",status:"confirmed",fact:"CSV保存時にUTF-8以外だと文字化けエラーになる",insight:"システム仕様は最初に固定化する",slot_start:"2026-11-26T10:00:00.000Z",slot_end:"2026-11-26T10:30:00.000Z",user_id:"demo-user",role:"member",created_at:"2026-11-26T10:20:00.000Z",helpful_count:2},
 {id:"seed-3",process_id:"invoice",process_label:"請求書発行",person_tag:"@A（Aさん流）",status:"uncertain",fact:"前回ファイルをコピーして金額だけ変更している",insight:"口座変更を見落とすリスクが心配。Bさん基準を確認したい",slot_start:"2026-11-27T13:00:00.000Z",slot_end:"2026-11-27T13:30:00.000Z",user_id:"demo-user",role:"member",created_at:"2026-11-27T13:20:00.000Z",helpful_count:1}
];
let readyDB:DB|null|undefined;
export async function getDB():Promise<DB|null> {
 if(readyDB!==undefined)return readyDB;
 try {
  const {env}=await import("cloudflare:workers"),db=(env as unknown as {DB?:DB}).DB;
  if(!db)return readyDB=null;
  // Older local D1 files may still have 0001/0002 only. Keep the app usable
  // with the in-memory preview store until 0003 adds these columns and tables.
  await db.prepare("SELECT todo_id,work_date FROM logs LIMIT 0").bind().all();
  await db.prepare("SELECT planned_slot_start FROM todos LIMIT 0").bind().all();
  await db.prepare("SELECT user_id FROM app_settings LIMIT 0").bind().all();
  return readyDB=db;
 } catch { return readyDB=null; }
}
export async function listProcesses():Promise<Process[]> { const db=await getDB(); if(db){const r=await db.prepare("SELECT * FROM processes ORDER BY sort_order").bind().all(); if(r.results.length)return r.results as unknown as Process[];} return fallback.__taskProcesses!; }
export async function listLogs():Promise<WorkLog[]> { const db=await getDB(); if(db){const r=await db.prepare("SELECT * FROM logs ORDER BY created_at DESC").bind().all(); if(r.results.length)return r.results as unknown as WorkLog[];} return fallback.__taskLogs!; }
export async function insertLog(log:WorkLog) { const db=await getDB(); if(db) await db.prepare("INSERT INTO logs (id,process_id,process_label,person_tag,status,fact,insight,slot_start,slot_end,user_id,role,created_at,todo_id,work_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(log.id,log.process_id,log.process_label,log.person_tag,log.status,log.fact,log.insight,log.slot_start,log.slot_end,log.user_id,log.role,log.created_at,log.todo_id||null,log.work_date||null).run(); else fallback.__taskLogs!.unshift(log); }
export async function updateLog(id:string,patch:Partial<WorkLog>) { const db=await getDB(); const log=(await listLogs()).find(x=>x.id===id); if(!log)return null; const next={...log,...patch}; if(db) await db.prepare("UPDATE logs SET status=?,person_tag=?,fact=?,insight=?,helpful_count=? WHERE id=?").bind(next.status,next.person_tag,next.fact,next.insight,next.helpful_count,id).run(); else fallback.__taskLogs![fallback.__taskLogs!.findIndex(x=>x.id===id)]=next; return next; }
export async function getState(key:string) { const db=await getDB(); if(db)return (await db.prepare("SELECT value FROM app_state WHERE key=?").bind(key).first())?.value as string|undefined; return fallback.__taskState?.[key]; }
export async function setState(key:string,value:string) { const db=await getDB(); if(db)await db.prepare("INSERT INTO app_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key,value).run(); else {fallback.__taskState??={};fallback.__taskState[key]=value;} }

export async function listTodos(userId:string,date:string):Promise<Todo[]> {
 const db=await getDB();
 if(db){const r=await db.prepare("SELECT t.*, EXISTS(SELECT 1 FROM logs l WHERE l.todo_id=t.id AND l.status='completed') AS completed FROM todos t WHERE t.user_id=? AND t.work_date=? ORDER BY t.sort_order,t.created_at").bind(userId,date).all();return r.results.map(x=>({...x,completed:Boolean(x.completed)})) as unknown as Todo[];}
 return (fallback.__taskTodos||[]).filter(t=>t.user_id===userId&&t.work_date===date).map(t=>({...t,completed:(fallback.__taskLogs||[]).some(l=>l.todo_id===t.id&&l.status==="completed")}));
}
export async function createTodos(rows:Todo[]) {
 const db=await getDB();
 if(db){for(const t of rows)await db.prepare("INSERT INTO todos(id,user_id,work_date,process_id,task_label,sort_order,created_at,planned_slot_start) VALUES(?,?,?,?,?,?,?,?)").bind(t.id,t.user_id,t.work_date,t.process_id,t.task_label,t.sort_order,t.created_at,t.planned_slot_start||null).run();}
 else {fallback.__taskTodos??=[];fallback.__taskTodos.push(...rows);}
}
export async function updateTodoSchedule(id:string,userId:string,date:string,plannedSlotStart:string|null) {
 const db=await getDB();
 if(db){await db.prepare("UPDATE todos SET planned_slot_start=? WHERE id=? AND user_id=? AND work_date=?").bind(plannedSlotStart,id,userId,date).run();return;}
 const todo=(fallback.__taskTodos||[]).find(t=>t.id===id&&t.user_id===userId&&t.work_date===date);
 if(todo)todo.planned_slot_start=plannedSlotStart;
}
export async function deleteTodo(id:string,userId:string) {
 const db=await getDB(); if(db){await db.prepare("DELETE FROM todos WHERE id=? AND user_id=?").bind(id,userId).run();return;}
 fallback.__taskTodos=(fallback.__taskTodos||[]).filter(t=>t.id!==id||t.user_id!==userId);
}
export async function readSettings(userId:string):Promise<AppSettings> {
 const db=await getDB();
 if(db){const row=await db.prepare("SELECT reminder_interval,slot_interval FROM app_settings WHERE user_id=?").bind(userId).first();return {reminder_interval:row?.reminder_interval===60?60:30,slot_interval:row?.slot_interval===60?60:30};}
 return fallback.__taskSettings||{reminder_interval:30,slot_interval:30};
}
export async function writeSettings(userId:string,value:AppSettings) {
 const db=await getDB(); if(db)await db.prepare("INSERT INTO app_settings(user_id,reminder_interval,slot_interval,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET reminder_interval=excluded.reminder_interval,slot_interval=excluded.slot_interval,updated_at=excluded.updated_at").bind(userId,value.reminder_interval,value.slot_interval,new Date().toISOString()).run();
 else fallback.__taskSettings=value;
}
