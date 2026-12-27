import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanAssistantText, demoReply, extractMemoryCommands, lexicalSearch,
  parseEmotion, splitDialoguePages, splitForSpeech
} from "../src/core.js";

test("parses and strips emotion tags", () => {
  assert.equal(parseEmotion("[smile] hello"), "SMILE");
  assert.deepEqual(cleanAssistantText("[WINK] 了解。"), {
    emotion: "WINK", text: "了解。", facts: [], events: []
  });
});

test("extracts memory commands without leaking them into display text", () => {
  const result = extractMemoryCommands('覚えた。[SAVE_FACT: {"content":"名前はテスト"}] [SAVE_EVENT: {"summary":"起動した","tags":["test"]}]');
  assert.equal(result.text, "覚えた。");
  assert.equal(result.facts[0].text, "名前はテスト");
  assert.deepEqual(result.events[0], { text: "起動した", tags: ["test"] });
});

test("splits dialogue into advanceable pages", () => {
  assert.deepEqual(splitDialoguePages("そうね。あなたは？"), ["そうね。", "あなたは？"]);
  assert.deepEqual(splitDialoguePages("Hello. How are you?"), ["Hello.", "How are you?"]);
});

test("splits speech and keeps the final fragment", () => {
  assert.deepEqual(splitForSpeech("了解。次へ進む"), ["了解。", "次へ進む"]);
});

test("lexical RAG finds related Japanese memory", () => {
  const results = lexicalSearch("好きな飲み物は何？", [
    { content: "ユーザーはコーヒーが好き" },
    { content: "ユーザーは東京に住んでいる" }
  ], { threshold: 0.05 });
  assert.equal(results[0].content, "ユーザーはコーヒーが好き");
});

test("demo mode remembers a supplied name through a memory command", () => {
  const reply = demoReply([{ role: "user", content: "私の名前はテストです" }], {});
  assert.match(reply, /\[SAVE_FACT:/);
  assert.match(reply, /テスト/);
});
