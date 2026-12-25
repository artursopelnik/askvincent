// Menü am Handy: auf und zu per Knopf, zu mit Escape, Tipp daneben, Wahl eines Punkts und wenn der Fokus weiterwandert.
const knopf = document.getElementById('kopf-menue-knopf');
const menue = document.getElementById('kopf-menue');

const setzen = (offen) => {
  menue.hidden = !offen;
  knopf.setAttribute('aria-expanded', String(offen));
};
const offen = () => !menue.hidden;
const drin = (ziel) => ziel instanceof Node && (menue.contains(ziel) || knopf.contains(ziel));

knopf.addEventListener('click', () => setzen(!offen()));
menue.addEventListener('click', (e) => { if (e.target.closest('a')) setzen(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !offen()) return;
  setzen(false);
  knopf.focus();
});
document.addEventListener('pointerdown', (e) => { if (offen() && !drin(e.target)) setzen(false); });
menue.addEventListener('focusout', (e) => { if (e.relatedTarget && !drin(e.relatedTarget)) setzen(false); });
// Mit „Zurück“ aus dem Zwischenspeicher geholte Seiten beginnen mit geschlossenem Menü
window.addEventListener('pageshow', () => setzen(false));
