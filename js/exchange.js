/* Börse: Oberfläche für Kurse, Charts, Orderbuch, Handel (Spot, Futures), Nachrichten und Handels-Automatik. Positionen, Orders und Kerzen rechnet Trade (mod-trade.js).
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
.ex-sum .ex-konto{display:none;flex:1 0 100%;align-items:baseline;justify-content:space-between;gap:12px}body.gross .ex-sum .ex-konto{display:flex}.ex-sum .ex-konto .ex-num{font-size:clamp(18px,5.6vw,22px);color:var(--x-gold)}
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
.ex-news span span{font-size:15px;display:block;white-space:pre-line}
.ex-coin{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--c);color:#1d1420;font:700 21px/1 system-ui,sans-serif;box-shadow:inset 0 0 0 3px rgba(255,255,255,.3),0 3px 0 rgba(0,0,0,.35)}
.ex-head{display:flex;gap:10px;align-items:center}
.ex-head .ex-t{flex:1;min-width:0}
.ex-head .ex-t b{display:block;font:400 20px/1.15 var(--x-num);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ex-head .ex-p{text-align:right}
.ex-head .ex-p .ex-num{font-size:23px;line-height:1.15;display:block;white-space:nowrap}
.ex-s{font-size:13px;white-space:nowrap}
.ex-chart{position:relative;height:clamp(202px,calc(30vh + 22px),342px);margin:8px -12px 0;touch-action:pan-y;-webkit-touch-callout:none;cursor:grab}.ex-chart.ex-fest{cursor:crosshair}.ex-chart.ex-zieh{cursor:grabbing}
.ex-chart canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ex-dot{position:absolute;left:-6px;top:-6px;width:12px;height:12px;border-radius:50%;background:var(--live,var(--c));border:2px solid var(--x-panel);pointer-events:none}
.ex-dot::after{content:"";position:absolute;inset:-2px;border-radius:50%;background:var(--live,var(--c));animation:ex-ping 1.5s ease-out both}.ex-dot.ex-b::after{animation-name:ex-ping2}@keyframes ex-ping{0%{transform:scale(1);opacity:.85}100%{transform:scale(4.2);opacity:0}}@keyframes ex-ping2{0%{transform:scale(1);opacity:.85}100%{transform:scale(4.2);opacity:0}}
@keyframes ex-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(3.2);opacity:0}}
.ex-scrub{position:absolute;inset:0;pointer-events:none;visibility:hidden}
.ex-scrub.ex-on{visibility:visible}
.ex-line{position:absolute;top:0;bottom:0;left:-1px;width:2px;background:var(--x-ink);opacity:.55}
.ex-pin{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:var(--x-ink);border:3px solid var(--x-panel)}
.ex-bub{position:absolute;top:2px;left:0;background:var(--x-ink);color:#1d1420;border-radius:10px;padding:4px 10px;font-size:13px;white-space:nowrap;text-align:center}
.ex-bub b{display:block;font:400 17px/1.15 var(--x-num)}.ex-bub span{display:block}.ex-bub span:empty,html:not(.pc) .ex-bub [data-e=bubO]{display:none}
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
.ex-root .ex-pct button{flex:1 1 0;min-width:0;height:44px;border-radius:12px;background:var(--x-panel2);text-align:center;font-family:var(--x-num);font-size:16px}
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
.ex-tabs.ex-sm{background:none;padding:0;margin-top:6px}.ex-root .ex-tabs.ex-sm button{min-height:40px;font-size:14px;font-weight:500}.ex-tabs.ex-sm{gap:2px}@media (max-width:480px){.ex-root .ex-tabs.ex-sm [aria-label="Gesamter Verlauf"]{flex:0 0 auto;padding:0 4px}.ex-root .ex-tabs.ex-sm [data-ivk]{font-size:13px}}.ex-root .ex-tabs.ex-sm [data-iv],.ex-root .ex-tabs.ex-sm [data-ivk]{padding:0}
.ex-tip2{flex:1.3 1 0;min-width:0;align-self:center;text-align:center;font-size:13px;line-height:1.2;color:var(--x-mute)}.ex-root .ex-tabs.ex-sm .ex-jetzt{flex:1.3 1 0;background:var(--x-gold);color:#2a1c05;font-weight:600}
html:not(.pc) .ex-head .ex-t .ex-s:last-child{display:block;margin-top:2px}.ex-head.ex-lang{flex-wrap:wrap}.ex-head.ex-lang .ex-p{flex:1 0 100%;display:flex;align-items:baseline;justify-content:space-between}
.ex-form{display:flex;flex-direction:column;gap:12px}
.ex-lab{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px;color:var(--x-mute);margin-bottom:5px}.ex-lab b{color:var(--x-ink);font-weight:600;font-variant-numeric:tabular-nums}
.ex-pick{display:flex;gap:6px}.ex-root .ex-pick button{flex:1 1 0;min-width:0;min-height:44px;border-radius:12px;background:#4a3853;text-align:center;font-size:15px;font-weight:600;white-space:nowrap}.ex-root .ex-pct button:not([aria-pressed=true]),.ex-root .ex-pos1 button,.ex-root .ex-dig:not([aria-pressed=true]){background:#4a3853}.ex-root .ex-tabs button[aria-pressed=true]{background:#4a3853}.ex-root .ex-pick button[aria-pressed=true]{background:var(--x-ink);color:#1d1420}.ex-root .ex-pick button:disabled{opacity:.38}
.ex-root .ex-btn.ex-long{background:var(--x-good);color:#0f2a10;box-shadow:0 4px 0 #3d8a3e}.ex-root .ex-btn.ex-short{background:var(--x-bad);color:#360d0d;box-shadow:0 4px 0 #a03f3f}.ex-root .ex-btn[aria-disabled=true]{background:var(--x-panel2);color:var(--x-mute);box-shadow:0 4px 0 #1a111d}
.ex-hint{font-size:13.5px;color:var(--x-mute);margin:0;text-align:center}
.ex-root .ex-fold{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;color:var(--x-mute);font-size:14px;font-weight:500}.ex-fold svg{width:18px;height:18px;transition:transform .15s}.ex-fold[aria-expanded=true] svg{transform:rotate(180deg)}
.ex-fold b{color:var(--x-ink);font-weight:600}.ex-root .ex-mehr{padding:0 12px;border-radius:12px;box-shadow:inset 0 0 0 1.5px #4a3853;color:var(--x-ink);font-size:15px;gap:10px;text-align:left}.ex-mehr>span{min-width:0}.ex-mehr svg{flex:none}.ex-mehr b{display:block;font-size:13px;line-height:1.3;color:var(--x-gold);padding-bottom:6px;white-space:pre-line}.ex-mehr b:empty{display:none}.ex-mehr:not([aria-expanded=true]):has(b:not(:empty))>span{padding-top:6px}
.ex-poss{display:flex;flex-direction:column;gap:8px}
.ex-pos1{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:2px 10px;align-items:center;background:var(--x-panel);border-radius:14px;padding:8px 8px 8px 10px}
.ex-pos1 .ex-coin{width:32px;height:32px;font-size:17px}.ex-pos1>div b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ex-pos1>div span{display:block;font-size:13px;color:var(--x-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ex-pos1>.ex-w1{text-align:right}.ex-pos1>.ex-w1 b{font-family:var(--x-num);font-weight:400;font-size:17px}.ex-pos1>.ex-w1 .ex-up,.ex-pos1>.ex-w1 .ex-down{color:inherit}.ex-pos1 .ex-up{color:var(--x-good)}.ex-pos1 .ex-down{color:var(--x-bad)}
.ex-root .ex-pos1 button{min-width:44px;min-height:44px;padding:0 10px;border-radius:12px;background:#4a3853;text-align:center;font-weight:600;font-size:14px}
.ex-kl{grid-column:1/-1;display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:3px 12px;margin:6px 0 0;padding:8px 2px 2px;border-top:1px solid #4a3853;font-size:13.5px;color:var(--x-mute);font-variant-numeric:tabular-nums}.ex-kl>:nth-child(even){text-align:right}.ex-kl b{color:var(--x-hot);font:400 17px/1.2 var(--x-num);white-space:nowrap}
.ex-ko{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.ex-ko>div{background:var(--x-bg);border-radius:12px;padding:8px 10px;box-shadow:inset 3px 0 0 var(--x-hot)}.ex-ko span,.ex-ko small{display:block;font-size:13px;color:var(--x-mute)}.ex-ko b{display:block;font:400 18px/1.25 var(--x-num);color:var(--x-hot);white-space:nowrap}
.ex-root .ex-tr{width:100%;min-height:44px;margin-top:6px;border-radius:12px;text-align:center;font-size:14px;font-weight:500;color:var(--x-mute);box-shadow:inset 0 0 0 1.5px #4a3853}.ex-root .ex-tr[aria-pressed=true]{color:#1d1420;background:var(--x-ink)}
.ex-wish{display:flex;align-items:center;gap:8px}.ex-root .ex-wish input{flex:1;min-width:0;width:0;height:48px;font-size:18px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}.ex-root .ex-wish button{min-height:44px;padding:0 14px;border-radius:12px;background:#4a3853}
.ex-kl{grid-template-columns:auto auto}.ex-kl [data-s]{white-space:normal}.ex-root .ex-ed{grid-column:1/-1;margin-top:6px;font-weight:500;color:var(--x-mute)}.ex-edit{grid-column:1/-1;margin:6px 0 4px}.ex-auto{padding:10px 12px;border-radius:14px;background:var(--x-bg)}.ex-auto .ex-sw:not([aria-checked=true]) i{background:#4a3853}
.ex-tag{display:inline-block;padding:0 6px;border-radius:6px;font-size:12.5px;font-weight:600;margin-right:5px}.ex-tag.ex-l{background:var(--x-good);color:#0f2a10}.ex-tag.ex-r{background:var(--x-bad);color:#360d0d}
.ex-24{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:0 10px;margin-top:10px;font-size:13px;color:var(--x-mute)}.ex-24 b{display:block;color:var(--x-ink);font-weight:600;white-space:nowrap}.ex-24>:last-child{text-align:right}
.ex-root .ex-wish .ex-st{flex:none;width:44px;padding:0;text-align:center;font:400 22px/1 var(--x-num)}.ex-lev{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center}.ex-root .ex-lev button{height:44px;border-radius:12px;background:#4a3853;text-align:center;font:400 22px/1 var(--x-num)}.ex-root .ex-lev input[type=range]{margin:0;width:100%}.ex-levz{display:flex;justify-content:space-between;padding:0 60px;font-size:12.5px;color:var(--x-mute)}
.ex-lab .ex-gross{font:400 22px/1.1 var(--x-num);color:var(--x-gold)}.ex-iso{padding:1px 8px;border-radius:8px;background:#4a3853;color:var(--x-ink);font-size:12.5px;font-weight:600}
.ex-kv{display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:4px 12px;font-size:13.5px;color:var(--x-mute)}.ex-kv>:nth-child(even){text-align:right;color:var(--x-ink);font-weight:500;font-variant-numeric:tabular-nums}
.ex-warn{padding:9px 12px;border-radius:12px;background:#4b3a1f;font-size:13.5px;color:var(--x-ink)}
.ex-book{display:grid;grid-template-columns:1fr 1fr;gap:0 10px;font-size:12.5px;font-variant-numeric:tabular-nums}.ex-book>div>div{position:relative;display:flex;justify-content:space-between;gap:6px;padding:3px 6px;overflow:hidden}.ex-book i{position:absolute;top:1px;bottom:1px;right:0;width:100%;transform-origin:100% 50%;opacity:.16;background:var(--x-good)}.ex-book .ex-ask i{background:var(--x-bad);transform-origin:0 50%}.ex-book span{position:relative;white-space:nowrap}.ex-book .ex-h2{color:var(--x-mute)}
.ex-root .ex-act{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.ex-root .ex-pos1 .ex-act button{min-width:0;padding:0 4px;font-size:13.5px}
.ex-tag.ex-x{background:#4a3853;color:var(--x-ink)}.ex-kl b.ex-n{color:var(--x-ink);font:500 13.5px/1.35 Rubik,system-ui,sans-serif}
@media (prefers-reduced-motion:reduce){.ex-root *,.ex-dot::after{animation-duration:.01s!important;transition:none!important}.ex-cheer{animation:none!important}.ex-cheer i,.ex-dot::after{display:none}}
`;
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = { up: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', down: '<path d="M3 7l6 6 4-4 8 9M15 18h6v-6"/>', news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7.5 9h6M7.5 13h6"/>', pick: '<path d="M4 20L14 10M7 5c5-2 10 1 12 7M7 5l3 1M19 12l-1-3"/>' };
  const coinHtml = (c, x = '') => `<span class="ex-coin ${x}" style="--c:${c.color}" aria-hidden="true">${c.sym}</span>`;

  let root, api, el = {}, items = [], sel = -1, pct = 50, side = 'spot', px = 0, hoch = false, amt = 0, lev = 1, buchAuf = false, mehrAuf = false, buchKey = '', want = { c: -1, sl: 0, tp: 0, tr: 0, on: 0 }, edit = 0, art = 'linie', iv = 2, ivK = 2, ro, key = '', keys = [], pts = [], scrubX = null, bis = null, zug = null, zeigT = 0, rz = 0, rs = 0, box = { w: 0, h: 0 }, raf = 0, cheerT = 0, newsKey = '', posKey = '', logDirty = true, logT = 0;
  const logs = []; try { if (localStorage.getItem('cryptominer.chart') == 'kerzen') art = 'kerzen'; buchAuf = localStorage.getItem('cryptominer.buch') == '1'; mehrAuf = localStorage.getItem('cryptominer.mehr') == '1'; lev = +localStorage.getItem('cryptominer.hebel') || 1; } catch { }

  // ---------- Zahlen ----------
  const eur = v => E.fmt(Math.abs(v) < .005 ? 0 : v) + ' €';
  const plus = v => (v >= .005 ? '+' : '') + eur(v);
  const kurs = E.kurs;
  const kurz = n => n >= 1e9 ? `${E.fmt(+(n / 1e9).toFixed(1))} Mrd.` : n >= 1e6 ? `${E.fmt(+(n / 1e6).toFixed(1))} Mio.` : amount(n); // Menge im schmalen Orderbuch
  const amount = n => n > 0 && n < .1 ? n.toFixed(Math.min(9, 2 - Math.floor(Math.log10(n)))).replace('.', ',') : n >= 1e15 ? E.fmt(n / 1e12) + ' Bio.' : E.fmt(n);
  const perc = (x, k = 1) => { const r = Math.abs(x) * 100, n = .5 / 10 ** (r < 10 ? k : 0); return (x < 0 && r >= n ? '−' : r >= n ? '+' : '') + r.toFixed(r < 10 ? k : 0).replace('.', ',') + ' %'; };
  const net = (s, d, i, e = E.holdVal(s, i)) => e * (1 - Trade.slip(d, i, e)) * (1 - d.fee); // was ein Verkauf für e Euro jetzt brächte
  const gross = v => v >= 1e9 ? `${E.fmt(+(v / 1e9).toFixed(2))} Mrd. €` : v >= 1e6 ? `${E.fmt(+(v / 1e6).toFixed(1))} Mio. €` : eur(v), uhrz = ms => { const m = Math.max(0, Math.floor(ms / 6e4)); return m >= 1440 ? `${Math.floor(m / 1440)} T ${Math.floor(m % 1440 / 60)} Std.` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, 0)} Std.`; };
  const change = (s, i, dur = 86400) => { const w = dur / STEP, von = s.x.trade.n - w, t = Object.keys(Trade.LEN).find(t => w / Trade.LEN[t] <= 800) || 'f'; return s.market[i].p / Trade.reihe(s, i, t, 1, von, von + 1)[0].o - 1; }; // Veränderung in dur Sekunden, ohne Angabe in 24 Stunden
  // Linie: Der Knopf wählt den gezeigten Zeitraum. [Name, Dauer in Sekunden, Reihe (Trade.reihe), wie viele zusammengefasst, Vorlesetext]
  const IV = [['1m', 60, 's', 1, '1 Minute'], ['5m', 300, 's', 1, '5 Minuten'], ['15m', 900, 'a', 2, '15 Minuten'], ['1h', 3600, 'b', 1, '1 Stunde'], ['4h', 14400, 'b', 3, '4 Stunden'], ['1T', 86400, 'c', 1, '1 Tag'], ['1W', 604800, 'd', 1, '1 Woche'], ['1M', 2592e3, 'e', 1, '1 Monat'], ['1J', 31536e3, 'f', 1, '1 Jahr'], ['Alles', 0, '', 0, 'Gesamter Verlauf']], ALL = 9;
  // Kerzen: wie an der Börse wählt der Knopf die Dauer einer Kerze, zu sehen sind immer KN Stück. [Name, Dauer, Reihe für Hoch und Tief, Text]. Der Kurs ändert sich alle 2 s, darum ist 10 s die kürzeste
  const IK = [['10s', 10, 's', '10 Sekunden'], ['30s', 30, 's', '30 Sekunden'], ['1m', 60, 's', '1 Minute'], ['5m', 300, 'a', '5 Minuten'], ['15m', 900, 'a', '15 Minuten'], ['1h', 3600, 'b', '1 Stunde'], ['4h', 14400, 'b', '4 Stunden'], ['1T', 86400, 'c', '1 Tag'], ['1W', 604800, 'd', '1 Woche'], ['1M', 2592e3, 'e', '1 Monat'], ['Alles', 0, '', 'Gesamter Verlauf']], KN = 40, TAG1 = 7, WOCHE = 8, MONAT1 = 9, ALLK = 10;
  const kerzen = () => art == 'kerzen', alles = () => kerzen() ? ivK == ALLK : iv == ALL;
  // Uhrzeit eines Schritts (x.n = jetzt). T0 bleibt zwischen zwei Schritten stehen, sonst zittert die Zeitachse. Für Kerzen je Dauer eigen und nur um ganze Kerzen (höchstens 1 min) nachgestellt, sonst würden sich fertige Kerzen nachträglich ändern
  let T0 = 0, TK = {}; const basis = s => {
    const t = Date.now() - s.x.trade.n * STEP * 1e3; if (!kerzen()) { if (Math.abs(t - T0) > 3e3) T0 = Math.round(t / 1e3) * 1e3; return T0; }
    const v = Math.min(60, IK[ivK][1]) * 1e3; if (TK[ivK] == null) TK[ivK] = Math.round(t / 2e3) * 2e3; else if (Math.abs(t - TK[ivK]) > v * .6) TK[ivK] += Math.round((t - TK[ivK]) / v) * v; return TK[ivK]; };
  const uhr = (s, q) => basis(s) + q * STEP * 1e3, schritt = (s, ms) => (ms - basis(s)) / 1e3 / STEP;
  // Kerzen beginnen zu runden Zeiten des Geräts: volle Minute, Mitternacht, Montag, Monatserster. nummer = welche Kerze zu dieser Zeit, grenze = ihr Anfang in ms
  const zone0 = new Date().getTimezoneOffset() * 6e4, nummer = ms => { const d = new Date(ms); return ivK < TAG1 ? Math.floor((ms - zone0) / IK[ivK][1] / 1e3) : ivK == TAG1 ? tagNr(d) : ivK == WOCHE ? Math.floor((tagNr(d) + 3) / 7) : d.getFullYear() * 12 + d.getMonth(); };
  const grenze = j => { if (ivK < TAG1) return j * IK[ivK][1] * 1e3 + zone0; if (ivK == MONAT1) return +new Date(Math.floor(j / 12), j % 12, 1); const d = new Date((ivK == WOCHE ? j * 7 - 3 : j) * 864e5); return +new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  // Sichtbarer Ausschnitt in Schritten: von l bis r. `bis` = rechter Rand, wenn zurückgeblättert ist, sonst null (läuft mit). Bei Kerzen endet er am Ende der laufenden, damit immer gleich viele zu sehen sind
  function fenster(s, live) {
    const n = s.x.trade.n, j = kerzen() ? nummer(uhr(s, n - 1)) + 1 : 0, ende = kerzen() ? schritt(s, grenze(j)) : n, span = kerzen() ? ende - schritt(s, grenze(j - KN)) : IV[iv][1] / STEP;
    if (bis != null) { bis = Math.max(bis, span + n - (Date.now() - Date.parse(E.COINS[sel].born)) / 1e3 / STEP); if (bis >= ende) bis = null; }
    const r = live ? ende : bis ?? ende; return { n, span, l: r - span, r };
  }
  // Kerzen im Ausschnitt F: { o, h, l, c, a, b (Schritte), von, bis (ms) }
  function kerzenIn(s, F) {
    const t = IK[ivK][2], len = Trade.LEN[t], p = s.market[sel].p, r = []; for (let j = nummer(uhr(s, F.l) + 1); ; j++) {
      const von = grenze(j), bis = grenze(j + 1), a = schritt(s, von), b = schritt(s, bis); if (a >= F.r - .01 || a >= F.n) return r;
      const q = { ...(Trade.buendel(s, sel, t, Math.round(a / len), Math.round(b / len)) || { o: p, h: p, l: p, c: p }), a, b, von, bis }; if (b >= F.n) { q.c = p; q.h = Math.max(q.h, p); q.l = Math.min(q.l, p); } r.push(q); }
  }
  // Schnitt des gezeigten Ausschnitts l bis r in Schritten, nach Dauer gewichtet, in der Gesamtansicht über alles. Nur Anzeige: Preisalarm, Bot und Ertrag rechnen weiter mit E.avg
  const mitteln = (k, l, r) => { let g = 0, a = 0; for (const q of k) { const d = Math.min(r, q.b) - Math.max(l, q.a); if (d > 0) { a += (q.o + q.c) / 2 * d; g += d; } } return a / g; };
  function schnitt(s, l, r) { if (alles()) return mitteln(gesamt(s), -Infinity, 0); r = Math.min(r, s.x.trade.n); const t = Object.keys(Trade.LEN).find(t => (r - l) / Trade.LEN[t] <= 600) || 'f'; return mitteln(Trade.reihe(s, sel, t, 1, l, r), l, r); }
  const gesamt = s => Trade.all(s, sel).map(q => ({ ...q, a: -q.ago - q.len, b: -q.ago })); // Zeiten in Sekunden vor jetzt
  // Gesamter Verlauf als Kerzen aus je MK Monaten, höchstens KN + 5 Stück, die laufende reicht bis zu ihrem Ende
  let MK = 6; function kerzenAlle(s) {
    const t = Date.now(), nr = ms => { const d = new Date(ms); return d.getFullYear() * 12 + d.getMonth(); }, k = gesamt(s), r = []; MK = [1, 2, 3, 6].find(v => (nr(t) - nr(t + k[0].a * 1e3)) / v < KN + 4) || 12;
    for (const q of k) { const j = Math.floor(nr(t + (q.a + q.b) * 500) / MK), l = r[r.length - 1]; if (l && l.j == j) { l.h = Math.max(l.h, q.h); l.l = Math.min(l.l, q.l); l.c = q.c; } else r.push({ j, o: q.o, h: q.h, l: q.l, c: q.c, von: +new Date(Math.floor(j * MK / 12), j * MK % 12, 1), bis: +new Date(Math.floor((j + 1) * MK / 12), (j + 1) * MK % 12, 1) }); } return r;
  }
  // Linie über die Schlusskurse: [Schritt, Kurs]. Wo eine Kerze höher oder tiefer reicht als ihre Nachbarn, geht sie bis dorthin: gleiche Hochs und Tiefs wie bei den Kerzen, aber kein Gezappel
  const linie = k => { const r = [[k[0].a, k[0].o]], top = (q, a, b) => [a, b].every(n => !n || q.h >= n.h), low = (q, a, b) => [a, b].every(n => !n || q.l <= n.l); k.forEach((q, j) => { const a = k[j - 1], b = k[j + 1], e = []; if (top(q, a, b) && q.h > Math.max(q.o, q.c)) e.push(q.h); if (low(q, a, b) && q.l < Math.min(q.o, q.c)) e.push(q.l); if (e.length > 1 && q.c > q.o) e.reverse(); e.forEach((p, n) => r.push([q.a + (q.b - q.a) * (n + 1) / (e.length + 1), p])); r.push([q.b, q.c]); }); return r; };
  const MON = ['Jan.', 'Feb.', 'März', 'April', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'], datum = (t, tag) => { const d = new Date(t); return `${tag ? d.getUTCDate() + '. ' : ''}${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  // Datum und Uhrzeit in der Zeitzone des Geräts
  const zwei = v => String(v).padStart(2, '0'), tagNr = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), zeit = (d, sek) => `${zwei(d.getHours())}:${zwei(d.getMinutes())}${sek ? ':' + zwei(d.getSeconds()) : ''}`, tag = (d, jahr = d.getFullYear() != new Date().getFullYear()) => `${d.getDate()}. ${MON[d.getMonth()]}${jahr ? ' ' + d.getFullYear() : ''}`;
  const wann = (t, sek) => { const d = new Date(t), v = tagNr(new Date()) - tagNr(d); return `${v == 0 ? 'Heute' : v == 1 ? 'Gestern' : tag(d)}, ${zeit(d, sek)} Uhr`; };
  const ago = t => t < 60 ? `${Math.round(t)} s` : t < 5400 ? `${Math.round(t / 60)} Min.` : t >= 172800 ? `${Math.round(t / 86400)} Tagen` : `${(t / 3600).toFixed(t < 36000 && t % 3600 ? 1 : 0).replace('.', ',')} Std.`;

  // ---------- Nur geänderte Werte schreiben ----------
  const set = (n, t) => { if (n._t !== t) n.textContent = n._t = t; };
  const attr = (n, a, v) => { v = String(v); if (n.getAttribute(a) !== v) n.setAttribute(a, v); };
  const tone = (n, v) => { const c = v > 0 ? 1 : v < 0 ? -1 : 0; if (n._c !== c) { n._c = c; n.classList.toggle('ex-up', c > 0); n.classList.toggle('ex-down', c < 0); } };
  const play = n => { try { api.sfx?.play(n); } catch { } };

  // Kurs eintippen: Komma oder Punkt, Tausenderpunkte erlaubt. Leer = aus (0), Unsinn = NaN
  const lies = t => { t = t.replace(/[€%\s]/g, ''); if (!t) return 0; t = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t; return /^\d*\.?\d+\.?$|^\d+\.$/.test(t) ? +t : NaN; };
  const feld = p => !p ? '' : kurs(p).slice(0, -2);
  const zieher = (id = '') => `<div><div class="ex-lab"><span>Trailing-Stop, Callback</span><b data-${id ? 'f' : 'e'}="${id ? id + ':' : ''}trT"></b></div><div class="ex-wish"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="Abstand" data-wtr="${id}" aria-label="Trailing-Stop, Callback-Rate: Abstand zum besten Kurs in Prozent"><span>%</span><button data-wx="tr:${id}" aria-label="Trailing-Stop ausschalten">Aus</button></div></div>
   <div data-${id ? 'f' : 'e'}="${id ? id + ':' : ''}onB"><div class="ex-lab"><span>Aktivierungspreis</span><b data-${id ? 'f' : 'e'}="${id ? id + ':' : ''}onT"></b></div><div class="ex-wish"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="sofort" data-won="${id}" aria-label="Aktivierungspreis des Trailing-Stops in Euro"><span>€</span><button data-wx="on:${id}" aria-label="Trailing-Stop sofort aktivieren">Sofort</button></div></div>`;
  const wunsch = (a, t, id = '') => `<div><div class="ex-lab"><span>${t}</span><b data-${id ? 'f' : 'e'}="${id ? id + ':' : ''}${a}T"></b></div><div class="ex-wish"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="Kurs" data-w${a}="${id}" aria-label="${t}, Kurs in Euro"><span>€</span><button data-wx="${a}:${id}" aria-label="${t} ausschalten">Aus</button></div></div>`;
  // ---------- Aufbau ----------
  function mount(target, a) {
    unmount(); api = a;
    if (!document.getElementById('ex-style')) { const st = document.createElement('style'); st.id = 'ex-style'; st.textContent = CSS; document.head.append(st); }
    root = document.createElement('div'); root.className = 'ex-root';
    root.innerHTML = `
<div class="ex-sum"><div class="ex-konto"><span class="ex-k">Konto</span><span class="ex-num" data-e="konto"></span></div><div><span class="ex-k">Investiert</span><span class="ex-num" data-e="depot"></span></div><div><span class="ex-k">Handelsgewinn</span><span class="ex-num" data-e="trade"></span></div></div>
<div class="ex-coins" data-e="list" role="group" aria-label="Währung wählen, mit Veränderung in 24 Stunden" title="Veränderung in 24 Stunden"></div>
<section class="ex-panel" data-e="card">
 <div class="ex-head" data-e="head"><span class="ex-coin" data-e="sym" aria-hidden="true"></span><div class="ex-t"><b data-e="name"></b><span class="ex-s ex-mood" data-e="mood"></span><span class="ex-s ex-mute" data-e="vola"></span></div><div class="ex-p"><span class="ex-num" data-e="price"></span><span class="ex-s" data-e="chg"></span></div></div>
 <div class="ex-chart" data-e="chart" role="img"><canvas data-e="cv"></canvas><span class="ex-dot" data-e="dot"></span><div class="ex-scrub" data-e="scrub"><span class="ex-line" data-e="line"></span><span class="ex-pin" data-e="pin"></span><div class="ex-bub" data-e="bub"><b data-e="bubP"></b><span data-e="bubT"></span><span data-e="bubO"></span><span data-e="bubH"></span></div></div></div>
 <div class="ex-tabs ex-sm" role="group" aria-label="Zeitraum" data-e="ivL">${IV.map((v, k) => `<button data-iv="${k}" aria-label="${v[4]}">${v[0]}</button>`).join('')}</div>
 <div class="ex-tabs ex-sm ex-hide" role="group" aria-label="Dauer einer Kerze" data-e="ivB">${IK.map((v, k) => `<button data-ivk="${k}" aria-label="${v[3]}">${v[0]}</button>`).join('')}</div>
 <div class="ex-tabs ex-sm" role="group" aria-label="Darstellung"><button data-art="linie">Linie</button><button data-art="kerzen">Kerzen</button><span class="ex-tip2" data-e="tipp">Ziehen zeigt früher</span><button class="ex-jetzt ex-hide" data-a="jetzt" data-e="jetzt">Zu jetzt</button></div>
 <button class="ex-fold" data-a="buch" data-e="buchF" style="margin-top:6px"><span>Orderbuch und 24-Stunden-Werte</span>${svg('<path d="M6 9l6 6 6-6"/>')}</button><div data-e="buchB"><div class="ex-24"><span>24h-Hoch<b data-e="hi24"></b></span><span>24h-Tief<b data-e="lo24"></b></span><span>24h-Volumen<b data-e="vol24"></b></span></div><div class="ex-row" style="margin:10px 0 4px"><span>Spread</span><span data-e="spread"></span></div><div class="ex-book" data-e="buch"></div></div>
</section>
<section class="ex-panel ex-form" data-e="form">
 <div class="ex-tabs" role="group" aria-label="Handelsart"><button data-side="spot">Spot</button><button data-side="ls">Futures</button></div>
 <p class="ex-hint" data-e="hint">Long: Kurs steigt. Short: Kurs fällt.</p>
 <div class="ex-own" data-e="own" style="margin:0"><span class="ex-mute">Dein Bestand</span><span class="ex-num" data-e="hold"></span><span class="ex-s ex-mute" data-e="amt"></span><span class="ex-s" data-e="gain"></span></div>
 <div data-e="levB"><div class="ex-lab"><span>Hebel <span class="ex-iso">Isoliert</span></span><b class="ex-gross" data-e="levT"></b></div><div class="ex-lev"><button data-lev="-1" aria-label="Kleinerer Hebel">−</button><input type="range" min="0" max="10" step="1" data-e="lev" aria-label="Hebel"><button data-lev="1" aria-label="Größerer Hebel">+</button></div><div class="ex-levz"><span>1×</span><span data-e="levM"></span></div></div>
 <div data-e="pctB"><div class="ex-lab"><span data-e="pctL"></span><b data-e="out"></b></div><div class="ex-wish" style="margin-bottom:8px"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="Betrag" data-amt="" aria-label="Betrag in Euro"><span>€</span></div><div class="ex-pct" style="margin:0"><button data-p="25">25 %</button><button data-p="50">50 %</button><button data-p="75">75 %</button><button data-p="100">Max.</button></div></div>
 <div class="ex-warn" data-e="amtW"></div>
 <button class="ex-fold ex-mehr" data-a="mehr" data-e="mehrF"><span>Erweitert<b data-e="mehrT"></b></span>${svg('<path d="M6 9l6 6 6-6"/>')}</button>
 <div class="ex-form" data-e="mehrB">
 <div><div class="ex-lab"><span>Preis</span><b data-e="distT"></b></div><div class="ex-wish"><button class="ex-st" data-px1="-1" aria-label="Niedrigerer Preis">−</button><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="Sofort" data-px="" aria-label="Preis der Order in Euro, leer heißt sofort zum Marktpreis"><span>€</span><button class="ex-st" data-px1="1" aria-label="Höherer Preis">+</button><button data-a="pxweg" data-e="pxW">Sofort</button></div><p class="ex-hint" style="text-align:left;margin-top:6px" data-e="pxI"></p></div>
 <div class="ex-form ex-auto" data-e="autoB">${wunsch('sl', 'Stop-Loss bei')}${wunsch('tp', 'Take-Profit bei')}
  <div class="ex-form" data-e="trB">${zieher()}<p class="ex-hint" data-e="trI"></p></div>
  <p class="ex-hint" data-e="autoT"></p></div>
 <div class="ex-form" data-e="futB"><div class="ex-kv"><span>Größe</span><span data-e="fN"></span><span>Gebühr</span><span data-e="fF"></span><span>Finanzierungsrate</span><span data-e="fR"></span></div>
  <div class="ex-ko" style="margin:0"><div><span>Liq.-Preis Long</span><b data-e="koL"></b><small data-e="koLp"></small></div><div><span>Liq.-Preis Short</span><b data-e="koS"></b><small data-e="koSp"></small></div></div></div>
 <div class="ex-bh ex-auto" data-e="riskB"><div><b>Erhöhtes Positionslimit</b><span class="ex-mute" data-e="riskT"></span></div><button class="ex-sw" role="switch" data-a="risk" data-e="riskS" aria-label="Erhöhtes Positionslimit"><i></i></button></div>
 <div data-e="limB"><div data-e="limX"><div class="ex-bar" data-e="bar" style="margin-top:0"><i data-e="barI"></i></div><div class="ex-row"><span>Positionslimit</span><span data-e="lim"></span></div></div><div class="ex-fee" data-e="fee" style="margin-top:4px"></div></div>
 </div>
 <div class="ex-deal" data-e="deal" style="margin:0"><button class="ex-btn" data-a="buy" data-e="buy"><b data-e="buyH"></b><span data-e="buyT"></span></button><button class="ex-btn ex-sell" data-a="sell" data-e="sell"><b data-e="sellH"></b><span data-e="sellT"></span></button></div>
</section>
<div class="ex-poss" data-e="poss"></div>
<button class="ex-news" data-a="news"><span data-e="newsI" style="display:contents"></span><span><b data-e="newsH"></b><span data-e="newsT"></span></span></button>
<section class="ex-panel ex-mine" data-e="mine"><button class="ex-dig" data-a="dig" data-e="dig">${svg(I.pick)}<span><span data-e="digT"></span><small data-e="digY"></small></span></button>
 <div><span class="ex-s ex-mute" data-e="halt"></span><div class="ex-seg"><button data-a="auto1" data-e="auto1">Sofort verkaufen</button><button data-a="auto0" data-e="auto0">Halten</button></div></div></section>
<div class="ex-h" data-e="botX">Trading-Bot</div>
<section class="ex-panel ex-bot" data-e="botB"><div class="ex-bh"><div><b data-e="botH"></b><span class="ex-mute" data-e="botT"></span></div><button class="ex-sw" role="switch" data-a="bot" data-e="botS" aria-label="Automatisch handeln"><i></i></button></div><div class="ex-own" data-e="botS1" style="margin:0"><span class="ex-mute">Verdient gerade</span><span class="ex-num" data-e="botR"></span><span class="ex-s ex-mute" data-e="botN"></span><span class="ex-s ex-mute" data-e="botG"></span></div>
 <div data-e="bigB"><div class="ex-lab" style="margin:4px 0 2px"><b>Größere Trades</b><b data-e="bigV"></b></div><p class="ex-hint" style="text-align:left;margin-bottom:8px" data-e="bigT"></p><div class="ex-pick"><button data-pay=".1">+10 %</button><button data-pay=".25">+25 %</button><button data-pay=".5">+50 %</button><button data-pay="1">Alles</button></div><div class="ex-pick" style="margin-top:8px"><button data-a="out" data-e="out2">Auszahlen</button></div></div><div class="ex-log" data-e="log"></div></section>
<div class="ex-h" data-e="histX">Letzte Futures-Trades</div><section class="ex-panel ex-log" data-e="hist"></section>
<p class="ex-foot">Alle Kurse sind erfunden und haben nichts mit echten Märkten zu tun.</p>`;
    el = {}; root.querySelectorAll('[data-e]').forEach(n => el[n.dataset.e] = n);
    items = E.COINS.map((c, i) => {
      const b = document.createElement('button'); b.className = 'ex-item'; b.dataset.i = i;
      b.innerHTML = `${coinHtml(c)}<span class="ex-t"><b>${c.id}</b><span class="ex-s"></span></span><i class="ex-own-dot"></i>`; b.setAttribute('aria-label', c.name);
      el.list.append(b); return { b, c: b.querySelector('.ex-t span'), open: null };
    });
    keys = []; newsKey = posKey = ''; logDirty = true; layout();
    root.addEventListener('click', onClick);
    root.addEventListener('change', onWish); root.addEventListener('keydown', e => { if (e.key == 'Enter' && e.target.closest('.ex-wish')) e.target.blur(); }); el.lev.addEventListener('input', () => setLev(Trade.levs(sel)[+el.lev.value]));
    const ch = el.chart;
    ch.addEventListener('pointerdown', griff); ch.addEventListener('pointermove', zieh); ch.addEventListener('pointerup', los); ch.addEventListener('pointercancel', los);
    ch.addEventListener('pointerleave', e => { if (e.pointerType == 'mouse' && !zug) still(); }); ch.addEventListener('contextmenu', e => { if (zug && zug.finger) e.preventDefault(); });
    target.append(root); setPct(pct);
    if (sel < 0 || !E.tradable(api.s(), sel)) sel = first(api.s());
    showCoin();
    if (window.ResizeObserver) { ro = new ResizeObserver(() => { key = ''; keys = []; update(); }); ro.observe(root); }
    document.fonts?.ready.then(() => { key = ''; if (root) update(); });
    update();
  }
  function layout() { // PC (html.pc): zwei Spalten, links Kurs und Positionen, rechts der Handel. Sonst alles untereinander in der alten Reihenfolge
    if (!root) return; const pc = document.documentElement.classList.contains('pc'); if (pc == !!root._alle) return;
    if (!pc) { const [l, r] = root._sp; root.append(...root._alle); l.remove(); r.remove(); root._alle = null; return; }
    root._alle = [...root.children]; const l = document.createElement('div'), r = document.createElement('div'), right = [el.form, el.mine, el.botX, el.botB]; l.className = 'ex-l'; r.className = 'ex-r';
    for (const n of root._alle.slice(2)) (right.includes(n) ? r : l).append(n); root.append(l, r); root._sp = [l, r];
  }
  function unmount() { if (!root) return; cancelAnimationFrame(raf); clearTimeout(cheerT); clearTimeout(zug?.t); cancelAnimationFrame(rz); rz = 0; halt(); clearTimeout(zeigT); zug = bis = null; ro?.disconnect(); ro = null; root.remove(); root = null; el = {}; items = []; scrubX = null; }

  const first = s => E.tradable(s, s.coin) ? s.coin : 0; // der Stablecoin steht nicht an der Börse
  const levJetzt = () => Trade.levs(sel).reduce((a, l) => l <= lev ? l : a, 1); // eingestellter Hebel, höchstens was die Währung erlaubt
  function setLev(l) { lev = l || 1; try { localStorage.setItem('cryptominer.hebel', lev); } catch { } key = ''; update(); }
  function setPct(v) {
    pct = v; amt = 0; 
    root.querySelectorAll('[data-p]').forEach(b => attr(b, 'aria-pressed', +b.dataset.p == v)); if (sel >= 0 && root) deal(api.s(), api.d());
  }
  function showCoin() { const c = E.COINS[sel]; items[sel]?.b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); el.card.style.setProperty('--c', c.color); set(el.sym, c.sym); set(el.name, c.name); key = buchKey = ''; bis = null; amt = px = 0; halt(); still(); root.querySelector('.ex-cheer')?.remove(); }
  function select(i, scroll) {
    if (!(i >= 0 && i < N)) return;
    if (!root) { sel = i; return; }
    if (!E.tradable(api.s(), i)) { play('h_nein'); api.toast?.('Diese Währung kommt später.', 'info'); return; }
    if (i != sel) { sel = i; showCoin(); play('h_coin'); update(); }
    if (scroll) el.card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }

  // ---------- Bedienung ----------
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const s = api.s();
    if (b.dataset.i) return select(+b.dataset.i);
    const q = b.dataset; let hit = true;
    if (q.iv) { umstellen(() => { iv = +q.iv; }); } else if (q.ivk) { umstellen(() => { ivK = +q.ivk; }); } else if (q.side) { side = q.side; amt = 0; } else if (q.px1) stufe(+q.px1); else if (q.lev) { const l = Trade.levs(sel), k = l.indexOf(levJetzt()) + +q.lev; if (l[k]) setLev(l[k]); }
    else if (q.wx) { const [a, id] = q.wx.split(':'); setWish(a, id, 0); } else if (q.art) { umstellen(() => { art = q.art; }); try { localStorage.setItem('cryptominer.chart', art); } catch { } }
    else if (q.edit) edit = edit == +q.edit ? 0 : +q.edit;
    else if (q.pay) { let e = 0; api.act((s, d) => { e = Bot.pay(s, d, s.eur * +q.pay); if (e) s.autoTrade = true; }); if (e) api.toast?.(`Der Bot handelt jetzt mit ${eur(e)} mehr`, 'good'); else { play('h_nein'); api.toast?.('Dafür hast du gerade zu wenig Geld.', 'info'); return; } } else if (q.close) return closePos(+q.close, +q.f || 1); else if (q.cancel) api.act(s => Trade.cancel(s, +q.cancel)); else hit = false;
    if (hit) { play('h_tippen'); key = ''; return update(); }
    if (b.dataset.p) { play('h_tippen'); return setPct(+b.dataset.p); }
    switch (b.dataset.a) {
      case 'news': { const q = E.tipInfo(s) || s.news; if (q) select(q.c, true); else window.App?.open('team', 'contacts'); return; }
      case 'buy': return side == 'ls' ? position(1) : waits() ? order('buy') : buy();
      case 'sell': return side == 'ls' ? position(-1) : waits() ? order('sell') : sell();
      case 'pxweg': setPx(0); play('h_tippen'); break;
      case 'buch': buchAuf = !buchAuf; buchKey = ''; try { localStorage.setItem('cryptominer.buch', buchAuf ? 1 : 0); } catch { } play('h_buch'); break;
      case 'mehr': mehrAuf = !mehrAuf; try { localStorage.setItem('cryptominer.mehr', mehrAuf ? 1 : 0); } catch { } play('klapp'); break;
      case 'jetzt': bis = null; key = ''; halt(); still(); play('h_jetzt'); break;
      case 'risk': api.act(s => { s.x.trade.risk = !s.x.trade.risk; }); play('schalter'); break;
      case 'dig': if (s.coin != sel) { api.act(() => E.setCoin(api.s(), sel)); play('schuerfen'); } break;
      case 'auto1': case 'auto0': { const v = b.dataset.a == 'auto1'; if (s.auto != v) { api.act(() => { api.s().auto = v; }); play('wahl'); } break; }
      case 'out': { let e = 0; api.act((s, d) => { e = Bot.withdraw(s, d); }); if (e >= .01) { play('h_auszahlen'); api.toast?.(`${eur(e)} ausgezahlt`, 'good'); } logDirty = true; break; }
      case 'bot': api.act(() => { api.s().autoTrade = !api.s().autoTrade; }); play('h_bot'); break;
    }
    update();
  }
  // Stop-Loss und Take-Profit: im Bestand sofort gültig, bei Long und Short für die nächste Position dieser Währung (want), mit id für eine offene Position
  const WRONG = { sl: d => d > 0 ? 'Der Stop-Loss muss unter dem Kurs liegen.' : 'Bei Short muss der Stop-Loss über dem Kurs liegen.', tp: d => d > 0 ? 'Der Take-Profit muss über dem Kurs liegen.' : 'Bei Short muss der Take-Profit unter dem Kurs liegen.', ko: () => 'Der Stop-Loss liegt hinter dem Liquidationspreis.', weg: () => 'Diese Position ist schon geschlossen.' };
  const nope = (w, d) => { play('h_nein'); api.toast?.(WRONG[w](d), 'info'); };
  const wants = () => want.c == sel ? want : (want = { c: sel, sl: 0, tp: 0, tr: 0, on: 0 });
  function setWish(a, id, v) { // v = Kursfaktor, bei tr der Abstand als Anteil
    const s = api.s(); let w = '', d = 1;
    if (id) { const p = s.x.trade.pos.find(p => p.id == id); d = p ? p.dir : 1; api.act(s => { w = p ? Trade.protect(s, +id, { ...p, [a]: v }) : 'weg'; }); }
    else if (side == 'ls') wants()[a] = v; else api.act(s => { const g = s.x.trade.g[sel]; w = Trade.setGuard(s, sel, { ...g, [a]: v }); });
    if (w) nope(w, d); key = ''; return !w;
  }
  const zahl = (f, was) => { const v = lies(f.value); if (v >= 0) return v; play('h_nein'); api.toast?.(`Tippe den ${was} als Zahl ein.`, 'info'); return NaN; };
  function onWish(e) {
    const f = e.target, q = f.dataset; f._v = null;
    if (q.px != null) { const v = zahl(f, 'Preis'); if (v >= 0) setPx(v / E.COINS[sel].base); return update(); } if (q.amt != null) { const v = zahl(f, 'Betrag'); if (v >= 0) amt = v; return update(); }
    const a = q.wsl != null ? 'sl' : q.wtp != null ? 'tp' : q.wtr != null ? 'tr' : q.won != null ? 'on' : ''; if (!a) return; const id = q['w' + a], p = id && api.s().x.trade.pos.find(p => p.id == id), v = zahl(f, a == 'tr' ? 'Abstand' : 'Kurs');
    if (a == 'tr' && v && !(v >= .1 && v <= 50)) { play('h_nein'); api.toast?.('Die Callback-Rate muss zwischen 0,1 und 50 % liegen.', 'info'); } else if (v >= 0 && setWish(a, id, v / (a == 'tr' ? 100 : E.COINS[p ? p.c : sel].base))) play('h_wunsch'); update();
  }
  const safe = () => { const w = wants(); return { sl: w.sl, tp: w.tp, tr: w.tr, on: w.on }; }; // freiwillig: ohne Kurs wird nichts automatisch geschlossen
  // Ein einziges Preisfeld statt drei Orderarten (Wunsch vom 30.12.2026): leer = sofort zum Marktpreis. Mit Preis wartet die Order, die Art ergibt sich von selbst: hoch = der Preis lag beim Eintippen über dem Kurs, dann ist Kaufen Stop-Market und Verkaufen Limit, sonst umgekehrt
  const waits = () => px > 0, target = s => px || s.market[sel].p, art1 = k => Trade.kauft(k) == hoch ? 'stop' : 'limit';
  function setPx(v) { px = v; hoch = v > api.s().market[sel].p; key = ''; }
  function stufe(u) { // − und +: runde Schritte von etwa einem Zehntel der üblichen Tagesschwankung
    const c = E.COINS[sel], x = c.base * api.s().market[sel].p * c.tag / 10, z = 10 ** Math.floor(Math.log10(x)), g = z * (x / z < 2 ? 1 : x / z < 5 ? 2 : 5), n = target(api.s()) * c.base / g, v = +((u > 0 ? Math.floor(n + 1e-6) + 1 : Math.ceil(n - 1e-6) - 1) * g).toPrecision(9); if (v > 0) setPx(v / c.base);
  }
  const vorschau = (s, d, dir, m) => { const l = levJetzt(), en = waits() ? target(s) : Trade.fill1(s, d, sel, dir, m * l); return { c: sel, dir, lev: l, m, en, f: 0 }; }; // so sähe die Position aus
  const ko = (dir, en) => Trade.liqAt({ c: sel, dir, lev: levJetzt(), m: 1, en, f: 0 }), koStart = s => waits() ? target(s) : s.market[sel].p; // Liquidationspreis einer neuen Position
  function bad(k, s) { const D = k == 'short' ? -1 : 1, en = koStart(s), w = Trade.wrong(D, en, wants().sl, wants().tp, ko(D, en)); if (w) nope(w, D); return w; }
  // Betrag in Euro: getippt oder Anteil. Long, Short: Margin. Kaufen: Einsatz samt Gebühr. Verkaufen: Wert der Coins
  const margin = (s, d) => { const m = Trade.room(s, d, sel, levJetzt()); return amt ? Math.min(amt, m) : m * pct / 100; }, kaufE = s => amt ? Math.min(amt, s.eur) : s.eur * pct / 100;
  const teil = s => { const n = Trade.frei(s, sel), v = n * E.COINS[sel].base * (waits() ? target(s) : s.market[sel].p); return !(n > 0) ? 0 : amt ? Math.min(1, amt / v) * n : n * pct / 100; }; // Coins, die verkauft werden
  function order(k) {
    const c = E.COINS[sel], s = api.s(), lv = k == 'long' || k == 'short', typ = art1(k), o = { c: sel, k, typ, at: target(s), lev: levJetzt(), ...lv && safe() };
    if (Trade.seite(s, o)) { setPx(0); return lv ? position(k == 'long' ? 1 : -1) : k == 'buy' ? buy() : sell(); } /* der Kurs war inzwischen schon da: sofort ausführen */ if (lv && bad(k, s)) return; let q = null;
    api.act((s, d) => { q = Trade.order(s, d, { ...o, e: lv ? margin(s, d) : kaufE(s), q: k == 'sell' ? teil(s) : 0 }); });
    if (!q) { play('h_nein'); api.toast?.(s.x.trade.ord.length >= Trade.Z.maxOrd ? `Mehr als ${Trade.Z.maxOrd} offene Orders gehen nicht.` : k == 'sell' ? 'Du hast davon nichts Freies zum Verkaufen.' : lv && s.eur > 1 ? 'Positionslimit erreicht.' : 'Dafür fehlt dir gerade Geld.', 'info'); return; }
    amt = 0; setPx(0); play('h_order'); api.toast?.(`${Trade.kind(q)}-Order aufgegeben`, 'good', `${KIND[k]} ${c.name} bei ${kurs(q.at * c.base)}`); update();
  }
  function position(dir) {
    if (waits()) return order(dir > 0 ? 'long' : 'short'); const s = api.s(); if (bad(dir > 0 ? 'long' : 'short', s)) return; let p = null;
    api.act((s, d) => { p = Trade.open(s, d, { c: sel, dir, lev: levJetzt(), e: margin(s, d), ...safe() }); });
    if (!p) { play('h_nein'); api.toast?.(s.x.trade.pos.length >= Trade.Z.maxPos ? `Mehr als ${Trade.Z.maxPos} Positionen gehen nicht.` : s.eur < 1 ? 'Dafür fehlt dir gerade Geld.' : 'Positionslimit erreicht. Schließe erst etwas.', 'info'); return; }
    amt = 0; play(dir > 0 ? 'h_long' : 'h_short'); api.toast?.(`${dir > 0 ? 'Long' : 'Short'} ${E.COINS[sel].name} ${p.lev}× eröffnet`, 'good', `Margin ${eur(p.neu)}, Liq.-Preis ${Trade.liqAt(p) ? kurs(Trade.liqAt(p) * E.COINS[sel].base) : 'keiner'}`); key = ''; update();
  }
  function closePos(id, f) { let r = null; api.act((s, d) => { r = Trade.close(s, d, id, 'hand', 0, f); }); if (r) done(r); update(); }
  function done(r) { if (r.win >= .005) { play('sell'); if (r.c == sel && root) cheer({ e: r.e, win: r.win, base: r.m }); else api.toast?.(`${E.COINS[r.c].name}: ${plus(r.win)}`, 'good'); } else { play('loss'); api.toast?.(`${E.COINS[r.c].name} geschlossen, ${eur(-r.win)} Verlust`, 'info'); } key = ''; }
  function buy() {
    const s = api.s(), i = sel; let e = 0; api.act((s, d) => { const v = kaufE(s); e = E.buyCoin(s, d, i, v, Trade.fill1(s, d, i, 1, v), Trade.spotFee(d)); if (e) Trade.renew(s, i); });
    if (e) { amt = 0; play('h_kauf'); api.toast?.(`${E.COINS[i].name} für ${eur(e)} gekauft`, 'good'); } else { play('h_nein'); api.toast?.('Dafür fehlt dir gerade Geld.', 'info'); } key = ''; update();
  }
  function sell() {
    const i = sel; if (!(api.s().wallet[i] > 0)) { play('h_nein'); api.toast?.(`Du hast noch keine ${E.COINS[i].name}.`, 'info'); return; }
    let r = null; api.act((s, d) => { r = Trade.fire(s, d, { c: i, k: 'sell', q: teil(s) }, 0, false); }); if (!r) { play('h_nein'); api.toast?.('Alle Coins stecken in offenen Orders.', 'info'); return; } amt = 0;
    if (r.win >= .005) { play('sell'); cheer(r); }
    else if (r.win > -.005) { play('h_gleich'); api.toast?.(`Verkauft für ${eur(r.e)}`, 'info'); }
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
  const stamp = m => { const h = m.h, l = h.length; return `${l}|${h[0]}|${h[l >> 1]}|${h[l - 2]}|${m.p.toPrecision(7)}|${m.a.toPrecision(4)}`; };
  const entry = (s, i) => s.wallet[i] > 0 && s.paid[i] > 0 ? s.paid[i] / s.wallet[i] / E.COINS[i].base : 0; // Einstieg relativ zum Normalkurs
  function bars(g, l, good, bad) { // Kerzen: [linker Rand, rechter Rand, Eröffnung, Hoch, Tief, Schluss] in Bildpunkten, grün steigt, rot fällt. Sie stehen lückenlos nebeneinander, Ränder auf ganzen Gerätepixeln, sonst schimmern Nähte durch
    const r = g.getTransform().a, px = x => Math.round(x * r) / r; g.lineWidth = 1.5;
    for (const [a, b, o, h, t, c] of l) { const x = (a + b) / 2, x0 = px(a); g.strokeStyle = g.fillStyle = c <= o ? good : bad; g.beginPath(); g.moveTo(x, h); g.lineTo(x, t); g.stroke(); g.fillRect(x0, Math.min(o, c), px(b) - x0, Math.max(1.5, Math.abs(o - c))); }
  }
  // Livekurs neben dem Punkt: grün, wenn der letzte Schritt nach oben ging, sonst rot
  const ticks = {}; function tick(m) { const h = m.h, t = ticks[sel] || (ticks[sel] = { p: h.length > 1 ? h[h.length - 2] : m.p, up: true }); if (t.p != m.p) { t.up = m.p > t.p; t.p = m.p; el.dot.classList.toggle('ex-b'); } // der Wechsel der Klasse startet das Aufblinken neu
    return t.up; }
  const platz = (g, m) => { g.font = '600 14px Rubik,system-ui,sans-serif'; return 34 + Math.ceil(g.measureText(kurs(m.p * E.COINS[sel].base)).width / 8) * 8; }; // rechts frei für den Livekurs
  function live(g, x, y, m, good, bad, h) { el.dot.classList.toggle('ex-hide', bis != null && !alles());
    const c = tick(m) ? good : bad, t = kurs(m.p * E.COINS[sel].base); el.dot.style.setProperty('--live', c); el.dot.style.transform = `translate(${x}px,${y}px)`; g.font = '600 14px Rubik,system-ui,sans-serif'; const b = g.measureText(t).width + 14, ty = Math.max(12, Math.min(h - 12, y));
    g.beginPath(); if (g.roundRect) g.roundRect(x + 11, ty - 11, b, 22, 7); else g.rect(x + 11, ty - 11, b, 22); g.fillStyle = c; g.fill(); g.fillStyle = '#1d1420'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 18, ty + 1); g.textBaseline = 'alphabetic';
  }
  // Zeitachse unter dem Kurs, t0 bis t1 in ms. Runde Uhrzeiten, bei langen Zeiträumen Tage, Monate oder Jahre. Tageswechsel und Jahreswechsel stehen heller
  const AX = 22, SEK = [10, 20, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200], TAG = [1, 2, 4, 7, 14], MONAT = [1, 2, 3, 6, 12, 24, 36, 60];
  function achse(g, w, h, t0, t1, X, ink, mute) {
    const px = (t1 - t0) / (X(t1) - X(t0)), min = 57 * px, l = [], d0 = new Date(t0), heute = new Date(), sek = SEK.find(v => v * 1e3 >= (v < 60 ? 78 * px : min)), tage = TAG.find(v => v * 864e5 >= min), steht = () => l.some(q => q[2] && X(q[0]) > 34); let kopf = ''; // steht: ist ein Tages- oder Jahreswechsel lesbar im Bild?
    if (sek) { const v = sek * 1e3, o = new Date((t0 + t1) / 2).getTimezoneOffset() * 6e4; for (let t = Math.ceil((t0 - o) / v) * v + o; t <= t1; t += v) { const d = new Date(t), neu = !d.getHours() && !d.getMinutes() && !d.getSeconds(); l.push([t, neu ? tag(d, false) : zeit(d, sek < 60), neu]); } if (!steht() && tagNr(d0) != tagNr(heute)) kopf = tag(d0); }
    else if (tage) { for (let j = 0, d; (d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + j)) <= t1; j++) if (d >= t0 && tagNr(d) % tage == 0) l.push([+d, tag(d, false), false]); if (d0.getFullYear() != heute.getFullYear()) kopf = String(d0.getFullYear()); }
    else { const v = MONAT.find(v => v * 2629.8e6 >= min) || 120; for (let m = Math.ceil((d0.getFullYear() * 12 + d0.getMonth()) / v) * v, d; (d = new Date(m / 12 | 0, m % 12, 1)) <= t1; m += v) if (d >= t0) l.push([+d, m % 12 ? MON[m % 12] : String(m / 12), !(m % 12) && v < 12]); if (v < 12 && !steht() && d0.getFullYear() != heute.getFullYear()) kopf = String(d0.getFullYear()); }
    g.save(); g.font = '500 13px Rubik,system-ui,sans-serif'; g.textAlign = 'center'; g.strokeStyle = mute; g.lineWidth = 1; g.globalAlpha = .3; g.beginPath(); g.moveTo(0, h + .5); g.lineTo(w, h + .5); g.stroke();
    let frei = 4; if (kopf) { g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'left'; g.fillText(kopf, 10, h + 17); frei = 20 + g.measureText(kopf).width; g.textAlign = 'center'; }
    for (const [t, name, neu] of l) { const x = X(t), b = g.measureText(name).width / 2; g.globalAlpha = neu ? .3 : .14; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); if (x - b < frei || x + b > w - 4) continue; g.globalAlpha = 1; g.fillStyle = neu ? ink : mute; g.fillText(name, x, h + 17); }
    g.restore();
  }
  // Kursachse rechts mit runden Kursen. Erst gleich große Schritte (1, 2 oder 5 mal Zehnerpotenz). Geht es im Bild um ein Vielfaches auf und ab, wären die unten zu weit auseinander, dann Stufen wie 1, 2, 5, 10
  function runde(lo, hi, Y, min) {
    const eng = r => r.every((p, j) => !j || Y(r[j - 1]) - Y(p) >= min); let l = [], st = 10 ** Math.floor(Math.log10((hi - lo) / 50)); for (let j = 0; ; j++) { const v = st * [1, 2, 5][j % 3] * 10 ** Math.floor(j / 3), r = []; for (let n = Math.ceil(lo / v); n * v <= hi; n++) r.push(n * v); if (eng(r)) { l = r; st = v; break; } }
    if (!lo) { l = l.filter(p => p); for (let p = l[0], q; p && (q = p / (/^5/.test(p.toExponential()) ? 2.5 : 2), Y(q) - Y(p) >= min); p = q) { l.unshift(q); st = q; } } // Gesamtansicht beginnt bei 0 und staucht oben, darum unten feiner: 500, 1.000, 2.000, 4.000
    if (lo > 0 && hi / lo > 2.2) for (const f of [[1, 1.5, 2, 3, 5, 7], [1, 2, 5]]) { const r = []; for (let e = Math.floor(Math.log10(lo)); 10 ** e <= hi; e++) for (const q of f) { const p = q * 10 ** e; if (p >= lo && p <= hi && (!r.length || Y(r[r.length - 1]) - Y(p) >= min)) r.push(p); } if (r.length > l.length) { l = r; st = r[0]; } } // was zu dicht käme, fällt weg
    let n = Math.max(0, -Math.floor(Math.log10(st) + 1e-9)); if (st * 10 ** n % 1 > .01 && st * 10 ** n % 1 < .99) n++; if (n == 1) n = 2; return l.map(p => [p, p.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n })]); // so viele Stellen, wie der Schritt braucht
  }
  function kursachse(g, w, h, R, lo, hi, Y, p, mute) { // lo, hi und p (jetzt) als Kursfaktoren
    const B = E.COINS[sel].base, x = w - R, jetzt = Math.max(12, Math.min(h - 12, Y(p))); g.save(); g.strokeStyle = g.fillStyle = mute; g.lineWidth = 1; g.globalAlpha = .3; g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, h); g.stroke();
    g.font = '600 14px Rubik,system-ui,sans-serif'; const re = x + 18 + g.measureText(kurs(p * B).slice(0, -2)).width; g.font = '500 13px Rubik,system-ui,sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const [q, name] of runde(lo * B, hi * B, q => Y(q / B), h > 260 ? 44 : 24)) { const y = Y(q / B); g.globalAlpha = .16; g.beginPath(); g.moveTo(0, y); g.lineTo(x, y); g.stroke(); if (Math.abs(y - jetzt) < 19 || y < 8 || y > h - 7) continue; g.globalAlpha = 1; g.fillText(name, Math.min(w - 6, Math.max(re, x + 8 + g.measureText(name).width)), y + 1); }
    g.restore();
  }
  // Durchgezogene Linie für den Schnitt, Text darüber oder darunter, wo er keine andere Beschriftung trifft (belegt: [links, Grundlinie])
  function schnittLinie(g, x, h, y, a, farbe, panel, belegt = []) {
    g.save(); g.strokeStyle = g.fillStyle = farbe; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); g.lineTo(x, y); g.stroke(); g.font = '600 13px Rubik,system-ui,sans-serif'; g.textAlign = 'left';
    const t = `${alles() ? 'Gesamtschnitt' : kerzen() ? 'Schnitt' : 'Schnitt ' + IV[iv][0]}: ${kurs(a * E.COINS[sel].base)}`, b = 18 + g.measureText(t).width, geht = v => v > 13 && v < h - 4 && belegt.every(([l, u]) => l > b || Math.abs(u - v) > 16), v = [-7, 17, -23, 33, -39, 49].map(q => y + q).find(geht) ?? (y > 24 ? y - 7 : y + 17); g.lineWidth = 4; g.strokeStyle = panel; g.strokeText(t, 12, v); g.fillText(t, 12, v); g.restore();
  }
  // Gesamtansicht: vom echten Starttag der Währung bis heute, das letzte Jahr wie in 1J, davor erfunden
  function drawAll(s) {
    const w = el.chart.clientWidth, h = el.chart.clientHeight - AX; if (!w) return false;
    const c = E.COINS[sel], m = s.market[sel], g = fit(el.cv, w, h + AX), css = getComputedStyle(root), col = v => css.getPropertyValue(v).trim(), mute = col('--x-mute'), panel = col('--x-panel'), good = col('--x-good'), bad = col('--x-bad'), K = kerzen(), jetzt = Date.now();
    const k = K ? kerzenAlle(s) : [], v = K ? [] : linie(gesamt(s)).map(([a, p]) => [jetzt + a * 1e3, p]), t0 = K ? k[0].von : v[0][0], t1 = K ? k[k.length - 1].bis : jetzt, hi = Math.max(...(K ? k.map(q => q.h) : v.map(q => q[1]))) * 1.08, a = schnitt(s);
    const R = platz(g, m), l = K ? 0 : 12, X = t => l + (w - l - R) * (t - t0) / (t1 - t0), Y = p => h - 4 - Math.sqrt(p / hi) * (h - 34); pts = K ? k.map(q => [X((q.von + q.bis) / 2), Y(q.c), q.c, q.bis, { ...q, x1: X(q.bis) }]) : v.map(([t, p]) => [X(t), Y(p), p, t]); box = { w, h, sp: 0, x1: w };
    achse(g, w, h, t0, t1, X, col('--x-ink'), mute); kursachse(g, w, h, R, 0, hi, Y, m.p, mute); g.lineJoin = g.lineCap = 'round';
    if (K) bars(g, k.map(q => [X(q.von), X(q.bis), Y(q.o), Y(q.h), Y(q.l), Y(q.c)]), good, bad); else {
      const path = () => { g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); };
      path(); g.lineTo(w - R, h); g.lineTo(pts[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill(); path(); g.strokeStyle = c.color; g.lineWidth = 2.5; g.stroke(); }
    g.font = '500 13px Rubik,system-ui,sans-serif'; g.textAlign = 'left'; { const t = `Start am ${datum(Date.parse(c.born), 1)} mit ${kurs(c.p0 * c.base)}`; g.lineWidth = 4; g.strokeStyle = panel; g.strokeText(t, 12, 20); g.fillStyle = mute; g.fillText(t, 12, 20); }
    schnittLinie(g, w - R, h, Y(a), a, col('--x-cool'), panel, [[12, 20]]); live(g, w - R, Y(m.p), m, good, bad, h); return true;
  }
  function drawChart(s) { // Linie in Coinfarbe oder Kerzen, dazu der Schnitt des gezeigten Zeitraums, rechts die Kursachse
    const w = el.chart.clientWidth, h = el.chart.clientHeight - AX; if (!w) return false;
    const c = E.COINS[sel], m = s.market[sel], g = fit(el.cv, w, h + AX), css = getComputedStyle(root), col = v => css.getPropertyValue(v).trim(), K = kerzen();
    const good = col('--x-good'), bad = col('--x-bad'), ink = col('--x-ink'), mute = col('--x-mute'), panel = col('--x-panel'), cool = col('--x-cool'), gold = col('--x-gold');
    const F = fenster(s), alt = bis != null, R = platz(g, m), X = q => (w - R) * (q - F.l) / F.span, [, , t, g1] = IV[iv], G = K ? 0 : Trade.LEN[t] * g1, k = K ? kerzenIn(s, F) : Trade.reihe(s, sel, t, g1, F.l - 2 * G, F.r + 2 * G); { const q = k[k.length - 1]; if (!K && q.b >= F.n) { q.c = m.p; q.h = Math.max(q.h, m.p); q.l = Math.min(q.l, m.p); } }
    const v = K ? [] : linie(k), ps = K ? k.flatMap(q => [q.h, q.l]) : v.filter(([q], j) => (v[j + 1] || v[j])[0] >= F.l && (v[j - 1] || v[j])[0] <= F.r).map(q => q[1]), z = schnitt(s, F.l, F.r);
    let lo = Math.min(...ps), hi = Math.max(...ps); const nah = !alt || hi > m.p * .4 && lo < m.p * 2.5; // lag der Kurs damals ganz woanders, zählt nur er für die Skala, ohne Marken von heute
    { const e = 1 + 1.2 * E.schritt(sel) * Math.sqrt(F.span); if (hi / lo < e) { const q = Math.sqrt(e * lo / hi); lo /= q; hi *= q; } } // nie so nah heran, dass kleinstes Zittern wie ein Absturz aussieht
    // Marken: Einstieg, offene Positionen, Orders. Sie weiten die Skala nur, wenn sie in der Nähe liegen
    const en = entry(s, sel), marks = [], kos = [], hot = col('--x-hot'); if (en) marks.push([en, 'Dein Einstieg ' + kurs(en * c.base), ink]); for (const p of s.x.trade.pos) if (p.c == sel) { marks.push([p.en, `${p.dir > 0 ? 'Long' : 'Short'} ${p.lev}×`, p.dir > 0 ? good : bad]); if (Trade.liqAt(p)) kos.push([Trade.liqAt(p), 'Liquidation ' + kurs(Trade.liqAt(p) * c.base), hot]); if (Trade.trailAt(p)) marks.push([Trade.trailAt(p), 'Trailing-Stop', bad]); else if (p.on) marks.push([p.on, 'Trailing-Stop startet', gold]); if (p.sl) marks.push([p.sl, 'Stop-Loss', bad]); if (p.tp) marks.push([p.tp, 'Take-Profit', good]); }
    { const q = s.x.trade.g[sel]; if (q && s.wallet[sel] > 0) { if (q.sl) marks.push([Trade.stopAt(q), 'Stop-Loss', bad]); if (q.tp) marks.push([Trade.goalAt(q), 'Take-Profit', good]); if (q.tr) { if (q.top) marks.push([Trade.trailAt(q), 'Trailing-Stop', bad]); else if (q.on) marks.push([q.on, 'Trailing-Stop startet', gold]); } } }
    for (const o of s.x.trade.ord) if (o.c == sel) marks.push([o.at, Trade.kind(o) + '-Order', gold]); if (waits()) marks.push([target(s), 'Orderpreis', gold]);
    if (side == 'ls' && !kos.length && levJetzt() > 1) { for (const dir of [1, -1]) { const p = ko(dir, koStart(s)); if (p) kos.push([p, `Liq. ${dir > 0 ? 'Long' : 'Short'} ${kurs(p * c.base)}`, hot]); } } // Vorschau, solange noch nichts offen ist
    if (!nah) marks.length = kos.length = 0; const l0 = lo * lo / hi, h0 = hi * hi / lo, r0 = hi - lo; for (const [p] of marks) if (p > l0 && p < h0) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    for (const [p] of kos) if (Math.max(hi, p) - Math.min(lo, p) < r0 * 2.2) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    const pad = (hi / lo) ** .07; lo /= pad; hi *= pad;
    for (const q of kos) { if (q[0] < lo) { q[1] += ' ↓'; q[0] = lo * pad ** .3; } else if (q[0] > hi) { q[1] += ' ↑'; q[0] = hi / pad ** .3; } marks.push(q); } // liegt die Schwelle weit weg, steht sie am Rand mit Pfeil
    const Y = p => h - Math.log(p / lo) / Math.log(hi / lo) * h; // logarithmisch: gleiche Prozente sehen überall gleich groß aus
    pts = K ? k.map(q => [X((q.a + q.b) / 2), Y(q.c), q.c, q.bis, { ...q, x1: X(q.b) }]) : v.map(([q, p]) => [X(q), Y(p), p, uhr(s, q)]); box = { w, h, sp: F.span / (w - R), x1: alt ? w - R : w };
    achse(g, w, h, uhr(s, F.l), uhr(s, F.r), t => X(schritt(s, t)), ink, mute); kursachse(g, w, h, R, lo, hi, Y, m.p, mute); g.lineJoin = g.lineCap = 'round';
    const dash = (y, color, ds) => { g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash(ds); g.beginPath(); g.moveTo(0, y); g.lineTo(w - R, y); g.stroke(); g.setLineDash([]); };
    const path = () => { g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); }, [x, y] = pts[pts.length - 1];
    g.save(); g.beginPath(); g.rect(0, 0, alt ? w - R : w, h); g.clip(); // zurückgeblättert endet der Verlauf vor dem Feld mit dem Livekurs
    if (K) bars(g, k.map(q => [X(q.a), X(q.b), Y(q.o), Y(q.h), Y(q.l), Y(q.c)]), good, bad); else {
    path(); g.lineTo(x, h); g.lineTo(pts[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill();
    path(); g.strokeStyle = c.color; g.lineWidth = 2.5; g.stroke(); } g.restore();
    const vis = marks.filter(q => q[0] >= lo && q[0] <= hi).sort((a, b) => b[0] - a[0]); for (const [p, , color] of vis) dash(Y(p), color, color == hot ? [] : [7, 5]);
    g.font = '500 13px Rubik,system-ui,sans-serif'; const label = (t, x, y, color, al) => { g.textAlign = al; g.lineWidth = 4; g.strokeStyle = panel; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
    // Beschriftungen nie übereinander und nie auf dem Livekurs: was über ihm liegt, weicht nach oben aus, der Rest nach unten
    const ys = [], ly = Math.max(12, Math.min(h - 12, Y(m.p))); let up = ly - 15, dn = ly + 25; const below = []; for (let j = vis.length - 1; j >= 0; j--) { const t = Y(vis[j][0]) - 6; if (vis[j][0] < m.p || Math.min(up, t) < 14) below.push(j); else { ys[j] = Math.min(up, t); up = ys[j] - 18; } }
    for (const j of below.sort((a, b) => a - b)) { ys[j] = Math.max(dn, Y(vis[j][0]) - 6); dn = ys[j] + 18; } for (let k = below.length - 1, m = h - 6; k >= 0; k--, m -= 18) ys[below[k]] = Math.min(ys[below[k]], m);
    const re = w - R - 8; schnittLinie(g, w - R, h, Y(z), z, cool, panel, vis.map(([, t], j) => [re - 12 - g.measureText(t).width, ys[j]]));
    vis.forEach(([, t, color], j) => { const ty = ys[j]; if (color == hot) { const b = g.measureText(t).width; g.fillStyle = hot; g.beginPath(); g.rect(re - 5 - b, ty - 13, b + 10, 18); g.fill(); g.textAlign = 'right'; g.fillStyle = '#2b0d0d'; g.fillText(t, re, ty); } else label(t, re, ty, color, 'right'); });
    live(g, alt || K ? w - R : x, Y(m.p), m, good, bad, h); return true;
  }
  // ---------- Verlauf ansehen: Maus zeigt den Kurs, Ziehen blättert. Mit dem Finger: Tippen oder Halten zeigt den Kurs, Wischen blättert ----------
  const still = () => { scrubX = null; clearTimeout(zeigT); el.scrub?.classList.remove('ex-on'); }, halt = () => { cancelAnimationFrame(rs); rs = 0; };
  function scrub(e) { clearTimeout(zeigT); scrubX = e.clientX - el.chart.getBoundingClientRect().left; drawScrub(); }
  function zeichne() { const s = api.s(); alles() ? drawAll(s) : drawChart(s); knopf(); drawScrub(); }
  function knopf() {
    const a = bis != null && !alles(), K = kerzen(); el.jetzt.classList.toggle('ex-hide', !a); el.tipp.classList.toggle('ex-hide', a); el.tipp.style.visibility = alles() && !K ? 'hidden' : ''; set(el.tipp, K ? `1 Kerze = ${alles() ? MK == 1 ? '1 Monat' : MK + ' Monate' : IK[ivK][3].replace('Sekunden', 'Sek.')}` : 'Ziehen zeigt früher');
    el.chart.classList.toggle('ex-fest', alles()); el.ivL.classList.toggle('ex-hide', K); el.ivB.classList.toggle('ex-hide', !K);
  }
  function blaettern(b) { bis = b; if (!rz) rz = requestAnimationFrame(() => { rz = 0; if (root) zeichne(); }); }
  function umstellen(tu) { // Zeitraum oder Darstellung wechseln. Zurückgeblättert bleibt die Mitte stehen, so kann man erst grob suchen und dann genauer hinsehen
    halt(); still(); key = ''; const s = api.s(), f = bis != null && !alles() ? fenster(s) : null; bis = null; tu(); if (f && !alles()) bis = f.r - f.span / 2 + fenster(s).span / 2;
  }
  function griff(e) {
    if (e.button || zug) return; halt(); clearTimeout(zeigT); try { el.chart.setPointerCapture(e.pointerId); } catch { } const finger = e.pointerType != 'mouse', q = zug = { id: e.pointerId, x: e.clientX, finger, was: alles() ? 'zeigen' : '', bis: alles() ? 0 : fenster(api.s()).r, v: 0, lx: e.clientX, lt: e.timeStamp, t: 0 };
    if (!finger || q.was) scrub(e); else q.t = setTimeout(() => { q.t = setTimeout(() => { if (zug == q && !q.was) { q.was = 'zeigen'; scrub(e); } }, 30); }, 240); // zweiter Anlauf, damit bei Rucklern schon wartende Bewegungen vorher ankommen
  }
  function zieh(e) {
    const q = zug; if (!q) { if (e.pointerType == 'mouse') scrub(e); return; } if (q.id != e.pointerId) return;
    if (!q.was && Math.abs(e.clientX - q.x) > (q.finger ? 6 : 3)) { q.was = 'ziehen'; clearTimeout(q.t); q.x = e.clientX; el.chart.classList.add('ex-zieh'); if (q.finger) still(); }
    if (!q.finger || q.was == 'zeigen') scrub(e); if (q.was != 'ziehen') return;
    const dt = e.timeStamp - q.lt; if (dt > 0) { q.v = q.v * .6 + (e.clientX - q.lx) / dt * .4; q.lx = e.clientX; q.lt = e.timeStamp; } blaettern(q.bis - (e.clientX - q.x) * box.sp);
  }
  function los(e) {
    const q = zug; if (!q || q.id != e.pointerId) return; zug = null; clearTimeout(q.t); el.chart.classList.remove('ex-zieh'); if (e.type == 'pointercancel') return still();
    if (!q.finger) { const b = el.chart.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) still(); return; }
    if (q.was != 'ziehen') { scrub(e); zeigT = setTimeout(() => { if (root) still(); }, 4000); return; } // der Kurs bleibt nach dem Tippen kurz stehen
    let v = e.timeStamp - q.lt > 80 ? 0 : q.v, t = performance.now(), r = bis; if (r == null || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const roll = n => { const dt = Math.min(50, Math.max(0, n - t)); t = n; v *= Math.exp(-dt / 300); if (!root || Math.abs(v) < .02) return halt(); r -= v * dt * box.sp; bis = r; zeichne(); if (bis == null || bis != r) return halt(); rs = requestAnimationFrame(roll); }; rs = requestAnimationFrame(roll);
  }
  function drawScrub() {
    if (scrubX == null || !pts.length) return; const B = E.COINS[sel].base, n = pts.length - 1, gx = Math.max(0, Math.min(box.x1, scrubX)); let x, y, p, t, q;
    if (pts[0][4]) { let k = pts.findIndex(a => gx < a[4].x1); [x, y, p, t, q] = pts[k < 0 ? n : k]; } // Kerze unter dem Zeiger
    else { let k = pts.findIndex(a => a[0] >= gx); if (k < 0) k = n; const b = pts[k], a = pts[Math.max(0, k - 1)], f = b[0] > a[0] ? Math.max(0, Math.min(1, (gx - a[0]) / (b[0] - a[0]))) : 1; x = a[0] + (b[0] - a[0]) * f; y = a[1] + (b[1] - a[1]) * f; p = a[2] * (b[2] / a[2]) ** f; t = a[3] + (b[3] - a[3]) * f; } // genau auf der Linie, auch zwischen zwei Punkten
    el.line.style.transform = `translateX(${x}px)`; el.line.style.height = box.h + 'px'; el.pin.style.transform = `translate(${x}px,${Math.min(box.h - 6, Math.max(6, y))}px)`; set(el.bubP, kurs(p * B));
    const alter = (Date.now() - t) / 1e3, fern = iv >= ALL - 1, sek = q ? ivK < 2 : iv < 2, d = new Date(t); let z;
    if (alles()) { const a = q && new Date(q.von), l = q && new Date(q.bis - 432e5); z = !q ? datum(t, alter < 4e7) : MK == 1 ? `${MON[a.getMonth()]} ${a.getFullYear()}` : `${MON[a.getMonth()]} bis ${MON[l.getMonth()]} ${l.getFullYear()}`; } else if (q) { const a = new Date(q.von), l = new Date(q.bis - 6e4 * 60 * 12), v = tagNr(new Date()) - tagNr(a); z = ivK < TAG1 ? `${wann(q.von, sek).replace(' Uhr', '')} bis ${zeit(d, sek)} Uhr` : ivK == TAG1 ? v == 0 ? 'Heute' : v == 1 ? 'Gestern' : tag(a) : ivK == WOCHE ? `${tag(a, a.getFullYear() != l.getFullYear())} bis ${tag(l)}` : `${MON[a.getMonth()]} ${a.getFullYear()}`; }
    else z = fern ? tag(d, true) : alter < 3 ? 'Jetzt' : wann(t, sek) + (alter < 172800 ? `, vor ${ago(alter)}` : '');
    set(el.bubT, z); set(el.bubO, q ? `Eröffnung ${kurs(q.o * B)}` : ''); set(el.bubH, q ? `Hoch ${kurs(q.h * B)}, Tief ${kurs(q.l * B)}` : '');
    el.scrub.classList.add('ex-on'); const bw = el.bub.offsetWidth, bh = el.bub.offsetHeight; el.bub.style.transform = `translate(${Math.max(6, Math.min(box.w - bw - 6, x - bw / 2))}px,${y < bh + 14 ? box.h - bh - 6 : 0}px)`;
  }

  // ---------- Aktualisieren ----------
  function news(s, d) {
    const tip = E.tipInfo(s), n = tip || s.news, v = !!n, k = v ? `${n.c}${n.dir}${tip ? 'tipp' : n.text}` : 'x', run = E.newsRun ? E.newsRun(s) : [], fx = run.map(r => r.rows.map(q => `${q.label} ${q.val}`).join(', ') + `, noch ${Math.floor(r.left / 60)}:${String(Math.floor(r.left % 60)).padStart(2, 0)}`).join('\n'), box = root.querySelector('.ex-news');
    if (k != newsKey) {
      newsKey = k; el.newsI.innerHTML = svg(v ? n.dir > 0 ? I.up : I.down : I.news); box.classList.toggle('ex-pos', !!v && n.dir > 0); box.classList.toggle('ex-neg', !!v && n.dir < 0); box.classList.toggle('ex-tip', !!tip);
    }
    set(el.newsT, [v ? n.text : fx ? '' : 'Insider-Infos gibt es bei deinen Kontakten.', fx].filter(Boolean).join('\n'));
    set(el.newsH, tip ? tip.title : v ? `${n.shock ? 'Schocknachricht' : 'Nachricht'} ${n.all ? 'zum Markt' : 'zu ' + E.COINS[n.c].name}` : fx ? 'Nachrichten wirken noch' : 'Nachrichten');
  }
  const press = (a, v) => root.querySelectorAll(`[data-${a}]`).forEach(b => attr(b, 'aria-pressed', b.dataset[a] == String(v)));
  const vis = (n, v) => { v = !!v; if (n._v !== v) n.classList.toggle('ex-hide', !(n._v = v)); };
  const fill = (f, v, t = feld(v)) => { if (document.activeElement == f) return; if (f._v !== t) f.value = f._v = t; }; // nicht beim Tippen überschreiben
  const weg = (v, q) => v ? `${Math.abs(v / q - 1) < .1 ? (Math.abs(v / q - 1) * 100).toFixed(2).replace('.', ',') : Math.round(Math.abs(v / q - 1) * 100)} % ${v < q ? 'unter' : 'über'} dem Kurs` : 'aus';
  const proz = v => (v * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const unruhe = s => { const l = s.x.trade.k[sel].a.slice(-90); let r = 0; for (let i = 0; i < l.length; i += 3) r += l[i] / l[i + 1] - 1; return l.length ? r / (l.length / 3) : 0; }; // mittlere Schwankung einer Kerze von 10 Sekunden
  // Felder des Trailing-Stops füllen: g = Spotbestand, offene Position (id) oder Vorgabe für die nächste (q = Vergleichskurs)
  function zugFelder(g, b, q, F, T) {
    const at = Trade.trailAt(g), t = F('tr'), o = F('on'); if (!t) return at; fill(t, 0, g.tr ? (g.tr * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }) : ''); fill(o, (g.on || 0) * b); vis(t.nextElementSibling.nextElementSibling, g.tr); vis(o.nextElementSibling.nextElementSibling, g.on); vis(T('onB'), g.tr);
    set(T('trT'), !g.tr ? 'aus' : at ? `löst aus bei ${kurs(at * b)}` : 'wartet'); set(T('onT'), !g.on ? 'sofort' : g.top ? 'aktiv' : weg(g.on, q)); return at;
  }
  function trailing(s, has, lv) {
    const g = lv ? wants() : s.x.trade.g[sel] || {}, b = E.COINS[sel].base, at = zugFelder(g, b, s.market[sel].p, a => root.querySelector(`.ex-auto [data-w${a}=""]`), n => el[n]), u = g.tr ? unruhe(s) : 0, an = g.on ? `, sobald der Kurs ${kurs(g.on * b)} erreicht` : '';
    set(el.trI, !g.tr ? `Zieht mit, solange der Kurs ${lv ? 'für dich läuft' : 'steigt'}. Dreht er um die Callback-Rate, wird ${lv ? 'geschlossen' : 'verkauft'}.`
      : [lv ? `Startet mit der Position${an}.` : !has ? `Startet nach deinem nächsten Kauf${an}.` : at ? `Höchststand ${kurs(g.top * b)}. Steigt der Kurs, zieht der Stop nach. Er sinkt nie.` : `Startet${an.slice(1)}.`, g.tr < u ? `Sehr eng: ${E.COINS[sel].name} schwankt gerade etwa ${proz(u)} % in 10 Sekunden.` : ''].filter(Boolean).join(' '));
  }
  function deal(s, d) {
    const w = waits(), lv = side == 'ls', c = E.COINS[sel], P = s.market[sel].p, has = s.wallet[sel] > 0, ziel = kurs(target(s) * c.base), mk = k => w && art1(k) == 'limit';
    press('side', side); vis(el.own, !lv && has); for (const n of ['hint', 'levB', 'futB', 'riskB', 'limX']) vis(el[n], lv); if (!lv) vis(el.amtW, false); vis(el.mehrB, mehrAuf); attr(el.mehrF, 'aria-expanded', mehrAuf);
    { const g = lv ? wants() : s.x.trade.g[sel] || {}, k = v => kurs(v * c.base); set(el.mehrT, mehrAuf ? '' : [w && `Preis ${ziel}`, g.sl && `Stop-Loss ${k(g.sl)}`, g.tp && `Take-Profit ${k(g.tp)}`, g.tr && `Trailing-Stop ${proz(g.tr)} %`, lv && s.x.trade.risk && 'erhöhtes Limit'].filter(Boolean).join('\n')); } // zugeklappt steht hier, was davon gerade gilt
    fill(root.querySelector('[data-px]'), px * c.base); set(el.distT, w ? weg(px, P) : 'sofort zum Marktpreis'); vis(el.pxW, w); set(el.pxI, !w ? 'Leer lassen heißt sofort. Mit Preis wartet deine Order, bis der Kurs dort ist.' : `${hoch ? 'Steigt' : 'Fällt'} der Kurs auf ${ziel}, ${lv ? `öffnet deine Position: Long als ${ART[art1('long')]}, Short als ${ART[art1('short')]}` : `wird gekauft (${ART[art1('buy')]}) oder verkauft (${ART[art1('sell')]})`}.`);
    { const g = lv ? wants() : s.x.trade.g[sel] || {}, q = lv ? koStart(s) : P; for (const a of ['sl', 'tp']) { const v = g[a] || 0, f = root.querySelector(`.ex-auto [data-w${a}=""]`); fill(f, v * c.base); set(el[a + 'T'], weg(v, q)); vis(f.nextElementSibling.nextElementSibling, v); }
      set(el.autoT, lv ? 'Gilt für deine nächste Position. Leer lassen heißt aus.' : has ? 'Verkauft deinen ganzen Bestand, einmalig. Leer lassen heißt aus.' : 'Gilt ab deinem nächsten Kauf. Leer lassen heißt aus.'); }
    trailing(s, has, lv); fill(root.querySelector('[data-amt]'), 0, amt ? E.fmt(amt) : ''); root.querySelectorAll('[data-p]').forEach(b => attr(b, 'aria-pressed', !amt && +b.dataset.p == pct));
    if (lv) {
      const L = Trade.levs(sel), l = levJetzt(), m = margin(s, d), n = m * l, no = m < .01 || !w && s.x.trade.pos.length >= Trade.Z.maxPos && !s.x.trade.pos.some(p => p.c == sel && p.lev == l); if (+el.lev.max != L.length - 1) el.lev.max = L.length - 1; if (+el.lev.value != L.indexOf(l)) el.lev.value = L.indexOf(l); el.lev.style.setProperty('--v', L.indexOf(l) / (L.length - 1) * 100 + '%'); set(el.levT, l + '×'); set(el.levM, `höchstens ${c.lev}×`);
      for (const [dir, a, b] of [[1, el.koL, el.koLp], [-1, el.koS, el.koSp]]) { const v = vorschau(s, d, dir, m), p = Trade.liqAt(v); set(a, p ? kurs(p * c.base) : 'keiner'); set(b, p ? `${perc(p / v.en - 1, 2)} entfernt` : 'ohne Hebel sicher'); }
      const rate = Trade.fundRate(s, sel), r = `${rate < 0 ? '−' : ''}${(Math.abs(rate) * 100).toFixed(3).replace('.', ',')} %`; set(el.fN, `${eur(n)}, ${amount(n / E.price(s, sel))} ${c.id}`); set(el.fF, w ? `Long ${proz(Trade.feeOf(d, mk('long')))} %, Short ${proz(Trade.feeOf(d, mk('short')))} %` : `${eur(n * Trade.feeOf(d))} (${proz(Trade.feeOf(d))} %)`); set(el.fR, `${r}, in ${uhrz(Trade.fundIn())}`);
      const K = window.Contacts?.blick?.(s, d, sel, l, n), h = Math.round(s.x.contacts?.h || 0); vis(el.amtW, !!K); if (K) set(el.amtW, `Finanzaufsicht: ${l}× bringt Verdacht +${K.v} % (jetzt ${h} %). Chance auf eine Prüfung ${K.p ? Math.max(1, Math.round(K.p * 100)) : 0} %.`);
      { const on = s.x.trade.risk; attr(el.riskS, 'aria-checked', on); set(el.riskT, on && Trade.tipped(s, sel) ? 'Hier läuft gerade ein Insider-Tipp. Damit niemand etwas merkt, gilt solange das normale Limit.' : 'Margin bis zur Hälfte deines Geldes. Macht die Finanzaufsicht misstrauisch.'); }
      set(el.pctL, 'Margin'); set(el.out, eur(m)); attr(el.buy, 'aria-disabled', no); attr(el.sell, 'aria-disabled', no); el.buy.classList.add('ex-long'); el.sell.classList.add('ex-short'); el.sell.classList.remove('ex-win'); el.sell._w = null;
      set(el.buyH, 'Long'); set(el.sellH, 'Short'); const u = no ? s.eur < 1 ? 'kein Geld' : 'Positionslimit voll' : w ? 'bei ' + ziel : null, z = (e, t) => u || (e._t == 'keiner' ? t : 'Liq. ' + e._t); set(el.buyT, z(el.koL, 'Kurs steigt')); set(el.sellT, z(el.koS, 'Kurs fällt')); return;
    }
    const e = kaufE(s), q = teil(s), v = q * E.COINS[sel].base * (w ? target(s) : P), val = w ? v * (1 - Trade.spotFee(d, mk('sell'))) : net(s, d, sel, v), win = has ? val - s.paid[sel] * q / s.wallet[sel] : 0;
    set(el.pctL, 'Betrag'); set(el.out, amt ? eur(amt) : pct + ' %'); el.buy.classList.remove('ex-long'); el.sell.classList.remove('ex-short'); set(el.buyH, 'Kaufen'); set(el.sellH, 'Verkaufen');
    attr(el.buy, 'aria-disabled', e < .01); set(el.buyT, e >= .01 ? w ? 'bei ' + ziel : 'für ' + eur(e) : 'kein Geld');
    attr(el.sell, 'aria-disabled', !(q > 0)); const wi = q > 0 && win >= .005; if (el.sell._w !== wi) el.sell.classList.toggle('ex-win', el.sell._w = wi); set(el.sellT, q > 0 ? w ? 'bei ' + ziel : 'für ' + eur(val) : has ? 'alles in Orders' : 'kein Bestand');
  }
  function buch(s, d) { // Orderbuch: rot Verkaufsorders, grün Kauforders, der Balken zeigt die Menge bis zu diesem Preis
    const b = E.COINS[sel].base, B = Trade.book(s, d, sel, 6), k = [sel, s.x.trade.n, buchAuf].join(); if (k == buchKey) return; buchKey = k; set(el.spread, `${kurs(B.spread * s.market[sel].p * b)} (${(B.spread * 100).toFixed(3).replace('.', ',')} %)`); attr(el.buchF, 'aria-expanded', buchAuf); vis(el.buchB, buchAuf); if (!buchAuf) return;
    const M = Math.max(B.ask[5][2], B.bid[5][2]), seite = (l, cls, name) => `<div class="${cls}"><div class="ex-h2"><span>${name}</span><span>Menge</span></div>${l.map(([p, e, sum]) => `<div><i style="transform:scaleX(${(sum / M).toFixed(3)})"></i><span class="${cls == 'ex-ask' ? 'ex-down' : 'ex-up'}">${kurs(p * b).slice(0, -2)}</span><span>${kurz(e / (p * b))}</span></div>`).join('')}</div>`; el.buch.innerHTML = seite(B.bid, 'ex-bid', 'Kauf (€)') + seite(B.ask, 'ex-ask', 'Verkauf (€)');
  }
  const ART = { limit: 'Limit', stop: 'Stop' }, KIND = { buy: 'Kaufen', sell: 'Verkaufen', long: 'Long', short: 'Short' }, WHY = { hand: '', sl: 'Stop-Loss', tp: 'Take-Profit', trail: 'Trailing-Stop', liq: 'Liquidation' };
  function positions(s, d) { // offene Positionen und Orders aller Währungen
    const x = s.x.trade, k = [edit, ...x.pos.map(p => p.id), 'o', ...x.ord.map(o => o.id), 'l', x.st.n].join();
    if (k != posKey && !(document.activeElement?.closest?.('.ex-edit') && x.pos.some(p => p.id == edit))) { // nicht neu aufbauen, während dort getippt wird
      posKey = k; vis(el.poss, x.pos.length + x.ord.length);
      const kv = (n, id, t) => `<span>${n}</span><b class="ex-n" data-${id}="${t}"></b>`;
      el.poss.innerHTML = x.pos.map(p => { const c = E.COINS[p.c]; return `<div class="ex-pos1">${coinHtml(c)}<div><b><span class="ex-tag ${p.dir > 0 ? 'ex-l' : 'ex-r'}" style="display:inline-block">${p.dir > 0 ? 'Long' : 'Short'} ${p.lev}×</span></b><span>${c.id} Perpetual, isoliert</span></div><div class="ex-w1" style="grid-column:3/-1"><b data-w="${p.id}"></b><span data-r="${p.id}"></span></div>
<p class="ex-kl">${kv('Einstiegspreis', 'en', p.id)}<span>Liquidationspreis</span><b data-o="${p.id}"></b>${p.id == edit ? `<span></span><span data-k="${p.id}"></span>${kv('Marktpreis', 'mp', p.id)}${kv('Größe', 'z', p.id)}${kv('Margin', 'n', p.id)}${kv('Finanzierung', 'fu', p.id)}` : ''}<span data-s="${p.id}" style="grid-column:1/-1;text-align:left;white-space:pre-line"></span></p>
${p.id == edit ? `<div class="ex-form ex-edit">${wunsch('sl', 'Stop-Loss bei', p.id)}${wunsch('tp', 'Take-Profit bei', p.id)}${zieher(p.id)}<div><div class="ex-lab"><span>Teilweise schließen</span></div><div class="ex-pick"><button data-close="${p.id}" data-f=".25">25 %</button><button data-close="${p.id}" data-f=".5">50 %</button><button data-close="${p.id}" data-f=".75">75 %</button></div></div></div>` : ''}<div class="ex-act"><button data-edit="${p.id}" aria-expanded="${p.id == edit}">${p.id == edit ? 'Weniger' : 'Erweitert'}</button><button data-close="${p.id}">Schließen</button></div></div>`; }).join('')
        + x.ord.map(o => { const c = E.COINS[o.c], lv = o.k == 'long' || o.k == 'short', q = lv ? Trade.liqAt({ c: o.c, dir: o.k == 'long' ? 1 : -1, lev: o.lev, m: 1, en: o.at, f: 0 }) : 0; return `<div class="ex-pos1">${coinHtml(c)}<div><b>${KIND[o.k]} ${c.id}${lv ? ` ${o.lev}×` : ''}</b><span>${Trade.kind(o)} bei ${kurs(o.at * c.base)}</span></div><div class="ex-w1"><span>${o.k == 'sell' ? amount(o.q) + ' ' + c.id : eur(o.e)}</span></div><button data-cancel="${o.id}" aria-label="Order stornieren">Stornieren</button>${q ? `<p class="ex-kl"><span>Liquidationspreis dann <b>${kurs(q * c.base)}</b></span></p>` : ''}</div>`; }).join('');
      vis(el.histX, x.log.length); vis(el.hist, x.log.length); el.hist.innerHTML = x.log.slice(0, 8).map(l => `<div><span>${l.dir > 0 ? 'Long' : 'Short'} ${E.COINS[l.c].id} ${l.lev}× <span class="ex-s ex-mute">${WHY[l.why] || ''}</span></span><span class="${l.win >= 0 ? 'ex-up' : 'ex-down'}">${plus(l.win)}${l.m ? ` (${perc(l.win / l.m, 0)})` : ''}</span></div>`).join('');
      el.poss._n = Object.fromEntries(x.pos.map(p => [p.id, Object.fromEntries(['z', 'n', 'w', 'r', 'k', 's', 'o', 'en', 'mp', 'fu'].map(a => [a, el.poss.querySelector(`[data-${a}="${p.id}"]`)]))]));
    }
    for (const p of x.pos) {
      const n = el.poss._n?.[p.id], b = E.COINS[p.c].base, P = s.market[p.c].p; if (!n) continue; if (p.id == edit) { const T = a => el.poss.querySelector(`[data-f="${p.id}:${a}"]`), F = a => el.poss.querySelector(`[data-w${a}="${p.id}"]`); for (const a of ['sl', 'tp']) { const f = F(a); if (f) { fill(f, p[a] * b); set(T(a + 'T'), weg(p[a], P)); vis(f.nextElementSibling.nextElementSibling, p[a]); } } zugFelder(p, b, P, F, T); }
      const q = Trade.net(s, d, p) - p.m - p.fee, l = Trade.liqAt(p); set(n.en, kurs(p.en * b)); set(n.o, l ? kurs(l * b) : 'keiner'); if (n.z) { set(n.z, eur(Trade.size(p) * P / p.en)); set(n.n, eur(p.m)); set(n.mp, kurs(P * b)); set(n.k, l ? `${perc(l / P - 1, 2)} entfernt` : ''); set(n.fu, Math.abs(p.f) < .005 ? '0 €' : plus(-p.f)); } const tl = Trade.trailAt(p);
      set(n.s, [p.sl && `Stop-Loss ${kurs(p.sl * b)}`, p.tp && `Take-Profit ${kurs(p.tp * b)}`, p.tr && (tl ? `Trailing-Stop ${kurs(tl * b)}` : `Trailing-Stop ab ${kurs(p.on * b)}`)].filter(Boolean).join('\n') || 'Kein Stop-Loss gesetzt'); set(n.w, plus(q)); tone(n.w, q); set(n.r, `ROE ${perc(q / p.m, Math.abs(q / p.m) < 1 ? 2 : 0)}`); }
  }
  function bot(s, d) { // der Bot handelt getrennt vom eigenen Depot
    const n = d.bot, T = E.STAFF[Bot.T], l = s.staff[Bot.T], x = s.x.bot, sicht = n > 0 || E.staffOpen(s, Bot.T); vis(el.botX, sicht); vis(el.botB, sicht); if (!sicht) return;
    set(el.botH, 'Blitzhandel'); set(el.botT, !n ? `Stelle die ${T.name} ein.` : s.autoTrade ? `${l ? `${T.name} Stufe ${l}. ` : ''}Viele kleine Trades, deine Coins bleiben unberührt.` : 'Macht gerade Pause.');
    vis(el.botS, n); vis(el.botS1, n); attr(el.botS, 'aria-checked', !!s.autoTrade); set(el.botR, plus(d.botE) + '/s'); tone(el.botR, d.botE); set(el.botN, `${E.fmt(x.n)} Trades`); set(el.botG, `insgesamt ${plus(x.got)}`);
    const big = Bot.canBig(s), b = Bot.total(s); vis(el.bigB, n && (big || b)); set(el.bigV, b >= 1 ? eur(b) : 'Aus');
    set(el.bigT, b >= 1 ? `${!s.autoTrade ? 'Macht Pause' : x.pos.length ? 'Offen: ' + x.pos.map(p => `${p.dir > 0 ? 'Long' : 'Short'} ${E.COINS[p.c].id}`).join(', ') : 'Wartet auf einen guten Kurs'}. Ergebnis bisher ${plus(x.win)}. Gewinne gehen auf dein Konto. ${b < Bot.voll(d) ? 'Bis etwa' : 'Über'} ${eur(+Bot.voll(d).toPrecision(2))} bringt mehr Budget ${b < Bot.voll(d) ? 'deutlich mehr' : 'nur noch langsam mehr'}, höhere Stufen heben das an.` : `Gib der ${T.name} Geld zum Handeln, so viel du willst. Im Schnitt macht sie Gewinn, einzelne Trades gehen schief. Verlieren kann sie höchstens dieses Budget.`);
    root.querySelectorAll('[data-pay]').forEach(q => { if (q.disabled !== !big) q.disabled = !big; }); if (el.out2.disabled !== !(b > 0)) el.out2.disabled = !(b > 0);
    const now = Date.now(); if (!logDirty && now - logT < 15e3) return; logDirty = false; logT = now;
    el.log.innerHTML = logs.map(x => { const m = Math.floor((now - x.t) / 6e4), w = x.win; return `<div><span>${x.dir > 0 ? 'Long' : 'Short'} ${E.COINS[x.c].name} <span class="ex-s ex-mute">${m ? `vor ${m > 59 ? Math.floor(m / 60) + ' Std.' : m + ' Min.'}` : 'gerade eben'}</span></span><span class="${w >= 0 ? 'ex-up' : 'ex-down'}">${plus(w)}</span></div>`; }).join('');
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(); if (!E.tradable(s, sel)) { sel = first(s); showCoin(); }
    let depot = 0; const cs = kerzen() ? IV[5] : IV[iv]; // bei Kerzen steht oben wie an der Börse die Änderung in 24 Stunden
    items.forEach((it, i) => {
      const open = E.tradable(s, i), v = E.holdVal(s, i); depot += v; if (it.open !== open) { it.open = open; it.b.classList.toggle('ex-hide', !open); } if (!open) return;
      attr(it.b, 'aria-current', i == sel); const q = change(s, i); set(it.c, perc(q, 2)); tone(it.c, Math.abs(q) < .00005 ? 0 : q); it.b.classList.toggle('ex-has', s.wallet[i] > 0 || s.x.trade.pos.some(p => p.c == i));
    });
    for (const p of s.x.trade.pos) depot += Trade.net(s, d, p); depot += Trade.gebunden(s);
    set(el.konto, eur(s.eur)); set(el.depot, eur(depot)); set(el.trade, plus(s.tradeSum)); tone(el.trade, Math.abs(s.tradeSum) < .005 ? 0 : s.tradeSum); news(s, d);
    // gewählte Währung
    const c = E.COINS[sel], m = s.market[sel], has = s.wallet[sel] > 0, win = net(s, d, sel) - s.paid[sel];
    const k = [stamp(m), entry(s, sel).toPrecision(6), sel, iv, art, JSON.stringify(s.x.trade.g[sel] || 0), s.x.trade.n, s.x.trade.ord.length, side, ivK, waits() ? target(s) : '', levJetzt(), root ? wants().sl + '|' + wants().tp : '', s.x.trade.pos.map(p => [p.id, p.sl, p.tp, p.tr, p.on, p.en, p.m].join(':'))].join();
    if (key != k) {
      const q = alles() ? 0 : change(s, sel, cs[1]);
      set(el.price, kurs(E.price(s, sel))); el.head.classList.toggle('ex-lang', kurs(E.price(s, sel)).length > 9 && root.clientWidth < 560); set(el.chg, `${perc(q, 2)} in ${!kerzen() && iv > 5 ? ['7 Tagen', '30 Tagen', '1 Jahr'][iv - 6] : ago(cs[1])}`); if (alles()) set(el.chg, `seit ${datum(Date.parse(c.born))}`); tone(el.chg, Math.abs(q) < .00005 ? 0 : q);
      const md = E.mood(s, sel), x = alles() ? m.p / schnitt(s) : 0, t = m.p >= m.ath * .9995 ? 'Allzeithoch' : x >= 2 ? `${x.toFixed(1).replace('.', ',')}× Gesamtschnitt` : x ? `${proz(Math.abs(x - 1) < .1 ? Math.round(Math.abs(x - 1) * 1e3) / 1e3 : Math.round(Math.abs(x - 1) * 100) / 100)} % ${x < 1 ? 'unter' : 'über'} Schnitt` : md.name; set(el.mood, t); set(el.vola, `±${Math.round(c.tag * 100)} % am Tag üblich`); { const q = Trade.tag(s, sel); set(el.hi24, kurs(q.hi * c.base)); set(el.lo24, kurs(q.lo * c.base)); set(el.vol24, gross(q.vol)); } tone(el.mood, x ? 0 : md.id == 'ruhig' ? 0 : md.dir);
      press('iv', iv); press('ivk', ivK); press('art', art);
      attr(el.chart, 'aria-label', `Kursverlauf ${c.name}, aktuell ${kurs(E.price(s, sel))}, ${t}`); if (alles() ? drawAll(s) : drawChart(s)) key = k; knopf(); drawScrub();
    }
    set(el.hold, has ? eur(E.holdVal(s, sel)) : 'keiner'); set(el.amt, has ? `${amount(s.wallet[sel])} ${c.id}` : ''); set(el.gain, has ? `${plus(win)}${s.paid[sel] > 0 ? ` (${perc(win / s.paid[sel])})` : ''}` : ''); tone(el.gain, Math.abs(win) < .005 ? 0 : win);
    deal(s, d); positions(s, d); buch(s, d); { const fe = k => proz(side == 'ls' ? Trade.feeOf(d, k) : Trade.spotFee(d, k)); set(el.fee, `Gebühr: Maker ${fe(1)} %, Taker ${fe(0)} %${Trade.gebunden(s) >= .01 ? `. In Orders: ${eur(Trade.gebunden(s))}` : ''}`); }
    const cap = Trade.cap(d, sel), b0 = Trade.bound(s, sel), gr = s.x.trade.pos.reduce((a, p) => a + (p.c == sel ? Trade.size(p) : 0), 0), hl = levJetzt(), u = Math.min(1, Math.max(b0 / cap, gr / (cap * Trade.Z.gross))), us = u.toFixed(3); if (el.barI._u !== us) { el.barI._u = us; el.barI.style.transform = `scaleX(${us})`; el.bar.classList.toggle('ex-full', u > .995); }
    set(el.lim, s.x.trade.risk && !Trade.tipped(s, sel) ? `erhöht, Margin gerade ${eur(b0)}` : `bei ${hl}× noch ${eur(Math.max(0, Math.min(cap - b0, (cap * Trade.Z.gross - gr) / hl)))} Margin frei`); vis(el.mine, E.minable(s, sel));
    const dig = s.coin == sel; attr(el.dig, 'aria-pressed', dig); set(el.digT, dig ? 'Wird gerade geschürft' : 'Diese Währung schürfen'); set(el.digY, `Ertrag beim jetzigen Kurs ×${E.mineRate(s, sel).toFixed(2).replace('.', ',')}`);
    set(el.halt, 'Geschürfte Coins');
    attr(el.auto1, 'aria-pressed', !!s.auto); attr(el.auto0, 'aria-pressed', !s.auto);
    bot(s, d);
  }
  function log(e) { if (!e || !E.COINS[e.c] || e.sell == null) return; logDirty = true; logs.unshift({ c: e.c, dir: e.dir, win: +e.win || 0, t: Date.now() }); logs.length = Math.min(logs.length, 6); }

  return { mount, update, unmount, log, select, layout };
})();
