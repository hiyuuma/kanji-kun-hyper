import type { NomikaiAnalysis, Shop } from '../types';

export interface HotpepperSearchParams {
  keyword?: string;
  genre?: string;
  large_area?: string;
  count?: number;
}

export function buildHotpepperUrl(
  params: HotpepperSearchParams,
  apiKey: string,
): string {
  const q = new URLSearchParams();
  q.set('key', apiKey);
  q.set('format', 'json');
  q.set('count', String(params.count ?? 10));
  if (params.keyword) q.set('keyword', params.keyword);
  if (params.genre) q.set('genre', params.genre);
  if (params.large_area) q.set('large_area', params.large_area);
  return `https://webservice.recruit.co.jp/hotpepper/gourmet/v1/?${q.toString()}`;
}

export function analysisToHotpepperParams(analysis: NomikaiAnalysis): HotpepperSearchParams {
  const keyword = [analysis.station, analysis.area, ...(analysis.genres ?? [])]
    .filter(Boolean)
    .join(' ');
  return {
    keyword: keyword || undefined,
    count: 10,
  };
}

function parseBudgetAverage(avg: string | undefined): number | null {
  if (!avg) return null;
  const nums = avg.match(/\d[\d,]*/g);
  if (!nums?.length) return null;
  const values = nums.map((n) => parseInt(n.replace(/,/g, ''), 10)).filter((n) => !Number.isNaN(n));
  if (!values.length) return null;
  return values[0];
}

export function parseHotpepperResponse(json: unknown): Shop[] {
  const root = json as {
    results?: {
      shop?: Array<{
        id?: string;
        name?: string;
        genre?: { name?: string };
        middle_area?: { name?: string };
        station_name?: string;
        budget?: { average?: string };
        drink_course?: unknown;
        private_room?: string;
        photo?: { pc?: { l?: string } };
        urls?: { pc?: string };
        catch?: string;
      }>;
    };
  };

  const list = root.results?.shop ?? [];
  return list.map((s, i) => {
    const nomihodai =
      s.drink_course !== undefined &&
      s.drink_course !== null &&
      String(s.drink_course) !== 'なし';
  const privateRoom = s.private_room === 'あり' || s.private_room === '有';
    return {
      id: s.id ?? `hp-${i}`,
      name: s.name ?? '（名称不明）',
      genre: s.genre?.name ?? '',
      area: s.middle_area?.name ?? '',
      station: s.station_name ?? '',
      budgetText: s.budget?.average ?? '',
      budgetAvg: parseBudgetAverage(s.budget?.average),
      nomihodai,
      privateRoom,
      photoUrl: s.photo?.pc?.l ?? '',
      url: s.urls?.pc ?? '',
      catchCopy: s.catch ?? '',
    };
  });
}

export async function fetchHotpepperShops(
  analysis: NomikaiAnalysis,
  apiKey: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<Shop[]> {
  const url = buildHotpepperUrl(analysisToHotpepperParams(analysis), apiKey);
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`Hotpepper API error: ${res.status}`);
  const json = await res.json();
  return parseHotpepperResponse(json);
}