# RealAmadeus 調査メモと再現方針

調査対象: <https://github.com/dsuv-sg/RealAmadeus>  
確認したコミット: `45d88ca8920cb356c5563a63668a4f13115c1e5e`  
原作バージョン: RealAmadeus V2.0.0R

## 原作の構成

原作は Steins;Gate 0 のアマデウスを再現する非営利の二次創作プロジェクトです。V1 の Next.js 版を Rust で全面書き換えし、1つのコードベースから Web、Windows、macOS、Linux 版を生成します。

| 領域 | 原作 V2 |
| --- | --- |
| UI | Leptos 0.8 CSR / WebAssembly |
| Web サーバー | axum |
| デスクトップ | Tauri 2 |
| キャラクター | Live2D Cubism Core + Rust 実装の Cubism Framework 相当処理 / WebGL |
| AI | OpenAI、Gemini、Claude、Groq、Vertex AI、Ollama、OpenRouter、FreeAPI |
| 記憶 | ユーザー事実、エピソード、要約、文脈記憶、RAG |
| 音声 | 外部 TTS / STT サーバー中継 |
| サイト | ランディング、ダウンロード、変更履歴、ドキュメント |
| ライセンス | CC BY-NC 4.0。ただし Live2D Core と同梱 Live2D 素材は対象外 |

原作リポジトリには、V1 との互換性を検証するための詳細な仕様書と604項目のパリティチェックリストが含まれています。画面はログイン、起動、チャットを中心に、BACKLOG、CONFIG、STATUS、CHANGE LOG、HELP、実績、ミニゲーム、ログアウト・シャットダウン確認を持ちます。

## 観測した主要仕様

- ログインは `Salieri` または `MakiseKurisu` の一致で成功する。
- デスクトップは1920×1080ステージを縮小表示し、メニュー表示時にシステム画面が縮小・移動する。
- モバイルは900px以下、または粗いポインターで1200px以下を基準に別レイアウトになる。
- 会話は感情タグ、タイプライター、文単位のページ送り、オートモード、待機睡眠を持つ。
- 感情は NORMAL、SMILE、ANGRY、SAD、SURPRISED、BLUSH、WINK、DISGUST、SMUG、THINKING、PANIC の11種。
- LLM 応答内の `[SAVE_FACT: ...]` / `[SAVE_EVENT: ...]` で長期記憶を更新する。
- 設定、記憶、実績は `Config_*`、`RealAmadeus.Memory`、`amadeus_achievements` などの localStorage キーへ保存される。
- 実績は28種、ミニゲームは10問クイズ。
- Web API は `{base}/app/api/chat` と `{base}/app/api/chat/stream` を中心とし、SSE は token / complete / error イベントを使う。
- FreeAPI はサーバー側の秘密情報を使い、全体リクエスト上限とクォータ表示を持つ。
- TTS、STT、RAG は外部サーバー URL を設定して中継する設計。
- 表示・会話言語は13言語に対応する。

## この再現版の方針

原作コードや権利物アセットをコピーせず、公開仕様と画面体験をもとにクリーンルームで再実装しました。

- 静的ホスティングでも動く依存なし Web アプリにした。
- Live2D モデルは同梱せず、感情・視線・口パクを持つオリジナル SVG アバターへ置換した。
- カスタム画像 URL でアバターを差し替え可能にした。
- Demo モードを追加し、API キーなしでも会話・記憶・実績・ミニゲームを試せるようにした。
- 同梱 Node サーバーで原作に近い `/app/api/chat`、`/app/api/chat/stream`、quota、healthz を提供した。
- TTS / STT は外部専用サーバーではなくブラウザ標準 API を使った。
- RAG は外部埋め込みサーバーではなく、端末内記憶に対する語彙検索にした。
- UI 文言は日本語を中心とし、サイトページは日本語 / 英語、会話言語は13言語から選択できる。

## 主な差異

| 項目 | 原作 | 再現版 |
| --- | --- | --- |
| 実装 | Rust / WASM / Tauri | HTML / CSS / JavaScript / Node |
| キャラクター | Live2D 紅莉栖モデル | オリジナル SVG アバター / 任意画像 |
| デスクトップ配布 | Windows / macOS / Linux インストーラー | Web / PWA / セルフホスト |
| FreeAPI | 専用サーバーと Vertex フォールバック | サーバー Gemini キー、未設定時は Demo |
| Vertex 認証 | サービスアカウント、gcloud、複数リージョン | API キー / OAuth トークン |
| TTS / STT | 専用サーバー中継 | ブラウザ SpeechSynthesis / SpeechRecognition |
| RAG | 埋め込みベクトルと外部サーバー | ローカル語彙検索 |
| 起動画面 | デスクトップ約22秒 | 短縮し、SKIP 可能 |
| 多言語 UI | アプリ13言語 | サイト日英、会話13言語 |

完全なバイナリ互換や Live2D モデルの再配布は目的にしていません。原作の体験を、権利物を含まない形でブラウザ上に再構成することが目的です。
