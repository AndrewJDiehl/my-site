import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    token: "gdaas-2wc3go",
    domain: "staffing",
  });
}
