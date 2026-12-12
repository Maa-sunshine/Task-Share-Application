"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AppSettings, Process, Todo, WorkLog } from "@/lib/types";
import { demoProcesses, PEOPLE } from "@/lib/types";

type Page = "home" | "timeline" | "rules";
type Summary = { date:string; interval:number; missingCount:number; missingSlots:string[]; previousIncomplete:boolean; weeklyAlerts:number; monthlyAlerts:number; weeklyLogCount:number; monthlyLogCount:number; dayLogCount:number };
const DEFAULT_SETTINGS:AppSettings={reminder_interval:30,slot_interval:30};
const todayTokyo=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const hhmm=(v:string)=>new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit"}).format(new Date(v));
const dateTitle=(v:string)=>new Intl.DateTimeFormat("ja-JP",{timeZone:"UTC",year:"numeric",month:"long",day:"numeric",weekday:"short"}).format(new Date(`${v}T12:00:00Z`));
const slotStarts=(date:string,interval:number)=>Array.from({length:480/interval},(_,i)=>{const d=new Date(`${date}T00:00:00+09:00`);d.setUTCMinutes(d.getUTCMinutes()+9*60+i*interval);return d.toISOString();});
const isWorkDay=(date:string)=>{const day=new Date(`${date}T12:00:00Z`).getUTCDay();return day>=1&&day<=5;};
const isSlotDue=(date:string,start:string)=>isWorkDay(date)&&(date<todayTokyo()||(date===todayTokyo()&&new Date(start).getTime()<Date.now()));
const slotTitle=(start:string,interval:number)=>`${hhmm(start)}–${hhmm(new Date(new Date(start).getTime()+interval*60000).toISOString())}`;

export default function Home(){
 const [page,setPage]=useState<Page>("home"),[selectedDate,setSelectedDate]=useState(todayTokyo()),[processes,setProcesses]=useState<Process[]>(demoProcesses),[todos,setTodos]=useState<Todo[]>([]),[logs,setLogs]=useState<WorkLog[]>([]),[settings,setSettings]=useState<AppSettings>(DEFAULT_SETTINGS),[summary,setSummary]=useState<Summary|null>(null);
 const [chosenProcesses,setChosenProcesses]=useState<string[]>([]),[customTask,setCustomTask]=useState(""),[selectedTodo,setSelectedTodo]=useState(""),[selectedSlot,setSelectedSlot]=useState<string|null>(null),[fact,setFact]=useState(""),[insight,setInsight]=useState(""),[status,setStatus]=useState<"completed"|"uncertain">("completed"),[showDetails,setShowDetails]=useState(false);
 const [reminderBanner,setReminderBanner]=useState(false),[reminderModal,setReminderModal]=useState(false),[noticePermission,setNoticePermission]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[storageMode,setStorageMode]=useState<"checking"|"d1"|"memory">("checking");

 const refresh=useCallback(async(date=selectedDate,interval=settings.slot_interval)=>{
  const [p,t,l,s]=await Promise.all([
   fetch("/api/processes").then(r=>r.json()),fetch(`/api/todos?date=${date}`).then(r=>r.json()),fetch(`/api/logs?date=${date}`).then(r=>r.json()),fetch(`/api/alerts/summary?date=${date}&interval=${interval}`).then(r=>r.json())
  ]);
  setProcesses(p);setTodos(t);setLogs(l);setSummary(s);
  setSelectedTodo((current:string)=>t.some((x:Todo)=>x.id===current)?current:(t[0]?.id||""));
 },[selectedDate,settings.slot_interval]);

 useEffect(()=>{let cancelled=false;void fetch("/api/settings").then(r=>r.json()).then((v:AppSettings)=>{if(!cancelled)setSettings(v);}).catch(()=>{});return()=>{cancelled=true;};},[]);
 useEffect(()=>{let cancelled=false;void fetch("/api/status").then(r=>r.json()).then((v:{persistence?:string})=>{if(!cancelled)setStorageMode(v.persistence==="d1"?"d1":"memory");}).catch(()=>{if(!cancelled)setStorageMode("memory");});return()=>{cancelled=true;};},[]);
 useEffect(()=>{void refresh();},[refresh]);
 useEffect(()=>{setSelectedSlot(null);},[selectedDate,settings.slot_interval]);
 useEffect(()=>{if(!notice)return;const id=window.setTimeout(()=>setNotice(""),4200);return()=>clearTimeout(id);},[notice]);

 useEffect(()=>{
  const key=`task-share-reminder-last:${selectedDate}`;
  if(!localStorage.getItem(key))localStorage.setItem(key,String(Date.now()));
  const timer=window.setInterval(()=>{
   if(document.visibilityState!=="visible")return;
   const last=Number(localStorage.getItem(key)||Date.now());
   if(Date.now()-last>=settings.reminder_interval*60_000){
    localStorage.setItem(key,String(Date.now()));setReminderBanner(true);
    if("Notification" in window&&Notification.permission==="granted"){
     const n=new Notification("Task Shareの記録リマインド",{body:"今日のTodoから作業を記録できます。"});
     n.onclick=()=>{window.focus();setReminderModal(true);setReminderBanner(false);};
    }
   }
  },15_000);
  return()=>clearInterval(timer);
 },[selectedDate,settings.reminder_interval]);

 const selected=useMemo(()=>todos.find(t=>t.id===selectedTodo)||null,[todos,selectedTodo]);
 const starts=useMemo(()=>slotStarts(selectedDate,settings.slot_interval),[selectedDate,settings.slot_interval]);
 const logsInSlot=(start:string)=>logs.filter(log=>log.slot_start&&new Date(log.slot_start).getTime()>=new Date(start).getTime()&&new Date(log.slot_start).getTime()<new Date(start).getTime()+settings.slot_interval*60_000);
 const targetSlot=selectedSlot||summary?.missingSlots?.at(-1)||starts.filter(x=>isSlotDue(selectedDate,x)).at(-1)||starts[0];

 async function createTodos(){
  const tasks=[...chosenProcesses.map(id=>{const p=processes.find(x=>x.id===id)!;return {process_id:id,task_label:`[${p.short_tag}] ${p.label}`};}),...(customTask.trim()?[{process_id:null,task_label:customTask.trim()}]:[])];
  if(!tasks.length){setNotice("工程またはカスタムタスクを選んでください。");return;}
  const r=await fetch("/api/todos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date:selectedDate,tasks})});
  if(!r.ok){setNotice("Todoを保存できませんでした。");return;}
  const next=await r.json() as Todo[];setTodos(next);setSelectedTodo(next.find(t=>tasks.some(x=>x.task_label===t.task_label))?.id||next[0]?.id||"");setChosenProcesses([]);setCustomTask("");setNotice("今日のTodoを登録しました。");
 }

 async function scheduleTodo(todo:Todo,plannedSlotStart:string){
  const value=plannedSlotStart||null;
  const response=await fetch(`/api/todos/${todo.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({date:selectedDate,planned_slot_start:value})});
  if(!response.ok){setNotice("予定時間を保存できませんでした。");return;}
  setTodos(current=>current.map(item=>item.id===todo.id?{...item,planned_slot_start:value}:item));
 }

 async function saveSettings(next:AppSettings){setSettings(next);await fetch("/api/settings",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(next)});}

 async function recordTodo(todo=selected,slot:string|null|undefined=undefined,fromReminder=false){
  if(!todo){setNotice("先に今日のTodoを登録してください。");setReminderModal(true);return;}
  const recordSlot=slot||todo.planned_slot_start||targetSlot;
  setBusy(true);
  const response=await fetch("/api/logs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({todo_id:todo.id,work_date:selectedDate,status,person_tag:PEOPLE[0],fact:fact.trim(),insight:insight.trim(),slot_start:recordSlot,slot_end:new Date(new Date(recordSlot).getTime()+settings.slot_interval*60000).toISOString()})});
  setBusy(false);
  if(!response.ok){setNotice("ログを保存できませんでした。D1マイグレーションを確認してください。");return;}
  setFact("");setInsight("");setShowDetails(false);setSelectedSlot(null);setReminderModal(false);setReminderBanner(false);setNotice(`${todo.task_label}を${slotTitle(recordSlot,settings.slot_interval)}に記録しました。`);await refresh();
  if(fromReminder)localStorage.setItem(`task-share-reminder-last:${selectedDate}`,String(Date.now()));
 }

 async function removeTodo(todo:Todo){await fetch(`/api/todos/${todo.id}?date=${selectedDate}`,{method:"DELETE"});await refresh();}
 async function allowNotifications(){if(!("Notification" in window)){setNotice("このブラウザは通知に対応していません。画面左上のリマインドを利用できます。");return;}const p=await Notification.requestPermission();setNoticePermission(p==="granted");setNotice(p==="granted"?"ブラウザ通知を有効にしました。":"通知は許可されていません。画面内リマインドは表示されます。");}

 const todoBuilder=<div className="todo-builder">
  <div className="builder-caption">工程タグを複数選択</div>
  <div className="process-picks">{processes.map(p=><label className={chosenProcesses.includes(p.id)?"process-pick chosen":"process-pick"} key={p.id}><input type="checkbox" checked={chosenProcesses.includes(p.id)} onChange={e=>setChosenProcesses(e.target.checked?[...chosenProcesses,p.id]:chosenProcesses.filter(x=>x!==p.id))}/><span>[{p.short_tag}]</span> {p.label}</label>)}</div>
  <div className="custom-todo"><input value={customTask} onChange={e=>setCustomTask(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void createTodos();}}} placeholder="カスタムタスクを追加"/><button className="subtle-button" onClick={()=>void createTodos()}>Todoに追加</button></div>
 </div>;

 const quickRecorder=<section className="panel recorder-panel"><div className="panel-head compact-head"><div><span className="section-kicker">ONE CLICK LOG</span><h2>作業を記録</h2></div><span className="selected-slot">{slotTitle(selectedSlot||selected?.planned_slot_start||targetSlot,settings.slot_interval)}</span></div>
  <label className="field-label">今日のTodo<select className="field-control" value={selectedTodo} onChange={e=>setSelectedTodo(e.target.value)}><option value="">Todoを選択</option>{todos.map(t=><option key={t.id} value={t.id}>{t.task_label}</option>)}</select></label>
  <div className="status-quick"><span>ステータス</span><button className={status==="completed"?"selected":""} onClick={()=>setStatus("completed")}>✓ 完了</button><button className={status==="uncertain"?"selected":""} onClick={()=>setStatus("uncertain")}>？ 未確定</button></div>
  <button className="primary-button record-button" disabled={busy||!selected} onClick={()=>void recordTodo()}>{busy?"保存中…":"✓　このTodoを記録"}</button>
  <button className="details-toggle" onClick={()=>setShowDetails(v=>!v)}>{showDetails?"▾ メモを閉じる":"▸ 事実・気づきを追加（任意）"}</button>
  {showDetails&&<div className="optional-fields"><textarea maxLength={120} rows={2} value={fact} onChange={e=>setFact(e.target.value)} placeholder="事実メモ（任意）"/><textarea maxLength={120} rows={2} value={insight} onChange={e=>setInsight(e.target.value)} placeholder="思い・気づき（任意）"/></div>}
  <div className="compact-settings"><label>枠 <select value={settings.slot_interval} onChange={e=>void saveSettings({...settings,slot_interval:Number(e.target.value) as 30|60})}><option value={30}>30分</option><option value={60}>60分</option></select></label><label>リマインド <select value={settings.reminder_interval} onChange={e=>void saveSettings({...settings,reminder_interval:Number(e.target.value) as 30|60})}><option value={30}>30分ごと</option><option value={60}>60分ごと</option></select></label><button className="text-button" onClick={()=>void allowNotifications()}>{noticePermission?"通知許可済み":"通知を設定"}</button></div>
 </section>;

 return <main className="shell">
  <header className="topbar"><a className="brand" onClick={()=>setPage("home")}><span className="brand-mark">T</span><span>task<span className="brand-accent">share</span><small>WORKFLOW NOTES</small></span></a><nav><button className={page==="home"?"active":""} onClick={()=>setPage("home")}>ホーム</button><button className={page==="timeline"?"active":""} onClick={()=>setPage("timeline")}>タイムライン</button><button className={page==="rules"?"active":""} onClick={()=>setPage("rules")}>マイ仕様書</button></nav><div className="workspace-meta"><label className="date-picker" title="対象日"><span>▦</span><input aria-label="対象日" type="date" value={selectedDate} onChange={e=>setSelectedDate(e.target.value)}/></label><div className="user"><span className="avatar">私</span><span>自分用ワークスペース<small>検証モード</small></span></div></div></header>
  {storageMode==="memory"&&<div className="storage-warning" role="status"><b>ローカルD1未適用</b><span>現在はメモリに一時保存しています。再起動すると検証データは消えます。</span></div>}
  {reminderBanner&&<button className="reminder-banner" onClick={()=>{setReminderModal(true);setReminderBanner(false);}}><span className="reminder-dot"/> <b>記録リマインド</b><span>今日のTodoから作業を記録できます</span><strong>クイック記録を開く　→</strong><span className="reminder-count">{summary?.missingCount||0}</span></button>}
  {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}

  {page==="home"&&<div className="workspace-layout">
   <div className="left-column"><section className="panel todo-panel"><div className="panel-head"><div><span className="section-kicker">TODAY PLAN</span><h1>今日のTodo</h1><p>{dateTitle(selectedDate)}の作業予定をまとめます。</p></div><span className="todo-count">{todos.filter(t=>t.completed).length}/{todos.length} 完了</span></div>{todoBuilder}
    <div className="todo-list">{todos.length?todos.map(todo=><div className={todo.id===selectedTodo?"todo-row current":"todo-row"} key={todo.id}><button className="todo-select" onClick={()=>setSelectedTodo(todo.id)}><span className={todo.completed?"todo-check checked":"todo-check"}>{todo.completed?"✓":""}</span><span>{todo.task_label}</span></button><select className="todo-time-select" aria-label={`${todo.task_label}の予定時間`} value={todo.planned_slot_start||""} onChange={e=>void scheduleTodo(todo,e.target.value)}><option value="">時間未定</option>{starts.map(start=><option value={start} key={start}>{slotTitle(start,settings.slot_interval)}</option>)}</select><span className={todo.completed?"todo-state done":"todo-state"}>{todo.completed?"記録済み":"予定"}</span><button className="todo-log-button" onClick={()=>void recordTodo(todo)}>記録</button><button className="icon-button" title="Todoを削除" onClick={()=>void removeTodo(todo)}>×</button></div>):<div className="empty-state">上の工程を選ぶか、カスタムタスクを追加してください。</div>}</div>
   </section>{quickRecorder}</div>
   <section className="panel daylog-panel"><div className="panel-head daylog-head"><div><span className="section-kicker">TODAY AT A GLANCE</span><h2>{dateTitle(selectedDate)}の作業ログ</h2><p>{summary?.dayLogCount??logs.length}件のログ · 未入力 {summary?.missingCount??0}枠</p></div><button className="interval-switch" onClick={()=>void saveSettings({...settings,slot_interval:settings.slot_interval===30?60:30})}>{settings.slot_interval}分 <span>↔</span></button></div>
    <div className="slot-list">{starts.map(start=>{const slotLogs=logsInSlot(start),plannedTodos=todos.filter(todo=>todo.planned_slot_start===start),workDay=isWorkDay(selectedDate),due=isSlotDue(selectedDate,start),missing=due&&slotLogs.length===0;return <div key={start} className={`slot-row ${missing?"slot-missing":""}`}><div className="slot-time">{slotTitle(start,settings.slot_interval)}</div><div className="slot-body">{plannedTodos.map(todo=><div className="slot-plan" key={todo.id}><span>予定</span><b>{todo.task_label}</b></div>)}{slotLogs.length?slotLogs.map(log=><div className="slot-log" key={log.id}><span className="slot-status">{log.status==="completed"?"✓":"？"}</span><div><b>{log.process_label}</b>{log.fact&&<p>{log.fact}</p>}<small>{log.status==="completed"?"完了":"未確定"} · {log.person_tag}</small></div></div>):<div className="slot-empty"><span>{missing?"未入力":plannedTodos.length?"予定あり":workDay?"これから":"予定なし（休日）"}</span>{missing&&<button onClick={()=>{setSelectedSlot(start);const todo=plannedTodos[0]||todos.find(t=>t.id===selectedTodo)||todos[0];if(todo){void recordTodo(todo,start);}else{setReminderModal(true);}}}>この枠を記録 →</button>}</div>}</div></div>;})}</div>
   </section>
  </div>}

  {page==="timeline"&&<section className="panel summaries-panel"><div className="panel-head"><div><span className="section-kicker">WEEKLY / MONTHLY SUMMARY</span><h1>未入力アラート集計</h1><p>平日9:00〜17:00の予定枠と、実際に登録された枠ログから算出しています。</p></div></div><div className="summary-grid"><article><span>選択日の未入力</span><b>{summary?.missingCount??0}<small>枠</small></b><em>{summary?.dayLogCount??0}件のログを登録</em></article><article><span>今週の未入力枠</span><b>{summary?.weeklyAlerts??0}<small> / 10枠</small></b><em>今週のログ {summary?.weeklyLogCount??0}件</em></article><article><span>今月の未入力枠</span><b>{summary?.monthlyAlerts??0}<small> / 30枠</small></b><em>今月のログ {summary?.monthlyLogCount??0}件</em></article></div><div className="summary-note">アラート数は、予定されている30／60分枠のうち、まだログのない枠数です。週・月の基準値は仕様書の10回／30回を表示しています。休日カレンダーは未設定です。</div></section>}

  {page==="rules"&&<div className="rules-stack"><section className="panel matrix-panel"><div className="panel-head"><div><span className="section-kicker">PROCESS KNOWLEDGE</span><h1>工程 × 人物 比較</h1><p>公式基準と人ごとの手順を並べて確認できます。</p></div></div><div className="legend"><span><i className="dot official"/>公式仕様</span><span><i className="dot person-a"/>Aさん流</span><span><i className="dot person-b"/>Bさん流</span><span><i className="dot mine"/>マイルール</span></div><div className="matrix-wrap"><table className="matrix"><thead><tr><th>工程</th><th>公式・システム仕様</th><th>Aさん流</th><th>Bさん流</th><th>マイ確定ルール</th></tr></thead><tbody>{processes.map(p=><tr key={p.id}><th><span className="process-tag">[{p.short_tag}]</span>{p.label}</th><td>{p.official}</td><td>{p.person_a}</td><td>{p.person_b}</td><td className="my-rule"><span>✓</span>{logs.find(l=>l.process_id===p.id&&l.status==="confirmed")?.fact||p.my_rule}</td></tr>)}</tbody></table></div></section><section className="panel rules-panel"><div className="panel-head"><div><span className="section-kicker">MY PLAYBOOK</span><h2>気づきとマイルール</h2><p>記録を振り返り、確定ルールへ整理します。</p></div></div><div className="rule-grid">{processes.map(p=><article className="rule-card" key={p.id}><span className="process-tag">[{p.short_tag}] {p.label}</span><h3>{p.my_rule}</h3><p className="rule-pitfall">注意点：{p.pitfall}</p><div className="rule-logs">{logs.filter(l=>l.process_id===p.id).map(l=><div key={l.id}><div className="rule-log-meta"><span>{hhmm(l.created_at)} · {l.person_tag}</span><button onClick={async()=>{await fetch(`/api/logs/${l.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({helpful_count:l.helpful_count+1})});await refresh();}}>★ 役に立った {l.helpful_count||0}</button></div><p><b>事実</b>　{l.fact||l.process_label}</p>{l.insight&&<p><b>気づき</b>　{l.insight}</p>}{l.status==="uncertain"&&<button className="promote" onClick={async()=>{await fetch(`/api/logs/${l.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:"confirmed"})});await refresh();}}>✓ 確定ルールに昇格</button>}</div>)}</div></article>)}</div></section></div>}

  <footer className="app-footer"><span>Task Share <i>·</i> パーソナル業務ナレッジ</span><span>Todo・ログ・設定は選択日とデモ利用者ごとに保存</span></footer>
  {reminderModal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setReminderModal(false);}}><div className="modal quick-modal"><button className="modal-close" onClick={()=>setReminderModal(false)}>×</button><span className="section-kicker">QUICK CAPTURE</span><h2>Todoから作業を記録</h2><p>{dateTitle(selectedDate)} · {slotTitle(selectedSlot||selected?.planned_slot_start||targetSlot,settings.slot_interval)}</p><div className="modal-todos">{todos.length?todos.map(todo=><button key={todo.id} className={selectedTodo===todo.id?"modal-todo selected":"modal-todo"} onClick={()=>setSelectedTodo(todo.id)}><span>{todo.completed?"✓":"○"}</span>{todo.task_label}{todo.planned_slot_start&&<small>{slotTitle(todo.planned_slot_start,settings.slot_interval)}</small>}</button>):<p>今日のTodoがありません。ホームから登録してください。</p>}</div><button className="primary-button" disabled={busy||!selected} onClick={()=>void recordTodo(selected,selectedSlot||selected?.planned_slot_start||targetSlot,true)}>{busy?"保存中…":"✓　選択したTodoを記録"}</button></div></div>}
 </main>;
}
