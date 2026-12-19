import { useRef, useState } from 'react';
import {
  Folder,
  Lock,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { ChatThread, NotebookItem, ProjectItem } from '../types';
import { NkEmblem } from './NkEmblem';

interface SidebarProps {
  open: boolean;
  chats: ChatThread[];
  projects: ProjectItem[];
  notebooks: NotebookItem[];
  activeChatId: string;
  activeProjectId: string | null;
  activeNotebookId: string | null;
  userName: string;
  avatarSrc: string;
  onClose: () => void;
  onNewChat: () => void;
  onSelectChat: (chat: ChatThread) => void;
  onOpenChatActions: (chat: ChatThread) => void;
  onOpenProjects: () => void;
  onSelectProject: (project: ProjectItem) => void;
  onOpenNotebooks: () => void;
  onToggleNotebook: (id: string) => void;
  onOpenProfile: () => void;
}

export function Sidebar({
  open,
  chats,
  projects,
  notebooks,
  activeChatId,
  activeProjectId,
  activeNotebookId,
  userName,
  avatarSrc,
  onClose,
  onNewChat,
  onSelectChat,
  onOpenChatActions,
  onOpenProjects,
  onSelectProject,
  onOpenNotebooks,
  onToggleNotebook,
  onOpenProfile,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [pressingId, setPressingId] = useState<string | null>(null);
  const lpTimerRef = useRef<number | null>(null);
  const lpFiredRef = useRef(false);
  const lpOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const q = search.trim().toLowerCase();
  const filteredChats = chats.filter((c) => !q || (c.title || '').toLowerCase().includes(q));

  const cancelPress = () => {
    if (lpTimerRef.current !== null) {
      window.clearTimeout(lpTimerRef.current);
      lpTimerRef.current = null;
    }
    setPressingId(null);
  };

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Workspace sidebar">
        <div className="p-4 pb-3 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <button type="button" className="btn-new-chat" onClick={onNewChat}>
              <Plus size={17} strokeWidth={2.4} />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="w-11 h-11 rounded-full grid place-items-center shrink-0 min-[861px]:hidden"
              style={{
                background: 'var(--bg-850)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <X size={17} />
            </button>
          </div>

          <div className="relative flex items-center">
            <Search
              size={16}
              className="absolute left-3.5 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              className="search-box"
              placeholder="Search chats..."
              aria-label="Search chats"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 pb-4 flex flex-col gap-5">
          <div>
            <div className="flex items-center justify-between px-1 pb-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <span>Projects</span>
              <button
                type="button"
                onClick={onOpenProjects}
                className="font-semibold text-xs hover:underline"
                style={{ color: 'var(--accent-light)' }}
              >
                Manage
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenProjects}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-medium text-left min-h-[44px] transition-colors nk-rip-host"
              style={{
                background: 'var(--bg-850)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Folder size={17} style={{ color: 'var(--accent)' }} className="shrink-0" />
              <span className="truncate">Create or open a project</span>
            </button>
            {projects.length > 0 && (
              <div className="flex flex-col gap-1 mt-1.5">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProject(p)}
                    className={`nav-item ${p.id === activeProjectId ? 'active' : ''}`}
                  >
                    <span className="flex items-center gap-2 min-w-0 flex-1">
                      {p.isLocked && <Lock size={13} style={{ color: 'var(--accent-amber)' }} className="shrink-0" />}
                      <span className="truncate font-medium">{p.title}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="px-1 pb-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Chats
            </div>
            <div className="flex flex-col gap-1">
              {filteredChats.length === 0 ? (
                <div className="text-xs px-1 py-2" style={{ color: 'var(--text-muted)' }}>
                  No matching chats
                </div>
              ) : (
                filteredChats.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`nav-item group ${c.id === activeChatId ? 'active' : ''} ${pressingId === c.id ? 'nk-pressing' : ''}`}
                    style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
                  >
                    <button
                      type="button"
                      className="flex-1 min-w-0 flex items-center gap-2 text-left py-1"
                      onPointerDown={(e) => {
                        lpFiredRef.current = false;
                        lpOriginRef.current = { x: e.clientX, y: e.clientY };
                        setPressingId(c.id);
                        lpTimerRef.current = window.setTimeout(() => {
                          lpFiredRef.current = true;
                          cancelPress();
                          onOpenChatActions(c);
                        }, 560);
                      }}
                      onPointerMove={(e) => {
                        if (
                          lpTimerRef.current !== null &&
                          (Math.abs(e.clientX - lpOriginRef.current.x) > 10 ||
                            Math.abs(e.clientY - lpOriginRef.current.y) > 10)
                        ) {
                          cancelPress();
                        }
                      }}
                      onPointerUp={cancelPress}
                      onPointerCancel={cancelPress}
                      onPointerLeave={cancelPress}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onOpenChatActions(c);
                      }}
                      onClick={() => {
                        if (lpFiredRef.current) {
                          lpFiredRef.current = false;
                          return;
                        }
                        onSelectChat(c);
                      }}
                    >
                      {c.isLocked && (
                        <Lock size={13} style={{ color: 'var(--accent-amber)' }} className="shrink-0" />
                      )}
                      <span className="truncate font-medium">{c.title || 'New Chat'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Options for ${c.title || 'New Chat'}`}
                      className="icon-mini !w-8 !h-8 shrink-0 opacity-75 hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChatActions(c);
                      }}
                    >
                      <MoreVertical size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between px-1 pb-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <span>Notebooks</span>
              <button
                type="button"
                onClick={onOpenNotebooks}
                className="font-semibold text-xs hover:underline"
                style={{ color: 'var(--accent-light)' }}
              >
                Manage
              </button>
            </div>
            {notebooks.length === 0 ? (
              <div className="text-xs px-1 py-1" style={{ color: 'var(--text-muted)' }}>
                No notebooks created
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {notebooks.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onToggleNotebook(n.id)}
                    className={`nav-item ${n.id === activeNotebookId ? 'active' : ''}`}
                  >
                    <span className="truncate font-medium">{n.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="mx-3.5 mt-2 p-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-colors nk-rip-host"
          style={{
            marginBottom: 'calc(12px + env(safe-area-inset-bottom))',
            background: 'var(--bg-850)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="avatar-circle">
              {avatarSrc ? (
                <img src={avatarSrc} alt="Profile avatar" referrerPolicy="no-referrer" />
              ) : (
                <NkEmblem size={38} />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[13.5px] truncate" style={{ color: 'var(--text-primary)' }}>
                {userName}
              </div>
              <div className="text-[11.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                Settings · NK built-in
              </div>
            </div>
          </div>
          <SlidersHorizontal size={17} style={{ color: 'var(--text-muted)' }} className="shrink-0" />
        </button>
      </aside>
    </>
  );
}
