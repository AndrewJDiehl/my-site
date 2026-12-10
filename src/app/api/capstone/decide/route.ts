import { NextResponse } from "next/server";
import { decide } from "@/lib/capstone/simulate";

export async function POST(req: Request) {
  try {
    return NextResponse.json(decide(await req.json()));
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}