"""Schreibt sw.js neu: Liste der Spieldateien plus Versionsnummer aus ihrem Inhalt.
Nach jeder Änderung am Spiel aufrufen: python3 sw.py
Der Service Worker macht das Spiel vom Home-Bildschirm aus auch ohne Netz startbar."""
import datetime, hashlib, json, pathlib, re
W = pathlib.Path(__file__).parent
KUERZEL = 'cm'            # Name des Zwischenspeichers
AKTIV = re.search(r"const aktiv = '(\w+)'", (W / 'js/marken.js').read_text(encoding='utf8'))[1]
SPAETER = [p.relative_to(W).as_posix() for p in (W / 'img/karten').iterdir() if p.is_dir() and p.name != AKTIV] + ['js/ultra', 'img/ultra', 'img/casino', 'ton/nach', 'ton/musik']              # Ordner, deren Dateien erst beim ersten Gebrauch gespeichert werden (Ultra braucht nur der PC)
AUSSEN_VOR = ['sw.py', 'README.md']        # nicht ins Spiel gehörende Dateien und Ordner
ende = {'.html', '.css', '.js', '.json', '.webmanifest', '.png', '.jpg', '.webp', '.woff2', '.txt', '.svg', '.mp3', '.wav', '.glb', '.hdr'}
alle = sorted(p.relative_to(W).as_posix() for p in W.rglob('*') if p.is_file() and p.suffix in ende)
alle = [p for p in alle if p != 'sw.js' and not p.startswith('.') and not any(p == a or p.startswith(a + '/') for a in AUSSEN_VOR)]
# Versionskennung im Ladebildschirm: zählt hoch, sobald sich am Inhalt etwas ändert (die Kennung selbst zählt nicht mit)
KENNUNG = re.compile(r'Version (\d+) vom [\d.]+')
seite = (W / 'index.html').read_text(encoding='utf8')
h = hashlib.sha256()
for p in alle: h.update(p.encode()); h.update(KENNUNG.sub('', seite).encode() if p == 'index.html' else (W / p).read_bytes())
alt = W / 'sw.js'; neu = not alt.exists() or h.hexdigest()[:12] not in alt.read_text(encoding='utf8')
if neu:
    seite = KENNUNG.sub(lambda m: f"Version {int(m[1]) + 1} vom {datetime.date.today():%d.%m.%Y}", seite)
    (W / 'index.html').write_text(seite, encoding='utf8')
kern = ['./'] + [p for p in alle if not any(p.startswith(s + '/') for s in SPAETER)]
pruef = lambda p: hashlib.sha256((W / p).read_bytes()).hexdigest()[:12]
sofort, spaeter = {p: pruef(p) for p in kern if p != './'}, {p: pruef(p) for p in alle if p not in kern}
js = f"""const V = '{KUERZEL}-{h.hexdigest()[:12]}', F = {json.dumps(sofort, ensure_ascii=False)}, S = {json.dumps(spaeter, ensure_ascii=False)};
// F = Dateien, die sofort gespeichert werden, S = erst beim ersten Gebrauch, jeweils mit Prüfsumme des Inhalts.
// Gespeichert wird nur, was zur Prüfsumme passt: GitHub liefert nach einem Update bis zu 10 Minuten lang einzelne alte Dateien (?... an der Adresse hilft nicht).
// Auch Dateien aus älteren Zwischenspeichern werden nachgerechnet, falsch gespeicherte heilen so von selbst. Spielstände liegen im localStorage, hier rührt sie nichts an
const passt = async (r, h) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12) === h;
const hole = async (p, h, mal) => {{ for (let i = 0; ; i++) {{ const r = await fetch(p, {{ cache: 'reload' }}); if (r.ok && await passt(r, h)) return r; if (i >= mal) throw Error('noch alt: ' + p); await new Promise(f => setTimeout(f, 1500 * (i + 1))); }} }};
addEventListener('install', e => {{ skipWaiting(); e.waitUntil((async () => {{
  const neu = await caches.open(V), alt = [neu]; for (const n of await caches.keys()) if (n.startsWith('{KUERZEL}-') && n !== V) alt.push(await caches.open(n));
  const da = async (p, h) => {{ for (const c of alt) {{ const r = await c.match(p); if (r && await passt(r, h)) return r; }} }};
  const erg = await Promise.allSettled(Object.entries(F).map(async ([p, h]) => {{ const r = await da(p, h) || await hole(p, h, 3); if (p === 'index.html') await neu.put('./', r.clone()); await neu.put(p, r); }}));
  const aus = erg.find(x => x.status === 'rejected'); if (aus) throw aus.reason; // die alte Fassung läuft vollständig weiter, der nächste Start versucht es erneut und behält, was schon da ist
  await Promise.all(Object.entries(S).map(async ([p, h]) => {{ const r = await da(p, h); if (r) await neu.put(p, r); }}));
}})()); }});
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('{KUERZEL}-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {{ const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const p = decodeURIComponent(u.href.split(/[?#]/)[0].slice(registration.scope.length));
  e.respondWith((async () => {{
    const c = await caches.open(V), r = await c.match(e.request, {{ ignoreSearch: true }}); if (r) return r;
    if (!S[p]) return fetch(e.request);
    const n = await fetch(e.request, {{ cache: 'reload' }}); if (n.ok && await passt(n, S[p])) await c.put(p, n.clone()); return n; // noch alt: benutzen, aber nicht behalten
  }})()); }});
"""
(W / 'sw.js').write_text(js, encoding='utf8')
print(len(kern), 'Dateien sofort,', len(alle) - len(kern) + 1, 'später, Version', h.hexdigest()[:12], '/', KENNUNG.search(seite)[0])
