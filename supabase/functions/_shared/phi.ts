// Warning aid only: this cannot guarantee that text is free of PHI.
// Keep these legacy Edge entrypoints aligned with src/lib/ai/phi.ts.
const PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b(?:mrn|medical record(?: number)?|chart #?)\s*[:#]?\s*[A-Za-z0-9-]{4,}/i,
  /\b(?:dob|date of birth)\b\s*[:#]?\s*\S+/i,
  /\b(?:0?[1-9]|1[0-2])[/-](?:0?[1-9]|[12]\d|3[01])[/-](?:19|20)\d{2}\b/,
  /\b\d{3}[.\-\s]\d{3}[.\-\s]\d{4}\b/,
  /\b[\w.+-]+@[\w-]+\.[A-Za-z]{2,}\b/,
  /\b(?:patient|pt\.?|member)\s+(?:name\s*[:#]?\s*)?[A-Z][a-z]+\s+[A-Z][a-z]+\b/,
];

export function hasPatientIdentifier(text: string): boolean {
  return !!text && PATTERNS.some((pattern) => pattern.test(text));
}
