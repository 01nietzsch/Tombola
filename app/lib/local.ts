import type { NextRequest } from "next/server";

export const LOGIN_COOKIE = "lovable_login";

/** Connecting Lovable is for the person at this computer, not for visitors. */
export function isLocal(req: NextRequest): boolean {
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") ?? "");
}
