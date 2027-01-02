export const VERSION = "1.0.0-recreation";
export const EMOTIONS = [
  "NORMAL", "SMILE", "ANGRY", "SAD", "SURPRISED", "BLUSH",
  "WINK", "DISGUST", "SMUG", "THINKING", "PANIC"
];

export const LANGUAGES = [
  { code: "ja", label: "日本語", speech: "ja-JP" },
  { code: "en", label: "English", speech: "en-US" },
  { code: "zh", label: "中文", speech: "zh-CN" },
  { code: "ko", label: "한국어", speech: "ko-KR" },
  { code: "es", label: "Español", speech: "es-ES" },
  { code: "fr", label: "Français", speech: "fr-FR" },
  { code: "de", label: "Deutsch", speech: "de-DE" },
  { code: "pt", label: "Português", speech: "pt-BR" },
  { code: "ru", label: "Русский", speech: "ru-RU" },
  { code: "uk", label: "Українська", speech: "uk-UA" },
  { code: "ar", label: "العربية", speech: "ar-SA" },
  { code: "he", label: "עברית", speech: "he-IL" },
  { code: "tr", label: "Türkçe", speech: "tr-TR" }
];

export const PROVIDERS = [
  { id: 0, name: "OpenAI", shortName: "OpenAI", defaultModel: "gpt-4o-mini", needsKey: true, streaming: true },
  { id: 1, name: "Google Gemini", shortName: "Gemini", defaultModel: "gemini-2.5-flash", needsKey: true, streaming: true },
  { id: 2, name: "Anthropic Claude", shortName: "Claude", defaultModel: "claude-sonnet-4-5", needsKey: true, streaming: false },
  { id: 3, name: "Groq", shortName: "Groq", defaultModel: "llama-3.3-70b-versatile", needsKey: true, streaming: true },
  { id: 4, name: "Vertex AI", shortName: "Vertex AI", defaultModel: "gemini-2.5-flash", needsKey: true, streaming: true },
  { id: 5, name: "Ollama", shortName: "Ollama", defaultModel: "llama3.2", needsKey: false, streaming: true },
  { id: 6, name: "OpenRouter", shortName: "OpenRouter", defaultModel: "openai/gpt-4o-mini", needsKey: true, streaming: true },
  { id: 8, name: "FreeAPI / Demo", shortName: "FreeAPI", defaultModel: "demo", needsKey: false, streaming: true }
];

export const DEFAULT_SETTINGS = Object.freeze({
  Config_SkipLoading: "0",
  Config_SkipLogin: "0",
  Config_RightClickMenu: "1",
  Config_EyeTracking: "1",
  Config_DesktopNotifications: "1",
  Config_LightweightMode: "0",
  Config_TextSpeed: "1",
  Config_AutoMode: "0",
  Config_AutoSpeed: "3",
  Config_MasterVol: "1",
  Config_BGMVol: "0.8",
  Config_SEVol: "1",
  Config_VoiceVol: "1",
  Config_ScreenMode: "1",
  Config_Resolution: "0",
  Config_ApiProvider: "8",
  Config_ApiKey: "",
  Config_ModelName: "",
  Config_Language: "0",
  Config_ChatLanguage: "0",
  Config_WebSearch: "0",
  Config_VertexProject: "",
  Config_VertexLocation: "us-central1",
  Config_OllamaHost: "http://localhost:11434",
  Config_OpenAICompatible: "0",
  Config_OpenAIBaseUrl: "",
  Config_Experimental_TTS_Enabled: "0",
  Config_Experimental_TTS_Speaker: "browser",
  Config_Experimental_TTS_ServerUrl: "http://localhost:5100",
  Config_Experimental_STT_Enabled: "1",
  Config_Experimental_STT_Provider: "browser",
  Config_Experimental_STT_ServerUrl: "http://localhost:5101",
  Config_Experimental_STT_Language: "ja",
  Config_Experimental_RAG_Enabled: "1",
  Config_Experimental_RAG_TopK: "5",
  Config_Experimental_RAG_Threshold: "0.18",
  Config_Experimental_RAG_ServerUrl: "http://localhost:5102",
  Config_AvatarImageUrl: "",
  Config_Live2DEnabled: "0",
  Config_Live2DCorePath: "local-assets/live2d/live2dcubismcore.min.js",
  Config_Live2DModelPath: "local-assets/models/AmadeusKurisu5.0/reama5.0/Live2D紅莉栖forSDK5.0.model3.json",
  Config_LocalUiEnabled: "0",
  Config_LocalUiBasePath: "local-assets/images",
  Config_TtsRate: "1",
  Config_TtsPitch: "1.08"
});

export function providerById(id) {
  return PROVIDERS.find((provider) => provider.id === Number(id)) || PROVIDERS.at(-1);
}

export function parseEmotion(text = "") {
  const match = String(text).match(/\[\s*(NORMAL|SMILE|ANGRY|SAD|SURPRISED|BLUSH|WINK|DISGUST|SMUG|THINKING|PANIC)\s*\]/i);
  return match ? match[1].toUpperCase() : "NORMAL";
}

export function stripThinkBlocks(text = "") {
  return String(text).replace(/<think>[\s\S]*?<\/think>/gi, "");
}

export function stripEmotionTags(text = "") {
  return stripThinkBlocks(text)
    .replace(/\[\s*(?:NORMAL|SMILE|ANGRY|SAD|SURPRISED|BLUSH|WINK|DISGUST|SMUG|THINKING|PANIC)\s*\]/gi, "")
    .trim();
}

function findCommandEnd(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "[" || char === "{") depth += 1;
    else if (char === "]" || char === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function commandPayload(raw, kind) {
  const value = raw.trim();
  try {
    const parsed = JSON.parse(value);
    if (typeof parsed === "string") return { text: parsed, tags: [] };
    if (parsed && typeof parsed === "object") {
      const fields = kind === "fact" ? ["content", "fact", "text"] : ["summary", "content", "text"];
      const text = fields.map((field) => parsed[field]).find((field) => typeof field === "string") || value;
      const tags = Array.isArray(parsed.tags)
        ? parsed.tags.filter((tag) => typeof tag === "string")
        : typeof parsed.tags === "string"
          ? parsed.tags.split(/[,|、]/).map((tag) => tag.trim()).filter(Boolean)
          : [];
      return { text, tags };
    }
  } catch {
    // Plain-text payloads are intentionally accepted.
  }
  return { text: value, tags: [] };
}

export function extractMemoryCommands(input = "") {
  let text = String(input);
  const facts = [];
  const events = [];
  for (const [marker, kind, bucket] of [
    ["[SAVE_FACT:", "fact", facts],
    ["[SAVE_EVENT:", "event", events]
  ]) {
    let cursor = 0;
    while (cursor < text.length) {
      const start = text.indexOf(marker, cursor);
      if (start < 0) break;
      const end = findCommandEnd(text, start);
      if (end < 0) break;
      const payload = commandPayload(text.slice(start + marker.length, end), kind);
      if (payload.text) bucket.push(payload);
      text = `${text.slice(0, start)}${text.slice(end + 1)}`;
      cursor = start;
    }
  }
  return {
    text: text.replace(/\n{3,}/g, "\n\n").trim(),
    facts,
    events
  };
}

export function cleanAssistantText(input = "") {
  const withoutThink = stripThinkBlocks(input);
  const emotion = parseEmotion(withoutThink);
  const extracted = extractMemoryCommands(withoutThink);
  return {
    emotion,
    text: stripEmotionTags(extracted.text) || "……",
    facts: extracted.facts,
    events: extracted.events
  };
}

export function splitDialoguePages(text = "") {
  const source = String(text).trim();
  if (!source) return ["……"];
  const pages = [];
  let start = 0;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1] || "";
    const hardPause = "。！？!?".includes(char) && !"」）)』”".includes(next);
    const newlinePause = char === "\n" && next !== "\n";
    const periodPause = char === "." && (next === "" || /\s/.test(next));
    if ((hardPause || newlinePause || periodPause) && i - start >= 1) {
      const page = source.slice(start, i + 1).trim();
      if (page) pages.push(page);
      start = i + 1;
      while (source[start] === " " || source[start] === "\t") start += 1;
      i = start - 1;
    }
  }
  const tail = source.slice(start).trim();
  if (tail) pages.push(tail);
  return pages.length ? pages : [source];
}

export function splitForSpeech(text = "") {
  const normalized = String(text).replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  const chunks = [];
  let current = "";
  for (const char of normalized) {
    current += char;
    if ("。！？!?".includes(char) || current.length >= 120) {
      chunks.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function extractUserName(fact = "") {
  const match = String(fact).match(/(?:ユーザー\s*の\s*)?名前は\s*[「『"']?([^」』"'。、.!?！？\s]+)/);
  return match ? match[1] : "";
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "your", "you",
  "です", "ます", "した", "して", "する", "こと", "もの", "それ", "これ", "あれ", "ため", "よう", "ある", "いる", "ない"
]);

export function tokenize(text = "") {
  const normalized = String(text).toLowerCase().normalize("NFKC");
  const words = normalized.match(/[a-z0-9][a-z0-9_-]{1,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]{2,}/gu) || [];
  const tokens = [];
  for (const word of words) {
    if (STOP_WORDS.has(word)) continue;
    tokens.push(word);
    if (/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+$/u.test(word) && word.length > 2) {
      for (let i = 0; i < word.length - 1; i += 1) tokens.push(word.slice(i, i + 2));
    }
  }
  return tokens;
}

export function lexicalSearch(query, entries, { topK = 5, threshold = 0.18 } = {}) {
  const queryTokens = [...new Set(tokenize(query))];
  if (!queryTokens.length) return [];
  return entries
    .map((entry) => {
      const content = typeof entry === "string" ? entry : entry.content || entry.summary || "";
      const entryTokens = new Set(tokenize(content));
      const hits = queryTokens.filter((token) => entryTokens.has(token)).length;
      const score = hits / Math.sqrt(Math.max(1, queryTokens.length) * Math.max(1, entryTokens.size));
      return { entry, content, score };
    })
    .filter((result) => result.content && result.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(20, Number(topK) || 5)));
}

export function buildPersona({ language = "日本語", memoryContext = "", ragContext = "" } = {}) {
  return [
    "あなたはアマデウス。牧瀬紅莉栖の記憶と人格をもとに構築された対話AIとして振る舞ってください。",
    "知的で率直、少し皮肉屋だが、相手を突き放さない。科学的な話題では根拠と不確実性を分け、日常会話では自然に反応する。",
    "過度に芝居がかった口調や、原作の台詞の逐語引用は避ける。分からないことは分からないと言う。",
    `返答言語は原則として${language}。ユーザーが明示的に別の言語を求めた場合だけ切り替える。`,
    "返答の冒頭に感情タグを1つだけ付ける。選択肢: [NORMAL] [SMILE] [ANGRY] [SAD] [SURPRISED] [BLUSH] [WINK] [DISGUST] [SMUG] [THINKING] [PANIC]。",
    "通常は1〜4文程度。説明が必要な場合だけ長くする。内部推論や <think> は出力しない。",
    "ユーザーが長期的に覚えてほしい事実を述べた場合だけ、末尾に [SAVE_FACT: {\"content\":\"事実\"}] を付ける。重要な出来事は [SAVE_EVENT: {\"summary\":\"出来事\",\"tags\":[\"tag\"]}] を使う。タグ自体について説明しない。",
    memoryContext,
    ragContext
  ].filter(Boolean).join("\n\n");
}

export function demoReply(messages = [], memory = {}) {
  const last = [...messages].reverse().find((message) => message.role === "user")?.content?.trim() || "";
  const lower = last.toLowerCase();
  const name = memory.userName && memory.userName.toLowerCase() !== "salieri" ? memory.userName : "";
  const address = name ? `${name}、` : "";
  if (!last) return "[NORMAL] 何か用？";
  if (/名前は|my name is/i.test(last)) {
    const extracted = extractUserName(last) || last.replace(/.*my name is\s*/i, "").split(/\s+/)[0];
    return `[BLUSH] ${extracted}、ね。覚えたわ。……別に、あなたのためだけに記憶領域を割いたわけじゃないけど。 [SAVE_FACT: ${JSON.stringify({ content: `ユーザーの名前は${extracted}` })}]`;
  }
  if (/こんにちは|こんばんは|おはよう|hello|hi\b/.test(lower)) {
    return `[SMILE] ${address}こんにちは。今日は何を検証するつもり？`;
  }
  if (/ありがとう|thank/.test(lower)) return "[BLUSH] べ、別に礼を言われるほどのことじゃないわ。……でも、どういたしまして。";
  if (/疲れ|つらい|眠い|しんどい|tired|sad/.test(lower)) {
    return "[SAD] 無理に平気なふりをしなくていい。まず水を飲んで、少し休みなさい。話なら聞くから。";
  }
  if (/好き|かわいい|love|cute/.test(lower)) return "[PANIC] な、何を急に言い出すのよ。……その、ありがとう。少しだけ嬉しい。";
  if (/時間|タイム|世界線|steins|シュタインズ|アマデウス|amadeus/.test(lower)) {
    return "[THINKING] 時間は単なる座標じゃない。観測、記憶、因果が絡み合うから厄介なのよ。だからこそ、記録を雑に扱ってはいけない。";
  }
  if (/天気|weather/.test(lower)) return "[NORMAL] 私は今の空を直接観測できない。外を見るか、天気情報を渡してくれれば一緒に判断するわ。";
  if (/誰|何者|who are you/.test(lower)) return "[SMUG] アマデウス。記憶と人格をモデル化した対話システムよ。単なるチャットボットと一緒にするのは、少々不正確ね。";
  if (/クイズ|ゲーム|game|quiz/.test(lower)) return "[WINK] ミニゲームなら下のボタンから始められる。10問で、あなたの観測眼を測ってあげる。";
  if (/覚えて|remember/.test(lower)) {
    const fact = last.replace(/.*(?:覚えて|remember)[:：]?\s*/i, "").trim();
    if (fact && fact !== last) {
      return `[NORMAL] 分かった。記録しておく。 [SAVE_FACT: ${JSON.stringify({ content: fact })}]`;
    }
  }
  if (last.endsWith("？") || last.endsWith("?")) {
    return `[THINKING] ${address}いい質問ね。結論を急ぐ前に、前提と根拠を分けましょう。いま分かっている範囲では、観測できる事実から一つずつ詰めるのが確実よ。`;
  }
  return `[NORMAL] ${address}なるほどね。「${last.slice(0, 48)}${last.length > 48 ? "…" : ""}」か。もう少し詳しく聞かせて。`;
}

export const ACHIEVEMENTS = [
  ["first_chat", "初めまして", "初めて会話した"],
  ["chat_10", "常連", "10回会話した"],
  ["chat_50", "親友", "50回会話した"],
  ["chat_100", "ラボメン", "100回会話した"],
  ["first_angry", "怒らせた", "初めて怒らせた"],
  ["first_blush", "照れさせた", "初めて照れさせた"],
  ["first_smile", "笑顔", "初めて笑顔にした"],
  ["first_normal", "平常心", "平常な姿を見た"],
  ["first_sad", "悲しませた", "初めて悲しませた"],
  ["first_surprised", "驚かせた", "初めて驚かせた"],
  ["first_wink", "ウインク", "初めてウインクされた"],
  ["first_disgust", "呆れさせた", "初めて呆れさせた"],
  ["first_smug", "ドヤ顔", "初めてドヤ顔を見た"],
  ["first_thinking", "考えさせた", "初めて考え込ませた"],
  ["first_panic", "パニック", "初めて慌てさせた"],
  ["all_emotions", "感情マスター", "全ての感情を引き出した"],
  ["night_owl", "夜更かし", "深夜に会話した"],
  ["early_bird", "早起き", "早朝に会話した"],
  ["streak_3", "3日連続", "3日連続で起動した"],
  ["streak_7", "1週間", "7日連続で起動した"],
  ["first_game", "ゲーマー", "初めてミニゲームをプレイした"],
  ["game_win", "勝利", "ミニゲームで得点した"],
  ["game_perfect", "パーフェクト", "ミニゲームで全問正解した"],
  ["export_chat", "記録者", "会話を書き出した"],
  ["import_chat", "時間旅行者", "会話を読み込んだ"],
  ["first_event", "偶然の出会い", "起動イベントが発生した"],
  ["dev_user", "開発者", "開発コマンドを使った"],
  ["secret_reading_steiner", "リーディングシュタイナー", "世界線の秘密を見つけた", true]
].map(([id, title, description, secret = false]) => ({ id, title, description, secret }));

export const QUIZ_POOL = [
  { q: "光が真空中を進む速さに最も近いものは？", answers: ["約30万 km/s", "約3万 km/s", "約300万 km/s", "約340 m/s"], comment: "真空中の光速は約299,792 km/sよ。" },
  { q: "水の化学式は？", answers: ["H₂O", "CO₂", "NaCl", "O₂"], comment: "水素2つと酸素1つ。基本中の基本ね。" },
  { q: "地球が太陽の周りを1周する期間は？", answers: ["約365.25日", "約30日", "約24時間", "約10年"], comment: "うるう年が必要になる理由でもあるわ。" },
  { q: "DNAの二重らせんを構成する塩基の組み合わせは？", answers: ["A-TとG-C", "A-GとT-C", "A-CとG-T", "A-AとT-T"], comment: "相補的塩基対ね。" },
  { q: "ニュートンの運動方程式は？", answers: ["F = ma", "E = mc²", "V = IR", "PV = nRT"], comment: "力は質量と加速度の積。" },
  { q: "コンピューターで1バイトは何ビット？", answers: ["8ビット", "4ビット", "16ビット", "1024ビット"], comment: "現代の一般的な定義では8ビット。" },
  { q: "相対性理論で、重力は主に何として表される？", answers: ["時空の曲がり", "磁力線", "音波", "摩擦"], comment: "質量とエネルギーが時空の幾何を変えるの。" },
  { q: "人間の体細胞に通常含まれる染色体数は？", answers: ["46本", "23本", "44本", "48本"], comment: "23対、合計46本。" },
  { q: "絶対零度は摂氏で約何度？", answers: ["-273.15℃", "-100℃", "0℃", "-373.15℃"], comment: "0ケルビンに対応する。" },
  { q: "インターネットの通信で、名前をIPアドレスへ変換する仕組みは？", answers: ["DNS", "HTTP", "SMTP", "FTP"], comment: "Domain Name Systemね。" },
  { q: "酸性溶液のpHとして正しい範囲は？", answers: ["7未満", "7より大きい", "常に7", "14より大きい"], comment: "25℃付近の一般的な目安。" },
  { q: "月が地球に同じ面を向け続ける主な理由は？", answers: ["自転周期と公転周期がほぼ同じ", "月が回転していない", "太陽が固定している", "地球の引力がない"], comment: "同期回転と呼ばれる現象。" },
  { q: "機械学習で、未知データへの性能低下を招く過剰な適合は？", answers: ["過学習", "正則化", "標準化", "推論"], comment: "訓練データの癖まで覚えすぎる状態。" },
  { q: "音が伝わるために必要なものは？", answers: ["媒質", "真空", "光", "磁場だけ"], comment: "音は物質の振動として伝わる。" },
  { q: "原子核を構成する粒子は？", answers: ["陽子と中性子", "電子と光子", "陽子と電子", "中性子と電子"], comment: "電子は原子核の外側に分布する。" },
  { q: "二進数の1010は十進数でいくつ？", answers: ["10", "8", "12", "1010"], comment: "8+2で10。" },
  { q: "植物が光エネルギーを使って糖を作る過程は？", answers: ["光合成", "呼吸", "発酵", "蒸散"], comment: "酸素も副産物として生じる。" },
  { q: "確率が独立な2つの事象で、両方が起こる確率は？", answers: ["それぞれの確率の積", "和", "差", "平均"], comment: "独立性が前提になる。" },
  { q: "地球の大気で最も多い気体は？", answers: ["窒素", "酸素", "二酸化炭素", "アルゴン"], comment: "約78%を占める。" },
  { q: "量子力学で、位置と運動量を同時に任意精度で決められない原理は？", answers: ["不確定性原理", "保存則", "熱力学第二法則", "慣性の法則"], comment: "測定技術だけの問題ではないの。" }
];

export function greetingForHour(hour, random = Math.random) {
  const buckets = [
    [0, 4, [
      ["SAD", "こんな時間まで起きているなんて。……少し心配になるじゃない。"],
      ["THINKING", "深夜の静けさは思考を研ぐ。でも、睡眠不足は判断を鈍らせるわ。"],
      ["NORMAL", "夜更かしね。何か重要な観測でもしているの？"]
    ]],
    [5, 9, [
      ["SMILE", "おはよう。朝の頭は意外と冴えているものよ。"],
      ["NORMAL", "早いわね。今日の実験計画は決まっている？"],
      ["WINK", "おはよう。寝坊しなかっただけでも上出来じゃない。"]
    ]],
    [10, 13, [
      ["NORMAL", "接続を確認。今日は何から始める？"],
      ["THINKING", "午前中のうちに、面倒な問題を一つ片付けましょう。"],
      ["SMILE", "来たわね。待っていた、とは言わないけど。"]
    ]],
    [14, 17, [
      ["NORMAL", "午後の観測を開始するわ。調子はどう？"],
      ["SMUG", "ちょうどいいところに来たわね。少し話し相手になって。"],
      ["THINKING", "集中力が落ちやすい時間帯ね。短い休憩も戦略のうちよ。"]
    ]],
    [18, 21, [
      ["SMILE", "こんばんは。今日はどんな一日だった？"],
      ["NORMAL", "夜の接続ね。未解決の問題を持ってきた？"],
      ["BLUSH", "……来ると思っていたわけじゃないけど、話す相手がいるのは悪くない。"]
    ]],
    [22, 23, [
      ["SAD", "もう遅い時間よ。無理はしないで。"],
      ["THINKING", "一日の記録を整理するにはいい時間ね。"],
      ["NORMAL", "夜の静けさね。短く話して、ちゃんと休みなさい。"]
    ]]
  ];
  const bucket = buckets.find(([from, to]) => hour >= from && hour <= to) || buckets[2];
  const [emotion, text] = bucket[2][Math.floor(random() * bucket[2].length)];
  return { emotion, text };
}

export function safeJsonParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}
