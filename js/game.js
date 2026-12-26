(function () {
  'use strict';

  const Save = window.KagaziSave;
  const Audio = window.KagaziAudio;

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const coinImg = new Image();
  coinImg.src = 'assets/coin_dev_poddar.png';

  const skyImg = new Image();
  skyImg.src = 'assets/skyparallax16x9.png';

  const magnetImg = new Image();
  magnetImg.src = 'assets/magnet_icon.png';

  const W = 1280;
  const H = 720;

  const Game = {
    mode: 'SPLASH',
    activeTab: 'map',
    level: 1,
    dist: 0,
    runCoins: 0,
    runDashes: 0,
    dashCharge: 1,
    dashTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    magnetTimer: 0,
    spawnTimer: 0.7,
    elapsed: 0,
    lastTime: 0,
    holding: false,
    plane: { x: 240, y: 340, vy: 0, angle: 0 },
    trail: [],
    obstacles: [],
    coins: [],
    magnets: [],
    shards: [],
    toastTimer: null,

    init() {
      Save.load();
      canvas.width = W;
      canvas.height = H;
      this.bindEvents();
      this.syncAudioChips();
      this.renderWallet(Save.state.coins);
      this.renderTabs();
      window.KagaziOnResume = () => {
        if (this.mode === 'PLAYING') {
          this.mode = 'PAUSED';
          this.showModal('pause-modal');
          this.showToast('Paused on background');
        } else if (this.mode === 'MAP' || this.mode === 'END') {
          Audio?.startMapBgm?.(false);
        }
      };
      this.lastTime = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    },

    bindEvents() {
      document.getElementById('btn-tap-start').addEventListener('click', () => {
        document.getElementById('splash-layer').classList.add('hidden');
        Audio?.playIntroOnce?.(() => {
          const cap = document.getElementById('intro-caption');
          cap.classList.add('show');
          setTimeout(() => cap.classList.remove('show'), 2800);
        });
        this.openMap(true);
      });

      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
          document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
          btn.classList.add('active');
          this.activeTab = btn.dataset.tab;
          document.getElementById(`tab-${this.activeTab}`).classList.add('active');
        });
      });

      document.getElementById('btn-jump-current').addEventListener('click', () => {
        const el = document.querySelector(`.lvl-btn[data-lv="${Save.state.selectedLevel}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      document.getElementById('btn-play-selected').addEventListener('click', () => this.startLevel(Save.state.selectedLevel));
      document.getElementById('btn-retry').addEventListener('click', () => this.startLevel(this.level));
      document.getElementById('btn-pause').addEventListener('click', () => {
        if (this.mode === 'PLAYING') { this.mode = 'PAUSED'; this.showModal('pause-modal'); }
      });
      document.getElementById('btn-resume').addEventListener('click', () => {
        this.hideModals(); this.mode = 'PLAYING'; this.lastTime = performance.now();
      });
      document.getElementById('btn-pause-map').addEventListener('click', () => this.openMap(false));
      document.getElementById('btn-end-map').addEventListener('click', () => this.openMap(true));

      const setClimb = (down) => {
        if (this.mode !== 'PLAYING') return;
        if (down && !this.holding) Audio?.playSfx?.('glide');
        this.holding = down;
      };
      canvas.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) setClimb(true); });
      window.addEventListener('pointerup', () => setClimb(false));

      document.getElementById('btn-dash').addEventListener('click', () => {
        if (this.mode !== 'PLAYING' || this.dashCharge < 1) return;
        this.dashCharge = 0;
        this.dashTimer = 0.65;
        this.runDashes += 1;
        Audio?.playSfx?.('dash');
        this.showToast('FOLD DASH!');
      });

      const toggleAudio = (key) => {
        Save.state.audio[key] = !Save.state.audio[key];
        Save.save();
        this.syncAudioChips();
        if (key === 'mapBgm') Audio?.startMapBgm?.(this.mode === 'PLAYING');
      };
      document.getElementById('btn-hud-bgm').addEventListener('click', () => toggleAudio('mapBgm'));
      document.getElementById('btn-hud-voice').addEventListener('click', () => toggleAudio('voice'));
      document.getElementById('btn-hud-sfx').addEventListener('click', () => toggleAudio('sfx'));

      document.getElementById('btn-export-save').addEventListener('click', () => {
        this.showToast(`Lv.${Save.state.unlockedLevel} • ${Save.state.coins} Coins`);
      });
      document.getElementById('btn-reset-save').addEventListener('click', () => {
        Save.reset(); this.renderWallet(0); this.renderTabs(); this.showToast('Progress reset');
      });
    },

    syncAudioChips() {
      document.getElementById('btn-hud-bgm').classList.toggle('off', !Save.state.audio.mapBgm);
      document.getElementById('btn-hud-voice').classList.toggle('off', !Save.state.audio.voice);
      document.getElementById('btn-hud-sfx').classList.toggle('off', !Save.state.audio.sfx);
    },

    showModal(id) {
      ['map-modal', 'pause-modal', 'end-modal'].forEach((m) => document.getElementById(m).classList.add('hidden'));
      if (id) document.getElementById(id).classList.remove('hidden');
    },

    hideModals() { this.showModal(null); },

    showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
    },

    renderWallet(val) {
      const s = Math.floor(val).toLocaleString();
      document.getElementById('hud-coins').textContent = s;
      document.getElementById('wallet-coins').textContent = s;
    },

    openMap(runCountUp) {
      this.mode = 'MAP';
      document.getElementById('hud-layer').classList.add('hidden');
      document.getElementById('touch-controls').classList.add('hidden');
      this.renderTabs();
      this.showModal('map-modal');
      Audio?.startMapBgm?.(false);

      if (runCountUp && Save.state.pendingCoins > 0) {
        const add = Save.state.pendingCoins;
        Save.state.pendingCoins = 0;
        const start = Save.state.coins;
        Save.state.coins += add;
        Save.save();
        const badge = document.getElementById('wallet-delta');
        badge.textContent = `+${add}`;
        badge.classList.remove('hidden');
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / 800);
          this.renderWallet(start + add * p);
          if (p < 1) requestAnimationFrame(step);
          else setTimeout(() => badge.classList.add('hidden'), 1200);
        };
        requestAnimationFrame(step);
      } else {
        this.renderWallet(Save.state.coins);
      }
    },

    renderTabs() {
      const grid = document.getElementById('level-grid');
      grid.innerHTML = '';
      for (let lv = 1; lv <= Save.MAX_LEVELS; lv++) {
        const btn = document.createElement('button');
        const done = lv < Save.state.unlockedLevel;
        const locked = lv > Save.state.unlockedLevel;
        const cur = lv === Save.state.selectedLevel && !locked;
        btn.type = 'button';
        btn.dataset.lv = lv;
        btn.className = `lvl-btn ${cur ? 'current' : done ? 'done' : locked ? 'locked' : ''}`;
        btn.textContent = locked ? `${lv}🔒` : `${lv}`;
        btn.disabled = locked;
        btn.addEventListener('click', () => {
          Save.state.selectedLevel = lv;
          Save.save();
          this.renderTabs();
        });
        grid.appendChild(btn);
      }

      const unlocked = Math.min(Save.MAX_LEVELS, Save.state.unlockedLevel);
      document.getElementById('map-summary').textContent = `Unlocked: Lv.${unlocked}/100 • Selected: Lv.${Save.state.selectedLevel}`;
      document.getElementById('btn-play-selected').textContent = `LAUNCH LEVEL ${Save.state.selectedLevel}`;

      this.renderShop('planes-list', Save.PLANES, Save.state.ownedPlanes, Save.state.equippedPlane, (item) => {
        if (!Save.state.ownedPlanes.includes(item.id)) {
          if (Save.state.coins < item.price) return this.showToast('Not enough Dev Poddar Coins');
          Save.state.coins -= item.price;
          Save.state.ownedPlanes.push(item.id);
        }
        Save.state.equippedPlane = item.id; Save.save(); this.renderWallet(Save.state.coins); this.renderTabs();
      });

      this.renderShop('trails-list', Save.TRAILS, Save.state.ownedTrails, Save.state.equippedTrail, (item) => {
        if (!Save.state.ownedTrails.includes(item.id)) {
          if (Save.state.coins < item.price) return this.showToast('Not enough Dev Poddar Coins');
          Save.state.coins -= item.price;
          Save.state.ownedTrails.push(item.id);
        }
        Save.state.equippedTrail = item.id; Save.save(); this.renderWallet(Save.state.coins); this.renderTabs();
      });

      const mList = document.getElementById('missions-list');
      mList.innerHTML = '';
      Save.MISSIONS.forEach((m) => {
        const li = document.createElement('li');
        li.className = 'mission-item';
        const cur = Save.state.missions[m.id] || 0;
        li.innerHTML = `<span>${m.label} (${Math.min(cur, m.target)}/${m.target})</span><strong>+${m.reward}</strong>`;
        mList.appendChild(li);
      });
    },

    renderShop(containerId, items, owned, equipped, onPick) {
      const box = document.getElementById(containerId);
      box.innerHTML = '';
      items.forEach((it) => {
        const card = document.createElement('button');
        card.type = 'button';
        const isEq = equipped === it.id;
        const isOwn = owned.includes(it.id);
        card.className = `shop-card ${isEq ? 'equipped' : ''}`;
        card.innerHTML = `<strong>${it.name}</strong><div style="margin-top:4px;font-size:0.78rem;">${isEq ? 'EQUIPPED' : isOwn ? 'Equip' : `${it.price} Coins`}</div>`;
        card.addEventListener('click', () => onPick(it));
        box.appendChild(card);
      });
    },

    startLevel(lv) {
      this.level = lv;
      this.mode = 'PLAYING';
      this.dist = 0; this.runCoins = 0; this.runDashes = 0;
      this.dashCharge = 1; this.dashTimer = 0; this.shakeTimer = 0; this.shakeMag = 0; this.magnetTimer = 0;
      this.spawnTimer = 0.6; this.holding = false;
      this.plane = { x: 240, y: H * 0.48, vy: -90, angle: 0 };
      this.trail = []; this.obstacles = []; this.coins = []; this.magnets = []; this.shards = [];
      Audio?.stopMapBgm?.();
      this.hideModals();
      document.getElementById('hud-layer').classList.remove('hidden');
      document.getElementById('touch-controls').classList.remove('hidden');
      this.showToast(`Level ${lv} — Hold to Glide`);
    },

    spawnWave() {
      const gap = Math.max(195, 290 - this.level * 0.85);
      const center = 140 + Math.random() * (H - gap - 270);
      const x = W + 90;
      this.obstacles.push({ x, y: 0, w: 72, h: center - gap * 0.5 });
      this.obstacles.push({ x, y: center + gap * 0.5, w: 72, h: H - 64 - (center + gap * 0.5) });
      for (let i = -1; i <= 1; i++) this.coins.push({ x: x + 36 + i * 56, y: center, r: 22, phase: i });
      if (Math.random() < 0.3) this.magnets.push({ x: x + 190, y: center, r: 28, phase: 0 });
    },

    shatter() {
      const planeCfg = Save.PLANES.find((p) => p.id === Save.state.equippedPlane) || Save.PLANES[0];
      this.shards.push({
        kind: 'ring',
        x: this.plane.x,
        y: this.plane.y,
        r: 14,
        maxR: 135,
        color: planeCfg.primary || '#fef08a',
        life: 0.42,
        maxLife: 0.42
      });

      for (let i = 0; i < 42; i++) {
        const isSpark = i >= 32;
        const a = isSpark
          ? Math.random() * Math.PI * 2
          : this.plane.angle + (Math.random() - 0.5) * Math.PI * 1.45;
        const spd = isSpark ? 260 + Math.random() * 520 : 140 + Math.random() * 440;
        const useShade = i % 3 === 0;
        this.shards.push({
          kind: isSpark ? 'spark' : 'paper',
          x: this.plane.x + (Math.random() - 0.5) * 28,
          y: this.plane.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(a) * spd + 70,
          vy: Math.sin(a) * spd - (isSpark ? 80 : 165),
          s: isSpark ? 5 + Math.random() * 6 : 12 + Math.random() * 18,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 20,
          flutter: Math.random() * Math.PI * 2,
          color: isSpark ? '#fef08a' : (useShade ? planeCfg.shade : planeCfg.primary),
          life: isSpark ? 0.45 + Math.random() * 0.25 : 1.05 + Math.random() * 0.4,
          maxLife: isSpark ? 0.7 : 1.45
        });
      }
    },

    finishRun(cleared) {
      this.mode = 'END';
      this.holding = false;
      Audio?.playSfx?.(cleared ? 'levelClear' : 'crash');
      if (!cleared) {
        this.shatter();
        this.shakeTimer = 0.24;
        this.shakeMag = 14;
      }

      Save.state.bestDist = Math.max(Save.state.bestDist, Math.floor(this.dist));
      Save.state.missions.dist_350 = Math.max(Save.state.missions.dist_350, Math.floor(this.dist));
      Save.state.missions.dash_2 = Math.max(Save.state.missions.dash_2, this.runDashes);
      Save.state.missions.coin_25 = Math.max(Save.state.missions.coin_25, this.runCoins);

      const bonus = cleared ? 15 + this.level * 2 : 0;
      const earned = this.runCoins + bonus;
      Save.state.pendingCoins += earned;
      if (cleared && this.level >= Save.state.unlockedLevel && this.level < Save.MAX_LEVELS) {
        Save.state.unlockedLevel = this.level + 1;
        Save.state.selectedLevel = this.level + 1;
      }
      Save.save();

      document.getElementById('hud-layer').classList.add('hidden');
      document.getElementById('touch-controls').classList.add('hidden');
      document.getElementById('end-eyebrow').textContent = cleared ? `LEVEL ${this.level} CLEARED` : 'CRASHED';
      document.getElementById('end-title').textContent = cleared ? 'Next Level Unlocked!' : 'Paper Shattered';
      document.getElementById('end-dist').textContent = `${Math.floor(this.dist)}m`;
      document.getElementById('end-coins').textContent = `+${earned}`;
      this.showModal('end-modal');
      Audio?.startMapBgm?.(false);
    },

    update(dt) {
      this.elapsed += dt;
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) this.shakeMag = 0;
      }
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i];
        if (s.kind === 'ring') {
          s.life -= dt;
          const p = 1 - Math.max(0, s.life / s.maxLife);
          s.r = 14 + (s.maxR - 14) * p;
          if (s.life <= 0) this.shards.splice(i, 1);
          continue;
        }
        s.flutter += dt * 16;
        s.vx *= Math.pow(0.45, dt);
        s.x += (s.vx + Math.sin(s.flutter) * 42) * dt;
        s.y += s.vy * dt;
        s.vy += (s.kind === 'spark' ? 420 : 620) * dt;
        s.rot += s.vr * dt;
        s.life -= dt;
        if (s.life <= 0) this.shards.splice(i, 1);
      }
      if (this.mode !== 'PLAYING') return;

      const speed = (390 + Math.min(340, this.level * 3.2)) * (this.dashTimer > 0 ? 1.65 : 1);
      if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
      else this.dashCharge = Math.min(1, this.dashCharge + dt * 0.24);
      document.getElementById('btn-dash').disabled = this.dashCharge < 1;

      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      document.getElementById('hud-magnet').classList.toggle('hidden', this.magnetTimer <= 0);
      document.getElementById('hud-magnet-sec').textContent = `${Math.ceil(this.magnetTimer)}s`;

      this.plane.vy += (this.holding ? -1680 : 980) * dt;
      this.plane.vy = Math.max(-520, Math.min(540, this.plane.vy));
      this.plane.y += this.plane.vy * dt;
      this.plane.angle += (this.plane.vy / 920 - this.plane.angle) * Math.min(1, dt * 12);

      this.trail.unshift({ x: this.plane.x - 24, y: this.plane.y });
      if (this.trail.length > 26) this.trail.pop();

      this.dist += speed * dt * 0.04;
      if (this.dist >= 160 + this.level * 22) return this.finishRun(true);
      if (this.plane.y < 28 || this.plane.y > H - 78) return this.finishRun(false);

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) { this.spawnWave(); this.spawnTimer = 1.45; }

      for (let i = this.magnets.length - 1; i >= 0; i--) {
        const m = this.magnets[i]; m.x -= speed * dt; m.phase += dt * 6;
        if (Math.hypot(this.plane.x - m.x, this.plane.y - m.y) < 52) {
          this.magnetTimer = 9; Audio?.playSfx?.('magnet'); this.showToast('COIN MAGNET!');
          this.magnets.splice(i, 1); continue;
        }
        if (m.x < -80) this.magnets.splice(i, 1);
      }

      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i]; c.x -= speed * dt; c.phase += dt * 5;
        const dx = this.plane.x - c.x, dy = this.plane.y - c.y, d = Math.hypot(dx, dy);
        if (this.magnetTimer > 0 && d < 360 && d > 1) { c.x += (dx / d) * 680 * dt; c.y += (dy / d) * 680 * dt; }
        if (d < 44) { this.runCoins += 1; Audio?.playSfx?.('coin'); this.coins.splice(i, 1); continue; }
        if (c.x < -60) this.coins.splice(i, 1);
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i]; o.x -= speed * dt;
        const cx = Math.max(o.x, Math.min(this.plane.x, o.x + o.w));
        const cy = Math.max(o.y, Math.min(this.plane.y, o.y + o.h));
        if (this.dashTimer <= 0 && Math.hypot(this.plane.x - cx, this.plane.y - cy) < 18) return this.finishRun(false);
        if (o.x < -120) this.obstacles.splice(i, 1);
      }

      document.getElementById('hud-dist').textContent = `${Math.floor(this.dist)}m`;
      document.getElementById('hud-lv').textContent = `Lv.${this.level}/100`;
      document.getElementById('hud-coins').textContent = String(Save.state.coins + this.runCoins);
    },

    render() {
      ctx.save();
      if (this.shakeTimer > 0) {
        const k = this.shakeTimer / 0.24;
        const ox = (Math.random() * 2 - 1) * this.shakeMag * k;
        const oy = (Math.random() * 2 - 1) * this.shakeMag * k;
        ctx.translate(ox, oy);
      }

      if (skyImg.complete && skyImg.naturalWidth > 0) {
        const shift = (Game.dist * 0.14) % W;
        ctx.drawImage(skyImg, -shift, 0, W, H);
        ctx.drawImage(skyImg, W - shift, 0, W, H);
      } else {
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(0.55, '#1e3a8a');
        sky.addColorStop(1, '#38bdf8');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
      }

      const trailCfg = Save.TRAILS.find((t) => t.id === Save.state.equippedTrail) || Save.TRAILS[0];
      if (this.trail.length > 2) {
        trailCfg.colors.forEach((col, idx) => {
          ctx.strokeStyle = col; ctx.lineWidth = 5;
          this.trail.forEach((pt, i) => {
            const y = pt.y + (idx === 0 ? -7 : 7);
            if (i === 0) ctx.moveTo(pt.x, y); else ctx.lineTo(pt.x, y);
          });
          ctx.stroke();
        });
      }

      for (const o of this.obstacles) {
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(o.x, o.y, o.w * 0.55, o.h);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(o.x + o.w * 0.55, o.y, o.w * 0.45, o.h);
      }

      for (const m of this.magnets) {
        const bobY = m.y + Math.sin(m.phase || 0) * 6;
        if (magnetImg.complete && magnetImg.naturalWidth > 0) {
          const size = 44;
          ctx.drawImage(magnetImg, m.x - size / 2, bobY - size / 2, size, size);
        } else {
          ctx.save();
          ctx.translate(m.x, bobY);
          ctx.strokeStyle = 'rgba(245,158,11,0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 32 + ((this.elapsed * 12) % 8), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(0, 0, 18, Math.PI * 0.15, Math.PI * 0.85, false);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const c of this.coins) {
        const bob = Math.sin(c.phase) * 6;
        const spinX = 0.72 + Math.abs(Math.cos(this.elapsed * 3.4 + c.phase)) * 0.28;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.scale(spinX, 1);

        ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.clip();

        if (coinImg.complete && coinImg.naturalWidth > 0) {
          ctx.drawImage(coinImg, -c.r, -c.r, c.r * 2, c.r * 2);
        } else {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(-c.r, -c.r, c.r * 2, c.r * 2);
        }

        ctx.shadowBlur = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fde68a';
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, H - 64, W, 64);

      if (this.mode === 'PLAYING' || this.mode === 'PAUSED') {
        const planeCfg = Save.PLANES.find((p) => p.id === Save.state.equippedPlane) || Save.PLANES[0];
        ctx.save(); ctx.translate(this.plane.x, this.plane.y); ctx.rotate(this.plane.angle);
        if (this.magnetTimer > 0) {
          ctx.strokeStyle = 'rgba(245,158,11,0.6)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(this.elapsed * 12) * 5, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = planeCfg.shade;
        ctx.beginPath(); ctx.moveTo(-30, -4); ctx.lineTo(38, 0); ctx.lineTo(-18, 20); ctx.closePath(); ctx.fill();
        ctx.fillStyle = planeCfg.primary;
        ctx.beginPath(); ctx.moveTo(-30, -4); ctx.lineTo(38, 0); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      for (const s of this.shards) {
        const alpha = Math.max(0, Math.min(1, s.life / (s.maxLife || 1)));
        ctx.save();
        ctx.globalAlpha = alpha;
        if (s.kind === 'ring') {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 5 * alpha;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.kind === 'spark') {
          ctx.translate(s.x, s.y);
          ctx.rotate(Math.atan2(s.vy, s.vx));
          ctx.fillStyle = s.color;
          ctx.fillRect(-s.s, -1.8, s.s * 2, 3.6);
        } else {
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.scale(1, 0.55 + Math.abs(Math.cos(s.flutter)) * 0.45);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.moveTo(-s.s * 0.65, -s.s * 0.35);
          ctx.lineTo(s.s * 0.7, 0);
          ctx.lineTo(-s.s * 0.35, s.s * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    },

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      requestAnimationFrame((t) => this.loop(t));
    }
  };

  window.addEventListener('DOMContentLoaded', () => Game.init());
})();
