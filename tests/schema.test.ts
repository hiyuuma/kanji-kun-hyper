import { describe, expect, it } from 'vitest';
import { validateAnalysis } from '../src/lib/schema';

describe('validateAnalysis', () => {
  it('accepts valid JSON', () => {
    const r = validateAnalysis({
      isNomikai: true,
      confidence: 0.8,
      dateText: '12月20日',
      timeText: '19時',
      area: '神戸',
      station: '三宮',
      partySize: 8,
      budgetPerPerson: 5000,
      genres: ['焼肉'],
      wantsNomihodai: true,
      wantsPrivateRoom: false,
      occasion: '忘年会',
      reason: 'test',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.genres).toEqual(['焼肉']);
    }
  });

  it('rejects confidence out of range', () => {
    const r = validateAnalysis({
      isNomikai: true,
      confidence: 1.5,
      reason: 'x',
    });
    expect(r.ok).toBe(false);
  });

  it('rejects wrong types', () => {
    const r = validateAnalysis({
      isNomikai: 'yes',
      confidence: 0.5,
      reason: 'x',
    });
    expect(r.ok).toBe(false);
  });

  it('fills optional missing fields', () => {
    const r = validateAnalysis({
      isNomikai: false,
      confidence: 0.2,
      reason: 'no party',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.dateText).toBeNull();
      expect(r.value.genres).toEqual([]);
      expect(r.value.wantsNomihodai).toBe(false);
    }
  });
});