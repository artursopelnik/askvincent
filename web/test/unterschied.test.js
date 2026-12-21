import test from 'node:test';
import assert from 'node:assert/strict';
import { unterschied } from '../src/lib/unterschied.js';

const ohne = (u, art) => u.teile.filter((t) => t.art !== art).map((t) => t.text).join('');
const norm = (s) => s.trim().split(/\s+/).filter(Boolean).join(' ');

test('gleicher Text: nichts geändert', () => {
  const u = unterschied('Lena verkauft das Haus.', ' Lena  verkauft das Haus.\n');
  assert.equal(u.stellen, 0);
  assert.equal(u.anteil, 0);
});

test('ein ersetztes Wort zählt einmal', () => {
  const u = unterschied('Lena verkauft das alte Haus', 'Lena verkauft das neue Haus');
  assert.deepEqual(u.teile, [
    { art: 'gleich', text: 'Lena verkauft das ' },
    { art: 'weg', text: 'alte ' },
    { art: 'neu', text: 'neue ' },
    { art: 'gleich', text: 'Haus' },
  ]);
  assert.equal(u.stellen, 1);
  assert.equal(u.anteil, 20);
});

test('nur gestrichen, nur ergänzt, alles neu, leer', () => {
  assert.equal(unterschied('a b c d', 'a d').anteil, 50);
  assert.equal(unterschied('a d', 'a b c d').anteil, 50);
  assert.equal(unterschied('a b', 'c d').anteil, 100);
  assert.equal(unterschied('', '').stellen, 0);
  assert.equal(unterschied('', 'a').anteil, 100);
});

test('beide Fassungen lassen sich aus den Teilen wiederherstellen', () => {
  // Fester Zufall, damit der Test immer gleich läuft
  let z = 7;
  const zufall = (n) => (z = (z * 1103515245 + 12345) % 2147483648) % n;
  const text = () => Array.from({ length: zufall(40) }, () => 'abcde'[zufall(5)]).join(' ');
  for (let i = 0; i < 500; i++) {
    const [alt, neu] = [text(), text()];
    const u = unterschied(alt, neu);
    assert.equal(norm(u.teile.filter((t) => t.art !== 'neu').map((t) => `${t.text} `).join('')), norm(alt));
    assert.equal(ohne(u, 'weg'), neu);
  }
});

test('langer Text mit wenigen Änderungen geht, komplett neuer langer Text gibt null', () => {
  const lang = Array.from({ length: 50000 }, (_, i) => `w${i}`);
  const neu = lang.with(10, 'x').with(49990, 'y');
  assert.equal(unterschied(lang.join(' '), neu.join(' ')).stellen, 2);
  assert.equal(unterschied(lang.join(' '), lang.map((w) => `n${w}`).join(' ')), null);
});
