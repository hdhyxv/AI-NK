import { useEffect, useRef, type KeyboardEvent } from 'react';
import {
  ArrowUp,
  AudioLines,
  BookOpen,
  Download,
  FileText,
  FlaskConical,
  Folder,
  GraduationCap,
  Image as ImageIcon,
  Mic,
  Palette,
  Plus,
  Square,
  X,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  type AspectRatio,
  type AssistantMode,
  type Attachment,
} from '../types';

interface InputDockProps {
  value: string;
  onChange: (v: string) => void;
  onSendOrStop: () => void;
  isGenerating: boolean;
  activeMode: AssistantMode;
  onSelectMode: (mode: AssistantMode) => void;
  selectedRatio: AspectRatio;
  onSelectRatio: (r: AspectRatio) => void;
  pendingAttachments: Attachment[];
  onRemoveAttachment: (id: string) => void;
  plusOpen: boolean;
  onTogglePlus: (force?: boolean) => void;
  isListening: boolean;
  isRecording: boolean;
  voiceBannerText: string;
  micLang: 'en-IN' | 'hi-IN';
  onToggleMic: () => void;
  onToggleMicLang: () => void;
  onStartLiveVoice: () => void;
  onToggleAudioRecord: () => void;
  onStopVoice: () => void;
  onPickFiles: (accept: string, isImage: boolean) => void;
  onOpenProjects: () => void;
  onOpenNotebooks: () => void;
  onOpenCanvas: () => void;
  onOpenInstallInfo: () => void;
}

const MODE_LABELS: Record<Exclude<AssistantMode, null>, string> = {
  image: 'Create Vector Art On',
  canvas: 'Smart Canvas On',
  research: 'Deep Research On',
  learning: 'Guided Learning On',
};

export function InputDock({
  value,
  onChange,
  onSendOrStop,
  isGenerating,
  activeMode,
  onSelectMode,
  selectedRatio,
  onSelectRatio,
  pendingAttachments,
  onRemoveAttachment,
  plusOpen,
  onTogglePlus,
  isListening,
  isRecording,
  voiceBannerText,
  micLang,
  onToggleMic,
  onToggleMicLang,
  onStartLiveVoice,
  onToggleAudioRecord,
  onStopVoice,
  onPickFiles,
  onOpenProjects,
  onOpenNotebooks,
  onOpenCanvas,
  onOpenInstallInfo,
}: InputDockProps) {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const voiceActive = isListening || isRecording;

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }, [value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating) onSendOrStop();
    }
  };

  return (
    <footer className="input-dock-wrap">
      <div className="w-full max-w-[720px] relative flex flex-col gap-2">
        {voiceActive && (
          <div
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl"
            style={{
              background: 'rgba(37, 99, 235, 0.16)',
              border: '1px solid rgba(96, 165, 250, 0.45)',
            }}
          >
            <span className="text-[13px] truncate" style={{ color: 'var(--text-primary)' }}>
              {voiceBannerText}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                className="btn-secondary !min-h-[32px] !px-3 !py-1 text-xs"
                onClick={onToggleMicLang}
              >
                {micLang === 'hi-IN' ? 'हिं' : 'EN'}
              </button>
              <button
                type="button"
                className="!min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold text-white"
                style={{ background: 'var(--danger)' }}
                onClick={onStopVoice}
              >
                Stop
              </button>
            </div>
          </div>
        )}

        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs"
                style={{
                  background: 'var(--bg-850)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="max-w-[160px] truncate">{att.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() => onRemoveAttachment(att.id)}
                  className="hover:opacity-100 opacity-75"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        {activeMode === 'image' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
              Ratio
            </span>
            {ASPECT_RATIOS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onSelectRatio(r)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] transition-colors"
                style={{
                  background: selectedRatio === r ? 'var(--accent)' : 'var(--bg-850)',
                  border: `1px solid ${selectedRatio === r ? 'var(--accent-light)' : 'var(--border-subtle)'}`,
                  color: selectedRatio === r ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                {r}
              </button>
            ))}
          </div>
        )}

        {activeMode && (
          <div className="flex items-center justify-between px-1 text-xs">
            <span className="font-semibold" style={{ color: 'var(--accent-light)' }}>
              {MODE_LABELS[activeMode]}
            </span>
            <div className="flex items-center gap-3">
              {activeMode === 'canvas' && (
                <button
                  type="button"
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--accent-indigo)' }}
                  onClick={onOpenCanvas}
                >
                  Open Editor
                </button>
              )}
              <button
                type="button"
                className="hover:underline"
                style={{ color: 'var(--text-muted)' }}
                onClick={() => onSelectMode(null)}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        <div
          id="plusPopover"
          className={`plus-popover ${plusOpen ? 'open' : ''}`}
          role="menu"
          aria-label="Workspace tools"
        >
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.02s' }}
            onClick={() => {
              onTogglePlus(false);
              onStartLiveVoice();
            }}
          >
            <Mic size={18} style={{ color: '#34D399' }} />
            <span>Voice mode (talk)</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.05s' }}
            onClick={() => {
              onTogglePlus(false);
              onPickFiles('image/*', true);
            }}
          >
            <ImageIcon size={18} style={{ color: '#3B82F6' }} />
            <span>Photos</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.08s' }}
            onClick={() => {
              onTogglePlus(false);
              onToggleAudioRecord();
            }}
          >
            <AudioLines size={18} style={{ color: '#38BDF8' }} />
            <span>Record audio note</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.11s' }}
            onClick={() => {
              onTogglePlus(false);
              onSelectMode('image');
              window.setTimeout(() => taRef.current?.focus(), 30);
            }}
          >
            <Palette size={18} style={{ color: '#EC4899' }} />
            <span>Create Vector Art</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.14s' }}
            onClick={() => {
              onTogglePlus(false);
              onPickFiles('.pdf,.txt,.json,.csv,.md,.html,.js,.ts,.py', false);
            }}
          >
            <FileText size={18} style={{ color: '#FACC15' }} />
            <span>Files &amp; study material</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.17s' }}
            onClick={() => {
              onTogglePlus(false);
              onOpenProjects();
            }}
          >
            <Folder size={18} style={{ color: '#3B82F6' }} />
            <span>Projects</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.2s' }}
            onClick={() => {
              onTogglePlus(false);
              onSelectMode('canvas');
              window.setTimeout(() => taRef.current?.focus(), 30);
            }}
          >
            <Palette size={18} style={{ color: '#A855F7' }} />
            <span>Smart Canvas</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.23s' }}
            onClick={() => {
              onTogglePlus(false);
              onOpenNotebooks();
            }}
          >
            <BookOpen size={18} style={{ color: '#C084FC' }} />
            <span>Notebooks</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.26s' }}
            onClick={() => {
              onTogglePlus(false);
              onSelectMode('research');
              window.setTimeout(() => taRef.current?.focus(), 30);
            }}
          >
            <FlaskConical size={18} style={{ color: '#38BDF8' }} />
            <span>Deep Research</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.29s' }}
            onClick={() => {
              onTogglePlus(false);
              onSelectMode('learning');
              window.setTimeout(() => taRef.current?.focus(), 30);
            }}
          >
            <GraduationCap size={18} style={{ color: '#34D399' }} />
            <span>Guided Learning</span>
          </button>
          <button
            type="button"
            className="plus-row"
            style={{ animationDelay: '0.32s' }}
            onClick={() => {
              onTogglePlus(false);
              onOpenInstallInfo();
            }}
          >
            <Download size={18} style={{ color: '#34D399' }} />
            <span>Install on phone</span>
          </button>
        </div>

        <div className="input-pill">
          <button
            type="button"
            id="plusMenuBtn"
            className={`round-btn ${plusOpen ? 'plus-open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlus();
            }}
            aria-label="Open tools menu"
            aria-expanded={plusOpen}
          >
            <Plus size={19} strokeWidth={2.2} />
          </button>

          <textarea
            ref={taRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask NK AI"
            aria-label="Message NK AI"
            className="flex-1 bg-transparent border-none outline-none resize-none min-h-[42px] max-h-[140px] py-2.5 px-1.5 text-[15px] leading-snug"
            style={{ color: 'var(--text-primary)' }}
          />

          <button
            type="button"
            className={`round-btn ${voiceActive ? 'danger' : 'mic'}`}
            onClick={onToggleMic}
            aria-label={voiceActive ? 'Stop voice input' : 'Start voice input'}
          >
            {voiceActive ? <Square size={15} fill="currentColor" /> : <Mic size={18} />}
          </button>

          <button
            type="button"
            id="sendOrStopBtn"
            className={`round-btn ${isGenerating ? 'danger' : 'accent'}`}
            onClick={onSendOrStop}
            aria-label={isGenerating ? 'Stop generating' : 'Send message'}
          >
            {isGenerating ? (
              <Square size={15} fill="currentColor" />
            ) : (
              <ArrowUp size={19} strokeWidth={2.4} />
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
