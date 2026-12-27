# Real Amadeus Recreation

`dsuv-sg/RealAmadeus` を調査し、画面遷移・対話体験・主要機能を再構成した非営利のファンメイド再現プロジェクトです。

原作 V2 は Rust / Leptos (WASM) / axum / Tauri 2 / Live2D で構成されています。この再現版は、GitHub Pages などの静的ホスティングでもそのまま動くよう、依存パッケージなしの HTML / CSS / JavaScript と、任意の Node.js サーバーで実装しています。原作のソースコード、Live2D モデル、画像、フォント、音声などの権利物アセットはコピーしていません。

## 起動

### 静的ホスティング / ローカルファイル

リポジトリのルートを静的ホスティングへ配置し、`index.html` を開いてください。初期プロバイダーは API キー不要の Demo です。

ブラウザの制限を避けるため、ローカルでは簡易サーバー経由を推奨します。

```bash
npm start
# http://127.0.0.1:9502/
```

Node.js 18 以上が必要です。`npm install` は不要です。

### ログイン

- USER ID: `Salieri`
- PASSWORD: `MakiseKurisu`

どちらか一方が一致すれば起動します。CONFIG でログイン画面と起動画面を省略できます。

## 実装済み機能

- ランディング、ドキュメント、ダウンロード、変更履歴ページ
- ログイン、起動ログ、チャット画面
- 11種類の感情タグ、表情・瞬き・視線追跡・口パク・待機睡眠を持つ SVG アバター
- タイプライター表示、文ごとのページ送り、オートモード、キャンセル
- Tab / 右クリックメニュー、WASD・矢印キー、F3、F11、Ctrl+C
- BACKLOG、CONFIG、STATUS、CHANGE LOG、HELP、実績28種
- 10問科学クイズの MINI GAME
- 会話の JSON 書き出し・読み込み
- 名前・事実・出来事の長期記憶、会話要約、ローカル語彙 RAG
- ブラウザ TTS / STT
- Demo、OpenAI、OpenAI互換、Gemini、Claude、Groq、Vertex AI、Ollama、OpenRouter
- SSE ストリーミングと、静的ホスティング時のブラウザ直接接続フォールバック
- モバイルレイアウト、PWA マニフェスト、Service Worker
- カスタムアバター画像 URL

## AI プロバイダー

CONFIG の API タブでプロバイダー、モデル、API キーを設定します。キーはブラウザの `localStorage` に保存されます。共有端末では使わないでください。

同梱サーバーを使う場合、ブラウザから `app/api/chat` / `app/api/chat/stream` へ送信し、サーバーが各プロバイダーへ中継します。静的ホスティングでは、可能なプロバイダーへブラウザから直接接続します。CORS やネットワーク条件により直接接続できない場合は同梱サーバーを使ってください。

Vertex AI は API キーまたは OAuth アクセストークン、Project ID、Location を使います。サービスアカウント JSON の秘密鍵をブラウザへ入れる設計にはしていません。

### FreeAPI / Demo

サーバー環境変数に `AI_STUDIO_API_KEY` または `GEMINI_API_KEY` を設定すると、プロバイダー8がサーバー側キーで Gemini を呼びます。未設定時はローカル Demo 応答になります。

```bash
AI_STUDIO_API_KEY=... npm start
```

主な環境変数は [`.env.example`](.env.example) を参照してください。公開サーバーで Ollama などのプライベート接続先を中継する場合は、SSRF リスクを理解したうえで `ALLOW_PRIVATE_UPSTREAM=1` を設定してください。

## 開発

```bash
npm run check
```

調査内容と原作との差異は [`docs/RESEARCH.md`](docs/RESEARCH.md)、HTTP API は [`docs/API.md`](docs/API.md) にまとめています。

## ライセンスと権利表示

この再現版は、原作プロジェクトへのクレジット表示と非営利条件を前提に CC BY-NC 4.0 で公開します。詳細は [`LICENSE`](LICENSE) と [`NOTICE.md`](NOTICE.md) を参照してください。

- Original project: [dsuv-sg/RealAmadeus](https://github.com/dsuv-sg/RealAmadeus) by DSUV / Elvelt
- This is a fan-made derivative work related to Steins;Gate 0.
- Live2D Cubism Core、Live2D モデル、原作画像・フォント等は含まれていません。
- 商用利用はできません。
