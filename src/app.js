import {
  ACHIEVEMENTS, DEFAULT_SETTINGS, EMOTIONS, LANGUAGES, PROVIDERS, QUIZ_POOL, VERSION,
  buildPersona, cleanAssistantText, demoReply, extractUserName, greetingForHour,
  lexicalSearch, providerById, safeJsonParse, splitDialoguePages, splitForSpeech,
  stripEmotionTags
} from "./core.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const SITE_TEXT = {
  ja: {
    landingTitle: "REAL AMADEUS RECREATION", landingLead: "記憶・感情・音声・ミニゲームを備えた対話システムの再現プロジェクト。",
    webVersion: "Web版を起動", docs: "ドキュメント", download: "ダウンロード", changelog: "変更履歴", originalRepo: "原作リポジトリ",
    fanNote: "非営利の二次創作再現です。Live2Dモデル等の権利物は同梱していません。", back: "← 戻る", gettingStarted: "はじめに",
    launchApp: "アプリ起動", docsTitle: "使い方", loginTitle: "ログイン",
    loginBody: "USER IDに Salieri、PASSWORDに MakiseKurisu のどちらかを入力すると起動します。設定でログイン画面を省略できます。",
    apiTitle: "AIプロバイダー", apiBody: "初期状態ではAPIキー不要のDemoで動作します。CONFIGからOpenAI、Gemini、Claude、Groq、Vertex AI、Ollama、OpenRouterへ切り替えられます。キーはブラウザのlocalStorageに保存されます。",
    controlsTitle: "操作", controlMenu: "メニュー", controlSelect: "項目選択", controlAdvance: "送信・会話送り・決定", controlClose: "パネルを閉じる",
    controlAuto: "オートモード切替", controlFullscreen: "全画面切替", controlCancel: "応答キャンセル", memoryTitle: "記憶とRAG",
    memoryBody: "名前・事実・出来事を端末内に保存し、関連する記憶を次の応答へ渡します。会話はCONFIGからJSONで書き出し・読み込みできます。",
    downloadLead: "この再現版は依存パッケージなしで動作します。静的ホスティング、または同梱Nodeサーバーで起動できます。",
    downloadWeb: "GitHub Pagesなどの静的ホスティングへそのまま配置できます。", downloadServer: "API中継、FreeAPI用サーバーキー、SSEストリーミングを利用できます。",
    downloadOriginal: "Rust / Tauri版の公式配布物は原作リポジトリを確認してください。",
    change1: "ログイン、起動画面、会話、感情アバター、メニューを再構成", change2: "複数LLM、ストリーミング、記憶、ローカルRAG、音声入出力に対応",
    change3: "バックログ、設定、ステータス、実績、ミニゲーム、書き出し・読み込みを実装",
    changeOriginal: "原作はRust、Leptos/WASM、axum、Tauri 2、Live2Dで構成され、Webとデスクトップへ展開されています。"
  },
  en: {
    landingTitle: "REAL AMADEUS RECREATION", landingLead: "A recreated dialogue system with memory, emotions, voice, and a mini game.",
    webVersion: "Launch Web App", docs: "Documentation", download: "Download", changelog: "Changelog", originalRepo: "Original Repository",
    fanNote: "A non-commercial fan recreation. Proprietary Live2D models and assets are not included.", back: "← Back", gettingStarted: "Getting Started",
    launchApp: "Launch App", docsTitle: "How to Use", loginTitle: "Login",
    loginBody: "Enter Salieri as the user ID or MakiseKurisu as the password. The login screen can be skipped in settings.",
    apiTitle: "AI Providers", apiBody: "Demo mode works without an API key. CONFIG can switch to OpenAI, Gemini, Claude, Groq, Vertex AI, Ollama, or OpenRouter. Keys stay in browser localStorage.",
    controlsTitle: "Controls", controlMenu: "Menu", controlSelect: "Select item", controlAdvance: "Send / advance / confirm", controlClose: "Close panel",
    controlAuto: "Toggle auto mode", controlFullscreen: "Toggle fullscreen", controlCancel: "Cancel response", memoryTitle: "Memory and RAG",
    memoryBody: "Names, facts, and events are stored on this device and relevant memories are supplied to later replies. Conversations can be exported and imported as JSON.",
    downloadLead: "This recreation has no package dependencies. Use static hosting or the bundled Node server.",
    downloadWeb: "Deploy directly to GitHub Pages or another static host.", downloadServer: "Enables API relaying, a server-side FreeAPI key, and SSE streaming.",
    downloadOriginal: "See the original repository for official Rust / Tauri releases.",
    change1: "Recreated login, boot, dialogue, emotional avatar, and menu", change2: "Added multiple LLMs, streaming, memory, local RAG, and voice I/O",
    change3: "Implemented backlog, config, status, achievements, mini game, export, and import",
    changeOriginal: "The original uses Rust, Leptos/WASM, axum, Tauri 2, and Live2D for Web and desktop releases."
  }
};

function initializeSettings() {
  const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
  const firstLocalRun = isLocalHost && localStorage.getItem("Config_LocalAiInitialized") === null;
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  }
  if (firstLocalRun) {
    // Keep the Amadeus UI/login/boot flow, but make a PC run local-first:
    // Ollama for the AI and local-assets for Live2D/UI when present.
    localStorage.setItem("Config_ApiProvider", "5");
    localStorage.setItem("Config_ModelName_5", "llama3.2");
    localStorage.setItem("Config_OllamaHost", "http://localhost:11434");
    localStorage.setItem("Config_Live2DEnabled", "1");
    localStorage.setItem("Config_LocalUiEnabled", "1");
    localStorage.setItem("Config_LocalAiInitialized", "1");
  }
  for (const provider of PROVIDERS) {
    if (localStorage.getItem(`Config_ApiKey_${provider.id}`) === null) localStorage.setItem(`Config_ApiKey_${provider.id}`, "");
    if (localStorage.getItem(`Config_ModelName_${provider.id}`) === null) localStorage.setItem(`Config_ModelName_${provider.id}`, "");
  }
}
initializeSettings();

const settings = {
  get(key, fallback = DEFAULT_SETTINGS[key] ?? "") {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  },
  set(key, value) { localStorage.setItem(key, String(value)); },
  int(key, fallback = 0) {
    const value = Number.parseInt(this.get(key, String(fallback)), 10);
    return Number.isFinite(value) ? value : fallback;
  },
  float(key, fallback = 0) {
    const value = Number.parseFloat(this.get(key, String(fallback)));
    return Number.isFinite(value) ? value : fallback;
  },
  bool(key) { return this.int(key, 0) === 1; }
};

const defaultMemory = () => ({
  userName: "", totalInteractions: 0, lastSessionDate: "", recentEmotions: [],
  userFacts: [], conversationSummaries: [], episodicMemory: []
});
let memory = { ...defaultMemory(), ...safeJsonParse(localStorage.getItem("RealAmadeus.Memory"), {}) };
memory.userFacts = Array.isArray(memory.userFacts) ? memory.userFacts : [];
memory.episodicMemory = Array.isArray(memory.episodicMemory) ? memory.episodicMemory : [];
memory.conversationSummaries = Array.isArray(memory.conversationSummaries) ? memory.conversationSummaries : [];
memory.recentEmotions = Array.isArray(memory.recentEmotions) ? memory.recentEmotions : [];

function saveMemory() {
  try { localStorage.setItem("RealAmadeus.Memory", JSON.stringify(memory)); }
  catch (error) { console.warn("[MemoryManager] Failed to persist memory to localStorage:", error); }
}

let achievementState = {
  unlocked: [], dates: {}, seenEmotions: [], lastLaunchDate: "", launchStreak: 0,
  ...safeJsonParse(localStorage.getItem("amadeus_achievements"), {})
};
achievementState.unlocked = Array.isArray(achievementState.unlocked) ? achievementState.unlocked : [];
achievementState.dates = achievementState.dates && typeof achievementState.dates === "object" ? achievementState.dates : {};
achievementState.seenEmotions = Array.isArray(achievementState.seenEmotions) ? achievementState.seenEmotions : [];

function saveAchievements() { localStorage.setItem("amadeus_achievements", JSON.stringify(achievementState)); }
function unlockAchievement(id, silent = false) {
  if (!ACHIEVEMENTS.some((item) => item.id === id) || achievementState.unlocked.includes(id)) return false;
  achievementState.unlocked.push(id);
  const now = new Date();
  achievementState.dates[id] = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  saveAchievements();
  if (!silent) showAchievementToast(id);
  renderAchievements();
  return true;
}
function updateLaunchStreak() {
  const today = new Date();
  const key = today.toISOString().slice(0, 10);
  if (achievementState.lastLaunchDate !== key) {
    const yesterday = new Date(today.getTime() - 86400000).toISOString().slice(0, 10);
    achievementState.launchStreak = achievementState.lastLaunchDate === yesterday ? achievementState.launchStreak + 1 : 1;
    achievementState.lastLaunchDate = key;
    saveAchievements();
  }
  if (achievementState.launchStreak >= 3) unlockAchievement("streak_3", true);
  if (achievementState.launchStreak >= 7) unlockAchievement("streak_7", true);
}
updateLaunchStreak();

const state = {
  route: "landing", siteLanguage: "ja", appInitialized: false, appState: "login",
  chatState: "inputReady", history: [], backlog: [], turnCount: 0,
  pages: [], pageIndex: 0, typedLength: 0, typingTimer: null, waitingTimer: null,
  autoTimer: null, idleTimer: null, lastActivity: Date.now(), emotion: "NORMAL",
  menuOpen: false, menuIndex: 0, overlay: null, confirmCallback: null, confirmYes: true,
  abortController: null, streamOpen: false, latency: -1, operator: "Salieri",
  providerBuffers: {}, configProvider: settings.int("Config_ApiProvider", 8),
  miniGame: { mode: "menu", questions: [], index: 0, score: 0, revealed: false, selected: -1 },
  toastTimer: null, recognition: null, recording: false, bootTimer: null, bootDone: false,
  speaking: false, lipTimer: null,
  live2d: { app: null, model: null, loading: false, key: "", mouth: 0 }
};

function isMobileLayout() {
  return window.innerWidth <= 900 || (window.matchMedia("(pointer: coarse)").matches && window.innerWidth <= 1200);
}
function currentLanguageIndex() { return clamp(settings.int("Config_Language", 0), 0, LANGUAGES.length - 1); }
function chatLanguageIndex() {
  const configured = settings.int("Config_ChatLanguage", 0);
  return clamp(configured === 0 ? currentLanguageIndex() : configured - 1, 0, LANGUAGES.length - 1);
}
function providerSettings() {
  const id = settings.int("Config_ApiProvider", 8);
  const provider = providerById(id);
  return {
    id, provider,
    apiKey: settings.get(`Config_ApiKey_${id}`) || settings.get("Config_ApiKey"),
    model: settings.get(`Config_ModelName_${id}`) || settings.get("Config_ModelName") || provider.defaultModel
  };
}
function providerLabel() {
  const { id, provider, model } = providerSettings();
  const name = id === 0 && settings.bool("Config_OpenAICompatible")
    ? `OpenAI互換(${settings.get("Config_OpenAIBaseUrl")})` : provider.shortName;
  return `${name} / ${model}`;
}

function generateBinary(container, columns = 4, rows = 34, className = "binary-column") {
  if (!container) return;
  container.innerHTML = "";
  const track = className === "binary-column" && container.id === "binaryField" ? document.createElement("div") : container;
  if (track !== container) { track.className = "binary-track"; container.append(track); }
  for (let column = 0; column < columns; column += 1) {
    const col = document.createElement("div");
    if (className) col.className = className;
    for (let row = 0; row < rows; row += 1) {
      const span = document.createElement("span");
      span.textContent = row % 3 === 0 ? "" : `/${Array.from({ length: 18 }, () => Math.random() > .5 ? "1" : "0").join("")}`;
      col.append(span);
    }
    track.append(col);
  }
}

function updateClocks() {
  const now = new Date();
  const pad = (value, length = 2) => String(value).padStart(length, "0");
  const site = $("#siteClock");
  if (site) site.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${pad(Math.floor(now.getMilliseconds() / 10))}`;
  const title = $("#titleClock");
  if (title) title.textContent = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const chatClock = $("#chatClock");
  if (chatClock && title) chatClock.textContent = title.textContent;
  const status = $("#statusClock");
  if (status && state.overlay === "status") status.textContent = title.textContent;
}

function applySiteLanguage() {
  const dictionary = SITE_TEXT[state.siteLanguage];
  $$("[data-i18n]").forEach((element) => {
    const value = dictionary[element.dataset.i18n];
    if (value) element.textContent = value;
  });
  $("#siteLanguage").textContent = state.siteLanguage === "ja" ? "EN" : "JP";
  document.documentElement.lang = state.siteLanguage;
}

function routeFromHash() {
  const route = location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "landing";
  return ["landing", "app", "docs", "download", "changelog"].includes(route) ? route : "landing";
}
function applyRoute() {
  state.route = routeFromHash();
  const inApp = state.route === "app";
  $("#siteView").hidden = inApp;
  $("#appView").hidden = !inApp;
  $$("[data-site-page]").forEach((page) => page.classList.toggle("active", page.dataset.sitePage === state.route));
  if (inApp) initializeApp();
  else stopSpeech();
  updateStageScale();
}

function updateStageScale() {
  const frame = $("#windowFrame");
  const stage = $("#stage");
  if (!frame || !stage || $("#appView").hidden) return;
  if (isMobileLayout()) {
    frame.style.width = ""; frame.style.height = ""; stage.style.transform = "";
    $("#mobileTopbar").hidden = state.appState !== "chat";
    return;
  }
  $("#mobileTopbar").hidden = true;
  const width = Math.min(window.innerWidth, window.innerHeight * 16 / 9);
  const height = width * 9 / 16;
  frame.style.width = `${width}px`;
  frame.style.height = `${height}px`;
  stage.style.width = "1920px";
  stage.style.height = "1080px";
  stage.style.transform = `scale(${width / 1920})`;
}

function setScreen(screen) {
  state.appState = screen;
  $("#loginScreen").classList.toggle("active", screen === "login");
  $("#bootScreen").classList.toggle("active", screen === "boot");
  $("#chatScreen").classList.toggle("active", screen === "chat");
  $("#menuToggle").hidden = screen !== "chat" || isMobileLayout();
  $("#mobileTopbar").hidden = !(isMobileLayout() && screen === "chat");
  updateStageScale();
}

function initializeApp() {
  if (state.appInitialized) return;
  state.appInitialized = true;
  generateBinary($("#appBinary"), 4, 28, "");
  populateConfigOptions();
  applySettingsToUi();
  renderBacklog();
  renderAchievements();
  renderMiniGame();
  if (settings.bool("Config_SkipLogin")) startBoot();
  else {
    setScreen("login");
    setTimeout(() => $("#loginId").focus(), 50);
  }
}

const LIVE2D_EXPRESSIONS = {
  NORMAL: "Normal", SMILE: "Smile", ANGRY: "Angry", SAD: "Sad",
  SURPRISED: "Surprised", BLUSH: "Blushing", WINK: "Smile",
  DISGUST: "Angry", SMUG: "Smile", THINKING: "Normal",
  PANIC: "Surprised", SLEEPING: "Normal", SNEEZE: "Surprised"
};
const DEFAULT_LIVE2D_CORE = "local-assets/live2d/live2dcubismcore.min.js";
const DEFAULT_LIVE2D_MODEL = "local-assets/models/AmadeusKurisu5.0/reama5.0/Live2D紅莉栖forSDK5.0.model3.json";

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-live2d-src="${CSS.escape(src)}"]`);
    if (existing) {
      if (existing.dataset.loaded === "1") resolve();
      else {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
      }
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.live2dSrc = src;
    script.onload = () => { script.dataset.loaded = "1"; resolve(); };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(script);
  });
}

function setLive2dExpression(emotion) {
  const model = state.live2d.model;
  if (!model || typeof model.expression !== "function") return;
  const name = LIVE2D_EXPRESSIONS[String(emotion || "NORMAL").toUpperCase()] || "Normal";
  try {
    const result = model.expression(name);
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch { /* Expression names differ by model; SVG fallback remains available. */ }
}

function destroyLive2d() {
  try { state.live2d.model?.destroy?.(); } catch { /* ignore */ }
  try { state.live2d.app?.destroy?.(false, { children: true }); } catch { /* ignore */ }
  state.live2d.app = null;
  state.live2d.model = null;
  state.live2d.fit = null;
  state.live2d.key = "";
  const canvas = $("#live2dCanvas");
  if (canvas) canvas.hidden = true;
}

async function initializeLive2d() {
  if (!settings.bool("Config_Live2DEnabled")) {
    destroyLive2d();
    return false;
  }
  const corePath = settings.get("Config_Live2DCorePath").trim() || DEFAULT_LIVE2D_CORE;
  const modelPath = settings.get("Config_Live2DModelPath").trim() || DEFAULT_LIVE2D_MODEL;
  const key = `${corePath}\n${modelPath}`;
  if (state.live2d.model && state.live2d.key === key) return true;
  if (state.live2d.loading) return false;
  state.live2d.loading = true;
  try {
    destroyLive2d();
    await loadScriptOnce(corePath);
    await loadScriptOnce("https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js");
    await loadScriptOnce("https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js");
    const canvas = $("#live2dCanvas");
    const wrap = $("#avatarWrap");
    if (!canvas || !wrap || !window.PIXI?.live2d?.Live2DModel) throw new Error("Live2D renderer unavailable");
    canvas.hidden = false;
    const app = new window.PIXI.Application({
      view: canvas,
      width: Math.max(320, wrap.clientWidth || 760),
      height: Math.max(420, wrap.clientHeight || 960),
      transparent: true,
      antialias: true,
      autoStart: true
    });
    const model = await Promise.race([
      window.PIXI.live2d.Live2DModel.from(modelPath, { autoInteract: false }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Live2D model load timed out")), 30000))
    ]);
    app.stage.addChild(model);
    model.anchor?.set?.(0.5, 1);
    const originalWidth = model.width || 1;
    const originalHeight = model.height || 1;
    const fit = () => {
      const width = Math.max(320, wrap.clientWidth || 760);
      const height = Math.max(420, wrap.clientHeight || 960);
      app.renderer.resize(width, height);
      const scale = Math.min(width / originalWidth, height / originalHeight) * 1.08;
      model.scale.set(scale);
      model.x = width / 2;
      model.y = height;
    };
    state.live2d.fit = fit;
    fit();
    window.addEventListener("resize", fit);
    state.live2d.app = app;
    state.live2d.model = model;
    state.live2d.key = key;
    setLive2dExpression(state.emotion);
    return true;
  } catch (error) {
    console.warn("Live2D local model could not be loaded; using SVG avatar.", error);
    destroyLive2d();
    return false;
  } finally {
    state.live2d.loading = false;
  }
}

function applyLocalUiAssets() {
  const enabled = settings.bool("Config_LocalUiEnabled");
  document.body.classList.toggle("local-ui-assets", enabled);
  if (!enabled) {
    document.documentElement.style.removeProperty("--local-ui-background");
    document.documentElement.style.removeProperty("--local-ui-logo");
    return;
  }
  const base = (settings.get("Config_LocalUiBasePath").trim() || "local-assets/images").replace(/\/$/, "");
  document.documentElement.style.setProperty("--local-ui-background", `url("${base}/background.png")`);
  document.documentElement.style.setProperty("--local-ui-logo", `url("${base}/logo.png")`);
}

function applySettingsToUi() {
  document.body.classList.toggle("lightweight", settings.bool("Config_LightweightMode"));
  $("#providerMarquee").textContent = providerLabel();
  const providerHud = $("#providerHud");
  if (providerHud) providerHud.textContent = providerLabel();
  $("#autoLabel").hidden = !settings.bool("Config_AutoMode") || isMobileLayout();
  $("#screenModeLabel").innerHTML = settings.int("Config_ScreenMode", 1) === 0 ? "FULL<br>SCREEN" : "WINDOW";
  applyLocalUiAssets();
  const avatarUrl = settings.get("Config_AvatarImageUrl").trim();
  const live2dEnabled = settings.bool("Config_Live2DEnabled");
  // Keep the fallback character visible until Live2D has actually loaded.
  $("#customAvatar").hidden = !avatarUrl;
  $("#avatarSvg").hidden = Boolean(avatarUrl);
  if (avatarUrl) $("#customAvatar").src = avatarUrl;
  if (live2dEnabled) {
    initializeLive2d().then((ok) => {
      if (!settings.bool("Config_Live2DEnabled")) return;
      $("#customAvatar").hidden = ok || !avatarUrl;
      $("#avatarSvg").hidden = ok || Boolean(avatarUrl);
      if (!ok && avatarUrl) $("#customAvatar").src = avatarUrl;
    });
  } else {
    destroyLive2d();
  }
  const language = LANGUAGES[currentLanguageIndex()].code;
  state.siteLanguage = language === "ja" ? "ja" : "en";
  applySiteLanguage();
}

const BOOT_LINES = [
  "Amadeus System Boot Sequence", "Copyright (C) Future Gadget Laboratory", "",
  "Memory Test ................ 32767 OK", "Initializing neural interface ... OK",
  "Loading persona matrix .......... OK", "Checking episodic memory ....... OK",
  "Synchronizing observation clock . OK", "Preparing dialogue engine ....... OK",
  "Emotion renderer ................ OK", "Voice subsystem ................. OK",
  "Local memory index .............. OK", "Network interface ............... OK",
  "", "Boot Sequences Start...", "Welcome, Salieri."
];

function startBoot() {
  closeMenu();
  closeOverlay();
  setScreen("boot");
  state.bootDone = false;
  const log = $("#bootLog");
  const logo = $("#bootLogo");
  log.hidden = false; logo.hidden = true; log.textContent = "";
  clearInterval(state.bootTimer);
  if (settings.bool("Config_SkipLoading")) {
    finishBoot();
    return;
  }
  let index = 0;
  const reveal = () => {
    if (state.appState !== "boot") return;
    if (index < BOOT_LINES.length) {
      log.textContent += `${BOOT_LINES[index]}\n`;
      index += 1;
      state.bootTimer = setTimeout(reveal, BOOT_LINES[index - 1].includes("...") ? 260 : 110);
    } else {
      log.hidden = true;
      logo.hidden = false;
      state.bootTimer = setTimeout(finishBoot, 950);
    }
  };
  state.bootTimer = setTimeout(reveal, 280);
}
function finishBoot() {
  if (state.bootDone) return;
  state.bootDone = true;
  clearTimeout(state.bootTimer);
  setScreen("chat");
  requestAnimationFrame(() => state.live2d.fit?.());
  resetConversation(false);
  const greeting = greetingForHour(new Date().getHours());
  unlockAchievement("first_event");
  addBacklog("assistant", greeting.text);
  showDialogue(greeting.text, greeting.emotion, { speak: false, log: false });
}

function resetConversation(clearBacklog = true) {
  cancelCurrentRequest(false);
  stopSpeech();
  state.history = [];
  state.turnCount = 0;
  state.chatState = "inputReady";
  if (clearBacklog) { state.backlog = []; renderBacklog(); }
  setEmotion("NORMAL");
  updateChatControls();
}

function setEmotion(emotion) {
  state.emotion = String(emotion || "NORMAL").toUpperCase();
  $("#avatarSvg").dataset.emotion = state.emotion;
  setLive2dExpression(state.emotion);
  updateMouth(0);
}
function updateMouth(amount) {
  const open = $("#mouthOpen");
  const path = $("#mouthPath");
  if (!open || !path) return;
  const value = clamp(amount, 0, 1);
  open.setAttribute("ry", String(2 + value * 18));
  open.setAttribute("opacity", value > .04 ? ".92" : "0");
  path.setAttribute("opacity", value > .04 ? ".25" : "1");
  state.live2d.mouth = value;
  const coreModel = state.live2d.model?.internalModel?.coreModel;
  if (coreModel?.setParameterValueById) {
    try { coreModel.setParameterValueById("ParamMouthOpenY", value); } catch { /* model-specific */ }
  }
}
function startLipSync() {
  clearInterval(state.lipTimer);
  state.lipTimer = setInterval(() => {
    const active = state.chatState === "typing" || state.speaking;
    updateMouth(active ? .25 + Math.abs(Math.sin(Date.now() / 95)) * .65 : 0);
    if (!active) clearInterval(state.lipTimer);
  }, 70);
}

function updateChatControls() {
  const inChat = state.appState === "chat";
  const inputReady = inChat && state.chatState === "inputReady" && !state.overlay;
  $("#dialogueBox").hidden = !inChat || inputReady;
  $("#chatForm").hidden = !inputReady;
  $("#chatTriggers").hidden = !inputReady;
  $("#cancelButton").hidden = !state.streamOpen && state.chatState !== "waitingAPI";
  $("#cancelButton").textContent = isMobileLayout() ? "キャンセル" : "CTRL+Cでキャンセル";
  $("#sendButton").disabled = !$("#chatInput").value.trim();
  $("#chatInput").placeholder = state.emotion === "SLEEPING" ? "眠っている……そっと声をかけて" : "メッセージを入力";
  $("#autoLabel").hidden = !settings.bool("Config_AutoMode") || isMobileLayout();
}

function addBacklog(role, text) {
  const clean = stripEmotionTags(text);
  if (!clean) return;
  state.backlog.push({ role, text: clean });
  renderBacklog();
}
function renderBacklog() {
  const list = $("#backlogList");
  if (!list) return;
  list.innerHTML = "";
  if (!state.backlog.length) {
    list.innerHTML = '<div class="empty-state">まだ記録はありません。</div>';
    return;
  }
  for (const entry of state.backlog) {
    const row = document.createElement("div");
    row.className = `backlog-row ${entry.role}`;
    const name = document.createElement("div");
    name.className = "backlog-name";
    name.textContent = entry.role === "user" ? "you" : entry.role === "assistant" ? "amadeus_kurisu" : entry.role.toUpperCase();
    const message = document.createElement("p");
    message.className = "backlog-message";
    message.textContent = entry.text;
    row.append(name, message);
    list.append(row);
  }
  list.scrollTop = list.scrollHeight;
}

function showDialogue(text, emotion = "NORMAL", options = {}) {
  clearTimeout(state.typingTimer);
  clearInterval(state.waitingTimer);
  setEmotion(emotion);
  state.pages = splitDialoguePages(text);
  state.pageIndex = 0;
  state.typedLength = 0;
  state.chatState = "typing";
  state.dialogueOptions = options;
  updateChatControls();
  startLipSync();
  typeNextCharacter();
  if (options.speak) speakText(text);
}
function typeNextCharacter() {
  const page = state.pages[state.pageIndex] || "";
  if (state.typedLength < page.length) {
    state.typedLength += 1;
    $("#dialogueText").textContent = page.slice(0, state.typedLength);
    const char = page[state.typedLength - 1];
    const speed = Math.max(.1, settings.float("Config_TextSpeed", 1));
    let delay = 50 / speed;
    if ("、,…".includes(char)) delay *= 2.5;
    if ("」）".includes(char)) delay *= 1.5;
    state.typingTimer = setTimeout(typeNextCharacter, delay);
    return;
  }
  $("#dialogueText").textContent = page;
  state.chatState = "waitForAdvance";
  updateMouth(0);
  updateChatControls();
  scheduleAutoAdvance();
}
function advanceDialogue() {
  markActivity();
  if (state.chatState === "typing") {
    clearTimeout(state.typingTimer);
    state.typedLength = (state.pages[state.pageIndex] || "").length;
    typeNextCharacter();
    return;
  }
  if (state.chatState !== "waitForAdvance") return;
  clearTimeout(state.autoTimer);
  if (state.pageIndex < state.pages.length - 1) {
    state.pageIndex += 1;
    state.typedLength = 0;
    state.chatState = "typing";
    updateChatControls();
    startLipSync();
    typeNextCharacter();
  } else {
    state.chatState = "inputReady";
    if (!state.overlay) setEmotion("NORMAL");
    updateChatControls();
    if (!isMobileLayout()) $("#chatInput").focus();
  }
}
function scheduleAutoAdvance() {
  clearTimeout(state.autoTimer);
  if (!settings.bool("Config_AutoMode") || state.menuOpen || state.overlay) return;
  state.autoTimer = setTimeout(() => {
    if (state.chatState === "waitForAdvance") advanceDialogue();
  }, settings.float("Config_AutoSpeed", 3) * 1000);
}
function showWaiting() {
  state.chatState = "waitingAPI";
  setEmotion("THINKING");
  let dots = 1;
  $("#dialogueText").textContent = ".";
  clearInterval(state.waitingTimer);
  state.waitingTimer = setInterval(() => {
    dots = dots % 3 + 1;
    if (state.chatState === "waitingAPI") $("#dialogueText").textContent = ".".repeat(dots);
  }, 400);
  updateChatControls();
}

function memoryContext() {
  const name = memory.userName && memory.userName.toLowerCase() !== "salieri" ? memory.userName : "あなた";
  const lines = [`【ユーザー情報】相手を「${name}」と呼ぶ。`];
  const facts = [...memory.userFacts].sort((a, b) => (b.strength || 1) - (a.strength || 1)).slice(0, 6);
  if (facts.length) lines.push("【覚えている事実】", ...facts.map((fact) => `- ${fact.content}`));
  const episodes = [...memory.episodicMemory].slice(-4).reverse();
  if (episodes.length) lines.push("【最近の出来事】", ...episodes.map((episode) => `- [${episode.timestamp || ""}] ${episode.summary}`));
  if (memory.conversationSummaries.length) lines.push("【過去の要約】", ...memory.conversationSummaries.slice(-3).map((summary) => `- ${summary}`));
  lines.push(`【累計やりとり回数】${memory.totalInteractions || 0}回`);
  return lines.join("\n");
}
function ragContext(query) {
  if (!settings.bool("Config_Experimental_RAG_Enabled")) return "";
  const entries = [
    ...memory.userFacts.map((fact) => ({ content: fact.content })),
    ...memory.episodicMemory.map((episode) => ({ content: episode.summary })),
    ...memory.conversationSummaries.map((summary) => ({ content: summary })),
    ...state.history.slice(-20).map((message) => ({ content: message.content }))
  ];
  const results = lexicalSearch(query, entries, {
    topK: settings.int("Config_Experimental_RAG_TopK", 5),
    threshold: settings.float("Config_Experimental_RAG_Threshold", .18)
  });
  if (!results.length) return "";
  return ["【関連する過去の記憶】", ...results.map((result) => `- ${result.content} (類似度: ${Math.round(result.score * 100)}%)`)].join("\n");
}
function addFact(content) {
  const clean = String(content || "").trim();
  if (!clean) return;
  const existing = memory.userFacts.find((fact) => fact.content.toLowerCase() === clean.toLowerCase());
  if (existing) {
    existing.strength = (existing.strength || 1) + 1;
    existing.lastUpdated = new Date().toISOString().slice(0, 10);
  } else {
    memory.userFacts.push({ content: clean, strength: 1, lastUpdated: new Date().toISOString().slice(0, 10) });
  }
  memory.userFacts = memory.userFacts.slice(-50);
  const name = extractUserName(clean);
  if (name) memory.userName = name;
  saveMemory();
}
function addEpisode(summary, tags = []) {
  const clean = String(summary || "").trim();
  if (!clean) return;
  memory.episodicMemory.push({
    timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
    summary: clean,
    tags: [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))]
  });
  memory.episodicMemory = memory.episodicMemory.slice(-50);
  saveMemory();
}
function trimHistory() {
  const nonSystem = state.history.filter((message) => message.role !== "system");
  if (nonSystem.length <= 30) return;
  const removed = nonSystem.slice(0, nonSystem.length - 26);
  state.history = nonSystem.slice(-26);
  const summary = removed.map((message) => `${message.role}: ${message.content.slice(0, 50)}`).join(" / ").slice(0, 300);
  memory.conversationSummaries.push(summary);
  memory.conversationSummaries = memory.conversationSummaries.slice(-10);
  addEpisode(summary, ["要約"]);
  saveMemory();
}

function recordChatAchievements(emotion) {
  const total = memory.totalInteractions || 0;
  if (total >= 1) unlockAchievement("first_chat");
  if (total >= 10) unlockAchievement("chat_10");
  if (total >= 50) unlockAchievement("chat_50");
  if (total >= 100) unlockAchievement("chat_100");
  const hour = new Date().getHours();
  if (hour <= 3) unlockAchievement("night_owl");
  if (hour >= 5 && hour <= 6) unlockAchievement("early_bird");
  if (EMOTIONS.includes(emotion)) {
    if (!achievementState.seenEmotions.includes(emotion)) achievementState.seenEmotions.push(emotion);
    saveAchievements();
    unlockAchievement(`first_${emotion.toLowerCase()}`);
    if (EMOTIONS.every((item) => achievementState.seenEmotions.includes(item))) unlockAchievement("all_emotions");
  }
}

function showAchievementToast(id) {
  const definition = ACHIEVEMENTS.find((item) => item.id === id);
  if (!definition) return;
  const toast = $("#achievementToast");
  toast.innerHTML = `<strong>★ ${definition.title}</strong><span>${definition.description}</span>`;
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 4000);
}
function renderAchievements() {
  const list = $("#achievementList");
  if (!list) return;
  const unlocked = ACHIEVEMENTS.filter((item) => achievementState.unlocked.includes(item.id)).length;
  $("#achievementProgress").textContent = `${unlocked} / ${ACHIEVEMENTS.length}`;
  list.innerHTML = "";
  for (const item of ACHIEVEMENTS) {
    const isUnlocked = achievementState.unlocked.includes(item.id);
    const row = document.createElement("div");
    row.className = `achievement-row ${isUnlocked ? "unlocked" : "locked"}`;
    row.innerHTML = `<div class="achievement-icon">${isUnlocked ? "★" : item.secret ? "?" : "☆"}</div>
      <div><strong>${isUnlocked || !item.secret ? item.title : "???"}</strong><span>${isUnlocked || !item.secret ? item.description : "シークレットアチーブメント"}</span></div>
      <time>${achievementState.dates[item.id] || ""}</time>`;
    list.append(row);
  }
}

function buildPayload(userText) {
  const language = LANGUAGES[chatLanguageIndex()].label;
  const system = buildPersona({ language, memoryContext: memoryContext(), ragContext: ragContext(userText) });
  const { id, apiKey, model } = providerSettings();
  return {
    messages: [{ role: "system", content: system }, ...state.history.slice(-30)],
    provider: id, apiKey, model,
    webSearch: settings.bool("Config_WebSearch"),
    vertexProject: settings.get("Config_VertexProject"),
    vertexLocation: settings.get("Config_VertexLocation") || "us-central1",
    ollamaHost: settings.get("Config_OllamaHost") || "http://localhost:11434",
    openaiCompatible: settings.bool("Config_OpenAICompatible"),
    openaiBaseUrl: settings.get("Config_OpenAIBaseUrl")
  };
}

async function readSse(response, onToken) {
  if (!response.body) throw new Error("Streaming body is unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data);
        if (parsed.type === "token" && parsed.token) { full += parsed.token; onToken(parsed.token, full); }
        else if (parsed.type === "complete") return parsed.fullResponse ?? full;
        else if (parsed.type === "error") throw new Error(parsed.error || "Streaming error");
        else {
          const token = parsed.choices?.[0]?.delta?.content || parsed.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || parsed.message?.content || "";
          if (token) { full += token; onToken(token, full); }
        }
      } catch (error) {
        if (error instanceof SyntaxError) { full += data; onToken(data, full); }
        else throw error;
      }
    }
  }
  return full;
}

async function requestViaServer(payload, onToken, signal) {
  if (!/^https?:$/.test(location.protocol)) throw new Error("No server");
  const streaming = payload.provider !== 2;
  const endpoint = streaming ? "app/api/chat/stream" : "app/api/chat";
  const response = await fetch(endpoint, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(payload), signal
  });
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try { message = (await response.json()).error || message; } catch { /* keep status */ }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (streaming && contentType.includes("text/event-stream")) return readSse(response, onToken);
  const data = await response.json();
  const text = data.response ?? "";
  if (text) onToken(text, text);
  return text;
}

function openAiLikeEndpoint(payload) {
  if (payload.provider === 3) return "https://api.groq.com/openai/v1/chat/completions";
  if (payload.provider === 6) return "https://openrouter.ai/api/v1/chat/completions";
  if (payload.provider === 5) return `${payload.ollamaHost.replace(/\/$/, "")}/v1/chat/completions`;
  if (payload.openaiCompatible && payload.openaiBaseUrl) return `${payload.openaiBaseUrl.replace(/\/$/, "")}/chat/completions`;
  return "https://api.openai.com/v1/chat/completions";
}
async function requestDirect(payload, onToken, signal) {
  if ([0, 3, 5, 6].includes(payload.provider)) {
    const headers = { "content-type": "application/json" };
    if (payload.apiKey) headers.authorization = `Bearer ${payload.apiKey}`;
    if (payload.provider === 6) { headers["HTTP-Referer"] = location.origin; headers["X-Title"] = "RealAmadeus Recreation"; }
    const response = await fetch(openAiLikeEndpoint(payload), {
      method: "POST", headers, signal,
      body: JSON.stringify({ model: payload.model, messages: payload.messages, max_tokens: 2048, stream: true })
    });
    if (!response.ok) throw new Error(`Request failed (${response.status}): ${await response.text()}`);
    return readSse(response, onToken);
  }
  if (payload.provider === 1 || payload.provider === 4) {
    const system = payload.messages.filter((message) => message.role === "system").at(-1)?.content || "";
    const contents = payload.messages.filter((message) => message.role !== "system").map((message) => ({
      role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }]
    }));
    const body = { contents, generationConfig: { maxOutputTokens: 8192 } };
    if (system) body.system_instruction = { parts: [{ text: system }] };
    if (payload.webSearch) body.tools = [{ googleSearch: {} }];
    let url;
    const headers = { "content-type": "application/json" };
    if (payload.provider === 1) {
      url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(payload.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(payload.apiKey)}`;
    } else {
      if (!payload.vertexProject) throw new Error("Vertex Project ID が必要です。");
      const locationName = payload.vertexLocation || "us-central1";
      const host = locationName === "global" ? "aiplatform.googleapis.com" : `${locationName}-aiplatform.googleapis.com`;
      url = `https://${host}/v1/projects/${encodeURIComponent(payload.vertexProject)}/locations/${encodeURIComponent(locationName)}/publishers/google/models/${encodeURIComponent(payload.model)}:streamGenerateContent?alt=sse`;
      if (payload.apiKey.startsWith("ya29.")) headers.authorization = `Bearer ${payload.apiKey}`;
      else headers["x-goog-api-key"] = payload.apiKey;
    }
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal });
    if (!response.ok) throw new Error(`Request failed (${response.status}): ${await response.text()}`);
    return readSse(response, onToken);
  }
  if (payload.provider === 2) {
    const system = payload.messages.filter((message) => message.role === "system").at(-1)?.content || "";
    const messages = payload.messages.filter((message) => message.role !== "system");
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal,
      headers: {
        "content-type": "application/json", "x-api-key": payload.apiKey,
        "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({ model: payload.model, max_tokens: 2048, system, messages })
    });
    if (!response.ok) throw new Error(`Request failed (${response.status}): ${await response.text()}`);
    const data = await response.json();
    const text = data.content?.map((part) => part.text || "").join("") || "";
    onToken(text, text);
    return text;
  }
  throw new Error("Unsupported provider");
}

async function simulateDemoStream(payload, onToken, signal) {
  const text = demoReply(payload.messages, memory);
  let full = "";
  for (const char of text) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    full += char;
    onToken(char, full);
    await sleep(12);
  }
  return full;
}

function partialDisplay(raw) {
  return stripEmotionTags(
    raw.replace(/\[SAVE_(?:FACT|EVENT):[\s\S]*$/i, "")
      .replace(/<think>[\s\S]*$/i, "")
      .replace(/\[[A-Z_]*$/i, "")
  );
}
async function requestAssistant(payload) {
  const started = performance.now();
  let firstTokenAt = 0;
  let raw = "";
  state.abortController = new AbortController();
  state.streamOpen = true;
  updateChatControls();
  const onToken = (_token, full) => {
    raw = full;
    if (!firstTokenAt) firstTokenAt = performance.now();
    const emotion = cleanAssistantText(raw).emotion;
    setEmotion(emotion);
    const display = partialDisplay(raw);
    if (display) {
      clearInterval(state.waitingTimer);
      state.chatState = "typing";
      $("#dialogueText").textContent = display;
      startLipSync();
      updateChatControls();
    }
  };
  try {
    let result;
    if (payload.provider === 8) {
      try { result = await requestViaServer(payload, onToken, state.abortController.signal); }
      catch (error) {
        if (error.name === "AbortError") throw error;
        raw = "";
        result = await simulateDemoStream(payload, onToken, state.abortController.signal);
      }
    } else {
      try { result = await requestViaServer(payload, onToken, state.abortController.signal); }
      catch (error) {
        if (error.name === "AbortError" || [400, 401, 403, 429].includes(error.status)) throw error;
        raw = "";
        result = await requestDirect(payload, onToken, state.abortController.signal);
      }
    }
    state.latency = Math.round((firstTokenAt || performance.now()) - started);
    return result || raw;
  } finally {
    state.streamOpen = false;
    state.abortController = null;
    updateChatControls();
  }
}

function friendlyError(error) {
  const message = String(error?.message || error || "Unknown error");
  if (settings.int("Config_ApiProvider", 8) === 5 && /fetch|network|failed|404|model|ECONNREFUSED/i.test(message)) {
    return "Ollamaに接続できなかったわ。Ollamaを起動して、モデルを取得済みか確認して。例: ollama pull llama3.2";
  }
  if (/API Key|401|403/i.test(message)) return "APIキーが受け付けられなかったみたい。CONFIGを確認して。";
  if (/429|quota|rate/i.test(message)) return "リクエストが多すぎるみたい。少し待ってから試して。";
  if (/model|404/i.test(message)) return "そのモデルは見つからなかった。モデル名を確認して。";
  if (/fetch|network|failed/i.test(message)) return "通信に失敗したわ。接続先とネットワークを確認して。";
  return `通信エラーよ。${message.slice(0, 140)}`;
}

async function submitMessage(rawText) {
  const text = rawText.trim();
  if (!text || state.chatState !== "inputReady") return;
  markActivity();
  if (handleDevCommand(text)) return;
  $("#chatInput").value = "";
  stopSpeech();
  state.turnCount += 1;
  state.history.push({ role: "user", content: text });
  addBacklog("user", text);
  memory.totalInteractions = (memory.totalInteractions || 0) + 1;
  memory.lastSessionDate = new Date().toISOString().slice(0, 16).replace("T", " ");
  saveMemory();
  showWaiting();
  const payload = buildPayload(text);
  trimHistory();
  try {
    const raw = await requestAssistant(payload);
    const cleaned = cleanAssistantText(raw);
    for (const fact of cleaned.facts) addFact(fact.text);
    for (const event of cleaned.events) addEpisode(event.text, event.tags);
    memory.recentEmotions = [...memory.recentEmotions, cleaned.emotion].slice(-10);
    saveMemory();
    state.history.push({ role: "assistant", content: cleaned.text });
    trimHistory();
    addBacklog("assistant", cleaned.text);
    recordChatAchievements(cleaned.emotion);
    showDialogue(cleaned.text, cleaned.emotion, { speak: true });
  } catch (error) {
    if (error.name === "AbortError") {
      state.chatState = "inputReady";
      setEmotion("NORMAL");
      updateChatControls();
      return;
    }
    const message = friendlyError(error);
    addBacklog("assistant", message);
    showDialogue(message, "ANGRY", { speak: false });
  }
}

function handleDevCommand(text) {
  if (!text.startsWith("/dev ")) return false;
  unlockAchievement("dev_user");
  $("#chatInput").value = "";
  const parts = text.trim().split(/\s+/);
  if (parts[1] === "emotion" && parts[2] === "help") {
    showDialogue(`使える感情は ${EMOTIONS.join(", ")}, SLEEPING, SNEEZE よ。`, "SMUG");
  } else if (parts[1] === "emotion" && parts[2]) {
    const emotion = parts[2].toUpperCase();
    setEmotion(emotion === "SNEEZE" ? "SURPRISED" : emotion);
    showDialogue(`${emotion} モーションを確認したわ。`, emotion === "SNEEZE" ? "SURPRISED" : emotion);
  } else if (parts[1] === "motion" && parts[2] === "reset") {
    setEmotion("NORMAL"); updateChatControls();
  } else if (parts[1] === "achievements" && parts[2] === "reset") {
    achievementState = { unlocked: [], dates: {}, seenEmotions: [], lastLaunchDate: "", launchStreak: 0 };
    saveAchievements(); renderAchievements(); unlockAchievement("dev_user");
  } else if (parts[1] === "steiner") {
    unlockAchievement("secret_reading_steiner");
    showDialogue("……今、別の世界線の記憶が重なった気がした。", "SURPRISED");
  } else {
    showDialogue("その開発コマンドは知らないわ。/dev emotion help を試して。", "DISGUST");
  }
  return true;
}

function cancelCurrentRequest(updateUi = true) {
  if (state.abortController) state.abortController.abort();
  clearTimeout(state.typingTimer);
  clearInterval(state.waitingTimer);
  if (updateUi && state.chatState !== "inputReady") {
    state.chatState = "inputReady";
    setEmotion("NORMAL");
    updateChatControls();
  }
}

function speakText(text) {
  if (!settings.bool("Config_Experimental_TTS_Enabled") || !("speechSynthesis" in window)) return;
  stopSpeech();
  const chunks = splitForSpeech(text);
  let remaining = chunks.length;
  if (!remaining) return;
  state.speaking = true;
  startLipSync();
  for (const chunk of chunks) {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = LANGUAGES[chatLanguageIndex()].speech;
    utterance.volume = clamp(settings.float("Config_MasterVol", 1) * settings.float("Config_VoiceVol", 1), 0, 1);
    utterance.rate = settings.float("Config_TtsRate", 1);
    utterance.pitch = settings.float("Config_TtsPitch", 1.08);
    utterance.onend = utterance.onerror = () => {
      remaining -= 1;
      if (remaining <= 0) { state.speaking = false; updateMouth(0); }
    };
    speechSynthesis.speak(utterance);
  }
}
function stopSpeech() {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  state.speaking = false;
  updateMouth(0);
}

function toggleSpeechRecognition() {
  if (!settings.bool("Config_Experimental_STT_Enabled")) return;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    showDialogue("このブラウザでは音声認識を使えないみたい。", "SAD");
    return;
  }
  if (state.recording && state.recognition) { state.recognition.stop(); return; }
  const recognition = new Recognition();
  state.recognition = recognition;
  recognition.lang = LANGUAGES[chatLanguageIndex()].speech;
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.onstart = () => { state.recording = true; $("#micButton").classList.add("recording"); $("#micButton").textContent = "■"; };
  recognition.onresult = (event) => {
    const transcript = [...event.results].map((result) => result[0].transcript).join("").trim();
    if (transcript) { $("#chatInput").value = transcript; updateChatControls(); }
  };
  recognition.onerror = () => showDialogue("音声入力に失敗したわ。もう一度試して。", "SAD");
  recognition.onend = () => { state.recording = false; $("#micButton").classList.remove("recording"); $("#micButton").textContent = "🎤"; };
  recognition.start();
  setTimeout(() => { if (state.recording) recognition.stop(); }, 30000);
}

function markActivity() {
  const wasSleeping = state.emotion === "SLEEPING";
  state.lastActivity = Date.now();
  if (wasSleeping) {
    setEmotion("SURPRISED");
    setTimeout(() => { if (state.chatState === "inputReady") setEmotion("NORMAL"); }, 1600);
  }
  clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(() => {
    if (state.appState === "chat" && ["inputReady", "waitForAdvance"].includes(state.chatState) && !state.overlay) {
      setEmotion("SLEEPING");
      updateChatControls();
    }
  }, 60000);
}

function openMenu() {
  if (state.overlay) return;
  state.menuOpen = true;
  $("#appView").classList.add("menu-mode");
  $("#menuPanel").hidden = false;
  $("#menuToggle").textContent = "CLOSE";
  selectMenuItem(state.menuIndex);
}
function closeMenu() {
  state.menuOpen = false;
  $("#appView").classList.remove("menu-mode");
  $("#menuPanel").hidden = true;
  $("#menuToggle").textContent = "MENU";
}
function toggleMenu() { state.menuOpen ? closeMenu() : openMenu(); }
function selectMenuItem(index) {
  state.menuIndex = (index + 9) % 9;
  $$("#menuItems button").forEach((button, buttonIndex) => button.classList.toggle("selected", buttonIndex === state.menuIndex));
}
const MENU_NAV = {
  ArrowUp: [6, 7, 8, 0, 1, 2, 3, 4, 5], ArrowDown: [3, 4, 5, 6, 7, 8, 0, 1, 2],
  ArrowLeft: [2, 0, 1, 5, 3, 4, 8, 6, 7], ArrowRight: [1, 2, 0, 4, 5, 3, 7, 8, 6]
};
function executeMenuAction(action) {
  if (action === "close") { closeMenu(); return; }
  if (action === "screen") { toggleFullscreen(); return; }
  if (action === "logout") { askConfirm("ログアウトしますか？", () => { closeMenu(); setScreen("login"); }); return; }
  if (action === "shutdown") {
    askConfirm("リアルアマデウスを終了しますか？", () => {
      closeMenu(); stopSpeech(); window.close();
      setTimeout(() => { location.hash = "#/"; }, 250);
    });
    return;
  }
  openOverlay(action);
}
function openOverlay(name) {
  closeOverlay();
  state.overlay = name;
  const overlay = $(`[data-overlay="${name}"]`);
  if (overlay) overlay.hidden = false;
  $("#appView").classList.toggle("minigame-open", name === "minigame");
  if (name === "backlog") renderBacklog();
  if (name === "config") loadConfigForm();
  if (name === "status") renderStatus();
  if (name === "achievements") renderAchievements();
  if (name === "minigame") renderMiniGame();
  updateChatControls();
}
function closeOverlay() {
  if (!state.overlay) return;
  const overlay = $(`[data-overlay="${state.overlay}"]`);
  if (overlay) overlay.hidden = true;
  state.overlay = null;
  $("#appView").classList.remove("minigame-open");
  updateChatControls();
  scheduleAutoAdvance();
}
function askConfirm(message, callback) {
  state.confirmCallback = callback;
  state.confirmYes = true;
  $("#confirmMessage").textContent = message;
  $("#confirmOverlay").hidden = false;
  updateConfirmSelection();
}
function updateConfirmSelection() {
  $("#confirmYes").classList.toggle("selected", state.confirmYes);
  $("#confirmNo").classList.toggle("selected", !state.confirmYes);
}
function closeConfirm(accepted) {
  $("#confirmOverlay").hidden = true;
  const callback = state.confirmCallback;
  state.confirmCallback = null;
  if (accepted && callback) callback();
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { /* Fullscreen is unavailable on some mobile browsers. */ }
  settings.set("Config_ScreenMode", document.fullscreenElement ? "0" : "1");
  applySettingsToUi();
}

function renderStatus() {
  updateClocks();
  const { provider, model } = providerSettings();
  const latency = state.latency < 0 ? "--- ms" : `Ping: ${state.latency} ms`;
  const latencyClass = state.latency > 3000 ? "bad" : state.latency > 1000 ? "warn" : "good";
  const unlocked = ACHIEVEMENTS.filter((item) => achievementState.unlocked.includes(item.id)).length;
  $("#statusAchievements").textContent = `★ ACHIEVEMENTS ${unlocked} / ${ACHIEVEMENTS.length}`;
  $("#statusGrid").innerHTML = `
    <div><dt>SYSTEM_VERSION</dt><dd>Real Amadeus Recreation v${VERSION}</dd></div>
    <div><dt>AVATAR_MODEL</dt><dd>SVG Emotion Avatar v1.0</dd></div>
    <div><dt>OPERATOR</dt><dd>${escapeHtml(memory.userName || state.operator)}</dd></div>
    <div><dt>NETWORK</dt><dd class="${navigator.onLine ? "good" : "bad"}">${navigator.onLine ? "ONLINE" : "OFFLINE"}</dd></div>
    <div><dt>LLM_MODEL</dt><dd>${escapeHtml(provider.shortName)} / ${escapeHtml(model)}</dd></div>
    <div><dt>AVERAGE_LATENCY</dt><dd class="${latencyClass}">${latency}</dd></div>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function populateConfigOptions() {
  const languageOptions = LANGUAGES.map((language, index) => `<option value="${index}">${language.label}</option>`).join("");
  $("#configLanguage").innerHTML = languageOptions;
  $("#configChatLanguage").innerHTML = `<option value="0">表示言語と同じ</option>${LANGUAGES.map((language, index) => `<option value="${index + 1}">${language.label}</option>`).join("")}`;
  $("#configProvider").innerHTML = PROVIDERS.map((provider) => `<option value="${provider.id}">${provider.name}</option>`).join("");
}
function captureProviderBuffer() {
  state.providerBuffers[state.configProvider] = {
    apiKey: $("#configApiKey").value,
    model: $("#configModel").value
  };
}
function loadProviderBuffer(providerId) {
  state.configProvider = providerId;
  const buffer = state.providerBuffers[providerId] || {
    apiKey: settings.get(`Config_ApiKey_${providerId}`) || (providerId === settings.int("Config_ApiProvider", 8) ? settings.get("Config_ApiKey") : ""),
    model: settings.get(`Config_ModelName_${providerId}`) || (providerId === settings.int("Config_ApiProvider", 8) ? settings.get("Config_ModelName") : "")
  };
  $("#configApiKey").value = buffer.apiKey || "";
  $("#configModel").value = buffer.model || "";
  $("#configModel").placeholder = providerById(providerId).defaultModel;
  $("#apiKeyRow").hidden = providerId === 5 || providerId === 8;
  $("#modelRow").hidden = providerId === 8;
  $("#openAiCompatibleRows").hidden = providerId !== 0;
  $("#vertexRows").hidden = providerId !== 4;
  $("#ollamaRows").hidden = providerId !== 5;
  updateQuotaBox();
}
async function updateQuotaBox() {
  const box = $("#quotaBox");
  if (state.configProvider !== 8) { box.textContent = ""; return; }
  box.textContent = "FreeAPI / Demo: APIキー不要";
  if (!/^https?:$/.test(location.protocol)) return;
  try {
    const response = await fetch("app/api/chat/quota");
    if (!response.ok) return;
    const data = await response.json();
    box.textContent = data.available
      ? `FreeAPI: ${Number(data.used || 0).toLocaleString()} / ${Number(data.max || 0).toLocaleString()} 回使用（残り ${Number(data.remaining || 0).toLocaleString()} 回）`
      : "FreeAPI: サーバーキー未設定のためDemoで動作します";
  } catch { /* Static hosting uses Demo. */ }
}
function loadConfigForm() {
  state.providerBuffers = {};
  $("#configLanguage").value = String(currentLanguageIndex());
  $("#configChatLanguage").value = settings.get("Config_ChatLanguage", "0");
  $("#configSkipLogin").checked = settings.bool("Config_SkipLogin");
  $("#configSkipLoading").checked = settings.bool("Config_SkipLoading");
  $("#configRightClick").checked = settings.bool("Config_RightClickMenu");
  $("#configEyeTracking").checked = settings.bool("Config_EyeTracking");
  $("#configNotifications").checked = settings.bool("Config_DesktopNotifications");
  $("#configLightweight").checked = settings.bool("Config_LightweightMode");
  $("#configAvatarUrl").value = settings.get("Config_AvatarImageUrl");
  $("#configLive2dEnabled").checked = settings.bool("Config_Live2DEnabled");
  $("#configLive2dCore").value = settings.get("Config_Live2DCorePath", DEFAULT_LIVE2D_CORE);
  $("#configLive2dModel").value = settings.get("Config_Live2DModelPath", DEFAULT_LIVE2D_MODEL);
  $("#configLocalUiEnabled").checked = settings.bool("Config_LocalUiEnabled");
  $("#configLocalUiBase").value = settings.get("Config_LocalUiBasePath", "local-assets/images");
  $("#configTextSpeed").value = settings.get("Config_TextSpeed", "1");
  $("#configAutoMode").checked = settings.bool("Config_AutoMode");
  $("#configAutoSpeed").value = settings.get("Config_AutoSpeed", "3");
  $("#configMasterVol").value = settings.get("Config_MasterVol", "1");
  $("#configBgmVol").value = settings.get("Config_BGMVol", ".8");
  $("#configSeVol").value = settings.get("Config_SEVol", "1");
  $("#configVoiceVol").value = settings.get("Config_VoiceVol", "1");
  $("#configTtsEnabled").checked = settings.bool("Config_Experimental_TTS_Enabled");
  $("#configTtsRate").value = settings.get("Config_TtsRate", "1");
  $("#configTtsPitch").value = settings.get("Config_TtsPitch", "1.08");
  $("#configSttEnabled").checked = settings.bool("Config_Experimental_STT_Enabled");
  $("#configScreenMode").value = settings.get("Config_ScreenMode", "1");
  $("#configResolution").value = settings.get("Config_Resolution", "0");
  $("#configProvider").value = String(settings.int("Config_ApiProvider", 8));
  $("#configWebSearch").checked = settings.bool("Config_WebSearch");
  $("#configOpenAiCompatible").checked = settings.bool("Config_OpenAICompatible");
  $("#configOpenAiBaseUrl").value = settings.get("Config_OpenAIBaseUrl");
  $("#configVertexProject").value = settings.get("Config_VertexProject");
  $("#configVertexLocation").value = settings.get("Config_VertexLocation");
  $("#configOllamaHost").value = settings.get("Config_OllamaHost");
  $("#configRagEnabled").checked = settings.bool("Config_Experimental_RAG_Enabled");
  $("#configRagTopK").value = settings.get("Config_Experimental_RAG_TopK", "5");
  $("#configRagThreshold").value = settings.get("Config_Experimental_RAG_Threshold", ".18");
  $("#configStatus").textContent = "";
  updateConfigOutputs();
  loadProviderBuffer(settings.int("Config_ApiProvider", 8));
}
function updateConfigOutputs() {
  $("#textSpeedOutput").textContent = Number($("#configTextSpeed").value).toFixed(1);
  $("#autoSpeedOutput").textContent = `${Number($("#configAutoSpeed").value).toFixed(1)}s`;
  $$("[data-volume-output]").forEach((output) => {
    output.textContent = `${Math.round(Number(document.getElementById(output.dataset.volumeOutput).value) * 100)}%`;
  });
}
function applyConfigForm() {
  captureProviderBuffer();
  const providerId = Number($("#configProvider").value);
  settings.set("Config_Language", $("#configLanguage").value);
  settings.set("Config_ChatLanguage", $("#configChatLanguage").value);
  settings.set("Config_SkipLogin", $("#configSkipLogin").checked ? "1" : "0");
  settings.set("Config_SkipLoading", $("#configSkipLoading").checked ? "1" : "0");
  settings.set("Config_RightClickMenu", $("#configRightClick").checked ? "1" : "0");
  settings.set("Config_EyeTracking", $("#configEyeTracking").checked ? "1" : "0");
  settings.set("Config_DesktopNotifications", $("#configNotifications").checked ? "1" : "0");
  settings.set("Config_LightweightMode", $("#configLightweight").checked ? "1" : "0");
  settings.set("Config_AvatarImageUrl", $("#configAvatarUrl").value.trim());
  settings.set("Config_Live2DEnabled", $("#configLive2dEnabled").checked ? "1" : "0");
  settings.set("Config_Live2DCorePath", $("#configLive2dCore").value.trim() || DEFAULT_LIVE2D_CORE);
  settings.set("Config_Live2DModelPath", $("#configLive2dModel").value.trim() || DEFAULT_LIVE2D_MODEL);
  settings.set("Config_LocalUiEnabled", $("#configLocalUiEnabled").checked ? "1" : "0");
  settings.set("Config_LocalUiBasePath", $("#configLocalUiBase").value.trim() || "local-assets/images");
  settings.set("Config_TextSpeed", $("#configTextSpeed").value);
  settings.set("Config_AutoMode", $("#configAutoMode").checked ? "1" : "0");
  settings.set("Config_AutoSpeed", $("#configAutoSpeed").value);
  settings.set("Config_MasterVol", $("#configMasterVol").value);
  settings.set("Config_BGMVol", $("#configBgmVol").value);
  settings.set("Config_SEVol", $("#configSeVol").value);
  settings.set("Config_VoiceVol", $("#configVoiceVol").value);
  settings.set("Config_Experimental_TTS_Enabled", $("#configTtsEnabled").checked ? "1" : "0");
  settings.set("Config_TtsRate", $("#configTtsRate").value);
  settings.set("Config_TtsPitch", $("#configTtsPitch").value);
  settings.set("Config_Experimental_STT_Enabled", $("#configSttEnabled").checked ? "1" : "0");
  settings.set("Config_ScreenMode", $("#configScreenMode").value);
  settings.set("Config_Resolution", $("#configResolution").value);
  settings.set("Config_ApiProvider", providerId);
  settings.set("Config_WebSearch", $("#configWebSearch").checked ? "1" : "0");
  settings.set("Config_OpenAICompatible", $("#configOpenAiCompatible").checked ? "1" : "0");
  settings.set("Config_OpenAIBaseUrl", $("#configOpenAiBaseUrl").value.trim());
  settings.set("Config_VertexProject", $("#configVertexProject").value.trim());
  settings.set("Config_VertexLocation", $("#configVertexLocation").value.trim() || "us-central1");
  settings.set("Config_OllamaHost", $("#configOllamaHost").value.trim() || "http://localhost:11434");
  settings.set("Config_Experimental_RAG_Enabled", $("#configRagEnabled").checked ? "1" : "0");
  settings.set("Config_Experimental_RAG_TopK", clamp(Number.parseInt($("#configRagTopK").value, 10) || 5, 1, 20));
  settings.set("Config_Experimental_RAG_Threshold", clamp(Number.parseFloat($("#configRagThreshold").value) || .18, 0, 1));
  for (const [id, buffer] of Object.entries(state.providerBuffers)) {
    settings.set(`Config_ApiKey_${id}`, buffer.apiKey || "");
    settings.set(`Config_ModelName_${id}`, buffer.model || "");
  }
  const current = state.providerBuffers[providerId] || { apiKey: "", model: "" };
  settings.set("Config_ApiKey", current.apiKey || "");
  settings.set("Config_ModelName", current.model || "");
  applySettingsToUi();
  closeOverlay();
  if (($("#configScreenMode").value === "0") !== Boolean(document.fullscreenElement)) toggleFullscreen();
}

function exportConversation() {
  const messages = state.history.filter((message) => message.role !== "system");
  const status = $("#configStatus");
  if (!messages.length) {
    status.textContent = "書き出す会話がありません。";
    status.classList.add("error");
    return;
  }
  const payload = { version: 1, exportedAt: new Date().toISOString(), turnCount: state.turnCount, messages };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `chat_export_${payload.exportedAt.slice(0, 19).replace(/[:.]/g, "-")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  status.textContent = "エクスポート完了";
  status.classList.remove("error");
  unlockAchievement("export_chat");
}
async function importConversation(file) {
  const status = $("#configStatus");
  try {
    const data = JSON.parse(await file.text());
    if (!data || Array.isArray(data) || !Array.isArray(data.messages)) throw new Error("messages配列がありません");
    if (!data.messages.every((message) => message && typeof message.role === "string" && typeof message.content === "string")) {
      throw new Error("role/content形式が不正です");
    }
    state.history = data.messages.map((message) => ({
      role: ["system", "user", "assistant"].includes(message.role) ? message.role : "assistant",
      content: message.content
    })).filter((message) => message.role !== "system");
    state.turnCount = Number(data.turnCount) || state.history.filter((message) => message.role === "user").length;
    state.backlog = [];
    for (const message of state.history) {
      if (message.role === "assistant") splitDialoguePages(message.content).forEach((page) => addBacklog("assistant", page));
      else addBacklog(message.role, message.content);
    }
    state.chatState = "inputReady";
    setEmotion("NORMAL");
    status.textContent = `インポート完了: ${state.turnCount}ターン`;
    status.classList.remove("error");
    unlockAchievement("import_chat");
    updateChatControls();
  } catch (error) {
    status.textContent = `インポート失敗: ${error.message}`;
    status.classList.add("error");
  }
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function startMiniGame() {
  state.miniGame = {
    mode: "playing",
    questions: shuffle(QUIZ_POOL).slice(0, 10).map((question) => ({
      ...question,
      choices: shuffle(question.answers.map((text, index) => ({ text, correct: index === 0 })))
    })),
    index: 0, score: 0, revealed: false, selected: -1
  };
  unlockAchievement("first_game");
  setEmotion("THINKING");
  renderMiniGame();
}
function renderMiniGame() {
  const container = $("#miniGameContent");
  if (!container) return;
  const game = state.miniGame;
  if (game.mode === "menu") {
    container.innerHTML = `<div class="mg-menu"><h3>科学クイズ</h3><p>全10問。観測と推論で、正しい選択肢を見抜いて。</p><button class="mg-primary" id="mgStart" type="button">START</button></div>`;
    $("#mgStart").addEventListener("click", startMiniGame);
    return;
  }
  if (game.mode === "result") {
    const tier = game.score === 10 ? ["SMUG", "全問正解。……認めるわ、見事よ。"]
      : game.score >= 6 ? ["SMILE", "なかなかやるじゃない。観測眼は確かね。"]
      : game.score >= 1 ? ["NORMAL", "悪くない。次は根拠をもう一段深く読みなさい。"]
      : ["DISGUST", "全問外すのも、ある意味才能ね。復習しましょう。"];
    setEmotion(tier[0]);
    container.innerHTML = `<div class="mg-result"><h3>RESULT</h3><p>スコア: ${game.score} / 10</p><p>${tier[1]}</p>
      <button class="mg-primary" id="mgRetry" type="button">RETRY</button><button class="mg-secondary" id="mgMenu" type="button">MENU</button></div>`;
    $("#mgRetry").addEventListener("click", startMiniGame);
    $("#mgMenu").addEventListener("click", () => { game.mode = "menu"; setEmotion("SMILE"); renderMiniGame(); });
    return;
  }
  const question = game.questions[game.index];
  container.innerHTML = `
    <div class="mg-meta"><span>Q${game.index + 1} / 10</span><span>スコア: ${game.score}</span></div>
    <div class="mg-question">${escapeHtml(question.q)}</div>
    <div class="mg-answers">${question.choices.map((choice, index) => {
      const classes = ["mg-answer"];
      if (game.revealed && choice.correct) classes.push("correct");
      if (game.revealed && index === game.selected && !choice.correct) classes.push("wrong");
      return `<button type="button" class="${classes.join(" ")}" data-answer="${index}" ${game.revealed ? "disabled" : ""}>${escapeHtml(choice.text)}</button>`;
    }).join("")}</div>
    ${game.revealed ? `<div class="mg-comment">${escapeHtml(game.comment)}</div>
      <button class="mg-primary mg-next" id="mgNext" type="button">${game.index === 9 ? "結果を見る" : "次へ"}</button>` : ""}`;
  $$("[data-answer]", container).forEach((button) => button.addEventListener("click", () => answerMiniGame(Number(button.dataset.answer))));
  const next = $("#mgNext");
  if (next) next.addEventListener("click", nextMiniGameQuestion);
}
function answerMiniGame(index) {
  const game = state.miniGame;
  if (game.revealed) return;
  const question = game.questions[game.index];
  const choice = question.choices[index];
  game.selected = index;
  game.revealed = true;
  if (choice.correct) {
    game.score += 1;
    game.comment = `正解。${question.comment}`;
    setEmotion("SMILE");
  } else {
    game.comment = `違うわ。正解は「${question.answers[0]}」。${question.comment}`;
    setEmotion("ANGRY");
  }
  speakText(game.comment);
  renderMiniGame();
}
function nextMiniGameQuestion() {
  const game = state.miniGame;
  if (game.index >= 9) {
    game.mode = "result";
    if (game.score > 0) unlockAchievement("game_win");
    if (game.score === 10) unlockAchievement("game_perfect");
  } else {
    game.index += 1;
    game.revealed = false;
    game.selected = -1;
    setEmotion("THINKING");
  }
  renderMiniGame();
}

function isTextInput(target) {
  return target instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
}
function handleKeydown(event) {
  if (state.route !== "app") return;
  markActivity();
  if (event.key === "F11") { event.preventDefault(); toggleFullscreen(); return; }
  if (event.key === "F3") {
    event.preventDefault();
    settings.set("Config_AutoMode", settings.bool("Config_AutoMode") ? "0" : "1");
    applySettingsToUi(); scheduleAutoAdvance();
    return;
  }
  if (!$("#confirmOverlay").hidden) {
    if (["ArrowLeft", "a", "A"].includes(event.key)) { state.confirmYes = false; updateConfirmSelection(); }
    if (["ArrowRight", "d", "D"].includes(event.key)) { state.confirmYes = true; updateConfirmSelection(); }
    if (event.key === "Enter") { event.preventDefault(); closeConfirm(state.confirmYes); }
    if (event.key === "Backspace") { event.preventDefault(); closeConfirm(false); }
    return;
  }
  if (event.ctrlKey && event.key.toLowerCase() === "c" && state.streamOpen) {
    event.preventDefault(); cancelCurrentRequest(); return;
  }
  if (event.key === "Tab" && !state.overlay && state.appState === "chat") {
    event.preventDefault(); toggleMenu(); return;
  }
  if (state.overlay) {
    if (event.key === "Backspace" && !isTextInput(event.target)) { event.preventDefault(); closeOverlay(); }
    if (event.key === "Escape" && ["achievements", "minigame"].includes(state.overlay)) closeOverlay();
    return;
  }
  if (state.menuOpen) {
    const keyMap = { w: "ArrowUp", s: "ArrowDown", a: "ArrowLeft", d: "ArrowRight" };
    const key = keyMap[event.key.toLowerCase()] || event.key;
    if (MENU_NAV[key] && !isTextInput(event.target)) { event.preventDefault(); selectMenuItem(MENU_NAV[key][state.menuIndex]); }
    else if (event.key === "Enter") { event.preventDefault(); executeMenuAction($$("#menuItems button")[state.menuIndex].dataset.menuAction); }
    else if (event.key === "Backspace") { event.preventDefault(); closeMenu(); }
    return;
  }
  if (state.appState === "chat" && event.key === "Enter" && !event.isComposing) {
    if (state.chatState === "inputReady" && $("#chatInput").value.trim()) {
      event.preventDefault(); submitMessage($("#chatInput").value);
    } else if (["typing", "waitForAdvance"].includes(state.chatState)) {
      event.preventDefault(); advanceDialogue();
    }
  }
}

function bindEvents() {
  window.addEventListener("hashchange", applyRoute);
  window.addEventListener("resize", updateStageScale);
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("mousemove", (event) => {
    if (state.route !== "app") return;
    markActivity();
    if (!settings.bool("Config_EyeTracking") || state.emotion === "SLEEPING") return;
    const x = clamp((event.clientX / window.innerWidth - .5) * 2, -.7, .7);
    const y = -clamp((event.clientY / window.innerHeight - .5) * 2, -.7, .7);
    $$(".pupil").forEach((pupil) => { pupil.style.transform = `translate(${x * 8}px, ${-y * 6}px)`; });
    $("#headGroup").style.transform = `rotate(${x * 2.2}deg) translate(${x * 7}px, ${-y * 5}px)`;
  });
  window.addEventListener("mousedown", markActivity);
  window.addEventListener("touchstart", markActivity, { passive: true });
  document.addEventListener("fullscreenchange", () => {
    settings.set("Config_ScreenMode", document.fullscreenElement ? "0" : "1");
    applySettingsToUi();
  });
  $("#siteLanguage").addEventListener("click", () => {
    state.siteLanguage = state.siteLanguage === "ja" ? "en" : "ja";
    applySiteLanguage();
  });
  $("#loginForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const id = $("#loginId").value.trim();
    const password = $("#loginPassword").value.trim();
    if (id && password && (id === "Salieri" || password === "MakiseKurisu")) {
      $("#loginError").textContent = "";
      state.operator = "Salieri";
      startBoot();
    } else {
      $("#loginError").textContent = "ACCESS DENIED";
    }
  });
  $("#skipBootButton").addEventListener("click", finishBoot);
  $("#chatForm").addEventListener("submit", (event) => { event.preventDefault(); submitMessage($("#chatInput").value); });
  $("#chatInput").addEventListener("input", updateChatControls);
  $("#advanceButton").addEventListener("click", advanceDialogue);
  $("#dialogueBox").addEventListener("click", (event) => {
    if (!event.target.closest("button")) advanceDialogue();
  });
  $("#cancelButton").addEventListener("click", () => cancelCurrentRequest());
  $("#micButton").addEventListener("click", toggleSpeechRecognition);
  $("#miniGameButton").addEventListener("click", () => openOverlay("minigame"));
  $("#achievementsButton").addEventListener("click", () => openOverlay("achievements"));
  $("#menuToggle").addEventListener("click", toggleMenu);
  $("#mobileSettingsButton").addEventListener("click", () => openOverlay("config"));
  $("#mobileLogButton").addEventListener("click", () => openOverlay("backlog"));
  $$("#menuItems button").forEach((button, index) => {
    button.addEventListener("mouseenter", () => selectMenuItem(index));
    button.addEventListener("click", () => { selectMenuItem(index); executeMenuAction(button.dataset.menuAction); });
  });
  $$("[data-close-overlay]").forEach((button) => button.addEventListener("click", closeOverlay));
  $$(".overlay").forEach((overlay) => overlay.addEventListener("mousedown", (event) => {
    if (event.target === overlay && overlay.id !== "confirmOverlay") closeOverlay();
  }));
  $("#statusAchievements").addEventListener("click", () => openOverlay("achievements"));
  $$("#configTabs button").forEach((button) => button.addEventListener("click", () => {
    $$("#configTabs button").forEach((item) => item.classList.toggle("active", item === button));
    $$("[data-config-panel]").forEach((panel) => { panel.hidden = panel.dataset.configPanel !== button.dataset.configTab; });
  }));
  $("#configProvider").addEventListener("change", (event) => {
    captureProviderBuffer();
    loadProviderBuffer(Number(event.target.value));
  });
  $("#configForm").addEventListener("submit", (event) => event.preventDefault());
  $("#configForm").addEventListener("input", updateConfigOutputs);
  $("#configCancel").addEventListener("click", closeOverlay);
  $("#configApply").addEventListener("click", applyConfigForm);
  $("#exportButton").addEventListener("click", exportConversation);
  $("#importButton").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    if (file) await importConversation(file);
    event.target.value = "";
  });
  $("#confirmYes").addEventListener("click", () => closeConfirm(true));
  $("#confirmNo").addEventListener("click", () => closeConfirm(false));
  $("#confirmYes").addEventListener("mouseenter", () => { state.confirmYes = true; updateConfirmSelection(); });
  $("#confirmNo").addEventListener("mouseenter", () => { state.confirmYes = false; updateConfirmSelection(); });
  $("#appView").addEventListener("contextmenu", (event) => {
    event.preventDefault();
    if (!isMobileLayout() && settings.bool("Config_RightClickMenu") && !state.overlay && state.appState === "chat") toggleMenu();
  });
  window.addEventListener("beforeunload", stopSpeech);
}

generateBinary($("#binaryField"), 4, 40);
state.siteLanguage = LANGUAGES[currentLanguageIndex()].code === "ja" ? "ja" : "en";
applySiteLanguage();
bindEvents();
applyRoute();
updateClocks();
setInterval(updateClocks, 50);
markActivity();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
