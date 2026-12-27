# HTTP API

同梱 Node サーバーは、原作に近いパスでチャット API を提供します。`/amadeus` 配下へ配置した場合も同じ API を受け付けます。

## Health

```http
GET /healthz
```

`ok` を返します。

## Quota

```http
GET /app/api/chat/quota
```

```json
{
  "available": true,
  "used": 12,
  "max": 65000,
  "remaining": 64988
}
```

サーバー側 FreeAPI キーが未設定の場合、`available` は `false` になり、プロバイダー8は Demo 応答を返します。

## Chat

```http
POST /app/api/chat
Content-Type: application/json
```

```json
{
  "messages": [
    {"role": "system", "content": "..."},
    {"role": "user", "content": "こんにちは"}
  ],
  "provider": 8,
  "apiKey": "",
  "model": "demo",
  "webSearch": false,
  "vertexProject": "",
  "vertexLocation": "us-central1",
  "ollamaHost": "http://localhost:11434",
  "openaiCompatible": false,
  "openaiBaseUrl": ""
}
```

成功時:

```json
{"response": "[SMILE] こんにちは。"}
```

## Streaming chat

```http
POST /app/api/chat/stream
Content-Type: application/json
```

SSE 形式で返します。

```text
data: {"type":"token","token":"[SMILE] "}

data: {"type":"token","token":"こんにちは。"}

data: {"type":"complete","fullResponse":"[SMILE] こんにちは。"}
```

エラー時:

```text
data: {"type":"error","error":"..."}
```

## Provider IDs

| ID | Provider |
| ---: | --- |
| 0 | OpenAI / OpenAI-compatible |
| 1 | Google Gemini |
| 2 | Anthropic Claude |
| 3 | Groq |
| 4 | Vertex AI |
| 5 | Ollama |
| 6 | OpenRouter |
| 8 | FreeAPI / Demo |
