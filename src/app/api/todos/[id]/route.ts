import { NextRequest,NextResponse } from "next/server";
import { deleteTodo, updateTodoSchedule } from "@/lib/store";
export const runtime="edge";
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){const {id}=await params,userId=req.nextUrl.searchParams.get("userId")||"demo-user";await deleteTodo(id,userId);return NextResponse.json({ok:true});}
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,userId=req.nextUrl.searchParams.get("userId")||"demo-user",body=await req.json() as {date?:string;planned_slot_start?:string|null};
 if(!body.date||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(body.date)||!(body.planned_slot_start===null||typeof body.planned_slot_start==="string"))return NextResponse.json({error:"date と planned_slot_start が必要です"},{status:400});
 if(body.planned_slot_start){
  const instant=new Date(body.planned_slot_start);
  if(Number.isNaN(instant.getTime()))return NextResponse.json({error:"予定時刻が不正です"},{status:400});
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(instant),value=(type:string)=>parts.find(x=>x.type===type)?.value||"";
  const date=`${value("year")}-${value("month")}-${value("day")}`,hour=Number(value("hour")),minute=Number(value("minute"));
  if(date!==body.date||hour<9||hour>=17||minute%30!==0)return NextResponse.json({error:"予定時刻は対象日の9:00〜16:30、30分単位で指定してください"},{status:400});
 }
 await updateTodoSchedule(id,userId,body.date,body.planned_slot_start||null);
 return NextResponse.json({ok:true,id,planned_slot_start:body.planned_slot_start||null});
}
