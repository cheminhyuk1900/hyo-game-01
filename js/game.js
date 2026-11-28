/*
 * 숫자야구게임 핵심 로직 (화면과 무관한 순수 로직)
 * 브라우저에서는 window.NumberBaseball, Node에서는 module.exports로 사용한다.
 */
(function (root) {
  'use strict';

  var DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  var LENGTH = 3;
  var MAX_INNINGS = 8;

  /** 1~9 중 서로 다른 숫자 3개를 무작위로 뽑는다 (Fisher–Yates). */
  function generateAnswer(rng) {
    var random = rng || Math.random;
    var pool = DIGITS.slice();
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, LENGTH);
  }

  /**
   * 입력 검증. 잘못된 입력은 이닝을 소모하지 않는다.
   * reason: 'length' | 'range' | 'duplicate' | 'repeat'
   */
  function validateGuess(guess, history) {
    if (!Array.isArray(guess) || guess.length !== LENGTH) return { ok: false, reason: 'length' };
    for (var i = 0; i < guess.length; i++) {
      if (DIGITS.indexOf(guess[i]) < 0) return { ok: false, reason: 'range' };
      if (guess.indexOf(guess[i]) !== i) return { ok: false, reason: 'duplicate' };
    }
    var key = guess.join('');
    var past = history || [];
    for (var k = 0; k < past.length; k++) {
      if (past[k].guess.join('') === key) return { ok: false, reason: 'repeat' };
    }
    return { ok: true };
  }

  /** Strike: 숫자와 자리 일치, Ball: 숫자만 일치, Out: 둘 다 0. */
  function judge(answer, guess) {
    var strike = 0;
    var ball = 0;
    for (var i = 0; i < guess.length; i++) {
      if (answer[i] === guess[i]) strike++;
      else if (answer.indexOf(guess[i]) >= 0) ball++;
    }
    return {
      strike: strike,
      ball: ball,
      out: strike === 0 && ball === 0,
      homerun: strike === LENGTH
    };
  }

  /** 전광판·기록판용 짧은 표기: 'HR', 'OUT', '1S 2B' */
  function formatResult(r) {
    if (r.homerun) return 'HR';
    if (r.out) return 'OUT';
    var parts = [];
    if (r.strike) parts.push(r.strike + 'S');
    if (r.ball) parts.push(r.ball + 'B');
    return parts.join(' ');
  }

  /** 한 판의 상태: 'ready' → 'playing' → ('won' | 'lost') */
  function Game(rng) {
    this.rng = rng || Math.random;
    this.state = 'ready';
    this.answer = [];
    this.inning = 1;
    this.history = [];
  }

  Game.prototype.start = function () {
    this.answer = generateAnswer(this.rng);
    this.inning = 1;
    this.history = [];
    this.state = 'playing';
  };

  Game.prototype.validate = function (guess) {
    return validateGuess(guess, this.history);
  };

  /** 유효한 입력이면 판정하고 이닝을 진행한다. */
  Game.prototype.swing = function (guess) {
    if (this.state !== 'playing') return { valid: false, reason: 'not-playing' };
    var check = this.validate(guess);
    if (!check.ok) return { valid: false, reason: check.reason };

    var result = judge(this.answer, guess);
    var entry = { inning: this.inning, guess: guess.slice(), result: result, label: formatResult(result) };
    this.history.push(entry);

    if (result.homerun) {
      this.state = 'won';
    } else if (this.inning >= MAX_INNINGS) {
      this.state = 'lost';
    } else {
      this.inning++;
    }
    return { valid: true, entry: entry, state: this.state };
  };

  var api = {
    DIGITS: DIGITS,
    LENGTH: LENGTH,
    MAX_INNINGS: MAX_INNINGS,
    generateAnswer: generateAnswer,
    validateGuess: validateGuess,
    judge: judge,
    formatResult: formatResult,
    Game: Game
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NumberBaseball = api;
})(typeof window !== 'undefined' ? window : globalThis);
