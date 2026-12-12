import { NextRequest,NextResponse } from "next/server";
import { getState,listLogs,readSettings } from "@/lib/store";
export const runtime="edge";
const dateInTokyo=(d:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const mondayOf=(date:string)=>{const d=new Date(`${date}T12:00:00+09:00`),dow=d.getUTCDay();d.setUTCDate(d.getUTCDate()-(dow===0?6:dow-1));return dateInTokyo(d);};
const dayOffset=(date:string,days:number)=>{const d=new Date(`${date}T12:00:00+09:00`);d.setUTCDate(d.getUTCDate()+days);return dateInTokyo(d);};
const tokyoMinutes=(d:Date)=>{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(d);return Number(parts.find(p=>p.type==="hour")?.value)*60+Number(parts.find(p=>p.type==="minute")?.value);};
const weekday=(date:string)=>{const d=new Date(`${date}T12:00:00+09:00`);return d.getUTCDay()>=1&&d.getUTCDay()<=5;};
function workDate(log:{work_date?:string|null;slot_start:string|null;created_at:string}){if(log.work_date)return log.work_date;const value=log.slot_start||log.created_at;return dateInTokyo(new Date(value));}
function missingForDate(date:string,interval:number,logs:Awaited<ReturnType<typeof listLogs>>,userId:string,now:Date){
 if(!weekday(date))return 0;
 let missing=0;
 for(let min=9*60;min<17*60;min+=interval){
  const start=new Date(`${date}T00:00:00+09:00`);start.setUTCMinutes(start.getUTCMinutes()+min);
  if(date===dateInTokyo(now)&&min>=tokyoMinutes(now))continue;
  const end=start.getTime()+interval*60_000,hasLog=logs.some(l=>l.user_id===userId&&l.slot_start&&new Date(l.slot_start).getTime()>=start.getTime()&&new Date(l.slot_start).getTime()<end);
  if(!hasLog)missing++;
 }
 return missing;
}
export async function GET(req:NextRequest){
 const userId=req.nextUrl.searchParams.get("userId")||"demo-user",today=dateInTokyo(new Date()),now=new Date();
 const settings=await readSettings(userId),requested=req.nextUrl.searchParams.get("interval"),interval=requested==="30"||requested==="60"?Number(requested):settings.slot_interval;
 const selected=req.nextUrl.searchParams.get("date")||today,logs=await listLogs(),weekStart=mondayOf(today),monthStart=`${today.slice(0,7)}-01`;
 const countRange=(start:string,end:string)=>{let total=0;for(let d=start;d<=end;d=dayOffset(d,1))total+=missingForDate(d,interval,logs,userId,now);return total;};
 const dayLogs=logs.filter(l=>l.user_id===userId&&workDate(l)===selected),weeklyLogs=logs.filter(l=>l.user_id===userId&&workDate(l)>=weekStart&&workDate(l)<=today),monthlyLogs=logs.filter(l=>l.user_id===userId&&workDate(l)>=monthStart&&workDate(l)<=today);
 const currentSlotStarts:string[]=[];
 if(weekday(selected)){for(let min=9*60;min<17*60;min+=interval){const d=new Date(`${selected}T00:00:00+09:00`);d.setUTCMinutes(d.getUTCMinutes()+min);if(selected!==today||min<tokyoMinutes(now))currentSlotStarts.push(d.toISOString());}}
 const missingSlots=currentSlotStarts.filter(s=>!logs.some(l=>l.user_id===userId&&l.slot_start&&new Date(l.slot_start).getTime()>=new Date(s).getTime()&&new Date(l.slot_start).getTime()<new Date(s).getTime()+interval*60_000));
 const interrupted=await getState(`incomplete:${userId}`);
 return NextResponse.json({userId,date:selected,interval,missingCount:missingSlots.length,missingSlots,previousIncomplete:Boolean(interrupted),weeklyAlerts:countRange(weekStart,today),monthlyAlerts:countRange(monthStart,today),weeklyLogCount:weeklyLogs.length,monthlyLogCount:monthlyLogs.length,dayLogCount:dayLogs.length,weeklyThreshold:10,monthlyThreshold:30});
}
