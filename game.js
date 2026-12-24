// Only for people who played the first AutoRick, which lived here until version 2.
// Their browser may still open the first game's saved page, which asks for this file.
// Throw away what that game saved and load the page again, which brings the new one.
(async () => {
  try {
    if (sessionStorage.getItem('autorick-moved')) return; // once is enough
    sessionStorage.setItem('autorick-moved', '1');
    for (const k of await caches.keys()) if (k === 'autorick-v1') await caches.delete(k);
  } catch {
    /* no saved pages to throw away */
  }
  location.reload();
})();
