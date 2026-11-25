const NOMIKAI_KEYWORDS = [
  '飲み会',
  '懇親会',
  '歓迎会',
  '送別会',
  '打ち上げ',
  '忘年会',
  '新年会',
  '暑気払い',
  '納涼',
  '宴会',
  '乾杯',
  '居酒屋',
  '焼肉',
  '飲み放題',
  '二次会',
  '合コン',
  '食事会',
];

const DATE_TIME_PATTERNS = [
  /\d{1,2}月\d{1,2}日/,
  /\d{1,2}\/\d{1,2}/,
  /\d{1,2}時/,
  /\d{1,2}:\d{2}/,
  /(月|火|水|木|金|土|日)曜/,
];

const PLACE_PATTERNS = [/駅/, /エリア/, /近く/, /周辺/, /○○/, /丁目/, /区/, /市/];

export interface PrefilterResult {
  passed: boolean;
  matchedKeywords: string[];
  score: number;
}

export function prefilter(text: string): PrefilterResult {
  const lower = text.toLowerCase();
  const matchedKeywords: string[] = [];

  for (const kw of NOMIKAI_KEYWORDS) {
    if (text.includes(kw) || lower.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    }
  }

  let score = matchedKeywords.length * 2;

  for (const pat of DATE_TIME_PATTERNS) {
    if (pat.test(text)) {
      score += 1;
      break;
    }
  }

  for (const pat of PLACE_PATTERNS) {
    if (pat.test(text)) {
      score += 0.5;
      break;
    }
  }

  const passed = matchedKeywords.length >= 2 || (matchedKeywords.length >= 1 && score >= 3);

  return { passed, matchedKeywords, score };
}