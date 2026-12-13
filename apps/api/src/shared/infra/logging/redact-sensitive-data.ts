const SENSITIVE_KEY_PATTERN =
  /(password|pass|token|secret|authorization|cookie|privatekey|apikey|otp|cvv|cardnumber)/i;

const REDACTED_VALUE = '[REDACTED]';

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};

    for (const [key, entryValue] of Object.entries(record)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = REDACTED_VALUE;
      } else {
        sanitized[key] = redactSensitiveData(entryValue, depth + 1);
      }
    }

    return sanitized;
  }

  return value;
}
