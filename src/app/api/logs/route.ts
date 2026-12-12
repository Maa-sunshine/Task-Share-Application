import { NextRequest, NextResponse } from "next/server";
import { insertLog, listLogs, listProcesses, listTodos } from "@/lib/store";
import type { WorkLog } from "@/lib/types";
export const runtime = "edge";
const tokyoDate=(value:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
export async function GET(req:NextRequest) {
 const p=req.nextUrl.searchParams, date=p.get("date"), slot=p.get("slot"), user=p.get("userId");
 let rows=await listLogs();
 if(date)rows=rows.filter(x=>x.work_date===date||tokyoDate(x.slot_start||x.created_at)===date);
 if(slot)rows=rows.filter(x=>x.slot_start===slot);
 if(user)rows=rows.filter(x=>x.user_id===user);
 return NextResponse.json(rows);
}
export async function POST(req:NextRequest) {
 const b=await req.json() as Partial<WorkLog>, processes=await listProcesses(),userId=b.user_id||"demo-user",workDate=b.work_date||tokyoDate(new Date().toISOString());
 const todo=b.todo_id?(await listTodos(userId,workDate)).find(t=>t.id===b.todo_id):undefined;
 if(b.todo_id&&!todo)return NextResponse.json({error:"Todoが見つかりません"},{status:404});
 const processId=todo?.process_id??b.process_id??null,process=processes.find(x=>x.id===processId);
 if(!todo&&!process)return NextResponse.json({error:"工程またはTodoを指定してください"},{status:400});
 const now=new Date().toISOString();
 const status:WorkLog["status"]=b.status==="confirmed"?"confirmed":b.status==="uncertain"?"uncertain":b.status==="skipped"?"skipped":b.status==="hold"?"hold":"completed";
 const log:WorkLog={id:crypto.randomUUID(),todo_id:todo?.id||null,work_date:workDate,process_id:process?.id||null,process_label:todo?.task_label||process?.label||"カスタムタスク",person_tag:b.person_tag||"@自（自分の工夫）",status,fact:b.fact?.trim()||"",insight:b.insight?.trim()||"",slot_start:b.slot_start||null,slot_end:b.slot_end||null,user_id:userId,role:b.role||"member",created_at:now,helpful_count:0};
 await insertLog(log); return NextResponse.json(log,{status:201});
}
