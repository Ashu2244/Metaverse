/* =============================================================================
 * audio.js — Ambient restaurant soundscape
 * -----------------------------------------------------------------------------
 * By default everything is synthesised live with the Web Audio API, so there
 * are no audio files to host or license:
 *   • soft jazz trio — Rhodes-style electric piano comping, walking bass,
 *     brushed drums and a sparse vibraphone melody over a ii–V–I progression
 *   • cafe chatter — formant-filtered noise "voices" + the odd cup clink
 * Set KG.config.ambientAudioUrl to play your own looping track instead.
 * ========================================================================== */
(function () {
  const A = (KG.audio = {});
  let ctx, master, musicBus, chatterBus, reverb, noiseBuf;
  let playing = false, timer = null, fileAudio = null;

  // --- musical material ------------------------------------------------------
  const BPM = 84;
  const BEAT = 60 / BPM;
  // rootless jazz voicings (MIDI note numbers) + bass root
  const CHORDS = [
    { root: 38, notes: [53, 57, 60, 64], scale: [62, 64, 65, 67, 69, 72, 74] },          // Dm9
    { root: 43, notes: [53, 57, 59, 64], scale: [62, 64, 65, 67, 69, 71, 74] },          // G13
    { root: 36, notes: [52, 55, 59, 62], scale: [60, 62, 64, 67, 69, 71, 72] },          // Cmaj9
    { root: 45, notes: [55, 58, 61, 64], scale: [61, 64, 65, 67, 69, 70, 73] },          // A7b9
    { root: 38, notes: [53, 57, 60, 64], scale: [62, 64, 65, 67, 69, 72, 74] },          // Dm9
    { root: 43, notes: [53, 57, 59, 64], scale: [62, 65, 67, 69, 71, 74, 76] },          // G13
    { root: 40, notes: [50, 55, 59, 62], scale: [64, 66, 67, 69, 71, 74, 76] },          // Em9
    { root: 45, notes: [55, 58, 61, 64], scale: [61, 64, 65, 67, 69, 70, 73] },          // A7b9
  ];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  let bar = 0, slot = 0, nextTime = 0, melodyNote = 69;

  // --- graph -----------------------------------------------------------------
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // synthetic room reverb
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    reverb.buffer = ir;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.35;
    reverb.connect(revGain).connect(master);

    // music: warm low-pass so it sits "in the background"
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 4200;
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(tone).connect(master);
    tone.connect(reverb);

    chatterBus = ctx.createGain();
    chatterBus.gain.value = 0.32;
    chatterBus.connect(master);
    chatterBus.connect(reverb);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    buildChatter();
  }

  // --- instruments -----------------------------------------------------------
  /** Rhodes-like FM electric piano note. */
  function epiano(midi, t, dur, vel = 0.05) {
    const f = mtof(midi);
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const amp = ctx.createGain();
    car.frequency.value = f;
    mod.frequency.value = f * 1.0;
    modGain.gain.setValueAtTime(f * 1.4, t);
    modGain.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.35);
    mod.connect(modGain).connect(car.frequency);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(vel, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.4);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    car.connect(amp).connect(musicBus);
    car.start(t); mod.start(t);
    car.stop(t + dur + 0.7); mod.stop(t + dur + 0.7);
  }

  /** Plucked upright-bass-ish tone. */
  function bass(midi, t, dur) {
    const f = mtof(midi);
    const o = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    sub.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.25);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.8);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    o.connect(lp); sub.connect(lp);
    lp.connect(amp).connect(musicBus);
    o.start(t); sub.start(t);
    o.stop(t + dur + 0.15); sub.stop(t + dur + 0.15);
  }

  /** Soft vibraphone melody note (sine + bell partial + tremolo). */
  function vibes(midi, t, dur) {
    const f = mtof(midi);
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const amp = ctx.createGain();
    const tremNode = ctx.createGain();
    const trem = ctx.createOscillator();
    const tremGain = ctx.createGain();
    o.frequency.value = f;
    o2.frequency.value = f * 4;
    const g2 = ctx.createGain();
    g2.gain.value = 0.08;
    trem.frequency.value = 5.5;
    tremGain.gain.value = 0.3;
    tremNode.gain.value = 1;
    trem.connect(tremGain).connect(tremNode.gain);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.035, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.2);
    o.connect(amp);
    o2.connect(g2).connect(amp);
    amp.connect(tremNode).connect(musicBus);
    [o, o2, trem].forEach((n) => { n.start(t); n.stop(t + dur + 1.3); });
  }

  /** Brushed snare swish / ride tap from filtered noise. */
  function brush(t, kind) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    if (kind === 'swish') {
      f.type = 'bandpass';
      f.frequency.value = 2400;
      f.Q.value = 0.6;
      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(0.03, t + 0.06);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    } else {
      f.type = 'highpass';
      f.frequency.value = 7000;
      amp.gain.setValueAtTime(kind === 'ride-accent' ? 0.022 : 0.012, t);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    }
    src.connect(f).connect(amp).connect(musicBus);
    src.start(t, Math.random());
    src.stop(t + 0.4);
  }

  // --- sequencer (lookahead scheduler, swung eighths) -----------------------
  function slotDuration(s) {
    return s % 2 === 0 ? BEAT * 0.64 : BEAT * 0.36; // swing feel
  }

  function scheduleSlot(t) {
    const ch = CHORDS[bar % CHORDS.length];
    const next = CHORDS[(bar + 1) % CHORDS.length];
    const beat = Math.floor(slot / 2);
    const onBeat = slot % 2 === 0;

    // walking bass on every beat
    if (onBeat) {
      const r = ch.root;
      // root → fifth → octave/seventh → chromatic approach into the next chord
      const line = [r, r + 7, r + (Math.random() > 0.5 ? 12 : 10), next.root + (Math.random() > 0.5 ? 1 : -1)];
      bass(line[beat], t, BEAT * 0.9);
      // ride cymbal pattern: ding, ding-ga-ding
      brush(t, beat % 2 ? 'ride-accent' : 'ride');
      if (beat === 1 || beat === 3) brush(t, 'swish');
    } else if (beat === 1 || beat === 3) {
      brush(t, 'ride');
    }

    // piano comping: downbeat + "and of 2" anticipation, occasional extra stab
    if ((slot === 0 && Math.random() > 0.15) || slot === 3 || (slot === 6 && Math.random() > 0.6)) {
      const dur = slot === 0 ? BEAT * 1.6 : BEAT * 0.5;
      ch.notes.forEach((n, i) => epiano(n, t + i * 0.008, dur, slot === 0 ? 0.045 : 0.035));
    }

    // sparse melody: step-wise through the chord scale
    if (Math.random() < (onBeat ? 0.28 : 0.18)) {
      const sc = ch.scale;
      let idx = sc.reduce((best, n, i) => (Math.abs(n - melodyNote) < Math.abs(sc[best] - melodyNote) ? i : best), 0);
      idx = Math.max(0, Math.min(sc.length - 1, idx + Math.floor(Math.random() * 5) - 2));
      melodyNote = sc[idx] + 12;
      vibes(melodyNote, t, BEAT * (Math.random() > 0.7 ? 1.5 : 0.6));
      melodyNote -= 12;
    }

    slot++;
    if (slot >= 8) { slot = 0; bar++; }
  }

  // --- cafe chatter ---------------------------------------------------------
  const voices = [];
  function buildChatter() {
    // constant low room murmur (brown-ish noise)
    const murmur = ctx.createBufferSource();
    murmur.buffer = noiseBuf;
    murmur.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const mg = ctx.createGain();
    mg.gain.value = 0.18;
    murmur.connect(lp).connect(mg).connect(chatterBus);
    murmur.start();

    // individual "talkers": band-passed noise with syllable-like envelopes
    for (let i = 0; i < 6; i++) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 5;
      const bp2 = ctx.createBiquadFilter();
      bp2.type = 'bandpass';
      bp2.Q.value = 7;
      const g = ctx.createGain();
      g.gain.value = 0;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (pan.pan) pan.pan.value = Math.random() * 1.6 - 0.8;
      src.connect(bp);
      src.connect(bp2);
      bp.connect(g);
      bp2.connect(g);
      g.connect(pan).connect(chatterBus);
      src.start(0, Math.random() * 2);
      const female = i % 2 === 0;
      voices.push({ g, bp, bp2, next: ctx.currentTime + Math.random() * 3, base: female ? 900 : 550, level: 0.25 + Math.random() * 0.3 });
    }
  }

  function scheduleChatter(horizon) {
    voices.forEach((v) => {
      while (v.next < horizon) {
        // a "phrase" of 3–12 syllables, then a pause
        const syllables = 3 + Math.floor(Math.random() * 10);
        let t = v.next;
        for (let s = 0; s < syllables; s++) {
          const len = 0.09 + Math.random() * 0.14;
          const peak = v.level * (0.5 + Math.random() * 0.5);
          v.bp.frequency.setValueAtTime(v.base * (0.7 + Math.random() * 0.8), t);
          v.bp2.frequency.setValueAtTime(v.base * 2.6 * (0.8 + Math.random() * 0.5), t);
          v.g.gain.setValueAtTime(0.0001, t);
          v.g.gain.linearRampToValueAtTime(peak, t + len * 0.35);
          v.g.gain.linearRampToValueAtTime(0.0001, t + len);
          t += len + Math.random() * 0.06;
        }
        v.next = t + 1.2 + Math.random() * 4;
      }
    });
    // occasional cup / cutlery clink
    if (Math.random() < 0.012) clink(horizon);
  }

  function clink(t) {
    const amp = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = Math.random() * 2 - 1;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.03, t + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    const base = 2200 + Math.random() * 1800;
    [1, 1.51, 2.37].forEach((m) => {
      const o = ctx.createOscillator();
      o.frequency.value = base * m;
      o.connect(amp);
      o.start(t);
      o.stop(t + 0.55);
    });
    amp.connect(pan).connect(chatterBus);
  }

  function tick() {
    const horizon = ctx.currentTime + 0.25;
    while (nextTime < horizon) {
      scheduleSlot(nextTime);
      nextTime += slotDuration(slot === 0 ? 7 : slot - 1);
    }
    scheduleChatter(horizon);
  }

  // --- public API -------------------------------------------------------------
  A.start = async function () {
    if (playing) return;
    playing = true;

    if (KG.config.ambientAudioUrl) {
      fileAudio = fileAudio || Object.assign(new Audio(KG.config.ambientAudioUrl), { loop: true, volume: 0.45 });
      try { await fileAudio.play(); } catch (e) { playing = false; }
      return;
    }

    if (!ctx) build();
    await ctx.resume();
    nextTime = ctx.currentTime + 0.1;
    timer = setInterval(tick, 50);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 2.5);
  };

  A.stop = function () {
    if (!playing) return;
    playing = false;
    if (fileAudio) { fileAudio.pause(); return; }
    clearInterval(timer);
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.8);
    setTimeout(() => { if (!playing) ctx.suspend(); }, 900);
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
    kitchenGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.08, ctx.currentTime, 0.25);
  };

  /** Bright little arpeggio for quest completions / level-ups (only when sound is on). */
  A.chime = function (big) {
    if (!ctx || !playing || fileAudio) return;
    const notes = big ? [72, 76, 79, 84, 88] : [76, 79, 84];
    notes.forEach((n, i) => {
      const t = ctx.currentTime + i * 0.09;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = mtof(n);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g).connect(master);
      g.connect(reverb);
      o.start(t);
      o.stop(t + 0.65);
    });
  };
})();
