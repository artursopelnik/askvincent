// Startseite: Vincent streicht die Floskel durch und malt den klaren Satz in Öl darunter.
// Ohne Skript und bei reduzierter Bewegung steht alles sofort da, siehe Home.astro.
const GRUND = '#F2C94C';
const FARBEN = ['#FFE9A3', '#F8D566', '#F5CF57', '#EEC243', '#EEC243', '#E4B437'];
const BORSTEN = 44;
const GRUNDBORSTEN = 12;
const BAHN = 34;
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');

// Gleicher Zufall bei jedem Zeichnen, sonst springt das Bild beim Drehen des Handys
function zufall(saat) {
  let s = saat;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function bahnen(breite, hoehe, saat) {
  const z = zufall(saat);
  const anzahl = Math.max(1, Math.round(hoehe / BAHN));
  const hoch = hoehe / anzahl;
  return Array.from({ length: anzahl }, (_, i) => Array.from({ length: GRUNDBORSTEN + BORSTEN }, (_, b) => {
    // Erst die deckende Farbe, darüber feine Spuren der Borsten
    const deckend = b < GRUNDBORSTEN;
    const lage = deckend ? b / (GRUNDBORSTEN - 1) : z();
    const rand = Math.abs(lage - 0.5) * 2;
    return {
      y: i * hoch + (lage * 1.24 - 0.12) * hoch,
      dicke: deckend ? hoch / GRUNDBORSTEN * 2.8 : 0.7 + z() * 1.9,
      kraft: deckend ? 1 : 0.35 + z() * 0.4,
      farbe: deckend ? GRUND : FARBEN[Math.floor(z() * FARBEN.length)],
      nach: z() * 22 + (1 - Math.cos(rand * 1.4)) * 16,
      von: z() * (4 + rand * 14),
      bis: breite - z() * (4 + rand * 16),
      welle: (z() - 0.5) * 2.4,
      phase: z() * 6,
    };
  }));
}

function strich(stift, borste, a, b) {
  const x0 = Math.max(borste.von, a);
  const x1 = Math.min(borste.bis, b);
  if (x1 <= x0) return;
  const hoehe = (x) => borste.y + Math.sin(x / 46 + borste.phase) * borste.welle;
  stift.globalAlpha = borste.kraft;
  stift.strokeStyle = borste.farbe;
  stift.lineWidth = borste.dicke;
  stift.beginPath();
  stift.moveTo(x0, hoehe(x0));
  for (let x = x0 + 6; x < x1; x += 6) stift.lineTo(x, hoehe(x));
  stift.lineTo(x1, hoehe(x1));
  stift.stroke();
}

function male(feld, saat, sofort) {
  const leinwand = feld.querySelector('canvas');
  const { width, height } = leinwand.getBoundingClientRect();
  const dichte = Math.min(2, devicePixelRatio || 1);
  leinwand.width = Math.round(width * dichte);
  leinwand.height = Math.round(height * dichte);
  const stift = leinwand.getContext('2d');
  stift.scale(dichte, dichte);
  stift.lineCap = 'butt';
  const alle = bahnen(width, height, saat);
  const ganz = alle.length * width + 40;
  // Jede zweite Bahn läuft zurück, so wie man wirklich streicht
  // Jedes Bild neu von vorn, sonst bleiben zwischen den Stücken feine Nähte
  const bis = (weg) => { stift.clearRect(0, 0, width, height); alle.forEach((bahn, i) => bahn.forEach((h) => {
    const b = Math.min(width, Math.max(0, weg - i * width - h.nach));
    if (b > 0) { if (i % 2) strich(stift, h, width - b, width); else strich(stift, h, 0, b); }
  })); };
  if (sofort) { bis(ganz); return; }
  const dauer = 420 * alle.length + 200;
  let start;
  const schritt = (jetzt) => {
    start ??= jetzt;
    const t = Math.min(1, (jetzt - start) / dauer);
    const weg = ganz * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
    bis(weg);
    if (t < 1) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

const karten = [...document.querySelectorAll('.vorschau li')];
if (karten.length && !ruhig.matches && 'IntersectionObserver' in window && document.createElement('canvas').getContext?.('2d')) {
  const fertig = new Set();
  karten.forEach((karte) => {
    const leinwand = document.createElement('canvas');
    leinwand.setAttribute('aria-hidden', 'true');
    karte.querySelector('.neu').prepend(leinwand);
    karte.classList.add('leer');
  });
  const beobachter = new IntersectionObserver((treffer) => {
    treffer.filter((t) => t.isIntersecting).forEach((t, reihe) => {
      const karte = t.target.closest('li');
      beobachter.unobserve(t.target);
      setTimeout(() => {
        karte.classList.add('durch');
        setTimeout(() => {
          karte.classList.add('gemalt');
          male(karte.querySelector('.neu'), 1888 + karten.indexOf(karte));
          fertig.add(karte);
        }, 650);
      }, reihe * 700);
    });
  }, { threshold: 0.5 });
  karten.forEach((karte) => beobachter.observe(karte.querySelector('.alt')));
  let warten;
  addEventListener('resize', () => {
    clearTimeout(warten);
    warten = setTimeout(() => fertig.forEach((karte) => male(karte.querySelector('.neu'), 1888 + karten.indexOf(karte), true)), 150);
  });
}
