/* Börse: Oberfläche für Kurse, Handel, Nachrichten und Handels-Automatik. Regeln und Zahlen kommen aus E (engine.js).
   Exchange.mount(el, api), .update() ca. 5x/s, .unmount(), .log(ereignis) für 'bot'-Ereignisse der Engine, .select(i) Währung öffnen. */
window.Exchange = (() => {
  const N = E.COINS.length, STEP = 2;        // ein Verlaufspunkt je 2 Sekunden (m.h), im langen Verlauf je 30 (m.l)
  const CSS = `
.ex-root{--x-bg:var(--bg,#1d1420);--x-panel:var(--panel,#2b1f30);--x-panel2:var(--panel2,#3a2a40);--x-ink:var(--ink,#fff6ea);--x-mute:var(--mute,#c3b1c4);--x-gold:var(--gold,#ffd23f);--x-hot:var(--hot,#ff6b4a);--x-good:var(--good,#7ee07a);--x-bad:var(--bad,#ff7a7a);--x-cool:var(--cool,#6fd3ff);
 --x-num:"Lilita One",system-ui,sans-serif;box-sizing:border-box;padding:var(--ex-pad,12px);color:var(--x-ink);font:400 15px/1.35 Rubik,system-ui,sans-serif;display:flex;flex-direction:column;gap:12px;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;font-variant-numeric:tabular-nums}
.ex-root *{box-sizing:border-box}
.ex-root button{font:inherit;color:inherit;border:0;margin:0;padding:0;background:none;touch-action:manipulation;cursor:pointer;text-align:left}
.ex-root button>*{pointer-events:none}
.ex-root button:focus-visible,.ex-root input:focus-visible{outline:3px solid var(--x-cool);outline-offset:2px}
.ex-num{font-family:var(--x-num);font-weight:400;letter-spacing:.01em}
.ex-mute{color:var(--x-mute)}.ex-up{color:var(--x-good)}.ex-down{color:var(--x-bad)}
.ex-sum{display:flex;gap:16px;justify-content:space-between;padding:0 4px}
.ex-sum>div:last-child{text-align:right}
.ex-sum .ex-k{font-size:13px;color:var(--x-mute);display:block}
.ex-sum{flex-wrap:wrap;gap:2px 16px}.ex-sum .ex-num{font-size:clamp(16px,4.9vw,19px);line-height:1.2;white-space:nowrap}
.ex-num{font-variant-numeric:tabular-nums}.ex-hide{display:none!important}
.ex-q{display:flex;align-items:center;gap:8px;min-height:60px;padding:8px 10px;border-radius:14px;background:#241a28;color:var(--x-mute);font-size:13px}.ex-q b{display:block;font:400 17px/1.1 var(--x-num)}.ex-q .ex-coin{background:#3a2a40;color:#7b6684;box-shadow:none}
.ex-panel{background:var(--x-panel);border-radius:18px;padding:12px}
.ex-root .ex-news{display:flex;gap:10px;align-items:center;width:100%;min-height:56px;background:var(--x-panel);border-radius:14px;padding:8px 12px}
.ex-news svg{flex:none;width:24px;height:24px;color:var(--x-mute)}
.ex-news.ex-pos svg{color:var(--x-good)}.ex-news.ex-neg svg{color:var(--x-bad)}
.ex-root .ex-news.ex-tip{background:#4b3a1f}
.ex-news b{display:block;font-size:13px;font-weight:600;color:var(--x-mute)}
.ex-news.ex-tip b{color:var(--x-gold)}
.ex-news span span{font-size:15px;display:block}
.ex-coin{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--c);color:#1d1420;font:700 21px/1 system-ui,sans-serif;box-shadow:inset 0 0 0 3px rgba(255,255,255,.3),0 3px 0 rgba(0,0,0,.35)}
.ex-head{display:flex;gap:10px;align-items:center}
.ex-head .ex-t{flex:1;min-width:0}
.ex-head .ex-t b{display:block;font:400 20px/1.15 var(--x-num);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ex-head .ex-p{text-align:right}
.ex-head .ex-p .ex-num{font-size:23px;line-height:1.15;display:block;white-space:nowrap}
.ex-s{font-size:13px;white-space:nowrap}
.ex-root .ex-news{order:1}.ex-mine{order:2}.ex-h,.ex-list,.ex-bot,.ex-foot{order:3}
.ex-chart{position:relative;height:clamp(120px,18vh,178px);margin:10px -12px 0;touch-action:pan-y;cursor:crosshair}
.ex-chart canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ex-dot{position:absolute;left:-6px;top:-6px;width:12px;height:12px;border-radius:50%;background:var(--c);border:2px solid var(--x-panel);pointer-events:none}
.ex-dot::after{content:"";position:absolute;inset:-2px;border-radius:50%;background:var(--c);animation:ex-pulse 1.6s ease-out infinite}
@keyframes ex-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(3.2);opacity:0}}
.ex-scrub{position:absolute;inset:0;pointer-events:none;visibility:hidden}
.ex-scrub.ex-on{visibility:visible}
.ex-line{position:absolute;top:0;bottom:0;left:-1px;width:2px;background:var(--x-ink);opacity:.55}
.ex-pin{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:var(--x-ink);border:3px solid var(--x-panel)}
.ex-bub{position:absolute;top:2px;left:0;background:var(--x-ink);color:#1d1420;border-radius:10px;padding:4px 10px;font-size:13px;white-space:nowrap;text-align:center}
.ex-bub b{display:block;font:400 17px/1.15 var(--x-num)}
.ex-tl{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px}.ex-tl .ex-s b{color:var(--x-ink);font-weight:500}
.ex-root .ex-tl button{min-width:58px;height:44px;border-radius:11px;text-align:center;color:var(--x-mute);font-size:14px}.ex-tl button[aria-pressed=true]{background:var(--x-panel2);color:var(--x-ink)}.ex-tl>div{display:flex;gap:4px;flex:none}
.ex-mood{display:inline-block;padding:1px 8px;border-radius:8px;background:var(--x-panel2);color:var(--x-ink);margin-right:6px}.ex-mood.ex-up{color:#0f2a10;background:var(--x-good)}.ex-mood.ex-down{color:#2b0d0d;background:var(--x-bad)}
.ex-own{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;margin-top:10px;align-items:baseline}
.ex-own>:nth-child(even){text-align:right}
.ex-own .ex-num{font-size:18px}.ex-own>.ex-s{white-space:normal;overflow-wrap:anywhere}.ex-root .ex-item .ex-t .ex-s{white-space:normal;font-variant-numeric:tabular-nums}
.ex-bar{height:8px;border-radius:4px;background:var(--x-bg);overflow:hidden;margin:8px 0 5px}
.ex-bar i{display:block;height:100%;width:100%;border-radius:4px;background:var(--x-cool);transform-origin:0 50%;transform:scaleX(0);transition:transform .3s}
.ex-bar.ex-full i{background:var(--x-hot)}
.ex-row{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;font-size:13px;color:var(--x-mute)}
.ex-pct{display:flex;gap:6px;align-items:center;margin-top:12px}
.ex-root .ex-pct button{flex:none;width:54px;height:44px;border-radius:12px;background:var(--x-panel2);text-align:center;font-family:var(--x-num);font-size:16px}
.ex-root .ex-pct button[aria-pressed=true]{background:var(--x-ink);color:#1d1420}
.ex-pct output{flex:none;width:52px;white-space:nowrap;text-align:right;font-size:16px}
.ex-root input[type=range]{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:44px;margin:0 0 0 4px;background:none;font-size:16px;touch-action:pan-y}
.ex-root input::-webkit-slider-runnable-track{height:8px;border-radius:4px;background:linear-gradient(90deg,var(--x-gold) var(--v,50%),var(--x-bg) var(--v,50%))}
.ex-root input::-moz-range-track{height:8px;border-radius:4px;background:linear-gradient(90deg,var(--x-gold) var(--v,50%),var(--x-bg) var(--v,50%))}
.ex-root input::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-10px;border-radius:50%;background:var(--x-ink);border:0;box-shadow:0 3px 0 rgba(0,0,0,.4)}
.ex-root input::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:var(--x-ink);border:0;box-shadow:0 3px 0 rgba(0,0,0,.4)}
.ex-deal{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.ex-root .ex-btn{min-height:62px;border-radius:14px;text-align:center;padding:7px 8px 9px;background:var(--x-gold);color:#2a1c05;box-shadow:0 4px 0 #a87a10;transition:transform .06s,box-shadow .06s}
.ex-root .ex-btn:active{transform:translateY(4px);box-shadow:0 0 0 #000}
.ex-btn b{display:block;font:400 20px/1.15 var(--x-num)}
.ex-btn span{display:block;font-size:min(14px,3.45vw);font-variant-numeric:tabular-nums;letter-spacing:-.01em;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ex-root .ex-btn.ex-sell{background:#efe3ee;color:#2b1f30;box-shadow:0 4px 0 #8f7d92}
.ex-root .ex-btn.ex-sell.ex-win{background:var(--x-good);color:#0f2a10;box-shadow:0 4px 0 #3d8a3e}
.ex-root .ex-btn[aria-disabled=true]{background:var(--x-panel2);color:var(--x-mute);box-shadow:0 4px 0 #1a111d}
.ex-fee{margin-top:10px;text-align:center;font-size:13px;color:var(--x-mute)}
.ex-mine{display:flex;flex-direction:column;gap:10px}
.ex-root .ex-dig{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;border-radius:14px;background:var(--x-panel2);box-shadow:0 4px 0 #1a111d;text-align:center;font-weight:600;font-size:16px;padding:4px 10px;transition:transform .06s,box-shadow .06s}
.ex-root .ex-dig:active{transform:translateY(4px);box-shadow:none}
.ex-root .ex-dig[aria-pressed=true]{background:none;box-shadow:inset 0 0 0 2px var(--x-good);color:var(--x-good)}
.ex-dig small{display:block;font-size:13px;font-weight:400;opacity:.85}
.ex-dig svg{width:20px;height:20px;flex:none}
.ex-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:var(--x-bg);margin-top:5px}
.ex-root .ex-seg button{min-height:44px;border-radius:11px;text-align:center;color:var(--x-mute);font-weight:500}
.ex-root .ex-seg button[aria-pressed=true]{background:var(--x-panel2);color:var(--x-ink)}
.ex-h{font:400 19px/1.2 var(--x-num);margin:4px 4px -4px}
.ex-list{display:flex;flex-direction:column;gap:6px}
.ex-root .ex-item{display:flex;align-items:center;gap:8px;width:100%;min-height:64px;padding:8px 10px;border-radius:14px;background:var(--x-panel)}
.ex-root .ex-item:active{background:var(--x-panel2)}
.ex-root .ex-item[aria-current=true]{box-shadow:inset 0 0 0 2px var(--x-gold)}
.ex-item .ex-t{flex:1;min-width:0}
.ex-item .ex-t>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ex-item .ex-t b{font-weight:600;font-size:15px}
.ex-item canvas{flex:none;width:48px;height:30px}
.ex-item .ex-p{flex:none;min-width:70px;text-align:right}
.ex-item .ex-p>*{display:block;white-space:nowrap}
.ex-item .ex-p .ex-num{font-size:17px;line-height:1.2}
.ex-root .ex-item.ex-lock{background:#241a28}
.ex-lock .ex-coin{background:#55485a;color:#241a28;box-shadow:none}
.ex-lock b{color:var(--x-mute)}
.ex-lock canvas,.ex-lock .ex-p{display:none}
.ex-lk{display:none;flex:none;width:22px;height:22px;color:var(--x-mute)}
.ex-lock .ex-lk{display:block}
.ex-bot{display:flex;flex-direction:column;gap:10px}
.ex-bh{display:flex;align-items:center;gap:12px}
.ex-bh>div{flex:1;min-width:0}
.ex-bh b{display:block;font:400 18px/1.2 var(--x-num)}
.ex-root .ex-sw{flex:none;width:60px;height:44px;display:grid;place-items:center}
.ex-sw i{display:block;width:58px;height:34px;border-radius:17px;background:var(--x-bg);position:relative;transition:background .15s}
.ex-sw i::after{content:"";position:absolute;left:4px;top:4px;width:26px;height:26px;border-radius:50%;background:var(--x-mute);transition:transform .15s,background .15s}
.ex-sw[aria-checked=true] i{background:#3d8a3e}
.ex-sw[aria-checked=true] i::after{transform:translateX(24px);background:var(--x-ink)}
.ex-dots{display:flex;gap:6px}
.ex-dots .ex-coin{width:28px;height:28px;font-size:15px;box-shadow:none}
.ex-dots .ex-off{background:var(--x-panel2);color:var(--x-mute)}
.ex-log{display:flex;flex-direction:column;gap:6px;font-size:14px}
.ex-log>div{display:flex;justify-content:space-between;gap:10px}
.ex-log>div>:last-child{white-space:nowrap}
.ex-foot{text-align:center;font-size:13px;color:var(--x-mute);margin:2px 8px 4px}
.ex-cheer{position:absolute;inset:0;z-index:2;display:grid;place-content:center;text-align:center;pointer-events:none;background:radial-gradient(closest-side,rgba(29,20,32,.94) 35%,rgba(29,20,32,0));animation:ex-fade 2s forwards}
.ex-cheer .ex-num{font-size:44px;line-height:1.05;color:var(--x-gold);text-shadow:0 4px 0 rgba(0,0,0,.45);white-space:nowrap;animation:ex-pop .5s cubic-bezier(.2,1.7,.4,1)}
.ex-cheer .ex-num.ex-hit{animation:ex-hit .3s ease-out}
.ex-cheer .ex-w{font-weight:600;color:var(--x-good)}
.ex-cheer i{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px;border-radius:50%;background:var(--x-gold);box-shadow:inset 0 0 0 3px rgba(255,255,255,.45);animation:ex-fly var(--t) cubic-bezier(.15,.7,.5,1) forwards}
@keyframes ex-fade{0%{opacity:0}6%,80%{opacity:1}100%{opacity:0}}
@keyframes ex-pop{0%{transform:scale(.4)}100%{transform:scale(1)}}
@keyframes ex-hit{0%{transform:scale(1.22)}100%{transform:scale(1)}}
@keyframes ex-fly{0%{transform:translate(0,0) scale(.3)}55%{transform:translate(var(--x),var(--y)) scale(1);opacity:1}100%{transform:translate(calc(var(--x)*1.25),calc(var(--y) + 110px)) scale(.7);opacity:0}}
@media (prefers-reduced-motion:reduce){.ex-root *,.ex-dot::after{animation-duration:.01s!important;transition:none!important}.ex-cheer{animation:none!important}.ex-cheer i,.ex-dot::after{display:none}}
`;
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = { up: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', down: '<path d="M3 7l6 6 4-4 8 9M15 18h6v-6"/>', news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7.5 9h6M7.5 13h6"/>', pick: '<path d="M4 20L14 10M7 5c5-2 10 1 12 7M7 5l3 1M19 12l-1-3"/>' };
  const LOCK = '<svg class="ex-lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
  const coinHtml = (c, x = '') => `<span class="ex-coin ${x}" style="--c:${c.color}" aria-hidden="true">${c.sym}</span>`;

  let root, api, mehr, el = {}, items = [], sel = -1, pct = 50, long = false, ro, key = '', keys = [], pts = [], scrubX = null, box = { w: 0, h: 0 }, raf = 0, cheerT = 0, newsKey = '', logDirty = true, logT = 0;
  const logs = [];

  // ---------- Zahlen ----------
  const eur = v => E.fmt(Math.abs(v) < .005 ? 0 : v) + ' €';
  const plus = v => (v >= .005 ? '+' : '') + eur(v);
  const kurs = p => (p < 1 ? p.toFixed(p < .1 ? 4 : 3).replace('.', ',') : E.fmt(p)) + ' €';
  const amount = n => n > 0 && n < .1 ? n.toFixed(Math.min(9, 2 - Math.floor(Math.log10(n)))).replace('.', ',') : E.fmt(n);
  const perc = (x, k = 1) => { const r = Math.abs(x) * 100; return (x < 0 && r >= .05 ? '−' : r >= .05 ? '+' : '') + r.toFixed(r < 10 ? k : 0).replace('.', ',') + ' %'; };
  const net = (s, d, i) => E.holdVal(s, i) * (1 - d.fee) * d.sell;    // was ein Verkauf jetzt brächte
  const change = m => m.h.length ? m.p / m.h[0] - 1 : 0;
  const line = m => { const v = long ? [...m.l, m.p] : m.h; return v.length > 1 ? v : [m.p, m.p]; }; // gezeigter Verlauf

  // ---------- Nur geänderte Werte schreiben ----------
  const set = (n, t) => { if (n._t !== t) n.textContent = n._t = t; };
  const attr = (n, a, v) => { v = String(v); if (n.getAttribute(a) !== v) n.setAttribute(a, v); };
  const tone = (n, v) => { const c = v > 0 ? 1 : v < 0 ? -1 : 0; if (n._c !== c) { n._c = c; n.classList.toggle('ex-up', c > 0); n.classList.toggle('ex-down', c < 0); } };
  const play = n => { try { api.sfx?.play(n); } catch { } };

  // ---------- Aufbau ----------
  function mount(target, a) {
    unmount(); api = a;
    if (!document.getElementById('ex-style')) { const st = document.createElement('style'); st.id = 'ex-style'; st.textContent = CSS; document.head.append(st); }
    root = document.createElement('div'); root.className = 'ex-root';
    root.innerHTML = `
<div class="ex-sum"><div><span class="ex-k">Depotwert</span><span class="ex-num" data-e="depot"></span></div><div><span class="ex-k">Handelsgewinn</span><span class="ex-num" data-e="trade"></span></div></div>
<button class="ex-news" data-a="news"><span data-e="newsI" style="display:contents"></span><span><b data-e="newsH"></b><span data-e="newsT"></span></span></button>
<section class="ex-panel" data-e="card">
 <div class="ex-head"><span class="ex-coin" data-e="sym" aria-hidden="true"></span><div class="ex-t"><b data-e="name"></b><span class="ex-s ex-mood" data-e="mood"></span></div><div class="ex-p"><span class="ex-num" data-e="price"></span><span class="ex-s" data-e="chg"></span></div></div>
 <div class="ex-chart" data-e="chart" role="img"><canvas data-e="cv"></canvas><span class="ex-dot" data-e="dot"></span><div class="ex-scrub" data-e="scrub"><span class="ex-line" data-e="line"></span><span class="ex-pin" data-e="pin"></span><div class="ex-bub" data-e="bub"><b data-e="bubP"></b><span data-e="bubT"></span></div></div></div>
 <div class="ex-tl"><span class="ex-s ex-mute"><span data-e="rel"></span><br><span data-e="ath"></span></span><div><button data-a="kurz" data-e="kurz">4 Min.</button><button data-a="lang" data-e="lang">1 Std.</button></div></div>
 <div class="ex-own"><span class="ex-mute">Dein Bestand</span><span class="ex-num" data-e="hold"></span><span class="ex-s ex-mute" data-e="amt"></span><span class="ex-s" data-e="gain"></span></div>
 <div class="ex-pct"><button data-p="25">25 %</button><button data-p="50">50 %</button><button data-p="100">100 %</button><input type="range" min="1" max="100" step="1" data-e="range" aria-label="Anteil in Prozent"><output class="ex-num" data-e="out"></output></div>
 <div class="ex-deal"><button class="ex-btn" data-a="buy" data-e="buy"><b>Kaufen</b><span data-e="buyT"></span></button><button class="ex-btn ex-sell" data-a="sell" data-e="sell"><b>Verkaufen</b><span data-e="sellT"></span></button></div>
 <div class="ex-fee" data-e="fee"></div>
 <div class="ex-bar" data-e="bar"><i data-e="barI"></i></div><div class="ex-row"><span>Handelslimit</span><span data-e="lim"></span></div>
</section>
<section class="ex-panel ex-mine"><button class="ex-dig" data-a="dig" data-e="dig">${svg(I.pick)}<span><span data-e="digT"></span><small data-e="digY"></small></span></button>
 <div><span class="ex-s ex-mute" data-e="halt"></span><div class="ex-seg"><button data-a="auto1" data-e="auto1">Sofort verkaufen</button><button data-a="auto0" data-e="auto0">Halten</button></div></div></section>
<div class="ex-h">Währungen</div><div class="ex-list" data-e="list"></div>
<div class="ex-h" data-e="botX">Handel ohne dich</div>
<section class="ex-panel ex-bot" data-e="botB"><div class="ex-bh"><div><b data-e="botH"></b><span class="ex-mute" data-e="botT"></span></div><button class="ex-sw" role="switch" data-a="bot" data-e="botS" aria-label="Automatisch handeln"><i></i></button></div><div class="ex-dots" data-e="botD">${E.COINS.map(c => coinHtml(c, 'ex-off')).join('')}</div><div class="ex-log" data-e="log"></div></section>
<p class="ex-foot">Alle Kurse sind erfunden und haben nichts mit echten Märkten zu tun.</p>`;
    el = {}; root.querySelectorAll('[data-e]').forEach(n => el[n.dataset.e] = n);
    items = E.COINS.map((c, i) => {
      const b = document.createElement('button'); b.className = 'ex-item'; b.dataset.i = i;
      b.innerHTML = `${coinHtml(c)}<span class="ex-t"><b>${c.name}</b><span class="ex-s ex-mute"></span></span><canvas></canvas><span class="ex-p"><span class="ex-num"></span><span class="ex-s"></span></span>${LOCK}`;
      el.list.append(b); return { b, t: b.querySelector('.ex-t span'), cv: b.querySelector('canvas'), p: b.querySelector('.ex-p .ex-num'), c: b.querySelector('.ex-p .ex-s'), open: null };
    });
    mehr = document.createElement('div'); mehr.className = 'ex-q'; mehr.innerHTML = '<span class="ex-coin">?</span><span><b>???</b>Mit jedem Umzug wird die Auswahl größer</span>'; el.list.append(mehr);
    keys = []; newsKey = ''; logDirty = true;
    root.addEventListener('click', onClick);
    el.range.addEventListener('input', () => setPct(+el.range.value));
    const ch = el.chart;
    ch.addEventListener('pointerdown', e => { try { ch.setPointerCapture(e.pointerId); } catch { } scrub(e); });
    ch.addEventListener('pointermove', e => { if (e.pointerType == 'mouse' || e.buttons || scrubX != null) scrub(e); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) ch.addEventListener(t, () => { scrubX = null; el.scrub.classList.remove('ex-on'); });
    target.append(root); setPct(pct);
    if (sel < 0 || !E.coinOpen(api.s(), sel)) sel = api.s().coin;
    showCoin();
    if (window.ResizeObserver) { ro = new ResizeObserver(() => { key = ''; keys = []; update(); }); ro.observe(root); }
    document.fonts?.ready.then(() => { key = ''; if (root) update(); });
    update();
  }
  function unmount() { if (!root) return; cancelAnimationFrame(raf); clearTimeout(cheerT); ro?.disconnect(); ro = null; root.remove(); root = null; el = {}; items = []; scrubX = null; }

  function setPct(v) {
    pct = v; if (+el.range.value != v) el.range.value = v; el.range.style.setProperty('--v', (v - 1) / .99 + '%'); set(el.out, v + ' %');
    root.querySelectorAll('[data-p]').forEach(b => attr(b, 'aria-pressed', +b.dataset.p == v)); if (sel >= 0) deal(api.s(), api.d());
  }
  function showCoin() { const c = E.COINS[sel]; el.card.style.setProperty('--c', c.color); set(el.sym, c.sym); set(el.name, c.name); key = ''; scrubX = null; el.scrub.classList.remove('ex-on'); root.querySelector('.ex-cheer')?.remove(); }
  function select(i, scroll) {
    if (!(i >= 0 && i < N)) return;
    if (!root) { sel = i; return; }
    if (!E.coinOpen(api.s(), i)) { play('error'); api.toast?.('Diese Währung kommt später.', 'info'); return; }
    if (i != sel) { sel = i; showCoin(); play('tabs'); update(); }
    if (scroll) el.card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }

  // ---------- Bedienung ----------
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const s = api.s();
    if (b.dataset.i) return select(+b.dataset.i, true);
    if (b.dataset.p) { play('tabs'); return setPct(+b.dataset.p); }
    switch (b.dataset.a) {
      case 'news': if (newsVisible(s, api.d())) select(s.news.c, true); return;
      case 'buy': return buy();
      case 'sell': return sell();
      case 'kurz': case 'lang': long = b.dataset.a == 'lang'; key = ''; scrubX = null; el.scrub.classList.remove('ex-on'); play('tabs'); break;
      case 'dig': if (s.coin != sel) { api.act(() => E.setCoin(api.s(), sel)); play('coin'); } break;
      case 'auto1': case 'auto0': { const v = b.dataset.a == 'auto1'; if (s.auto != v) { api.act(() => { api.s().auto = v; }); play('tabs'); } break; }
      case 'bot': api.act(() => { api.s().autoTrade = !api.s().autoTrade; }); play('tabs'); break;
    }
    update();
  }
  function buy() {
    const s = api.s(), d = api.d(), i = sel, room = E.buyRoom(s, d, i);
    if (room < .01) { play('error'); api.toast?.(s.eur < .01 ? 'Dafür fehlt dir gerade Geld.' : 'Handelslimit erreicht. Erst verkaufen, dann neu kaufen.', 'info'); return; }
    let e = 0; api.act(() => { e = E.buyCoin(api.s(), api.d(), i, E.buyRoom(api.s(), api.d(), i) * pct / 100); });
    if (e) { play('buy'); api.toast?.(`${E.COINS[i].name} für ${eur(e)} gekauft`, 'good'); } update();
  }
  function sell() {
    const i = sel; if (!(api.s().wallet[i] > 0)) { play('error'); api.toast?.(`Du hast noch keine ${E.COINS[i].name}.`, 'info'); return; }
    let r = { e: 0, win: 0 }; api.act(() => { r = E.sellCoin(api.s(), api.d(), i, pct / 100); });
    if (r.win >= .005) { play('sell'); cheer(r); }
    else if (r.win > -.005) { play('coin'); api.toast?.(`Verkauft für ${eur(r.e)}`, 'info'); }
    else { play('loss'); api.toast?.(`Verkauft für ${eur(r.e)}, ${eur(-r.win)} Verlust`, 'info'); }
    update();
  }
  function cheer({ e, win }) { // Gewinn: Zahl zählt hoch, Münzen fliegen
    cancelAnimationFrame(raf); clearTimeout(cheerT); root.querySelector('.ex-cheer')?.remove();
    const x = document.createElement('div'), c = E.COINS[sel], rate = win / Math.max(e - win, 1e-9), n = Math.round(12 + Math.min(1, rate) * 18); x.className = 'ex-cheer';
    let h = ''; for (let k = 0; k < n; k++) { const a = Math.PI * 2 * k / n + Math.random() * .4, r = 80 + Math.random() * 80; h += `<i style="--x:${Math.cos(a) * r | 0}px;--y:${Math.sin(a) * r * .6 - 25 | 0}px;--t:${(.9 + Math.random() * .7).toFixed(2)}s${k % 3 ? '' : ';background:' + c.color}"></i>`; }
    x.innerHTML = h + `<span class="ex-w">Gewinn</span><span class="ex-num"></span><span class="ex-w">${perc(rate)}</span>`; el.chart.append(x);
    const t = x.querySelector('.ex-num'), t0 = performance.now(), T = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 850; t.style.fontSize = Math.min(44, (innerWidth - 60) / (plus(win).length * .57)).toFixed(0) + 'px';
    const f = now => { const q = Math.min(1, Math.max(0, (now - t0) / T)); t.textContent = '+' + eur(win * (1 - (1 - q) ** 3)); if (q < 1) raf = requestAnimationFrame(f); else t.classList.add('ex-hit'); }; f(t0);
    cheerT = setTimeout(() => x.remove(), 2000);
  }

  // ---------- Verlauf ----------
  function fit(cv, w, h) { const r = Math.min(3, window.devicePixelRatio || 1), W = Math.round(w * r), H = Math.round(h * r); if (cv.width != W || cv.height != H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return g; }
  const stamp = m => { const h = m.h, l = h.length; return `${l}|${h[0]}|${h[l >> 1]}|${h[l - 2]}|${m.p.toFixed(4)}|${m.a.toFixed(2)}`; };
  const entry = (s, i) => s.wallet[i] > 0 && s.paid[i] > 0 ? s.paid[i] / s.wallet[i] / E.COINS[i].base : 0; // Einstieg relativ zum Normalkurs
  function drawChart(s) {
    const w = el.chart.clientWidth, h = el.chart.clientHeight; if (!w) return false;
    const c = E.COINS[sel], m = s.market[sel], g = fit(el.cv, w, h), en = entry(s, sel), css = getComputedStyle(root), col = v => css.getPropertyValue(v).trim();
    const v = line(m), z = E.zones(s, sel); let lo = Math.min(z.lo * .95, ...v), hi = Math.max(z.hi * 1.05, ...v); if (en > lo * .5 && en < hi * 1.6) { lo = Math.min(lo, en); hi = Math.max(hi, en); }
    const pad = (hi - lo) * .07; lo -= pad; hi += pad;
    const X = k => 12 + (w - 30) * k / (v.length - 1), Y = p => h - (p - lo) / (hi - lo) * h; pts = v.map((p, k) => [X(k), Y(p), p]); box = { w, h };
    const good = col('--x-good'), bad = col('--x-bad'), ink = col('--x-ink'), mute = col('--x-mute'), panel = col('--x-panel');
    // Teuer = grün (gut zum Verkaufen), günstig = blau (gut zum Kaufen)
    const cool = col('--x-cool'), y1 = Y(z.hi), y2 = Y(z.lo);
    g.globalAlpha = .13; g.fillStyle = good; g.fillRect(0, 0, w, y1); g.fillStyle = cool; g.fillRect(0, y2, w, h - y2); g.globalAlpha = 1;
    g.lineJoin = g.lineCap = 'round';
    const dash = (y, color, ds) => { g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash(ds); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.setLineDash([]); };
    g.globalAlpha = .6; dash(Y(z.avg), mute, [2, 6]); g.globalAlpha = 1; if (en) dash(Y(en), ink, [7, 5]);
    const path = () => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); };
    path(); g.lineTo(pts.at(-1)[0], h); g.lineTo(pts[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill();
    path(); g.strokeStyle = c.color; g.lineWidth = 2.5; g.stroke();
    g.font = '500 13px Rubik,system-ui,sans-serif'; g.lineWidth = 4; g.strokeStyle = panel;
    const label = (t, x, y, color, al) => { g.textAlign = al; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
    if (y1 > 18) label('teuer', 12, Math.min(y1 - 6, 17), good, 'left'); if (h - y2 > 18) label('günstig', 12, h - 7, cool, 'left');
    label('Schnitt ' + kurs(z.avg * c.base), 12, Y(z.avg) - 6, mute, 'left'); if (en) label('Dein Einstieg ' + kurs(en * c.base), w - 12, Y(en) < 24 ? Y(en) + 16 : Y(en) - 6, ink, 'right');
    const [x, y] = pts.at(-1); el.dot.style.transform = `translate(${x}px,${y}px)`; return true;
  }
  function spark(it, m, c) {
    const w = 48, h = 30, g = fit(it.cv, w, h), v = m.h.length > 1 ? m.h : [m.p, m.p], lo = Math.min(...v, m.a * .93), hi = Math.max(...v, m.a * 1.07), Y = p => h - 3 - (p - lo) / (hi - lo) * (h - 6);
    g.strokeStyle = '#c3b1c4'; g.globalAlpha = .45; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, Y(m.a)); g.lineTo(w, Y(m.a)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.strokeStyle = c.color; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); v.forEach((p, k) => g.lineTo(2 + (w - 4) * k / (v.length - 1), Y(p))); g.stroke();
  }
  function scrub(e) { scrubX = e.clientX - el.chart.getBoundingClientRect().left; drawScrub(); }
  function drawScrub() {
    if (scrubX == null || !pts.length) return; let k = Math.round((scrubX - 12) / (box.w - 30) * (pts.length - 1)); k = Math.max(0, Math.min(pts.length - 1, k)); const [x, y, p] = pts[k], ago = long ? k == pts.length - 1 ? 0 : (pts.length - 2 - k) * 30 + api.s().mk.c * STEP : (pts.length - 1 - k) * STEP;
    el.line.style.transform = `translateX(${x}px)`; el.pin.style.transform = `translate(${x}px,${y}px)`; set(el.bubP, kurs(p * E.COINS[sel].base));
    set(el.bubT, (ago ? `vor ${ago >= 60 ? (ago / 60 | 0) + ':' + String(ago % 60).padStart(2, '0') + ' Min.' : ago + ' s'}` : 'jetzt') + ', ' + perc(p / api.s().market[sel].a - 1) + ' zum Schnitt');
    el.scrub.classList.add('ex-on'); const bw = el.bub.offsetWidth; el.bub.style.transform = `translate(${Math.max(6, Math.min(box.w - bw - 6, x - bw / 2))}px,${y < 62 ? box.h - 52 : 0}px)`;
  }

  // ---------- Aktualisieren ----------
  const newsVisible = (s, d) => s.news && (s.news.hit || d.insider);
  function news(s, d) {
    const n = s.news, v = newsVisible(s, d), k = v ? `${n.c}${n.text}${n.hit}` : 'x' + (d.insider ? 1 : 0), box = root.querySelector('.ex-news');
    if (k != newsKey) {
      newsKey = k; el.newsI.innerHTML = svg(v ? n.dir > 0 ? I.up : I.down : I.news); box.classList.toggle('ex-pos', !!v && n.dir > 0); box.classList.toggle('ex-neg', !!v && n.dir < 0); box.classList.toggle('ex-tip', !!v && !n.hit);
      set(el.newsT, v ? n.text : 'Gerade ist es ruhig am Markt.');
    }
    set(el.newsH, !v ? 'Nachrichten' : n.hit ? `${E.COINS[n.c].name}: Kurs ${n.dir > 0 ? 'zieht an' : 'gibt nach'}` : `Insider-Hinweis: ${n.dir > 0 ? 'steigt' : 'fällt'} in etwa ${Math.max(1, n.in) * STEP} s`);
  }
  function deal(s, d) {
    const room = E.buyRoom(s, d, sel), has = s.wallet[sel] > 0, val = net(s, d, sel) * pct / 100, win = val - s.paid[sel] * pct / 100;
    attr(el.buy, 'aria-disabled', room < .01); set(el.buyT, room >= .01 ? 'für ' + eur(room * pct / 100) : s.eur < .01 ? 'kein Geld' : 'Limit erreicht');
    attr(el.sell, 'aria-disabled', !has); const w = has && win >= .005; if (el.sell._w !== w) el.sell.classList.toggle('ex-win', el.sell._w = w); set(el.sellT, has ? 'für ' + eur(val) : 'kein Bestand');
  }
  function bot(s, d) {
    const n = Math.min(N, d.bot), tr = E.STAFF.findIndex(x => x.id == 'trader'), T = E.STAFF[tr], l = s.staff[tr], up = E.UPS.find(u => u.eff.bot);
    set(el.botH, l ? `${T.name}, Stufe ${l} von ${E.STAFF_MAX}` : n ? up.name : T.name);
    const sicht = n > 0 || l > 0 || E.staffOpen(s, tr); el.botX.classList.toggle('ex-hide', !sicht); el.botB.classList.toggle('ex-hide', !sicht);
    let act = 0; for (let i = 0; i < n; i++) if (E.coinOpen(s, i)) act++;
    set(el.botT, !n ? `Stelle die ${T.name} ein.` : !s.autoTrade ? 'Macht gerade Pause.' : `Kauft günstig, verkauft teuer und nie mit Verlust: ${act} ${act == 1 ? 'Währung' : 'Währungen'}.`);
    const show = n > 0; if (el.botS._s !== show) { el.botS._s = show; el.botS.style.display = el.botD.style.display = show ? '' : 'none'; } attr(el.botS, 'aria-checked', !!s.autoTrade);
    if (show) [...el.botD.children].forEach((x, i) => { const off = !(i < n && E.coinOpen(s, i) && s.autoTrade); if (x._o !== off) x.classList.toggle('ex-off', x._o = off); x.classList.toggle('ex-hide', !E.coinOpen(s, i)); });
    const now = Date.now(); if (!logDirty && now - logT < 15e3) return; logDirty = false; logT = now;
    el.log.innerHTML = logs.map(x => { const m = Math.floor((now - x.t) / 6e4), c = E.COINS[x.c].name, w = x.win; return `<div><span>${c} ${x.buy ? 'gekauft' : 'verkauft'} <span class="ex-s ex-mute">${m ? `vor ${m > 59 ? Math.floor(m / 60) + ' Std.' : m + ' Min.'}` : 'gerade eben'}</span></span>${x.buy ? `<span class="ex-mute">${eur(x.buy)}</span>` : `<span class="${w >= 0 ? 'ex-up' : 'ex-down'}">${plus(w)}</span>`}</div>`; }).join('') || (show ? '<span class="ex-mute">Noch keine Geschäfte. Es wird gewartet, bis ein Kurs günstig steht.</span>' : '');
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(); if (!E.coinOpen(s, sel)) { sel = s.coin; showCoin(); }
    let depot = 0;
    items.forEach((it, i) => {
      const c = E.COINS[i], m = s.market[i], open = E.coinOpen(s, i), v = E.holdVal(s, i); depot += v;
      if (it.open !== open) { it.open = open; it.b.classList.toggle('ex-lock', !open); it.b.classList.toggle('ex-hide', !open); keys[i] = ''; tone(it.t, 0); }
      attr(it.b, 'aria-current', open && i == sel);
      if (!open) return;
      const has = s.wallet[i] > 0, win = net(s, d, i) - s.paid[i];
      set(it.t, has ? `${eur(v)}${s.paid[i] > 0 ? ' ' + perc(win / s.paid[i], 0) : ''}` : s.coin == i ? 'wird geschürft' : 'kein Bestand'); tone(it.t, has ? Math.abs(win) < .005 ? 0 : win : 0);
      const k = stamp(m); if (keys[i] !== k) { keys[i] = k; const q = change(m); set(it.p, kurs(E.price(s, i))); set(it.c, perc(q)); tone(it.c, Math.abs(q) < .0005 ? 0 : q); spark(it, m, c); }
    });
    mehr.classList.toggle('ex-hide', items.every(it => it.open)); set(el.depot, eur(depot)); set(el.trade, plus(s.tradeSum)); tone(el.trade, Math.abs(s.tradeSum) < .005 ? 0 : s.tradeSum); news(s, d);
    // gewählte Währung
    const c = E.COINS[sel], m = s.market[sel], q = change(m), has = s.wallet[sel] > 0, win = net(s, d, sel) - s.paid[sel];
    const k = stamp(m) + entry(s, sel).toPrecision(3) + sel + long;
    if (key != k) {
      set(el.price, kurs(E.price(s, sel))); const min = Math.max(1, Math.round(m.h.length * STEP / 60)); set(el.chg, `${perc(q)} in ${min} Min.`); tone(el.chg, Math.abs(q) < .0005 ? 0 : q);
      const r = m.p / m.a - 1, t = Math.abs(r) < .005 ? 'genau im Schnitt' : `${Math.abs(r * 100).toFixed(0)} % ${r < 0 ? 'unter' : 'über'} dem Schnitt`; set(el.rel, t);
      const md = E.mood(s, sel); set(el.mood, md.name); tone(el.mood, md.id == 'ruhig' ? 0 : md.dir); set(el.ath, m.p >= m.ath * .995 && m.ath > 1.05 ? 'Neues Allzeithoch!' : 'Allzeithoch ' + kurs(m.ath * c.base)); attr(el.kurz, 'aria-pressed', !long); attr(el.lang, 'aria-pressed', long);
      attr(el.chart, 'aria-label', `Kursverlauf ${c.name}, aktuell ${kurs(E.price(s, sel))}, ${t}, ${md.name}`); if (drawChart(s)) key = k; drawScrub();
    }
    set(el.hold, has ? eur(E.holdVal(s, sel)) : 'keiner'); set(el.amt, has ? `${amount(s.wallet[sel])} ${c.id}` : ''); set(el.gain, has ? `${plus(win)}${s.paid[sel] > 0 ? ` (${perc(win / s.paid[sel])})` : ''}` : ''); tone(el.gain, Math.abs(win) < .005 ? 0 : win);
    deal(s, d); set(el.fee, `Gebühr je Handel ${(d.fee * 100).toFixed(d.fee < .01 ? 2 : 1).replace('.', ',')} %${d.sell > 1.0001 ? `, Verkaufsbonus ${perc(d.sell - 1)}` : ''}`);
    const u = Math.min(1, s.paid[sel] / d.tradeCap), us = u.toFixed(3); if (el.barI._u !== us) { el.barI._u = us; el.barI.style.transform = `scaleX(${us})`; el.bar.classList.toggle('ex-full', u > .995); }
    set(el.lim, `${eur(s.paid[sel])} von ${eur(d.tradeCap)}`);
    const dig = s.coin == sel; attr(el.dig, 'aria-pressed', dig); set(el.digT, dig ? 'Wird gerade geschürft' : 'Diese Währung schürfen'); set(el.digY, `Ertrag beim jetzigen Kurs ×${E.mineRate(s, sel).toFixed(2).replace('.', ',')}`);
    set(el.halt, s.auto ? 'Geschürfte Coins' : `Geschürfte Coins, ab ${eur(d.tradeCap * E.B.holdCap)} wird der Rest sofort verkauft`);
    attr(el.auto1, 'aria-pressed', !!s.auto); attr(el.auto0, 'aria-pressed', !s.auto);
    bot(s, d);
  }
  function log(e) { if (!e || !E.COINS[e.c]) return; const o = logs[0]; logDirty = true;
    if (e.buy && o?.buy && o.c == e.c) { o.buy += e.buy; o.t = Date.now(); return; } // Käufe in Folge zusammenfassen
    logs.unshift({ c: e.c, buy: +e.buy || 0, win: +e.win || 0, t: Date.now() }); logs.length = Math.min(logs.length, 6); }

  return { mount, update, unmount, log, select };
})();
