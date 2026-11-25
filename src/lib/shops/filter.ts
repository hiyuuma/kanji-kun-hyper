import type { NomikaiAnalysis, Shop } from '../types';

function genreMatches(shop: Shop, analysis: NomikaiAnalysis): number {
  if (analysis.genres.length === 0) return 0;
  for (const g of analysis.genres) {
    if (shop.genre.includes(g) || g.includes(shop.genre)) return 4;
  }
  return 0;
}

function locationScore(shop: Shop, analysis: NomikaiAnalysis): number {
  let s = 0;
  const station = analysis.station ?? '';
  const area = analysis.area ?? '';
  if (station && (shop.station.includes(station) || station.includes(shop.station))) {
    s += 3;
  }
  if (area && (shop.area.includes(area) || area.includes(shop.area))) {
    s += 2;
  }
  return s;
}

function budgetScore(shop: Shop, analysis: NomikaiAnalysis): number {
  if (analysis.budgetPerPerson == null || shop.budgetAvg == null) return 0;
  const diff = Math.abs(shop.budgetAvg - analysis.budgetPerPerson);
  if (diff <= 500) return 3;
  if (diff <= 1500) return 2;
  if (diff <= 3000) return 1;
  return 0;
}

export function filterShops(
  analysis: NomikaiAnalysis,
  shops: Shop[],
  limit = 5,
): Shop[] {
  if (!analysis.isNomikai) return [];

  const scored = shops.map((shop) => {
    let score = 0;
    score += genreMatches(shop, analysis);
    score += locationScore(shop, analysis);
    score += budgetScore(shop, analysis);
    if (analysis.wantsNomihodai && shop.nomihodai) score += 3;
    if (analysis.wantsPrivateRoom && shop.privateRoom) score += 2;
  return { shop, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.shop);
}