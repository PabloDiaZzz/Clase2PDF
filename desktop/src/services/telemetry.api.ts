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
