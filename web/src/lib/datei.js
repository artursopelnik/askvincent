// Liest PDF, DOCX und Textdateien im Browser. Nichts wird hochgeladen.
// Die Bibliotheken kommen erst beim ersten Gebrauch, damit die Seite schnell bleibt.

export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SEITEN = 60;

export class DateiFehler extends Error {
  constructor(code) { super(code); this.code = code; }
}

/** DOCX ist ein ZIP. Der Text steht in word/document.xml, je Absatz ein w:p. */
async function docx(buf) {
  const { unzipSync, strFromU8 } = await import('fflate');
  let dateien;
  try {
    dateien = unzipSync(new Uint8Array(buf), { filter: (f) => f.name === 'word/document.xml' });
  } catch {
    throw new DateiFehler('kaputt');
  }
  const xml = dateien['word/document.xml'];
  if (!xml) throw new DateiFehler('kaputt');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const absaetze = [...doc.getElementsByTagNameNS(W, 'p')].map((p) =>
    [...p.getElementsByTagNameNS(W, '*')].map((e) => (e.localName === 't' ? e.textContent : e.localName === 'tab' ? '\t' : e.localName === 'br' ? '\n' : '')).join(''),
  );
  return absaetze.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function pdf(buf) {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  let dok;
  try {
    dok = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  } catch (e) {
    throw new DateiFehler(e?.name === 'PasswordException' ? 'passwort' : 'kaputt');
  }
  const seiten = [];
  for (let i = 1; i <= Math.min(dok.numPages, MAX_SEITEN); i++) {
    const inhalt = await (await dok.getPage(i)).getTextContent();
    // Zeilen am Zeilenende trennen, sonst kleben Wörter aneinander
    seiten.push(inhalt.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join(''));
  }
  const text = seiten.join('\n\n').replace(/-\n(?=\p{Ll})/gu, '').replace(/[ \t]+\n/g, '\n').trim();
  if (!text) throw new DateiFehler('bild');
  return text;
}

/** Liefert den Text der Datei oder wirft DateiFehler mit code: gross, art, kaputt, passwort, bild. */
export async function dateiLesen(datei) {
  if (datei.size > MAX_BYTES) throw new DateiFehler('gross');
  const name = datei.name.toLowerCase();
  if (name.endsWith('.pdf') || datei.type === 'application/pdf') return pdf(await datei.arrayBuffer());
  if (name.endsWith('.docx')) return docx(await datei.arrayBuffer());
  if (/\.(txt|md|markdown|text)$/.test(name) || datei.type.startsWith('text/')) return (await datei.text()).trim();
  throw new DateiFehler('art');
}
