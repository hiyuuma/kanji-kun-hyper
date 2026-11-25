import type { NomikaiAnalysis } from './types';

export const ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    isNomikai: { type: 'boolean' },
    confidence: { type: 'number' },
    dateText: { type: ['string', 'null'] },
    timeText: { type: ['string', 'null'] },
    area: { type: ['string', 'null'] },
    station: { type: ['string', 'null'] },
    partySize: { type: ['integer', 'null'] },
    budgetPerPerson: { type: ['integer', 'null'] },
    genres: { type: 'array', items: { type: 'string' } },
    wantsNomihodai: { type: 'boolean' },
    wantsPrivateRoom: { type: 'boolean' },
    occasion: { type: ['string', 'null'] },
    reason: { type: 'string' },
  },
  required: [
    'isNomikai',
    'confidence',
    'dateText',
    'timeText',
    'area',
    'station',
    'partySize',
    'budgetPerPerson',
    'genres',
    'wantsNomihodai',
    'wantsPrivateRoom',
    'occasion',
    'reason',
  ],
  additionalProperties: false,
} as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function toNullableString(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  return null;
}

function toNullableInt(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^\d+$/.test(v)) return parseInt(v, 10);
  return null;
}

function normalizeGenres(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string').map((s) => s.trim()).filter(Boolean);
}

export type ValidateResult =
  | { ok: true; value: NomikaiAnalysis }
  | { ok: false; errors: string[] };

export function validateAnalysis(raw: unknown): ValidateResult {
  const errors: string[] = [];

  if (!isRecord(raw)) {
    return { ok: false, errors: ['root must be an object'] };
  }

  if (typeof raw.isNomikai !== 'boolean') {
    errors.push('isNomikai must be boolean');
  }
  if (typeof raw.confidence !== 'number' || raw.confidence < 0 || raw.confidence > 1) {
    errors.push('confidence must be a number between 0 and 1');
  }
  if (typeof raw.reason !== 'string' || !raw.reason.trim()) {
    errors.push('reason must be a non-empty string');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const value: NomikaiAnalysis = {
    isNomikai: raw.isNomikai as boolean,
    confidence: raw.confidence as number,
    dateText: toNullableString(raw.dateText),
    timeText: toNullableString(raw.timeText),
    area: toNullableString(raw.area),
    station: toNullableString(raw.station),
    partySize: toNullableInt(raw.partySize),
    budgetPerPerson: toNullableInt(raw.budgetPerPerson),
    genres: normalizeGenres(raw.genres),
    wantsNomihodai: raw.wantsNomihodai === true,
    wantsPrivateRoom: raw.wantsPrivateRoom === true,
    occasion: toNullableString(raw.occasion),
    reason: (raw.reason as string).trim(),
  };

  return { ok: true, value };
}