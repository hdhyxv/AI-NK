import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ChevronRight,
  Lock,
  MoreVertical,
  Play,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  VOICE_PRESETS,
  type ActivityItem,
  type AnimLevel,
  type ChatThread,
  type NotebookItem,
  type ProjectItem,
  type ResponseLanguage,
  type ThemeId,
  type UserProfile,
} from '../types';
import {
  dobFormat,
  extractCanvasAppTitle,
  safeSlug,
  validDob,
} from '../utils/helpers';
import { downloadCanvasHtmlFile, downloadCanvasProjectZip } from '../utils/zip';
import { NkEmblem } from './NkEmblem';

function CloseBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="modal-close-sq" onClick={onClick} aria-label={label}>
      <X size={16} />
    </button>
  );
}

/* ===== Profile & Settings Modal ===== */
interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  avatarSrc: string;
  theme: ThemeId;
  animLevel: AnimLevel;
  soundEnabled: boolean;
  speakingMsgId: string | null;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
  onPickAvatar: () => void;
  onResetAvatar: () => void;
  onSetTheme: (t: ThemeId) => void;
  onSetAnim: (a: AnimLevel) => void;
  onSetSound: (on: boolean) => void;
  onPreviewVoice: (presetKey: string, lang: ResponseLanguage) => void;
  onExportBackup: () => void;
  onImportBackup: (ev: ChangeEvent<HTMLInputElement>) => void;
  onOpenActivity: () => void;
}

export function ProfileModal({
  open,
  profile,
  avatarSrc,
  theme,
  animLevel,
  soundEnabled,
  speakingMsgId,
  onClose,
  onSave,
  onPickAvatar,
  onResetAvatar,
  onSetTheme,
  onSetAnim,
  onSetSound,
  onPreviewVoice,
  onExportBackup,
  onImportBackup,
  onOpenActivity,
}: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [dob, setDob] = useState(profile.dob);
  const [dobError, setDobError] = useState(false);
  const [language, setLanguage] = useState<ResponseLanguage>(profile.language);
  const [webSearch, setWebSearch] = useState(profile.webSearch);
  const [instructions, setInstructions] = useState(profile.customInstructions);
  const [memory, setMemory] = useState(profile.memory);
  const [voicePreset, setVoicePreset] = useState(profile.voicePreset);

  useEffect(() => {
    if (!open) return;
    setName(profile.name || 'NK User');
    setDob(validDob(profile.dob) ? profile.dob : '');
    setDobError(false);
    setLanguage(profile.language || 'English');
    setWebSearch(profile.webSearch !== false);
    setInstructions(profile.customInstructions || '');
    setMemory(profile.memory || '');
    setVoicePreset(profile.voicePreset || 'male_aarav');
  }, [open, profile]);

  const maleVoices = VOICE_PRESETS.filter((v) => v.gender === 'male');
  const femaleVoices = VOICE_PRESETS.filter((v) => v.gender === 'female');

  if (!open) return null;

  return (
    <div className={`modal-overlay fullscreen-modal ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="NK Profile and Settings">
      <div className="modal-card fullscreen-card">
        <div className="modal-head">
          <div>
            <h3 className="text-[17px] font-bold m-0" style={{ color: 'var(--text-primary)' }}>
              NK Profile &amp; Settings
            </h3>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              NK built-in · Memory · Voices · Themes
            </div>
          </div>
          <CloseBtn onClick={onClose} label="Close settings" />
        </div>

        <div className="modal-body">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="avatar-circle !w-14 !h-14">
              {avatarSrc ? (
                <img src={avatarSrc} alt="Profile avatar" referrerPolicy="no-referrer" />
              ) : (
                <NkEmblem size={56} />
              )}
            </div>
            <button type="button" className="btn-primary" onClick={onPickAvatar}>
              Change Photo
            </button>
            <button type="button" className="btn-secondary" onClick={onResetAvatar}>
              Reset NK
            </button>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Name</span>
            <input
              type="text"
              className="field-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Date of Birth (DD/MM/YYYY)
            </span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              className="field-input"
              value={dob}
              placeholder="DD/MM/YYYY"
              onChange={(e) => {
                const deleting = (e.nativeEvent as InputEvent)?.inputType?.startsWith('delete') || false;
                const formatted = dobFormat(e.target.value, deleting);
                setDob(formatted);
                if (formatted.length === 10) setDobError(!validDob(formatted));
                else setDobError(false);
              }}
              onBlur={() => setDobError(dob.trim().length > 0 && !validDob(dob.trim()))}
            />
            <span className="text-xs" style={{ color: dobError ? 'var(--danger-text)' : 'var(--text-muted)' }}>
              {dobError
                ? 'Enter a valid past date as DD/MM/YYYY.'
                : 'Type only numbers — slashes are inserted automatically.'}
            </span>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Response Language
            </span>
            <select
              className="field-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ResponseLanguage)}
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="Hinglish">Hinglish</option>
            </select>
          </label>

          <label
            className="flex items-center justify-between gap-3 p-3.5 rounded-2xl cursor-pointer"
            style={{ background: 'var(--bg-850)', border: '1px solid var(--border-subtle)' }}
          >
            <div>
              <div className="text-[13.5px] font-semibold">Tap Sounds</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Subtle audio feedback on taps and replies
              </div>
            </div>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => onSetSound(e.target.checked)}
              className="w-5 h-5"
              style={{ accentColor: 'var(--accent)' }}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Animations
            </span>
            <select
              className="field-select"
              value={animLevel}
              onChange={(e) => onSetAnim(e.target.value as AnimLevel)}
            >
              <option value="full">Full (infinite aurora &amp; effects)</option>
              <option value="light">Light (balanced)</option>
              <option value="off">Off (static)</option>
            </select>
          </label>

          <label
            className="flex items-center justify-between gap-3 p-3.5 rounded-2xl cursor-pointer"
            style={{ background: 'var(--bg-850)', border: '1px solid var(--border-subtle)' }}
          >
            <div>
              <div className="text-[13.5px] font-semibold">Web Search Grounding</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Use live Web Search for latest info and citations
              </div>
            </div>
            <input
              type="checkbox"
              checked={webSearch}
              onChange={(e) => setWebSearch(e.target.checked)}
              className="w-5 h-5"
              style={{ accentColor: 'var(--accent)' }}
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Theme</span>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'classic', label: 'Classic', bg: 'linear-gradient(135deg,#0A172A,#2563EB)' },
                { id: 'night', label: 'Night', bg: 'linear-gradient(135deg,#17212B,#5288C1)' },
                { id: 'day', label: 'Day', bg: 'linear-gradient(135deg,#FFFFFF,#3390EC)' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSetTheme(item.id)}
                  className={`theme-card ${theme === item.id ? 'selected' : ''}`}
                >
                  <span
                    className="w-full h-9 rounded-[10px] block"
                    style={{ background: item.bg, border: '1px solid rgba(128,128,128,0.32)' }}
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Custom Instructions
            </span>
            <textarea
              className="field-textarea min-h-[88px] resize-y"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="How should NK AI respond to you?"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Saved Memory
            </span>
            <textarea
              className="field-textarea min-h-[88px] resize-y"
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              placeholder="Important details for NK AI to remember..."
            />
          </label>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Listen Voice
              </span>
              <button
                type="button"
                className="btn-secondary !min-h-[32px] !px-3.5 !py-1 text-xs"
                onClick={() => onPreviewVoice(voicePreset, language)}
              >
                {speakingMsgId === 'nk_preview' ? 'Stop' : 'Preview'}
              </button>
            </div>
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Male voices</div>
            <div className="grid grid-cols-3 gap-2">
              {maleVoices.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => {
                    setVoicePreset(v.key);
                    onPreviewVoice(v.key, language);
                  }}
                  className={`voice-card ${voicePreset === v.key ? 'selected' : ''}`}
                >
                  <span
                    className="w-6 h-6 rounded-full grid place-items-center mb-0.5"
                    style={{
                      background: voicePreset === v.key ? 'var(--accent-vivid)' : 'var(--bg-800)',
                      color: voicePreset === v.key ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    <UserRound size={13} />
                  </span>
                  <span className="text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>{v.name}</span>
                  <span className="text-[10.5px] leading-tight" style={{ color: 'var(--text-muted)' }}>{v.style}</span>
                </button>
              ))}
            </div>
            <div className="text-xs font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>Female voices</div>
            <div className="grid grid-cols-3 gap-2">
              {femaleVoices.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => {
                    setVoicePreset(v.key);
                    onPreviewVoice(v.key, language);
                  }}
                  className={`voice-card ${voicePreset === v.key ? 'selected' : ''}`}
                >
                  <span
                    className="w-6 h-6 rounded-full grid place-items-center mb-0.5"
                    style={{
                      background: voicePreset === v.key ? 'var(--accent-vivid)' : 'var(--bg-800)',
                      color: voicePreset === v.key ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    <UserRound size={13} />
                  </span>
                  <span className="text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>{v.name}</span>
                  <span className="text-[10.5px] leading-tight" style={{ color: 'var(--text-muted)' }}>{v.style}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button type="button" className="btn-secondary flex-1 !rounded-2xl" onClick={onExportBackup}>
              Export Backup JSON
            </button>
            <label className="btn-secondary flex-1 !rounded-2xl cursor-pointer">
              <span>Import Backup JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={onImportBackup}
              />
            </label>
          </div>

          <button
            type="button"
            className="btn-secondary w-full !justify-between !rounded-2xl"
            onClick={onOpenActivity}
          >
            <span>My Activity</span>
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onSave({
                ...profile,
                name: name.trim() || 'NK User',
                dob: validDob(dob.trim()) ? dob.trim() : '',
                language,
                voicePreset,
                customInstructions: instructions.trim(),
                memory: memory.trim(),
                webSearch,
              });
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== Projects Modal ===== */
export function ProjectsModal({
  open,
  projects,
  activeProjectId,
  onClose,
  onCreate,
  onSelect,
  onDelete,
}: {
  open: boolean;
  projects: ProjectItem[];
  activeProjectId: string | null;
  onClose: () => void;
  onCreate: (title: string, desc: string, lock: boolean) => void;
  onSelect: (p: ProjectItem) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [lock, setLock] = useState(false);

  if (!open) return null;

  return (
    <div className={`modal-overlay fullscreen-modal ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Projects">
      <div className="modal-card fullscreen-card">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Projects</h3>
          <CloseBtn onClick={onClose} label="Close projects" />
        </div>
        <div className="modal-body">
          <input
            type="text"
            className="field-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Project name..."
          />
          <textarea
            className="field-textarea min-h-[88px] resize-y"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Project instructions or context..."
          />
          <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={lock}
              onChange={(e) => setLock(e.target.checked)}
              className="w-4 h-4"
              style={{ accentColor: 'var(--accent)' }}
            />
            <span>Lock with 4-digit PIN</span>
          </label>
          <button
            type="button"
            className="btn-primary self-start"
            onClick={() => {
              if (!title.trim()) return;
              onCreate(title.trim(), desc.trim(), lock);
              setTitle('');
              setDesc('');
              setLock(false);
            }}
          >
            Create Project
          </button>

          <div className="flex flex-col gap-2 mt-2">
            {projects.length === 0 ? (
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No projects created yet.
              </div>
            ) : (
              projects.map((p) => (
                <div key={p.id} className={`nav-item ${p.id === activeProjectId ? 'active' : ''}`}>
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    {p.isLocked && <Lock size={14} style={{ color: 'var(--accent-amber)' }} />}
                    <span className="truncate font-medium">{p.title}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      className="btn-secondary !min-h-[34px] !px-3 !py-1 text-xs"
                      onClick={() => {
                        onSelect(p);
                        onClose();
                      }}
                    >
                      {p.id === activeProjectId ? 'Active' : 'Open'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete project ${p.title}`}
                      className="icon-mini !w-8 !h-8"
                      onClick={() => onDelete(p.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== Notebooks Modal ===== */
export function NotebooksModal({
  open,
  notebooks,
  activeNotebookId,
  onClose,
  onCreate,
  onToggle,
  onDelete,
}: {
  open: boolean;
  notebooks: NotebookItem[];
  activeNotebookId: string | null;
  onClose: () => void;
  onCreate: (title: string, content: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  if (!open) return null;

  return (
    <div className={`modal-overlay fullscreen-modal ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Notebooks">
      <div className="modal-card fullscreen-card">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Notebooks</h3>
          <CloseBtn onClick={onClose} label="Close notebooks" />
        </div>
        <div className="modal-body">
          <input
            type="text"
            className="field-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notebook title..."
          />
          <textarea
            className="field-textarea min-h-[110px] resize-y"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Study notes or reference context..."
          />
          <button
            type="button"
            className="btn-primary self-start"
            onClick={() => {
              if (!title.trim()) return;
              onCreate(title.trim(), content.trim());
              setTitle('');
              setContent('');
            }}
          >
            Create Notebook
          </button>

          <div className="flex flex-col gap-2 mt-2">
            {notebooks.length === 0 ? (
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No notebooks yet.
              </div>
            ) : (
              notebooks.map((n) => (
                <div key={n.id} className={`nav-item ${n.id === activeNotebookId ? 'active' : ''}`}>
                  <span className="truncate font-medium flex-1">{n.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      className="btn-secondary !min-h-[34px] !px-3 !py-1 text-xs"
                      onClick={() => onToggle(n.id)}
                    >
                      {n.id === activeNotebookId ? 'Active' : 'Use'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete notebook ${n.title}`}
                      className="icon-mini !w-8 !h-8"
                      onClick={() => onDelete(n.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== Smart Canvas Modal ===== */
export function CanvasModal({
  open,
  code,
  onChangeCode,
  onClose,
  onToast,
}: {
  open: boolean;
  code: string;
  onChangeCode: (next: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [viewMode, setViewMode] = useState<'split' | 'code' | 'preview'>('split');
  const [srcDoc, setSrcDoc] = useState(code);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setSrcDoc(code);
      setViewMode(window.innerWidth <= 720 ? 'preview' : 'split');
      setMenuOpen(false);
    }
  }, [open, code]);

  const appName = extractCanvasAppTitle(code, 'NK Canvas App');

  if (!open) return null;

  return (
    <div
      className={`modal-overlay fullscreen-modal ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Smart Canvas"
      onClick={() => menuOpen && setMenuOpen(false)}
    >
      <div className="modal-card fullscreen-card wide">
        <div className="modal-head flex-wrap">
          <h3 className="text-[17px] font-bold m-0">Smart Canvas</h3>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {(['split', 'code', 'preview'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`canvas-tab-btn ${viewMode === m ? 'active' : ''}`}
                onClick={() => {
                  setViewMode(m);
                  if (m === 'preview') setSrcDoc(code);
                }}
              >
                {m === 'split' ? 'Split' : m === 'code' ? 'Code' : 'Preview'}
              </button>
            ))}
            <button
              type="button"
              className="btn-primary !min-h-[36px] !px-4 !py-1.5 text-xs"
              onClick={() => setSrcDoc(code)}
            >
              <Play size={13} fill="currentColor" />
              <span>Run</span>
            </button>
            <div className="relative">
              <button
                type="button"
                className="canvas-tab-btn !px-2"
                aria-label="Download options"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
              >
                <MoreVertical size={16} />
              </button>
              {menuOpen && (
                <div
                  className="absolute right-0 top-[calc(100%+8px)] min-w-[190px] rounded-2xl p-1.5 flex flex-col gap-0.5 z-50 shadow-2xl"
                  style={{ background: 'var(--bg-900)', border: '1px solid var(--border-subtle)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="text-left px-3.5 py-2.5 rounded-xl text-sm font-medium hover:opacity-90"
                    style={{ color: 'var(--text-primary)' }}
                    onClick={() => {
                      const f = downloadCanvasProjectZip(code, appName, true);
                      setMenuOpen(false);
                      onToast(`Saved ${f}`);
                    }}
                  >
                    Download Android ZIP
                  </button>
                  <button
                    type="button"
                    className="text-left px-3.5 py-2.5 rounded-xl text-sm font-medium hover:opacity-90"
                    style={{ color: 'var(--text-primary)' }}
                    onClick={() => {
                      const f = downloadCanvasProjectZip(code, appName, false);
                      setMenuOpen(false);
                      onToast(`Saved ${f}`);
                    }}
                  >
                    Download Web ZIP
                  </button>
                  <button
                    type="button"
                    className="text-left px-3.5 py-2.5 rounded-xl text-sm font-medium hover:opacity-90"
                    style={{ color: 'var(--text-primary)' }}
                    onClick={() => {
                      const f = downloadCanvasHtmlFile(code, appName);
                      setMenuOpen(false);
                      onToast(`Saved ${f}`);
                    }}
                  >
                    Download HTML
                  </button>
                </div>
              )}
            </div>
            <CloseBtn onClick={onClose} label="Close Smart Canvas" />
          </div>
        </div>
        <div className="modal-body !p-3">
          <div className={`canvas-split mode-${viewMode}`}>
            <textarea
              className="canvas-editor"
              value={code}
              onChange={(e) => onChangeCode(e.target.value)}
              aria-label="HTML code editor"
              spellCheck={false}
            />
            <iframe
              title="Smart Canvas preview"
              className="canvas-frame"
              sandbox="allow-scripts"
              srcDoc={srcDoc}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===== Activity Modal ===== */
export function ActivityModal({
  open,
  activities,
  onClose,
}: {
  open: boolean;
  activities: ActivityItem[];
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className={`modal-overlay fullscreen-modal ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="My Activity">
      <div className="modal-card fullscreen-card">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">My Activity</h3>
          <CloseBtn onClick={onClose} label="Close activity" />
        </div>
        <div className="modal-body">
          {activities.length === 0 ? (
            <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
              No recorded activity yet.
            </div>
          ) : (
            activities.map((a, idx) => (
              <div
                key={`${a.time}_${idx}`}
                className="p-3.5 rounded-2xl"
                style={{ background: 'var(--bg-850)', border: '1px solid var(--border-subtle)' }}
              >
                <div className="text-sm font-semibold">
                  {a.title} · {a.type}
                </div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {a.detail} · {a.time}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== PIN Modal ===== */
export function PinModal({
  open,
  title,
  subtitle,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  error: string;
  onConfirm: (pin: string) => void;
  onClose: () => void;
}) {
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (open) setPin('');
  }, [open]);

  if (!open) return null;

  return (
    <div className={`modal-overlay ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-card !max-w-[360px]">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">{title}</h3>
          <CloseBtn onClick={onClose} label="Close PIN dialog" />
        </div>
        <div className="modal-body">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{subtitle}</div>
          <input
            type="password"
            maxLength={4}
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onConfirm(pin);
            }}
            placeholder="••••"
            aria-label="4-digit PIN"
            className="field-input text-center text-xl tracking-[0.45em]"
          />
          {error && <div className="text-xs" style={{ color: 'var(--danger-text)' }}>{error}</div>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => onConfirm(pin)}>Confirm</button>
        </div>
      </div>
    </div>
  );
}

/* ===== Rename Chat Modal ===== */
export function RenameChatModal({
  open,
  initialTitle,
  onSave,
  onClose,
}: {
  open: boolean;
  initialTitle: string;
  onSave: (title: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialTitle);

  useEffect(() => {
    if (open) setValue(initialTitle);
  }, [open, initialTitle]);

  if (!open) return null;

  return (
    <div className={`modal-overlay ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Rename chat">
      <div className="modal-card !max-w-[380px]">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Rename Chat</h3>
          <CloseBtn onClick={onClose} label="Close rename dialog" />
        </div>
        <div className="modal-body">
          <input
            type="text"
            className="field-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && value.trim()) onSave(value.trim());
            }}
            placeholder="Chat title..."
            aria-label="Chat title"
          />
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => value.trim() && onSave(value.trim())}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== Edit Message Modal ===== */
export function EditMessageModal({
  open,
  initialText,
  onSubmit,
  onClose,
}: {
  open: boolean;
  initialText: string;
  onSubmit: (text: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialText);

  useEffect(() => {
    if (open) setValue(initialText);
  }, [open, initialText]);

  if (!open) return null;

  return (
    <div className={`modal-overlay ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Edit message">
      <div className="modal-card !max-w-[440px]">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Edit Message</h3>
          <CloseBtn onClick={onClose} label="Close edit dialog" />
        </div>
        <div className="modal-body">
          <textarea
            className="field-textarea min-h-[110px] resize-y"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Edit your prompt..."
            aria-label="Edit your prompt"
          />
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => value.trim() && onSubmit(value.trim())}>
            Resend
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== Chat Options Modal ===== */
export function ChatOptionsModal({
  open,
  chat,
  onLockToggle,
  onRename,
  onDelete,
  onClose,
}: {
  open: boolean;
  chat: ChatThread | null;
  onLockToggle: (chat: ChatThread) => void;
  onRename: (chat: ChatThread) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className={`modal-overlay ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Chat options" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card !max-w-[380px]">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Chat Options</h3>
          <CloseBtn onClick={onClose} label="Close chat options" />
        </div>
        <div className="modal-body gap-2.5">
          {chat && (
            <>
              <div className="text-sm text-center pb-1 truncate" style={{ color: 'var(--text-muted)' }}>
                {chat.title || 'New Chat'}
              </div>
              <button
                type="button"
                className="btn-secondary w-full !h-12 !rounded-2xl"
                onClick={() => {
                  onClose();
                  onLockToggle(chat);
                }}
              >
                {chat.isLocked ? 'Unlock Chat' : 'Lock Chat'}
              </button>
              <button
                type="button"
                className="btn-secondary w-full !h-12 !rounded-2xl"
                onClick={() => {
                  onClose();
                  onRename(chat);
                }}
              >
                Rename Chat
              </button>
              <button
                type="button"
                className="btn-secondary w-full !h-12 !rounded-2xl"
                style={{ color: 'var(--danger-text)' }}
                onClick={() => {
                  onClose();
                  onDelete(chat.id);
                }}
              >
                Delete Chat
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== Lightbox Modal ===== */
export function LightboxModal({
  src,
  onClose,
}: {
  src: string | null;
  onClose: () => void;
}) {
  if (!src) return null;
  const isSvg = src.startsWith('data:image/svg+xml');
  return (
    <div
      className={`modal-overlay ${src ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {src && (
        <div className="flex flex-col items-center gap-3">
          <img
            src={src}
            alt="Full preview"
            referrerPolicy="no-referrer"
            className="max-w-[92vw] max-h-[80dvh] rounded-2xl"
            style={{ border: '1px solid var(--border-subtle)' }}
          />
          <div className="flex gap-2.5">
            <a
              href={src}
              download={`nk-ai-${safeSlug('artwork')}.${isSvg ? 'svg' : 'png'}`}
              className="btn-primary"
            >
              Download Image
            </a>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ===== Install App Modal ===== */
export function InstallAppModal({
  open,
  canPromptInstall,
  onInstall,
  onClose,
}: {
  open: boolean;
  canPromptInstall: boolean;
  onInstall: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className={`modal-overlay ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Install NK AI">
      <div className="modal-card !max-w-[420px]">
        <div className="modal-head">
          <h3 className="text-[17px] font-bold m-0">Install NK AI</h3>
          <CloseBtn onClick={onClose} label="Close install modal" />
        </div>
        <div className="modal-body">
          <div className="flex items-center gap-3">
            <NkEmblem size={52} />
            <div>
              <div className="font-bold text-[15px]">NK AI</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Built-in NK workspace · Fullscreen app mode
              </div>
            </div>
          </div>
          {canPromptInstall ? (
            <button type="button" className="btn-primary w-full" onClick={onInstall}>
              Install on this device
            </button>
          ) : (
            <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Open your browser menu and choose <strong>Add to Home screen</strong> or <strong>Install app</strong> to launch NK AI like a native app with the animated NK emblem.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
