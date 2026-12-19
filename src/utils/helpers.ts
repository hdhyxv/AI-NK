import type { AssistantMode } from '../types';

export function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function dobFormat(raw: string, deleting = false): string {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 8);
  let out = d.slice(0, 2);
  if (d.length > 2) out += '/' + d.slice(2, 4);
  if (d.length > 4) out += '/' + d.slice(4);
  if (!deleting && (d.length === 2 || d.length === 4)) {
    out += '/';
  }
  return out;
}

export function validDob(v: string): boolean {
  const m = String(v || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return false;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const now = new Date();
  if (mo < 1 || mo > 12 || d < 1 || y < now.getFullYear() - 120) return false;
  const dt = new Date(y, mo - 1, d);
  if (dt.getMonth() !== mo - 1 || dt.getDate() !== d) return false;
  return dt <= now;
}

export function isCreatorQuery(text: string): boolean {
  return (
    /\b(who\s+(made|created|built|developed|owns)|who\s+is\s+your\s+(creator|developer|owner|maker)|creator\s+of\s+(you|nk\s*ai)|kisne\s+banaya|banane\s*wala)\b/i.test(
      text
    ) ||
    /किसने.{0,14}बनाया|बनाने\s*वाला|तुम्हारा\s*(मालिक|निर्माता|क्रिएटर)|आपका\s*(मालिक|निर्माता|क्रिएटर)/.test(text)
  );
}

export function isImageIntent(text: string, activeMode: AssistantMode): boolean {
  if (activeMode === 'image') return true;
  if (activeMode) return false;
  const verbs = /(create|generate|make|draw|paint|design|banao|bnana|banado|bna\s*do)/i;
  const nouns = /(image|photo|pic|picture|art|wallpaper|logo|poster|tasveer|chitra)/i;
  return (verbs.test(text) && nouns.test(text)) || /इमेज|फोटो|तस्वीर/.test(text);
}

export function needsFreshWebSearch(text: string): boolean {
  return /\b(latest|today|now|news|current|price|score|weather|live|recent|update|2025|2026|who is|kaun hai)\b|aaj|abhi|taaza|ताज़ा|आज|अभी|समाचार|खबर/i.test(
    text || ''
  );
}

export function extractStandaloneHtmlBlock(text: string): string {
  const raw = String(text || '');
  const matches = Array.from(raw.matchAll(/(`{3,})\s*(?:html|htm)?\s*\n([\s\S]*?)\1/gi));
  for (const match of matches) {
    const body = (match[2] || '').trim();
    if (/<!doctype\s+html|<html[\s>]|<[a-z][\s\S]*>/i.test(body) && /html/i.test(match[0].slice(0, 14))) {
      return body;
    }
  }
  const simple = raw.match(/```html\s*([\s\S]*?)```/i);
  if (simple && simple[1] && simple[1].trim()) return simple[1].trim();
  const docMatch = raw.match(/<!doctype\s+html[\s\S]*?<\/html>/i) || raw.match(/<html[\s>][\s\S]*?<\/html>/i);
  return docMatch ? docMatch[0].trim() : '';
}

export function stripHtmlCodeBlocks(text: string): string {
  return String(text || '')
    .replace(/(`{3,})\s*(?:html|htm)?[\s\S]*?\1/gi, '')
    .replace(/(?:^|\n)\s*html\s*\n<!doctype\s+html[\s\S]*?<\/html>\s*`*/gi, '')
    .replace(/<!doctype\s+html[\s\S]*?<\/html>\s*`*/gi, '')
    .replace(/<html[\s>][\s\S]*?<\/html>\s*`*/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractCanvasAppTitle(htmlCode: string, fallback = 'NK Canvas App'): string {
  const titleMatch = htmlCode.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = htmlCode.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const rawAppName = ((titleMatch && titleMatch[1]) || (h1Match && h1Match[1]) || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (rawAppName && !/^(document|untitled|index|app)$/i.test(rawAppName)) {
    return rawAppName.slice(0, 56);
  }
  return fallback && fallback !== 'New Chat' ? fallback : 'NK Canvas App';
}

export function stripMarkdownForSpeech(md: string): string {
  return String(md || '')
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function chunkSpeechText(text: string, maxLen = 210): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const s of sentences) {
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current ? current + ' ' : '') + s;
    } else {
      if (current) chunks.push(current);
      current = s.slice(0, maxLen);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function sanitizeSvg(rawSvg: string): string {
  return rawSvg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export function safeSlug(name: string, fallback = 'chat'): string {
  return (
    String(name || '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || fallback
  );
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function escapeXmlAttr(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function brandCanvasHtml(html: string, appName: string): string {
  let out = String(html || '');
  const safeName = escapeXmlAttr(appName);
  const tags = [
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="theme-color" content="#0A172A">',
    `<meta name="application-name" content="${safeName}">`,
    '<meta property="og:site_name" content="NK AI">',
    `<meta property="og:title" content="${safeName}">`,
  ];
  if (/<meta[^>]+name=["']viewport["']/i.test(out)) tags.shift();
  const inject = tags.join('\n');
  if (/<head[^>]*>/i.test(out)) out = out.replace(/<head[^>]*>/i, (m) => `${m}\n${inject}`);
  else if (/<html[^>]*>/i.test(out)) out = out.replace(/<html[^>]*>/i, (m) => `${m}\n<head>\n${inject}\n</head>`);
  else out = `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="UTF-8">\n${inject}\n</head>\n<body>\n${out}\n</body>\n</html>`;
  if (!/<title/i.test(out)) out = out.replace(/<\/head>/i, `<title>${safeName}</title>\n</head>`);
  return out;
}
