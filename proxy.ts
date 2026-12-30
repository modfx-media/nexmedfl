import { NextResponse, type NextRequest } from "next/server";

const DRAFT_BYPASS_COOKIE = "__prerender_bypass";
const DRAFT_OFF_PARAM = "cms_draft";

// Draft-mode requests skip the ISR cache. Only those requests are sent to the
// dynamic draft route, so public pages stay static for everyone else.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (!request.cookies.has(DRAFT_BYPASS_COOKIE)) return NextResponse.next();
  if (searchParams.get(DRAFT_OFF_PARAM) === "off") return NextResponse.next();
  if (pathname.startsWith("/next/") || pathname.startsWith("/admin") || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/next/draft${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!api/|admin(?:/|$)|next/|_next/|favicon\\.ico|.*\\..*).*)"],
};
