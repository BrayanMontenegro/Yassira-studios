const PERSON_NAME_PATTERN =
  /^[A-Za-zÀ-ÖØ-öø-ÿ\u0300-\u036f]+(?:[ '\u2019-]*[A-Za-zÀ-ÖØ-öø-ÿ\u0300-\u036f]+)*$/;

export function sanitizeLetters(value) {
  return String(value || "").replace(
    /[^A-Za-zÀ-ÖØ-öø-ÿ\u0300-\u036f\s'\u2019-]/g,
    "",
  );
}

export function sanitizeDigits(value, maxLength = Infinity) {
  return String(value || "").replace(/\D/g, "").slice(0, maxLength);
}

export function sanitizeDecimal(value) {
  const normalized = String(value || "")
    .replace(/,/g, ".")
    .replace(/[^\d.]/g, "");
  const decimalIndex = normalized.indexOf(".");

  if (decimalIndex === -1) return normalized;
  return `${normalized.slice(0, decimalIndex)}.${normalized
    .slice(decimalIndex + 1)
    .replace(/\./g, "")}`;
}

export function formatTimeInput(value) {
  const digits = sanitizeDigits(value, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}:${digits.slice(2)}`
    : digits;
}

export function sanitizeDateList(value) {
  return String(value || "").replace(/[^\d,\-\s]/g, "");
}

export function isValidPersonName(value) {
  return PERSON_NAME_PATTERN.test(String(value || "").trim());
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}
