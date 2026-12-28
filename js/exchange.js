/* Börse: Oberfläche für Kurse, Charts, Handel (Kaufen, Long/Short mit Hebel, Aufträge, Sparplan), Nachrichten und Handels-Automatik. Positionen und Kerzen rechnet Trade (mod-trade.js).
   Regeln und Zahlen kommen aus E (engine.js).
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
.ex-chart{position:relative;height:clamp(200px,29vh,300px);margin:8px -12px 0;touch-action:pan-y;cursor:crosshair}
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

.ex-coins{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 calc(var(--ex-pad,12px)*-1);padding:2px var(--ex-pad,2px);touch-action:pan-x}.ex-coins::-webkit-scrollbar{display:none}
.ex-root .ex-item{flex:none;width:auto;min-width:118px;min-height:56px;padding:7px 12px 7px 8px}.ex-root .ex-item .ex-coin{width:32px;height:32px;font-size:17px}.ex-item .ex-t b{font-size:14px}.ex-item .ex-t .ex-s{font-weight:500}
.ex-item .ex-own-dot{position:absolute;right:6px;top:6px;width:8px;height:8px;border-radius:50%;background:var(--x-gold);display:none}.ex-item{position:relative}.ex-item.ex-has .ex-own-dot{display:block}
.ex-tabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:var(--x-bg)}
.ex-root .ex-tabs button{flex:1 1 0;min-width:0;min-height:44px;padding:0 4px;border-radius:11px;text-align:center;color:var(--x-mute);font-weight:600;font-size:15px;white-space:nowrap}
.ex-root .ex-tabs button[aria-pressed=true]{background:var(--x-panel2);color:var(--x-ink)}
.ex-tabs.ex-sm{background:none;padding:0;margin-top:6px}.ex-root .ex-tabs.ex-sm button{min-height:40px;font-size:14px;font-weight:500}
.ex-tools{display:flex;gap:6px;margin-top:4px}.ex-root .ex-tools button{flex:1;min-height:40px;border-radius:11px;text-align:center;color:var(--x-mute);font-size:13.5px;font-weight:500;box-shadow:inset 0 0 0 1.5px var(--x-panel2)}.ex-root .ex-tools button[aria-pressed=true]{background:var(--x-panel2);color:var(--x-ink)}
.ex-form{display:flex;flex-direction:column;gap:12px}
.ex-lab{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px;color:var(--x-mute);margin-bottom:5px}.ex-lab b{color:var(--x-ink);font-weight:600;font-variant-numeric:tabular-nums}
.ex-pick{display:flex;gap:6px}.ex-root .ex-pick button{flex:1 1 0;min-width:0;min-height:44px;border-radius:12px;background:#4a3853;text-align:center;font-size:15px;font-weight:600;white-space:nowrap}.ex-root .ex-pct button:not([aria-pressed=true]),.ex-root .ex-pos1 button,.ex-root .ex-dig:not([aria-pressed=true]){background:#4a3853}.ex-root .ex-tabs button[aria-pressed=true],.ex-root .ex-tools button[aria-pressed=true]{background:#4a3853}.ex-root .ex-pick button[aria-pressed=true]{background:var(--x-ink);color:#1d1420}.ex-root .ex-pick button:disabled{opacity:.38}
.ex-root .ex-btn.ex-long{background:var(--x-good);color:#0f2a10;box-shadow:0 4px 0 #3d8a3e}.ex-root .ex-btn.ex-short{background:var(--x-bad);color:#360d0d;box-shadow:0 4px 0 #a03f3f}.ex-root .ex-btn[aria-disabled=true]{background:var(--x-panel2);color:var(--x-mute);box-shadow:0 4px 0 #1a111d}
.ex-hint{font-size:13.5px;color:var(--x-mute);margin:0;text-align:center}
.ex-root .ex-fold{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;color:var(--x-mute);font-size:14px;font-weight:500}.ex-fold svg{width:18px;height:18px;transition:transform .15s}.ex-fold[aria-expanded=true] svg{transform:rotate(180deg)}
.ex-fold b{color:var(--x-ink);font-weight:600}
.ex-poss{display:flex;flex-direction:column;gap:8px}
.ex-pos1{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:2px 10px;align-items:center;background:var(--x-panel);border-radius:14px;padding:8px 8px 8px 10px}
.ex-pos1 .ex-coin{width:32px;height:32px;font-size:17px}.ex-pos1>div b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ex-pos1>div span{display:block;font-size:13px;color:var(--x-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ex-pos1>.ex-w1{text-align:right}.ex-pos1>.ex-w1 b{font-family:var(--x-num);font-weight:400;font-size:17px}.ex-pos1>.ex-w1 .ex-up,.ex-pos1>.ex-w1 .ex-down{color:inherit}.ex-pos1 .ex-up{color:var(--x-good)}.ex-pos1 .ex-down{color:var(--x-bad)}
.ex-root .ex-pos1 button{min-width:44px;min-height:44px;padding:0 10px;border-radius:12px;background:var(--x-panel2);text-align:center;font-weight:600;font-size:14px}
.ex-root .ex-tr{width:100%;min-height:44px;margin-top:6px;border-radius:12px;text-align:center;font-size:14px;font-weight:500;color:var(--x-mute);box-shadow:inset 0 0 0 1.5px #4a3853}.ex-root .ex-tr[aria-pressed=true]{color:#1d1420;background:var(--x-ink)}
.ex-tag{display:inline-block;padding:0 6px;border-radius:6px;font-size:12.5px;font-weight:600;margin-right:5px}.ex-tag.ex-l{background:var(--x-good);color:#0f2a10}.ex-tag.ex-r{background:var(--x-bad);color:#360d0d}
@media (prefers-reduced-motion:reduce){.ex-root *,.ex-dot::after{animation-duration:.01s!important;transition:none!important}.ex-cheer{animation:none!important}.ex-cheer i,.ex-dot::after{display:none}}
`;
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = { up: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', down: '<path d="M3 7l6 6 4-4 8 9M15 18h6v-6"/>', news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7.5 9h6M7.5 13h6"/>', pick: '<path d="M4 20L14 10M7 5c5-2 10 1 12 7M7 5l3 1M19 12l-1-3"/>' };
  const coinHtml = (c, x = '') => `<span class="ex-coin ${x}" style="--c:${c.color}" aria-hidden="true">${c.sym}</span>`;

  let root, api, el = {}, items = [], sel = -1, pct = 50, side = 'spot', how = 'jetzt', lev = 2, dist = -5, sl = .5, tp = 0, tr = false, more = false, iv = 1, look = { kerzen: true, mittel: true, band: false, rsi: false }, chart = null, ro, key = '', keys = [], pts = [], scrubX = null, box = { w: 0, h: 0 }, raf = 0, cheerT = 0, newsKey = '', posKey = '', logDirty = true, logT = 0;
  const logs = [];

  // ---------- Zahlen ----------
  const eur = v => E.fmt(Math.abs(v) < .005 ? 0 : v) + ' €';
  const plus = v => (v >= .005 ? '+' : '') + eur(v);
  const kurs = p => (p < 1 ? p.toFixed(p < .1 ? 4 : 3).replace('.', ',') : E.fmt(p)) + ' €';
  const amount = n => n > 0 && n < .1 ? n.toFixed(Math.min(9, 2 - Math.floor(Math.log10(n)))).replace('.', ',') : E.fmt(n);
  const perc = (x, k = 1) => { const r = Math.abs(x) * 100; return (x < 0 && r >= .05 ? '−' : r >= .05 ? '+' : '') + r.toFixed(r < 10 ? k : 0).replace('.', ',') + ' %'; };
  const net = (s, d, i) => E.holdVal(s, i) * (1 - d.fee) * d.sell;    // was ein Verkauf jetzt brächte
  const change = m => m.h.length ? m.p / m.h[0] - 1 : 0;
  try { Object.assign(look, JSON.parse(localStorage.getItem('cryptominer.chart') || '{}').look); } catch { }
  const keep = () => { try { localStorage.setItem('cryptominer.chart', JSON.stringify({ look })); } catch { } };
  // Zeiträume: Dauer in Sekunden, Kerzen aus welchem Vorrat (Trade.candles), wie viele zusammengefasst
  const IV = [['5 Min.', 300, 'a', 1], ['15 Min.', 900, 'a', 2], ['1 Std.', 3600, 'b', 1], ['4 Std.', 14400, 'b', 3], ['1 Tag', 86400, 'c', 1]];
  const ago = t => t < 60 ? `${Math.round(t)} s` : t < 5400 ? `${Math.round(t / 60)} Min.` : `${(t / 3600).toFixed(t < 36000 && t % 3600 ? 1 : 0).replace('.', ',')} Std.`;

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
<div class="ex-sum"><div><span class="ex-k">Investiert</span><span class="ex-num" data-e="depot"></span></div><div><span class="ex-k">Handelsgewinn</span><span class="ex-num" data-e="trade"></span></div></div>
<div class="ex-coins" data-e="list" role="group" aria-label="Währung wählen"></div>
<section class="ex-panel" data-e="card">
 <div class="ex-head"><span class="ex-coin" data-e="sym" aria-hidden="true"></span><div class="ex-t"><b data-e="name"></b><span class="ex-s ex-mood" data-e="mood"></span></div><div class="ex-p"><span class="ex-num" data-e="price"></span><span class="ex-s" data-e="chg"></span></div></div>
 <div class="ex-chart" data-e="chart" role="img"><canvas data-e="cv"></canvas><span class="ex-dot" data-e="dot"></span><div class="ex-scrub" data-e="scrub"><span class="ex-line" data-e="line"></span><span class="ex-pin" data-e="pin"></span><div class="ex-bub" data-e="bub"><b data-e="bubP"></b><span data-e="bubT"></span></div></div></div>
 <div class="ex-tabs ex-sm" role="group" aria-label="Zeitraum">${IV.map((v, k) => `<button data-iv="${k}">${v[0]}</button>`).join('')}</div>
 <div class="ex-tools" role="group" aria-label="Darstellung"><button data-look="kerzen">Kerzen</button><button data-look="mittel">Schnitte</button><button data-look="band">Bänder</button><button data-look="rsi">RSI</button></div>
</section>
<section class="ex-panel ex-form" data-e="form">
 <div class="ex-tabs" role="group" aria-label="Handelsart"><button data-side="spot">Kaufen</button><button data-side="hebel">Hebel</button><button data-side="plan">Sparplan</button></div>
 <p class="ex-hint" data-e="hint"></p>
 <div class="ex-own" data-e="own" style="margin:0"><span class="ex-mute">Dein Bestand</span><span class="ex-num" data-e="hold"></span><span class="ex-s ex-mute" data-e="amt"></span><span class="ex-s" data-e="gain"></span></div>
 <div data-e="levB"><div class="ex-lab"><span>Hebel</span><b data-e="levT"></b></div><div class="ex-pick">${Trade.Z.lev.map(l => `<button data-lev="${l}">${l}×</button>`).join('')}</div></div>
 <div data-e="pctB"><div class="ex-lab"><span data-e="pctL"></span><b data-e="out"></b></div><div class="ex-pct" style="margin:0"><button data-p="25">25 %</button><button data-p="50">50 %</button><button data-p="100">Alles</button><input type="range" min="1" max="100" step="1" data-e="range" aria-label="Anteil in Prozent"></div></div>
 <div data-e="planB"><div class="ex-lab"><span>Kaufe jede Minute für</span><b data-e="planT"></b></div><div class="ex-pick">${Trade.Z.plans.map(v => `<button data-plan="${v}">${v ? v * 100 + ' %' : 'Aus'}</button>`).join('')}</div></div>
 <div data-e="moreB"><button class="ex-fold" data-a="more" data-e="moreF"><span data-e="moreT"></span>${svg('<path d="M6 9l6 6 6-6"/>')}</button>
  <div class="ex-form" data-e="moreC">
   <div><div class="ex-tabs" role="group" aria-label="Zeitpunkt"><button data-how="jetzt">Sofort</button><button data-how="kurs">Bei Wunschkurs</button></div></div>
   <div data-e="distB"><div class="ex-lab"><span>Auslösen bei</span><b data-e="distT"></b></div><input type="range" min="-50" max="50" step="1" data-e="dist" aria-label="Abstand zum jetzigen Kurs in Prozent" style="width:100%;margin:0"></div>
   <div data-e="slB"><div class="ex-lab"><span>Verlust stoppen bei</span><b data-e="slT"></b></div><div class="ex-pick">${[0, .1, .25, .5].map(v => `<button data-sl="${v}">${v ? '−' + v * 100 + ' %' : 'Aus'}</button>`).join('')}</div><button class="ex-tr" data-a="trail" data-e="trail">Stopp zieht bei Gewinn nach</button></div>
   <div data-e="tpB"><div class="ex-lab"><span>Gewinn mitnehmen bei</span><b data-e="tpT"></b></div><div class="ex-pick">${[0, .25, .5, 1, 2].map(v => `<button data-tp="${v}">${v ? '+' + v * 100 + ' %' : 'Aus'}</button>`).join('')}</div></div>
  </div></div>
 <div class="ex-deal" data-e="deal" style="margin:0"><button class="ex-btn" data-a="buy" data-e="buy"><b data-e="buyH"></b><span data-e="buyT"></span></button><button class="ex-btn ex-sell" data-a="sell" data-e="sell"><b data-e="sellH"></b><span data-e="sellT"></span></button></div>
 <div data-e="limB"><div class="ex-bar" data-e="bar" style="margin-top:0"><i data-e="barI"></i></div><div class="ex-row"><span>Handelslimit</span><span data-e="lim"></span></div><div class="ex-fee" data-e="fee" style="margin-top:4px"></div></div>
</section>
<div class="ex-poss" data-e="poss"></div>
<button class="ex-news" data-a="news"><span data-e="newsI" style="display:contents"></span><span><b data-e="newsH"></b><span data-e="newsT"></span></span></button>
<section class="ex-panel ex-mine"><button class="ex-dig" data-a="dig" data-e="dig">${svg(I.pick)}<span><span data-e="digT"></span><small data-e="digY"></small></span></button>
 <div><span class="ex-s ex-mute" data-e="halt"></span><div class="ex-seg"><button data-a="auto1" data-e="auto1">Sofort verkaufen</button><button data-a="auto0" data-e="auto0">Halten</button></div></div></section>
<div class="ex-h" data-e="botX">Trading-Bot</div>
<section class="ex-panel ex-bot" data-e="botB"><div class="ex-bh"><div><b data-e="botH"></b><span class="ex-mute" data-e="botT"></span></div><button class="ex-sw" role="switch" data-a="bot" data-e="botS" aria-label="Automatisch handeln"><i></i></button></div><div class="ex-own" data-e="botS1" style="margin:0"><span class="ex-mute">Verdient gerade</span><span class="ex-num" data-e="botR"></span><span class="ex-s ex-mute" data-e="botN"></span><span class="ex-s ex-mute" data-e="botG"></span></div>
 <div data-e="bigB"><div class="ex-lab" style="margin:4px 0 2px"><b>Größere Trades</b><b data-e="bigV"></b></div><p class="ex-hint" style="text-align:left;margin-bottom:8px" data-e="bigT"></p><div class="ex-pick"><button data-pay=".05">+5 %</button><button data-pay=".1">+10 %</button><button data-pay=".25">+25 %</button><button data-a="out" data-e="out2" style="flex:1.7 1 0">Auszahlen</button></div></div><div class="ex-log" data-e="log"></div></section>
<div class="ex-h" data-e="histX">Letzte Geschäfte mit Hebel</div><section class="ex-panel ex-log" data-e="hist"></section>
<p class="ex-foot">Alle Kurse sind erfunden und haben nichts mit echten Märkten zu tun.</p>`;
    el = {}; root.querySelectorAll('[data-e]').forEach(n => el[n.dataset.e] = n);
    items = E.COINS.map((c, i) => {
      const b = document.createElement('button'); b.className = 'ex-item'; b.dataset.i = i;
      b.innerHTML = `${coinHtml(c)}<span class="ex-t"><b>${c.id}</b><span class="ex-s"></span></span><i class="ex-own-dot"></i>`; b.setAttribute('aria-label', c.name);
      el.list.append(b); return { b, c: b.querySelector('.ex-t span'), open: null };
    });
    keys = []; newsKey = posKey = ''; logDirty = true;
    root.addEventListener('click', onClick);
    el.range.addEventListener('input', () => setPct(+el.range.value)); el.dist.addEventListener('input', () => { dist = +el.dist.value || 1; key = ''; update(); });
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
    pct = v; if (+el.range.value != v) el.range.value = v; el.range.style.setProperty('--v', (v - 1) / .99 + '%');
    root.querySelectorAll('[data-p]').forEach(b => attr(b, 'aria-pressed', +b.dataset.p == v)); if (sel >= 0 && root) deal(api.s(), api.d());
  }
  function showCoin() { const c = E.COINS[sel]; items[sel]?.b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); el.card.style.setProperty('--c', c.color); set(el.sym, c.sym); set(el.name, c.name); key = ''; scrubX = null; el.scrub.classList.remove('ex-on'); root.querySelector('.ex-cheer')?.remove(); }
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
    if (b.dataset.i) return select(+b.dataset.i);
    const q = b.dataset; let hit = true;
    if (q.iv) { iv = +q.iv; key = ''; scrubX = null; el.scrub.classList.remove('ex-on'); } else if (q.look) { look[q.look] = !look[q.look]; keep(); key = ''; } else if (q.side) side = q.side; else if (q.how) { how = q.how; key = ''; } else if (q.lev) { lev = +q.lev; } else if (q.sl) sl = +q.sl; else if (q.tp) tp = +q.tp;
    else if (q.plan) api.act(s => Trade.setPlan(s, sel, +q.plan)); else if (q.pay) { let e = 0; api.act((s, d) => { e = Bot.pay(s, d, s.eur * +q.pay); }); if (e) api.toast?.(`Der Bot handelt jetzt mit ${eur(e)} mehr`, 'good'); else { play('error'); api.toast?.('Mehr Budget nimmt der Bot gerade nicht.', 'info'); return; } } else if (q.close) return closePos(+q.close); else if (q.cancel) api.act(s => Trade.cancel(s, +q.cancel)); else hit = false;
    if (hit) { play('tabs'); key = ''; return update(); }
    if (b.dataset.p) { play('tabs'); return setPct(+b.dataset.p); }
    switch (b.dataset.a) {
      case 'news': if (newsVisible(s, api.d())) select(s.news.c, true); return;
      case 'buy': return side == 'hebel' ? lever(1) : waits() ? order('buy') : buy();
      case 'sell': return side == 'hebel' ? lever(-1) : waits() ? order('sell') : sell();
      case 'more': more = !more; key = ''; play('tabs'); break;
      case 'trail': tr = !tr; if (tr && !sl) sl = .5; play('tabs'); break;
      case 'dig': if (s.coin != sel) { api.act(() => E.setCoin(api.s(), sel)); play('coin'); } break;
      case 'auto1': case 'auto0': { const v = b.dataset.a == 'auto1'; if (s.auto != v) { api.act(() => { api.s().auto = v; }); play('tabs'); } break; }
      case 'out': { let e = 0; api.act((s, d) => { e = Bot.withdraw(s, d); }); if (e >= .01) { play('coin'); api.toast?.(`${eur(e)} ausgezahlt`, 'good'); } logDirty = true; break; }
      case 'bot': api.act(() => { api.s().autoTrade = !api.s().autoTrade; }); play('tabs'); break;
    }
    update();
  }
  const waits = () => more && how == 'kurs', target = s => s.market[sel].p * (1 + dist / 100); // Auftrag statt Sofortkauf
  const levNow = s => Math.min(lev, Trade.maxLev(s));
  function order(k) {
    const c = E.COINS[sel], s = api.s(); let o = null; api.act(s => { o = Trade.order(s, { c: sel, k, at: target(s), f: pct / 100, lev: levNow(s), sl, tp, tr }); });
    if (!o) { play('error'); api.toast?.(s.x.trade.ord.length >= Trade.Z.maxOrd ? 'Mehr als 8 Aufträge gehen nicht.' : 'Wähle einen Kurs mit etwas Abstand.', 'info'); return; }
    play('coin'); api.toast?.(`Auftrag steht: ${c.name} bei ${kurs(o.at * c.base)}`, 'good'); update();
  }
  function lever(dir) {
    if (waits()) return order(dir > 0 ? 'long' : 'short'); const s = api.s(), l = levNow(s); let p = null;
    api.act((s, d) => { p = Trade.open(s, d, { c: sel, dir, lev: l, e: Trade.room(s, d, sel, l) * pct / 100, sl, tp, tr }); });
    if (!p) { play('error'); api.toast?.(s.x.trade.pos.length >= Trade.Z.maxPos ? 'Mehr als 8 Positionen gehen nicht.' : s.eur < 1 ? 'Dafür fehlt dir gerade Geld.' : 'Handelslimit erreicht. Erst etwas schließen oder verkaufen.', 'info'); return; }
    play('buy'); api.toast?.(`${dir > 0 ? 'Long' : 'Short'} ${E.COINS[sel].name} mit ${l}× Hebel`, 'good', `Einsatz ${eur(p.m)}`); key = ''; update();
  }
  function closePos(id) { let r = null; api.act((s, d) => { r = Trade.close(s, d, id); }); if (r) done(r); update(); }
  function done(r) { if (r.win >= .005) { play('sell'); if (r.c == sel && root) cheer({ e: r.e, win: r.win, base: r.m }); else api.toast?.(`${E.COINS[r.c].name}: ${plus(r.win)}`, 'good'); } else { play('loss'); api.toast?.(`${E.COINS[r.c].name} geschlossen, ${eur(-r.win)} Verlust`, 'info'); } key = ''; }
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
  function cheer({ e, win, base }) { // Gewinn: Zahl zählt hoch, Münzen fliegen
    cancelAnimationFrame(raf); clearTimeout(cheerT); root.querySelector('.ex-cheer')?.remove();
    const x = document.createElement('div'), c = E.COINS[sel], rate = win / Math.max(base || e - win, 1e-9), n = Math.round(12 + Math.min(1, rate) * 18); x.className = 'ex-cheer';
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
  const mean = (v, n) => { let q = 0; return v.map((x, i) => { q += x; if (i >= n) q -= v[i - n]; return i >= n - 1 ? q / n : null; }); };
  function bands(v, n = 14) { return v.map((_, i) => { if (i < n - 1) return null; const w = v.slice(i - n + 1, i + 1), a = w.reduce((x, y) => x + y) / n, d = Math.sqrt(w.reduce((x, y) => x + (y - a) ** 2, 0) / n); return [a - 2 * d, a + 2 * d]; }); }
  function rsi(v, n = 14) { let u = 0, d = 0; return v.map((x, i) => { if (!i) return null; const q = x - v[i - 1]; if (i <= n) { u += Math.max(0, q) / n; d += Math.max(0, -q) / n; } else { u = (u * (n - 1) + Math.max(0, q)) / n; d = (d * (n - 1) + Math.max(0, -q)) / n; } return i < n ? null : d ? 100 - 100 / (1 + u / d) : u ? 100 : 50; }); }
  const nice = q => { const e = 10 ** Math.floor(Math.log10(q)), f = q / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; };
  function drawChart(s) {
    const w = el.chart.clientWidth, H = el.chart.clientHeight; if (!w) return false;
    const c = E.COINS[sel], m = s.market[sel], g = fit(el.cv, w, H), css = getComputedStyle(root), col = v => css.getPropertyValue(v).trim(), [, dur, tier, group] = IV[iv];
    const all = Trade.candles(s, sel, tier, group), k = all.filter(q => q.ago + q.len / 2 < dur); if (!k.length) k.push({ o: m.p, h: m.p, l: m.p, c: m.p, ago: 0, len: 10 });
    const good = col('--x-good'), bad = col('--x-bad'), ink = col('--x-ink'), mute = col('--x-mute'), panel = col('--x-panel'), cool = col('--x-cool'), gold = col('--x-gold');
    const span = Math.min(dur, Math.max(dur / 4, k[0].ago + k[0].len)), R = look.rsi ? 52 : 0, h = H - R - 20, L = 8, W = w - L - 58, X = t => L + W * (1 - t / span); // rechts Platz für die Preise, unten für die Zeit
    // Linie: der feinste Verlauf, den es für den Zeitraum gibt
    const fine = iv == 0 && m.h.length > 1 ? m.h.map((p, j) => [(m.h.length - 1 - j) * STEP, p]) : k.map(q => [q.ago, q.c]); if (iv) fine.unshift([k[0].ago + k[0].len, k[0].o]);
    const cl = all.map(q => q.c), off = all.length - k.length, m1 = mean(cl, 7).slice(off), m2 = mean(cl, 25).slice(off), bb = look.band ? bands(cl).slice(off) : [];
    let lo = Math.min(...k.map(q => q.l)), hi = Math.max(...k.map(q => q.h)); for (const b of bb) if (b) { lo = Math.min(lo, b[0]); hi = Math.max(hi, b[1]); }
    // Marken: Einstieg, offene Positionen, Aufträge. Sie weiten die Skala nur, wenn sie in der Nähe liegen
    const en = entry(s, sel), marks = []; if (en) marks.push([en, 'Bestand', ink]); for (const p of s.x.trade.pos) if (p.c == sel) { marks.push([p.en, p.dir > 0 ? 'Long' : 'Short', p.dir > 0 ? good : bad]); if (p.sl) marks.push([p.sl, 'Stopp', bad]); if (p.tp) marks.push([p.tp, 'Ziel', good]); }
    for (const o of s.x.trade.ord) if (o.c == sel) marks.push([o.at, 'Auftrag', gold]); if (side != 'plan' && waits()) marks.push([target(s), 'Wunschkurs', gold]);
    const r0 = hi - lo || hi * .05; for (const [p] of marks) if (p > lo - r0 * .6 && p < hi + r0 * .6) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    if (hi - lo < hi * .04) { const z = (hi * .04 - hi + lo) / 2; lo -= z; hi += z; } const pad = (hi - lo) * .08; lo = Math.max(0, lo - pad); hi += pad;
    const Y = p => 6 + (h - 6) * (1 - (p - lo) / (hi - lo)); box = { w, h: H }; chart = { k, X, Y, h };
    g.font = '500 11.5px Rubik,system-ui,sans-serif'; g.lineJoin = g.lineCap = 'round'; g.textBaseline = 'middle';
    // Gitter mit Preisen und Zeiten
    const st = nice((hi - lo) * c.base / 4); g.textAlign = 'left'; for (let v = Math.ceil(lo * c.base / st) * st; v <= hi * c.base; v += st) { const y = Y(v / c.base); if (y < 8 || y > h - 4) continue; g.strokeStyle = mute; g.globalAlpha = .16; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(L + W + 4, y); g.stroke(); g.globalAlpha = 1; g.fillStyle = mute; g.fillText(axis(v, st), L + W + 8, y); }
    const ts = [60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600].find(t => span / t <= 4.5) || 21600; g.textAlign = 'center'; for (let t = ts; t < span * .97; t += ts) { const x = X(t); if (x < 26) break; g.strokeStyle = mute; g.globalAlpha = .1; g.beginPath(); g.moveTo(x, 4); g.lineTo(x, H - 20); g.stroke(); g.globalAlpha = 1; g.fillStyle = mute; g.fillText('−' + ago(t), x, H - 9); } g.fillStyle = mute; g.fillText('jetzt', X(0) - 4, H - 9);
    g.save(); g.beginPath(); g.rect(0, 0, L + W + 5, h + 2); g.clip();
    const path = (v, f) => { let on = 0; g.beginPath(); v.forEach((p, j) => { if (p == null) return; const x = f(j); on++ ? g.lineTo(x, Y(p)) : g.moveTo(x, Y(p)); }); }, mid = j => X(k[j].ago + k[j].len / 2);
    if (look.band) { const b = bb.map((q, j) => [q, j]).filter(q => q[0]); if (b.length > 1) { g.beginPath(); b.forEach(([q, j], n) => n ? g.lineTo(mid(j), Y(q[1])) : g.moveTo(mid(j), Y(q[1]))); [...b].reverse().forEach(([q, j]) => g.lineTo(mid(j), Y(q[0]))); g.closePath(); g.fillStyle = cool; g.globalAlpha = .12; g.fill(); g.globalAlpha = .45; g.strokeStyle = cool; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; } }
    if (look.kerzen) for (const q of k) { const x1 = X(q.ago + q.len), x2 = X(q.ago), x = (x1 + x2) / 2, b = Math.max(1.5, Math.min(14, (x2 - x1) * .7)), up = q.c >= q.o; g.fillStyle = up ? good : bad; g.fillRect(x - .6, Y(q.h), 1.2, Math.max(1, Y(q.l) - Y(q.h))); const y = Y(Math.max(q.o, q.c)); g.fillRect(x - b / 2, y, b, Math.max(1.5, Y(Math.min(q.o, q.c)) - y)); }
    else { path(fine.map(q => q[1]), j => X(fine[j][0])); g.strokeStyle = c.color; g.lineWidth = 2.4; g.stroke(); g.lineTo(X(0), h); g.lineTo(X(fine[0][0]), h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill(); }
    if (look.mittel) for (const [v, color] of [[m1, gold], [m2, '#c58bff']]) { path(v, mid); g.strokeStyle = color; g.lineWidth = 1.6; g.stroke(); }
    // Beschriftete Linien
    const used = []; for (const [p, t, color] of marks) { const y = Y(p); if (y < 2 || y > h) continue; g.strokeStyle = color; g.lineWidth = 1.3; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(L + W + 4, y); g.stroke(); g.setLineDash([]); let ty = y < 18 ? y + 9 : y - 8; while (used.some(u => Math.abs(u - ty) < 12)) ty += 13; used.push(ty); g.textAlign = 'left'; g.lineWidth = 3.5; g.strokeStyle = panel; g.strokeText(t, 8, ty); g.fillStyle = color; g.fillText(t, 8, ty); }
    g.restore();
    // jetziger Kurs als Schild rechts
    const y = Math.max(9, Math.min(h - 2, Y(m.p))), up = k[k.length - 1].c >= k[k.length - 1].o; g.strokeStyle = up ? good : bad; g.globalAlpha = .6; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, y); g.lineTo(L + W + 4, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.fillStyle = up ? good : bad; g.beginPath(); g.roundRect ? g.roundRect(L + W + 4, y - 9, 53, 18, 5) : g.rect(L + W + 4, y - 9, 53, 18); g.fill(); g.fillStyle = '#1d1420'; g.textAlign = 'left'; g.font = '600 11.5px Rubik,system-ui,sans-serif'; g.fillText(axis(m.p * c.base, st / 10), L + W + 8, y + .5);
    if (R) { const a = H - 20 - R + 8, b = R - 10, y2 = v => a + b * (1 - v / 100), v = rsi(cl).slice(off); g.fillStyle = mute; g.globalAlpha = .1; g.fillRect(0, y2(70), L + W + 4, y2(30) - y2(70)); g.globalAlpha = 1; g.beginPath(); let on = 0; v.forEach((q, j) => { if (q != null) on++ ? g.lineTo(mid(j), y2(q)) : g.moveTo(mid(j), y2(q)); }); g.strokeStyle = cool; g.lineWidth = 1.6; g.stroke(); const z = v[v.length - 1]; g.font = '500 11.5px Rubik,system-ui,sans-serif'; g.fillStyle = mute; g.fillText(z == null ? 'RSI' : 'RSI ' + Math.round(z), L + W + 8, a + b / 2); }
    pts = look.kerzen ? k.map((q, j) => [mid(j), Y(q.c), q.c, q]) : fine.map(([t, p]) => [X(t), Y(p), p, null, t]);
    el.dot.style.transform = `translate(${X(0)}px,${Y(m.p)}px)`; el.dot.style.display = look.kerzen ? 'none' : ''; return true;
  }
  // Preise an der Achse: so kurz wie möglich, aber ausgeschrieben
  const axis = (v, st) => v >= 100 ? E.fmt(v) : v.toFixed(Math.min(5, Math.max(0, Math.ceil(-Math.log10(st) - .01)))).replace('.', ',');
  function scrub(e) { scrubX = e.clientX - el.chart.getBoundingClientRect().left; drawScrub(); }
  function drawScrub() {
    if (scrubX == null || !pts.length) return; let k = 0; pts.forEach((p, j) => { if (Math.abs(p[0] - scrubX) < Math.abs(pts[k][0] - scrubX)) k = j; }); const [x, y, p, q, t] = pts[k], b = E.COINS[sel].base;
    el.line.style.transform = `translateX(${x}px)`; el.pin.style.transform = `translate(${x}px,${y}px)`; set(el.bubP, kurs(p * b));
    const a = q ? q.ago : t; set(el.bubT, q ? `${a ? 'vor ' + ago(a) : 'jetzt'}, hoch ${kurs(q.h * b)}, tief ${kurs(q.l * b)}` : a ? 'vor ' + ago(a) : 'jetzt');
    el.scrub.classList.add('ex-on'); const bw = el.bub.offsetWidth; el.bub.style.transform = `translate(${Math.max(6, Math.min(box.w - bw - 6, x - bw / 2))}px,${y < 62 ? box.h - 72 : 0}px)`;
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
  const press = (a, v) => root.querySelectorAll(`[data-${a}]`).forEach(b => attr(b, 'aria-pressed', b.dataset[a] == String(v)));
  const vis = (n, v) => { v = !!v; if (n._v !== v) n.classList.toggle('ex-hide', !(n._v = v)); };
  const HINT = { spot: 'Günstig kaufen, teuer verkaufen.', hebel: 'Long gewinnt, wenn der Kurs steigt. Short gewinnt, wenn er fällt.', plan: 'Kauft in kleinen Schritten von allein nach.' };
  function deal(s, d) {
    const w = waits(), lv = side == 'hebel', c = E.COINS[sel], room = E.buyRoom(s, d, sel), has = s.wallet[sel] > 0, val = net(s, d, sel) * pct / 100, win = val - s.paid[sel] * pct / 100, max = Trade.maxLev(s), l = levNow(s);
    press('side', side); set(el.hint, HINT[side]); for (const [n, v] of [['own', !lv], ['levB', lv], ['pctB', side != 'plan'], ['planB', side == 'plan'], ['moreB', side != 'plan'], ['moreC', more], ['distB', how == 'kurs'], ['slB', lv], ['tpB', lv], ['deal', side != 'plan']]) vis(el[n], v);
    attr(el.moreF, 'aria-expanded', more); press('how', how); set(el.moreT, more ? 'Weniger Einstellungen' : lv ? `Absichern: ${sl ? `Stopp −${sl * 100} %` : 'kein Stopp'}${tp ? `, Ziel +${tp * 100} %` : ''}` : 'Auftrag bei Wunschkurs');
    if (+el.dist.value != dist) el.dist.value = dist; el.dist.style.setProperty('--v', dist + 50 + '%'); set(el.distT, `${kurs(target(s) * c.base)} (${dist > 0 ? '+' : '−'}${Math.abs(dist)} %)`);
    if (side == 'plan') { const v = s.x.trade.plan[sel] || 0; press('plan', v); set(el.planT, v ? `gerade ${eur(Math.min(s.eur * v, room))}` : 'aus'); return; }
    if (lv) {
      const e = Trade.room(s, d, sel, l) * pct / 100, no = !w && (e < .01 || s.x.trade.pos.length >= Trade.Z.maxPos); press('lev', l); root.querySelectorAll('[data-lev]').forEach(b => { const x = +b.dataset.lev > max; if (b.disabled !== x) b.disabled = x; });
      set(el.levT, max < 10 ? 'mehr nach dem Umzug' : `${l}× Gewinn und Verlust`); set(el.pctL, 'Dein Einsatz'); set(el.out, w ? pct + ' %' : `${eur(e)}`);
      press('sl', sl); attr(el.trail, 'aria-pressed', tr); press('tp', tp); set(el.slT, sl ? eur(e * sl) + ' Verlust' : `erst bei −${Trade.Z.liq * 100} %`); set(el.tpT, tp ? eur(e * tp) + ' Gewinn' : 'von Hand');
      attr(el.buy, 'aria-disabled', no); attr(el.sell, 'aria-disabled', no); el.buy.classList.add('ex-long'); el.sell.classList.add('ex-short'); el.sell.classList.remove('ex-win'); el.sell._w = null;
      set(el.buyH, 'Long'); set(el.sellH, 'Short'); const t = w ? 'bei ' + kurs(target(s) * c.base) : no ? s.eur < 1 ? 'kein Geld' : 'Limit erreicht' : null; set(el.buyT, t || 'Kurs steigt'); set(el.sellT, t || 'Kurs fällt'); return;
    }
    set(el.pctL, 'Menge'); set(el.out, pct + ' %'); el.buy.classList.remove('ex-long'); el.sell.classList.remove('ex-short'); set(el.buyH, 'Kaufen'); set(el.sellH, 'Verkaufen');
    if (w) { const t = 'bei ' + kurs(target(s) * c.base); attr(el.buy, 'aria-disabled', false); attr(el.sell, 'aria-disabled', false); set(el.buyT, t); set(el.sellT, t); return; }
    attr(el.buy, 'aria-disabled', room < .01); set(el.buyT, room >= .01 ? 'für ' + eur(room * pct / 100) : s.eur < .01 ? 'kein Geld' : 'Limit erreicht');
    attr(el.sell, 'aria-disabled', !has); const wi = has && win >= .005; if (el.sell._w !== wi) el.sell.classList.toggle('ex-win', el.sell._w = wi); set(el.sellT, has ? 'für ' + eur(val) : 'kein Bestand');
  }
  const KIND = { buy: 'Kaufen', sell: 'Verkaufen', long: 'Long', short: 'Short' }, WHY = { hand: '', sl: 'Stopp', tp: 'Ziel erreicht', trail: 'Nachgezogen', liq: 'Zwangsschluss' };
  function positions(s, d) { // offene Positionen und Aufträge aller Währungen
    const x = s.x.trade, k = [...x.pos.map(p => p.id), 'o', ...x.ord.map(o => o.id), 'l', x.st.n].join();
    if (k != posKey) {
      posKey = k; vis(el.poss, x.pos.length + x.ord.length);
      el.poss.innerHTML = x.pos.map(p => { const c = E.COINS[p.c]; return `<div class="ex-pos1">${coinHtml(c)}<div><b><span class="ex-tag ${p.dir > 0 ? 'ex-l' : 'ex-r'}" style="display:inline-block">${p.dir > 0 ? 'Long' : 'Short'} ${p.lev}×</span>${c.id}</b><span data-n="${p.id}"></span></div><div class="ex-w1"><b data-w="${p.id}"></b><span data-r="${p.id}"></span></div><button data-close="${p.id}">Schließen</button></div>`; }).join('')
        + x.ord.map(o => { const c = E.COINS[o.c]; return `<div class="ex-pos1">${coinHtml(c)}<div><b>${KIND[o.k]} ${c.id}${o.lev > 1 && (o.k == 'long' || o.k == 'short') ? ` ${o.lev}×` : ''}</b><span>Wartet auf ${kurs(o.at * c.base)}</span></div><div class="ex-w1"><span>${Math.round(o.f * 100)} %</span></div><button data-cancel="${o.id}" aria-label="Auftrag löschen">Löschen</button></div>`; }).join('');
      vis(el.histX, x.log.length); vis(el.hist, x.log.length); el.hist.innerHTML = x.log.slice(0, 6).map(l => `<div><span>${l.dir > 0 ? 'Long' : 'Short'} ${l.lev}× ${E.COINS[l.c].id} <span class="ex-s ex-mute">${WHY[l.why] || ''}</span></span><span class="${l.win >= 0 ? 'ex-up' : 'ex-down'}">${plus(l.win)}</span></div>`).join('');
      el.poss._n = Object.fromEntries(x.pos.map(p => [p.id, ['n', 'w', 'r'].map(a => el.poss.querySelector(`[data-${a}="${p.id}"]`))]));
    }
    for (const p of x.pos) { const [n, w, r] = el.poss._n[p.id], q = Trade.net(s, d, p) - p.m - p.fee; set(n, `${eur(p.m)}, Schluss bei ${kurs((p.sl || Trade.liqAt(p)) * E.COINS[p.c].base)}`); set(w, plus(q)); tone(w, q); set(r, perc(q / p.m, 0)); }
  }
  function bot(s, d) { // der Bot handelt getrennt vom eigenen Depot
    const n = d.bot, T = E.STAFF[Bot.T], l = s.staff[Bot.T], x = s.x.bot, sicht = n > 0 || E.staffOpen(s, Bot.T); vis(el.botX, sicht); vis(el.botB, sicht); if (!sicht) return;
    set(el.botH, 'Blitzhandel'); set(el.botT, !n ? `Stelle die ${T.name} ein.` : s.autoTrade ? `${l ? `${T.name} Stufe ${l}. ` : ''}Viele kleine Trades, deine Coins bleiben unberührt.` : 'Macht gerade Pause.');
    vis(el.botS, n); vis(el.botS1, n); attr(el.botS, 'aria-checked', !!s.autoTrade); set(el.botR, plus(d.botE) + '/s'); tone(el.botR, d.botE); set(el.botN, `${E.fmt(x.n)} Trades`); set(el.botG, `insgesamt ${plus(x.got)}`);
    const big = Bot.canBig(s), b = Bot.total(s); vis(el.bigB, n && (big || l || b)); set(el.bigV, b >= 1 ? eur(b) : big ? 'Aus' : `Ab Stufe ${Bot.Z.big}`);
    set(el.bigT, !big ? 'Später kann der Bot mit eigenem Budget auch länger handeln, wenn du willst.' : b >= 1 ? `${x.pos.length ? 'Offen: ' + x.pos.map(p => `${p.dir > 0 ? 'Long' : 'Short'} ${E.COINS[p.c].id}`).join(', ') : 'Wartet auf einen guten Kurs'}. Ergebnis bisher ${plus(x.win)}. Gewinne gehen auf dein Konto.` : 'Gib dem Bot ein eigenes Budget von deinem Geld. Verlieren kann er höchstens das.');
    root.querySelectorAll('[data-pay]').forEach(q => { if (q.disabled !== !big) q.disabled = !big; }); if (el.out2.disabled !== !(b > 0)) el.out2.disabled = !(b > 0);
    const now = Date.now(); if (!logDirty && now - logT < 15e3) return; logDirty = false; logT = now;
    el.log.innerHTML = logs.map(x => { const m = Math.floor((now - x.t) / 6e4), w = x.win; return `<div><span>${x.dir > 0 ? 'Long' : 'Short'} ${E.COINS[x.c].name} <span class="ex-s ex-mute">${m ? `vor ${m > 59 ? Math.floor(m / 60) + ' Std.' : m + ' Min.'}` : 'gerade eben'}</span></span><span class="${w >= 0 ? 'ex-up' : 'ex-down'}">${plus(w)}</span></div>`; }).join('');
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(); if (!E.coinOpen(s, sel)) { sel = s.coin; showCoin(); }
    let depot = 0; const cs = IV[iv];
    items.forEach((it, i) => {
      const open = E.coinOpen(s, i), v = E.holdVal(s, i); depot += v; if (it.open !== open) { it.open = open; it.b.classList.toggle('ex-hide', !open); } if (!open) return;
      attr(it.b, 'aria-current', i == sel); const q = change(s.market[i]); set(it.c, perc(q)); tone(it.c, Math.abs(q) < .0005 ? 0 : q); it.b.classList.toggle('ex-has', s.wallet[i] > 0 || s.x.trade.pos.some(p => p.c == i));
    });
    for (const p of s.x.trade.pos) depot += Trade.net(s, d, p);
    set(el.depot, eur(depot)); set(el.trade, plus(s.tradeSum)); tone(el.trade, Math.abs(s.tradeSum) < .005 ? 0 : s.tradeSum); news(s, d);
    // gewählte Währung
    const c = E.COINS[sel], m = s.market[sel], has = s.wallet[sel] > 0, win = net(s, d, sel) - s.paid[sel];
    const k = [stamp(m), entry(s, sel).toPrecision(3), sel, iv, s.x.trade.n, s.x.trade.ord.length, s.x.trade.pos.map(p => p.id + ':' + p.sl.toPrecision(4))].join();
    if (key != k) {
      const kz = Trade.candles(s, sel, cs[2], cs[3]).filter(q => q.ago + q.len / 2 < cs[1]), q = kz.length ? m.p / kz[0].o - 1 : 0, gone = kz.length ? kz[0].ago + kz[0].len : 0;
      set(el.price, kurs(E.price(s, sel))); set(el.chg, `${perc(q)} in ${ago(Math.min(cs[1], Math.max(10, gone)))}`); tone(el.chg, Math.abs(q) < .0005 ? 0 : q);
      const r = m.p / m.a - 1, zo = E.zone(s, sel), md = E.mood(s, sel), t = m.p >= m.ath * .995 && m.ath > 1.05 ? 'Allzeithoch' : zo ? `${zo < 0 ? 'Günstig' : 'Teuer'}, ${Math.abs(r * 100).toFixed(0)} % ${r < 0 ? 'unter' : 'über'} Schnitt` : md.name; set(el.mood, t); tone(el.mood, zo ? -zo : md.id == 'ruhig' ? 0 : md.dir);
      press('iv', iv); root.querySelectorAll('[data-look]').forEach(b => attr(b, 'aria-pressed', !!look[b.dataset.look]));
      attr(el.chart, 'aria-label', `Kursverlauf ${c.name}, aktuell ${kurs(E.price(s, sel))}, ${t}`); if (drawChart(s)) key = k; drawScrub();
    }
    set(el.hold, has ? eur(E.holdVal(s, sel)) : 'keiner'); set(el.amt, has ? `${amount(s.wallet[sel])} ${c.id}` : ''); set(el.gain, has ? `${plus(win)}${s.paid[sel] > 0 ? ` (${perc(win / s.paid[sel])})` : ''}` : ''); tone(el.gain, Math.abs(win) < .005 ? 0 : win);
    deal(s, d); positions(s, d); const fe = side == 'hebel' ? Trade.feeOf(d) : d.fee; set(el.fee, `Gebühr ${(fe * 100).toFixed(fe < .01 ? 2 : 1).replace('.', ',')} %${side == 'hebel' ? ' auf Einsatz mal Hebel' : d.sell > 1.0001 ? `, Verkaufsbonus ${perc(d.sell - 1)}` : ''}`);
    const u = Math.min(1, (s.paid[sel] + Trade.bound(s, sel)) / d.tradeCap), us = u.toFixed(3); if (el.barI._u !== us) { el.barI._u = us; el.barI.style.transform = `scaleX(${us})`; el.bar.classList.toggle('ex-full', u > .995); }
    set(el.lim, `${eur(s.paid[sel] + Trade.bound(s, sel))} von ${eur(d.tradeCap)}`);
    const dig = s.coin == sel; attr(el.dig, 'aria-pressed', dig); set(el.digT, dig ? 'Wird gerade geschürft' : 'Diese Währung schürfen'); set(el.digY, `Ertrag beim jetzigen Kurs ×${E.mineRate(s, sel).toFixed(2).replace('.', ',')}`);
    set(el.halt, s.auto ? 'Geschürfte Coins' : `Geschürfte Coins, ab ${eur(d.tradeCap * E.B.holdCap)} wird der Rest sofort verkauft`);
    attr(el.auto1, 'aria-pressed', !!s.auto); attr(el.auto0, 'aria-pressed', !s.auto);
    bot(s, d);
  }
  function log(e) { if (!e || !E.COINS[e.c] || e.sell == null) return; logDirty = true; logs.unshift({ c: e.c, dir: e.dir, win: +e.win || 0, t: Date.now() }); logs.length = Math.min(logs.length, 6); }

  return { mount, update, unmount, log, select };
})();
