// Ergebnis als Bild (PNG, 1200 x 630): nur Score und Einstufung, nie Text oder Adresse. Entsteht im Browser.
import { scalePos } from './scale.js';

const laden = async (src) => {
  const bild = new Image();
  bild.src = src;
  await bild.decode();
  return bild;
};

/** @returns {Promise<Blob>} */
export async function ergebnisBild({ wert, urteil, vorn, scoreWort, von100, domain }) {
  const [nacht, logo, spur, strich] = await Promise.all([
    laden('/night.webp'), laden('/favicon.svg'), laden('/scale-track.svg'), laden('/scale-fill.svg'),
    document.fonts.load('400 40px Gloock'), document.fonts.load("400 28px 'Source Sans 3'"),
  ]);
  const flaeche = document.createElement('canvas');
  flaeche.width = 1200;
  flaeche.height = 630;
  const c = flaeche.getContext('2d');
  const schreibe = (text, x, y, schrift, farbe) => {
    c.font = schrift;
    c.fillStyle = farbe;
    c.fillText(text, x, y);
    return x + c.measureText(text).width;
  };
  const serif = (px) => `400 ${px}px Gloock, Georgia, serif`;
  const sans = (px) => `400 ${px}px 'Source Sans 3', system-ui, sans-serif`;

  // Nachthimmel rechts, gedämpft wie im Kopf der Startseite, links ruhige Fläche für die Schrift
  const breite = (nacht.naturalWidth / nacht.naturalHeight) * 630;
  c.drawImage(nacht, 1200 - breite, 0, breite, 630);
  const schleier = c.createLinearGradient(0, 0, 1200, 0);
  schleier.addColorStop(0, '#172748');
  schleier.addColorStop(0.58, '#172748');
  schleier.addColorStop(1, 'rgba(23, 39, 72, .78)');
  c.fillStyle = schleier;
  c.fillRect(0, 0, 1200, 630);

  c.drawImage(logo, 68, 60, 60, 60);
  schreibe('Vincent', schreibe(vorn, 142, 104, serif(38), '#A9C1E6'), 104, serif(38), '#F7F8FB');
  schreibe(scoreWort, 72, 204, sans(30), '#E4E9F3');
  schreibe(von100, schreibe(String(wert), 68, 354, serif(170), '#F2C94C') + 20, 354, sans(36), '#E4E9F3');
  schreibe(urteil, 72, 436, serif(56), '#F7F8FB');

  c.drawImage(spur, 68, 466, 560, 34);
  c.save();
  c.beginPath();
  c.rect(68, 460, (560 * scalePos(wert)) / 100, 46);
  c.clip();
  c.drawImage(strich, 68, 466, 560, 34);
  c.restore();

  schreibe(domain, 72, 566, sans(28), '#E4E9F3');
  return new Promise((ok, fehler) => { flaeche.toBlob((b) => (b ? ok(b) : fehler(new Error('Kein Bild'))), 'image/png'); });
}
