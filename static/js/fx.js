/**
 * Lightweight Web Audio synthesizer + Haptics + Mute manager for Party Arcade.
 * Zero external audio files required — works 100% offline.
 */
(function () {
  const MUTE_KEY = "party_arcade_muted";
  let ctx = null;
  let muted = localStorage.getItem(MUTE_KEY) === "true";

  function ensureCtx() {
    if (muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", gainVal = 0.08, delay = 0) {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function vibrate(pattern) {
    if (muted) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  window.PartyFX = {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      localStorage.setItem(MUTE_KEY, String(muted));
      if (!muted) this.play("tap");
      return muted;
    },
    play(kind) {
      if (muted) return;
      switch (kind) {
        case "tap":
          tone(520, 0.05, "triangle", 0.05);
          vibrate(10);
          break;
        case "drop":
          tone(280, 0.08, "sine", 0.09);
          tone(180, 0.09, "triangle", 0.08, 0.06);
          vibrate(18);
          break;
        case "match":
          tone(587, 0.08, "triangle", 0.08);
          tone(880, 0.14, "triangle", 0.09, 0.07);
          vibrate([15, 30, 20]);
          break;
        case "error":
          tone(190, 0.12, "sawtooth", 0.06);
          tone(145, 0.16, "sawtooth", 0.06, 0.09);
          vibrate([30, 30, 30]);
          break;
        case "dice":
          tone(340, 0.04, "square", 0.04, 0);
          tone(420, 0.04, "square", 0.04, 0.05);
          tone(510, 0.05, "square", 0.05, 0.1);
          vibrate(20);
          break;
        case "flip":
          tone(440, 0.06, "sine", 0.05);
          vibrate(8);
          break;
        case "win":
          tone(523.25, 0.12, "triangle", 0.09, 0);
          tone(659.25, 0.12, "triangle", 0.09, 0.1);
          tone(783.99, 0.14, "triangle", 0.1, 0.2);
          tone(1046.5, 0.28, "triangle", 0.11, 0.32);
          vibrate([25, 40, 40]);
          break;
      }
    },
  };
})();
