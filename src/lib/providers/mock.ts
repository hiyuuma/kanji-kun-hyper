import { prefilter } from '../prefilter';
import type { AnalyzeInput, FetchFn, LLMProvider } from './types';

export function createMockProvider(_fetchImpl?: FetchFn): LLMProvider {
  return {
    id: 'mock',
    async analyze(input: AnalyzeInput): Promise<unknown> {
      const pf = prefilter(input.text);
      if (!pf.passed) {
        return {
          isNomikai: false,
          confidence: 0.1,
          dateText: null,
          timeText: null,
          area: null,
          station: null,
          partySize: null,
          budgetPerPerson: null,
          genres: [],
          wantsNomihodai: false,
          wantsPrivateRoom: false,
          occasion: null,
          reason: '飲み会キーワードが見つかりませんでした',
        };
      }

      const text = input.text;
      const genres: string[] = [];
      if (text.includes('焼肉')) genres.push('焼肉');
      if (text.includes('居酒屋')) genres.push('居酒屋');
      if (text.includes('イタリアン')) genres.push('イタリアン');
      if (text.includes('海鮮')) genres.push('海鮮');

      let area: string | null = null;
      let station: string | null = null;
      const areaMatch = text.match(/(三宮|神戸|梅田|新宿|渋谷|銀座|横浜)[駅周辺]?/);
      if (areaMatch) {
        station = areaMatch[1];
        area = areaMatch[1].endsWith('駅') ? areaMatch[1].slice(0, -1) : areaMatch[1];
      }

      const dateMatch = text.match(/(\d{1,2})月(\d{1,2})日/);
      const dateText = dateMatch ? `${dateMatch[1]}月${dateMatch[2]}日` : null;

      const timeMatch = text.match(/(\d{1,2})時(?:(\d{1,2})分)?/);
      const timeText = timeMatch
        ? timeMatch[2]
          ? `${timeMatch[1]}時${timeMatch[2]}分`
          : `${timeMatch[1]}時`
        : null;

      const partyMatch = text.match(/(\d+)\s*(?:名|人)/);
      const partySize = partyMatch ? parseInt(partyMatch[1], 10) : null;

      const budgetMatch = text.match(/(\d{1,3}(?:,\d{3})*|\d+)\s*円/);
      const budgetPerPerson = budgetMatch
        ? parseInt(budgetMatch[1].replace(/,/g, ''), 10)
        : null;

      const wantsNomihodai = /飲み放題/.test(text);
      const wantsPrivateRoom = /個室/.test(text);

      let occasion: string | null = null;
      for (const o of ['忘年会', '新年会', '歓迎会', '送別会', '打ち上げ', '懇親会']) {
        if (text.includes(o)) {
          occasion = o;
          break;
        }
      }

      return {
        isNomikai: true,
        confidence: 0.85,
        dateText,
        timeText,
        area,
        station,
        partySize,
        budgetPerPerson,
        genres,
        wantsNomihodai,
        wantsPrivateRoom,
        occasion,
        reason: 'モック解析: 飲み会キーワードと条件を検出しました',
      };
    },
  };
}