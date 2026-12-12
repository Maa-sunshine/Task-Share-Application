import { NextResponse } from "next/server";
import { listProcesses } from "@/lib/store";
export const runtime = "edge";
export async function GET() { return NextResponse.json(await listProcesses()); }
