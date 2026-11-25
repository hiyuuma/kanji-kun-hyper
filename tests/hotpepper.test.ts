import { describe, expect, it } from 'vitest';
import { buildHotpepperUrl, parseHotpepperResponse } from '../src/lib/shops/hotpepper';

describe('hotpepper', () => {
  it('builds URL with key and format=json', () => {
    const url = buildHotpepperUrl({ keyword: '三宮 焼肉', count: 5 }, 'TEST_KEY');
    expect(url).toContain('webservice.recruit.co.jp');
    expect(url).toContain('key=TEST_KEY');
    expect(url).toContain('format=json');
    expect(url).toContain('keyword');
  });

  it('parses fixture JSON', () => {
    const fixture = {
      results: {
        shop: [
          {
            id: 'J001234567',
            name: 'テスト焼肉',
            genre: { name: '焼肉' },
            middle_area: { name: '三宮' },
            station_name: '三宮',
            budget: { average: '￥4,000～￥5,000' },
            drink_course: 'あり',
            private_room: 'あり',
            photo: { pc: { l: 'https://example.com/p.jpg' } },
            urls: { pc: 'https://example.com/shop' },
            catch: 'コースあり',
          },
        ],
      },
    };
    const shops = parseHotpepperResponse(fixture);
    expect(shops).toHaveLength(1);
    expect(shops[0].nomihodai).toBe(true);
    expect(shops[0].privateRoom).toBe(true);
    expect(shops[0].budgetAvg).toBe(4000);
  });
});