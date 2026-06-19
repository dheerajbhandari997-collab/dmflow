import { getCurrentOrg } from "@/lib/auth";
import { getAuthUrl } from "@/lib/instagram";
import { NextResponse } from "next/server";

// Kicks off Instagram Login OAuth. State = org id (re-validated on callback).
export async function GET(request: Request) {
  const org = await getCurrentOrg();
  if (!org) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.redirect(getAuthUrl(org.id));
}
