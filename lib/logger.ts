type LogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_KEYS = [
  "password",
  "passwordhash",
  "passwordpepper",
  "token",
  "refreshtoken",
  "accesstoken",
  "authorization",
  "cookie",
  "secret",
  "apikey",
  "api_key",
  "mongodb_uri",
  "redis_url",
  "auth_secret",
  "rate_limit_salt",
];

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[redacted-depth]";
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.includes(key.toLowerCase())) {
        output[key] = "[redacted]";
      } else {
        output[key] = redact(item, depth + 1);
      }
    }
    return output;
  }
  if (typeof value === "string") {
    // Redact connection strings if they ever appear inline.
    return value.replace(/(mongodb(?:\+srv)?|rediss?):\/\/[^\s]+/gi, "$1://[redacted]");
  }
  return value;
}

function write(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  if (level === "debug" && process.env.NODE_ENV === "production") return;
  if (level === "debug" && process.env.LOG_LEVEL !== "debug") return;

  const entry = {
    level,
    time: new Date().toISOString(),
    message,
    ...(meta ? { meta: redact(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  // eslint-disable-next-line no-console
  else console.log(line);
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => write("debug", message, meta),
  info: (message: string, meta?: Record<string, unknown>) => write("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write("error", message, meta),
};

export function getRequestId(request?: Request): string {
  const headerId = request?.headers.get("x-request-id");
  if (headerId && /^[a-zA-Z0-9._-]{8,100}$/.test(headerId)) return headerId;
  return crypto.randomUUID();
}
