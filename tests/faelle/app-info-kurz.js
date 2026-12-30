// Über diese App: leicht aufnehmbar für kurze Aufmerksamkeit. Zwei Gruppen mit Überschrift, je Punkt ein Symbol,
// eine fette Kernaussage und höchstens eine kurze Zeile, kein Fließtext. Dazu die Kurzbeschreibung für die Link-Vorschau.
test('Über diese App: kurze Punkte mit Symbol, Kurzbeschreibung für die Link-Vorschau', async () => {
 const own = localStorage.getItem('powerliste-theme');
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.width = width;
   await sleep(200);
   for (const theme of ['light', 'dark']) {
    localStorage.setItem('powerliste-theme', theme);
    await freshApp();
    await click('[data-act="menu"]');
    await click(':is(.ctxmenu [data-act="about"],#modal [data-v="about"])');
    const m = $('#modal');
    expect(modalOpen() && /PWRRR To Do Liste/.test(m.textContent), `${width}, ${theme}: App-Name fehlt in „Über diese App“`);
    const groups = [...m.querySelectorAll('.about-grp')].map(h => h.textContent);
    expect(groups.join('|') === 'So hilft dir die App|Deine Daten', `${width}, ${theme}: Überschriften stimmen nicht: ${groups.join(', ')}`);
    const lists = m.querySelectorAll('.about-list');
    expect(lists[0]?.children.length === 7, `${width}, ${theme}: Es sind nicht genau 7 Punkte, bei denen die App hilft`);
    for (const li of m.querySelectorAll('.about-list li')) {
     const title = li.querySelector('b')?.textContent || '';
     const line = li.querySelector('.about-tx>span')?.textContent || '';
     expect(li.querySelector('.about-ico svg'), `${width}, ${theme}: „${title}“ hat kein Symbol`);
     expect(title && title.split(' ').length <= 4, `${width}, ${theme}: Kernaussage „${title}“ zu lang`);
     expect(line.length <= 75 && (line.match(/\./g) || []).length <= 1, `${width}, ${theme}: Zeile zu lang oder mehr als ein Satz: „${line}“`);
     // Gut lesbar: Schrift hebt sich in Hell und Dunkel klar vom Grund ab
     const bg = win.getComputedStyle(li).backgroundColor;
     const k = contrastOf(win.getComputedStyle(li.querySelector('b')).color, bg);
     expect(k >= 7, `${width}, ${theme}: „${title}“ zu wenig Kontrast (${k.toFixed(2)})`);
     const k2 = contrastOf(win.getComputedStyle(li.querySelector('.about-tx>span')).color, bg);
     expect(k2 >= 3.5, `${width}, ${theme}: Zeile unter „${title}“ zu wenig Kontrast (${k2.toFixed(2)})`);
    }
    expect(!m.querySelector('.box').querySelector(':scope>p:not(.about-lead)'), `${width}, ${theme}: Es steht noch Fließtext im Popup`);
    // Nichts ragt seitlich heraus
    const box = m.querySelector('.box');
    expect(box.scrollWidth <= box.clientWidth + 1, `${width}, ${theme}: Inhalt ragt seitlich aus dem Popup`);
    await closeModal();
   }
  }
  // Link-Vorschau: Titel und Kurzbeschreibung im Kopf der Seite
  const doc = frame.contentDocument;
  const meta = sel => doc.querySelector(sel)?.getAttribute('content') || '';
  const desc = meta('meta[name="description"]');
  expect(/^PWRRR To Do Liste: Sieh sofort/.test(desc), 'Kurzbeschreibung fehlt in description');
  expect(meta('meta[property="og:title"]') === 'PWRRR To Do Liste' && meta('meta[property="og:description"]') === desc
   && meta('meta[name="twitter:description"]') === desc && /^https:\/\/.+icon-512\.png$/.test(meta('meta[property="og:image"]')),
   'og:- bzw. twitter-Angaben für die Link-Vorschau fehlen oder weichen ab');
  const mf = await (await fetch('../manifest.webmanifest')).json();
  expect(mf.name === 'PWRRR To Do Liste' && mf.description === desc, 'Manifest hat nicht den neuen Namen bzw. die Kurzbeschreibung');
 } finally {
  if (own) localStorage.setItem('powerliste-theme', own); else localStorage.removeItem('powerliste-theme');
  frame.style.width = '';
  await sleep(200);
 }
});
