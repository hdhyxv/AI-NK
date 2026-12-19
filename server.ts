import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const getChatApiKey = (): string =>
  (process.env.NK_CHAT_API_KEY || process.env.GEMINI_API_KEY || '').trim();

const getImageApiKey = (): string =>
  (process.env.NK_IMAGE_API_KEY || process.env.GEMINI_API_KEY || '').trim();

const createAiClient = (apiKey: string): GoogleGenAI =>
  new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  isImage?: boolean;
  isAudio?: boolean;
  base64?: string;
  textContent?: string;
}

interface IncomingHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatRequestBody {
  history?: IncomingHistoryMessage[];
  prompt?: string;
  attachments?: IncomingAttachment[];
  systemInstruction?: string;
  mode?: 'image' | 'canvas' | 'research' | 'learning' | null;
  useWebSearch?: boolean;
}

interface ImageRequestBody {
  prompt?: string;
  ratio?: string;
}

const RATIO_DIMS: Record<string, [number, number]> = {
  '1:1': [1024, 1024],
  '9:16': [720, 1280],
  '16:9': [1280, 720],
  '4:3': [1024, 768],
  '3:4': [768, 1024],
};

function sanitizeSvgMarkup(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function buildContentBlocks(text: string, attachments: IncomingAttachment[] = []): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];
  for (const att of attachments.slice(0, 6)) {
    const mime = String(att.mimeType || 'application/octet-stream');
    if (att.base64 && typeof att.base64 === 'string') {
      if (mime.startsWith('image/') || att.isImage) {
        blocks.push({ type: 'image', mime_type: mime, data: att.base64 });
      } else if (mime.startsWith('audio/') || att.isAudio) {
        blocks.push({ type: 'audio', mime_type: mime, data: att.base64 });
      } else if (mime === 'application/pdf') {
        blocks.push({ type: 'document', mime_type: 'application/pdf', data: att.base64 });
      }
    } else if (att.textContent && typeof att.textContent === 'string') {
      const safeName = String(att.name || 'file').slice(0, 120);
      blocks.push({ type: 'text', text: `Attached file (${safeName}):\n${att.textContent.slice(0, 20000)}` });
    }
  }
  const cleanText = String(text || '').trim();
  if (cleanText) {
    blocks.push({ type: 'text', text: cleanText });
  } else if (blocks.length > 0) {
    blocks.push({ type: 'text', text: 'Please analyze the attached file.' });
  }
  return blocks;
}

function buildErrorMessage(err: unknown, service: 'chat' | 'image'): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Request failed');
  const lower = raw.toLowerCase();
  const hasKey = service === 'image' ? Boolean(getImageApiKey()) : Boolean(getChatApiKey());
  if (!hasKey) {
    return {
      status: 503,
      message:
        service === 'image'
          ? 'NK Image service is not configured yet. Add NK_IMAGE_API_KEY in Settings > Secrets.'
          : 'NK Chat service is not configured yet. Add NK_CHAT_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'NK API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: raw.replace(/gemini/gi, 'NK').slice(0, 400) };
}

function sendSseEvent(res: Response, payload: Record<string, unknown>): void {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      engine: 'nk-built-in',
      chatConfigured: Boolean(getChatApiKey()),
      imageConfigured: Boolean(getImageApiKey()),
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatRequestBody;
    const prompt = String(body.prompt || '').trim();
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const history = Array.isArray(body.history) ? body.history : [];
    const systemInstruction = String(body.systemInstruction || '').trim();
    const mode = body.mode || null;
    const hasAudio = attachments.some((a) => a.isAudio || String(a.mimeType || '').startsWith('audio/'));
    const useWebSearch = Boolean(body.useWebSearch) && !hasAudio;

    if (!prompt && attachments.length === 0) {
      res.status(400).json({ error: 'Message prompt or attachment is required.' });
      return;
    }

    const chatKey = getChatApiKey();
    if (!chatKey) {
      res.status(503).json({
        error: 'NK Chat service is not configured yet. Add NK_CHAT_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const chatAi = createAiClient(chatKey);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    const inputSteps: Array<Record<string, unknown>> = [];
    for (const msg of history.slice(-12)) {
      const txt = String(msg?.text || '').trim();
      if (!txt) continue;
      const clipped = txt.length > 3500 ? `${txt.slice(0, 3500)}\n...[trimmed]` : txt;
      if (msg.role === 'user') {
        inputSteps.push({ type: 'user_input', content: [{ type: 'text', text: clipped }] });
      } else if (msg.role === 'assistant') {
        inputSteps.push({ type: 'model_output', content: [{ type: 'text', text: clipped }] });
      }
    }

    const latestBlocks = buildContentBlocks(prompt, attachments);
    const interactionInput =
      inputSteps.length > 0
        ? [...inputSteps, { type: 'user_input', content: latestBlocks }]
        : latestBlocks.length === 1 && latestBlocks[0].type === 'text'
          ? String(latestBlocks[0].text)
          : latestBlocks;

    const runStream = async (withSearch: boolean) => {
      const params: Record<string, unknown> = {
        model: 'gemini-helium',
        input: interactionInput,
        stream: true,
        store: false,
        generation_config: {
          thinking_level: mode === 'research' ? 'high' : mode === 'canvas' ? 'medium' : 'low',
        },
      };
      if (systemInstruction) params.system_instruction = systemInstruction;
      if (withSearch) params.tools = [{ type: 'google_search' }];

      const stream = await chatAi.interactions.create(params as Parameters<typeof chatAi.interactions.create>[0]);
      const sourceMap = new Map<string, { url: string; title?: string }>();
      let emittedText = false;

      for await (const rawEvent of stream as AsyncIterable<Record<string, unknown>>) {
        if (closed) break;
        const eventType = String(rawEvent.event_type || '');
        if (eventType === 'step.delta') {
          const delta = rawEvent.delta as Record<string, unknown> | undefined;
          if (delta && delta.type === 'text' && typeof delta.text === 'string' && delta.text) {
            emittedText = true;
            sendSseEvent(res, { type: 'delta', text: delta.text });
          }
        } else if (eventType === 'interaction.completed') {
          const interaction = rawEvent.interaction as { steps?: Array<Record<string, unknown>> } | undefined;
          for (const step of interaction?.steps || []) {
            if (step.type === 'model_output' && Array.isArray(step.content)) {
              for (const block of step.content as Array<Record<string, unknown>>) {
                if (block.type === 'text' && Array.isArray(block.annotations)) {
                  for (const ann of block.annotations as Array<Record<string, unknown>>) {
                    if (ann.type === 'url_citation' && typeof ann.url === 'string') {
                      sourceMap.set(ann.url, {
                        url: ann.url,
                        title: typeof ann.title === 'string' ? ann.title : undefined,
                      });
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (sourceMap.size > 0 && !closed) {
        sendSseEvent(res, { type: 'sources', sources: Array.from(sourceMap.values()) });
      }
      return emittedText;
    };

    try {
      let emitted = false;
      try {
        emitted = await runStream(useWebSearch);
      } catch (firstErr) {
        if (useWebSearch && !closed) {
          emitted = await runStream(false);
        } else {
          throw firstErr;
        }
      }

      if (!emitted && !closed) {
        sendSseEvent(res, { type: 'error', error: 'NK AI returned an empty response. Please try again.' });
      }
      if (!closed) {
        sendSseEvent(res, { type: 'done' });
      }
    } catch (err) {
      if (!closed) {
        const mapped = buildErrorMessage(err, 'chat');
        sendSseEvent(res, { type: 'error', error: mapped.message });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  app.post('/api/image', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ImageRequestBody;
    const prompt = String(body.prompt || '').trim();
    const ratio = body.ratio && RATIO_DIMS[body.ratio] ? body.ratio : '1:1';
    const [width, height] = RATIO_DIMS[ratio];

    if (!prompt) {
      res.status(400).json({ error: 'Please describe the image you want to create.' });
      return;
    }

    const imageKey = getImageApiKey();
    if (!imageKey) {
      res.status(503).json({
        error: 'NK Image service is not configured yet. Add NK_IMAGE_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const imageAi = createAiClient(imageKey);

    try {
      const svgPrompt = [
        `Create a rich, detailed, multi-layered editorial vector SVG artwork for: "${prompt}".`,
        `Output ONLY valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> markup.`,
        'Use lush gradients, radial lighting, atmospheric depth, layered shapes, and clean composition.',
        'Never include <script>, <foreignObject>, inline event handlers, external URLs, or markdown fences.',
      ].join(' ');

      const interaction = await imageAi.interactions.create({
        model: 'gemini-helium',
        input: svgPrompt,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const rawText = interaction.output_text || '';
      const match = rawText.match(/<svg[\s\S]*?<\/svg>/i);
      if (!match) {
        res.status(502).json({ error: 'Could not generate SVG artwork for that prompt. Try being more descriptive.' });
        return;
      }

      const safeSvg = sanitizeSvgMarkup(match[0]);
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(safeSvg, 'utf-8').toString('base64')}`;
      res.json({
        dataUrl,
        caption: `Created vector artwork (${ratio})`,
        ratio,
      });
    } catch (err) {
      const mapped = buildErrorMessage(err, 'image');
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NK AI server running at http://localhost:${PORT}`);
  });
}

void startServer();
