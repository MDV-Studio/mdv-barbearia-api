const OPT_OUT_PATTERNS = [
  /^\s*sair\s*$/i,
  /^\s*parar\s*$/i,
  /^\s*stop\s*$/i,
  /^\s*cancelar\s+mensagens\s*$/i,
];

export function isOptOutMessage(text: string | null | undefined): boolean {
  if (!text) {
    return false;
  }
  const normalized = text.trim();
  return OPT_OUT_PATTERNS.some((pattern) => pattern.test(normalized));
}
