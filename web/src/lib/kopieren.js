// Kopier-Knöpfe der Unterseiten: Der Knopf behält seine Breite, solange „Kopiert“ dasteht.
export const kopieren = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

for (const knopf of document.querySelectorAll('[data-kopieren]')) {
  knopf.addEventListener('click', async () => {
    if (!(await kopieren(document.getElementById(knopf.dataset.kopieren)?.textContent ?? ''))) return;
    const wort = knopf.querySelector('span');
    // Zweiter Klick, solange „Kopiert“ dasteht: sonst bliebe es für immer stehen
    if (!wort || wort.textContent === knopf.dataset.kopiert) return;
    const alt = wort.textContent;
    knopf.style.minWidth = `${knopf.offsetWidth}px`;
    wort.textContent = knopf.dataset.kopiert;
    setTimeout(() => { wort.textContent = alt; knopf.style.minWidth = ''; }, 2000);
  });
}
