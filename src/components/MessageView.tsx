import { Fragment, useState, type ReactNode } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Pencil,
  RefreshCw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import {
  extractCanvasAppTitle,
  extractStandaloneHtmlBlock,
  isSafeHttpUrl,
  stripHtmlCodeBlocks,
} from '../utils/helpers';

interface MessageViewProps {
  message: ChatMessage;
  isLatest: boolean;
  isLastAssistant: boolean;
  activeChatTitle: string;
  speakingMsgId: string | null;
  onCopy: (text: string) => void;
  onSpeak: (msgId: string, text: string) => void;
  onRate: (msgId: string, rating: 'up' | 'down') => void;
  onRegenerate: () => void;
  onEditUser: (msg: ChatMessage) => void;
  onOpenCanvas: (html: string) => void;
  onDownloadCanvasHtml: (html: string) => void;
  onDownloadCanvasApk: (html: string) => void;
  onOpenLightbox: (src: string) => void;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}_${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={key} className="inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--accent-light)', textDecoration: 'underline' }}
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function CodeBlock({
  lang,
  code,
  onCopy,
}: {
  lang: string;
  code: string;
  onCopy: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="code-wrap">
      <div className="code-head">
        <span>{(lang || 'code').toUpperCase()}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 font-medium"
          style={{ color: 'var(--accent-light)' }}
          onClick={() => {
            onCopy(code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function MarkdownContent({
  markdown,
  onCopy,
}: {
  markdown: string;
  onCopy: (text: string) => void;
}) {
  const codeBlocks: Array<{ lang: string; code: string }> = [];
  const replaced = String(markdown || '').replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: String(lang || ''), code: String(code || '').trimEnd() });
    return `\n@@CODE_BLOCK_${idx}@@\n`;
  });

  const lines = replaced.split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    const codeMatch = trimmed.match(/^@@CODE_BLOCK_(\d+)@@$/);
    if (codeMatch) {
      const block = codeBlocks[Number(codeMatch[1])];
      if (block) {
        nodes.push(<CodeBlock key={`cb_${i}`} lang={block.lang} code={block.code} onCopy={onCopy} />);
      }
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      nodes.push(<hr key={`hr_${i}`} />);
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      nodes.push(<h3 key={`h3_${i}`}>{renderInline(trimmed.slice(4), `h3_${i}`)}</h3>);
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      nodes.push(<h2 key={`h2_${i}`}>{renderInline(trimmed.slice(3), `h2_${i}`)}</h2>);
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      nodes.push(<h1 key={`h1_${i}`}>{renderInline(trimmed.slice(2), `h1_${i}`)}</h1>);
      i++;
      continue;
    }
    if (trimmed.startsWith('> ')) {
      nodes.push(<blockquote key={`bq_${i}`}>{renderInline(trimmed.slice(2), `bq_${i}`)}</blockquote>);
      i++;
      continue;
    }

    if (/^[-*] /.test(trimmed)) {
      const items: ReactNode[] = [];
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) {
        items.push(<li key={`ul_${i}`}>{renderInline(lines[i].trim().slice(2), `ul_${i}`)}</li>);
        i++;
      }
      nodes.push(<ul key={`ulist_${i}`}>{items}</ul>);
      continue;
    }

    if (/^\d+\. /.test(trimmed)) {
      const items: ReactNode[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i].trim())) {
        items.push(
          <li key={`ol_${i}`}>{renderInline(lines[i].trim().replace(/^\d+\. /, ''), `ol_${i}`)}</li>
        );
        i++;
      }
      nodes.push(<ol key={`olist_${i}`}>{items}</ol>);
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3} |> |[-*] |\d+\. |---+$|@@CODE_BLOCK_\d+@@$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    nodes.push(
      <p key={`p_${i}`}>
        {paraLines.map((line, li) => (
          <Fragment key={`pl_${i}_${li}`}>
            {li > 0 && <br />}
            {renderInline(line, `p_${i}_${li}`)}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className="assistant-body">{nodes}</div>;
}

export function MessageView({
  message,
  isLatest,
  isLastAssistant,
  activeChatTitle,
  speakingMsgId,
  onCopy,
  onSpeak,
  onRate,
  onRegenerate,
  onEditUser,
  onOpenCanvas,
  onDownloadCanvasHtml,
  onDownloadCanvasApk,
  onOpenLightbox,
}: MessageViewProps) {
  const [showCanvasCode, setShowCanvasCode] = useState(false);

  if (message.role === 'user') {
    return (
      <div className={`msg-row flex flex-col gap-1.5 items-end w-full ${isLatest ? 'user-latest' : ''}`}>
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 justify-end">
            {message.attachments.map((att) =>
              att.isImage && att.dataUrl ? (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => onOpenLightbox(att.dataUrl!)}
                  aria-label={`Preview ${att.name}`}
                >
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-[108px] h-[108px] rounded-[13px] object-cover"
                    style={{ border: '1px solid var(--border-subtle)' }}
                  />
                </button>
              ) : (
                <span
                  key={att.id}
                  className="text-xs px-2.5 py-1.5 rounded-lg"
                  style={{
                    background: 'var(--bg-850)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {att.name}
                </span>
              )
            )}
          </div>
        )}
        {message.text && <div className="user-bubble">{message.text}</div>}
        <button type="button" className="msg-action-btn" onClick={() => onEditUser(message)}>
          <Pencil size={12} />
          <span>Edit</span>
        </button>
      </div>
    );
  }

  const htmlCode = message.text ? extractStandaloneHtmlBlock(message.text) : '';
  const isCanvasApp = Boolean(htmlCode) && (message.mode === 'canvas' || /<!doctype\s+html|<html[\s>]/i.test(htmlCode));
  const isStreamingCanvas = Boolean(
    message.isLoading && (message.mode === 'canvas' || /```html|<!doctype\s+html/i.test(message.text || ''))
  );
  const isSpeaking = speakingMsgId === message.id;

  const formattedStamp = (() => {
    const d = new Date(message.createdAt || Date.now());
    return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
  })();

  return (
    <div className={`msg-row flex flex-col gap-2 items-start w-full ${isLatest ? 'assistant-latest' : ''}`}>
      {message.isLoading && !message.text ? (
        <div className="thinking-pill" role="status" aria-live="polite">
          <span className="dot-pulse" />
          <span>
            {message.mode === 'image'
              ? 'Creating vector artwork...'
              : message.mode === 'canvas'
                ? 'Building Canvas app...'
                : message.mode === 'research'
                  ? 'Researching...'
                  : 'Thinking...'}
          </span>
        </div>
      ) : isStreamingCanvas ? (
        <div
          className="w-full max-w-[460px] rounded-2xl p-4"
          style={{ background: 'var(--bg-850)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--accent-light)' }}>
            Creating App in Canvas
          </div>
          <div className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
            {activeChatTitle || 'Interactive Web App'}
          </div>
        </div>
      ) : (
        <>
          {message.generatedImageUrl && (
            <button
              type="button"
              className="block max-w-full"
              onClick={() => onOpenLightbox(message.generatedImageUrl!)}
              aria-label="Open generated artwork"
            >
              <img
                src={message.generatedImageUrl}
                alt="Generated artwork"
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[380px] rounded-2xl block"
                style={{ border: '1px solid var(--border-subtle)' }}
              />
            </button>
          )}

          {isCanvasApp && !message.isLoading ? (
            <>
              {stripHtmlCodeBlocks(message.text) && (
                <MarkdownContent markdown={stripHtmlCodeBlocks(message.text)} onCopy={onCopy} />
              )}
              <div
                className="w-full max-w-[480px] rounded-2xl p-4 flex flex-col gap-3 mt-1"
                style={{ background: 'var(--bg-850)', border: '1px solid var(--border-subtle)' }}
              >
                <div>
                  <div className="text-xs font-semibold" style={{ color: '#34D399' }}>
                    Canvas app ready
                  </div>
                  <div className="text-[15.5px] font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                    {extractCanvasAppTitle(htmlCode, activeChatTitle)}
                  </div>
                </div>
                <div
                  className="flex items-center justify-between gap-2 pt-3 flex-wrap"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      className="btn-primary !min-h-[36px] !px-4 !py-1.5 text-xs"
                      onClick={() => onOpenCanvas(htmlCode)}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
                      onClick={() => setShowCanvasCode((prev) => !prev)}
                    >
                      {showCanvasCode ? 'Hide Code' : 'Code'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
                      onClick={() => onDownloadCanvasHtml(htmlCode)}
                    >
                      HTML
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
                      onClick={() => onDownloadCanvasApk(htmlCode)}
                    >
                      Android ZIP
                    </button>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {formattedStamp}
                  </span>
                </div>
              </div>
              {showCanvasCode && <CodeBlock lang="html" code={htmlCode} onCopy={onCopy} />}
            </>
          ) : (
            message.text && <MarkdownContent markdown={message.text} onCopy={onCopy} />
          )}

          {message.sources && message.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              <span>Sources:</span>
              {message.sources.slice(0, 5).map((src, idx) =>
                isSafeHttpUrl(src.url) ? (
                  <a
                    key={`${src.url}_${idx}`}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: 'var(--accent-light)' }}
                  >
                    <span>{src.title || new URL(src.url).hostname}</span>
                    <ExternalLink size={11} />
                  </a>
                ) : null
              )}
            </div>
          )}

          {!message.isLoading && message.text && (
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <button
                type="button"
                className="msg-action-btn"
                onClick={() => onCopy(message.text)}
                aria-label="Copy response"
              >
                <Copy size={13} />
                <span>Copy</span>
              </button>
              <button
                type="button"
                className={`msg-action-btn ${isSpeaking ? 'active' : ''}`}
                onClick={() => onSpeak(message.id, message.text)}
                aria-label={isSpeaking ? 'Stop audio playback' : 'Listen to response'}
              >
                {isSpeaking ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                className={`msg-action-btn ${message.rating === 'up' ? 'active' : ''}`}
                onClick={() => onRate(message.id, 'up')}
                aria-label="Good answer"
              >
                <ThumbsUp size={13} />
              </button>
              <button
                type="button"
                className={`msg-action-btn ${message.rating === 'down' ? 'active' : ''}`}
                onClick={() => onRate(message.id, 'down')}
                aria-label="Bad answer"
              >
                <ThumbsDown size={13} />
              </button>
              {isLastAssistant && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={onRegenerate}
                  aria-label="Regenerate response"
                >
                  <RefreshCw size={13} />
                  <span>Regenerate</span>
                </button>
              )}
              {htmlCode && !isCanvasApp && (
                <button
                  type="button"
                  className="msg-action-btn"
                  style={{ color: 'var(--accent-indigo)' }}
                  onClick={() => onOpenCanvas(htmlCode)}
                >
                  <Code2 size={13} />
                  <span>Open in Canvas</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
