export const TELEMETRY_ENDPOINT = "https://clase2pdf-telemetry.pablodpn1.workers.dev/";

export interface TelemetryPayload {
  version: string;
  hasError: boolean;
  summary: Record<string, unknown>;
  sessionLog: string;
  userNote?: string;
}

export interface TelemetryResponse {
  ok: boolean;
  id?: number;
  error?: string;
}

export function scrubSensitiveText(text: string): string {
  return String(text || "")
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/AQ\.[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/[A-Za-z]:\\Users\\[^\\\s"']+/gi, "C:\\Users\\<user>");
}

const ENV_ERROR_CODES = new Set([
  "CANCELLED",
  "API_KEY_INVALID",
  "NO_API_KEYS",
  "NETWORK_ERROR",
  "QUOTA_EXCEEDED",
]);

const ENV_ERROR_PATTERNS = [
  /\b(ConnectionError|ConnectTimeout|ReadTimeout|SSLError|NameResolutionError|RemoteDisconnected|ConnectionResetError|BrokenPipeError)\b/i,
  /\b(getaddrinfo failed|Failed to establish a new connection|Network is unreachable|Name or service not known|Temporary failure in name resolution|timed out|ERR_INTERNET_DISCONNECTED|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT)\b/i,
  /\b(API_KEY_INVALID|API key not valid|invalid_api_key|RESOURCE_EXHAUSTED|quota exceeded|sin claves API|No space left on device|ENOSPC|WinError 5|PermissionError|cancelado por el usuario)\b/i,
];

/** Returns true when a failure is caused by the user's network, API key/quota, disk, or manual cancellation. */
export function isEnvironmentError(errorCode?: string | null, text?: string): boolean {
  if (errorCode && ENV_ERROR_CODES.has(errorCode)) {
    return true;
  }
  const haystack = String(text || "");
  return ENV_ERROR_PATTERNS.some((re) => re.test(haystack));
}

export async function sendAnonymousTelemetry(payload: TelemetryPayload): Promise<TelemetryResponse> {
  const safeBody = {
    app: "Clase2PDF",
    os: "windows",
    version: payload.version,
    hasError: payload.hasError,
    userNote: scrubSensitiveText(payload.userNote || "").trim().slice(0, 1000),
    summary: JSON.parse(scrubSensitiveText(JSON.stringify(payload.summary || {}))) as Record<
      string,
      unknown
    >,
    sessionLog: scrubSensitiveText(payload.sessionLog || "").slice(-45000),
  };

  const res = await fetch(TELEMETRY_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(safeBody),
  });

  let data: TelemetryResponse | null = null;
  try {
    data = (await res.json()) as TelemetryResponse;
  } catch {
    data = null;
  }

  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Error enviando estadísticas (HTTP ${res.status})`);
  }
  return data;
}
