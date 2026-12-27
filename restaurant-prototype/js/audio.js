/* =============================================================================
 * audio.js — Soft Old Hindi Instrumental ambience
 * -----------------------------------------------------------------------------
 * Warm, nostalgic evening soundscape inspired by classic Raag Yaman / Bhupali:
 *   • breathy bansuri flute melody (gentle vibrato + portamento glide)
 *   • soft plucked acoustic guitar arpeggios
 *   • ultra-warm vintage harmonium / pad chords
 *   • whisper-quiet cafe room murmur + subtle kitchen sizzle when near
 * Zero external audio downloads needed; plays at a relaxing ~22–25% volume.
 * Set KG.config.ambientAudioUrl to stream your own .mp3 instead.
 * ========================================================================== */
(function () {
  const A = (KG.audio = {});
  let ctx, master, musicBus, chatterBus, reverb, noiseBuf;
  let playing = false, timer = null, fileAudio = null;

  // Classic gentle evening tempo (slow & soothing)
  const BPM = 72;
  const BEAT = 60 / BPM;
  const TARGET_VOL = 0.24; // relaxing ~24% volume

  // Raag Yaman / Bhupali inspired progression in D major (warm golden-era Hindi feel)
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [
    { root: 50, arp: [50, 57, 62, 66, 61, 62], pad: [50, 57, 62, 66], mel: [69, 71, 74, 73, 71, 69, 66] }, // Dmaj7
    { root: 47, arp: [47, 54, 59, 62, 57, 59], pad: [47, 54, 59, 62], mel: [66, 69, 71, 69, 66, 62, 64] }, // Bm7
    { root: 43, arp: [43, 50, 55, 59, 54, 55], pad: [43, 50, 55, 59], mel: [62, 64, 66, 69, 66, 64, 62] }, // Gmaj7
    { root: 45, arp: [45, 52, 57, 61, 55, 57], pad: [45, 52, 57, 61], mel: [64, 66, 69, 68, 66, 64, 61] }, // A7
  ];

  // Expressive phrase rhythm in beats (0 = start of bar)
  const MELODY_PHRASES = [
    [[0, 0, 1.6], [1.8, 1, 1.1], [3.0, 2, 1.9]],
    [[0, 2, 1.4], [1.5, 3, 0.9], [2.5, 4, 2.1]],
    [[0, 0, 2.0], [2.2, 2, 1.0], [3.2, 5, 1.6]],
    [[0.4, 3, 1.3], [1.8, 5, 1.2], [3.1, 6, 1.7]],
  ];

  let bar = 0, nextBarTime = 0, lastFluteFreq = null;

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Warm hall reverb for vintage acoustic depth
    reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.9);
      }
    }
    reverb.buffer = ir;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.42;
    reverb.connect(revGain).connect(master);

    // Master warm low-pass so nothing ever sounds sharp or digital
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 2800;
    warm.Q.value = 0.5;
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.95;
    musicBus.connect(warm).connect(master);
    warm.connect(reverb);

    // Whisper-quiet room murmur
    chatterBus = ctx.createGain();
    chatterBus.gain.value = 0.14;
    chatterBus.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    buildMurmur();
  }

  /** Soft breathy bansuri flute note with gentle glide & vibrato. */
  function bansuri(midi, t, dur) {
    const f = mtof(midi);
    const osc = ctx.createOscillator();
    const over = ctx.createOscillator();
    const breath = ctx.createBufferSource();
    const bFilter = ctx.createBiquadFilter();
    const bGain = ctx.createGain();
    const amp = ctx.createGain();
    const o2Gain = ctx.createGain();

    osc.type = 'sine';
    over.type = 'triangle';
    if (lastFluteFreq && Math.abs(lastFluteFreq - f) < 400) {
      osc.frequency.setValueAtTime(lastFluteFreq, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.085);
      over.frequency.setValueAtTime(lastFluteFreq * 2, t);
      over.frequency.exponentialRampToValueAtTime(f * 2, t + 0.085);
    } else {
      osc.frequency.setValueAtTime(f, t);
      over.frequency.setValueAtTime(f * 2, t);
    }
    lastFluteFreq = f;

    // Gentle flute vibrato
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 4.8;
    vibGain.gain.setValueAtTime(0.1, t);
    vibGain.gain.linearRampToValueAtTime(f * 0.0085, t + Math.min(0.45, dur * 0.4));
    vib.connect(vibGain).connect(osc.frequency);

    o2Gain.gain.value = 0.09;

    // Subtle airy breath
    breath.buffer = noiseBuf;
    bFilter.type = 'bandpass';
    bFilter.frequency.value = f * 1.1;
    bFilter.Q.value = 2.8;
    bGain.gain.value = 0.028;

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(0.22, t + 0.14);
    amp.gain.setValueAtTime(0.19, t + Math.max(0.16, dur * 0.65));
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);

    osc.connect(amp);
    over.connect(o2Gain).connect(amp);
    breath.connect(bFilter).connect(bGain).connect(amp);
    amp.connect(musicBus);

    [osc, over, vib, breath].forEach((n) => {
      n.start(t);
      n.stop(t + dur + 0.45);
    });
  }

  /** Warm plucked acoustic guitar / tanpura-like note. */
  function pluck(midi, t, dur = 1.6, vel = 0.13) {
    const f = mtof(midi);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.value = f;
    osc2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 4.5, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, f * 1.2), t + 0.55);

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(lp);
    osc2.connect(g2).connect(lp);
    lp.connect(amp).connect(musicBus);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.08);
    osc2.stop(t + dur + 0.08);
  }

  /** Very soft warm vintage pad chord underneath. */
  function padChord(notes, t, dur) {
    notes.forEach((m, idx) => {
      const f = mtof(m);
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * (idx % 2 === 0 ? 1 : 0.9985); // tiny warm chorus drift
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.055, t + 0.8);
      amp.gain.setValueAtTime(0.048, t + dur - 0.8);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      o.connect(lp).connect(amp).connect(musicBus);
      o.start(t);
      o.stop(t + dur + 0.7);
    });
  }

  /** Whisper-soft low tabla-like pulse. */
  function softPulse(t, accent = false) {
    const o = ctx.createOscillator();
    const amp = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(accent ? 128 : 96, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.14);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(accent ? 0.065 : 0.04, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(amp).connect(musicBus);
    o.start(t);
    o.stop(t + 0.32);
  }

  function scheduleBar(t) {
    const ch = CHORDS[bar % CHORDS.length];
    const barDur = BEAT * 4;

    // Warm sustained chord pad
    padChord(ch.pad, t, barDur);

    // Gentle acoustic guitar arpeggio (6 plucked notes across 4 beats)
    const step = barDur / ch.arp.length;
    ch.arp.forEach((m, i) => {
      pluck(m, t + i * step, step * 2.4, i === 0 ? 0.15 : 0.105);
    });

    // Subtle soft rhythmic pulse (beats 1 & 3)
    softPulse(t, true);
    softPulse(t + BEAT * 2, false);

    // Expressive bansuri flute phrase (breathes gracefully every bar or rests slightly)
    const phrase = MELODY_PHRASES[(bar + Math.floor(bar / 4)) % MELODY_PHRASES.length];
    phrase.forEach(([bOffset, idx, len]) => {
      const note = ch.mel[idx % ch.mel.length];
      bansuri(note, t + bOffset * BEAT, len * BEAT);
    });

    bar++;
  }

  function buildMurmur() {
    const murmur = ctx.createBufferSource();
    murmur.buffer = noiseBuf;
    murmur.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const mg = ctx.createGain();
    mg.gain.value = 0.22;
    murmur.connect(lp).connect(mg).connect(chatterBus);
    murmur.start();
  }

  function tick() {
    if (!ctx || !playing) return;
    const horizon = ctx.currentTime + 1.2;
    while (nextBarTime < horizon) {
      scheduleBar(nextBarTime);
      nextBarTime += BEAT * 4;
    }
  }

  // --- public API -------------------------------------------------------------
  A.start = async function () {
    if (playing) return;
    playing = true;

    if (KG.config.ambientAudioUrl) {
      fileAudio = fileAudio || Object.assign(new Audio(KG.config.ambientAudioUrl), { loop: true, volume: TARGET_VOL });
      try { await fileAudio.play(); } catch (e) { playing = false; }
      return;
    }

    if (!ctx) build();
    try { await ctx.resume(); } catch (e) { playing = false; return; }
    nextBarTime = ctx.currentTime + 0.08;
    clearInterval(timer);
    tick();
    timer = setInterval(tick, 350);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(TARGET_VOL, ctx.currentTime + 2.2);
  };

  A.stop = function () {
    if (!playing) return;
    playing = false;
    if (fileAudio) { fileAudio.pause(); return; }
    clearInterval(timer);
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.8);
    setTimeout(() => { if (!playing && ctx) ctx.suspend(); }, 900);
  };

  A.toggle = function () {
    playing ? A.stop() : A.start();
    return playing;
  };

  A.isPlaying = () => playing;

  /** Soft sizzle / flame bed that rises when the camera is near the kitchen. level 0..1 */
  let kitchenGain, kitchenSrc;
  A.kitchen = function (level) {
    if (!playing || fileAudio) {
      if (kitchenGain && ctx) kitchenGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      return;
    }
    if (!ctx) return;
    if (!kitchenGain) {
      kitchenGain = ctx.createGain();
      kitchenGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.7;
      kitchenSrc = ctx.createBufferSource();
      kitchenSrc.buffer = noiseBuf;
      kitchenSrc.loop = true;
      kitchenSrc.connect(filter).connect(kitchenGain).connect(master);
      kitchenSrc.start();
    }
    kitchenGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.14, ctx.currentTime, 0.25);
  };

  /** Bright gentle chime for quest completions / rewards (only when sound is on). */
  A.chime = function (big) {
    if (!ctx || !playing || fileAudio) return;
    const notes = big ? [74, 78, 81, 86] : [74, 78, 81];
    notes.forEach((n, i) => {
      const t = ctx.currentTime + i * 0.1;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = mtof(n);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(master);
      g.connect(reverb);
      o.start(t);
      o.stop(t + 0.75);
    });
  };
})();
