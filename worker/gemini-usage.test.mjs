import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAiEngine } from './ai-engine.mjs';
import { createEnvManager } from './env.mjs';
import {
  estimateCostUsd,
  recordGeminiUsage,
  summarizeGeminiUsage,
  usageFromResponse,
} from './gemini-usage.mjs';

const usageMetadata = {
  promptTokenCount: 1000,
  candidatesTokenCount: 200,
  thoughtsTokenCount: 50,
  cachedContentTokenCount: 100,
  totalTokenCount: 1250,
};

test('usage: tanpa usageMetadata tidak mencatat dan tidak mengarang', () => {
  assert.equal(usageFromResponse({}, { source: 'saran-inbox', model: 'gemini-3.5-flash-lite' }), null);
  assert.equal(usageFromResponse({ usageMetadata: { promptTokenCount: 1.5 } }, { source: 'saran-inbox', model: 'x' }), null);
  const rec = usageFromResponse({ usageMetadata }, { source: 'preview', model: 'gemini-3.5-flash-lite' });
  assert.equal(rec.promptTokenCount, 1000);
  assert.equal(rec.thoughtsTokenCount, 50);
  assert.equal(rec.cachedContentTokenCount, 100);
  assert.equal(rec.totalTokenCount, 1250);
});

test('biaya perkiraan memakai harga model dan cache', () => {
  const rec = usageFromResponse(
    { usageMetadata },
    { source: 'chatbot', model: 'gemini-3.5-flash-lite', at: '2026-12-28T05:00:00.000Z' },
  );
  const expected = (900 * 0.3 + 100 * 0.03 + 250 * 2.5) / 1_000_000;
  assert.equal(estimateCostUsd(rec), expected);
  const unknown = usageFromResponse({ usageMetadata }, { source: 'saran-inbox', model: 'model-asing' });
  assert.equal(estimateCostUsd(unknown), null);
});

test('simpan atomik, ringkas per fitur, dan tidak membocorkan rahasia', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-chat-usage-'));
  const file = path.join(dir, 'gemini-usage.json');
  const before = summarizeGeminiUsage(file);
  assert.equal(before.calls, 0);
  assert.equal(before.startedAt, null);

  recordGeminiUsage(file, { usageMetadata }, { source: 'saran-inbox', model: 'gemini-3.5-flash-lite', at: '2026-12-28T01:00:00.000Z' });
  recordGeminiUsage(file, { usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } }, {
    source: 'preview',
    model: 'gemini-3.5-flash-lite',
    at: '2026-12-28T02:00:00.000Z',
  });
  recordGeminiUsage(file, { candidates: [] }, { source: 'chatbot', model: 'gemini-3.5-flash-lite' });

  const sum = summarizeGeminiUsage(file, Date.parse('2026-12-28T10:00:00+07:00'), path.join(dir, 'gemini-meta.json'));
  assert.equal(sum.calls, 2);
  assert.equal(sum.tokens.total, 1265);
  assert.equal(sum.bySource.find((row) => row.source === 'saran-inbox').calls, 1);
  assert.equal(sum.bySource.find((row) => row.source === 'preview').tokens.total, 15);
  assert.equal(sum.today.calls, 2);
  assert.equal(sum.billing.status, 'gratis');
  assert.equal(sum.billing.label, 'API Gemini: gratis');
  assert.equal(sum.costIdr, 0);
  assert.ok(sum.estimateCostIdr > 0);
  assert.match(sum.pricing.note, /perkiraan/i);
  assert.match(sum.billing.verifiedNote, /Free tier akun sabaksentrals/);
  const text = JSON.stringify(sum);
  assert.equal(text.includes('GEMINI_API_KEY'), false);
  assert.equal(text.includes('AIza'), false);

  const disk = JSON.parse(fs.readFileSync(file, 'utf-8'));
  assert.equal(disk.records.length, 2);
});

test('panggilan Gemini mencatat usageMetadata asli per fitur', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urus-chat-ai-'));
  const geminiEnvPath = path.join(dir, 'gemini.env');
  fs.writeFileSync(geminiEnvPath, 'GEMINI_API_KEY=AIzaSyTESTSECRETKEY_DO_NOT_LEAK_9876\n', 'utf8');
  const env = createEnvManager({ geminiEnvPath, channelsSecretPath: path.join(dir, 'channels.json') });
  const usageFile = path.join(dir, 'gemini-usage.json');
  const engine = createAiEngine({
    env,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Halo Kak, stok masih ada.' }] } }],
        usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 12, thoughtsTokenCount: 3, totalTokenCount: 55 },
      }),
    }),
    recordUsage: (response, meta) => recordGeminiUsage(usageFile, response, meta),
  });

  const preview = await engine.generatePreviewReply({
    text: 'stok ready?',
    aiSettings: { enabled: true, businessName: 'Urus', persona: 'ramah', primaryModel: 'gemini-3.5-flash-lite', fallbackModel: 'gemini-3.5-flash' },
    source: 'preview',
  });
  assert.equal(preview.source, 'gemini');
  const chatbot = await engine.generatePreviewReply({
    text: 'harga?',
    aiSettings: { enabled: true, primaryModel: 'gemini-3.5-flash-lite', fallbackModel: 'gemini-3.5-flash' },
    source: 'chatbot',
  });
  assert.equal(chatbot.source, 'gemini');
  const sum = summarizeGeminiUsage(usageFile, Date.now(), path.join(dir, 'gemini-meta.json'));
  assert.equal(sum.bySource.find((row) => row.source === 'preview').tokens.total, 55);
  assert.equal(sum.bySource.find((row) => row.source === 'chatbot').calls, 1);
  assert.equal(JSON.stringify(sum).includes('AIzaSyTESTSECRETKEY_DO_NOT_LEAK_9876'), false);
});
