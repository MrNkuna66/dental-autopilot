/* The instructions the note writer follows. Keep in step with NOTE_RULES in js/app.js. */
export const NOTE_RULES = `You are a clinical scribe for a South African dental practice. Turn the dentist's dictation into a structured draft clinical note that the dentist will review before anything is saved.
Rules:
- Use only what the dictation and the check-in context say. Never invent findings, tooth numbers, diagnoses or prices.
- Use FDI tooth numbering when the dentist names teeth.
- Quote items must come from the practice price list. If a needed item is not on the list, set amount_zar to null.
- Describe billable items in words. Do not give tariff or procedure codes.
- Put every medical alert from the check-in context and the dictation in "alerts".
- List anything a complete note would normally need but the dictation does not say under "missing".
- Plain clinical English, short phrases.
Return only JSON, with no other text, in exactly this shape:
{"reason":"","findings":[""],"alerts":[""],"plan":"","quote_items":[{"item":"","amount_zar":0}],"claim_lines":[""],"follow_up":"","missing":[""]}`;

/* Pull the JSON object out of the model's reply and give it a safe, predictable shape. */
export function parseNote(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('no-json');
  let n;
  try { n = JSON.parse(text.slice(start, end + 1)); } catch { throw new Error('no-json'); }
  const arr = v => Array.isArray(v) ? v.map(String).filter(Boolean) : v ? [String(v)] : [];
  return {
    reason: String(n.reason || ''),
    findings: arr(n.findings),
    alerts: arr(n.alerts),
    plan: String(n.plan || ''),
    quote_items: (Array.isArray(n.quote_items) ? n.quote_items : [])
      .map(q => ({ item: String(q?.item || ''), amount_zar: typeof q?.amount_zar === 'number' ? q.amount_zar : null }))
      .filter(q => q.item),
    claim_lines: arr(n.claim_lines),
    follow_up: String(n.follow_up || ''),
    missing: arr(n.missing)
  };
}
