import { NextResponse } from "next/server";
import { getDB } from "@/lib/store";

export const runtime = "edge";

export async function GET() {
  const db = await getDB();
  return NextResponse.json({ persistence: db ? "d1" : "memory" });
}
