/* 숫자야구게임 — 화면, 입력, 연출 */
(function () {
  'use strict';

  var NB = window.NumberBaseball;
  var Sound = window.Sound;
  var game = new NB.Game();
  var input = [];
  var busy = false;

  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage');
  var field = $('field');
  var board = $('board');
  var message = $('message');
  var bubble = $('bubble');
  var pad = $('pad');
  var slotsBox = $('slots');
  var slots = slotsBox.querySelectorAll('.slot');
  var playBtn = $('play');
  var undoBtn = $('undo');
  var logList = $('log');
  var logEmpty = $('log-empty');
  var inningList = $('innings');
  var runner = $('runner');
  var pitchBall = $('pitch-ball');
  var confetti = $('confetti');
  var resultBox = $('result');
  var muteBtn = $('mute');

  var lampsS = board.querySelectorAll('.lamp.s');
  var lampsB = board.querySelectorAll('.lamp.b');
  var lampO = board.querySelector('.lamp.o');

  var FOUL_TEXT = {
    length: '숫자 3개를 골라 주세요',
    duplicate: '같은 숫자는 한 번만!',
    range: '1~9만 쓸 수 있어요',
    repeat: '이미 친 공이에요'
  };

  // 필드 좌표 (800×600 기준)
  var POS = {
    mound: { x: 400, y: 440 },
    home: { x: 400, y: 556 },
    first: { x: 598, y: 438 },
    second: { x: 400, y: 300 },
    third: { x: 202, y: 438 },
    homeRun: { x: 400, y: 574 },
    runnerStart: { x: 532, y: 488 }
  };

  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 화면 맞춤 ---------- */
  function fit() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var portrait = w / h < 0.85;
    stage.classList.toggle('portrait', portrait);
    stage.classList.toggle('landscape', !portrait);
    var sw = portrait ? 600 : 800;
    var sh = portrait ? 1024 : 600;
    var scale = Math.min(w / sw, h / sh) * 0.97;
    stage.style.transform = 'scale(' + Math.min(scale, 1.6) + ')';
  }

  /* ---------- 구성 ---------- */
  function buildPad() {
    NB.DIGITS.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.textContent = n;
      b.dataset.n = n;
      b.setAttribute('aria-label', '숫자 ' + n);
      b.addEventListener('click', function () { pick(n); });
      pad.appendChild(b);
    });
  }

  function buildInnings() {
    for (var i = 1; i <= NB.MAX_INNINGS; i++) {
      var li = document.createElement('li');
      li.textContent = i;
      inningList.appendChild(li);
    }
  }

  /* ---------- 렌더 ---------- */
  function renderPad() {
    var playing = game.state === 'playing' && !busy;
    pad.querySelectorAll('.key').forEach(function (b) {
      var used = input.indexOf(Number(b.dataset.n)) >= 0;
      b.classList.toggle('used', used);
      b.disabled = !playing || used || input.length >= NB.LENGTH;
    });
    undoBtn.disabled = !playing || input.length === 0;
  }

  function renderSlots() {
    slots.forEach(function (s, i) {
      var v = input[i];
      s.textContent = v === undefined ? '_' : v;
      s.classList.toggle('filled', v !== undefined);
    });
  }

  function renderInnings() {
    var cur = game.state === 'ready' ? 0 : game.inning;
    inningList.querySelectorAll('li').forEach(function (li, i) {
      var n = i + 1;
      li.className = n === cur ? 'current' : n < cur || (game.state !== 'playing' && game.state !== 'ready' && n <= game.history.length) ? 'past' : '';
      li.setAttribute('aria-current', n === cur ? 'step' : 'false');
    });
    board.classList.toggle('last', game.state === 'playing' && game.inning === NB.MAX_INNINGS);
  }

  function renderLamps(result) {
    var s = result ? (result.homerun ? 2 : result.strike) : 0;
    var b = result ? result.ball : 0;
    lampsS.forEach(function (l, i) { l.classList.toggle('on', i < s); });
    lampsB.forEach(function (l, i) { l.classList.toggle('on', i < b); });
    lampO.classList.toggle('on', !!(result && result.out));
  }

  function renderLog() {
    logList.innerHTML = '';
    game.history.forEach(function (e) {
      var li = document.createElement('li');
      var left = document.createElement('span');
      left.textContent = e.inning + '회  ' + e.guess.join(' ');
      var right = document.createElement('span');
      right.textContent = e.label;
      right.className = e.result.homerun || e.result.strike ? 'r-s' : e.result.out ? 'r-o' : 'r-b';
      li.appendChild(left);
      li.appendChild(right);
      logList.appendChild(li);
    });
    logEmpty.hidden = game.history.length > 0;
    logList.hidden = game.history.length === 0;
    logList.scrollTop = logList.scrollHeight;
  }

  function renderPlay() {
    playBtn.textContent = game.state === 'playing' ? 'SWING!' : 'PLAY';
    playBtn.disabled = busy;
  }

  function render() {
    renderPad();
    renderSlots();
    renderInnings();
    renderLog();
    renderPlay();
  }

  function setMessage(text, color, opts) {
    message.textContent = text;
    message.style.color = color ? 'var(--' + color + ')' : '';
    message.classList.toggle('marquee', !!(opts && opts.marquee));
    if (!reducedMotion) {
      board.classList.remove('flash');
      void board.offsetWidth;
      board.classList.add('flash');
    }
  }

  var bubbleTimer = null;
  function say(text, ms) {
    bubble.textContent = text;
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.hidden = true; }, ms || 1600);
  }

  function retrigger(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- 입력 ---------- */
  function pick(n) {
    if (game.state !== 'playing' || busy) return;
    if (input.length >= NB.LENGTH || input.indexOf(n) >= 0) return;
    input.push(n);
    Sound.play('key');
    renderPad();
    renderSlots();
  }

  function undo() {
    if (game.state !== 'playing' || busy || !input.length) return;
    input.pop();
    Sound.play('undo');
    renderPad();
    renderSlots();
  }

  function onPlay() {
    if (busy) return;
    if (game.state === 'playing') swing();
    else startGame();
  }

  /* ---------- 게임 흐름 ---------- */
  function startGame() {
    game.start();
    input = [];
    resultBox.hidden = true;
    stage.classList.remove('celebrate');
    resetRunner();
    renderLamps(null);
    setMessage('PLAY BALL', 'led');
    Sound.play('start');
    say('숫자 3개를 고르고 SWING!', 1800);
    render();
  }

  function swing() {
    var check = game.validate(input);
    if (!check.ok) {
      setMessage('FOUL!', 'o');
      say(FOUL_TEXT[check.reason] || '다시 골라 주세요');
      retrigger(slotsBox, 'shake');
      Sound.play('foul');
      if (check.reason === 'repeat') { input = []; render(); }
      return;
    }

    busy = true;
    bubble.hidden = true;
    var guess = input.slice();
    input = [];
    render();

    pitch().then(function () {
      var out = game.swing(guess);
      var r = out.entry.result;
      renderLamps(r);
      renderLog();
      renderInnings();

      if (r.homerun) return homerun();

      if (r.out) { setMessage('OUT!', 'o'); Sound.play('out'); }
      else if (r.strike) { setMessage(out.entry.label, 's'); Sound.play('strike'); }
      else { setMessage(out.entry.label, 'b'); Sound.play('ball'); }

      if (out.state === 'lost') return wait(900).then(gameOver);

      if (game.inning === NB.MAX_INNINGS) {
        return wait(700).then(function () { say('LAST INNING! 마지막 기회예요', 2000); Sound.play('last'); });
      }
    }).then(function () {
      busy = false;
      render();
    });
  }

  function pitch() {
    Sound.play('pitch');
    if (reducedMotion || !pitchBall.animate) return wait(300);
    var a = pitchBall.animate([
      { transform: tr(POS.mound, 0.6), opacity: 1 },
      { transform: tr(POS.home, 1.3), opacity: 1 }
    ], { duration: 520, easing: 'ease-in' });
    return a.finished.then(function () { pitchBall.style.opacity = 0; return wait(120); });
  }

  function tr(p, s) {
    return 'translate(' + (p.x - 9) + 'px,' + (p.y - 9) + 'px) scale(' + s + ')';
  }

  function homerun() {
    setMessage('HOMERUN!', 's', { marquee: true });
    stage.classList.add('celebrate');
    Sound.play('homerun');
    var tasks = [];
    if (!reducedMotion && pitchBall.animate) {
      tasks.push(pitchBall.animate([
        { transform: tr(POS.home, 1.3), opacity: 1 },
        { transform: tr({ x: 520, y: 160 }, 0.8), opacity: 1, offset: 0.6 },
        { transform: tr({ x: 600, y: 40 }, 0.2), opacity: 0 }
      ], { duration: 1100, easing: 'ease-out' }).finished);
      tasks.push(runBases());
      throwConfetti();
    }
    return Promise.all(tasks).then(function () { return wait(600); }).then(function () {
      showResult(true);
    });
  }

  function gameOver() {
    setMessage('GAME OVER', 'o');
    Sound.play('gameover');
    say('아쉬워요! 정답을 공개할게요', 2200);
    return wait(1400).then(function () {
      setMessage('ANS ' + game.answer.join(''), 'led');
      return wait(900);
    }).then(function () { showResult(false); });
  }

  function showResult(won) {
    var used = game.history.length;
    $('result-title').textContent = won ? '홈런! 승리' : '게임 오버';
    $('result-answer').textContent = 'ANSWER  ' + game.answer.join(' ');
    $('result-detail').textContent = won ? used + '이닝 만에 맞혔어요' : '8이닝 동안 못 맞혔어요';
    var best = loadBest();
    if (won && (!best || used < best)) {
      saveBest(used);
      $('result-best').textContent = '최고 기록 달성!';
    } else {
      $('result-best').textContent = best ? '최고 기록: ' + best + '이닝' : '';
    }
    board.classList.remove('last');
    message.classList.remove('marquee');
    resultBox.hidden = false;
    $('again').focus();
    render();
  }

  function loadBest() {
    try { return Number(localStorage.getItem('nb-best')) || 0; } catch (e) { return 0; }
  }
  function saveBest(n) {
    try { localStorage.setItem('nb-best', String(n)); } catch (e) { /* 저장소 없음 */ }
  }

  /* ---------- 주자·꽃가루 ---------- */
  function runnerFrame(p, flip) {
    return { left: (p.x - 34) + 'px', top: (p.y - 72) + 'px', transform: flip ? 'scaleX(-1)' : 'scaleX(1)' };
  }

  function runBases() {
    if (!runner.animate) return Promise.resolve();
    var a = runner.animate([
      runnerFrame(POS.runnerStart, false),
      runnerFrame(POS.first, false),
      runnerFrame(POS.second, true),
      runnerFrame(POS.third, true),
      runnerFrame(POS.homeRun, false)
    ], { duration: 2200, easing: 'linear', fill: 'forwards' });
    runner.animation = a;
    return a.finished;
  }

  function resetRunner() {
    if (runner.animation) { runner.animation.cancel(); runner.animation = null; }
  }

  function throwConfetti() {
    var colors = ['#ffa3bd', '#fff1a8', '#a6eec1', '#9fc3ff', '#d9c6ff', '#ffffff'];
    for (var i = 0; i < 48; i++) {
      var c = document.createElement('div');
      c.className = 'confetto';
      c.style.left = Math.random() * 800 + 'px';
      c.style.background = colors[i % colors.length];
      confetti.appendChild(c);
      var drift = (Math.random() - 0.5) * 160;
      var spin = (Math.random() - 0.5) * 900;
      var anim = c.animate([
        { transform: 'translate(0,0) rotate(0deg)' },
        { transform: 'translate(' + drift + 'px,640px) rotate(' + spin + 'deg)' }
      ], { duration: 1600 + Math.random() * 1200, delay: Math.random() * 400, easing: 'ease-in' });
      anim.finished.then(function (el) { return function () { el.remove(); }; }(c));
    }
  }

  /* ---------- 효과음 버튼 ---------- */
  function renderMute() {
    var m = Sound.isMuted();
    muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', m ? '효과음 켜기' : '효과음 끄기');
  }

  /* ---------- 이벤트 ---------- */
  playBtn.addEventListener('click', onPlay);
  undoBtn.addEventListener('click', undo);
  $('again').addEventListener('click', startGame);
  muteBtn.addEventListener('click', function () { Sound.setMuted(!Sound.isMuted()); renderMute(); });

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) {
      var n = Number(e.key);
      var btn = pad.querySelector('[data-n="' + n + '"]');
      if (btn && !btn.disabled) retrigger(btn, 'pressed');
      pick(n);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      undo();
    } else if (e.key === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== playBtn) return;
      e.preventDefault();
      if (!resultBox.hidden) startGame(); else onPlay();
    }
  });

  window.addEventListener('resize', fit);

  buildPad();
  buildInnings();
  fit();
  renderMute();
  render();
})();
