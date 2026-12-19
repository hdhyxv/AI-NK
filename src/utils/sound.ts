let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem('nk_sound') !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem('nk_sound', on ? 'on' : 'off');
  } catch {
    // ignore storage quota errors
  }
  if (on) playSfx('pop');
}

function playTone(freq: number, duration: number, type: OscillatorType, volume: number, endFreq?: number): void {
  const ac = getCtx();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  const t = ac.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + duration + 0.02);
}

export function playSfx(kind: 'tap' | 'send' | 'receive' | 'pop'): void {
  if (!isSoundEnabled()) return;
  if (kind === 'tap') playTone(620, 0.05, 'triangle', 0.035, 900);
  else if (kind === 'send') {
    playTone(520, 0.08, 'sine', 0.055, 780);
    setTimeout(() => playTone(780, 0.1, 'sine', 0.045, 1040), 70);
  } else if (kind === 'receive') {
    playTone(880, 0.09, 'sine', 0.045);
    setTimeout(() => playTone(1175, 0.14, 'sine', 0.04), 90);
  } else if (kind === 'pop') {
    playTone(300, 0.12, 'sine', 0.05, 600);
  }
}

export function spawnRipple(el: HTMLElement, clientX: number, clientY: number): void {
  if (document.documentElement.getAttribute('data-anim') === 'off') return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2;
  const s = document.createElement('span');
  s.className = 'nk-rip';
  s.style.width = `${size}px`;
  s.style.height = `${size}px`;
  s.style.left = `${clientX - r.left - size / 2}px`;
  s.style.top = `${clientY - r.top - size / 2}px`;
  el.appendChild(s);
  setTimeout(() => s.remove(), 650);
}

export function spawnConfettiBurst(x: number, y: number, count = 18): void {
  if (document.documentElement.getAttribute('data-anim') === 'off') return;
  const colors = ['#60A5FA', '#A78BFA', '#22D3EE', '#FBBF24', '#F472B6'];
  for (let i = 0; i < count; i++) {
    const e = document.createElement('i');
    e.className = 'nk-conf';
    const angle = Math.random() * Math.PI * 2;
    const dist = 56 + Math.random() * 115;
    e.style.left = `${x}px`;
    e.style.top = `${y}px`;
    e.style.background = colors[i % colors.length];
    e.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    e.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 900);
  }
}
