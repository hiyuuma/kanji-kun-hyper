import { ANALYSIS_JSON_SCHEMA } from '../schema';

export function buildSystemPrompt(): string {
  return `あなたはメールやWebページの本文から飲み会・宴会の予定情報を抽出するアシスタントです。
指定されたJSONスキーマに厳密に従い、JSONオブジェクトのみを返してください。説明文やマークダウンは含めないでください。
飲み会の気配がなければ isNomikai を false にし、confidence は低めに設定してください。
日本語の日時・場所・人数・予算・ジャンル・飲み放題・個室・行事種別を可能な限り抽出してください。

JSONスキーマ（参考）:
${JSON.stringify(ANALYSIS_JSON_SCHEMA, null, 0)}`;
}

export function buildUserContent(input: {
  text: string;
  imageUrls: string[];
  pageTitle: string;
  pageUrl: string;
}): string {
  const imageLines =
    input.imageUrls.length > 0
      ? `\n画像情報:\n${input.imageUrls.map((u, i) => `- 画像${i + 1}: ${u}`).join('\n')}`
      : '';
  return `ページタイトル: ${input.pageTitle}
ページURL: ${input.pageUrl}
${imageLines}

本文:
${input.text}`;
}