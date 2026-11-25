# 幹事くんハイパァ — 計画書 v0.1（2026-11-16 ユーザー承認済み）

## 概要
Chrome拡張（Manifest V3）。閲覧中ページを外部LLMで解釈し、飲み会の気配があれば条件に合う店候補を数店ピックアップしてサイドパネルに表示する。

## 確定事項
- 解釈は外部LLM前提。**プロバイダ切替式**：共通インターフェース＋アダプタ（Gemini / OpenAI / Anthropic）。既定は Gemini。
  - Gemini 既定モデル: `gemini-3.5-flash-lite`（無料枠あり、公式料金 有料時 $0.30/$2.50 per 1M）。切替候補に `gemini-3.8-flash`。
  - OpenAI 既定モデル候補: `gpt-5.4-nano`。Anthropic 既定モデル候補: Haiku 5.5 系。いずれも BYOK。
- APIキーは BYOK：ユーザーが各社で発行し、拡張の options 画面で入力。`chrome.storage.local` にのみ保存（sync しない、コード埋め込み禁止）。
- 店検索：ホットペッパーグルメAPI（キーがあれば実検索）＋モックデータの二段構え。キー未設定時はモックで全フローが動くこと。
- Web Store 公開は v0.1 の範囲外（別判断）。納品は読み込み用フォルダ＋zip。

## 動作フロー
1. content script がページ本文（引用・署名を除き最大 6,000 字目安）と画像情報（URL/alt、最大3枚）を抽出。
2. ローカルの軽い事前判定（飲み会キーワード等）を通った場合のみ、サイドパネルに「解析する」ボタンを提示。自動解析は設定で opt-in。
3. service worker が選択中プロバイダのAPIへ構造化出力リクエスト。出力は固定JSONスキーマ：
   `{ isNomikai, confidence, dateText, timeText, area, station, partySize, budgetPerPerson, genres[], wantsNomihodai, wantsPrivateRoom, occasion, reason }`
4. ローカルでスキーマ検証（失敗時は1回リトライ）。isNomikai かつ confidence が閾値以上ならバッジ表示。
5. 条件JSONで店検索（ホットペッパー or モック）し、候補3〜5店をサイドパネルに表示（店名・写真・ジャンル・予算・飲み放題/個室・最寄駅・予約リンク）。
6. 同一ページの再解析は content hash でキャッシュしAPI無駄打ちを防ぐ。

## プライバシー設計（必須）
- ページ本文は選択したLLMプロバイダにのみ送信される旨を options とパネルに明記。
- Gemini無料枠では入力が製品改善に使われ得る旨を設定画面に注意書き。
- 送信テキストは切り詰め＋引用/署名除去を実装側で行う。

## 技術構成
- Vite + TypeScript、Manifest V3。chrome-extensions スキルの Mandatory Rules 厳守：
  side panel は action クリックで開く導線必須、SWに状態を持たず storage 利用、async/await、tabs権限、host_permissions は対象ドメインに限定（mail.google.com、グルメサイト、LLM各社エンドポイント、ホットペッパーAPIドメイン）、アイコンは実ファイルを作るか省略。
- 対象ページ：Gmail（mail.google.com のメール表示）＋一般ページ（グルメサイト含む汎用抽出）。

## 担当
- 設計・スキーマ・最終検収：Muse（司令塔）＋必要に応じ Claude Code
- 主実装：Cursor Composer（単一レーン集中）
- テスト：モックLLMレスポンスでの単体テスト（スキーマ検証・事前判定・店検索フィルタ）＋ manifest 検証。実APIコールはキー未投入のためモックで代替し、その旨を納品時に明記。

## v0.1 完了条件
- [ ] `npm run build` が通り dist/ がそのまま「パッケージ化されていない拡張機能」として読み込める
- [ ] 単体テストが全て通る
- [ ] モックモードで「Gmail風サンプルページ → 解析 → 候補表示」のフローが再現できるテスト/デモがある
- [ ] README（導入手順・APIキー取得手順・プライバシー注意）付き zip 納品
