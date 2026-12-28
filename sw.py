"""Schreibt sw.js neu: Liste der Spieldateien plus Versionsnummer aus ihrem Inhalt.
Nach jeder Änderung am Spiel aufrufen: python3 sw.py
Der Service Worker macht das Spiel vom Home-Bildschirm aus auch ohne Netz startbar."""
import datetime, hashlib, json, pathlib, re
W = pathlib.Path(__file__).parent
KUERZEL = 'cm'            # Name des Zwischenspeichers
AKTIV = re.search(r"const aktiv = '(\w+)'", (W / 'js/marken.js').read_text(encoding='utf8'))[1]
SPAETER = [p.relative_to(W).as_posix() for p in (W / 'img/karten').iterdir() if p.is_dir() and p.name != AKTIV] + ['js/ultra', 'img/ultra']              # Ordner, deren Dateien erst beim ersten Gebrauch gespeichert werden (Ultra braucht nur der PC)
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
hashes = {p: h.hexdigest()[:12] if p == './' else hashlib.sha256((W / p).read_bytes()).hexdigest()[:12] for p in kern}
js = f"""const V = '{KUERZEL}-{h.hexdigest()[:12]}', F = {json.dumps(hashes, ensure_ascii=False)}, LISTE = '__liste';
// Unveränderte Dateien kommen aus dem alten Zwischenspeicher, geladen wird nur, was neu ist. ?h= geht an Zwischenspeichern im Netz vorbei
addEventListener('install', e => {{ skipWaiting(); e.waitUntil((async () => {{
  const neu = await caches.open(V), alt = []; for (const n of await caches.keys()) if (n.startsWith('{KUERZEL}-') && n !== V) {{ const c = await caches.open(n), l = await c.match(LISTE); if (l) alt.push([c, await l.json()]); }}
  await Promise.all(Object.entries(F).map(async ([p, h]) => {{
    for (const [c, l] of alt) if (l[p] === h) {{ const r = await c.match(p); if (r) return neu.put(p, r); }}
    const r = await fetch(p + '?h=' + h, {{ cache: 'reload' }}); if (!r.ok) throw Error(p); return neu.put(p, r);
  }})); await neu.put(LISTE, new Response(JSON.stringify(F)));
}})()); }});
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('{KUERZEL}-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {{ if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, {{ ignoreSearch: true }}).then(r => r || fetch(e.request).then(n => {{ if (n.ok && n.type === 'basic') c.put(e.request, n.clone()); return n; }})))); }});
"""
(W / 'sw.js').write_text(js, encoding='utf8')
print(len(kern), 'Dateien sofort,', len(alle) - len(kern) + 1, 'später, Version', h.hexdigest()[:12], '/', KENNUNG.search(seite)[0])
