/* =====================================================================
   TETRIS // NEXUS — Core Game Engine, Biomes, Profiles, AI & Multiplayer
   Self-contained vanilla JS (zero external dependencies, 100% offline).
   ===================================================================== */
(() => {
  'use strict';

  // -------------------- Constants --------------------
  const COLS = 10;
  const VISIBLE_ROWS = 20;
  const BUFFER_ROWS = 2;
  const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS;
  const MAX_LEVEL = 100;
  const NEXT_COUNT = 3;
  const DAS_DELAY = 155;
  const ARR_RATE = 42;
  const SOFT_DROP_MS = 40;
  const MAX_LOCK_RESETS = 15;
  const LINE_CLEAR_MS = 175;
  const STORAGE_KEY = 'tetris_nexus_state_v1';

  const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]],
  };

  // SRS wall kicks (+y downward)
  const KICKS_JLSTZ = {
    '0>1': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '1>0': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '1>2': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '2>1': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '2>3': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    '3>2': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '3>0': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '0>3': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  };

  const KICKS_I = {
    '0>1': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '1>0': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '1>2': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]],
    '2>1': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '2>3': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '3>2': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '3>0': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '0>3': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]],
  };

  function rotateMatrix(mat, dir) {
    const n = mat.length;
    const out = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (dir === 1) out[c][n - 1 - r] = mat[r][c];
        else out[n - 1 - c][r] = mat[r][c];
      }
    }
    return out;
  }

  const ROTATIONS = {};
  for (const t of PIECE_TYPES) {
    ROTATIONS[t] = [SHAPES[t]];
    for (let i = 1; i < 4; i++) {
      ROTATIONS[t].push(rotateMatrix(ROTATIONS[t][i - 1], 1));
    }
  }

  // -------------------- Difficulty Config --------------------
  const DIFFICULTIES = {
    relaxed: { label: 'Relaxed', speedMult: 0.72, lockDelay: 700, scoreMult: 0.8, aiMs: 420, aiNoise: 0.36 },
    classic: { label: 'Classic', speedMult: 1.0,  lockDelay: 500, scoreMult: 1.0, aiMs: 255, aiNoise: 0.16 },
    pro:     { label: 'Pro',     speedMult: 1.35, lockDelay: 380, scoreMult: 1.5, aiMs: 145, aiNoise: 0.05 },
    apex:    { label: 'Apex',    speedMult: 1.72, lockDelay: 290, scoreMult: 2.2, aiMs: 85,  aiNoise: 0.01 },
  };

  // -------------------- 10 Futuristic Biomes (100 Levels) --------------------
  const BIOMES = [
    {
      name: 'Arctic Orbital', range: '1–10', startLevel: 1,
      desc: 'Cryo-slate horizon with high-clarity orbital cyan tiles.',
      bg1: '#060b14', bg2: '#0b1e36', accent: '#22d3ee', accentInk: '#04141a',
      boardBg: 'rgba(5, 11, 20, 0.86)', fx: 'stars',
      pieces: {
        I: { fill: '#22d3ee', hi: '#a5f3fc', lo: '#0891b2' },
        O: { fill: '#fbbf24', hi: '#fde68a', lo: '#b45309' },
        T: { fill: '#818cf8', hi: '#c7d2fe', lo: '#4338ca' },
        S: { fill: '#34d399', hi: '#a7f3d0', lo: '#047857' },
        Z: { fill: '#fb7185', hi: '#fecdd3', lo: '#be123c' },
        J: { fill: '#60a5fa', hi: '#bfdbfe', lo: '#1d4ed8' },
        L: { fill: '#fb923c', hi: '#fed7aa', lo: '#c2410c' },
      },
    },
    {
      name: 'Emerald Bio-Dome', range: '11–20', startLevel: 11,
      desc: 'Botanical glass sanctuary lit with luminous emerald spores.',
      bg1: '#04100d', bg2: '#0b2920', accent: '#34d399', accentInk: '#041610',
      boardBg: 'rgba(4, 15, 12, 0.86)', fx: 'spores',
      pieces: {
        I: { fill: '#2dd4bf', hi: '#99f6e4', lo: '#0f766e' },
        O: { fill: '#facc15', hi: '#fef08a', lo: '#a16207' },
        T: { fill: '#a3e635', hi: '#d9f99d', lo: '#4d7c0f' },
        S: { fill: '#34d399', hi: '#a7f3d0', lo: '#059669' },
        Z: { fill: '#f87171', hi: '#fecaca', lo: '#b91c1c' },
        J: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        L: { fill: '#fb923c', hi: '#fed7aa', lo: '#c2410c' },
      },
    },
    {
      name: 'Solar Foundry', range: '21–30', startLevel: 21,
      desc: 'Molten industrial furnace glowing with forged amber alloys.',
      bg1: '#120a05', bg2: '#2c1709', accent: '#f59e0b', accentInk: '#1c0f02',
      boardBg: 'rgba(18, 10, 5, 0.86)', fx: 'embers',
      pieces: {
        I: { fill: '#fde047', hi: '#fef9c3', lo: '#a16207' },
        O: { fill: '#fbbf24', hi: '#fde68a', lo: '#b45309' },
        T: { fill: '#f472b6', hi: '#fbcfe8', lo: '#be185d' },
        S: { fill: '#4ade80', hi: '#bbf7d0', lo: '#15803d' },
        Z: { fill: '#ef4444', hi: '#fecaca', lo: '#991b1b' },
        J: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        L: { fill: '#f97316', hi: '#ffedd5', lo: '#c2410c' },
      },
    },
    {
      name: 'Cobalt Drift', range: '31–40', startLevel: 31,
      desc: 'Deep maritime radar sector swept by electric sonar pulses.',
      bg1: '#050b1a', bg2: '#0d2248', accent: '#3b82f6', accentInk: '#061224',
      boardBg: 'rgba(6, 13, 29, 0.86)', fx: 'sonar',
      pieces: {
        I: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0284c7' },
        O: { fill: '#facc15', hi: '#fef08a', lo: '#ca8a04' },
        T: { fill: '#a5b4fc', hi: '#e0e7ff', lo: '#4f46e5' },
        S: { fill: '#2dd4bf', hi: '#99f6e4', lo: '#0d9488' },
        Z: { fill: '#fb7185', hi: '#fecdd3', lo: '#be123c' },
        J: { fill: '#60a5fa', hi: '#dbeafe', lo: '#1d4ed8' },
        L: { fill: '#fdba74', hi: '#ffedd5', lo: '#c2410c' },
      },
    },
    {
      name: 'Titanium Dusk', range: '41–50', startLevel: 41,
      desc: 'Brushed gunmetal skybridge framed with crisp coral beacon light.',
      bg1: '#0e0f13', bg2: '#232028', accent: '#fb7185', accentInk: '#1c060a',
      boardBg: 'rgba(15, 16, 20, 0.86)', fx: 'beams',
      pieces: {
        I: { fill: '#cbd5e1', hi: '#f8fafc', lo: '#475569' },
        O: { fill: '#fbbf24', hi: '#fde68a', lo: '#b45309' },
        T: { fill: '#f472b6', hi: '#fbcfe8', lo: '#9d174d' },
        S: { fill: '#34d399', hi: '#a7f3d0', lo: '#047857' },
        Z: { fill: '#fb7185', hi: '#ffe4e6', lo: '#be123c' },
        J: { fill: '#60a5fa', hi: '#bfdbfe', lo: '#1e40af' },
        L: { fill: '#fb923c', hi: '#fed7aa', lo: '#9a3412' },
      },
    },
    {
      name: 'Deep Trench', range: '51–60', startLevel: 51,
      desc: 'Abyssal research station bathed in bioluminescent aqua rings.',
      bg1: '#020c10', bg2: '#072a33', accent: '#14b8a6', accentInk: '#031513',
      boardBg: 'rgba(3, 14, 18, 0.86)', fx: 'ripples',
      pieces: {
        I: { fill: '#5eead4', hi: '#ccfbf1', lo: '#0f766e' },
        O: { fill: '#fde047', hi: '#fef9c3', lo: '#a16207' },
        T: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        S: { fill: '#4ade80', hi: '#bbf7d0', lo: '#15803d' },
        Z: { fill: '#fb7185', hi: '#fecdd3', lo: '#be123c' },
        J: { fill: '#818cf8', hi: '#c7d2fe', lo: '#3730a3' },
        L: { fill: '#f59e0b', hi: '#fde68a', lo: '#92400e' },
      },
    },
    {
      name: 'Crimson Relay', range: '61–70', startLevel: 61,
      desc: 'High-orbit defense array running active telemetry scanlines.',
      bg1: '#140608', bg2: '#310d14', accent: '#f43f5e', accentInk: '#1c0409',
      boardBg: 'rgba(20, 7, 10, 0.86)', fx: 'scan',
      pieces: {
        I: { fill: '#fda4af', hi: '#ffe4e6', lo: '#be123c' },
        O: { fill: '#fbbf24', hi: '#fde68a', lo: '#92400e' },
        T: { fill: '#f43f5e', hi: '#fecdd3', lo: '#881337' },
        S: { fill: '#34d399', hi: '#a7f3d0', lo: '#047857' },
        Z: { fill: '#ef4444', hi: '#fee2e2', lo: '#7f1d1d' },
        J: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        L: { fill: '#fb923c', hi: '#ffedd5', lo: '#c2410c' },
      },
    },
    {
      name: 'Jade Zenith', range: '71–80', startLevel: 71,
      desc: 'High-altitude monolith spire surrounded by drifting mint prisms.',
      bg1: '#061108', bg2: '#132c15', accent: '#84cc16', accentInk: '#0e1803',
      boardBg: 'rgba(6, 17, 8, 0.86)', fx: 'prisms',
      pieces: {
        I: { fill: '#a3e635', hi: '#ecfccb', lo: '#4d7c0f' },
        O: { fill: '#facc15', hi: '#fef08a', lo: '#a16207' },
        T: { fill: '#2dd4bf', hi: '#99f6e4', lo: '#0f766e' },
        S: { fill: '#22c55e', hi: '#bbf7d0', lo: '#15803d' },
        Z: { fill: '#f97316', hi: '#ffedd5', lo: '#c2410c' },
        J: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        L: { fill: '#eab308', hi: '#fef08a', lo: '#854d0e' },
      },
    },
    {
      name: 'Quantum Frost', range: '81–90', startLevel: 81,
      desc: 'Crystalline lattice vault shimmering in hyper-clear glacier hues.',
      bg1: '#070b18', bg2: '#152042', accent: '#7dd3fc', accentInk: '#05131f',
      boardBg: 'rgba(8, 13, 28, 0.86)', fx: 'lattice',
      pieces: {
        I: { fill: '#e0f2fe', hi: '#ffffff', lo: '#0284c7' },
        O: { fill: '#fde047', hi: '#fef9c3', lo: '#a16207' },
        T: { fill: '#60a5fa', hi: '#dbeafe', lo: '#1e40af' },
        S: { fill: '#6ee7b7', hi: '#d1fae5', lo: '#047857' },
        Z: { fill: '#fda4af', hi: '#ffe4e6', lo: '#be123c' },
        J: { fill: '#7dd3fc', hi: '#e0f2fe', lo: '#0369a1' },
        L: { fill: '#fdba74', hi: '#ffedd5', lo: '#c2410c' },
      },
    },
    {
      name: 'Supernova Core', range: '91–100', startLevel: 91,
      desc: 'Final horizon. Solar gold and stellar crimson ignite the core.',
      bg1: '#0f0704', bg2: '#331208', accent: '#facc15', accentInk: '#1b1102',
      boardBg: 'rgba(15, 7, 4, 0.88)', fx: 'nova',
      pieces: {
        I: { fill: '#fef08a', hi: '#ffffff', lo: '#ca8a04' },
        O: { fill: '#f59e0b', hi: '#fde68a', lo: '#92400e' },
        T: { fill: '#f43f5e', hi: '#fecdd3', lo: '#9f1239' },
        S: { fill: '#34d399', hi: '#a7f3d0', lo: '#047857' },
        Z: { fill: '#ef4444', hi: '#fecaca', lo: '#7f1d1d' },
        J: { fill: '#38bdf8', hi: '#bae6fd', lo: '#0369a1' },
        L: { fill: '#fb923c', hi: '#ffedd5', lo: '#9a3412' },
      },
    },
  ];

  function getBiomeForLevel(level) {
    const idx = Math.max(0, Math.min(BIOMES.length - 1, Math.floor((level - 1) / 10)));
    return BIOMES[idx];
  }

  function getLinesPerLevel(level) {
    if (level <= 20) return 4;
    if (level <= 60) return 5;
    return 6;
  }

  function getGravityMs(level, diffKey) {
    const diff = DIFFICULTIES[diffKey] || DIFFICULTIES.classic;
    // Smooth logarithmic-style curve across 100 levels (1050ms at L1 down to 48ms at L100)
    const t = Math.max(0, Math.min(1, (level - 1) / 99));
    const baseMs = 1050 * Math.pow(0.046, t);
    return Math.max(38, Math.round(baseMs / diff.speedMult));
  }

  // -------------------- Avatars & Ranks --------------------
  const AVATAR_SVGS = [
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 21 7 21 17 12 22 3 17 3 7"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 3 21 19 3 19"/><circle cx="12" cy="14" r="2"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="13 2 4 14 11 14 10 22 20 10 13 10"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7l8-4z"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15 9 22 10 17 15 18 22 12 18.5 6 22 7 15 2 10 9 9"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="4"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>',
    '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12l5-5 5 5 5-5 5 5"/><path d="M2 17l5-5 5 5 5-5 5 5"/></svg>',
  ];

  const BADGE_COLORS = ['#22d3ee', '#34d399', '#f59e0b', '#60a5fa', '#fb7185', '#a3e635'];

  const RANKS = [
    { minXp: 0, title: 'Cadet' },
    { minXp: 500, title: 'Navigator' },
    { minXp: 1500, title: 'Vanguard' },
    { minXp: 3500, title: 'Commander' },
    { minXp: 7000, title: 'Sentinel' },
    { minXp: 13000, title: 'Grandmaster' },
  ];

  function getRankInfo(xp) {
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].minXp) idx = i;
    }
    const cur = RANKS[idx];
    const next = RANKS[idx + 1];
    if (!next) return { title: cur.title, tier: idx + 1, pct: 100, label: `${xp.toLocaleString()} XP · MAX` };
    const pct = Math.min(100, Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100));
    return { title: cur.title, tier: idx + 1, pct, label: `${xp.toLocaleString()} / ${next.minXp.toLocaleString()} XP` };
  }

  // -------------------- Persistence & Profiles --------------------
  function makeDefaultProfile(name = 'PILOT-01', avatar = 0, color = '#22d3ee', prefDiff = 'classic') {
    return {
      id: 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name,
      avatar,
      color,
      prefDiff,
      xp: 0,
      bestScore: 0,
      maxLevel: 1,
      totalLines: 0,
      gamesPlayed: 0,
      vsWins: 0,
      vsLosses: 0,
      history: [],
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          return parsed;
        }
      }
    } catch { /* ignore */ }
    const def = makeDefaultProfile();
    return {
      profiles: [def],
      activeId: def.id,
      p2Id: null,
      soundEnabled: true,
      showGhost: true,
    };
  }

  let store = loadStore();

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch { /* ignore */ }
  }

  function getActiveProfile() {
    return store.profiles.find((p) => p.id === store.activeId) || store.profiles[0];
  }

  function getProfileById(id) {
    return store.profiles.find((p) => p.id === id) || null;
  }

  function recordMatch(profile, { mode, score, level, lines, result, xpEarned }) {
    if (!profile) return;
    profile.xp += xpEarned;
    profile.totalLines += lines;
    profile.gamesPlayed += 1;
    if (score > profile.bestScore) profile.bestScore = score;
    if (level > profile.maxLevel) profile.maxLevel = Math.min(MAX_LEVEL, level);
    if (result === 'WIN') profile.vsWins += 1;
    if (result === 'LOSS') profile.vsLosses += 1;
    profile.history.unshift({
      mode,
      score,
      level,
      lines,
      result,
      ts: Date.now(),
    });
    if (profile.history.length > 8) profile.history.length = 8;
    saveStore();
  }

  // -------------------- Audio Synthesizer --------------------
  let audioCtx = null;

  function ensureAudio() {
    if (!store.soundEnabled) return null;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, dur, type = 'triangle', vol = 0.06, endFreq = null, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  const sfx = {
    move: () => playTone(250, 0.032, 'sine', 0.025),
    rotate: () => playTone(390, 0.05, 'triangle', 0.04, 510),
    hold: () => playTone(320, 0.065, 'sine', 0.035, 240),
    lock: () => playTone(140, 0.07, 'triangle', 0.06, 72),
    hardDrop: () => {
      playTone(185, 0.08, 'square', 0.04, 62);
      playTone(92, 0.1, 'sine', 0.075, 42);
    },
    garbage: () => playTone(115, 0.14, 'sawtooth', 0.05, 70),
    lineClear: (n) => {
      if (n >= 4) {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.18, 'triangle', 0.07, null, i * 0.045));
      } else {
        const b = 380 + n * 65;
        playTone(b, 0.11, 'triangle', 0.06, b * 1.2);
      }
    },
    levelUp: () => [440, 554.37, 659.25].forEach((f, i) => playTone(f, 0.12, 'sine', 0.055, null, i * 0.05)),
    biomeShift: () => [329.63, 440, 659.25, 880].forEach((f, i) => playTone(f, 0.22, 'sine', 0.06, null, i * 0.06)),
    victory: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone(f, 0.24, 'triangle', 0.07, null, i * 0.07)),
    gameOver: () => [311, 277, 233, 174].forEach((f, i) => playTone(f, 0.2, 'triangle', 0.06, f * 0.9, i * 0.09)),
  };

  // -------------------- Global App State --------------------
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentView = 'hub'; // 'hub' | 'play'
  let gameState = 'idle';  // 'idle' | 'playing' | 'paused' | 'ended'
  let selectedMode = 'single'; // 'single' | 'ai' | 'local2p'
  let selectedDiff = getActiveProfile().prefDiff || 'classic';
  let startLevel = 1;
  let activeBiome = BIOMES[0];
  let matchElapsedMs = 0;
  let rafId = null;
  let lastTs = 0;
  let isVisible = true;
  let p1Engine = null;
  let p2Engine = null;
  let aiController = null;
  let editingProfileId = null;

  // Input state
  const heldKeys = new Set();

  // -------------------- DOM References --------------------
  const $ = (id) => document.getElementById(id);
  const bgCanvas = $('bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const viewHub = $('view-hub');
  const viewPlay = $('view-play');
  const arenaGrid = $('arena-grid');
  const vsDivider = $('vs-divider');
  const matchTimerEl = $('match-timer');
  const p2Arena = $('p2-arena');
  const pauseBtn = $('pause-btn');
  const ghostBtn = $('ghost-btn');
  const soundBtn = $('sound-btn');
  const soundOnIcon = $('sound-on-icon');
  const soundOffIcon = $('sound-off-icon');
  const biomeChipText = $('biome-chip-text');
  const liveAnnouncer = $('live-announcer');

  const gameDialog = $('game-dialog');
  const dialogEyebrow = $('dialog-eyebrow');
  const dialogTitle = $('dialog-title');
  const dialogSubtitle = $('dialog-subtitle');
  const dialogStats = $('dialog-stats');
  const dScore = $('d-score');
  const dLevel = $('d-level');
  const dLines = $('d-lines');
  const dXp = $('d-xp');
  const dialogPrimaryBtn = $('dialog-primary-btn');
  const dialogSecondaryBtn = $('dialog-secondary-btn');
  const dialogHubBtn = $('dialog-hub-btn');

  const profileDialog = $('profile-dialog');
  const controlsDialog = $('controls-dialog');

  function announce(msg) {
    liveAnnouncer.textContent = '';
    requestAnimationFrame(() => { liveAnnouncer.textContent = msg; });
  }

  // -------------------- Biome Theme Application --------------------
  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function applyBiome(biome, forceLevelLabel = null) {
    activeBiome = biome;
    const root = document.documentElement.style;
    root.setProperty('--bg-1', biome.bg1);
    root.setProperty('--bg-2', biome.bg2);
    root.setProperty('--accent', biome.accent);
    root.setProperty('--accent-ink', biome.accentInk);
    root.setProperty('--accent-soft', hexToRgba(biome.accent, 0.16));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', biome.bg1);

    biomeChipText.textContent = forceLevelLabel
      ? `LV ${forceLevelLabel} · ${biome.name}`
      : `LV ${biome.range} · ${biome.name}`;

    // Update Hub biome preview panel
    $('preview-biome-range').textContent = `LV ${biome.range}`;
    $('preview-biome-name').textContent = biome.name;
    $('preview-biome-desc').textContent = biome.desc;
    const swatchRow = $('preview-swatch-row');
    swatchRow.innerHTML = PIECE_TYPES.map((t) => {
      const c = biome.pieces[t];
      return `<div class="swatch" style="background:linear-gradient(145deg, ${c.hi} 0%, ${c.fill} 45%, ${c.lo} 100%)">${t}</div>`;
    }).join('');

    document.querySelectorAll('.biome-jump-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.start) === biome.startLevel);
    });
  }

  // -------------------- Animated Biome Background Canvas --------------------
  let bgParticles = [];
  let bgTime = 0;

  function initBgParticles() {
    bgParticles = Array.from({ length: 46 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.015,
      vy: 0.006 + Math.random() * 0.022,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    bgCanvas.width = Math.round(window.innerWidth * dpr);
    bgCanvas.height = Math.round(window.innerHeight * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawBg(dtSec) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!prefersReducedMotion) bgTime += dtSec;

    bgCtx.clearRect(0, 0, w, h);
    const accent = activeBiome.accent;
    const fx = activeBiome.fx;

    // Subtle perspective grid at bottom
    bgCtx.save();
    bgCtx.strokeStyle = hexToRgba(accent, 0.075);
    bgCtx.lineWidth = 1;
    const horizon = h * 0.68;
    const gridScroll = (bgTime * 18) % 36;
    for (let i = 0; i < 8; i++) {
      const p = ((i * 36 + gridScroll) / (8 * 36));
      const y = horizon + Math.pow(p, 1.7) * (h - horizon);
      bgCtx.beginPath();
      bgCtx.moveTo(0, y);
      bgCtx.lineTo(w, y);
      bgCtx.stroke();
    }
    for (let i = -6; i <= 6; i++) {
      bgCtx.beginPath();
      bgCtx.moveTo(w / 2 + i * (w * 0.035), horizon);
      bgCtx.lineTo(w / 2 + i * (w * 0.19), h);
      bgCtx.stroke();
    }
    bgCtx.restore();

    // Biome-specific ambient visuals
    bgCtx.save();
    if (fx === 'sonar' || fx === 'ripples') {
      const cx = w * 0.5;
      const cy = h * 0.45;
      for (let i = 0; i < 4; i++) {
        const prog = ((bgTime * 0.18 + i * 0.25) % 1);
        bgCtx.beginPath();
        bgCtx.arc(cx, cy, prog * Math.max(w, h) * 0.55, 0, Math.PI * 2);
        bgCtx.strokeStyle = hexToRgba(accent, (1 - prog) * 0.16);
        bgCtx.lineWidth = 1.5;
        bgCtx.stroke();
      }
    } else if (fx === 'beams' || fx === 'scan') {
      const sweep = (bgTime * 90) % (h + 220) - 110;
      const grad = bgCtx.createLinearGradient(0, sweep - 80, 0, sweep + 80);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, hexToRgba(accent, 0.09));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(0, sweep - 80, w, 160);
    } else if (fx === 'nova') {
      const cx = w * 0.5;
      const cy = h * 0.42;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + bgTime * 0.08;
        bgCtx.beginPath();
        bgCtx.moveTo(cx, cy);
        bgCtx.lineTo(cx + Math.cos(ang) * Math.max(w, h) * 0.65, cy + Math.sin(ang) * Math.max(w, h) * 0.65);
        bgCtx.strokeStyle = hexToRgba(accent, 0.05);
        bgCtx.lineWidth = 2;
        bgCtx.stroke();
      }
    } else if (fx === 'lattice') {
      bgCtx.strokeStyle = hexToRgba(accent, 0.07);
      const step = 90;
      const offset = (bgTime * 12) % step;
      for (let x = -step; x < w + step; x += step) {
        bgCtx.beginPath();
        bgCtx.moveTo(x + offset, 0);
        bgCtx.lineTo(x + offset - h * 0.35, h);
        bgCtx.stroke();
      }
    }

    // Drifting ambient particles
    for (const pt of bgParticles) {
      if (!prefersReducedMotion) {
        if (fx === 'embers' || fx === 'spores') {
          pt.y -= pt.vy * dtSec * 1.4;
          pt.x += Math.sin(bgTime + pt.phase) * 0.008 * dtSec;
          if (pt.y < -0.02) { pt.y = 1.02; pt.x = Math.random(); }
        } else {
          pt.y += pt.vy * dtSec * 0.7;
          pt.x += pt.vx * dtSec;
          if (pt.y > 1.02) { pt.y = -0.02; pt.x = Math.random(); }
          if (pt.x < -0.02) pt.x = 1.02;
          if (pt.x > 1.02) pt.x = -0.02;
        }
      }
      const alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(bgTime * 1.8 + pt.phase));
      bgCtx.fillStyle = hexToRgba(accent, alpha);
      const px = pt.x * w;
      const py = pt.y * h;
      if (fx === 'prisms') {
        bgCtx.save();
        bgCtx.translate(px, py);
        bgCtx.rotate(bgTime * 0.6 + pt.phase);
        bgCtx.fillRect(-pt.r, -pt.r, pt.r * 2, pt.r * 2);
        bgCtx.restore();
      } else {
        bgCtx.beginPath();
        bgCtx.arc(px, py, pt.r, 0, Math.PI * 2);
        bgCtx.fill();
      }
    }
    bgCtx.restore();
  }

  // -------------------- Canvas Drawing Helpers --------------------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawTile(ctx, x, y, size, type, biome, alpha = 1) {
    const isGarbage = type === 'G';
    const c = isGarbage
      ? { fill: '#475569', hi: '#94a3b8', lo: '#1e293b' }
      : biome.pieces[type];
    const pad = Math.max(1, size * 0.05);
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const r = Math.max(2, size * 0.16);
    const bev = Math.max(1.5, bs * 0.16);

    ctx.save();
    ctx.globalAlpha = alpha;
    roundRect(ctx, bx, by, bs, bs, r);
    ctx.fillStyle = c.fill;
    ctx.fill();

    // Top-left bevel
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + bs - r, by);
    ctx.lineTo(bx + bs - bev, by + bev);
    ctx.lineTo(bx + bev, by + bev);
    ctx.lineTo(bx + bev, by + bs - bev);
    ctx.lineTo(bx, by + bs - r);
    ctx.lineTo(bx, by + r);
    ctx.closePath();
    ctx.fillStyle = c.hi;
    ctx.globalAlpha = alpha * 0.45;
    ctx.fill();

    // Bottom-right bevel
    ctx.beginPath();
    ctx.moveTo(bx + bs, by + r);
    ctx.lineTo(bx + bs, by + bs - r);
    ctx.quadraticCurveTo(bx + bs, by + bs, bx + bs - r, by + bs);
    ctx.lineTo(bx + r, by + bs);
    ctx.lineTo(bx + bev, by + bs - bev);
    ctx.lineTo(bx + bs - bev, by + bs - bev);
    ctx.lineTo(bx + bs - bev, by + bev);
    ctx.closePath();
    ctx.fillStyle = c.lo;
    ctx.globalAlpha = alpha * 0.58;
    ctx.fill();

    // Inner specular window
    ctx.globalAlpha = alpha * 0.2;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, bx + bev * 1.15, by + bev * 1.15, bs - bev * 2.3, bs - bev * 2.3, Math.max(1, r * 0.45));
    ctx.fill();
    ctx.restore();
  }

  function drawGhostTile(ctx, x, y, size, type, biome) {
    const c = biome.pieces[type];
    const pad = Math.max(1.5, size * 0.08);
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const r = Math.max(2, size * 0.15);

    ctx.save();
    roundRect(ctx, bx, by, bs, bs, r);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = c.fill;
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = Math.max(1.5, size * 0.065);
    ctx.strokeStyle = c.fill;
    ctx.stroke();
    ctx.restore();
  }

  function drawCenteredPiece(ctx, type, bw, bh, boxY, size, biome, alpha = 1) {
    const mat = SHAPES[type];
    let minR = 9, maxR = -1, minC = 9, maxC = -1;
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (mat[r][c]) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    const pw = (maxC - minC + 1) * size;
    const ph = (maxR - minR + 1) * size;
    const ox = (bw - pw) / 2;
    const oy = boxY + (bh - ph) / 2;
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (mat[r][c]) drawTile(ctx, ox + (c - minC) * size, oy + (r - minR) * size, size, type, biome, alpha);
      }
    }
  }

  // -------------------- Tetris Engine Class (Instantiable per Player) --------------------
  class TetrisEngine {
    constructor(opts) {
      this.id = opts.id;
      this.canvas = opts.canvas;
      this.ctx = opts.canvas.getContext('2d');
      this.canvasWrap = opts.canvasWrap;
      this.holdCanvas = opts.holdCanvas;
      this.holdCtx = opts.holdCanvas.getContext('2d');
      this.nextCanvas = opts.nextCanvas;
      this.nextCtx = opts.nextCanvas.getContext('2d');
      this.nextMobileCanvas = opts.nextMobileCanvas;
      this.nextMobileCtx = opts.nextMobileCanvas.getContext('2d');

      this.els = opts.els; // { score, level, levelFill, lines, bestOrSent, garbageFill }
      this.diffKey = opts.diffKey;
      this.isSingle = opts.isSingle;
      this.onSendGarbage = opts.onSendGarbage || (() => {});
      this.onTopOut = opts.onTopOut || (() => {});
      this.onVictory100 = opts.onVictory100 || (() => {});
      this.onLevelChange = opts.onLevelChange || (() => {});
      this.muteSfx = !!opts.muteSfx;
      this.bestScoreRef = opts.bestScoreRef || 0;

      this.board = this.emptyBoard();
      this.bag = [];
      this.queue = [];
      this.current = null;
      this.holdType = null;
      this.canHold = true;

      this.score = 0;
      this.lines = 0;
      this.level = opts.startLevel || 1;
      this.levelLines = 0;
      this.combo = -1;
      this.sentGarbage = 0;
      this.pendingGarbage = 0;

      this.dropTimer = 0;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.clearingRows = [];
      this.clearTimer = 0;
      this.popups = [];
      this.shake = 0;
      this.dead = false;
      this.won = false;

      // DAS/ARR state for human players
      this.moveDir = 0;
      this.dasTimer = 0;
      this.arrTimer = 0;
      this.softDrop = false;
      this.softTimer = 0;

      this.cellSize = 30;
      this.ensureQueue();
      this.spawnNext();
      this.resize();
      this.syncUI();
    }

    emptyBoard() {
      return Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
    }

    sfx(fn, arg) {
      if (!this.muteSfx && sfx[fn]) sfx[fn](arg);
    }

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    ensureQueue() {
      while (this.queue.length < NEXT_COUNT + 3) {
        if (this.bag.length === 0) this.bag = this.shuffle([...PIECE_TYPES]);
        this.queue.push(this.bag.pop());
      }
    }

    collides(type, rot, x, y, board = this.board) {
      const mat = ROTATIONS[type][rot];
      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
          if (!mat[r][c]) continue;
          const nx = x + c;
          const ny = y + r;
          if (nx < 0 || nx >= COLS || ny >= TOTAL_ROWS) return true;
          if (ny >= 0 && board[ny][nx] !== null) return true;
        }
      }
      return false;
    }

    isGrounded() {
      return this.current ? this.collides(this.current.type, this.current.rot, this.current.x, this.current.y + 1) : false;
    }

    getGhostY() {
      if (!this.current) return 0;
      let gy = this.current.y;
      while (!this.collides(this.current.type, this.current.rot, this.current.x, gy + 1)) gy++;
      return gy;
    }

    spawnPiece(type) {
      const mat = ROTATIONS[type][0];
      const x = Math.floor((COLS - mat[0].length) / 2);
      let y = type === 'I' ? 1 : 2;
      if (this.collides(type, 0, x, y)) {
        y -= 1;
        if (this.collides(type, 0, x, y)) {
          this.current = { type, rot: 0, x, y };
          this.dead = true;
          this.onTopOut(this);
          return false;
        }
      }
      this.current = { type, rot: 0, x, y };
      this.dropTimer = 0;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.canHold = true;
      return true;
    }

    spawnNext() {
      const t = this.queue.shift();
      this.ensureQueue();
      return this.spawnPiece(t);
    }

    tryMove(dx, dy, silent = false) {
      if (this.dead || this.won || !this.current || this.clearingRows.length > 0) return false;
      if (!this.collides(this.current.type, this.current.rot, this.current.x + dx, this.current.y + dy)) {
        this.current.x += dx;
        this.current.y += dy;
        if (dx !== 0) {
          if (!silent) this.sfx('move');
          if (this.isGrounded() && this.lockResets < MAX_LOCK_RESETS) {
            this.lockTimer = 0;
            this.lockResets++;
          }
        }
        if (dy > 0) this.dropTimer = 0;
        return true;
      }
      return false;
    }

    tryRotate(dir, silent = false) {
      if (this.dead || this.won || !this.current || this.clearingRows.length > 0) return false;
      if (this.current.type === 'O') return false;
      const oldR = this.current.rot;
      const newR = (oldR + dir + 4) % 4;
      const kicks = (this.current.type === 'I' ? KICKS_I : KICKS_JLSTZ)[`${oldR}>${newR}`];
      for (const [kx, ky] of kicks) {
        if (!this.collides(this.current.type, newR, this.current.x + kx, this.current.y + ky)) {
          this.current.rot = newR;
          this.current.x += kx;
          this.current.y += ky;
          if (!silent) this.sfx('rotate');
          if (this.lockResets < MAX_LOCK_RESETS && (this.isGrounded() || this.lockTimer > 0)) {
            this.lockTimer = 0;
            this.lockResets++;
          }
          return true;
        }
      }
      return false;
    }

    hold() {
      if (this.dead || this.won || !this.current || !this.canHold || this.clearingRows.length > 0) return false;
      this.sfx('hold');
      const prev = this.current.type;
      if (this.holdType === null) {
        this.holdType = prev;
        this.spawnNext();
      } else {
        const swap = this.holdType;
        this.holdType = prev;
        this.spawnPiece(swap);
      }
      this.canHold = false;
      return true;
    }

    hardDrop() {
      if (this.dead || this.won || !this.current || this.clearingRows.length > 0) return false;
      const gy = this.getGhostY();
      const dist = gy - this.current.y;
      this.current.y = gy;
      if (dist > 0) {
        this.score += Math.round(dist * 2 * DIFFICULTIES[this.diffKey].scoreMult);
      }
      this.sfx('hardDrop');
      if (!prefersReducedMotion) this.shake = Math.min(5, 1.4 + dist * 0.22);
      this.lockPiece(true);
      this.syncUI();
      return true;
    }

    addGarbage(lines) {
      if (lines <= 0 || this.dead || this.won) return;
      this.pendingGarbage += lines;
      this.sfx('garbage');
      this.syncUI();
    }

    applyPendingGarbage() {
      if (this.pendingGarbage <= 0) return;
      const count = Math.min(this.pendingGarbage, 10);
      this.pendingGarbage -= count;
      const holeCol = Math.floor(Math.random() * COLS);
      for (let i = 0; i < count; i++) {
        this.board.shift();
        const row = Array(COLS).fill('G');
        row[holeCol] = null;
        this.board.push(row);
      }
      this.shake = Math.max(this.shake, 4);
      this.syncUI();
    }

    lockPiece(fromHard = false) {
      if (!this.current) return;
      const mat = ROTATIONS[this.current.type][this.current.rot];
      let inBufferOnly = true;
      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
          if (!mat[r][c]) continue;
          const by = this.current.y + r;
          const bx = this.current.x + c;
          if (by >= 0 && by < TOTAL_ROWS && bx >= 0 && bx < COLS) {
            this.board[by][bx] = this.current.type;
            if (by >= BUFFER_ROWS) inBufferOnly = false;
          }
        }
      }
      if (!fromHard) this.sfx('lock');
      this.current = null;
      this.lockTimer = 0;
      this.lockResets = 0;

      const full = [];
      for (let r = BUFFER_ROWS; r < TOTAL_ROWS; r++) {
        if (this.board[r].every((cell) => cell !== null)) full.push(r);
      }

      if (full.length > 0) {
        this.clearingRows = full;
        this.combo += 1;
        const count = full.length;
        const diff = DIFFICULTIES[this.diffKey];
        const basePts = [0, 100, 300, 500, 800][count] || 800;
        const comboBonus = this.combo > 0 ? 50 * this.combo : 0;
        const gained = Math.round((basePts + comboBonus) * this.level * diff.scoreMult);
        this.score += gained;

        const labels = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'];
        const midY = full.reduce((a, b) => a + b, 0) / full.length - BUFFER_ROWS;
        this.popups.push({
          text: `+${gained.toLocaleString()}`,
          sub: this.combo > 0 ? `${labels[count]} · ${this.combo + 1}×` : labels[count],
          y: midY,
          age: 0,
          dur: 900,
        });

        // VS Garbage calculation + cancel incoming first
        if (!this.isSingle) {
          let attack = count === 2 ? 1 : count === 3 ? 2 : count >= 4 ? 4 : 0;
          if (this.combo >= 1) attack += Math.min(4, Math.floor((this.combo + 1) / 2));
          if (attack > 0) {
            const canceled = Math.min(this.pendingGarbage, attack);
            this.pendingGarbage -= canceled;
            const net = attack - canceled;
            if (net > 0) {
              this.sentGarbage += net;
              this.onSendGarbage(this, net);
            }
          }
        }

        this.sfx('lineClear', count);
        if (prefersReducedMotion) {
          this.finishClear();
        } else {
          this.clearTimer = LINE_CLEAR_MS;
        }
      } else {
        this.combo = -1;
        if (inBufferOnly) {
          this.dead = true;
          this.onTopOut(this);
          return;
        }
        if (!this.isSingle && this.pendingGarbage > 0) {
          this.applyPendingGarbage();
        }
        this.spawnNext();
      }
      this.syncUI();
    }

    finishClear() {
      const count = this.clearingRows.length;
      const set = new Set(this.clearingRows);
      const kept = this.board.filter((_, i) => !set.has(i));
      while (kept.length < TOTAL_ROWS) kept.unshift(Array(COLS).fill(null));
      this.board = kept;
      this.clearingRows = [];

      this.lines += count;
      this.levelLines += count;

      // Advance level across 100 levels
      const prevBiome = getBiomeForLevel(this.level);
      let leveledUp = false;
      while (this.level < MAX_LEVEL && this.levelLines >= getLinesPerLevel(this.level)) {
        this.levelLines -= getLinesPerLevel(this.level);
        this.level += 1;
        leveledUp = true;
      }

      if (this.level === MAX_LEVEL && this.levelLines >= getLinesPerLevel(MAX_LEVEL) && this.isSingle && !this.won) {
        this.won = true;
        this.syncUI();
        this.onVictory100(this);
        return;
      }

      if (leveledUp) {
        const nextBiome = getBiomeForLevel(this.level);
        if (nextBiome !== prevBiome) {
          this.sfx('biomeShift');
          this.popups.push({
            text: `LV ${this.level}`,
            sub: nextBiome.name.toUpperCase(),
            y: 7,
            age: 0,
            dur: 1600,
          });
        } else {
          this.sfx('levelUp');
        }
        this.onLevelChange(this, this.level, nextBiome !== prevBiome);
      }

      this.spawnNext();
      this.syncUI();
    }

    update(dtMs) {
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dtMs * 0.032);
      if (this.popups.length > 0) {
        for (const p of this.popups) p.age += dtMs;
        this.popups = this.popups.filter((p) => p.age < p.dur);
      }
      if (this.dead || this.won) return;

      if (this.clearingRows.length > 0) {
        this.clearTimer -= dtMs;
        if (this.clearTimer <= 0) this.finishClear();
        return;
      }

      // Horizontal DAS / ARR
      if (this.moveDir !== 0) {
        this.dasTimer += dtMs;
        if (this.dasTimer >= DAS_DELAY) {
          this.arrTimer += dtMs;
          while (this.arrTimer >= ARR_RATE) {
            this.arrTimer -= ARR_RATE;
            if (!this.tryMove(this.moveDir, 0)) break;
          }
        }
      }

      // Gravity / soft drop
      if (this.softDrop) {
        this.softTimer += dtMs;
        while (this.softTimer >= SOFT_DROP_MS) {
          this.softTimer -= SOFT_DROP_MS;
          if (this.tryMove(0, 1)) {
            this.score += 1;
            this.syncUI();
          } else {
            break;
          }
        }
      } else {
        const grav = getGravityMs(this.level, this.diffKey);
        this.dropTimer += dtMs;
        if (this.dropTimer >= grav) {
          this.dropTimer %= grav;
          this.tryMove(0, 1, true);
        }
      }

      // Lock delay
      if (this.isGrounded()) {
        this.lockTimer += dtMs;
        if (this.lockTimer >= DIFFICULTIES[this.diffKey].lockDelay) {
          this.lockPiece(false);
        }
      } else {
        this.lockTimer = 0;
      }
    }

    syncUI() {
      this.els.score.textContent = this.score.toLocaleString();
      this.els.level.textContent = `${this.level} / ${MAX_LEVEL}`;
      const need = getLinesPerLevel(this.level);
      const pct = this.level >= MAX_LEVEL && this.won ? 100 : Math.min(100, Math.round((this.levelLines / need) * 100));
      this.els.levelFill.style.width = `${pct}%`;
      this.els.lines.textContent = this.lines.toLocaleString();
      if (this.isSingle) {
        this.els.bestOrSent.textContent = Math.max(this.bestScoreRef, this.score).toLocaleString();
      } else {
        this.els.bestOrSent.textContent = String(this.sentGarbage);
      }
      if (this.els.garbageFill) {
        this.els.garbageFill.style.height = `${Math.min(100, this.pendingGarbage * 10)}%`;
      }
    }

    resize() {
      const rect = this.canvasWrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cellSize = w / COLS;

      const extras = [
        [this.holdCanvas, this.holdCtx, 96, 60],
        [this.nextCanvas, this.nextCtx, 108, 220],
        [this.nextMobileCanvas, this.nextMobileCtx, 76, 60],
      ];
      for (const [cvs, ctx, lw, lh] of extras) {
        cvs.width = lw * dpr;
        cvs.height = lh * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    render(biome) {
      const ctx = this.ctx;
      const s = this.cellSize;
      const w = s * COLS;
      const h = s * VISIBLE_ROWS;

      ctx.save();
      ctx.fillStyle = biome.boardBg;
      ctx.fillRect(0, 0, w, h);

      if (this.shake > 0.05) ctx.translate(0, this.shake);

      // Subtle futuristic grid
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.strokeStyle = c === 5 ? hexToRgba(biome.accent, 0.14) : 'rgba(255,255,255,0.045)';
        const x = Math.round(c * s) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let r = 1; r < VISIBLE_ROWS; r++) {
        ctx.strokeStyle = r % 5 === 0 ? hexToRgba(biome.accent, 0.12) : 'rgba(255,255,255,0.045)';
        const y = Math.round(r * s) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Locked tiles
      const clearSet = this.clearingRows.length > 0 ? new Set(this.clearingRows) : null;
      for (let r = BUFFER_ROWS; r < TOTAL_ROWS; r++) {
        const isClr = clearSet && clearSet.has(r);
        for (let c = 0; c < COLS; c++) {
          const cell = this.board[r][c];
          if (!cell) continue;
          const px = c * s;
          const py = (r - BUFFER_ROWS) * s;
          if (isClr) {
            const p = 1 - Math.max(0, this.clearTimer) / LINE_CLEAR_MS;
            drawTile(ctx, px, py, s, cell, biome, Math.max(0, 1 - p * 0.5));
            ctx.save();
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px, py, s, s);
            ctx.restore();
          } else {
            drawTile(ctx, px, py, s, cell, biome, 1);
          }
        }
      }

      // Ghost piece
      if (this.current && store.showGhost && !this.dead && !this.won) {
        const gy = this.getGhostY();
        const mat = ROTATIONS[this.current.type][this.current.rot];
        if (gy > this.current.y) {
          for (let r = 0; r < mat.length; r++) {
            for (let c = 0; c < mat[r].length; c++) {
              if (!mat[r][c]) continue;
              const vr = gy + r - BUFFER_ROWS;
              if (vr >= 0 && vr < VISIBLE_ROWS) {
                drawGhostTile(ctx, (this.current.x + c) * s, vr * s, s, this.current.type, biome);
              }
            }
          }
        }
      }

      // Active piece
      if (this.current && !this.dead && !this.won) {
        const mat = ROTATIONS[this.current.type][this.current.rot];
        const lp = this.isGrounded() ? Math.min(1, this.lockTimer / DIFFICULTIES[this.diffKey].lockDelay) : 0;
        const alpha = 1 - lp * 0.25;
        for (let r = 0; r < mat.length; r++) {
          for (let c = 0; c < mat[r].length; c++) {
            if (!mat[r][c]) continue;
            const vr = this.current.y + r - BUFFER_ROWS;
            if (vr >= 0 && vr < VISIBLE_ROWS) {
              drawTile(ctx, (this.current.x + c) * s, vr * s, s, this.current.type, biome, alpha);
            }
          }
        }
      }

      // Popups
      for (const pop of this.popups) {
        const t = pop.age / pop.dur;
        const alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
        const py = (pop.y + 0.5) * s - t * 26;
        ctx.save();
        ctx.globalAlpha = alpha;
        const pw = Math.max(104, s * 4.2);
        const ph = s * 1.5;
        roundRect(ctx, w / 2 - pw / 2, py - ph / 2, pw, ph, 10);
        ctx.fillStyle = 'rgba(7, 12, 22, 0.9)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = biome.accent;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.font = `800 ${Math.max(13, Math.round(s * 0.46))}px system-ui, sans-serif`;
        ctx.fillText(pop.text, w / 2, py - ph * 0.14);
        ctx.fillStyle = biome.accent;
        ctx.font = `700 ${Math.max(12, Math.round(s * 0.34))}px monospace`;
        ctx.fillText(pop.sub, w / 2, py + ph * 0.24);
        ctx.restore();
      }

      // Dead dim tint
      if (this.dead) {
        ctx.fillStyle = 'rgba(10, 4, 8, 0.55)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fb7185';
        ctx.font = `800 ${Math.max(16, Math.round(s * 0.65))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KO', w / 2, h / 2);
      }

      ctx.restore();

      // Hold & Next previews
      this.holdCtx.clearRect(0, 0, 96, 60);
      if (this.holdType) {
        drawCenteredPiece(this.holdCtx, this.holdType, 96, 60, 0, 19, biome, this.canHold ? 1 : 0.4);
      }

      this.nextCtx.clearRect(0, 0, 108, 220);
      const slotH = 220 / NEXT_COUNT;
      for (let i = 0; i < NEXT_COUNT; i++) {
        const type = this.queue[i];
        if (!type) continue;
        drawCenteredPiece(this.nextCtx, type, 108, slotH, i * slotH, i === 0 ? 21 : 17, biome, i === 0 ? 1 : 0.85);
      }

      this.nextMobileCtx.clearRect(0, 0, 76, 60);
      if (this.queue[0]) {
        drawCenteredPiece(this.nextMobileCtx, this.queue[0], 76, 60, 0, 17, biome, 1);
      }
    }
  }

  // -------------------- Smart Heuristic AI Controller --------------------
  class AIController {
    constructor(engine, diffKey) {
      this.engine = engine;
      this.diffKey = diffKey;
      this.thinkTimer = 0;
      this.target = null; // { rot, x }
    }

    evaluateBoard(board) {
      let aggregateHeight = 0;
      let holes = 0;
      let bumpiness = 0;
      const heights = Array(COLS).fill(0);
      for (let c = 0; c < COLS; c++) {
        let seenBlock = false;
        for (let r = 0; r < TOTAL_ROWS; r++) {
          if (board[r][c] !== null) {
            if (!seenBlock) {
              heights[c] = TOTAL_ROWS - r;
              seenBlock = true;
            }
          } else if (seenBlock) {
            holes++;
          }
        }
        aggregateHeight += heights[c];
      }
      for (let c = 0; c < COLS - 1; c++) {
        bumpiness += Math.abs(heights[c] - heights[c + 1]);
      }
      let completed = 0;
      for (let r = BUFFER_ROWS; r < TOTAL_ROWS; r++) {
        if (board[r].every((cell) => cell !== null)) completed++;
      }
      return (-0.51 * aggregateHeight) + (0.76 * completed) + (-0.38 * holes) + (-0.19 * bumpiness);
    }

    pickBestMove() {
      const e = this.engine;
      if (!e.current) return null;
      const type = e.current.type;
      const diff = DIFFICULTIES[this.diffKey];
      const candidates = [];

      const rotCount = type === 'O' ? 1 : 4;
      for (let rot = 0; rot < rotCount; rot++) {
        const mat = ROTATIONS[type][rot];
        for (let x = -2; x < COLS + 1; x++) {
          if (e.collides(type, rot, x, 2)) continue;
          let y = 2;
          while (!e.collides(type, rot, x, y + 1)) y++;
          const copy = e.board.map((row) => row.slice());
          let valid = true;
          for (let r = 0; r < mat.length; r++) {
            for (let c = 0; c < mat[r].length; c++) {
              if (!mat[r][c]) continue;
              const by = y + r;
              const bx = x + c;
              if (by < 0 || by >= TOTAL_ROWS || bx < 0 || bx >= COLS) { valid = false; break; }
              copy[by][bx] = type;
            }
          }
          if (!valid) continue;
          const score = this.evaluateBoard(copy) + (Math.random() - 0.5) * diff.aiNoise * 4;
          candidates.push({ rot, x, score });
        }
      }
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => b.score - a.score);
      return candidates[0];
    }

    update(dtMs) {
      const e = this.engine;
      if (e.dead || e.won || !e.current || e.clearingRows.length > 0) {
        this.target = null;
        return;
      }
      const stepMs = DIFFICULTIES[this.diffKey].aiMs;
      this.thinkTimer += dtMs;
      if (this.thinkTimer < stepMs) return;
      this.thinkTimer = 0;

      if (!this.target || this.target.piece !== e.current) {
        const best = this.pickBestMove();
        this.target = best ? { ...best, piece: e.current } : null;
        if (!this.target) {
          e.hardDrop();
          return;
        }
      }

      if (e.current.rot !== this.target.rot) {
        if (!e.tryRotate(1, true)) this.target.rot = e.current.rot;
      } else if (e.current.x < this.target.x) {
        if (!e.tryMove(1, 0, true)) e.hardDrop();
      } else if (e.current.x > this.target.x) {
        if (!e.tryMove(-1, 0, true)) e.hardDrop();
      } else {
        e.hardDrop();
        this.target = null;
      }
    }
  }

  // -------------------- Match Control --------------------
  function formatTime(ms) {
    const sec = Math.floor(ms / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function buildKeysLegend() {
    const p1List = $('p1-keys-list');
    const p2List = $('p2-keys-list');
    const soloRows = [
      ['Move', '← →'], ['Rotate', '↑ / Z'], ['Drop', '↓ / Space'], ['Hold', 'C'], ['Pause', 'P'],
    ];
    const p1Rows = [
      ['Move', 'A D'], ['Rotate', 'W / Q'], ['Drop', 'S / Space'], ['Hold', 'E'],
    ];
    const p2Rows = [
      ['Move', '← →'], ['Rotate', '↑ / /'], ['Drop', '↓ / ↵'], ['Hold', 'Shift'],
    ];
    const render = (rows) => rows.map(([a, b]) => `<div class="key-row"><span>${a}</span><kbd class="kbd">${b}</kbd></div>`).join('');
    p1List.innerHTML = render(selectedMode === 'local2p' ? p1Rows : soloRows);
    p2List.innerHTML = render(p2Rows);
    $('p1-hold-key').textContent = selectedMode === 'local2p' ? 'E' : 'C';
  }

  function launchMatch() {
    ensureAudio();
    const p1Prof = getActiveProfile();
    const isSingle = selectedMode === 'single';
    const isVs = !isSingle;

    viewHub.classList.add('hidden');
    viewPlay.classList.remove('hidden');
    pauseBtn.classList.remove('hidden');
    currentView = 'play';
    gameState = 'playing';
    matchElapsedMs = 0;
    heldKeys.clear();

    arenaGrid.classList.toggle('mode-single', isSingle);
    arenaGrid.classList.toggle('mode-vs', isVs);
    vsDivider.classList.toggle('hidden', isSingle);
    p2Arena.classList.toggle('hidden', isSingle);
    $('touch-controls').classList.toggle('hidden', selectedMode === 'local2p');

    $('p1-banner-name').textContent = p1Prof.name;
    $('p1-banner-badge').textContent = DIFFICULTIES[selectedDiff].label.toUpperCase();
    $('p1-best-label').textContent = isSingle ? 'Best' : 'Sent';

    buildKeysLegend();

    const startBiome = getBiomeForLevel(startLevel);
    applyBiome(startBiome, String(startLevel));

    p1Engine = new TetrisEngine({
      id: 'p1',
      canvas: $('p1-canvas'),
      canvasWrap: $('p1-canvas-wrap'),
      holdCanvas: $('p1-hold-canvas'),
      nextCanvas: $('p1-next-canvas'),
      nextMobileCanvas: $('p1-next-mobile'),
      els: {
        score: $('p1-score'),
        level: $('p1-level'),
        levelFill: $('p1-level-fill'),
        lines: $('p1-lines'),
        bestOrSent: $('p1-best'),
        garbageFill: $('p1-garbage-fill'),
      },
      diffKey: selectedDiff,
      startLevel,
      isSingle,
      bestScoreRef: p1Prof.bestScore,
      onSendGarbage: (_, amt) => {
        if (p2Engine) p2Engine.addGarbage(amt);
      },
      onLevelChange: (_, lv, biomeChanged) => {
        const b = getBiomeForLevel(lv);
        applyBiome(b, String(lv));
        if (biomeChanged) announce(`Level ${lv}: Entering ${b.name}!`);
      },
      onTopOut: () => handleMatchEnd(isSingle ? 'gameover' : 'p2win'),
      onVictory100: () => handleMatchEnd('victory100'),
    });

    if (isVs) {
      const p2Prof = selectedMode === 'local2p' ? getProfileById(store.p2Id) : null;
      $('p2-banner-name').textContent = selectedMode === 'ai' ? 'NEXUS AI' : (p2Prof ? p2Prof.name : 'PLAYER 2');
      $('p2-banner-badge').textContent = selectedMode === 'ai' ? DIFFICULTIES[selectedDiff].label.toUpperCase() : 'P2';

      p2Engine = new TetrisEngine({
        id: 'p2',
        canvas: $('p2-canvas'),
        canvasWrap: $('p2-canvas-wrap'),
        holdCanvas: $('p2-hold-canvas'),
        nextCanvas: $('p2-next-canvas'),
        nextMobileCanvas: $('p2-next-mobile'),
        els: {
          score: $('p2-score'),
          level: $('p2-level'),
          levelFill: $('p2-level-fill'),
          lines: $('p2-lines'),
          bestOrSent: $('p2-sent'),
          garbageFill: $('p2-garbage-fill'),
        },
        diffKey: selectedDiff,
        startLevel,
        isSingle: false,
        muteSfx: selectedMode === 'ai',
        onSendGarbage: (_, amt) => {
          if (p1Engine) p1Engine.addGarbage(amt);
        },
        onTopOut: () => handleMatchEnd('p1win'),
      });
      aiController = selectedMode === 'ai' ? new AIController(p2Engine, selectedDiff) : null;
    } else {
      p2Engine = null;
      aiController = null;
    }

    // Resize after layout paints
    requestAnimationFrame(() => {
      p1Engine && p1Engine.resize();
      p2Engine && p2Engine.resize();
    });

    if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
      document.activeElement.blur();
    }
    announce(`Mission launched at Level ${startLevel}.`);
  }

  function handleMatchEnd(outcome) {
    if (gameState === 'ended') return;
    gameState = 'ended';
    const p1Prof = getActiveProfile();
    const p1 = p1Engine;
    const xpBase = Math.round(p1.score / 35 + p1.lines * 18 + (p1.level - startLevel + 1) * 12);
    const modeLabel = selectedMode === 'single' ? 'Solo' : selectedMode === 'ai' ? 'VS AI' : '2P VS';

    if (outcome === 'victory100') {
      const xp = xpBase + 600;
      recordMatch(p1Prof, { mode: modeLabel, score: p1.score, level: 100, lines: p1.lines, result: 'CLEAR', xpEarned: xp });
      sfx.victory();
      showGameDialog({
        eyebrow: 'MISSION COMPLETE',
        title: 'Level 100 Cleared!',
        subtitle: `You conquered all 10 biomes on ${DIFFICULTIES[selectedDiff].label}.`,
        stats: { score: p1.score, level: 100, lines: p1.lines, xp },
        primaryText: 'Play Again',
        onPrimary: () => { gameDialog.close(); launchMatch(); },
        secondaryText: 'Change Biome',
        onSecondary: () => { gameDialog.close(); returnToHub(); },
      });
    } else if (outcome === 'gameover') {
      const xp = Math.max(25, xpBase);
      recordMatch(p1Prof, { mode: modeLabel, score: p1.score, level: p1.level, lines: p1.lines, result: 'SOLO', xpEarned: xp });
      sfx.gameOver();
      showGameDialog({
        eyebrow: 'TRANSMISSION LOST',
        title: 'Game Over',
        subtitle: `Reached Level ${p1.level} in ${getBiomeForLevel(p1.level).name}.`,
        stats: { score: p1.score, level: p1.level, lines: p1.lines, xp },
        primaryText: 'Retry Mission',
        onPrimary: () => { gameDialog.close(); launchMatch(); },
        secondaryText: 'Back to Hub',
        onSecondary: () => { gameDialog.close(); returnToHub(); },
      });
    } else if (outcome === 'p1win') {
      const xp = xpBase + 220;
      recordMatch(p1Prof, { mode: modeLabel, score: p1.score, level: p1.level, lines: p1.lines, result: 'WIN', xpEarned: xp });
      if (selectedMode === 'local2p') {
        const p2Prof = getProfileById(store.p2Id);
        if (p2Prof && p2Prof.id !== p1Prof.id) {
          recordMatch(p2Prof, { mode: modeLabel, score: p2Engine.score, level: p2Engine.level, lines: p2Engine.lines, result: 'LOSS', xpEarned: 80 });
        }
      }
      sfx.victory();
      showGameDialog({
        eyebrow: 'VICTORY',
        title: `${p1Prof.name} Wins!`,
        subtitle: `${p1.sentGarbage} garbage lines sent in ${formatTime(matchElapsedMs)}.`,
        stats: { score: p1.score, level: p1.level, lines: p1.lines, xp },
        primaryText: 'Rematch',
        onPrimary: () => { gameDialog.close(); launchMatch(); },
        secondaryText: 'Back to Hub',
        onSecondary: () => { gameDialog.close(); returnToHub(); },
      });
    } else if (outcome === 'p2win') {
      const xp = Math.max(40, Math.round(xpBase * 0.7));
      const p2Name = $('p2-banner-name').textContent;
      recordMatch(p1Prof, { mode: modeLabel, score: p1.score, level: p1.level, lines: p1.lines, result: 'LOSS', xpEarned: xp });
      if (selectedMode === 'local2p') {
        const p2Prof = getProfileById(store.p2Id);
        if (p2Prof && p2Prof.id !== p1Prof.id) {
          recordMatch(p2Prof, { mode: modeLabel, score: p2Engine.score, level: p2Engine.level, lines: p2Engine.lines, result: 'WIN', xpEarned: 240 });
        }
      }
      sfx.gameOver();
      showGameDialog({
        eyebrow: 'DEFEAT',
        title: `${p2Name} Wins`,
        subtitle: `Match lasted ${formatTime(matchElapsedMs)}. Ready for a rematch?`,
        stats: { score: p1.score, level: p1.level, lines: p1.lines, xp },
        primaryText: 'Rematch',
        onPrimary: () => { gameDialog.close(); launchMatch(); },
        secondaryText: 'Back to Hub',
        onSecondary: () => { gameDialog.close(); returnToHub(); },
      });
    }
    refreshProfileUI();
  }

  let primaryCb = null;
  let secondaryCb = null;

  function showGameDialog({ eyebrow, title, subtitle, stats, primaryText, onPrimary, secondaryText, onSecondary }) {
    dialogEyebrow.textContent = eyebrow;
    dialogTitle.textContent = title;
    dialogSubtitle.textContent = subtitle;
    if (stats) {
      dialogStats.classList.remove('hidden');
      dScore.textContent = stats.score.toLocaleString();
      dLevel.textContent = `${stats.level} / 100`;
      dLines.textContent = stats.lines.toLocaleString();
      dXp.textContent = `+${stats.xp.toLocaleString()}`;
    } else {
      dialogStats.classList.add('hidden');
    }
    dialogPrimaryBtn.textContent = primaryText;
    dialogSecondaryBtn.textContent = secondaryText;
    primaryCb = onPrimary;
    secondaryCb = onSecondary;
    if (!gameDialog.open) gameDialog.showModal();
  }

  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    heldKeys.clear();
    if (p1Engine) { p1Engine.moveDir = 0; p1Engine.softDrop = false; }
    if (p2Engine) { p2Engine.moveDir = 0; p2Engine.softDrop = false; }
    showGameDialog({
      eyebrow: 'SYSTEM PAUSED',
      title: 'Paused',
      subtitle: `Level ${p1Engine ? p1Engine.level : startLevel} · ${activeBiome.name}`,
      stats: null,
      primaryText: 'Resume',
      onPrimary: resumeGame,
      secondaryText: 'Restart',
      onSecondary: () => { gameDialog.close(); launchMatch(); },
    });
    announce('Game paused.');
  }

  function resumeGame() {
    if (gameDialog.open) gameDialog.close();
    if (currentView !== 'play' || gameState !== 'paused') return;
    gameState = 'playing';
    lastTs = performance.now();
    announce('Game resumed.');
  }

  function returnToHub() {
    if (gameDialog.open) gameDialog.close();
    currentView = 'hub';
    gameState = 'idle';
    p1Engine = null;
    p2Engine = null;
    aiController = null;
    heldKeys.clear();
    viewPlay.classList.add('hidden');
    viewHub.classList.remove('hidden');
    pauseBtn.classList.add('hidden');
    applyBiome(getBiomeForLevel(startLevel), `${startLevel}`);
    refreshProfileUI();
  }

  // Expose hardware back button handler for Android WebView wrapper
  window.__tetrisHandleBack = () => {
    if (profileDialog.open) { profileDialog.close(); return true; }
    if (controlsDialog.open) { controlsDialog.close(); return true; }
    if (currentView === 'play') {
      if (gameState === 'playing') { pauseGame(); return true; }
      if (gameState === 'paused') { resumeGame(); return true; }
      returnToHub();
      return true;
    }
    return false;
  };

  // -------------------- Main Animation Loop --------------------
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!isVisible) return;
    const dtMs = Math.min(80, Math.max(0, ts - lastTs));
    lastTs = ts;

    drawBg(dtMs / 1000);

    if (currentView === 'play') {
      if (gameState === 'playing') {
        matchElapsedMs += dtMs;
        if (selectedMode !== 'single') {
          matchTimerEl.textContent = formatTime(matchElapsedMs);
        }
        if (p1Engine) p1Engine.update(dtMs);
        if (aiController) aiController.update(dtMs);
        if (p2Engine) p2Engine.update(dtMs);
      }
      if (p1Engine) p1Engine.render(activeBiome);
      if (p2Engine) p2Engine.render(activeBiome);
    }
  }

  // -------------------- Input Handling --------------------
  function updateMoveDirFor(engine, leftKey, rightKey) {
    const l = heldKeys.has(leftKey);
    const r = heldKeys.has(rightKey);
    const next = l && !r ? -1 : r && !l ? 1 : 0;
    if (next !== engine.moveDir) {
      engine.moveDir = next;
      engine.dasTimer = 0;
      engine.arrTimer = 0;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (profileDialog.open || controlsDialog.open) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const k = e.key;
    const kl = k.toLowerCase();
    const code = e.code;

    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (currentView === 'play' && (kl === 'p' || k === 'Escape')) {
      if (gameState === 'playing') pauseGame();
      else if (gameState === 'paused') resumeGame();
      return;
    }

    if (currentView !== 'play' || gameState !== 'playing' || !p1Engine) return;
    ensureAudio();

    if (selectedMode === 'local2p' && p2Engine) {
      // P1: WASD + Q/E + Space
      if (kl === 'a' || kl === 'd') {
        heldKeys.add(kl);
        p1Engine.moveDir = kl === 'a' ? -1 : 1;
        p1Engine.dasTimer = 0;
        p1Engine.arrTimer = 0;
        p1Engine.tryMove(p1Engine.moveDir, 0);
      } else if (kl === 's') {
        p1Engine.softDrop = true;
        p1Engine.softTimer = 0;
        if (p1Engine.tryMove(0, 1)) { p1Engine.score += 1; p1Engine.syncUI(); }
      } else if (kl === 'w') {
        p1Engine.tryRotate(1);
      } else if (kl === 'q') {
        p1Engine.tryRotate(-1);
      } else if (kl === 'e') {
        p1Engine.hold();
      } else if (k === ' ') {
        p1Engine.hardDrop();
      }

      // P2: Arrows + / + Shift + Enter
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        heldKeys.add(k);
        p2Engine.moveDir = k === 'ArrowLeft' ? -1 : 1;
        p2Engine.dasTimer = 0;
        p2Engine.arrTimer = 0;
        p2Engine.tryMove(p2Engine.moveDir, 0);
      } else if (k === 'ArrowDown') {
        p2Engine.softDrop = true;
        p2Engine.softTimer = 0;
        if (p2Engine.tryMove(0, 1)) { p2Engine.score += 1; p2Engine.syncUI(); }
      } else if (k === 'ArrowUp') {
        p2Engine.tryRotate(1);
      } else if (k === '/') {
        p2Engine.tryRotate(-1);
      } else if (code === 'ShiftRight' || code === 'ShiftLeft') {
        p2Engine.hold();
      } else if (k === 'Enter') {
        p2Engine.hardDrop();
      }
    } else {
      // Solo or VS AI: standard Arrow/ZXC/Space/Shift controls (+ WASD convenience)
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        heldKeys.add(k);
        p1Engine.moveDir = k === 'ArrowLeft' ? -1 : 1;
        p1Engine.dasTimer = 0;
        p1Engine.arrTimer = 0;
        p1Engine.tryMove(p1Engine.moveDir, 0);
      } else if (k === 'ArrowDown') {
        p1Engine.softDrop = true;
        p1Engine.softTimer = 0;
        if (p1Engine.tryMove(0, 1)) { p1Engine.score += 1; p1Engine.syncUI(); }
      } else if (k === 'ArrowUp' || kl === 'x') {
        p1Engine.tryRotate(1);
      } else if (kl === 'z') {
        p1Engine.tryRotate(-1);
      } else if (k === ' ') {
        p1Engine.hardDrop();
      } else if (kl === 'c' || code === 'ShiftLeft' || code === 'ShiftRight') {
        p1Engine.hold();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key;
    const kl = k.toLowerCase();
    if (!p1Engine) return;

    if (selectedMode === 'local2p' && p2Engine) {
      if (kl === 'a' || kl === 'd') {
        heldKeys.delete(kl);
        updateMoveDirFor(p1Engine, 'a', 'd');
      } else if (kl === 's') {
        p1Engine.softDrop = false;
      }
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        heldKeys.delete(k);
        updateMoveDirFor(p2Engine, 'ArrowLeft', 'ArrowRight');
      } else if (k === 'ArrowDown') {
        p2Engine.softDrop = false;
      }
    } else {
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        heldKeys.delete(k);
        updateMoveDirFor(p1Engine, 'ArrowLeft', 'ArrowRight');
      } else if (k === 'ArrowDown') {
        p1Engine.softDrop = false;
      }
    }
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    if (p1Engine) { p1Engine.moveDir = 0; p1Engine.softDrop = false; }
    if (p2Engine) { p2Engine.moveDir = 0; p2Engine.softDrop = false; }
  });

  // Touch Controls + Swipes on P1 canvas
  let repeatTimeout = null;
  let repeatInterval = null;
  function stopRepeat() {
    clearTimeout(repeatTimeout);
    clearInterval(repeatInterval);
    repeatTimeout = null;
    repeatInterval = null;
  }

  function doTouchAction(action) {
    if (gameState !== 'playing' || !p1Engine) return;
    ensureAudio();
    if (action === 'left') p1Engine.tryMove(-1, 0);
    else if (action === 'right') p1Engine.tryMove(1, 0);
    else if (action === 'softDrop') {
      if (p1Engine.tryMove(0, 1)) { p1Engine.score += 1; p1Engine.syncUI(); }
    } else if (action === 'hardDrop') p1Engine.hardDrop();
    else if (action === 'rotateCW') p1Engine.tryRotate(1);
    else if (action === 'rotateCCW') p1Engine.tryRotate(-1);
    else if (action === 'hold') p1Engine.hold();
  }

  document.querySelectorAll('.touch-btn').forEach((btn) => {
    const action = btn.dataset.action;
    const repeatable = action === 'left' || action === 'right' || action === 'softDrop';
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stopRepeat();
      doTouchAction(action);
      if (repeatable) {
        repeatTimeout = setTimeout(() => {
          repeatInterval = setInterval(() => doTouchAction(action), action === 'softDrop' ? 50 : 62);
        }, 165);
      }
    });
    btn.addEventListener('click', (e) => {
      if (e.detail === 0) doTouchAction(action);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stopRepeat));
  });

  // Swipe gestures on P1 playfield
  const p1Canvas = $('p1-canvas');
  let swipe = null;
  p1Canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'playing' || !p1Engine) return;
    swipe = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  });
  p1Canvas.addEventListener('pointermove', (e) => {
    if (!swipe || gameState !== 'playing' || !p1Engine) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    const step = Math.max(22, p1Engine.cellSize * 0.85);
    if (Math.abs(dx) >= step) {
      p1Engine.tryMove(dx > 0 ? 1 : -1, 0);
      swipe.x = e.clientX;
      swipe.moved = true;
    } else if (dy >= step) {
      if (p1Engine.tryMove(0, 1)) { p1Engine.score += 1; p1Engine.syncUI(); }
      swipe.y = e.clientY;
      swipe.moved = true;
    }
  });
  p1Canvas.addEventListener('pointerup', (e) => {
    if (!swipe || gameState !== 'playing' || !p1Engine) { swipe = null; return; }
    const dt = performance.now() - swipe.t;
    const dy = e.clientY - swipe.y;
    if (!swipe.moved && dt < 220) p1Engine.tryRotate(1);
    else if (dy < -42 && dt < 260) p1Engine.hardDrop();
    swipe = null;
  });
  p1Canvas.addEventListener('pointercancel', () => { swipe = null; });

  // -------------------- UI & Profile Rendering --------------------
  function renderAvatarHtml(profile) {
    const bg = hexToRgba(profile.color, 0.2);
    const border = hexToRgba(profile.color, 0.55);
    return `<span style="width:100%;height:100%;border-radius:inherit;display:inline-flex;align-items:center;justify-content:center;background:${bg};border:1px solid ${border};color:${profile.color}">${AVATAR_SVGS[profile.avatar % AVATAR_SVGS.length]}</span>`;
  }

  function refreshProfileUI() {
    const p = getActiveProfile();
    const rank = getRankInfo(p.xp);

    $('header-avatar').innerHTML = renderAvatarHtml(p);
    $('header-profile-name').textContent = p.name;
    $('header-profile-rank').textContent = `${rank.title} · LV ${p.maxLevel}`;

    $('hub-avatar').innerHTML = renderAvatarHtml(p);
    $('hub-profile-name').textContent = p.name;
    $('hub-profile-rank').textContent = `${rank.title} · Tier ${rank.tier}`;
    $('hub-xp-fill').style.width = `${rank.pct}%`;
    $('hub-xp-text').textContent = rank.label;
    $('hub-best').textContent = p.bestScore.toLocaleString();
    $('hub-max-level').textContent = String(p.maxLevel);
    $('hub-lines').textContent = p.totalLines.toLocaleString();
    $('hub-record').textContent = `${p.vsWins}–${p.vsLosses}`;

    // Update P2 selector for local 2P
    const p2Sel = $('p2-profile-select');
    const opts = [`<option value="">Guest Pilot (P2)</option>`];
    for (const prof of store.profiles) {
      if (prof.id === p.id) continue;
      opts.push(`<option value="${prof.id}" ${store.p2Id === prof.id ? 'selected' : ''}>${escapeHtml(prof.name)}</option>`);
    }
    p2Sel.innerHTML = opts.join('');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // Profile Modal Logic
  let draftAvatar = 0;
  let draftColor = BADGE_COLORS[0];

  function buildPickers() {
    $('avatar-picker').innerHTML = AVATAR_SVGS.map((svg, idx) =>
      `<button type="button" class="avatar-opt ${idx === draftAvatar ? 'selected' : ''}" data-idx="${idx}" role="radio" aria-checked="${idx === draftAvatar}" aria-label="Avatar emblem ${idx + 1}">${svg}</button>`
    ).join('');
    $('color-picker').innerHTML = BADGE_COLORS.map((col) =>
      `<button type="button" class="color-opt ${col === draftColor ? 'selected' : ''}" data-col="${col}" role="radio" aria-checked="${col === draftColor}" aria-label="Color ${col}" style="background:${col}"></button>`
    ).join('');

    $('avatar-picker').querySelectorAll('.avatar-opt').forEach((b) => {
      b.addEventListener('click', () => {
        draftAvatar = Number(b.dataset.idx);
        buildPickers();
      });
    });
    $('color-picker').querySelectorAll('.color-opt').forEach((b) => {
      b.addEventListener('click', () => {
        draftColor = b.dataset.col;
        buildPickers();
      });
    });
  }

  function renderProfileList() {
    const active = getActiveProfile();
    $('profile-list').innerHTML = store.profiles.map((p) => {
      const rank = getRankInfo(p.xp);
      return `
        <button type="button" class="profile-item ${p.id === active.id ? 'active' : ''}" data-id="${p.id}">
          <span class="avatar-slot">${renderAvatarHtml(p)}</span>
          <span class="profile-item-info">
            <div class="profile-item-name">${escapeHtml(p.name)}</div>
            <div class="profile-item-sub">${rank.title} · Best ${p.bestScore.toLocaleString()}</div>
          </span>
        </button>
      `;
    }).join('');

    $('profile-list').querySelectorAll('.profile-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.activeId = btn.dataset.id;
        const p = getActiveProfile();
        selectedDiff = p.prefDiff || selectedDiff;
        saveStore();
        syncDiffButtons();
        refreshProfileUI();
        renderProfileList();
        loadProfileIntoForm(p);
      });
    });

    const hist = active.history || [];
    $('history-list').innerHTML = hist.length === 0
      ? `<div class="muted-xs">No missions logged yet.</div>`
      : hist.map((h) => `<div class="history-row"><span><strong>${escapeHtml(h.mode)}</strong> · LV ${h.level}</span><span class="mono">${h.score.toLocaleString()} · ${escapeHtml(h.result)}</span></div>`).join('');
  }

  function loadProfileIntoForm(profile) {
    if (profile) {
      editingProfileId = profile.id;
      $('form-mode-label').textContent = 'Edit Active Profile';
      $('save-profile-btn').textContent = 'Save Changes';
      $('profile-name-input').value = profile.name;
      $('profile-diff-select').value = profile.prefDiff || 'classic';
      draftAvatar = profile.avatar;
      draftColor = profile.color;
      $('delete-profile-btn').classList.toggle('hidden', store.profiles.length <= 1);
    } else {
      editingProfileId = null;
      $('form-mode-label').textContent = 'Create New Profile';
      $('save-profile-btn').textContent = 'Create Profile';
      $('profile-name-input').value = '';
      $('profile-diff-select').value = selectedDiff;
      draftAvatar = Math.floor(Math.random() * AVATAR_SVGS.length);
      draftColor = BADGE_COLORS[store.profiles.length % BADGE_COLORS.length];
      $('delete-profile-btn').classList.add('hidden');
    }
    buildPickers();
  }

  function openProfileModal() {
    renderProfileList();
    loadProfileIntoForm(getActiveProfile());
    if (!profileDialog.open) profileDialog.showModal();
  }

  // -------------------- Wire Hub & Header Controls --------------------
  function syncDiffButtons() {
    const d = DIFFICULTIES[selectedDiff];
    $('diff-meta').textContent = `${d.speedMult}× speed · ${d.lockDelay}ms lock`;
    document.querySelectorAll('[data-diff]').forEach((b) => {
      const act = b.dataset.diff === selectedDiff;
      b.classList.toggle('active', act);
      b.setAttribute('aria-pressed', String(act));
    });
  }

  function syncLevelSlider() {
    const b = getBiomeForLevel(startLevel);
    $('start-level-range').value = String(startLevel);
    $('start-level-readout').textContent = `LV ${String(startLevel).padStart(2, '0')} / ${MAX_LEVEL} · ${b.name}`;
    applyBiome(b, String(startLevel));
  }

  // Quick biome jump chips
  $('biome-jump-strip').innerHTML = BIOMES.map((b) =>
    `<button type="button" class="biome-jump-btn" data-start="${b.startLevel}" title="${b.name} (LV ${b.range})"><span class="biome-jump-dot" style="background:${b.accent}"></span>${b.startLevel}</button>`
  ).join('');
  $('biome-jump-strip').querySelectorAll('.biome-jump-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      startLevel = Number(btn.dataset.start);
      syncLevelSlider();
    });
  });

  $('start-level-range').addEventListener('input', (e) => {
    startLevel = Number(e.target.value);
    syncLevelSlider();
  });

  document.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach((b) => {
        const act = b.dataset.mode === selectedMode;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', String(act));
      });
      $('p2-profile-row').classList.toggle('hidden', selectedMode !== 'local2p');
      $('launch-btn-text').textContent =
        selectedMode === 'single' ? 'Launch Mission' :
        selectedMode === 'ai' ? 'Start VS AI' : 'Start 2P Match';
    });
  });

  document.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDiff = btn.dataset.diff;
      syncDiffButtons();
    });
  });

  $('p2-profile-select').addEventListener('change', (e) => {
    store.p2Id = e.target.value || null;
    saveStore();
  });

  $('launch-btn').addEventListener('click', launchMatch);
  $('hub-controls-btn').addEventListener('click', () => controlsDialog.showModal());
  $('controls-close-btn').addEventListener('click', () => controlsDialog.close());
  $('profile-open-btn').addEventListener('click', openProfileModal);
  $('manage-profiles-btn').addEventListener('click', openProfileModal);
  $('profile-close-btn').addEventListener('click', () => profileDialog.close());
  $('new-profile-btn').addEventListener('click', () => loadProfileIntoForm(null));

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const rawName = $('profile-name-input').value.trim();
    if (!rawName) return;
    const prefDiff = $('profile-diff-select').value;

    if (editingProfileId) {
      const p = getProfileById(editingProfileId);
      if (p) {
        p.name = rawName.toUpperCase();
        p.avatar = draftAvatar;
        p.color = draftColor;
        p.prefDiff = prefDiff;
      }
    } else {
      const np = makeDefaultProfile(rawName.toUpperCase(), draftAvatar, draftColor, prefDiff);
      store.profiles.push(np);
      store.activeId = np.id;
    }
    selectedDiff = prefDiff;
    saveStore();
    syncDiffButtons();
    refreshProfileUI();
    renderProfileList();
    loadProfileIntoForm(getActiveProfile());
    announce(`Profile saved for ${rawName.toUpperCase()}.`);
  });

  $('delete-profile-btn').addEventListener('click', () => {
    if (store.profiles.length <= 1 || !editingProfileId) return;
    store.profiles = store.profiles.filter((p) => p.id !== editingProfileId);
    store.activeId = store.profiles[0].id;
    if (store.p2Id === editingProfileId) store.p2Id = null;
    saveStore();
    refreshProfileUI();
    renderProfileList();
    loadProfileIntoForm(getActiveProfile());
  });

  $('brand-home-btn').addEventListener('click', () => {
    if (currentView === 'play' && gameState === 'playing') pauseGame();
    else returnToHub();
  });

  pauseBtn.addEventListener('click', () => {
    if (gameState === 'playing') pauseGame();
    else if (gameState === 'paused') resumeGame();
  });

  dialogPrimaryBtn.addEventListener('click', () => primaryCb && primaryCb());
  dialogSecondaryBtn.addEventListener('click', () => secondaryCb && secondaryCb());
  dialogHubBtn.addEventListener('click', returnToHub);

  // Prevent Escape on game dialog from leaving game stuck paused without syncing
  gameDialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (gameState === 'paused') resumeGame();
    else returnToHub();
  });

  function syncAudioBtn() {
    soundBtn.setAttribute('aria-pressed', String(store.soundEnabled));
    soundOnIcon.classList.toggle('hidden', !store.soundEnabled);
    soundOffIcon.classList.toggle('hidden', store.soundEnabled);
  }
  soundBtn.addEventListener('click', () => {
    store.soundEnabled = !store.soundEnabled;
    saveStore();
    syncAudioBtn();
    if (store.soundEnabled) sfx.rotate();
  });

  function syncGhostBtn() {
    ghostBtn.setAttribute('aria-pressed', String(store.showGhost));
    ghostBtn.textContent = store.showGhost ? 'Ghost: On' : 'Ghost: Off';
  }
  ghostBtn.addEventListener('click', () => {
    store.showGhost = !store.showGhost;
    saveStore();
    syncGhostBtn();
  });

  document.addEventListener('visibilitychange', () => {
    isVisible = !document.hidden;
    if (!isVisible && currentView === 'play' && gameState === 'playing') {
      pauseGame();
    }
    if (isVisible) lastTs = performance.now();
  });

  window.addEventListener('resize', () => {
    resizeBg();
    if (p1Engine) p1Engine.resize();
    if (p2Engine) p2Engine.resize();
  });

  // -------------------- Boot --------------------
  initBgParticles();
  resizeBg();
  syncAudioBtn();
  syncGhostBtn();
  syncDiffButtons();
  refreshProfileUI();
  syncLevelSlider();
  lastTs = performance.now();
  rafId = requestAnimationFrame(loop);
})();
