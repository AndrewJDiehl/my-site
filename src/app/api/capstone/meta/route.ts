import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    service: "capstone",
    specVersion: "1",
    studentToken: "gdaas-2wc3go",
    domain: "staffing",
  });
}