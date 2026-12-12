import { NextRequest, NextResponse } from "next/server";
import { updateLog } from "@/lib/store";
import type { WorkLog } from "@/lib/types";
export const runtime = "edge";
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}) {
 const {id}=await params,b=await req.json() as Partial<WorkLog>;
 const patch:Partial<WorkLog>={};
 if(["uncertain","confirmed","hold","skipped","completed"].includes(String(b.status)))patch.status=b.status;
 if(typeof b.person_tag==="string")patch.person_tag=b.person_tag;
 if(typeof b.fact==="string")patch.fact=b.fact;
 if(typeof b.insight==="string")patch.insight=b.insight;
 if(typeof b.helpful_count==="number")patch.helpful_count=b.helpful_count;
 const row=await updateLog(id,patch); return row?NextResponse.json(row):NextResponse.json({error:"記録が見つかりません"},{status:404});
}
