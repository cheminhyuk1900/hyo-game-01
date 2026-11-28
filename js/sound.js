/* 칩튠 효과음 — 파일 없이 Web Audio로 직접 합성한다. */
(function (root) {
  'use strict';

  var ctx = null;
  var muted = false;
  try { muted = localStorage.getItem('nb-muted') === '1'; } catch (e) { /* 저장소 없음 */ }

  function audio() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type, vol) {
    var ac = audio();
    if (!ac || muted) return;
    var t = ac.currentTime + start;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function slide(from, to, start, dur, type, vol) {
    var ac = audio();
    if (!ac || muted) return;
    var t = ac.currentTime + start;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(vol || 0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(start, dur, vol) {
    var ac = audio();
    if (!ac || muted) return;
    var t = ac.currentTime + start;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ac.createBufferSource();
    var gain = ac.createGain();
    src.buffer = buf;
    gain.gain.setValueAtTime(vol || 0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(gain).connect(ac.destination);
    src.start(t);
  }

  var sfx = {
    key: function () { tone(880, 0, 0.06, 'square', 0.05); },
    undo: function () { tone(440, 0, 0.06, 'square', 0.05); },
    pitch: function () { slide(300, 900, 0, 0.35, 'triangle', 0.08); },
    strike: function () { tone(1320, 0, 0.12); tone(1760, 0.1, 0.18); },
    ball: function () { tone(220, 0, 0.18, 'square', 0.07); },
    out: function () { tone(440, 0, 0.12); tone(330, 0.12, 0.12); tone(220, 0.24, 0.3); },
    foul: function () { noise(0, 0.18, 0.08); tone(160, 0, 0.12, 'sawtooth', 0.05); },
    last: function () { tone(660, 0, 0.1); tone(660, 0.15, 0.1); tone(990, 0.3, 0.25); },
    homerun: function () {
      noise(0, 0.08, 0.1);
      var notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach(function (f, i) { tone(f, 0.15 + i * 0.12, 0.16, 'square', 0.07); });
      tone(1568, 0.15 + notes.length * 0.12, 0.6, 'square', 0.07);
    },
    gameover: function () {
      [523, 494, 466, 440, 392].forEach(function (f, i) { tone(f, i * 0.22, 0.24, 'triangle', 0.09); });
      tone(262, 1.15, 0.7, 'triangle', 0.09);
    },
    start: function () { tone(784, 0, 0.1); tone(1047, 0.1, 0.2); }
  };

  root.Sound = {
    play: function (name) { if (sfx[name]) sfx[name](); },
    isMuted: function () { return muted; },
    setMuted: function (value) {
      muted = !!value;
      try { localStorage.setItem('nb-muted', muted ? '1' : '0'); } catch (e) { /* 저장소 없음 */ }
    }
  };
})(window);
