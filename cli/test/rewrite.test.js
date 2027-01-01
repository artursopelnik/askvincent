import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, loadRules, rewrite } from '../src/engine.js';
import { rewritePrompt } from '../src/core.js';

const fixe = (text) => rewrite(text).text;

test('Gedankenstrich wird Komma, vor und verschwindet er, in Zahlen und Listen bleibt er', () => {
  assert.equal(fixe('Wir liefern – pünktlich.'), 'Wir liefern, pünktlich.');
  assert.equal(fixe('Er kam – und ging.'), 'Er kam und ging.');
  assert.equal(fixe('Seite 3 – 5'), 'Seite 3 – 5');
});

test('Englische Anführungszeichen werden deutsch', () => {
  assert.equal(fixe('Er sagte "danke" und ging.'), 'Er sagte „danke“ und ging.');
});

test('Leere Beiwörter fallen nur vor einem Nomen weg, am Satzanfang wird groß geschrieben', () => {
  assert.equal(fixe('Wir bieten maßgeschneiderte Lösungen.'), 'Wir bieten Lösungen.');
  assert.equal(fixe('Ganzheitliche Beratung ab Montag.'), 'Beratung ab Montag.');
  assert.equal(fixe('Die Lösung ist nahtlos.'), 'Die Lösung ist nahtlos.');
});

test('Am Satzanfang wird nichts gestrichen, das die Wortstellung kippt', () => {
  assert.equal(fixe('In gewisser Weise ist das gut.'), 'In gewisser Weise ist das gut.');
  assert.equal(fixe('Das ist in gewisser Weise gut.'), 'Das ist gut.');
});

test('Antwort-Floskeln des Modells fallen als ganze Sätze weg', () => {
  assert.equal(fixe('Gerne helfe ich Ihnen! Hier ist die überarbeitete Version:\n\nWir bauen Websites.\nIch hoffe, das hilft!'), 'Wir bauen Websites.');
});

test('Markdown-Reste, Emoji-Listen und englische Bilder', () => {
  assert.equal(fixe('## Unser Angebot\nDas ist **wichtig**.'), 'Unser Angebot\nDas ist wichtig.');
  assert.equal(fixe('🚀 Schneller Start\n✅ Fester Preis'), '- Schneller Start\n- Fester Preis');
  assert.equal(fixe('Am Ende des Tages zählt das. Das macht total Sinn.'), 'Am Ende zählt das. Das ergibt total Sinn.');
  assert.equal(fixe('Letztendlich zählt das Ergebnis.'), 'Schließlich zählt das Ergebnis.');
});

test('Was nicht sicher geht, bleibt offen und landet im Auftrag für die eigene KI', () => {
  const text = 'In der heutigen digitalen Welt zählt jede Sekunde. Studien zeigen, dass Kunden schnelle Seiten mögen.';
  const w = rewrite(text);
  assert.equal(w.text, text);
  assert.deepEqual(w.left.map((f) => f.rule), ['R4', 'R13']);
  const p = rewritePrompt(text, w.left);
  assert.match(p, /^Überarbeite den Text unten/);
  assert.match(p, /Zeile 1, „.*heutigen digitalen Welt.*“: Einstiegsfloskeln/);
  assert.ok(p.endsWith(text));
});

test('Der Auftrag nennt das gefundene Wort und schützt den Rest (Artur, 29.12.2026)', () => {
  const de = 'Es ist von entscheidender Bedeutung, innovative Lösungen nahtlos zu implementieren.';
  const p = rewritePrompt(de, check(de).findings);
  assert.match(p, /Zeile 1, „nahtlos“ in „/);
  assert.match(p, /Zeile 1, „von entscheidender Bedeutung“ in „/);
  assert.match(p, /Alle anderen Sätze bleiben Wort für Wort gleich/);
  assert.match(p, /wörtlich gemeint/);
  const en = 'It is crucial to seamlessly implement innovative solutions.';
  const e = rewritePrompt(en, check(en, { lang: 'en' }).findings, 'en');
  assert.match(e, /Line 1, "seamlessly" in "/);
  assert.match(e, /All other sentences stay word for word/);
  // Einmal kam nur der geänderte Satz zurück, das Datum daneben war weg
  assert.match(p, /Gib den ganzen Text zurück/);
  assert.match(e, /Return the whole text/);
});

test('R15 findet die Rolle auch in Mehrzahl und Vergangenheit, das Theater nicht', () => {
  const r15 = (t, lang) => check(t, { lang }).findings.some((f) => f.rule === 'R15');
  assert.ok(r15('Nachtlinsen spielen eine zentrale Rolle.', 'de'));
  assert.ok(r15('Der Brunnen spielte eine wichtige Rolle.', 'de'));
  assert.ok(!r15('Die Kinder spielen eine Rolle im Theater.', 'de'));
  assert.ok(r15('It played a vital role in the town.', 'en'));
});

test('Englisch findet geläufige Werbewörter, wörtlich Gemeintes nicht (Artur, 29.12.2026)', () => {
  const n = (t, lang = 'en') => check(t, { lang }).findings.length;
  for (const t of ['We leverage our network.', 'Elevate your brand with us.', 'A game-changing product.', 'Harness the power of data.', 'Take it to the next level.', 'We offer world-class service.', 'The hotel boasts a pool.', 'Look no further.'])
    assert.ok(n(t) > 0, t);
  for (const t of ['The seamless steel tube withstands 16 bar.', 'Leverage ratios rose in May.', 'The lift elevates the car.', 'She boasted about it.'])
    assert.equal(n(t), 0, t);
  assert.equal(n('Das Rohr ist nahtlos gezogen.', 'de'), 0);
  assert.ok(n('Wir bieten nahtlose Abläufe.', 'de') > 0);
});

test('Dein Stil: Anrede und eigene Sätze kommen in den Auftrag, ohne Stil bleibt er gleich (Artur, 29.12.2026)', () => {
  const t = 'Eine nahtlose Lösung für Sie.';
  const f = check(t).findings;
  const ohne = rewritePrompt(t, f);
  assert.equal(rewritePrompt(t, f, 'de', { anrede: '', probe: '  ' }), ohne);
  const du = rewritePrompt(t, f, 'de', { anrede: 'du' });
  assert.match(du, /Anrede im ganzen Text: immer „du“/);
  assert.doesNotMatch(du, /So klingt der Autor/);
  const probe = rewritePrompt(t, f, 'de', { probe: 'Komm »vorbei«!' });
  assert.match(probe, /So klingt der Autor.*keine Inhalte daraus.*»Komm vorbei!«/);
  assert.doesNotMatch(probe, /Wort für Wort gleich/);
  assert.ok(!rewritePrompt(t, f, 'de', { probe: 'a'.repeat(900) }).includes('a'.repeat(601)));
  assert.equal(rewritePrompt(t, f, 'de', { anrede: 'quatsch' }), ohne);
  const en = check('A seamless day.', { lang: 'en' }).findings;
  assert.match(rewritePrompt('A seamless day.', en, 'en', { anrede: 'du', probe: 'Pop in!' }), /how the author sounds.*"Pop in!"/);
  assert.equal(rewritePrompt('A seamless day.', en, 'en', { anrede: 'du' }), rewritePrompt('A seamless day.', en, 'en'));
});

test('Der umgeschriebene KI-Text hat weniger Funde und keine neuen', () => {
  const text = readFileSync(new URL('./fixtures/ki-text.txt', import.meta.url), 'utf8');
  const vorher = check(text).findings;
  const w = rewrite(text);
  const nachher = check(w.text).findings;
  assert.ok(w.applied.length > 0);
  assert.ok(nachher.length < vorher.length, `${nachher.length} statt weniger als ${vorher.length}`);
  for (const f of nachher) assert.ok(vorher.some((v) => v.rule === f.rule), `neuer Fund ${f.rule}: ${f.excerpt}`);
});

// Trifft das hit-Beispiel ein Muster mit Korrektur, muss die Korrektur es auch wirklich beheben.
for (const rule of loadRules('de').filter((r) => r.fix)) {
  const greift = rewrite(rule.examples.hit).applied.some((a) => a.rule === rule.id);
  test(`${rule.id}: Korrektur verbessert das hit-Beispiel`, { skip: !greift && 'Beispiel trifft ein Muster ohne Korrektur' }, () => {
    const vor = check(rule.examples.hit).findings.filter((f) => f.rule === rule.id).length;
    const nach = check(fixe(rule.examples.hit)).findings.filter((f) => f.rule === rule.id).length;
    assert.ok(nach < vor, `${rule.id}: ${vor} vorher, ${nach} nachher`);
  });
}

test('Englisch: sichere Stellen, Artikel bleiben stimmig', () => {
  const en = (t) => rewrite(t, { lang: 'en' }).text;
  assert.equal(en('We offer tailored solutions for seamless integration.'), 'We offer solutions for integration.');
  assert.equal(en('It is a seamless process.'), 'It is a seamless process.');
  assert.equal(en("It's worth noting that the costs vary."), 'The costs vary.');
  assert.equal(en('The result—impressive.'), 'The result, impressive.');
  assert.equal(en('Certainly! Here is the revised version: We build websites.'), 'We build websites.');
});

test('Englisch: typischer KI-Text fällt durch, Auftrag ist englisch', () => {
  const text = "In today's fast-paced world, small businesses need a website that works. Let's delve into the rich tapestry of options. It's not just a website, it's a promise. Studies show that customers prefer fast sites. Our cutting-edge, holistic approach is a game-changer. The result? Unforgettable. In conclusion, choose wisely.";
  const r = check(text, { lang: 'en' });
  assert.equal(r.verdict, 'Viele Floskeln');
  const w = rewrite(text, { lang: 'en' });
  assert.match(rewritePrompt(w.text, check(w.text, { lang: 'en' }).findings, 'en'), /^Revise the text below[\s\S]*Line 1, "/);
});

test('Auftrag für die eigene KI: Förmliches bleibt förmlich, Fachbegriffe bleiben (Artur, 27.12.2026)', () => {
  assert.match(rewritePrompt('Text.', []), /Förmliches bleibt förmlich, Fachbegriffe bleiben stehen/);
  assert.match(rewritePrompt('Text.', [], 'en'), /formal stays formal, technical terms stay/);
});

test('F5: Grußformel in derselben Zeile ist kein abgebrochener Text, ein echter Abbruch schon (Artur, 27.12.2026)', () => {
  const f5 = (t, lang) => check(t, { lang }).findings.filter((f) => f.rule === 'F5').length;
  const brief = 'Das Angebot liegt bei. Rückfragen beantwortet Frau Weber unter der Durchwahl 214.';
  for (const gruss of ['Mit freundlichen Grüßen', 'Mit freundlichen Grüßen Petra Weber', 'Viele Grüße, Petra', 'Hochachtungsvoll']) assert.equal(f5(`${brief} ${gruss}`, 'de'), 0, gruss);
  for (const gruss of ['Kind regards', 'Best regards, Petra Weber', 'Yours sincerely']) assert.equal(f5(`The offer is attached. Please call me with any questions. ${gruss}`, 'en'), 0, gruss);
  assert.equal(f5(`${brief} Der zweite Teil der Lieferung kommt dann`, 'de'), 1);
  assert.equal(f5(`${brief} Wir schließen den Brief mit freundlichen Grüßen und`, 'de'), 1);
});

test('F5: Signatur mit Ort und Berufszeile ist kein abgebrochener Text, ein Satz nach dem Gruß schon', () => {
  const f5 = (t, lang) => check(t, { lang }).findings.filter((f) => f.rule === 'F5').length;
  const brief = 'Das Angebot liegt bei. Rückfragen beantwortet Frau Weber unter der Durchwahl 214.';
  assert.equal(f5(`${brief}\n\nViele Grüße aus Frankfurt\nPetra Weber\nSoftwareentwicklerin, CPUX-F seit 2021`, 'de'), 0);
  assert.equal(f5(`${brief}\n\nMit freundlichen Grüßen\nPetra Weber\nWeber Dachtechnik GmbH, Darmstadt`, 'de'), 0);
  assert.equal(f5('The offer is attached. Please call me with any questions.\n\nBest regards from Frankfurt,\nPetra Weber\nSoftware developer, certified since 2021', 'en'), 0);
  assert.equal(f5(`${brief}\n\nViele Grüße\nPetra Weber\n\nPS: Der zweite Teil der Lieferung kommt erst in der nächsten Woche, weil dann`, 'de'), 1);
  assert.equal(f5(`${brief}\n\nDer zweite Teil der Lieferung kommt dann`, 'de'), 1);
});

test('Kommandozeile liest den Stil aus der Konfiguration', () => {
  const ordner = mkdtempSync(join(tmpdir(), 'vincent-'));
  writeFileSync(join(ordner, '.askvincentrc.json'), JSON.stringify({ stil: { anrede: 'du', probe: 'Komm vorbei!' } }));
  const aus = execFileSync(process.execPath, [new URL('../src/cli.js', import.meta.url).pathname, 'fix', '--prompt', '--lang', 'de'], { cwd: ordner, input: 'Das ist von entscheidender Bedeutung für Sie.', encoding: 'utf8' });
  rmSync(ordner, { recursive: true });
  assert.match(aus, /immer „du“/);
  assert.match(aus, /»Komm vorbei!«/);
});
