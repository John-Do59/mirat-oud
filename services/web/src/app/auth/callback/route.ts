import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/navigation";

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0")) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  const host = request.headers.get("host")?.trim();
  if (host && !host.startsWith("0.0.0.0")) {
    const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (siteUrl) {
    return siteUrl;
  }

  const { origin } = new URL(request.url);
  return origin.includes("0.0.0.0") ? "https://miratoud.com" : origin;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const publicOrigin = resolvePublicOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const safeNext = sanitizeNextPath(searchParams.get("next"));
  const isEnglish = safeNext === "/en" || safeNext.startsWith("/en/");
  const loginPath = isEnglish ? "/en/connexion" : "/connexion";

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${safeNext}`);
    }
    // Cross-app/Safari PKCE fallback: email is already verified by Supabase before redirect,
    // even if the PKCE verifier cookie was absent in the mail client's webview.
    return NextResponse.redirect(
      `${publicOrigin}${loginPath}?confirmed=1&next=${encodeURIComponent(safeNext)}`
    );
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${safeNext}`);
    }
    return NextResponse.redirect(
      `${publicOrigin}${loginPath}?confirmed=1&next=${encodeURIComponent(safeNext)}`
    );
  }

  return NextResponse.redirect(`${publicOrigin}${loginPath}`);
}
