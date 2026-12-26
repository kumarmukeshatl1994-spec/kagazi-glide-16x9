(function (global) {
  'use strict';

  const Save = global.KagaziSave;
  let ctx = null;
  let mapTimer = null;
  let activeVoice = null;
  let isBackgrounded = false;

  function ensureCtx() {
    if (isBackgrounded) return null;
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function startMapBgm(isGameplay) {
    stopMapBgm();
    if (isGameplay || isBackgrounded || !Save.state.audio.mapBgm) return;
    const ac = ensureCtx();
    if (!ac) return;

    const chord = [293.66, 369.99, 440.0, 587.33, 440.0, 392.0];
    let idx = 0;

    const tick = () => {
      if (isBackgrounded || !Save.state.audio.mapBgm || !ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chord[idx % chord.length], now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
      idx += 1;
    };

    tick();
    mapTimer = setInterval(tick, 340);
  }

  function stopMapBgm() {
    if (mapTimer) { clearInterval(mapTimer); mapTimer = null; }
  }

  function playIntroOnce(onCaption) {
    if (Save.state.introPlayed || isBackgrounded) return;
    Save.state.introPlayed = true;
    Save.save();
    if (typeof onCaption === 'function') onCaption();

    playSfx('dash');
    if (!Save.state.audio.voice) return;

    const file = new Audio('assets/intro_voice.mp3');
    file.onended = () => { if (activeVoice === file) activeVoice = null; };
    activeVoice = file;
    file.play().catch(() => {
      if ('speechSynthesis' in global && !isBackgrounded) {
        const u = new SpeechSynthesisUtterance('Kaise hain aap log? Chalo aaj paper udaate hain!');
        u.pitch = 1.2;
        u.rate = 1.05;
        global.speechSynthesis.cancel();
        global.speechSynthesis.speak(u);
      }
    });
  }

  function playNoiseBurst(ac, duration, startFreq, endFreq, peakGain) {
    const now = ac.currentTime;
    const bufferSize = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start(now);
  }

  function playSfx(kind) {
    if (isBackgrounded || !Save.state.audio.sfx) return;
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;

    if (kind === 'glide') {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.14);
    } else if (kind === 'coin') {
      [880, 1318.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + i * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.15);
      });
    } else if (kind === 'magnet') {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.26);
    } else if (kind === 'dash') {
      playNoiseBurst(ac, 0.18, 900, 2400, 0.14);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.2);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.23);
    } else if (kind === 'finishCue') {
      [587.33, 880, 1174.66].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + i * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.17);
      });
    } else if (kind === 'levelClear') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const t = now + i * 0.075;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.24);
      });
    } else if (kind === 'crash' || kind === 'shatter') {
      playNoiseBurst(ac, 0.22, 1200, 220, 0.16);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.31);
    }
  }

  function killAll() {
    isBackgrounded = true;
    stopMapBgm();
    if (activeVoice) { activeVoice.pause(); activeVoice.currentTime = 0; activeVoice = null; }
    if ('speechSynthesis' in global) global.speechSynthesis.cancel();
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  }

  function resumeAfterBackground(onAutoPause) {
    isBackgrounded = false;
    if (typeof onAutoPause === 'function') onAutoPause();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) killAll();
    else resumeAfterBackground(global.KagaziOnResume);
  });
  global.addEventListener('pagehide', killAll);
  global.addEventListener('blur', killAll);

  global.KagaziAudio = { startMapBgm, stopMapBgm, playIntroOnce, playSfx, killAll };
})(window);
