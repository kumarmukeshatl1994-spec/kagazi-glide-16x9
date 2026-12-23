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

  function playSfx(kind) {
    if (isBackgrounded || !Save.state.audio.sfx) return;
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    if (kind === 'glide') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.12);
    } else if (kind === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.15);
    } else if (kind === 'dash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.22);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.25);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.32);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.35);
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
