import type { Ask, Reply } from '../src/ray/shop.ts';
import { fallback, prepare, validate } from './prompt.ts';

export const MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash';
export const OPERATION = 'sadovaya.reply';
export async function chat(a: Ask, secret: string, cancel: AbortSignal, typing: () => void): Promise<Reply> {
  const { messages, data } = prepare(a);
  const payload = JSON.stringify({
    model: MODEL,
    messages,
    reasoning_effort: 'none',
    max_tokens: 350,
    temperature: 0.45,
    response_format: { type: 'json_object' },
    stream: true,
    stream_options: { include_usage: true },
  });
  // Under 20 KB of input and 350 output tokens with a conservative per-turn reservation.
  if (Buffer.byteLength(payload) > 19800 || !secret.trim()) return fallback(a);
  const started = Date.now();
  let text = '',
    prompt = 0,
    completion = 0,
    status = 'error',
    model = MODEL,
    reason = '';
  try {
    const r = await fetch('https://api.deepinfra.com/v1/openai/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret.trim() },
      signal: AbortSignal.any([cancel, AbortSignal.timeout(10500)]),
      body: payload,
    });
    if (!r.ok || !r.body) {
      status = 'http_' + r.status;
      await r.body?.cancel();
      return fallback(a);
    }
    const decoder = new TextDecoder();
    let buffer = '';
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === '[DONE]') continue;
        const event = JSON.parse(raw);
        if (event.usage) {
          prompt = event.usage.prompt_tokens;
          completion = event.usage.completion_tokens;
        }
        if (event.model) model = event.model;
        const choice = event.choices?.[0];
        if (choice?.finish_reason) reason = choice.finish_reason;
        const token = choice?.delta?.content;
        if (!token) continue;
        if (!text) typing();
        text += token;
      }
    }
    const result = reason === 'length' ? null : validate(a, text, data);
    status = result ? 'ok' : 'validation_error';
    return result ? { ...result, source: result.source ?? 'model' } : { ...fallback(a), source: 'local' };
  } catch (e) {
    status = cancel.aborted ? 'cancelled' : e instanceof Error ? e.name : 'failure';
    return fallback(a);
  } finally {
    console.log(
      JSON.stringify({
        event: 'llm.token_usage',
        operation: OPERATION,
        provider: 'deepinfra',
        model,
        input_tokens: prompt,
        output_tokens: completion,
        status,
        stop_reason: reason,
        duration_ms: Date.now() - started,
      })
    );
  }
}
