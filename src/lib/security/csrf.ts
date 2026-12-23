export function assertSameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const host = request.headers.get("host");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const allowedHosts = new Set<string>();
  if (host) allowedHosts.add(host.toLowerCase());
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env var
    }
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return allowedHosts.size === 0 || allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      return allowedHosts.size === 0 || allowedHosts.has(refererHost);
    } catch {
      return false;
    }
  }

  return true;
}
