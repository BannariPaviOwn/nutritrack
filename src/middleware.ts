import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { isAdminEmail, postAuthHomePath } from "@/lib/auth/admin-emails";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { getAuthSecret, isSupabaseConfigured } from "@/lib/mode";

const publicPaths = new Set(["/login", "/signup", "/auth/callback"]);

/** Routes doctors may use; everything else under the app redirects to /admin. */
function isAdminAllowedPath(pathname: string): boolean {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname.startsWith("/api/")) return true;
  return false;
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
}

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
        return redirectTo(request, "/login");
      }

      if (user && isPublic) {
        return redirectTo(request, postAuthHomePath(user.email ?? ""));
      }

      if (
        user &&
        isAdminEmail(user.email ?? "") &&
        !isPublic &&
        pathname !== "/" &&
        !isAdminAllowedPath(pathname)
      ) {
        const response = redirectTo(request, "/admin");
        // Preserve any session cookies refreshed by updateSession.
        supabaseResponse.cookies.getAll().forEach(({ name, value }) => {
          response.cookies.set(name, value);
        });
        return response;
      }

      return supabaseResponse;
    } catch {
      // Fall through to local session checks rather than 500 the request.
    }
  }

  const email = await localSessionEmail(request);
  const loggedIn = Boolean(email);

  if (!loggedIn && !isPublic && pathname !== "/") {
    return redirectTo(request, "/login");
  }

  if (loggedIn && isPublic) {
    return redirectTo(request, postAuthHomePath(email!));
  }

  if (
    loggedIn &&
    isAdminEmail(email!) &&
    !isPublic &&
    pathname !== "/" &&
    !isAdminAllowedPath(pathname)
  ) {
    return redirectTo(request, "/admin");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
