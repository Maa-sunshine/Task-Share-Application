import { NextRequest,NextResponse } from "next/server";
import { setState } from "@/lib/store";
export const runtime="edge";
export async function POST(req:NextRequest){const b=await req.json().catch(()=>({})); const userId=typeof b.userId==="string"?b.userId:"demo-user"; await setState(`incomplete:${userId}`,"pending"); return NextResponse.json({ok:true});}
