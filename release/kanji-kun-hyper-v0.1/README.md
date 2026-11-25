# 幹事くんハイパァ v0.1

Chrome拡張（Manifest V3）。閲覧中のページ（Gmail 等）を解析し、飲み会の気配があれば条件に合う店候補をサイドパネルに表示します。

## 開発

```bash
npm install
npm run dev    # 開発用ビルド（ウォッチ）
npm run build  # 型チェック + 本番ビルド → dist/
npm test       # Vitest 単体テスト
```

## Chrome への読み込み

1. `chrome://extensions` を開く
2. **デベロッパーモード**をオン
3. **パッケージ化されていない拡張機能を読み込む** → `dist` フォルダを選択
4. ツールバーの拡張アイコンをクリックするとサイドパネルが開きます

## APIキーの取得（BYOK）

いずれも **オプション画面**に入力してください。コードにキーを埋め込まないでください。

| サービス | 取得先 |
|---------|--------|
| Gemini | [Google AI Studio](https://aistudio.google.com/apikey) で API キーを発行 |
| OpenAI | [OpenAI Platform](https://platform.openai.com/api-keys) |
| Anthropic | [Anthropic Console](https://console.anthropic.com/) |
| ホットペッパーグルメ | [リクルートWEBサービス](https://webservice.recruit.co.jp/) でキー発行 |

キー未設定時は **モックプロバイダ**に自動フォールバックし、サンプル本文から条件抽出・モック店候補まで全フローを確認できます。

## 一般サイトでの利用

`manifest.json` の `optional_host_permissions`（`https://*/*`, `http://*/*`）は、ユーザーが拡張のサイトアクセス権限を付与した場合に一般ページでもコンテンツスクリプトが動く想定です。Gmail と主要グルメサイトは既定の `host_permissions` に含まれています。

## プライバシー

- 解析時、ページ本文（引用・署名除去後・最大6,000字）が選択した LLM プロバイダの API に送信されます。
- APIキーは `chrome.storage.local` のみに保存され、同期されません。
- Gemini 無料枠では送信内容が製品改善に使われる場合があります。詳細はオプション画面の注意書きを参照してください。

## v0.1 の未検証事項

- 実 API キーを用いた本番通信
- 実 Chrome 環境でのエンドツーエンド動作

テストはモック・スタブのみで、実 API には接続しません。