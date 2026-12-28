// Packs the demo-mode web export into ONE self-contained HTML file (all JS,
// the icon font and images inlined) so it can be hosted anywhere, including
// sandboxed previews that block external files.
//
//   EXPO_PUBLIC_DEMO_MODE=true npx expo export --platform web --output-dir dist-demo
//   node scripts/build-demo-page.mjs            # → dist-demo/polis-pass-demo.html
//
// The output is a complete standalone HTML document (doctype + head + body),
// so it hosts anywhere as-is.

import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist-demo');
const jsDir = path.join(dist, '_expo/static/js/web');
const entry = fs.readdirSync(jsDir).find((f) => f.startsWith('entry-') && f.endsWith('.js'));
if (!entry) throw new Error(`No entry bundle in ${jsDir}. Run the expo export first.`);
let js = fs.readFileSync(path.join(jsDir, entry), 'utf8');

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf' };
// Inline the assets the app really uses. Other icon fonts bundled by
// @expo/vector-icons are never loaded, so they're left as (unused) paths.
const KEEP = [/\/Fonts\/Ionicons\.[a-f0-9]+\.ttf$/, /\/expo-router\/assets\/.*\.png$/, /\/assets\/glass-(?:light|dark)\.[a-f0-9]+\.jpg$/, /\/@expo-google-fonts\/.*\.ttf$/];
let inlined = 0;
let bytes = 0;
js = js.replace(/"(\/assets\/[^"]+)"/g, (whole, url) => {
  if (!KEEP.some((re) => re.test(url))) return whole;
  const file = path.join(dist, url);
  if (!fs.existsSync(file)) return whole;
  const data = fs.readFileSync(file);
  inlined++;
  bytes += data.length;
  return `"data:${MIME[path.extname(file)]};base64,${data.toString('base64')}"`;
});

// Route the bundle through the page's own location/history (see the shim below).
js = js.replaceAll('window.location', 'window.__appLocation').replaceAll('window.history', 'window.__appHistory');

// Keep the bundle from closing or confusing the inline <script> element.
js = js.replaceAll('</script', '<\\/script').replaceAll('<script', '\\x3Cscript').replaceAll('<!--', '\\x3C!--');

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Polis Pass</title>
<meta name="claude:search" content="Interactive prototype of Polis Pass, a digital wallet app for licences, permits, tickets and services. Sign in with the prefilled demo login, browse documents, and flip a specimen driver's licence. Glass-style bento layout over a photo background. Demo data only; not a valid government document.">
<meta name="description" content="Prototype digital government wallet: licences, vehicle permits, camera tickets and services in one app. Demo data only.">
<style>
  /* Full-height app shell for react-native-web; colours follow the app's own theme tokens. */
  :root { --bg: #F4F6F9; --fg: #13202E; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #0C131B; --fg: #E8EEF4; color-scheme: dark; } }
  :root[data-theme="dark"] { --bg: #0C131B; --fg: #E8EEF4; color-scheme: dark; }
  html { height: 100%; box-sizing: border-box; }
  body { height: 100%; margin: 0; overflow: hidden; background: var(--bg); color: var(--fg); }
  #root { display: flex; height: 100%; flex: 1; }
</style>
</head>
<body>
<noscript>Polis Pass needs JavaScript to run.</noscript>
<div id="root"></div>
<script>
  // The app's router needs a real URL path and a writable history. Hosted pages
  // have both; a page opened as a file or in a sandboxed frame has neither, so
  // there it gets an in-memory location, history and storage instead.
  (function () {
    try { window.localStorage.length; } catch (e) {
      var data = {};
      Object.defineProperty(window, 'localStorage', { value: {
        getItem: function (k) { return k in data ? data[k] : null; },
        setItem: function (k, v) { data[k] = String(v); },
        removeItem: function (k) { delete data[k]; },
        clear: function () { data = {}; },
        key: function (n) { return Object.keys(data)[n] || null; },
        get length() { return Object.keys(data).length; }
      } });
    }
    try {
      history.replaceState(null, '', '/');
      if (location.pathname === '/' && location.protocol !== 'file:') {
        window.__appLocation = location;
        window.__appHistory = history;
        return;
      }
    } catch (e) {}
    var stack = [{ url: new URL('https://demo.invalid/'), state: null }], at = 0, loc = {};
    ['href', 'pathname', 'search', 'hash', 'origin', 'host', 'hostname', 'protocol'].forEach(function (k) {
      Object.defineProperty(loc, k, { get: function () { return stack[at].url[k]; }, set: function () {} });
    });
    loc.toString = function () { return stack[at].url.href; };
    loc.assign = loc.replace = loc.reload = function () {};
    function entry(state, url) { return { url: new URL(url || stack[at].url.href, stack[at].url), state: state }; }
    window.__appLocation = loc;
    window.__appHistory = {
      get state() { return stack[at].state; },
      get length() { return stack.length; },
      pushState: function (state, _, url) { stack = stack.slice(0, at + 1).concat(entry(state, url)); at++; },
      replaceState: function (state, _, url) { stack[at] = entry(state, url); },
      go: function (n) {
        setTimeout(function () {
          var to = at + (n || 0);
          if (to < 0 || to >= stack.length || to === at) return;
          at = to;
          window.dispatchEvent(new PopStateEvent('popstate', { state: stack[at].state }));
        }, 0);
      },
      back: function () { this.go(-1); },
      forward: function () { this.go(1); }
    };
  })();
</script>
<script>${js}</script>
</body>
</html>
`;

const out = path.join(dist, 'polis-pass-demo.html');
fs.writeFileSync(out, page);
console.log(`Wrote ${out} (${(page.length / 1024 / 1024).toFixed(2)} MB, ${inlined} assets inlined, ${(bytes / 1024).toFixed(0)} KB)`);
