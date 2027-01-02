import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, loadRules } from '../src/engine.js';

// Jede Regel muss ihr hit-Beispiel finden und ihr miss-Beispiel ignorieren.
for (const lang of ['de', 'en']) for (const rule of loadRules(lang)) {
  test(`${lang} ${rule.id} ${rule.name}: findet hit`, () => {
    const r = check(rule.examples.hit, { lang });
    assert.ok(r.findings.some((f) => f.rule === rule.id), `${rule.id} hat sein hit-Beispiel nicht gefunden`);
  });
  test(`${lang} ${rule.id} ${rule.name}: ignoriert miss`, () => {
    const r = check(rule.examples.miss, { lang });
    const own = r.findings.filter((f) => f.rule === rule.id);
    assert.equal(own.length, 0, `${rule.id} meldet Fehlalarm: ${own.map((f) => f.excerpt).join(' | ')}`);
  });
}

test('Floor-Regeln lassen sich nicht abschalten', () => {
  assert.throws(() => check('Text', { allow: [{ id: 'F1', reason: 'test' }] }));
});

test('Reflex-Regel mit Begründung wird übersprungen', () => {
  const r = check('Das Ergebnis – beeindruckend.', { allow: [{ id: 'R1', reason: 'Hausstil' }] });
  assert.equal(r.findings.filter((f) => f.rule === 'R1').length, 0);
});

test('Typischer KI-Text bekommt kein Badge', () => {
  const r = check(readFileSync(new URL('./fixtures/ki-text.txt', import.meta.url), 'utf8'));
  assert.equal(r.badge, false);
  assert.ok(r.score > 30, `Score ${r.score} zu niedrig`);
});

test('Sachlicher Text von Hand bekommt das Badge (Schutz)', () => {
  const r = check(readFileSync(new URL('./fixtures/sachtext.txt', import.meta.url), 'utf8'));
  assert.deepEqual(r.findings.map((f) => f.rule), []);
  assert.equal(r.badge, true);
});

// 22.12.2026: Lücken, die ein Vergleich mit fremden Beispielsätzen gezeigt hat.
test('Einstieg mit „Landschaft“ und „von entscheidender Bedeutung“ werden gefunden', () => {
  const de = check('In der heutigen dynamischen Landschaft ist es von entscheidender Bedeutung, innovative Lösungen nahtlos zu implementieren.', { lang: 'de' });
  assert.deepEqual([...new Set(de.findings.map((f) => f.rule))].sort(), ['R15', 'R4', 'R7']);
  const en = check('Speed is of paramount importance for every shop.', { lang: 'en' });
  assert.ok(en.findings.some((f) => f.rule === 'R15'));
  // Nüchterne Sätze bleiben frei.
  assert.equal(check('Die Bedeutung des Worts hat sich seit 1900 geändert.', { lang: 'de' }).findings.length, 0);
  assert.equal(check('Neue Lösungen müssen sich sauber einführen lassen.', { lang: 'de' }).findings.length, 0);
});

// 02.01.2027: Gegensatz ohne „just“, leere Floskeln, angekündigte Ehrlichkeit. Vincent misst Stil, nicht Herkunft.
const regeln = (text, lang) => [...new Set(check(text, { lang }).findings.map((f) => f.rule))];
for (const [lang, id, text] of [
  ['en', 'R8', "This isn't about speed, it's about trust. It's not a tool. It's a mindset."],
  ['en', 'R8', 'Stop guessing, start measuring. It’s not a cost, it’s an investment.'],
  ['en', 'R14', 'Let me be honest: the first version was slow.'],
  ['en', 'R14', "Here's the thing: nobody reads the manual."],
  ['en', 'R26', 'We saved 40 hours. Let that sink in.'],
  ['en', 'R26', 'Nobody asked the users. Read that again.'],
  ['de', 'R8', 'Es geht nicht um Tempo. Es geht um Vertrauen. Das ist kein Werkzeug, das ist eine Haltung.'],
  ['de', 'R8', 'Hör auf zu raten. Fang an zu messen. Es geht nicht um Technik, es geht um Menschen.'],
  ['de', 'R14', 'Seien wir mal ehrlich: Die erste Fassung war langsam.'],
  ['de', 'R26', 'Wir haben 40 Stunden gespart. Lass das mal sacken.'],
  ['en', 'R4', "We tested three ovens. Let's dive in."],
  ['en', 'R4', 'Without further ado, here is the menu.'],
  ['en', 'R6', 'Unlock the power of your data and supercharge your sales.'],
  ['en', 'R16', "Whether you're a beginner or a seasoned pro, this course helps."],
  ['de', 'R6', 'Hier kommt unser neuer Ofen ins Spiel.'],
  ['de', 'R6', 'Wir heben Ihre Werbung auf das nächste Level.'],
  ['de', 'R6', 'So können Sie Ihr volles Potenzial entfalten.'],
  ['de', 'R6', 'Entfalte dein volles Potenzial!'],
  ['de', 'R6', 'Gute Planung ist der Schlüssel zum Erfolg.'],
  ['de', 'R16', 'Egal ob Einsteiger oder Profi, bei uns bist du richtig.'],
]) test(`${lang} ${id} findet: ${text}`, () => assert.ok(regeln(text, lang).includes(id)));
for (const [lang, text] of [
  ['en', "This isn't a bug, it's a missing setting."],
  ['en', "It is not open on Monday. It is not open on Tuesday. It's not far, it's not expensive."],
  ['en', 'To be honest with customers pays off. Here is the truth table. Let the dough sink in the bowl.'],
  ['en', 'Run one command. Send one PDF. Here is what I learned in Kassel.'],
  ['de', 'Das ist nicht rot, sondern blau. Der Laden ist nicht groß, sondern hoch.'],
  ['de', 'Es geht nicht um den Preis, es geht um die Lieferzeit.'],
  ['en', "Let's dive in the lake. Whether you're a tenant or an owner, the fee is 20 euros. Supercharged engines need more fuel."],
  ['de', 'Der Ersatzspieler kommt ins Spiel. Der Schlüssel zum Keller hängt im Flur. Das Potenzial liegt bei 40 Kilowatt.'],
  ['de', 'Ob Anfänger zugelassen sind, steht im Plan. Im Spiel geht es auf das nächste Stockwerk.'],
  ['de', 'Das Team ist ehrlich. Der Teig muss sacken. Lies das Kapitel noch einmal.'],
]) test(`${lang} kein Fehlalarm: ${text}`, () => assert.deepEqual(regeln(text, lang).filter((r) => ['R4', 'R6', 'R8', 'R14', 'R16', 'R26'].includes(r)), []));
