/** Naturopathy / clinic health concern keys stored on patients.health_concerns. */
export const HEALTH_CONCERN_OPTIONS = [
  { key: "sugar", label: "Sugar / diabetes" },
  { key: "bp", label: "Blood pressure (BP)" },
  { key: "thyroid", label: "Thyroid" },
  { key: "obesity", label: "Obesity / weight" },
  { key: "digestion", label: "Digestion" },
  { key: "pcod", label: "PCOD / PCOS" },
  { key: "joint_pain", label: "Joint pain" },
  { key: "cholesterol", label: "Cholesterol" },
  { key: "stress_sleep", label: "Stress / sleep" },
  { key: "other", label: "Other" },
] as const;

export type HealthConcernKey = (typeof HEALTH_CONCERN_OPTIONS)[number]["key"];

const KEY_SET = new Set<string>(HEALTH_CONCERN_OPTIONS.map((o) => o.key));

export function isHealthConcernKey(value: string): value is HealthConcernKey {
  return KEY_SET.has(value);
}

export function normalizeHealthConcerns(raw: unknown): HealthConcernKey[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<HealthConcernKey>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const key = item.trim();
    if (isHealthConcernKey(key)) seen.add(key);
  }
  return HEALTH_CONCERN_OPTIONS.map((o) => o.key).filter((k) => seen.has(k));
}

export function labelForHealthConcern(key: string): string {
  return HEALTH_CONCERN_OPTIONS.find((o) => o.key === key)?.label ?? key;
}

/**
 * India-friendly phone check: optional +91 / 91, then 10-digit mobile,
 * or 10–15 digits for other country codes. Spaces/dashes/parens allowed.
 */
export function normalizePhoneInput(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function isValidPhone(raw: string): boolean {
  const trimmed = normalizePhoneInput(raw);
  if (!trimmed) return false;
  if (!/^[+\d][\d\s().-]*$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return false;
  // Common India mobile: 10 digits starting 6–9, or 91 + 10 digits
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 12 && digits.startsWith("91")) {
    return /^91[6-9]\d{9}$/.test(digits);
  }
  return true;
}
