import { NextRequest,NextResponse } from "next/server";
import { createTodos,listProcesses,listTodos } from "@/lib/store";
import type { Todo } from "@/lib/types";
export const runtime="edge";
const validDate=(v:string|null):v is string=>Boolean(v&&/^\d{4}-\d{2}-\d{2}$/.test(v));
export async function GET(req:NextRequest){const date=req.nextUrl.searchParams.get("date");if(!validDate(date))return NextResponse.json({error:"date=YYYY-MM-DD が必要です"},{status:400});const userId=req.nextUrl.searchParams.get("userId")||"demo-user";return NextResponse.json(await listTodos(userId,date));}
export async function POST(req:NextRequest){
 const body=await req.json() as {date?:string;userId?:string;tasks?:Array<{process_id?:string|null;task_label?:string}>};
 if(!body.date||!validDate(body.date)||!Array.isArray(body.tasks))return NextResponse.json({error:"date と tasks が必要です"},{status:400});
 const userId=body.userId||"demo-user",processes=await listProcesses(),existing=await listTodos(userId,body.date),rows:Todo[]=[];
 for(const [index,item] of body.tasks.entries()){
  const label=item.task_label?.trim();if(!label)continue;
  const processId=item.process_id||null;if(processId&&!processes.some(p=>p.id===processId))return NextResponse.json({error:"不明な工程です"},{status:400});
  if(existing.some(t=>t.task_label===label)||rows.some(t=>t.task_label===label))continue;
  rows.push({id:crypto.randomUUID(),user_id:userId,work_date:body.date,process_id:processId,task_label:label,sort_order:existing.length+index,created_at:new Date().toISOString(),completed:false});
 }
 await createTodos(rows);return NextResponse.json([...existing,...rows],{status:201});
}
