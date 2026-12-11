type Fields = Record<string, string | number | boolean | null>;
export function logEvent(level: "info" | "error", event: string, fields: Fields = {}) {
  const safe = Object.fromEntries(Object.entries(fields).filter(([key]) => /^(requestId|route|status|durationMs|code)$/.test(key)));
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...safe });
  if (level === "error") console.error(line);
  else console.info(line);
}
