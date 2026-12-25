import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/navigation";

const DEFAULT_PUBLIC_ORIGIN = "https://miratoud.com";
const LOCAL_DEV_HOSTS = new Set([
  "localhost",
  "localhost:3000",
  "localhost:8080",
  "127.0.0.1",
  "127.0.0.1:3000",
  "127.0.0.1:8080",
]);

function getAllowedHosts(): Set<string> {
  const allowed = new Set<string>(["miratoud.com", "www.miratoud.com", ...LOCAL_DEV_HOSTS]);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowed.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env value and fall back to default allowlist
    }
  }
  return allowed;
}

function resolvePublicOrigin(request: Request): string {
  const allowedHosts = getAllowedHosts();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();

  if (forwardedHost && allowedHosts.has(forwardedHost)) {
    const proto = LOCAL_DEV_HOSTS.has(forwardedHost) && forwardedProto === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }

  const host = request.headers.get("host")?.trim().toLowerCase();
  if (host && allowedHosts.has(host)) {
    const proto = LOCAL_DEV_HOSTS.has(host) ? "http" : "https";
    return `${proto}://${host}`;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (siteUrl && (siteUrl.startsWith("https://") || siteUrl.startsWith("http://"))) {
    return siteUrl;
  }

  return DEFAULT_PUBLIC_ORIGIN;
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
