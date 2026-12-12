import { NextRequest,NextResponse } from "next/server";
import { readSettings,writeSettings } from "@/lib/store";
import type { AppSettings } from "@/lib/types";
export const runtime="edge";
export async function GET(req:NextRequest){const userId=req.nextUrl.searchParams.get("userId")||"demo-user";return NextResponse.json(await readSettings(userId));}
export async function PUT(req:NextRequest){const body=await req.json() as Partial<AppSettings>&{userId?:string};if(![30,60].includes(body.reminder_interval||0)||![30,60].includes(body.slot_interval||0))return NextResponse.json({error:"間隔は30または60分です"},{status:400});const userId=body.userId||"demo-user",value:AppSettings={reminder_interval:body.reminder_interval as 30|60,slot_interval:body.slot_interval as 30|60};await writeSettings(userId,value);return NextResponse.json(value);}
