import type { CallbackAuthConfig } from "./types";

function buildAuthHeaders(auth?: CallbackAuthConfig): Record<string, string> {
  if (!auth) return {};
  if (auth.type === "bearer" && auth.token) {
    return { Authorization: `Bearer ${auth.token}` };
  }
  if (auth.type === "header" && auth.headerName && auth.headerValue) {
    return { [auth.headerName]: auth.headerValue };
  }
  return {};
}

export async function postWebhookWithRetry(
  callbackUrl: string,
  payload: unknown,
  auth?: CallbackAuthConfig,
  maxAttempts = 3,
  baseDelayMs = 300,
): Promise<boolean> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...buildAuthHeaders(auth),
  };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(callbackUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        return true;
      }
      if (response.status >= 400 && response.status < 500) {
        return false;
      }
    } catch {
      // Reintentar en errores de red o 5xx
    }

    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** (attempt - 1)));
    }
  }
  return false;
}
