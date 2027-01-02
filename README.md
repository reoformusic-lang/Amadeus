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

### OllamaローカルAIとして起動（推奨）

UI、ログイン、起動画面、メニュー、記憶、実績などの良いところはそのままに、AIだけをPC内のOllamaへ接続します。

1. [Ollama](https://ollama.com/download) をインストールする
2. モデルを取得する

```bash
ollama pull llama3.2
```

3. Windowsでは `start-local.bat` をダブルクリックする。または次を実行する。

```bash
npm run local
# http://127.0.0.1:9502/#/app
```

localhostで初回起動すると、プロバイダーは自動でOllama（`http://localhost:11434` / `llama3.2`）になり、ローカルLive2DとUI素材の読み込みも有効になります。素材がない場合はSVGアバターへ戻ります。モデルを変える場合はCONFIGのAPIタブで変更してください。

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

## ローカル素材について

`local-assets/` は `.gitignore` で除外されています。権利上再配布できない素材を手元で試す場合は、このフォルダに置き、GitHubへpushしないでください。GitHub Pages版は素材なしでもSVGアバターで動作します。

### 本家Live2D・UI素材をローカルAIへ組み込む

本家素材は同梱していません。PCで必要なフォルダだけ取得し、このプロジェクトの `local-assets/` へ置いてください。

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/dsuv-sg/RealAmadeus.git RealAmadeus-original
cd RealAmadeus-original
git sparse-checkout set assets/public/resources/live2d assets/public/resources/models/AmadeusKurisu5.0 assets/public/resources/images assets/public/static
```

配置例:

```text
local-assets/
  live2d/live2dcubismcore.min.js
  models/AmadeusKurisu5.0/reama5.0/Live2D紅莉栖forSDK5.0.model3.json
  images/
  static/
```

その後 `npm start` で起動し、CONFIGで「ローカルLive2Dモデルを使う」と「ローカルUI素材を使う」を有効にしてください。AIの感情タグはLive2D表情へ、発話中は口パクへ接続されます。素材が読み込めない場合はSVGアバターへ戻ります。
