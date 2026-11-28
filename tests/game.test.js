const test = require('node:test');
const assert = require('node:assert/strict');
const NB = require('../js/game.js');

test('정답은 1~9 중 서로 다른 숫자 3개', () => {
  for (let i = 0; i < 500; i++) {
    const a = NB.generateAnswer();
    assert.equal(a.length, 3);
    assert.equal(new Set(a).size, 3);
    a.forEach((d) => assert.ok(d >= 1 && d <= 9));
  }
});

test('기획안 판정 예시 (정답 4 7 2)', () => {
  const answer = [4, 7, 2];
  const cases = [
    [[1, 2, 3], '1B'],
    [[5, 6, 8], 'OUT'],
    [[2, 4, 9], '2B'],
    [[4, 2, 7], '1S 2B'],
    [[4, 7, 2], 'HR']
  ];
  for (const [guess, label] of cases) {
    assert.equal(NB.formatResult(NB.judge(answer, guess)), label, guess.join(''));
  }
});

test('잘못된 입력 검증', () => {
  assert.deepEqual(NB.validateGuess([1, 2]), { ok: false, reason: 'length' });
  assert.deepEqual(NB.validateGuess([1, 1, 2]), { ok: false, reason: 'duplicate' });
  assert.deepEqual(NB.validateGuess([0, 1, 2]), { ok: false, reason: 'range' });
  const history = [{ guess: [1, 2, 3] }];
  assert.deepEqual(NB.validateGuess([1, 2, 3], history), { ok: false, reason: 'repeat' });
  assert.deepEqual(NB.validateGuess([3, 2, 1], history), { ok: true });
});

function fixedGame(answer) {
  const g = new NB.Game();
  g.start();
  g.answer = answer;
  return g;
}

test('잘못된 입력은 이닝을 소모하지 않는다', () => {
  const g = fixedGame([4, 7, 2]);
  const r = g.swing([1, 1]);
  assert.equal(r.valid, false);
  assert.equal(g.inning, 1);
  assert.equal(g.history.length, 0);
});

test('홈런이면 승리', () => {
  const g = fixedGame([4, 7, 2]);
  g.swing([1, 2, 3]);
  const r = g.swing([4, 7, 2]);
  assert.equal(r.state, 'won');
  assert.equal(r.entry.inning, 2);
});

test('8이닝까지 못 맞히면 패배', () => {
  const g = fixedGame([4, 7, 2]);
  const guesses = [[1, 2, 3], [1, 2, 5], [1, 2, 6], [1, 2, 8], [1, 2, 9], [1, 3, 5], [1, 3, 6], [1, 3, 8]];
  let r;
  guesses.forEach((guess) => { r = g.swing(guess); });
  assert.equal(r.state, 'lost');
  assert.equal(g.history.length, 8);
  assert.equal(g.swing([4, 7, 2]).valid, false);
});
