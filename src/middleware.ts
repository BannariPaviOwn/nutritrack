import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { postAuthHomePath } from "@/lib/auth/admin-emails";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { getAuthSecret, isSupabaseConfigured } from "@/lib/mode";

const publicPaths = new Set(["/login", "/signup"]);

async function localSessionEmail(
  request: NextRequest,
): Promise<string | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(getAuthSecret()),
    );
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = publicPaths.has(pathname);

  // Supabase when credentials resolve to supabase mode (explicit or auto).
  // Dynamic import keeps the Edge bundle free of Supabase when in local mode.
  if (isSupabaseConfigured()) {
    try {
      const { updateSession } = await import("@/lib/supabase/middleware");
      const { supabaseResponse, user } = await updateSession(request);

      if (!user && !isPublic && pathname !== "/") {
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        return NextResponse.redirect(url);
      }

      if (user && isPublic) {
        const url = request.nextUrl.clone();
        url.pathname = postAuthHomePath(user.email ?? "");
        return NextResponse.redirect(url);
      }

      return supabaseResponse;
    } catch {
      // Fall through to local session checks rather than 500 the request.
    }
  }

  const email = await localSessionEmail(request);
  const loggedIn = Boolean(email);

  if (!loggedIn && !isPublic && pathname !== "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (loggedIn && isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = postAuthHomePath(email!);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
