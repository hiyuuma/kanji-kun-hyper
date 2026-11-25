# 実装タスク: Chrome拡張「幹事くんハイパァ」v0.1

あなたはこのディレクトリ（~/workspace/kanji-kun-hyper）に、Chrome拡張機能（Manifest V3）を新規実装します。仕様は docs/PLAN.md に確定済みです（まず読んでください）。以下の指示は自己完結です。途中で質問せず、最後まで実装し、`npm run build` と `npm test` が両方成功する状態で完了してください。エラーが出たら自分で修正して再実行してください。

## プロダクト概要
閲覧中ページ（Gmail等）を外部LLMで解釈し、飲み会の気配があれば条件に合う店候補をサイドパネルに表示する拡張。

## 技術構成
- Vite + TypeScript + @crxjs/vite-plugin（v2系。Viteは互換のあるバージョンを選ぶこと）。@crxjs が使えない場合は Vite の multi-entry（rollupOptions.input）で代替してよいが、最終的に dist/ がそのまま拡張として読み込めること。
- テスト: vitest（node環境）
- 型: @types/chrome
- package.json scripts: `dev`, `build`（tsc --noEmit && vite build）, `test`（vitest run）

## Manifest V3 必須ルール（厳守。これを破ると動かない）
- manifest_version: 3 のみ。V2 API禁止（browserAction、tabs.executeScript等）。
- アイコンは manifest に一切書かない（省略する。存在しないファイル参照は禁止）。
- `"action": { "default_title": "幹事くんハイパァ" }` を入れる（chrome.action API使用のため）。default_popup は付けない。
- Side Panel の開く導線必須: service worker で `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` を呼ぶ（プロパティ名は openPanelOnActionClick。「Icon」付きは禁止）。加えて `chrome.action.onClicked` でも `chrome.sidePanel.open({ windowId: tab.windowId })` を試みる。
- Service worker に状態をグローバル変数で保持しない。状態は chrome.storage.local / chrome.storage.session を使う。
- 全コード async/await（.then() チェーン禁止）。runtime.onMessage で非同期応答する場合は `return true` する。
- HTML にインラインスクリプト・インラインイベントハンドラ禁止。外部ファイル参照のみ。
- eval / new Function 禁止。
- host_permissions は必要ドメインに限定:
  - "https://mail.google.com/*"
  - "https://generativelanguage.googleapis.com/*"（Gemini）
  - "https://api.openai.com/*"
  - "https://api.anthropic.com/*"
  - "https://webservice.recruit.co.jp/*"（ホットペッパーAPI）
  - グルメサイト: "https://tabelog.com/*", "https://*.gnavi.co.jp/*", "https://www.hotpepper.jp/*", "https://retty.me/*"
- optional_host_permissions: ["https://*/*", "http://*/*"]（一般サイト対応はユーザーが options で有効化する想定。READMEに明記）
- permissions: ["storage", "tabs", "sidePanel", "scripting"]
- content_scripts: mail.google.com 用とグルメサイト用に同じ content スクリプトを登録（matches は上記ドメイン）。

## ディレクトリ構成（目安）
- manifest.json（プロジェクトルート。@crxjs が読む）
- src/background/service-worker.ts
- src/content/content.ts
- src/sidepanel/index.html, main.ts, style.css
- src/options/index.html, main.ts, style.css
- src/lib/ 配下に純粋ロジック（chrome APIに依存しないものは依存させない）
- tests/ または src/**/*.test.ts に vitest テスト
- README.md

## 実装する機能

### 1. 型とスキーマ（src/lib/types.ts, src/lib/schema.ts）
解析結果の型 NomikaiAnalysis:
```ts
{
  isNomikai: boolean;
  confidence: number; // 0..1
  dateText: string | null;
  timeText: string | null;
  area: string | null;
  station: string | null;
  partySize: number | null;
  budgetPerPerson: number | null; // 円
  genres: string[];
  wantsNomihodai: boolean;
  wantsPrivateRoom: boolean;
  occasion: string | null; // 歓迎会/送別会/打ち上げ/懇親会 等
  reason: string;
}
```
- `ANALYSIS_JSON_SCHEMA`: 上記を表す JSON Schema 定数（プロバイダへの構造化出力指定に使う）。
- `validateAnalysis(raw: unknown)`: 型チェックして `{ ok: true, value } | { ok: false, errors: string[] }` を返す。confidence の範囲チェック、genres は文字列配列に正規化、欠けた任意項目は null/false/[] に補完。isNomikai・confidence・reason が不正なら ok:false。

### 2. テキスト整形（src/lib/extract.ts）
- `cleanPageText(raw: string): string` — 引用行（`>` 始まり、 「On ... wrote:」等の返信ヘッダ）、署名（`-- ` 以降、よろしくお願いします等の定型署名ブロックは簡易対応で可）を除去し、空白を正規化して最大 6,000 字に切り詰める。
- `contentHash(text: string): string` — 簡易ハッシュ（FNV-1a等でよい）。キャッシュキー用。

### 3. 事前判定（src/lib/prefilter.ts）
- `prefilter(text: string): { passed: boolean; matchedKeywords: string[]; score: number }`
- 飲み会キーワード（飲み会, 懇親会, 歓迎会, 送別会, 打ち上げ, 忘年会, 新年会, 暑気払い, 納涼, 宴会, 乾杯, 居酒屋, 焼肉, 飲み放題 等）と、日時・場所らしき表現の有無でスコアリング。キーワード2つ以上で passed を目安に、テストで調整可能に。

### 4. LLMプロバイダ抽象（src/lib/providers/）
インターフェース:
```ts
export interface AnalyzeInput { text: string; imageUrls: string[]; pageTitle: string; pageUrl: string; }
export interface LLMProvider { id: string; analyze(input: AnalyzeInput, apiKey: string, model: string): Promise<unknown>; }
```
analyze は「パース済みJSON（unknown）」を返し、検証は呼び出し側（schema.ts）が行う。fetch は引数で差し替え可能にする（テスト用に global fetch をスタブできる形でよい。デフォルトは globalThis.fetch）。

プロンプト（共通）: ページ本文から飲み会の条件を抽出し、指定JSONスキーマに厳密に従うJSONのみを返すよう指示。日本語。

- gemini.ts: POST `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`、ヘッダ `x-goog-api-key: {apiKey}`、`generationConfig: { responseMimeType: "application/json", responseSchema: ANALYSIS_JSON_SCHEMA }`。レスポンス `candidates[0].content.parts[].text` を JSON.parse。画像は v0.1 では URLとaltをテキストとしてプロンプトに含める（バイナリ添付はしない）。
- openai.ts: POST `https://api.openai.com/v1/chat/completions`、`Authorization: Bearer {apiKey}`、`response_format: { type: "json_schema", json_schema: { name: "nomikai_analysis", strict: true, schema: ANALYSIS_JSON_SCHEMA } }`。`choices[0].message.content` を JSON.parse。
- anthropic.ts: POST `https://api.anthropic.com/v1/messages`、ヘッダ `x-api-key`, `anthropic-version: 2023-06-01`, `anthropic-dangerous-direct-browser-access: true`。強制ツール使用（tool_choice でスキーマを input_schema とするツールを1つ定義）か、JSONのみ返すプロンプト＋抽出で実装。`content[]` から tool_use の input か text を取り JSON として返す。
- mock.ts: ネットワークを使わない決定的モック。本文のキーワードから簡易判定する: 「焼肉」→ genres:["焼肉"]、「三宮」→ area/station 抽出、日時表現（例: 12月20日、19時）の簡易正規表現抽出、人数（○名/○人）、予算（○円）も可能な範囲で。飲み会キーワードが無ければ isNomikai:false を返す。テストとモックモード（キー未設定時の既定動作）の両方で使う。
- index.ts: `createProvider(providerId)` ファクトリ。providerId は 'gemini' | 'openai' | 'anthropic' | 'mock'。

既定モデル定数: gemini: `gemini-3.5-flash-lite`（候補: gemini-3.8-flash）、openai: `gpt-5.4-nano`、anthropic: `claude-haiku-5-5`（Haiku 5.5系を表すモデルID文字列として定数化し、options で変更可能にする）。

### 5. 解析オーケストレーション（src/lib/analyze.ts）
- `analyzePage(input, settings, deps)`: 事前判定 → （passedでなければその旨を返す）→ キャッシュ確認（deps.cache: Map状の get/set 抽象。キーは contentHash）→ プロバイダ呼び出し → validateAnalysis。検証失敗時はプロバイダ呼び出しを1回だけリトライ。それでも失敗ならエラー結果を返す。
- 結果型: `{ status: 'ok', analysis, shops? } | { status: 'skipped', reason } | { status: 'error', message }` のような判別共用体にする（詳細は実装に委ねるがテスト可能な形に）。

### 6. 店検索（src/lib/shops/）
- Shop 型: `{ id, name, genre, area, station, budgetText, budgetAvg: number|null, nomihodai: boolean, privateRoom: boolean, photoUrl: string, url: string, catchCopy: string }`
- mock-data.ts: モック店を8店以上（神戸・三宮中心に、焼肉/居酒屋/イタリアン/海鮮等、飲み放題・個室・予算をばらけさせる）。写真URLは https://example.com/ 配下のプレースホルダでよい（実在URLをでっち上げない）。
- filter.ts: `filterShops(analysis, shops, limit=5): Shop[]` — ジャンル一致、エリア/駅一致、飲み放題/個室希望、予算近さ でスコアリングし上位を返す。isNomikai でない場合は空配列。
- hotpepper.ts: `buildHotpepperUrl(params, apiKey)`（https://webservice.recruit.co.jp/hotpepper/gourmet/v1/?key=..&format=json&count=..&keyword/genre/large_area 等、条件から組み立て）と `parseHotpepperResponse(json): Shop[]`（results.shop[] を Shop に変換: name, genre.name, station_name, budget.average の数値化、drink_course（飲み放題）有無、private_room 有無、photo.pc.l、urls.pc）。実APIコールはテストではモックfetch/フィクスチャで行い、実キーでの通信は実装コードに含めるが実行しない。

### 7. 設定（src/lib/settings.ts）
Settings 型: `{ provider, model, apiKeys: { gemini?, openai?, anthropic? }, hotpepperApiKey?, autoAnalyze: boolean, confidenceThreshold: number }`、DEFAULT_SETTINGS（provider:'gemini', model:'gemini-3.5-flash-lite', autoAnalyze:false, confidenceThreshold:0.6）。chrome.storage.local への load/save 関数（chrome が無い環境ではメモリにフォールバック）。

### 8. Service Worker（src/background/service-worker.ts）
- setPanelBehavior（openPanelOnActionClick: true）＋ action.onClicked で sidePanel.open。
- content script からのメッセージ（ページ抽出結果＋事前判定結果）を受け、chrome.storage.session に tabId キーで保存。
- サイドパネルからの `ANALYZE` メッセージで: 設定ロード → analyzePage 実行（キャッシュは storage.session）→ isNomikai かつ confidence >= threshold なら `chrome.action.setBadgeText({ text: '🍺', tabId })`（絵文字が不適切なら '!' 等でも可。バッジはテキストのみ）→ 結果を返却。onMessage は return true。
- 状態をモジュール変数に残さない。

### 9. Content Script（src/content/content.ts）
- ページ読み込み後（とメッセージ要求時）に本文抽出: Gmail はメール本文要素（.a3s 等）を優先、無ければ document.body.innerText。一般ページも body テキスト。cleanPageText を適用。
- 画像: img 要素から src/alt を最大3枚（小さすぎるアイコン類は除外: naturalWidth>=200 目安）。
- 抽出結果 `{ url, title, text, images: [{src, alt}] }` を service worker へ送信。サイドパネルからの `GET_PAGE_CONTENT` メッセージにも応答する。
- DOM走査でメインスレッドを塞がない（大量処理はしない、requestAnimationFrame のバッチは不要な範囲で簡潔に）。

### 10. Side Panel UI（src/sidepanel/）
- 現在タブのページ情報を表示（タイトル/URL、事前判定の結果とマッチキーワード）。
- 「解析する」ボタン（事前判定 passed の時のみ有効。passed でない場合は理由を表示）。
- 設定で autoAnalyze が ON で事前判定 passed なら自動で解析実行。
- 解析後: 条件サマリ（日時・エリア・人数・予算・ジャンル・飲み放題/個室・確信度）を表示し、店候補リスト（写真、店名、ジャンル、予算、駅、飲み放題/個室バッジ、予約リンク＝Shop.url を新規タブで開く）を表示。
- APIキー未設定＆モックでない場合は「モックモードで動作中」またはキー設定への案内を表示（モックプロバイダに自動フォールバックし、その旨を明示）。
- 設定を開くボタン（chrome.runtime.openOptionsPage()）。
- プライバシー注記（短文）: 「解析時にページ本文が選択中のLLMプロバイダへ送信されます」。
- スタイルは素のCSSで見やすく（ダークすぎない、読みやすいリストUI）。インラインスクリプト禁止、main.ts をモジュールとして読み込む。

### 11. Options UI（src/options/）
- プロバイダ選択（gemini/openai/anthropic/mock ラジオ or セレクト）。選択に応じてモデル入力欄の既定値を切替（gemini の候補 gemini-3.5-flash-lite / gemini-3.8-flash を datalist かセレクトで提示）。
- APIキー入力（プロバイダごと、type=password）。ホットペッパーAPIキー入力（任意）。
- 自動解析 opt-in チェックボックス。確信度しきい値（数値 or スライダ、既定0.6）。
- 保存ボタン → chrome.storage.local に保存し「保存しました」表示。
- プライバシー注意書き（必須文言の趣旨を含める）:
  - ページ本文（最大6,000字に切り詰め、引用・署名を除去したもの）が、選択したLLMプロバイダのAPIへ送信されること。
  - APIキーはこのブラウザの chrome.storage.local にのみ保存され、同期されないこと。
  - Gemini の無料枠では、送信した内容が Google の製品改善に使われる場合があること。有料枠では使われないこと。気になる場合は有料キーか他プロバイダを使うこと。

### 12. 単体テスト（vitest）— 最低限これらを通すこと
- prefilter: 飲み会メール文で passed、通常の業務メールで not passed。
- extract: 引用・署名除去、6,000字切り詰め。
- schema: 正常JSONで ok、不正（confidence範囲外、型違い）で not ok、任意項目欠落の補完。
- mock フロー（最重要）: サンプルGmail本文（例: 「忘年会のお知らせ」三宮で12月20日19時から、8名、予算5,000円、焼肉が食べたい、飲み放題希望）→ MockProvider → validateAnalysis → isNomikai true・genres に焼肉・station 三宮 等が取れる → filterShops で焼肉・飲み放題の店が上位に来る。飲み会でないサンプルでは isNomikai false で店が空。
- hotpepper: URL組み立て（key と format=json と条件パラメータを含む）、フィクスチャJSONのパース（飲み放題/個室/予算の変換）。
- providers: fetch をスタブし、gemini/openai/anthropic それぞれのリクエスト先URL・ヘッダ・ボディ形式と、レスポンスからのJSON抽出を検証（実通信は絶対にしない）。

### 13. README.md（日本語）
- 概要、開発・ビルド手順（npm install / npm run build / npm test）、Chrome への読み込み手順（chrome://extensions → デベロッパーモード → 「パッケージ化されていない拡張機能を読み込む」で dist を選択）。
- APIキーの取得手順: Gemini（Google AI Studio で発行）、OpenAI、Anthropic、ホットペッパー（リクルートWEBサービスで発行）の各手順を簡潔に。キーは options 画面に入力すること、コードに埋め込まないこと。
- モックモードの説明（キー未設定でも全フロー確認可能）。
- プライバシー注意（options と同じ趣旨）。
- 一般サイトで使うには optional host 権限の許可が必要な旨。
- v0.1 の未検証事項: 実APIキーでの通信、実Chromeでの動作は今後確認。

## 禁止事項
- 実在のAPIキーを書かない・使わない。実APIへの通信を実行しない（テストは必ずスタブ/モック）。
- Web Store 公開、送信、課金に関する操作は一切しない。
- 既存の docs/PLAN.md, docs/LEDGER.md は変更しない。

## 完了条件
1. `npm install` 成功
2. `npm run build` 成功し、dist/manifest.json が Manifest V3 で、参照ファイル（service worker, content script, sidepanel, options の各ファイル）が dist 内に実在する
3. `npm test` 全通過
4. 最後に、作成ファイル一覧と build/test の結果を簡潔に報告して終了する
