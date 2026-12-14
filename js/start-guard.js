// Start-up watchdog, loaded as a plain script so it runs even when a broken
// file stops the app's own code from loading (13 Dec 2026, 1.35.3). If the
// app has not started after 10 seconds, it reloads once, which picks up the
// fixed files the offline worker has fetched meanwhile. It never reloads
// twice within two minutes, and never at all if this browser cannot remember
// that it already did (so it can never loop); then it shows a plain note and
// leaves the app to finish loading if it is only slow.
(function () {
  var KEY = 'nvr-start-guard';
  function note(lead) { lead.textContent = 'NVR HQ is taking a while. If nothing changes, close it fully and open it again; tell Claude Code if it still does not start.'; }
  setTimeout(function () {
    var lead = document.querySelector('#root .gate .lead');
    if (!lead || lead.textContent.indexOf('Loading NVR HQ') === -1) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }
    var last = null, now = Date.now();
    try { last = sessionStorage.getItem(KEY); } catch (e) { return note(lead); }
    if (last && now - Number(last) < 120000) return note(lead);
    try { sessionStorage.setItem(KEY, String(now)); } catch (e) { return note(lead); }
    var check = null;
    try { check = sessionStorage.getItem(KEY); } catch (e) {}
    if (check !== String(now)) return note(lead);
    location.reload();
  }, 10000);
})();
