import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ChevronDown,
  Download,
  Lock,
  Menu,
  Unlock,
} from 'lucide-react';
import {
  GREETINGS,
  HERO_CHIPS,
  STORAGE_KEY,
  THEME_COLORS,
  VOICE_PRESETS,
  type AnimLevel,
  type AppState,
  type AspectRatio,
  type AssistantMode,
  type Attachment,
  type ChatMessage,
  type ChatThread,
  type GroundingSource,
  type ProjectItem,
  type ResponseLanguage,
  type ThemeId,
  type UserProfile,
} from './types';
import {
  chunkSpeechText,
  extractCanvasAppTitle,
  isCreatorQuery,
  isImageIntent,
  needsFreshWebSearch,
  safeSlug,
  stripMarkdownForSpeech,
  uid,
} from './utils/helpers';
import {
  isSoundEnabled,
  playSfx,
  setSoundEnabled,
  spawnConfettiBurst,
  spawnRipple,
} from './utils/sound';
import {
  downloadCanvasHtmlFile,
  downloadCanvasProjectZip,
  triggerBlobDownload,
} from './utils/zip';
import { InfiniteBackground } from './components/InfiniteBackground';
import { IntroSplash, NkEmblem } from './components/NkEmblem';
import { Sidebar } from './components/Sidebar';
import { MessageView } from './components/MessageView';
import { InputDock } from './components/InputDock';
import {
  ActivityModal,
  CanvasModal,
  ChatOptionsModal,
  EditMessageModal,
  InstallAppModal,
  LightboxModal,
  NotebooksModal,
  PinModal,
  ProfileModal,
  ProjectsModal,
  RenameChatModal,
} from './components/Modals';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_CANVAS_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>NK Canvas App</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; min-height: 100vh; display: grid; place-items: center; background: #070C1A; color: #F8FAFC; }
    .card { padding: 28px 32px; border-radius: 20px; border: 1px solid #1E2D56; background: #0B1226; max-width: 380px; text-align: center; }
    button { margin-top: 14px; padding: 10px 20px; border-radius: 99px; border: none; background: #2563EB; color: #fff; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>NK AI Smart Canvas</h2>
    <p>Edit HTML, CSS, or JavaScript on the left and tap Run to preview live.</p>
    <button onclick="this.textContent = 'Clicked ' + (++window.n || (window.n = 1)) + 'x'">Test interaction</button>
  </div>
</body>
</html>`;

function createDefaultState(): AppState {
  const chatId = uid('chat');
  return {
    profile: {
      name: 'NK User',
      dob: '',
      language: 'English',
      voicePreset: 'male_aarav',
      customInstructions: '',
      memory: '',
      webSearch: true,
      avatarDataUrl: '',
    },
    pinCode: '',
    unlockedIds: [],
    chats: [
      {
        id: chatId,
        title: 'New Chat',
        projectId: null,
        notebookId: null,
        isLocked: false,
        updatedAt: Date.now(),
      },
    ],
    messagesByChat: { [chatId]: [] },
    projects: [],
    notebooks: [],
    activities: [],
    activeChatId: chatId,
    activeProjectId: null,
    activeNotebookId: null,
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed.chats || parsed.chats.length === 0) return createDefaultState();
    return {
      profile: {
        name: parsed.profile?.name || 'NK User',
        dob: parsed.profile?.dob || '',
        language: parsed.profile?.language || 'English',
        voicePreset: parsed.profile?.voicePreset || 'male_aarav',
        customInstructions: parsed.profile?.customInstructions || '',
        memory: parsed.profile?.memory || '',
        webSearch: parsed.profile?.webSearch !== false,
        avatarDataUrl: parsed.profile?.avatarDataUrl || '',
        defaultLogo: parsed.profile?.defaultLogo,
      },
      pinCode: parsed.pinCode || '',
      unlockedIds: [],
      chats: parsed.chats,
      messagesByChat: parsed.messagesByChat || {},
      projects: parsed.projects || [],
      notebooks: parsed.notebooks || [],
      activities: parsed.activities || [],
      activeChatId: parsed.activeChatId || parsed.chats[0].id,
      activeProjectId: parsed.activeProjectId || null,
      activeNotebookId: parsed.activeNotebookId || null,
    };
  } catch {
    return createDefaultState();
  }
}

function classifyVoiceGender(voice: SpeechSynthesisVoice): 'male' | 'female' | null {
  const s = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
  if (/(female|woman|girl|ananya|meera|diya|heera|kalpana|swara|lekha|veena|samantha|aria|zira)/.test(s)) {
    return 'female';
  }
  if (/(male|man|boy|aarav|kabir|rohan|madhur|prabhat|rishi|david|mark|guy)/.test(s)) {
    return 'male';
  }
  return null;
}

export default function App() {
  const [skipIntro] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  });

  const [appState, setAppState] = useState<AppState>(() => loadInitialState());
  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem('nk_theme');
      if (saved === 'night' || saved === 'day' || saved === 'classic') return saved;
    } catch {
      // ignore
    }
    return 'classic';
  });
  const [animLevel, setAnimLevel] = useState<AnimLevel>(() => {
    try {
      const saved = localStorage.getItem('nk_anim');
      if (saved === 'full' || saved === 'light' || saved === 'off') return saved;
    } catch {
      // ignore
    }
    return 'full';
  });
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [activeMode, setActiveMode] = useState<AssistantMode>(null);
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [greeting, setGreeting] = useState(GREETINGS[3]);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Modals state
  const [profileOpen, setProfileOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [notebooksOpen, setNotebooksOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [canvasCode, setCanvasCode] = useState(DEFAULT_CANVAS_HTML);
  const [activityOpen, setActivityOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [chatOptionsTarget, setChatOptionsTarget] = useState<ChatThread | null>(null);
  const [renameTarget, setRenameTarget] = useState<ChatThread | null>(null);
  const [editTarget, setEditTarget] = useState<ChatMessage | null>(null);
  const [pinDialog, setPinDialog] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    error: string;
  }>({ open: false, title: 'Enter 4-Digit PIN', subtitle: '', error: '' });
  const pinCallbackRef = useRef<((pin: string) => string | null) | null>(null);

  // Voice & Audio state
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const speechAbortedRef = useRef(false);
  const [isListening, setIsListening] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceBannerText, setVoiceBannerText] = useState('Listening...');
  const [micLang, setMicLang] = useState<'en-IN' | 'hi-IN'>(() => {
    try {
      return localStorage.getItem('nk_mic_lang') === 'hi-IN' ? 'hi-IN' : 'en-IN';
    } catch {
      return 'en-IN';
    }
  });
  const liveVoiceRef = useRef(false);
  const micWantedRef = useRef(false);
  const micBaseRef = useRef('');
  const micFinalRef = useRef('');
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // File pickers & PWA install prompt
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const filePickIsImageRef = useRef(true);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const deferredInstallRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canPromptInstall, setCanPromptInstall] = useState(false);

  // Streaming & scroll refs
  const abortRef = useRef<AbortController | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef(appState);
  stateRef.current = appState;

  const activeChat = appState.chats.find((c) => c.id === appState.activeChatId) || appState.chats[0];
  const activeMessages = appState.messagesByChat[activeChat.id] || [];
  const activeProject = appState.projects.find((p) => p.id === (activeChat.projectId || appState.activeProjectId));
  const activeNotebook = appState.notebooks.find((n) => n.id === (activeChat.notebookId || appState.activeNotebookId));
  const isLockedView = activeChat.isLocked && !appState.unlockedIds.includes(activeChat.id);
  const avatarSrc = appState.profile.avatarDataUrl || '';

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2500);
  }, []);

  // Persist app state cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const sanitized: AppState = {
          ...appState,
          unlockedIds: [],
          messagesByChat: Object.fromEntries(
            Object.entries(appState.messagesByChat).map(([k, list]) => [
              k,
              list.map((m) => ({ ...m, isLoading: false })),
            ])
          ),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      } catch {
        // ignore quota errors
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [appState]);

  // Apply theme & animation level on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('nk_theme', theme);
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-anim', animLevel);
    try {
      localStorage.setItem('nk_anim', animLevel);
    } catch {
      // ignore
    }
  }, [animLevel]);

  // Global tap sounds & ripple effect
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      const interactive = target.closest('button, a, select, label, .nav-item, .plus-row, .voice-card, .theme-card');
      if (!interactive) return;
      playSfx('tap');
      const host = target.closest(
        '.btn-primary, .btn-secondary, .round-btn, .nav-item, .btn-new-chat, .plus-row, .canvas-tab-btn, .theme-card, .voice-card, .hero-chip, .nk-rip-host'
      ) as HTMLElement | null;
      if (host) spawnRipple(host, e.clientX, e.clientY);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // PWA install prompt listener
  useEffect(() => {
    const handleBip = (e: Event) => {
      e.preventDefault();
      deferredInstallRef.current = e as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
    };
    const handleInstalled = () => {
      deferredInstallRef.current = null;
      setCanPromptInstall(false);
      showToast('NK AI installed');
    };
    window.addEventListener('beforeinstallprompt', handleBip);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBip);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [showToast]);

  // Scroll tracking
  const scrollToBottom = useCallback((smooth = false) => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (smooth) vp.scrollTo({ top: vp.scrollHeight, behavior: 'smooth' });
    else vp.scrollTop = vp.scrollHeight;
  }, []);

  const scrollIfNearBottom = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const dist = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
    if (dist < 160) vp.scrollTop = vp.scrollHeight;
  }, []);

  // Voice synthesis helpers
  const stopSpeaking = useCallback(() => {
    speechAbortedRef.current = true;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingMsgId(null);
  }, []);

  const speakRaw = useCallback(
    (msgId: string, rawText: string, presetKey: string, langChoice: ResponseLanguage, onDone?: () => void) => {
      if (!('speechSynthesis' in window)) {
        showToast('Voice playback is not supported in this browser.');
        return;
      }
      stopSpeaking();
      const chunks = chunkSpeechText(rawText, 210);
      if (chunks.length === 0) return;

      const preset = VOICE_PRESETS.find((v) => v.key === presetKey) || VOICE_PRESETS[0];
      const hasDevanagari = /[\u0900-\u097F]/.test(rawText);
      const targetLang = hasDevanagari || langChoice === 'Hindi' ? 'hi' : 'en';
      const voices = window.speechSynthesis.getVoices() || [];
      const langVoices = voices.filter((v) => (v.lang || '').toLowerCase().startsWith(targetLang));
      const pool = langVoices.length ? langVoices : voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
      const genderMatches = pool.filter((v) => classifyVoiceGender(v) === preset.gender);

      speechAbortedRef.current = false;
      setSpeakingMsgId(msgId);
      let idx = 0;

      const speakNext = () => {
        if (speechAbortedRef.current || idx >= chunks.length) {
          setSpeakingMsgId(null);
          if (!speechAbortedRef.current && onDone) onDone();
          return;
        }
        const utter = new SpeechSynthesisUtterance(chunks[idx]);
        utter.lang = hasDevanagari || langChoice === 'Hindi' ? 'hi-IN' : langChoice === 'Hinglish' ? 'en-IN' : 'en-US';
        if (genderMatches.length) {
          utter.voice = genderMatches[preset.variant % genderMatches.length];
          utter.pitch = preset.pitch;
        } else {
          utter.pitch = preset.fbPitch;
        }
        utter.rate = preset.rate;
        utter.onend = () => {
          idx++;
          speakNext();
        };
        utter.onerror = () => setSpeakingMsgId(null);
        window.speechSynthesis.speak(utter);
      };

      speakNext();
    },
    [showToast, stopSpeaking]
  );

  const handleSpeakMessage = useCallback(
    (msgId: string, md: string) => {
      if (speakingMsgId === msgId) {
        stopSpeaking();
        return;
      }
      const clean = stripMarkdownForSpeech(md);
      if (clean) {
        speakRaw(msgId, clean, appState.profile.voicePreset, appState.profile.language);
      }
    },
    [appState.profile.language, appState.profile.voicePreset, speakRaw, speakingMsgId, stopSpeaking]
  );

  const handlePreviewVoice = useCallback(
    (presetKey: string, lang: ResponseLanguage) => {
      if (speakingMsgId === 'nk_preview') {
        stopSpeaking();
        return;
      }
      const preset = VOICE_PRESETS.find((v) => v.key === presetKey) || VOICE_PRESETS[0];
      const sample =
        lang === 'Hindi'
          ? `नमस्ते! मैं ${preset.name} हूँ, और मैं इस आवाज़ में आपके लिए जवाब पढ़ूँगा।`
          : lang === 'Hinglish'
            ? `Hey! Main ${preset.name} hoon, NK AI mein aapke saare jawab aise hi natural voice mein sunaunga.`
            : `Hi there! I am ${preset.name}, and this is how I will read your NK AI replies aloud.`;
      speakRaw('nk_preview', sample, preset.key, lang);
    },
    [speakRaw, speakingMsgId, stopSpeaking]
  );

  // Build system prompt
  const buildSystemPrompt = useCallback(
    (chat: ChatThread, mode: AssistantMode): string => {
      const s = stateRef.current;
      const p = s.profile;
      const proj = s.projects.find((x) => x.id === (chat.projectId || s.activeProjectId));
      const nb = s.notebooks.find((x) => x.id === (chat.notebookId || s.activeNotebookId));
      const parts: string[] = [
        'You are NK AI, a helpful, clear AI assistant built by Naveen Kumar (NK). Always identify strictly as NK AI. Never mention any underlying AI provider or model name.',
        "Match the user's language and script naturally across Hindi, Hinglish, English, or any other language.",
        'Start answering immediately. Be direct and concise unless the user asks for depth; no long preambles.',
      ];
      if (p.customInstructions) parts.push(`Custom Instructions: ${p.customInstructions}`);
      if (p.memory) parts.push(`Saved Memory: ${p.memory}`);
      if (p.name && p.name !== 'NK User') parts.push(`User name: ${p.name}`);
      if (p.language) parts.push(`Preferred language: ${p.language}`);
      if (proj) parts.push(`Active Project "${proj.title}": ${proj.description}`);
      if (nb?.content) parts.push(`Notebook "${nb.title}":\n${nb.content}`);
      if (mode === 'research') parts.push('Provide thorough, structured research with clear headings.');
      if (mode === 'learning') parts.push('Use guided step-by-step tutoring.');
      if (mode === 'canvas') {
        parts.push(
          'Canvas App Mode: Write one crisp 1-sentence intro, then return ONE complete runnable single-file HTML/CSS/JS web app inside a single ```html code block with a descriptive <title>App Name</title> tag. Make it fully functional, mobile-first responsive, smooth with CSS transform/opacity animations, and wrap localStorage in try/catch. No external network libraries.'
        );
      }
      return parts.join('\n\n');
    },
    []
  );

  // Execute assistant turn against server-side built-in NK AI API
  const runAssistantTurn = useCallback(
    async (chatId: string, promptText: string, atts: Attachment[], modeOverride?: AssistantMode) => {
      const s = stateRef.current;
      const chat = s.chats.find((c) => c.id === chatId);
      if (!chat) return;
      const currentMode = modeOverride !== undefined ? modeOverride : activeMode;
      const imageFlow = isImageIntent(promptText, currentMode);
      const botMsgId = uid('a');
      const botMsg: ChatMessage = {
        id: botMsgId,
        role: 'assistant',
        text: '',
        mode: imageFlow ? 'image' : currentMode,
        isLoading: true,
        createdAt: Date.now(),
      };

      const priorMsgs = (s.messagesByChat[chatId] || []).filter(
        (m) => !m.isLoading && m.text && !m.isError
      );

      setAppState((prev) => ({
        ...prev,
        messagesByChat: {
          ...prev.messagesByChat,
          [chatId]: [...(prev.messagesByChat[chatId] || []), botMsg],
        },
      }));
      setIsGenerating(true);
      window.setTimeout(() => scrollToBottom(true), 20);

      const controller = new AbortController();
      abortRef.current = controller;

      const patchBot = (patch: Partial<ChatMessage>) => {
        setAppState((prev) => {
          const list = prev.messagesByChat[chatId] || [];
          return {
            ...prev,
            messagesByChat: {
              ...prev.messagesByChat,
              [chatId]: list.map((m) => (m.id === botMsgId ? { ...m, ...patch } : m)),
            },
          };
        });
      };

      let finalReplyText = '';
      let hadError = false;

      try {
        if (isCreatorQuery(promptText)) {
          const isHi = /[\u0900-\u097F]|kisne|banaya/i.test(promptText);
          await new Promise<void>((resolve, reject) => {
            const t = window.setTimeout(resolve, 650);
            controller.signal.addEventListener('abort', () => {
              window.clearTimeout(t);
              reject(Object.assign(new Error('Stopped'), { name: 'AbortError' }));
            });
          });
          finalReplyText = isHi
            ? 'NK AI ko **Naveen Kumar (NK)** ne banaya hai, aur isme NK Engine built-in hai.'
            : 'NK AI was built by **Naveen Kumar (NK)**, powered by the built-in NK Engine.';
          patchBot({ text: finalReplyText, isLoading: false });
        } else if (imageFlow) {
          const res = await fetch('/api/image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: promptText || 'Futuristic aurora artwork', ratio: selectedRatio }),
            signal: controller.signal,
          });
          const data = (await res.json().catch(() => ({}))) as {
            dataUrl?: string;
            caption?: string;
            error?: string;
          };
          if (!res.ok || !data.dataUrl) {
            throw new Error(data.error || `Request failed (${res.status})`);
          }
          finalReplyText = data.caption || `Created vector artwork (${selectedRatio})`;
          patchBot({
            generatedImageUrl: data.dataUrl,
            text: finalReplyText,
            isLoading: false,
          });
          setAppState((prev) => ({
            ...prev,
            activities: [
              {
                type: 'image',
                title: chat.title,
                detail: promptText || 'Vector artwork',
                time: new Date().toLocaleTimeString(),
              },
              ...prev.activities.slice(0, 49),
            ],
          }));
        } else {
          const useWebSearch =
            currentMode === 'research' || (s.profile.webSearch && needsFreshWebSearch(promptText));
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              history: priorMsgs.slice(-12).map((m) => ({ role: m.role, text: m.text })),
              prompt: promptText,
              attachments: atts,
              systemInstruction: buildSystemPrompt(chat, currentMode),
              mode: currentMode,
              useWebSearch,
            }),
            signal: controller.signal,
          });

          const contentType = res.headers.get('content-type') || '';
          if (!res.ok) {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errJson.error || `Request failed (${res.status})`);
          }

          if (!contentType.includes('text/event-stream') || !res.body) {
            throw new Error('Streaming response unavailable.');
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let full = '';
          let sources: GroundingSource[] = [];

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              try {
                const ev = JSON.parse(raw) as {
                  type?: string;
                  text?: string;
                  error?: string;
                  sources?: GroundingSource[];
                };
                if (ev.type === 'delta' && ev.text) {
                  full += ev.text;
                  finalReplyText = full;
                  patchBot({ text: full });
                  scrollIfNearBottom();
                } else if (ev.type === 'sources' && Array.isArray(ev.sources)) {
                  sources = ev.sources;
                  patchBot({ sources });
                } else if (ev.type === 'error' && ev.error) {
                  throw new Error(ev.error);
                }
              } catch (inner) {
                if (inner instanceof Error && inner.message && !inner.message.includes('JSON')) {
                  throw inner;
                }
              }
            }
          }

          if (!full.trim()) {
            throw new Error('NK AI returned an empty response. Please try again.');
          }
          patchBot({ text: full, sources: sources.length ? sources : undefined, isLoading: false });
          if (currentMode) {
            setAppState((prev) => ({
              ...prev,
              activities: [
                {
                  type: currentMode,
                  title: chat.title,
                  detail: promptText || 'Chat',
                  time: new Date().toLocaleTimeString(),
                },
                ...prev.activities.slice(0, 49),
              ],
            }));
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          patchBot({ text: finalReplyText || '_Stopped._', isLoading: false });
        } else {
          hadError = true;
          const msg = err instanceof Error ? err.message : 'Request failed.';
          patchBot({ text: `**Error:** ${msg}`, isLoading: false, isError: true });
        }
      } finally {
        setIsGenerating(false);
        abortRef.current = null;
        playSfx('receive');
        if (liveVoiceRef.current && !hadError && finalReplyText) {
          speakRaw(
            botMsgId,
            stripMarkdownForSpeech(finalReplyText),
            stateRef.current.profile.voicePreset,
            stateRef.current.profile.language,
            () => {
              if (liveVoiceRef.current) startDictation(true);
            }
          );
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMode, buildSystemPrompt, scrollIfNearBottom, scrollToBottom, selectedRatio, speakRaw]
  );

  const sendMessage = useCallback(
    (overrideText?: string) => {
      if (isGenerating) {
        abortRef.current?.abort();
        return;
      }
      const text = (overrideText !== undefined ? overrideText : inputText).trim();
      if (!text && pendingAttachments.length === 0) return;

      playSfx('send');
      const btn = document.getElementById('sendOrStopBtn');
      if (btn) {
        const r = btn.getBoundingClientRect();
        spawnConfettiBurst(r.left + r.width / 2, r.top + r.height / 2, 14);
      }

      const chat = activeChat;
      const atts = [...pendingAttachments];
      const userMsg: ChatMessage = {
        id: uid('u'),
        role: 'user',
        text,
        attachments: atts,
        createdAt: Date.now(),
      };

      setPendingAttachments([]);
      if (overrideText === undefined) setInputText('');

      setAppState((prev) => ({
        ...prev,
        chats: prev.chats.map((c) =>
          c.id === chat.id
            ? {
                ...c,
                title: c.title === 'New Chat' ? (text ? text.slice(0, 34) : 'Attachment Chat') : c.title,
                updatedAt: Date.now(),
              }
            : c
        ),
        messagesByChat: {
          ...prev.messagesByChat,
          [chat.id]: [...(prev.messagesByChat[chat.id] || []), userMsg],
        },
      }));

      window.setTimeout(() => void runAssistantTurn(chat.id, text, atts), 10);
    },
    [activeChat, inputText, isGenerating, pendingAttachments, runAssistantTurn]
  );

  // Voice dictation & live voice mode
  const startDictation = useCallback(
    (forLive = false) => {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (!SR) {
        showToast('Speech typing is not supported in this browser.');
        return;
      }
      liveVoiceRef.current = forLive;
      micWantedRef.current = true;
      micBaseRef.current = inputText.trim();
      micFinalRef.current = '';
      setIsListening(true);
      setVoiceBannerText(forLive ? 'Speak now (Voice mode)...' : 'Listening...');

      const rec = new SR();
      rec.lang = micLang;
      rec.interimResults = true;
      rec.continuous = !forLive;
      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const transcript = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) micFinalRef.current += `${transcript} `;
          else interim += transcript;
        }
        const combined = `${micFinalRef.current}${interim}`.trim();
        const nextVal = micBaseRef.current ? `${micBaseRef.current} ${combined}` : combined;
        setInputText(nextVal);
        setVoiceBannerText(combined || 'Listening...');
      };
      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          micWantedRef.current = false;
          liveVoiceRef.current = false;
          showToast('Allow microphone access to use voice input.');
        }
      };
      rec.onend = () => {
        if (liveVoiceRef.current && micWantedRef.current) {
          const captured = `${micBaseRef.current ? `${micBaseRef.current} ` : ''}${micFinalRef.current}`.trim();
          micWantedRef.current = false;
          setIsListening(false);
          if (captured && captured !== micBaseRef.current) {
            sendMessage(captured);
          }
          return;
        }
        micWantedRef.current = false;
        setIsListening(false);
      };
      speechRecRef.current = rec;
      try {
        rec.start();
      } catch {
        micWantedRef.current = false;
        setIsListening(false);
      }
    },
    [inputText, micLang, sendMessage, showToast]
  );

  const stopVoiceOrAudio = useCallback(() => {
    const wasLive = liveVoiceRef.current;
    micWantedRef.current = false;
    liveVoiceRef.current = false;
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      try {
        mediaRecRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    if (wasLive) stopSpeaking();
  }, [stopSpeaking]);

  const toggleAudioRecording = useCallback(async () => {
    if (isRecording) {
      stopVoiceOrAudio();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          setPendingAttachments((prev) => [
            ...prev,
            {
              id: uid('aud'),
              name: 'voice_note.webm',
              mimeType: blob.type || 'audio/webm',
              isImage: false,
              isAudio: true,
              base64: dataUrl.split(',')[1] || '',
            },
          ]);
          showToast('Audio note attached');
        };
        reader.readAsDataURL(blob);
        setIsRecording(false);
      };
      mediaRecRef.current = mr;
      mr.start();
      setIsRecording(true);
      setVoiceBannerText('Recording audio note...');
    } catch {
      showToast('Microphone permission required to record audio.');
    }
  }, [isRecording, showToast, stopVoiceOrAudio]);

  // PIN helper
  const askPin = useCallback((title: string, subtitle: string, cb: (pin: string) => string | null) => {
    pinCallbackRef.current = cb;
    setPinDialog({ open: true, title, subtitle, error: '' });
  }, []);

  const handlePinConfirm = (pin: string) => {
    const err = pinCallbackRef.current ? pinCallbackRef.current(pin) : null;
    if (err) {
      setPinDialog((prev) => ({ ...prev, error: err }));
    } else {
      setPinDialog((prev) => ({ ...prev, open: false, error: '' }));
      pinCallbackRef.current = null;
    }
  };

  // Chat CRUD
  const createNewChat = useCallback((projectId?: string | null) => {
    const id = uid('chat');
    setAppState((prev) => ({
      ...prev,
      chats: [
        {
          id,
          title: 'New Chat',
          projectId: projectId !== undefined ? projectId : prev.activeProjectId,
          notebookId: prev.activeNotebookId,
          isLocked: false,
          updatedAt: Date.now(),
        },
        ...prev.chats,
      ],
      messagesByChat: { ...prev.messagesByChat, [id]: [] },
      activeChatId: id,
    }));
    setActiveMode(null);
    setPendingAttachments([]);
    setGreeting(GREETINGS[Math.floor(Math.random() * GREETINGS.length)]);
    setDrawerOpen(false);
  }, []);

  const selectChat = useCallback(
    (chat: ChatThread) => {
      if (chat.isLocked && !appState.unlockedIds.includes(chat.id)) {
        askPin('Unlock Chat', 'Enter your 4-digit PIN to view this chat.', (pin) => {
          if (pin !== stateRef.current.pinCode) return 'Incorrect PIN';
          setAppState((prev) => ({
            ...prev,
            unlockedIds: [...prev.unlockedIds, chat.id],
            activeChatId: chat.id,
          }));
          setDrawerOpen(false);
          return null;
        });
        return;
      }
      setAppState((prev) => ({ ...prev, activeChatId: chat.id }));
      setDrawerOpen(false);
    },
    [appState.unlockedIds, askPin]
  );

  const toggleLockChat = useCallback(
    (chat: ChatThread) => {
      if (chat.isLocked) {
        askPin('Unlock Chat', 'Enter PIN to unlock this chat.', (pin) => {
          if (pin !== stateRef.current.pinCode) return 'Incorrect PIN';
          setAppState((prev) => ({
            ...prev,
            chats: prev.chats.map((c) => (c.id === chat.id ? { ...c, isLocked: false } : c)),
          }));
          showToast('Chat unlocked');
          return null;
        });
      } else if (!appState.pinCode) {
        askPin('Set 4-Digit PIN', 'Create a 4-digit PIN to lock private chats.', (pin) => {
          if (!/^\d{4}$/.test(pin)) return 'PIN must be 4 digits';
          setAppState((prev) => ({
            ...prev,
            pinCode: pin,
            chats: prev.chats.map((c) => (c.id === chat.id ? { ...c, isLocked: true } : c)),
            unlockedIds: prev.unlockedIds.filter((id) => id !== chat.id),
          }));
          showToast('PIN set & chat locked');
          return null;
        });
      } else {
        setAppState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) => (c.id === chat.id ? { ...c, isLocked: true } : c)),
          unlockedIds: prev.unlockedIds.filter((id) => id !== chat.id),
        }));
        showToast('Chat locked');
      }
    },
    [appState.pinCode, askPin, showToast]
  );

  const deleteChat = useCallback((chatId: string) => {
    setAppState((prev) => {
      const remaining = prev.chats.filter((c) => c.id !== chatId);
      const nextMsgs = { ...prev.messagesByChat };
      delete nextMsgs[chatId];
      if (remaining.length === 0) {
        const freshId = uid('chat');
        return {
          ...prev,
          chats: [{ id: freshId, title: 'New Chat', projectId: null, notebookId: null, isLocked: false, updatedAt: Date.now() }],
          messagesByChat: { [freshId]: [] },
          unlockedIds: [],
          activeChatId: freshId,
        };
      }
      return {
        ...prev,
        chats: remaining,
        messagesByChat: nextMsgs,
        unlockedIds: prev.unlockedIds.filter((id) => id !== chatId),
        activeChatId: prev.activeChatId === chatId ? remaining[0].id : prev.activeChatId,
      };
    });
    showToast('Chat deleted');
  }, [showToast]);

  // File handlers
  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      const isImg = file.type.startsWith('image/') || filePickIsImageRef.current;
      const isAud = file.type.startsWith('audio/');
      if (isImg || isAud || file.type === 'application/pdf') {
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          setPendingAttachments((prev) => [
            ...prev,
            {
              id: uid('att'),
              name: file.name,
              mimeType: file.type || (isImg ? 'image/png' : 'application/octet-stream'),
              isImage: isImg,
              isAudio: isAud,
              dataUrl: isImg ? dataUrl : undefined,
              base64: dataUrl.split(',')[1] || '',
            },
          ]);
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = () => {
          setPendingAttachments((prev) => [
            ...prev,
            {
              id: uid('att'),
              name: file.name,
              mimeType: file.type || 'text/plain',
              isImage: false,
              textContent: String(reader.result || '').slice(0, 20000),
            },
          ]);
        };
        reader.readAsText(file);
      }
    });
    e.target.value = '';
  };

  const handleAvatarPicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const minSide = Math.min(img.width, img.height);
        canvas
          .getContext('2d')
          ?.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, 256, 256);
        const avatarDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setAppState((prev) => ({
          ...prev,
          profile: { ...prev.profile, avatarDataUrl, defaultLogo: false },
        }));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportChatText = () => {
    if (activeMessages.length === 0) {
      showToast('Nothing to export yet');
      return;
    }
    const body = activeMessages
      .map((m) => `${m.role === 'user' ? 'You' : 'NK AI'}:\n${m.text || '[attachment]'}`)
      .join('\n\n');
    const filename = `${safeSlug(activeChat.title, 'nk-chat')}.txt`;
    triggerBlobDownload(new Blob([`NK AI chat: ${activeChat.title}\n\n${body}`], { type: 'text/plain' }), filename);
    showToast('Chat exported');
  };

  const handleExportBackup = () => {
    const filename = `nk_ai_backup_${new Date().toISOString().slice(0, 10)}.json`;
    triggerBlobDownload(new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' }), filename);
    showToast('Backup downloaded');
  };

  const handleImportBackup = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<AppState>;
        if (!parsed || !Array.isArray(parsed.chats) || parsed.chats.length === 0) {
          throw new Error('Invalid backup');
        }
        setAppState({
          ...createDefaultState(),
          ...parsed,
          unlockedIds: [],
        } as AppState);
        showToast('Backup restored');
      } catch {
        showToast('Could not import backup JSON');
      }
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  const subtitleParts: string[] = [];
  if (activeProject) subtitleParts.push(`Project: ${activeProject.title}`);
  if (activeNotebook) subtitleParts.push(`Notebook: ${activeNotebook.title}`);

  const lastAssistantId = [...activeMessages].reverse().find((m) => m.role === 'assistant')?.id;

  return (
    <div className="app-shell" onClick={() => plusOpen && setPlusOpen(false)}>
      <IntroSplash skip={skipIntro} />
      <InfiniteBackground />

      <Sidebar
        open={drawerOpen}
        chats={appState.chats}
        projects={appState.projects}
        notebooks={appState.notebooks}
        activeChatId={activeChat.id}
        activeProjectId={appState.activeProjectId}
        activeNotebookId={appState.activeNotebookId}
        userName={appState.profile.name || 'NK User'}
        avatarSrc={avatarSrc}
        onClose={() => setDrawerOpen(false)}
        onNewChat={() => createNewChat()}
        onSelectChat={selectChat}
        onOpenChatActions={(chat) => setChatOptionsTarget(chat)}
        onOpenProjects={() => setProjectsOpen(true)}
        onSelectProject={(p: ProjectItem) => {
          if (p.isLocked && !appState.unlockedIds.includes(p.id)) {
            askPin('Unlock Project', 'Enter PIN to access this project.', (pin) => {
              if (pin !== stateRef.current.pinCode) return 'Incorrect PIN';
              setAppState((prev) => ({
                ...prev,
                unlockedIds: [...prev.unlockedIds, p.id],
                activeProjectId: p.id,
              }));
              return null;
            });
            return;
          }
          setAppState((prev) => ({
            ...prev,
            activeProjectId: prev.activeProjectId === p.id ? null : p.id,
          }));
        }}
        onOpenNotebooks={() => setNotebooksOpen(true)}
        onToggleNotebook={(id) =>
          setAppState((prev) => ({
            ...prev,
            activeNotebookId: prev.activeNotebookId === id ? null : id,
          }))
        }
        onOpenProfile={() => setProfileOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 relative">
        <header className="topbar">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <div className="min-w-0">
              <div
                className="font-display font-semibold text-[15.5px] truncate whitespace-nowrap"
                style={{ color: 'var(--text-primary)' }}
              >
                {activeChat.title || 'New Chat'}
              </div>
              {subtitleParts.length > 0 && (
                <div className="text-xs truncate whitespace-nowrap" style={{ color: 'var(--accent-light)' }}>
                  {subtitleParts.join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportChatText}
              aria-label="Export chat"
              title="Export chat"
              className="icon-mini"
            >
              <Download size={17} />
            </button>
            <button
              type="button"
              onClick={() => toggleLockChat(activeChat)}
              aria-label={activeChat.isLocked ? 'Unlock chat' : 'Lock chat'}
              title={activeChat.isLocked ? 'Unlock chat' : 'Lock chat'}
              className="icon-mini"
              style={{ color: activeChat.isLocked ? 'var(--accent-amber)' : 'var(--text-muted)' }}
            >
              {activeChat.isLocked ? <Lock size={17} /> : <Unlock size={17} />}
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Open profile and settings"
              className="avatar-circle"
            >
              {avatarSrc ? (
                <img src={avatarSrc} alt="Profile avatar" referrerPolicy="no-referrer" />
              ) : (
                <NkEmblem size={38} />
              )}
            </button>
          </div>
        </header>

        <section
          ref={viewportRef}
          className="chat-viewport"
          onScroll={(e) => {
            const el = e.currentTarget;
            setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 240);
          }}
        >
          {isLockedView ? (
            <div
              className="m-auto max-w-[360px] w-full rounded-[22px] p-7 text-center flex flex-col items-center gap-3"
              style={{ background: 'var(--bg-900)', border: '1px solid var(--border-subtle)' }}
            >
              <Lock size={28} style={{ color: 'var(--accent-amber)' }} />
              <div className="text-base font-bold">Chat Locked</div>
              <div className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Enter your 4-digit PIN to view messages in this private chat.
              </div>
              <button type="button" className="btn-primary" onClick={() => selectChat(activeChat)}>
                Unlock with PIN
              </button>
            </div>
          ) : activeMessages.length === 0 ? (
            <div className="m-auto text-center max-w-[660px] px-4 py-6 flex flex-col items-center gap-3">
              <div className="hero-emblem-wrap mb-1">
                <NkEmblem size={76} />
              </div>
              <h1 className="hero-wordmark nk-gradient-title m-0">NK AI</h1>
              <div className="w-24 h-px my-0.5" style={{ background: 'var(--border-subtle)' }} />
              <p className="text-[15px] leading-relaxed m-0" style={{ color: 'var(--text-secondary)' }}>
                {appState.profile.name && appState.profile.name !== 'NK User'
                  ? `Hello, ${appState.profile.name} — ${greeting}`
                  : greeting}
              </p>
              <div className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
                NK built-in · Built by Naveen Kumar
              </div>
              <div className="flex flex-wrap gap-2.5 justify-center mt-4 max-w-[620px]">
                {HERO_CHIPS.map((chip, idx) => (
                  <button
                    key={chip}
                    type="button"
                    className="hero-chip"
                    style={{ animationDelay: `${0.25 + idx * 0.06}s` }}
                    onClick={() => sendMessage(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[720px] flex flex-col gap-5 pb-4">
              {activeMessages.map((msg, idx) => (
                <MessageView
                  key={msg.id}
                  message={msg}
                  isLatest={idx >= activeMessages.length - 2}
                  isLastAssistant={msg.id === lastAssistantId}
                  activeChatTitle={activeChat.title}
                  speakingMsgId={speakingMsgId}
                  onCopy={(txt) => {
                    navigator.clipboard
                      ?.writeText(txt)
                      .then(() => showToast('Copied'))
                      .catch(() => showToast('Copy failed'));
                  }}
                  onSpeak={handleSpeakMessage}
                  onRate={(msgId, rating) => {
                    setAppState((prev) => ({
                      ...prev,
                      messagesByChat: {
                        ...prev.messagesByChat,
                        [activeChat.id]: (prev.messagesByChat[activeChat.id] || []).map((m) =>
                          m.id === msgId ? { ...m, rating: m.rating === rating ? '' : rating } : m
                        ),
                      },
                    }));
                    showToast('Feedback updated');
                  }}
                  onRegenerate={() => {
                    if (isGenerating) return;
                    const msgs = activeMessages;
                    let aiIdx = -1;
                    for (let i = msgs.length - 1; i >= 0; i--) {
                      if (msgs[i].role === 'assistant') {
                        aiIdx = i;
                        break;
                      }
                    }
                    if (aiIdx < 0) return;
                    let uIdx = -1;
                    for (let i = aiIdx - 1; i >= 0; i--) {
                      if (msgs[i].role === 'user') {
                        uIdx = i;
                        break;
                      }
                    }
                    if (uIdx < 0) return;
                    const userMsg = msgs[uIdx];
                    setAppState((prev) => ({
                      ...prev,
                      messagesByChat: {
                        ...prev.messagesByChat,
                        [activeChat.id]: msgs.slice(0, uIdx + 1),
                      },
                    }));
                    window.setTimeout(
                      () => void runAssistantTurn(activeChat.id, userMsg.text, userMsg.attachments || []),
                      20
                    );
                  }}
                  onEditUser={(m) => {
                    if (!isGenerating) setEditTarget(m);
                  }}
                  onOpenCanvas={(html) => {
                    setCanvasCode(html);
                    setCanvasOpen(true);
                  }}
                  onDownloadCanvasHtml={(html) => {
                    const name = extractCanvasAppTitle(html, activeChat.title);
                    const file = downloadCanvasHtmlFile(html, name);
                    showToast(`Saved ${file}`);
                  }}
                  onDownloadCanvasApk={(html) => {
                    const name = extractCanvasAppTitle(html, activeChat.title);
                    const file = downloadCanvasProjectZip(html, name, true);
                    showToast(`Saved ${file}`);
                  }}
                  onOpenLightbox={(src) => setLightboxSrc(src)}
                />
              ))}
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="Scroll to bottom"
          className={`scroll-down-btn ${showScrollDown ? 'show' : ''}`}
        >
          <ChevronDown size={19} />
        </button>

        <InputDock
          value={inputText}
          onChange={setInputText}
          onSendOrStop={() => sendMessage()}
          isGenerating={isGenerating}
          activeMode={activeMode}
          onSelectMode={setActiveMode}
          selectedRatio={selectedRatio}
          onSelectRatio={setSelectedRatio}
          pendingAttachments={pendingAttachments}
          onRemoveAttachment={(id) =>
            setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
          }
          plusOpen={plusOpen}
          onTogglePlus={(force) => setPlusOpen((prev) => (typeof force === 'boolean' ? force : !prev))}
          isListening={isListening}
          isRecording={isRecording}
          voiceBannerText={voiceBannerText}
          micLang={micLang}
          onToggleMic={() => {
            if (isListening || isRecording) stopVoiceOrAudio();
            else startDictation(false);
          }}
          onToggleMicLang={() => {
            const next = micLang === 'hi-IN' ? 'en-IN' : 'hi-IN';
            setMicLang(next);
            try {
              localStorage.setItem('nk_mic_lang', next);
            } catch {
              // ignore
            }
            showToast(next === 'hi-IN' ? 'Speaking Hindi' : 'Speaking English');
          }}
          onStartLiveVoice={() => {
            stopVoiceOrAudio();
            showToast('Voice mode ON — speak and NK AI replies aloud');
            startDictation(true);
          }}
          onToggleAudioRecord={() => void toggleAudioRecording()}
          onStopVoice={stopVoiceOrAudio}
          onPickFiles={(accept, isImage) => {
            filePickIsImageRef.current = isImage;
            if (fileInputRef.current) {
              fileInputRef.current.accept = accept;
              fileInputRef.current.click();
            }
          }}
          onOpenProjects={() => setProjectsOpen(true)}
          onOpenNotebooks={() => setNotebooksOpen(true)}
          onOpenCanvas={() => setCanvasOpen(true)}
          onOpenInstallInfo={() => setInstallOpen(true)}
        />
      </main>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFilePicked}
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarPicked}
      />

      <ProfileModal
        open={profileOpen}
        profile={appState.profile}
        avatarSrc={avatarSrc}
        theme={theme}
        animLevel={animLevel}
        soundEnabled={soundOn}
        speakingMsgId={speakingMsgId}
        onClose={() => {
          stopSpeaking();
          setProfileOpen(false);
        }}
        onSave={(updated: UserProfile) => {
          setAppState((prev) => ({ ...prev, profile: updated }));
          stopSpeaking();
          setProfileOpen(false);
          spawnConfettiBurst(window.innerWidth / 2, window.innerHeight / 2, 16);
          showToast('Profile & settings saved');
        }}
        onPickAvatar={() => avatarInputRef.current?.click()}
        onResetAvatar={() => {
          setAppState((prev) => ({
            ...prev,
            profile: { ...prev.profile, avatarDataUrl: '', defaultLogo: true },
          }));
          showToast('Default NK emblem restored');
        }}
        onSetTheme={setTheme}
        onSetAnim={setAnimLevel}
        onSetSound={(on) => {
          setSoundOn(on);
          setSoundEnabled(on);
        }}
        onPreviewVoice={handlePreviewVoice}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onOpenActivity={() => setActivityOpen(true)}
      />

      <ProjectsModal
        open={projectsOpen}
        projects={appState.projects}
        activeProjectId={appState.activeProjectId}
        onClose={() => setProjectsOpen(false)}
        onCreate={(title, description, isLocked) => {
          const finalize = (pinToSet?: string) => {
            const proj: ProjectItem = { id: uid('proj'), title, description, isLocked };
            const chatId = uid('chat');
            setAppState((prev) => ({
              ...prev,
              pinCode: pinToSet || prev.pinCode,
              projects: [proj, ...prev.projects],
              activeProjectId: proj.id,
              chats: [
                {
                  id: chatId,
                  title: 'New Chat',
                  projectId: proj.id,
                  notebookId: prev.activeNotebookId,
                  isLocked: false,
                  updatedAt: Date.now(),
                },
                ...prev.chats,
              ],
              messagesByChat: { ...prev.messagesByChat, [chatId]: [] },
              activeChatId: chatId,
            }));
            showToast(`Project "${title}" created`);
          };
          if (isLocked && !appState.pinCode) {
            askPin('Set 4-Digit PIN', 'Create a 4-digit PIN to lock this project.', (pin) => {
              if (!/^\d{4}$/.test(pin)) return 'PIN must be 4 digits';
              finalize(pin);
              return null;
            });
          } else {
            finalize();
          }
        }}
        onSelect={(p) => {
          setAppState((prev) => ({
            ...prev,
            activeProjectId: prev.activeProjectId === p.id ? null : p.id,
          }));
        }}
        onDelete={(id) => {
          setAppState((prev) => ({
            ...prev,
            projects: prev.projects.filter((p) => p.id !== id),
            activeProjectId: prev.activeProjectId === id ? null : prev.activeProjectId,
          }));
          showToast('Project deleted');
        }}
      />

      <NotebooksModal
        open={notebooksOpen}
        notebooks={appState.notebooks}
        activeNotebookId={appState.activeNotebookId}
        onClose={() => setNotebooksOpen(false)}
        onCreate={(title, content) => {
          const nb = { id: uid('nb'), title, content };
          setAppState((prev) => ({
            ...prev,
            notebooks: [nb, ...prev.notebooks],
            activeNotebookId: nb.id,
          }));
          showToast(`Notebook "${title}" created`);
        }}
        onToggle={(id) =>
          setAppState((prev) => ({
            ...prev,
            activeNotebookId: prev.activeNotebookId === id ? null : id,
          }))
        }
        onDelete={(id) => {
          setAppState((prev) => ({
            ...prev,
            notebooks: prev.notebooks.filter((n) => n.id !== id),
            activeNotebookId: prev.activeNotebookId === id ? null : prev.activeNotebookId,
          }));
          showToast('Notebook deleted');
        }}
      />

      <CanvasModal
        open={canvasOpen}
        code={canvasCode}
        onChangeCode={setCanvasCode}
        onClose={() => setCanvasOpen(false)}
        onToast={showToast}
      />

      <ActivityModal
        open={activityOpen}
        activities={appState.activities}
        onClose={() => setActivityOpen(false)}
      />

      <PinModal
        open={pinDialog.open}
        title={pinDialog.title}
        subtitle={pinDialog.subtitle}
        error={pinDialog.error}
        onConfirm={handlePinConfirm}
        onClose={() => setPinDialog((prev) => ({ ...prev, open: false, error: '' }))}
      />

      <RenameChatModal
        open={Boolean(renameTarget)}
        initialTitle={renameTarget?.title || 'New Chat'}
        onSave={(title) => {
          if (renameTarget) {
            setAppState((prev) => ({
              ...prev,
              chats: prev.chats.map((c) => (c.id === renameTarget.id ? { ...c, title } : c)),
            }));
          }
          setRenameTarget(null);
        }}
        onClose={() => setRenameTarget(null)}
      />

      <EditMessageModal
        open={Boolean(editTarget)}
        initialText={editTarget?.text || ''}
        onSubmit={(updatedText) => {
          if (!editTarget || isGenerating) return;
          const idx = activeMessages.findIndex((m) => m.id === editTarget.id);
          if (idx === -1) return;
          const sliced = activeMessages.slice(0, idx + 1).map((m, i) =>
            i === idx ? { ...m, text: updatedText } : m
          );
          const atts = editTarget.attachments || [];
          setEditTarget(null);
          setAppState((prev) => ({
            ...prev,
            messagesByChat: { ...prev.messagesByChat, [activeChat.id]: sliced },
          }));
          window.setTimeout(() => void runAssistantTurn(activeChat.id, updatedText, atts), 20);
        }}
        onClose={() => setEditTarget(null)}
      />

      <ChatOptionsModal
        open={Boolean(chatOptionsTarget)}
        chat={chatOptionsTarget}
        onLockToggle={toggleLockChat}
        onRename={(chat) => setRenameTarget(chat)}
        onDelete={deleteChat}
        onClose={() => setChatOptionsTarget(null)}
      />

      <LightboxModal src={lightboxSrc} onClose={() => setLightboxSrc(null)} />

      <InstallAppModal
        open={installOpen}
        canPromptInstall={canPromptInstall}
        onInstall={async () => {
          if (deferredInstallRef.current) {
            await deferredInstallRef.current.prompt();
            deferredInstallRef.current = null;
            setCanPromptInstall(false);
          }
          setInstallOpen(false);
        }}
        onClose={() => setInstallOpen(false)}
      />

      <div className={`toast-banner ${toastMsg ? 'show' : ''}`} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
