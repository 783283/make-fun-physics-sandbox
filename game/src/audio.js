// Sound, synthesized with WebAudio: a thock when a part lands, a snap when a beam
// breaks, a click for the toolbar. No audio files. The context is created lazily on
// the first user gesture (browsers block audio before one) and every call is safe
// when it is not there yet.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') {
      context.resume().catch(() => {});
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted || !ensure() || context.state !== 'running') return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
      gain.gain.setValueAtTime(vol, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + dur + 0.02);
    } catch {
      // Sound is decoration: never let it break the game.
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      blip(660, 0.06, 'square', 0.12);
    },
    thock() {
      blip(180, 0.09, 'triangle', 0.25, 90);
    },
    snap() {
      blip(900, 0.12, 'sawtooth', 0.2, 180);
    },
    bounce() {
      blip(320, 0.07, 'sine', 0.15, 520);
    },
  };
}
