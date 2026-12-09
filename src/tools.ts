import { RETRIEVED_MARKER } from "./config.ts";
import { isRecord } from "./util.ts";

export async function retrieveViaProxy(
  proxyUrl: string,
  hash: string,
  query: string | undefined,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<unknown> {
  try {
    const response = await fetch(new URL("/v1/retrieve", proxyUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Client": "omp" },
      body: JSON.stringify(query ? { hash, query } : { hash }),
      signal: signal ?? AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    if (!response.ok)
      return {
        error:
          isRecord(data) && typeof data.error === "string" ? data.error : `HTTP ${response.status}`,
        hash,
      };
    return data;
  } catch (error) {
    return { error: String(error), hash };
  }
}

export const RETRIEVE_QUERY_MAX_LINES = 200;

function filterByQuery(body: string, query: string | undefined): string {
  const needle = query?.trim().toLowerCase();
  if (!needle) return body;
  const lines = body.split("\n");
  const hits: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().includes(needle)) hits.push(`${i + 1}: ${lines[i]}`);
  }
  if (hits.length === 0) {
    return `[no lines match "${query}" in ${lines.length} lines; call again without query for the full original]`;
  }
  const shown = hits.slice(0, RETRIEVE_QUERY_MAX_LINES);
  const prefix =
    hits.length > RETRIEVE_QUERY_MAX_LINES
      ? `[showing ${RETRIEVE_QUERY_MAX_LINES} of ${hits.length} matching lines]\n`
      : "";
  return `${prefix}${shown.join("\n")}`;
}

export function stringifyRetrieveResult(
  data: unknown,
  hash: string,
  fallback = false,
  query?: string,
): string {
  let body: string;
  if (!isRecord(data)) body = String(data);
  else if (typeof data.original_content === "string") body = data.original_content;
  else if (Array.isArray(data.results)) body = JSON.stringify(data.results, null, 2);
  else body = JSON.stringify(data, null, 2);
  body = filterByQuery(body, query);

  const note = fallback ? "; local fallback (full original)" : "";
  return `${RETRIEVED_MARKER}hash=${hash || "?"}${note}; original content — do not re-compress]\n${body}`;
}
