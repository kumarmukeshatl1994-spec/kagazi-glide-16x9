(function (global) {
  'use strict';

  const KEY = 'kagazi_glide_fresh_v1';
  const MAX_LEVELS = 100;

  const PLANES = [
    { id: 'classic', name: 'Classic White', price: 0, primary: '#ffffff', shade: '#cbd5e1' },
    { id: 'crimson', name: 'Crimson Crane', price: 30, primary: '#fb7185', shade: '#be123c' },
    { id: 'royal', name: 'Royal Gold', price: 75, primary: '#fde047', shade: '#b45309' },
    { id: 'midnight', name: 'Midnight Neon', price: 140, primary: '#38bdf8', shade: '#1d4ed8' },
    { id: 'emerald', name: 'Emerald Dragon', price: 220, primary: '#34d399', shade: '#047857' }
  ];

  const TRAILS = [
    { id: 'dual_white', name: 'Dual Breeze', price: 0, colors: ['#ffffff', '#bae6fd'] },
    { id: 'sunset_ribbon', name: 'Sunset Ribbon', price: 45, colors: ['#fb7185', '#fbbf24'] },
    { id: 'aurora_arc', name: 'Aurora Arc', price: 110, colors: ['#22d3ee', '#a78bfa'] }
  ];

  const MISSIONS = [
    { id: 'dist_350', label: 'Glide 350m in a single flight', target: 350, reward: 30 },
    { id: 'dash_2', label: 'Use Fold Dash 2 times in one run', target: 2, reward: 15 },
    { id: 'coin_25', label: 'Collect 25 Dev Poddar Coins in one run', target: 25, reward: 35 }
  ];

  const state = {
    coins: 0,
    pendingCoins: 0,
    bestDist: 0,
    unlockedLevel: 1,
    selectedLevel: 1,
    ownedPlanes: ['classic'],
    equippedPlane: 'classic',
    ownedTrails: ['dual_white'],
    equippedTrail: 'dual_white',
    introPlayed: false,
    audio: { mapBgm: true, voice: true, sfx: true },
    missions: { dist_350: 0, dash_2: 0, coin_25: 0 }
  };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      Object.assign(state, {
        coins: Number(d.coins) || 0,
        pendingCoins: Number(d.pendingCoins) || 0,
        bestDist: Number(d.bestDist) || 0,
        unlockedLevel: clamp(Number(d.unlockedLevel) || 1, 1, MAX_LEVELS + 1),
        selectedLevel: clamp(Number(d.selectedLevel) || 1, 1, MAX_LEVELS),
        ownedPlanes: Array.isArray(d.ownedPlanes) && d.ownedPlanes.length ? d.ownedPlanes : ['classic'],
        equippedPlane: d.equippedPlane || 'classic',
        ownedTrails: Array.isArray(d.ownedTrails) && d.ownedTrails.length ? d.ownedTrails : ['dual_white'],
        equippedTrail: d.equippedTrail || 'dual_white',
        introPlayed: Boolean(d.introPlayed),
        audio: Object.assign({ mapBgm: true, voice: true, sfx: true }, d.audio || {}),
        missions: Object.assign({ dist_350: 0, dash_2: 0, coin_25: 0 }, d.missions || {})
      });
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (_) {}
    state.coins = 0; state.pendingCoins = 0; state.bestDist = 0;
    state.unlockedLevel = 1; state.selectedLevel = 1;
    state.ownedPlanes = ['classic']; state.equippedPlane = 'classic';
    state.ownedTrails = ['dual_white']; state.equippedTrail = 'dual_white';
    state.introPlayed = false;
    state.missions = { dist_350: 0, dash_2: 0, coin_25: 0 };
    save();
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  global.KagaziSave = { MAX_LEVELS, PLANES, TRAILS, MISSIONS, state, load, save, reset };
})(window);
