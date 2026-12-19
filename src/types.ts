export type ThemeId = 'classic' | 'night' | 'day';
export type AnimLevel = 'full' | 'light' | 'off';
export type AssistantMode = 'image' | 'canvas' | 'research' | 'learning' | null;
export type AspectRatio = '1:1' | '9:16' | '16:9' | '4:3' | '3:4';
export type ResponseLanguage = 'English' | 'Hindi' | 'Hinglish';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  isImage: boolean;
  isAudio?: boolean;
  dataUrl?: string;
  base64?: string;
  textContent?: string;
}

export interface GroundingSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachments?: Attachment[];
  generatedImageUrl?: string;
  sources?: GroundingSource[];
  mode?: AssistantMode;
  isLoading?: boolean;
  isError?: boolean;
  rating?: 'up' | 'down' | '';
  createdAt: number;
}

export interface ChatThread {
  id: string;
  title: string;
  projectId: string | null;
  notebookId: string | null;
  isLocked: boolean;
  updatedAt: number;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  isLocked: boolean;
}

export interface NotebookItem {
  id: string;
  title: string;
  content: string;
}

export interface ActivityItem {
  type: string;
  title: string;
  detail: string;
  time: string;
}

export interface UserProfile {
  name: string;
  dob: string;
  language: ResponseLanguage;
  voicePreset: string;
  customInstructions: string;
  memory: string;
  webSearch: boolean;
  avatarDataUrl: string;
  defaultLogo?: boolean;
}

export interface AppState {
  profile: UserProfile;
  pinCode: string;
  unlockedIds: string[];
  chats: ChatThread[];
  messagesByChat: Record<string, ChatMessage[]>;
  projects: ProjectItem[];
  notebooks: NotebookItem[];
  activities: ActivityItem[];
  activeChatId: string;
  activeProjectId: string | null;
  activeNotebookId: string | null;
}

export interface VoicePreset {
  key: string;
  name: string;
  style: string;
  gender: 'male' | 'female';
  variant: number;
  pitch: number;
  rate: number;
  fbPitch: number;
}

export const VOICE_PRESETS: VoicePreset[] = [
  { key: 'male_aarav', name: 'Aarav', style: 'Warm & Natural', gender: 'male', variant: 0, pitch: 0.96, rate: 0.97, fbPitch: 0.8 },
  { key: 'male_kabir', name: 'Kabir', style: 'Deep & Calm', gender: 'male', variant: 1, pitch: 0.87, rate: 0.92, fbPitch: 0.73 },
  { key: 'male_rohan', name: 'Rohan', style: 'Clear & Crisp', gender: 'male', variant: 2, pitch: 1.01, rate: 1.03, fbPitch: 0.86 },
  { key: 'female_ananya', name: 'Ananya', style: 'Warm & Friendly', gender: 'female', variant: 0, pitch: 1.02, rate: 0.98, fbPitch: 1.15 },
  { key: 'female_meera', name: 'Meera', style: 'Soft & Natural', gender: 'female', variant: 1, pitch: 0.97, rate: 0.93, fbPitch: 1.09 },
  { key: 'female_diya', name: 'Diya', style: 'Bright & Expressive', gender: 'female', variant: 2, pitch: 1.08, rate: 1.03, fbPitch: 1.22 },
];

export const GREETINGS: string[] = [
  'What are we building or learning today?',
  'Ask NK AI anything, build in Canvas, or create vector art.',
  'Ready when you are — what is on your mind?',
  'How can I help you today?',
];

export const HERO_CHIPS: string[] = [
  'Tell me a short story',
  'Explain AI in simple words',
  'Write Python code for a calculator',
  'Give me a 3-day workout plan',
  'मुझे एक मज़ेदार कहानी सुनाओ',
  'Plan a trip to Goa',
];

export const ASPECT_RATIOS: AspectRatio[] = ['1:1', '9:16', '16:9', '4:3', '3:4'];

export const THEME_COLORS: Record<ThemeId, string> = {
  classic: '#0A172A',
  night: '#17212B',
  day: '#FFFFFF',
};

export const STORAGE_KEY = 'nk_ai_builtin_state_v1';
