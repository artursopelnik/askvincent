// Wortweiser Unterschied zweier Texte (Myers), nur im Browser.
// Ab MAX_SCHRITTE geänderten Wörtern wird abgebrochen, sonst braucht es zu viel Speicher.
const MAX_SCHRITTE = 3000;

const zerlegen = (text) => text.trim().match(/\S+\s*/g) || [];
const woerter = (stuecke) => stuecke.filter((s) => /[\p{L}\p{N}]/u.test(s)).length;

/** Kürzeste Folge aus 'gleich', 'weg' und 'neu', die a in b überführt. null, wenn sie zu lang wird. */
function schritte(a, b) {
  const max = Math.min(a.length + b.length, MAX_SCHRITTE);
  const mitte = max + 1;
  const v = new Int32Array(2 * max + 3);
  const spur = [];
  for (let d = 0; d <= max; d++) {
    spur.push(v.slice(mitte - d - 1, mitte + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[mitte + k - 1] < v[mitte + k + 1]) ? v[mitte + k + 1] : v[mitte + k - 1] + 1;
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x++;
      v[mitte + k] = x;
      if (k === a.length - b.length && x >= a.length) return rueckweg(spur, a.length, b.length);
    }
  }
  return null;
}

function rueckweg(spur, x, y) {
  const folge = [];
  for (let d = spur.length - 1; d > 0; d--) {
    const v = (k) => spur[d][k + d + 1];
    const k = x - y;
    const davor = k === -d || (k !== d && v(k - 1) < v(k + 1)) ? k + 1 : k - 1;
    const px = v(davor);
    for (; x > px && y > px - davor; x--, y--) folge.push('gleich');
    folge.push(davor > k ? 'neu' : 'weg');
    x = px;
    y = px - davor;
  }
  for (; x > 0; x--) folge.push('gleich');
  return folge.reverse();
}

/**
 * @returns {{ teile: { art: 'gleich' | 'weg' | 'neu', text: string }[], stellen: number, anteil: number } | null}
 * anteil: geänderte Wörter in Prozent. Ein ersetztes Wort zählt einmal, nicht als gestrichen und neu.
 */
export function unterschied(alt, neu) {
  const a = zerlegen(alt);
  const b = zerlegen(neu);
  const folge = schritte(a.map((s) => s.trimEnd()), b.map((s) => s.trimEnd()));
  if (!folge) return null;
  const teile = [];
  let gleich = [];
  let weg = [];
  let dazu = [];
  let stellen = 0;
  let geaendert = 0;
  let unveraendert = 0;
  const abschliessen = () => {
    if (gleich.length) teile.push({ art: 'gleich', text: gleich.join('') });
    if (weg.length) teile.push({ art: 'weg', text: weg.join('') });
    if (dazu.length) teile.push({ art: 'neu', text: dazu.join('') });
    if (weg.length || dazu.length) stellen++;
    unveraendert += woerter(gleich);
    geaendert += Math.max(woerter(weg), woerter(dazu));
    gleich = [];
    weg = [];
    dazu = [];
  };
  let i = 0;
  let j = 0;
  for (const art of folge) {
    if (art === 'gleich') {
      if (weg.length || dazu.length) abschliessen();
      gleich.push(b[j++]);
      i++;
    } else if (art === 'weg') weg.push(a[i++]);
    else dazu.push(b[j++]);
  }
  abschliessen();
  return { teile, stellen, anteil: geaendert ? (geaendert / (geaendert + unveraendert)) * 100 : 0 };
}
