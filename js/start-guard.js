// Start-up watchdog, loaded as a plain script so it runs even when a broken
// file stops the app's own code from loading (13 Dec 2026, 1.35.3). If the
// app has not started after 10 seconds, it reloads once, which picks up the
// fixed files the offline worker has fetched meanwhile. A second failure in a
// row shows a plain message instead of reloading again.
(function () {
  var KEY = 'nvr-start-guard';
  setTimeout(function () {
    var lead = document.querySelector('#root .gate .lead');
    if (!lead || lead.textContent.indexOf('Loading NVR HQ') === -1) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }
    var last = 0;
    try { last = Number(sessionStorage.getItem(KEY)) || 0; } catch (e) {}
    if (Date.now() - last > 120000) {
      try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      location.reload();
    } else {
      lead.textContent = 'NVR HQ did not start. Close it fully and open it again. If it still does not start, tell Claude Code.';
    }
  }, 10000);
})();
