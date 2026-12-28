// Meldet Umami nur den Namen eines Ereignisses, nie Inhalte. ArtOS zählt kontakt-… und ziel-… je Monat.
// Fehlt Umami, etwa wegen eines Blockers, wird nichts gezählt und nichts bricht.
export const zaehle = (name) => { window.umami?.track?.(name); };

const KONTAKTWEGE = [
  [/^tel:/i, 'kontakt-telefon'],
  [/^mailto:/i, 'kontakt-mail'],
  [/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i, 'kontakt-whatsapp'],
];

// Ein Lauscher für alle Links, damit neue Seiten von selbst mitzählen. Anders als data-umami-event hält er den Klick nicht auf.
document.addEventListener('click', (e) => {
  const href = e.target.closest('a[href]')?.href ?? '';
  const weg = KONTAKTWEGE.find(([muster]) => muster.test(href));
  if (weg) zaehle(weg[1]);
});
