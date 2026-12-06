const TRUSTED_PUSH_HOSTS = [
  "push.apple.com",
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "notify.windows.com",
  "push.svc.ms",
] as const;

/** Returns a normalized HTTPS endpoint only for recognized browser push providers. */
export function getAllowedPushEndpoint(value: string): URL | null {
  let endpoint: URL;
  try {
    endpoint = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    endpoint.protocol !== "https:" ||
    endpoint.username.length > 0 ||
    endpoint.password.length > 0 ||
    (endpoint.port.length > 0 && endpoint.port !== "443")
  ) {
    return null;
  }

  const hostname = endpoint.hostname.toLowerCase();
  const trustedHost = TRUSTED_PUSH_HOSTS.some(
    (base) => hostname === base || hostname.endsWith(`.${base}`),
  );

  return trustedHost ? endpoint : null;
}