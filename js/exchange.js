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
.ex-tabs.ex-sm{background:none;padding:0;margin-top:6px}.ex-root .ex-tabs.ex-sm button{min-height:40px;font-size:14px;font-weight:500}.ex-tabs.ex-sm{gap:2px}.ex-root .ex-tabs.ex-sm [data-iv],.ex-root .ex-tabs.ex-sm [data-ivk]{padding:0}
.ex-tip2{flex:1.3 1 0;min-width:0;align-self:center;text-align:center;font-size:13px;line-height:1.2;color:var(--x-mute)}.ex-root .ex-tabs.ex-sm .ex-jetzt{flex:1.3 1 0;background:var(--x-gold);color:#2a1c05;font-weight:600}
html:not(.pc) .ex-head .ex-t .ex-s:last-child{display:block;margin-top:2px}
.ex-form{display:flex;flex-direction:column;gap:12px}
.ex-lab{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px;color:var(--x-mute);margin-bottom:5px}.ex-lab b{color:var(--x-ink);font-weight:600;font-variant-numeric:tabular-nums}
.ex-pick{display:flex;gap:6px}.ex-root .ex-pick button{flex:1 1 0;min-width:0;min-height:44px;border-radius:12px;background:#4a3853;text-align:center;font-size:15px;font-weight:600;white-space:nowrap}.ex-root .ex-pct button:not([aria-pressed=true]),.ex-root .ex-pos1 button,.ex-root .ex-dig:not([aria-pressed=true]){background:#4a3853}.ex-root .ex-tabs button[aria-pressed=true]{background:#4a3853}.ex-root .ex-pick button[aria-pressed=true]{background:var(--x-ink);color:#1d1420}.ex-root .ex-pick button:disabled{opacity:.38}
.ex-root .ex-btn.ex-long{background:var(--x-good);color:#0f2a10;box-shadow:0 4px 0 #3d8a3e}.ex-root .ex-btn.ex-short{background:var(--x-bad);color:#360d0d;box-shadow:0 4px 0 #a03f3f}.ex-root .ex-btn[aria-disabled=true]{background:var(--x-panel2);color:var(--x-mute);box-shadow:0 4px 0 #1a111d}
.ex-hint{font-size:13.5px;color:var(--x-mute);margin:0;text-align:center}
.ex-root .ex-fold{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;color:var(--x-mute);font-size:14px;font-weight:500}.ex-fold svg{width:18px;height:18px;transition:transform .15s}.ex-fold[aria-expanded=true] svg{transform:rotate(180deg)}
.ex-fold b{color:var(--x-ink);font-weight:600}
.ex-poss{display:flex;flex-direction:column;gap:8px}
.ex-pos1{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:2px 10px;align-items:center;background:var(--x-panel);border-radius:14px;padding:8px 8px 8px 10px}
.ex-pos1 .ex-coin{width:32px;height:32px;font-size:17px}.ex-pos1>div b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ex-pos1>div span{display:block;font-size:13px;color:var(--x-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ex-pos1>.ex-w1{text-align:right}.ex-pos1>.ex-w1 b{font-family:var(--x-num);font-weight:400;font-size:17px}.ex-pos1>.ex-w1 .ex-up,.ex-pos1>.ex-w1 .ex-down{color:inherit}.ex-pos1 .ex-up{color:var(--x-good)}.ex-pos1 .ex-down{color:var(--x-bad)}
.ex-root .ex-pos1 button{min-width:44px;min-height:44px;padding:0 10px;border-radius:12px;background:var(--x-panel2);text-align:center;font-weight:600;font-size:14px}
.ex-kl{grid-column:1/-1;display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:3px 12px;margin:6px 0 0;padding:8px 2px 2px;border-top:1px solid #4a3853;font-size:13.5px;color:var(--x-mute);font-variant-numeric:tabular-nums}.ex-kl>:nth-child(even){text-align:right}.ex-kl b{color:var(--x-hot);font:400 17px/1.2 var(--x-num);white-space:nowrap}
.ex-ko{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.ex-ko>div{background:var(--x-bg);border-radius:12px;padding:8px 10px;box-shadow:inset 3px 0 0 var(--x-hot)}.ex-ko span,.ex-ko small{display:block;font-size:13px;color:var(--x-mute)}.ex-ko b{display:block;font:400 18px/1.25 var(--x-num);color:var(--x-hot);white-space:nowrap}
.ex-root .ex-tr{width:100%;min-height:44px;margin-top:6px;border-radius:12px;text-align:center;font-size:14px;font-weight:500;color:var(--x-mute);box-shadow:inset 0 0 0 1.5px #4a3853}.ex-root .ex-tr[aria-pressed=true]{color:#1d1420;background:var(--x-ink)}
.ex-wish{display:flex;align-items:center;gap:8px}.ex-root .ex-wish input{flex:1;min-width:0;width:0;height:48px;font-size:18px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}.ex-root .ex-wish button{min-height:44px;padding:0 14px;border-radius:12px;background:#4a3853}
.ex-kl{grid-template-columns:auto auto}.ex-kl [data-s]{white-space:normal}.ex-root .ex-ed{grid-column:1/-1;margin-top:6px;font-weight:500;color:var(--x-mute)}.ex-edit{grid-column:1/-1;margin:6px 0 4px}.ex-auto{padding:10px 12px;border-radius:14px;background:var(--x-bg)}.ex-auto .ex-sw:not([aria-checked=true]) i{background:#4a3853}
.ex-tag{display:inline-block;padding:0 6px;border-radius:6px;font-size:12.5px;font-weight:600;margin-right:5px}.ex-tag.ex-l{background:var(--x-good);color:#0f2a10}.ex-tag.ex-r{background:var(--x-bad);color:#360d0d}
@media (prefers-reduced-motion:reduce){.ex-root *,.ex-dot::after{animation-duration:.01s!important;transition:none!important}.ex-cheer{animation:none!important}.ex-cheer i,.ex-dot::after{display:none}}
`;
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = { up: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', down: '<path d="M3 7l6 6 4-4 8 9M15 18h6v-6"/>', news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7.5 9h6M7.5 13h6"/>', pick: '<path d="M4 20L14 10M7 5c5-2 10 1 12 7M7 5l3 1M19 12l-1-3"/>' };
  const coinHtml = (c, x = '') => `<span class="ex-coin ${x}" style="--c:${c.color}" aria-hidden="true">${c.sym}</span>`;

  let root, api, el = {}, items = [], sel = -1, pct = 50, side = 'spot', how = 'jetzt', lev = 2, dist = -5, want = { c: -1, sl: 0, tp: 0 }, edit = 0, art = 'linie', more = false, iv = 2, ivK = 2, ro, key = '', keys = [], pts = [], scrubX = null, bis = null, zug = null, zeigT = 0, rz = 0, rs = 0, box = { w: 0, h: 0 }, raf = 0, cheerT = 0, newsKey = '', posKey = '', logDirty = true, logT = 0;
  const logs = []; try { if (localStorage.getItem('cryptominer.chart') == 'kerzen') art = 'kerzen'; } catch { }

  // ---------- Zahlen ----------
  const eur = v => E.fmt(Math.abs(v) < .005 ? 0 : v) + ' €';
  const plus = v => (v >= .005 ? '+' : '') + eur(v);
  const kurs = p => (p < 1 ? p.toFixed(p < .1 ? 5 : 4).replace('.', ',') : E.fmt(p)) + ' €';
  const amount = n => n > 0 && n < .1 ? n.toFixed(Math.min(9, 2 - Math.floor(Math.log10(n)))).replace('.', ',') : E.fmt(n);
  const perc = (x, k = 1) => { const r = Math.abs(x) * 100; return (x < 0 && r >= .05 ? '−' : r >= .05 ? '+' : '') + r.toFixed(r < 10 ? k : 0).replace('.', ',') + ' %'; };
  const net = (s, d, i) => E.holdVal(s, i) * (1 - d.fee) * d.sell;    // was ein Verkauf jetzt brächte
  const change = (s, i, dur = 86400) => { const w = dur / STEP, von = s.x.trade.n - w, t = Object.keys(Trade.LEN).find(t => w / Trade.LEN[t] <= 800) || 'f'; return s.market[i].p / Trade.reihe(s, i, t, 1, von, von + 1)[0].o - 1; }; // Veränderung in dur Sekunden, ohne Angabe in 24 Stunden
  // Linie: Der Knopf wählt den gezeigten Zeitraum. [Name, Dauer in Sekunden, Reihe (Trade.reihe), wie viele zusammengefasst, Vorlesetext]
  const IV = [['1m', 60, 's', 1, '1 Minute'], ['5m', 300, 's', 1, '5 Minuten'], ['15m', 900, 'a', 2, '15 Minuten'], ['1h', 3600, 'b', 1, '1 Stunde'], ['4h', 14400, 'b', 3, '4 Stunden'], ['1T', 86400, 'c', 1, '1 Tag'], ['1W', 604800, 'd', 1, '1 Woche'], ['1M', 2592e3, 'e', 1, '1 Monat'], ['1J', 31536e3, 'f', 1, '1 Jahr'], ['AT', 0, '', 0, 'Gesamter Verlauf']], ALL = 9;
  // Kerzen: wie an der Börse wählt der Knopf die Dauer einer Kerze, zu sehen sind immer KN Stück. [Name, Dauer, Reihe für Hoch und Tief, Text]. Der Kurs ändert sich alle 2 s, darum ist 10 s die kürzeste
  const IK = [['10s', 10, 's', '10 Sekunden'], ['30s', 30, 's', '30 Sekunden'], ['1m', 60, 's', '1 Minute'], ['5m', 300, 'a', '5 Minuten'], ['15m', 900, 'a', '15 Minuten'], ['1h', 3600, 'b', '1 Stunde'], ['4h', 14400, 'b', '4 Stunden'], ['1T', 86400, 'c', '1 Tag'], ['1W', 604800, 'd', '1 Woche'], ['1M', 2592e3, 'e', '1 Monat']], KN = 40, TAG1 = 7, WOCHE = 8, MONAT1 = 9;
  const kerzen = () => art == 'kerzen', alles = () => !kerzen() && iv == ALL;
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
  // Schnitt des gezeigten Ausschnitts l bis r in Schritten (nach Dauer gewichtet) mit den Grenzen für teuer und günstig.
  // Die Zonen sind so breit wie im Spiel (E.zones), ab 1h mindestens so breit wie die übliche Abweichung im Ausschnitt. Nur Anzeige: Preisalarm, Bot und Ertrag rechnen weiter mit E.avg
  const mitteln = (k, l, r) => { let g = 0, a = 0; const q = k.map(q => [(q.o + q.c) / 2, Math.min(r, q.b) - Math.max(l, q.a)]).filter(q => q[1] > 0); for (const [p, d] of q) { a += p * d; g += d; } a /= g; return [a, Math.sqrt(q.reduce((x, [p, d]) => x + Math.log(p / a) ** 2 * d, 0) / g)]; };
  function schnitt(s, l, r) {
    let a, w; if (alles()) [a, w] = mitteln(gesamt(s), -Infinity, 0); else { r = Math.min(r, s.x.trade.n); const t = Object.keys(Trade.LEN).find(t => (r - l) / Trade.LEN[t] <= 600) || 'f'; [a, w] = mitteln(Trade.reihe(s, sel, t, 1, l, r), l, r); }
    const z = E.zones(s, sel), eng = Math.log(z.hi / z.avg); w = alles() || r - l > 900 / STEP ? Math.max(eng, w) : eng; return { lo: a * Math.exp(-w), avg: a, hi: a * Math.exp(w) };
  }
  const gesamt = s => Trade.all(s, sel).map(q => ({ ...q, a: -q.ago - q.len, b: -q.ago })); // Zeiten in Sekunden vor jetzt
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
  const feld = p => !p ? '' : p < 1 ? p.toFixed(p < .1 ? 5 : 4).replace('.', ',') : p.toLocaleString('de-DE', { maximumFractionDigits: 2 });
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
 <div class="ex-head"><span class="ex-coin" data-e="sym" aria-hidden="true"></span><div class="ex-t"><b data-e="name"></b><span class="ex-s ex-mood" data-e="mood"></span><span class="ex-s ex-mute" data-e="vola"></span></div><div class="ex-p"><span class="ex-num" data-e="price"></span><span class="ex-s" data-e="chg"></span></div></div>
 <div class="ex-chart" data-e="chart" role="img"><canvas data-e="cv"></canvas><span class="ex-dot" data-e="dot"></span><div class="ex-scrub" data-e="scrub"><span class="ex-line" data-e="line"></span><span class="ex-pin" data-e="pin"></span><div class="ex-bub" data-e="bub"><b data-e="bubP"></b><span data-e="bubT"></span><span data-e="bubO"></span><span data-e="bubH"></span></div></div></div>
 <div class="ex-tabs ex-sm" role="group" aria-label="Zeitraum" data-e="ivL">${IV.map((v, k) => `<button data-iv="${k}" aria-label="${v[4]}">${v[0]}</button>`).join('')}</div>
 <div class="ex-tabs ex-sm ex-hide" role="group" aria-label="Dauer einer Kerze" data-e="ivB">${IK.map((v, k) => `<button data-ivk="${k}" aria-label="${v[3]}">${v[0]}</button>`).join('')}</div>
 <div class="ex-tabs ex-sm" role="group" aria-label="Darstellung"><button data-art="linie">Linie</button><button data-art="kerzen">Kerzen</button><span class="ex-tip2" data-e="tipp">Ziehen zeigt früher</span><button class="ex-jetzt ex-hide" data-a="jetzt" data-e="jetzt">Zu jetzt</button></div>
</section>
<section class="ex-panel ex-form" data-e="form">
 <div class="ex-tabs" role="group" aria-label="Handelsart"><button data-side="spot">Kaufen</button><button data-side="hebel">Hebel</button><button data-side="plan">Sparplan</button></div>
 <p class="ex-hint" data-e="hint"></p>
 <div class="ex-own" data-e="own" style="margin:0"><span class="ex-mute">Dein Bestand</span><span class="ex-num" data-e="hold"></span><span class="ex-s ex-mute" data-e="amt"></span><span class="ex-s" data-e="gain"></span></div>
 <div data-e="levB"><div class="ex-lab"><span>Hebel</span><b data-e="levT"></b></div><div class="ex-pick">${Trade.Z.lev.map(l => `<button data-lev="${l}">${l}×</button>`).join('')}</div>
  <div class="ex-ko"><div><span>K.O. bei Long</span><b data-e="koL"></b><small data-e="koLp"></small></div><div><span>K.O. bei Short</span><b data-e="koS"></b><small data-e="koSp"></small></div></div><p class="ex-hint" data-e="holdT" style="margin-top:8px"></p></div>
 <div data-e="pctB"><div class="ex-lab"><span data-e="pctL"></span><b data-e="out"></b></div><div class="ex-pct" style="margin:0"><button data-p="25">25 %</button><button data-p="50">50 %</button><button data-p="100">Alles</button><input type="range" min="1" max="100" step="1" data-e="range" aria-label="Anteil in Prozent"></div></div>
 <div class="ex-bh ex-auto" data-e="riskB"><div><b>Volles Risiko</b><span class="ex-mute" data-e="riskT"></span></div><button class="ex-sw" role="switch" data-a="risk" data-e="riskS" aria-label="Volles Risiko, Einsatz über dem Handelslimit"><i></i></button></div>
 <div data-e="planB"><div class="ex-lab"><span>Kaufe jede Minute für</span><b data-e="planT"></b></div><div class="ex-pick">${Trade.Z.plans.map(v => `<button data-plan="${v}">${v ? v * 100 + ' %' : 'Aus'}</button>`).join('')}</div></div>
 <div data-e="moreB"><button class="ex-fold" data-a="more" data-e="moreF"><span data-e="moreT"></span>${svg('<path d="M6 9l6 6 6-6"/>')}</button>
  <div class="ex-form" data-e="moreC">
   <div><div class="ex-tabs" role="group" aria-label="Orderart"><button data-how="jetzt">Market</button><button data-how="kurs">Limit / Stop</button></div></div>
   <div data-e="distB"><div class="ex-lab"><span>Orderpreis</span><b data-e="distT"></b></div><input type="range" min="-50" max="50" step="1" data-e="dist" aria-label="Abstand zum jetzigen Kurs in Prozent" style="width:100%;margin:0"></div>
  </div></div>
 <div class="ex-form ex-auto" data-e="autoB">${wunsch('sl', 'Stop-Loss bei')}${wunsch('tp', 'Take-Profit bei')}
  <div class="ex-form" data-e="trB"><div><div class="ex-lab"><span>Trailing-Stop, Abstand</span><b data-e="trT"></b></div><div class="ex-wish"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="Abstand" data-wtr="" aria-label="Trailing-Stop, Abstand zum Höchststand in Prozent"><span>%</span><button data-wx="tr:" aria-label="Trailing-Stop ausschalten">Aus</button></div></div>
   <div data-e="onB"><div class="ex-lab"><span>Startet erst ab</span><b data-e="onT"></b></div><div class="ex-wish"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="sofort" data-won="" aria-label="Trailing-Stop startet erst ab diesem Kurs in Euro"><span>€</span><button data-wx="on:" aria-label="Trailing-Stop sofort starten">Sofort</button></div></div><p class="ex-hint" data-e="trI"></p></div>
  <p class="ex-hint" data-e="autoT"></p></div>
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
    keys = []; newsKey = posKey = ''; logDirty = true; layout();
    root.addEventListener('click', onClick);
    el.range.addEventListener('input', () => setPct(+el.range.value)); root.addEventListener('change', onWish); root.addEventListener('keydown', e => { if (e.key == 'Enter' && e.target.closest('.ex-wish')) e.target.blur(); }); el.dist.addEventListener('input', () => { dist = +el.dist.value || 1; key = ''; update(); });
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
    root._alle = [...root.children]; const l = document.createElement('div'), r = document.createElement('div'), right = [el.form, el.dig.closest('section'), el.botX, el.botB]; l.className = 'ex-l'; r.className = 'ex-r';
    for (const n of root._alle.slice(2)) (right.includes(n) ? r : l).append(n); root.append(l, r); root._sp = [l, r];
  }
  function unmount() { if (!root) return; cancelAnimationFrame(raf); clearTimeout(cheerT); clearTimeout(zug?.t); cancelAnimationFrame(rz); rz = 0; halt(); clearTimeout(zeigT); zug = bis = null; ro?.disconnect(); ro = null; root.remove(); root = null; el = {}; items = []; scrubX = null; }

  const first = s => E.tradable(s, s.coin) ? s.coin : 0; // der Stablecoin steht nicht an der Börse
  function setPct(v) {
    pct = v; if (+el.range.value != v) el.range.value = v; el.range.style.setProperty('--v', (v - 1) / .99 + '%');
    root.querySelectorAll('[data-p]').forEach(b => attr(b, 'aria-pressed', +b.dataset.p == v)); if (sel >= 0 && root) deal(api.s(), api.d());
  }
  function showCoin() { const c = E.COINS[sel]; items[sel]?.b.scrollIntoView?.({ block: 'nearest', inline: 'center' }); el.card.style.setProperty('--c', c.color); set(el.sym, c.sym); set(el.name, c.name); key = ''; bis = null; halt(); still(); root.querySelector('.ex-cheer')?.remove(); }
  function select(i, scroll) {
    if (!(i >= 0 && i < N)) return;
    if (!root) { sel = i; return; }
    if (!E.tradable(api.s(), i)) { play('error'); api.toast?.('Diese Währung kommt später.', 'info'); return; }
    if (i != sel) { sel = i; showCoin(); play('tabs'); update(); }
    if (scroll) el.card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }

  // ---------- Bedienung ----------
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const s = api.s();
    if (b.dataset.i) return select(+b.dataset.i);
    const q = b.dataset; let hit = true;
    if (q.iv) { umstellen(() => { iv = +q.iv; }); } else if (q.ivk) { umstellen(() => { ivK = +q.ivk; }); } else if (q.side) side = q.side; else if (q.how) { how = q.how; key = ''; } else if (q.lev) { lev = +q.lev; }
    else if (q.wx) { const [a, id] = q.wx.split(':'); setWish(a, id, 0); } else if (q.art) { umstellen(() => { art = q.art; }); try { localStorage.setItem('cryptominer.chart', art); } catch { } }
    else if (q.edit) edit = edit == +q.edit ? 0 : +q.edit;
    else if (q.plan) api.act(s => Trade.setPlan(s, sel, +q.plan)); else if (q.pay) { let e = 0; api.act((s, d) => { e = Bot.pay(s, d, s.eur * +q.pay); }); if (e) api.toast?.(`Der Bot handelt jetzt mit ${eur(e)} mehr`, 'good'); else { play('error'); api.toast?.('Mehr Budget nimmt der Bot gerade nicht.', 'info'); return; } } else if (q.close) return closePos(+q.close); else if (q.cancel) api.act(s => Trade.cancel(s, +q.cancel)); else hit = false;
    if (hit) { play('tabs'); key = ''; return update(); }
    if (b.dataset.p) { play('tabs'); return setPct(+b.dataset.p); }
    switch (b.dataset.a) {
      case 'news': { const q = E.tipInfo(s) || s.news; if (q) select(q.c, true); else window.App?.open('team', 'contacts'); return; }
      case 'buy': return side == 'hebel' ? lever(1) : waits() ? order('buy') : buy();
      case 'sell': return side == 'hebel' ? lever(-1) : waits() ? order('sell') : sell();
      case 'more': more = !more; key = ''; play('tabs'); break;
      case 'jetzt': bis = null; key = ''; halt(); still(); play('tabs'); break;
      case 'risk': api.act(s => { s.x.trade.risk = !s.x.trade.risk; }); play('tabs'); break;
      case 'dig': if (s.coin != sel) { api.act(() => E.setCoin(api.s(), sel)); play('coin'); } break;
      case 'auto1': case 'auto0': { const v = b.dataset.a == 'auto1'; if (s.auto != v) { api.act(() => { api.s().auto = v; }); play('tabs'); } break; }
      case 'out': { let e = 0; api.act((s, d) => { e = Bot.withdraw(s, d); }); if (e >= .01) { play('coin'); api.toast?.(`${eur(e)} ausgezahlt`, 'good'); } logDirty = true; break; }
      case 'bot': api.act(() => { api.s().autoTrade = !api.s().autoTrade; }); play('tabs'); break;
    }
    update();
  }
  // Stop-Loss und Take-Profit: im Bestand sofort gültig, bei Hebel für die nächste Position dieser Währung (want), mit id für eine offene Position
  const WRONG = { sl: d => d > 0 ? 'Der Stop-Loss muss unter dem Kurs liegen.' : 'Bei Short muss der Stop-Loss über dem Kurs liegen.', tp: d => d > 0 ? 'Der Take-Profit muss über dem Kurs liegen.' : 'Bei Short muss der Take-Profit unter dem Kurs liegen.', ko: () => 'Der Stop-Loss liegt hinter der K.O.-Schwelle.', weg: () => 'Diese Position ist schon geschlossen.' };
  const nope = (w, d) => { play('error'); api.toast?.(WRONG[w](d), 'info'); };
  const wants = () => want.c == sel ? want : (want = { c: sel, sl: 0, tp: 0 });
  function setWish(a, id, v) { // v = Kursfaktor
    const s = api.s(); let w = '', d = 1;
    if (id) { const p = s.x.trade.pos.find(p => p.id == id); d = p ? p.dir : 1; api.act(s => { w = p ? Trade.protect(s, +id, a == 'sl' ? v : p.sl, a == 'tp' ? v : p.tp) : 'weg'; }); }
    else if (side == 'hebel') wants()[a] = v; else api.act(s => { const g = s.x.trade.g[sel]; w = Trade.setGuard(s, sel, { ...g, [a]: v }); });
    if (w) nope(w, d); key = ''; return !w;
  }
  function onWish(e) {
    const f = e.target, a = f.dataset.wsl != null ? 'sl' : f.dataset.wtp != null ? 'tp' : f.dataset.wtr != null ? 'tr' : f.dataset.won != null ? 'on' : ''; if (!a) return; const id = f.dataset['w' + a], p = id && api.s().x.trade.pos.find(p => p.id == id), v = lies(f.value);
    if (!(v >= 0)) { play('error'); api.toast?.(`Tippe den ${a == 'tr' ? 'Abstand' : 'Kurs'} als Zahl ein.`, 'info'); } else if (a == 'tr' && v && !(v >= .1 && v <= 50)) { play('error'); api.toast?.('Der Abstand muss zwischen 0,1 und 50 % liegen.', 'info'); } else if (setWish(a, id, v / (a == 'tr' ? 100 : E.COINS[p ? p.c : sel].base))) play('tabs'); f._v = null; update();
  }
  const safe = () => ({ slAt: wants().sl, tpAt: wants().tp }); // freiwillig: ohne Kurs wird nichts automatisch verkauft
  const waits = () => more && how == 'kurs', target = s => s.market[sel].p * (1 + dist / 100); // Limit- oder Stop-Order statt Market-Order
  const ko = (dir, l, en) => Trade.liqAt({ en, dir, lev: l }), koStart = s => waits() ? target(s) : s.market[sel].p; // K.O.-Schwelle einer neuen Position
  const levNow = s => Math.min(lev, Trade.maxLev(s));
  function bad(k, s) { const D = k == 'short' ? -1 : 1, en = koStart(s), w = Trade.wrong(D, en, wants().sl, wants().tp, ko(D, levNow(s), en)); if (w) nope(w, D); return w; }
  function order(k) {
    const c = E.COINS[sel], s = api.s(), lv = k == 'long' || k == 'short'; if (lv && bad(k, s)) return; let o = null; api.act(s => { o = Trade.order(s, { c: sel, k, at: target(s), f: pct / 100, lev: levNow(s), ...lv && safe() }); });
    if (!o) { play('error'); api.toast?.(s.x.trade.ord.length >= Trade.Z.maxOrd ? 'Mehr als 8 offene Orders gehen nicht.' : 'Wähle einen Kurs mit etwas Abstand.', 'info'); return; }
    play('coin'); api.toast?.(`${Trade.kind(o)}-Order aufgegeben`, 'good', `${KIND[k]} ${c.name} bei ${kurs(o.at * c.base)}`); update();
  }
  function lever(dir) {
    if (waits()) return order(dir > 0 ? 'long' : 'short'); const s = api.s(), l = levNow(s); if (bad(dir > 0 ? 'long' : 'short', s)) return; let p = null;
    api.act((s, d) => { p = Trade.open(s, d, { c: sel, dir, lev: l, e: Trade.room(s, d, sel, l) * pct / 100, ...safe() }); });
    if (!p) { play('error'); api.toast?.(s.x.trade.pos.length >= Trade.Z.maxPos ? 'Mehr als 8 Positionen gehen nicht.' : s.eur < 1 ? 'Dafür fehlt dir gerade Geld.' : 'Handelslimit erreicht. Erst etwas schließen oder verkaufen.', 'info'); return; }
    play('buy'); api.toast?.(`${dir > 0 ? 'Long' : 'Short'} ${E.COINS[sel].name} mit ${l}× Hebel`, 'good', `Einsatz ${eur(p.m)}`); key = ''; update();
  }
  function closePos(id) { let r = null; api.act((s, d) => { r = Trade.close(s, d, id); }); if (r) done(r); update(); }
  function done(r) { if (r.win >= .005) { play('sell'); if (r.c == sel && root) cheer({ e: r.e, win: r.win, base: r.m }); else api.toast?.(`${E.COINS[r.c].name}: ${plus(r.win)}`, 'good'); } else { play('loss'); api.toast?.(`${E.COINS[r.c].name} geschlossen, ${eur(-r.win)} Verlust`, 'info'); } key = ''; }
  function buy() {
    const s = api.s(), d = api.d(), i = sel, room = E.buyRoom(s, d, i);
    if (room < .01) { play('error'); api.toast?.(s.eur < .01 ? 'Dafür fehlt dir gerade Geld.' : 'Handelslimit erreicht. Erst verkaufen, dann neu kaufen.', 'info'); return; }
    let e = 0; api.act(() => { e = E.buyCoin(api.s(), api.d(), i, E.buyRoom(api.s(), api.d(), i) * pct / 100); if (e) Trade.renew(api.s(), i); });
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
  function bars(g, l, good, bad) { // Kerzen: [linker Rand, rechter Rand, Eröffnung, Hoch, Tief, Schluss] in Bildpunkten, grün steigt, rot fällt. Sie stehen lückenlos nebeneinander, Ränder auf ganzen Gerätepixeln, sonst schimmern Nähte durch
    const r = g.getTransform().a, px = x => Math.round(x * r) / r; g.lineWidth = 1.5;
    for (const [a, b, o, h, t, c] of l) { const x = (a + b) / 2, x0 = px(a); g.strokeStyle = g.fillStyle = c <= o ? good : bad; g.beginPath(); g.moveTo(x, h); g.lineTo(x, t); g.stroke(); g.fillRect(x0, Math.min(o, c), px(b) - x0, Math.max(1.5, Math.abs(o - c))); }
  }
  // Livekurs neben dem Punkt: grün, wenn der letzte Schritt nach oben ging, sonst rot
  const ticks = {}; function tick(m) { const h = m.h, t = ticks[sel] || (ticks[sel] = { p: h.length > 1 ? h[h.length - 2] : m.p, up: true }); if (t.p != m.p) { t.up = m.p > t.p; t.p = m.p; el.dot.classList.toggle('ex-b'); } // der Wechsel der Klasse startet das Aufblinken neu
    return t.up; }
  const platz = (g, m) => { g.font = '600 14px Rubik,system-ui,sans-serif'; return 34 + Math.ceil(g.measureText(kurs(m.p * E.COINS[sel].base)).width / 8) * 8; }; // rechts frei für den Livekurs
  function live(g, x, y, m, good, bad, h) { el.dot.classList.toggle('ex-hide', bis != null && iv != ALL);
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
  // Gesamtansicht: vom echten Starttag der Währung bis heute, das letzte Jahr wie in 1J, davor erfunden
  function drawAll(s) {
    const w = el.chart.clientWidth, h = el.chart.clientHeight - AX; if (!w) return false;
    const c = E.COINS[sel], g = fit(el.cv, w, h + AX), css = getComputedStyle(root), mute = css.getPropertyValue('--x-mute').trim(), panel = css.getPropertyValue('--x-panel').trim(), t1 = Date.now(), k = gesamt(s), v = linie(k).map(([a, p]) => [t1 + a * 1e3, p]), t0 = v[0][0], hi = Math.max(...v.map(q => q[1])) * 1.08;
    const R = platz(g, s.market[sel]), X = t => 12 + (w - 12 - R) * (t - t0) / (t1 - t0), Y = p => h - 4 - Math.sqrt(p / hi) * (h - 34); pts = v.map(([t, p]) => [X(t), Y(p), p, t]); box = { w, h, sp: 0, x1: w }; achse(g, w, h, t0, t1, X, css.getPropertyValue('--x-ink').trim(), mute); g.lineJoin = g.lineCap = 'round';
    const path = () => { g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); }, [x, y] = pts[pts.length - 1], label = (t, x, y, al) => { g.textAlign = al; g.lineWidth = 4; g.strokeStyle = panel; g.strokeText(t, x, y); g.fillStyle = mute; g.fillText(t, x, y); };
    path(); g.lineTo(x, h); g.lineTo(pts[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill(); path(); g.strokeStyle = c.color; g.lineWidth = 2.5; g.stroke();
    g.font = '500 13px Rubik,system-ui,sans-serif';
    { const a = schnitt(s).avg, y = Y(a); g.save(); g.globalAlpha = .6; g.strokeStyle = mute; g.lineWidth = 1.5; g.setLineDash([2, 6]); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.restore(); label('Schnitt ' + kurs(a * c.base), 12, Math.max(38, y - 6), 'left'); }
    label(`Start am ${datum(t0, 1)} mit ${kurs(v[0][1] * c.base)}`, 12, 20, 'left'); live(g, x, y, s.market[sel], css.getPropertyValue('--x-good').trim(), css.getPropertyValue('--x-bad').trim(), h); return true;
  }
  function drawChart(s) { // Linie in Coinfarbe, oben grün = teuer, unten blau = günstig
    const w = el.chart.clientWidth, h = el.chart.clientHeight - AX; if (!w) return false;
    const c = E.COINS[sel], m = s.market[sel], g = fit(el.cv, w, h + AX), css = getComputedStyle(root), col = v => css.getPropertyValue(v).trim(), K = kerzen();
    const good = col('--x-good'), bad = col('--x-bad'), ink = col('--x-ink'), mute = col('--x-mute'), panel = col('--x-panel'), cool = col('--x-cool'), gold = col('--x-gold');
    const F = fenster(s), alt = bis != null, R = platz(g, m), X = q => (w - R) * (q - F.l) / F.span, [, , t, g1] = IV[iv], G = K ? 0 : Trade.LEN[t] * g1, k = K ? kerzenIn(s, F) : Trade.reihe(s, sel, t, g1, F.l - 2 * G, F.r + 2 * G); { const q = k[k.length - 1]; if (!K && q.b >= F.n) { q.c = m.p; q.h = Math.max(q.h, m.p); q.l = Math.min(q.l, m.p); } }
    const v = K ? [] : linie(k), ps = K ? k.flatMap(q => [q.h, q.l]) : v.filter(([q], j) => (v[j + 1] || v[j])[0] >= F.l && (v[j - 1] || v[j])[0] <= F.r).map(q => q[1]), z = schnitt(s, F.l, F.r);
    let lo = Math.min(...ps), hi = Math.max(...ps); const nah = !alt || hi > m.p * .4 && lo < m.p * 2.5; // lag der Kurs damals ganz woanders, zählt nur er für die Skala, ohne Marken von heute
    if (nah) { lo = Math.min(z.lo * .95, lo); hi = Math.max(z.hi * 1.05, hi); } else if (hi / lo < 1.02) { const q = Math.sqrt(1.02 * lo / hi); lo /= q; hi *= q; }
    // Marken: Einstieg, offene Positionen, Orders. Sie weiten die Skala nur, wenn sie in der Nähe liegen
    const en = entry(s, sel), marks = [], kos = [], hot = col('--x-hot'); if (en) marks.push([en, 'Dein Einstieg ' + kurs(en * c.base), ink]); for (const p of s.x.trade.pos) if (p.c == sel) { marks.push([p.en, `${p.dir > 0 ? 'Long' : 'Short'} ${p.lev}×`, p.dir > 0 ? good : bad]); kos.push([Trade.liqAt(p), 'K.O. ' + kurs(Trade.liqAt(p) * c.base), hot]); if (p.sl) marks.push([p.sl, 'Stop-Loss', bad]); if (p.tp) marks.push([p.tp, 'Take-Profit', good]); }
    { const q = s.x.trade.g[sel]; if (q && s.wallet[sel] > 0) { if (q.sl) marks.push([Trade.stopAt(q), 'Stop-Loss', bad]); if (q.tp) marks.push([Trade.goalAt(q), 'Take-Profit', good]); if (q.tr) marks.push(q.top ? [Trade.trailAt(q), 'Trailing-Stop', bad] : [q.on, 'Trailing-Stop startet', gold]); } }
    for (const o of s.x.trade.ord) if (o.c == sel) marks.push([o.at, Trade.kind(o) + '-Order', gold]); if (side != 'plan' && waits()) marks.push([target(s), 'Orderpreis', gold]);
    if (side == 'hebel' && !kos.length) { const l = levNow(s); for (const dir of [1, -1]) { const p = ko(dir, l, koStart(s)); kos.push([p, `K.O. ${dir > 0 ? 'Long' : 'Short'} ${kurs(p * c.base)}`, hot]); } } // Vorschau, solange noch nichts offen ist
    if (!nah) marks.length = kos.length = 0; const l0 = lo * .5, h0 = hi * 1.6, r0 = hi - lo; for (const [p] of marks) if (p > l0 && p < h0) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    for (const [p] of kos) if (Math.max(hi, p) - Math.min(lo, p) < r0 * 2.2) { lo = Math.min(lo, p); hi = Math.max(hi, p); }
    const pad = (hi / lo) ** .07; lo /= pad; hi *= pad;
    for (const q of kos) { if (q[0] < lo) { q[1] += ' ↓'; q[0] = lo * pad ** .3; } else if (q[0] > hi) { q[1] += ' ↑'; q[0] = hi / pad ** .3; } marks.push(q); } // liegt die Schwelle weit weg, steht sie am Rand mit Pfeil
    const Y = p => h - Math.log(p / lo) / Math.log(hi / lo) * h; // logarithmisch: gleiche Prozente sehen überall gleich groß aus
    pts = K ? k.map(q => [X((q.a + q.b) / 2), Y(q.c), q.c, q.bis, { ...q, x1: X(q.b) }]) : v.map(([q, p]) => [X(q), Y(p), p, uhr(s, q)]); box = { w, h, sp: F.span / (w - R), x1: alt ? w - R : w };
    const y1 = Math.max(0, Y(z.hi)), y2 = Math.min(h, Y(z.lo)); g.globalAlpha = .13; g.fillStyle = good; g.fillRect(0, 0, w, y1); g.fillStyle = cool; g.fillRect(0, y2, w, h - y2); g.globalAlpha = 1; achse(g, w, h, uhr(s, F.l), uhr(s, F.r), t => X(schritt(s, t)), ink, mute); g.lineJoin = g.lineCap = 'round';
    const dash = (y, color, ds) => { g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash(ds); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.setLineDash([]); };
    g.globalAlpha = .6; dash(Y(z.avg), mute, [2, 6]); g.globalAlpha = 1;
    const path = () => { g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); }, [x, y] = pts[pts.length - 1];
    g.save(); g.beginPath(); g.rect(0, 0, alt ? w - R : w, h); g.clip(); // zurückgeblättert endet der Verlauf vor dem Feld mit dem Livekurs
    if (K) bars(g, k.map(q => [X(q.a), X(q.b), Y(q.o), Y(q.h), Y(q.l), Y(q.c)]), good, bad); else {
    path(); g.lineTo(x, h); g.lineTo(pts[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, c.color + '55'); f.addColorStop(1, c.color + '00'); g.fillStyle = f; g.fill();
    path(); g.strokeStyle = c.color; g.lineWidth = 2.5; g.stroke(); } g.restore();
    const vis = marks.filter(q => q[0] >= lo && q[0] <= hi).sort((a, b) => b[0] - a[0]); for (const [p, , color] of vis) dash(Y(p), color, color == hot ? [] : [7, 5]);
    g.font = '500 13px Rubik,system-ui,sans-serif'; const label = (t, x, y, color, al) => { g.textAlign = al; g.lineWidth = 4; g.strokeStyle = panel; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); };
    if (y1 > 18) label('teuer', 12, Math.min(y1 - 6, 17), good, 'left'); if (h - y2 > 18) label('günstig', 12, h - 7, cool, 'left'); label('Schnitt ' + kurs(z.avg * c.base), 12, Y(z.avg) - 6, mute, 'left');
    // Beschriftungen nie übereinander und nie auf dem Livekurs: was über ihm liegt, weicht nach oben aus, der Rest nach unten
    const ys = [], ly = Math.max(12, Math.min(h - 12, Y(m.p))); let up = ly - 15, dn = ly + 25; const below = []; for (let j = vis.length - 1; j >= 0; j--) { const t = Y(vis[j][0]) - 6; if (vis[j][0] < m.p || Math.min(up, t) < 14) below.push(j); else { ys[j] = Math.min(up, t); up = ys[j] - 18; } }
    for (const j of below.sort((a, b) => a - b)) { ys[j] = Math.max(dn, Y(vis[j][0]) - 6); dn = ys[j] + 18; } for (let k = below.length - 1, m = h - 6; k >= 0; k--, m -= 18) ys[below[k]] = Math.min(ys[below[k]], m);
    vis.forEach(([, t, color], j) => { const ty = ys[j]; if (color == hot) { const b = g.measureText(t).width; g.fillStyle = hot; g.beginPath(); g.rect(w - 15 - b, ty - 13, b + 10, 18); g.fill(); g.textAlign = 'right'; g.fillStyle = '#2b0d0d'; g.fillText(t, w - 10, ty); } else label(t, w - 10, ty, color, 'right'); });
    live(g, alt || K ? w - R : x, Y(m.p), m, good, bad, h); return true;
  }
  // ---------- Verlauf ansehen: Maus zeigt den Kurs, Ziehen blättert. Mit dem Finger: Tippen oder Halten zeigt den Kurs, Wischen blättert ----------
  const still = () => { scrubX = null; clearTimeout(zeigT); el.scrub?.classList.remove('ex-on'); }, halt = () => { cancelAnimationFrame(rs); rs = 0; };
  function scrub(e) { clearTimeout(zeigT); scrubX = e.clientX - el.chart.getBoundingClientRect().left; drawScrub(); }
  function zeichne() { const s = api.s(); alles() ? drawAll(s) : drawChart(s); knopf(); drawScrub(); }
  function knopf() {
    const a = bis != null && !alles(), K = kerzen(); el.jetzt.classList.toggle('ex-hide', !a); el.tipp.classList.toggle('ex-hide', a); el.tipp.style.visibility = alles() ? 'hidden' : ''; set(el.tipp, K ? `1 Kerze = ${IK[ivK][3].replace('Sekunden', 'Sek.')}` : 'Ziehen zeigt früher');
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
    if (alles()) z = datum(t, alter < 4e7); else if (q) { const a = new Date(q.von), l = new Date(q.bis - 6e4 * 60 * 12), v = tagNr(new Date()) - tagNr(a); z = ivK < TAG1 ? `${wann(q.von, sek).replace(' Uhr', '')} bis ${zeit(d, sek)} Uhr` : ivK == TAG1 ? v == 0 ? 'Heute' : v == 1 ? 'Gestern' : tag(a) : ivK == WOCHE ? `${tag(a, a.getFullYear() != l.getFullYear())} bis ${tag(l)}` : `${MON[a.getMonth()]} ${a.getFullYear()}`; }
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
  const HINT = { spot: 'Günstig kaufen, teuer verkaufen.', hebel: 'Long gewinnt, wenn der Kurs steigt. Short gewinnt, wenn er fällt.', plan: 'Legt jede Minute einen Teil deines Geldes in dieser Währung an.' };
  const fill = (f, v, t = feld(v)) => { if (document.activeElement == f) return; if (f._v !== t) f.value = f._v = t; }; // nicht beim Tippen überschreiben
  const weg = (v, q) => v ? `${Math.abs(v / q - 1) < .1 ? (Math.abs(v / q - 1) * 100).toFixed(1).replace('.', ',') : Math.round(Math.abs(v / q - 1) * 100)} % ${v < q ? 'unter' : 'über'} dem Kurs` : 'aus';
  const proz = v => (v * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const unruhe = s => { const l = s.x.trade.k[sel].a.slice(-90); let r = 0; for (let i = 0; i < l.length; i += 3) r += l[i] / l[i + 1] - 1; return l.length ? r / (l.length / 3) : 0; }; // mittlere Schwankung einer Kerze von 10 Sekunden
  function trailing(s, has) { // Trailing-Stop im Bestand
    const g = s.x.trade.g[sel] || {}, b = E.COINS[sel].base, at = Trade.trailAt(g), F = a => root.querySelector(`[data-w${a}]`), t = F('tr'), o = F('on');
    fill(t, 0, g.tr ? (g.tr * 100).toLocaleString('de-DE', { maximumFractionDigits: 2 }) : ''); fill(o, (g.on || 0) * b); vis(t.nextElementSibling.nextElementSibling, g.tr); vis(o.nextElementSibling.nextElementSibling, g.on); vis(el.onB, g.tr);
    set(el.trT, !g.tr ? 'aus' : at ? `verkauft bei ${kurs(at * b)}` : 'wartet'); set(el.onT, !g.on ? 'sofort' : g.top ? 'läuft' : weg(g.on, s.market[sel].p));
    const u = g.tr ? unruhe(s) : 0; set(el.trI, !g.tr ? 'Zieht nach oben mit, wenn der Kurs steigt. Fällt der Kurs um den Abstand unter seinen Höchststand, wird verkauft.'
      : [!has ? `Startet nach deinem nächsten Kauf${g.on ? `, sobald der Kurs ${kurs(g.on * b)} erreicht` : ''}.` : at ? `Höchststand ${kurs(g.top * b)}. Steigt der Kurs, zieht der Verkaufspreis nach. Er sinkt nie.` : `Startet, sobald der Kurs ${kurs(g.on * b)} erreicht.`, g.tr < u ? `Sehr eng: ${E.COINS[sel].name} schwankt gerade etwa ${proz(u)} % in 10 Sekunden.` : ''].filter(Boolean).join(' '));
  }
  function deal(s, d) {
    const w = waits(), lv = side == 'hebel', c = E.COINS[sel], room = E.buyRoom(s, d, sel), has = s.wallet[sel] > 0, val = net(s, d, sel) * pct / 100, win = val - s.paid[sel] * pct / 100, max = Trade.maxLev(s), l = levNow(s), wo = k => `${Trade.kind({ k, up: dist > 0 })} bei ${kurs(target(s) * c.base)}`; // Beschriftung der Knöpfe bei Limit- und Stop-Order
    press('side', side); set(el.hint, side == 'plan' ? HINT.plan : HINT[side]); for (const [n, v] of [['own', !lv], ['levB', lv], ['riskB', lv], ['pctB', side != 'plan'], ['planB', side == 'plan'], ['moreB', side != 'plan'], ['deal', side != 'plan'], ['moreC', more], ['distB', how == 'kurs'], ['autoB', side != 'plan']]) vis(el[n], v);
    if (side == 'plan') { const v = s.x.trade.plan[sel] || 0; press('plan', v); set(el.planT, v ? `gerade ${eur(Math.min(s.eur * v, room))}` : 'aus'); return; }
    attr(el.moreF, 'aria-expanded', more); press('how', how); set(el.moreT, more ? 'Weniger Einstellungen' : 'Limit- und Stop-Order');
    if (+el.dist.value != dist) el.dist.value = dist; el.dist.style.setProperty('--v', dist + 50 + '%'); set(el.distT, `${kurs(target(s) * c.base)} (${dist > 0 ? '+' : '−'}${Math.abs(dist)} %)`);
    { const g = lv ? wants() : s.x.trade.g[sel] || {}, q = koStart(s); for (const a of ['sl', 'tp']) { const v = g[a] || 0, f = root.querySelector(`.ex-auto [data-w${a}]`); fill(f, v * c.base); set(el[a + 'T'], weg(v, lv ? q : s.market[sel].p)); vis(f.nextElementSibling.nextElementSibling, v); }
      set(el.autoT, lv ? 'Gilt für deine nächste Position. Leer lassen heißt aus.' : has ? 'Verkauft deinen ganzen Bestand, einmalig. Leer lassen heißt aus.' : 'Gilt ab deinem nächsten Kauf. Leer lassen heißt aus.'); }
    vis(el.trB, !lv); if (!lv) trailing(s, has);
    if (lv) {
      const e = Trade.room(s, d, sel, l) * pct / 100, no = !w && (e < .01 || s.x.trade.pos.length >= Trade.Z.maxPos); press('lev', l); root.querySelectorAll('[data-lev]').forEach(b => { const x = +b.dataset.lev > max; if (b.disabled !== x) b.disabled = x; });
      { const en = koStart(s); for (const [dir, a, b] of [[1, el.koL, el.koLp], [-1, el.koS, el.koSp]]) { const p = ko(dir, l, en); set(a, kurs(p * c.base)); set(b, `${perc(p / en - 1)} entfernt`); } }
      { const on = s.x.trade.risk, h = Trade.holdRate(l) * 100; attr(el.riskS, 'aria-checked', on); set(el.riskT, on ? Trade.tipped(s, sel) ? 'Hier läuft gerade ein Insider-Tipp. Damit niemand etwas merkt, gilt solange das normale Limit.' : 'Du darfst bis zur Hälfte deines Geldes setzen, auch über dem Limit. Beim K.O. ist der Einsatz weg.' : 'Setze bis zur Hälfte deines Geldes, auch über dem Limit.'); set(el.holdT, h ? `Haltekosten: ${h.toFixed(h < 1 ? 2 : 1).replace('.', ',')} % vom Einsatz je Minute` : 'Ohne Hebel keine Haltekosten'); }
      set(el.levT, max < 10 ? 'mehr nach dem Umzug' : `${l}× Gewinn und Verlust`); set(el.pctL, 'Dein Einsatz'); set(el.out, w ? pct + ' %' : `${eur(e)}`);
      attr(el.buy, 'aria-disabled', no); attr(el.sell, 'aria-disabled', no); el.buy.classList.add('ex-long'); el.sell.classList.add('ex-short'); el.sell.classList.remove('ex-win'); el.sell._w = null;
      set(el.buyH, 'Long'); set(el.sellH, 'Short'); const t = no && !w ? s.eur < 1 ? 'kein Geld' : 'Handelslimit voll' : null; set(el.buyT, w ? wo('long') : t || 'Kurs steigt'); set(el.sellT, w ? wo('short') : t || 'Kurs fällt'); return;
    }
    set(el.pctL, 'Menge'); set(el.out, pct + ' %'); el.buy.classList.remove('ex-long'); el.sell.classList.remove('ex-short'); set(el.buyH, 'Kaufen'); set(el.sellH, 'Verkaufen');
    if (w) { attr(el.buy, 'aria-disabled', false); attr(el.sell, 'aria-disabled', false); set(el.buyT, wo('buy')); set(el.sellT, wo('sell')); return; }
    attr(el.buy, 'aria-disabled', room < .01); set(el.buyT, room >= .01 ? 'für ' + eur(room * pct / 100) : s.eur < .01 ? 'kein Geld' : 'Handelslimit voll');
    attr(el.sell, 'aria-disabled', !has); const wi = has && win >= .005; if (el.sell._w !== wi) el.sell.classList.toggle('ex-win', el.sell._w = wi); set(el.sellT, has ? 'für ' + eur(val) : 'kein Bestand');
  }
  const KIND = { buy: 'Kaufen', sell: 'Verkaufen', long: 'Long', short: 'Short' }, WHY = { hand: '', sl: 'Stop-Loss', tp: 'Take-Profit', trail: 'Trailing-Stop', liq: 'K.O.' };
  function positions(s, d) { // offene Positionen und Orders aller Währungen
    const x = s.x.trade, k = [edit, ...x.pos.map(p => p.id), 'o', ...x.ord.map(o => o.id), 'l', x.st.n].join();
    if (k != posKey && !(document.activeElement?.closest?.('.ex-edit') && x.pos.some(p => p.id == edit))) { // nicht neu aufbauen, während dort getippt wird
      posKey = k; vis(el.poss, x.pos.length + x.ord.length);
      el.poss.innerHTML = x.pos.map(p => { const c = E.COINS[p.c]; return `<div class="ex-pos1">${coinHtml(c)}<div><b><span class="ex-tag ${p.dir > 0 ? 'ex-l' : 'ex-r'}" style="display:inline-block">${p.dir > 0 ? 'Long' : 'Short'} ${p.lev}×</span></b><span>${c.name}</span></div><div class="ex-w1"><b data-w="${p.id}"></b><span data-r="${p.id}"></span></div><button data-close="${p.id}">Schließen</button><p class="ex-kl"><span>Einsatz</span><span data-n="${p.id}"></span><span>K.O. bei <b data-o="${p.id}">${kurs(Trade.liqAt(p) * c.base)}</b></span><span data-k="${p.id}"></span><span>Einstieg ${kurs(p.en * c.base)}</span><span data-s="${p.id}" style="white-space:pre"></span>${p.lev > 1 ? `<span>Haltekosten</span><span data-h="${p.id}"></span>` : ''}</p><button class="ex-ed" data-edit="${p.id}" aria-expanded="${p.id == edit}">${p.id == edit ? 'Fertig' : 'Stop-Loss und Take-Profit ändern'}</button>${p.id == edit ? `<div class="ex-form ex-edit">${wunsch('sl', 'Stop-Loss bei', p.id)}${wunsch('tp', 'Take-Profit bei', p.id)}</div>` : ''}</div>`; }).join('')
        + x.ord.map(o => { const c = E.COINS[o.c]; return `<div class="ex-pos1">${coinHtml(c)}<div><b>${KIND[o.k]} ${c.id}${o.lev > 1 && (o.k == 'long' || o.k == 'short') ? ` ${o.lev}×` : ''}</b><span>${Trade.kind(o)} bei ${kurs(o.at * c.base)}</span></div><div class="ex-w1"><span>${Math.round(o.f * 100)} %</span></div><button data-cancel="${o.id}" aria-label="Order stornieren">Stornieren</button>${o.k == 'long' || o.k == 'short' ? `<p class="ex-kl"><span>K.O. dann bei <b>${kurs(ko(o.k == 'long' ? 1 : -1, o.lev, o.at) * c.base)}</b></span></p>` : ''}</div>`; }).join('');
      vis(el.histX, x.log.length); vis(el.hist, x.log.length); el.hist.innerHTML = x.log.slice(0, 6).map(l => `<div><span>${l.dir > 0 ? 'Long' : 'Short'} ${l.lev}× ${E.COINS[l.c].id} <span class="ex-s ex-mute">${WHY[l.why] || ''}</span></span><span class="${l.win >= 0 ? 'ex-up' : 'ex-down'}">${plus(l.win)}</span></div>`).join('');
      el.poss._n = Object.fromEntries(x.pos.map(p => [p.id, ['n', 'w', 'r', 'k', 's', 'o', 'h'].map(a => el.poss.querySelector(`[data-${a}="${p.id}"]`))]));
    }
    for (const p of x.pos) { if (!el.poss._n?.[p.id]) continue; if (p.id == edit) for (const a of ['sl', 'tp']) { const f = el.poss.querySelector(`[data-w${a}]`); if (f) { fill(f, p[a] * E.COINS[p.c].base); set(el.poss.querySelector(`[data-f$="${a}T"]`), weg(p[a], s.market[p.c].p)); vis(f.nextElementSibling.nextElementSibling, p[a]); } }
      const [n, w, r, k, z, o, h] = el.poss._n[p.id], q = Trade.net(s, d, p) - p.m - p.fee; set(n, eur(p.m)); set(o, kurs(Trade.liqAt(p) * E.COINS[p.c].base)); if (h) set(h, `−${eur(p.hold || 0)}`); set(k, `${perc(Trade.liqAt(p) / s.market[p.c].p - 1)} entfernt`); set(z, [p.sl && `Stop-Loss ${kurs(p.sl * E.COINS[p.c].base)}`, p.tp && `Take-Profit ${kurs(p.tp * E.COINS[p.c].base)}`].filter(Boolean).join('\n') || 'Kein Stop-Loss'); set(w, plus(q)); tone(w, q); set(r, perc(q / p.m, 0)); }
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
    if (!root) return; const s = api.s(), d = api.d(); if (!E.tradable(s, sel)) { sel = first(s); showCoin(); }
    let depot = 0; const cs = kerzen() ? IV[5] : IV[iv]; // bei Kerzen steht oben wie an der Börse die Änderung in 24 Stunden
    items.forEach((it, i) => {
      const open = E.tradable(s, i), v = E.holdVal(s, i); depot += v; if (it.open !== open) { it.open = open; it.b.classList.toggle('ex-hide', !open); } if (!open) return;
      attr(it.b, 'aria-current', i == sel); const q = change(s, i); set(it.c, perc(q)); tone(it.c, Math.abs(q) < .0005 ? 0 : q); it.b.classList.toggle('ex-has', s.wallet[i] > 0 || s.x.trade.pos.some(p => p.c == i));
    });
    for (const p of s.x.trade.pos) depot += Trade.net(s, d, p);
    set(el.konto, eur(s.eur)); set(el.depot, eur(depot)); set(el.trade, plus(s.tradeSum)); tone(el.trade, Math.abs(s.tradeSum) < .005 ? 0 : s.tradeSum); news(s, d);
    // gewählte Währung
    const c = E.COINS[sel], m = s.market[sel], has = s.wallet[sel] > 0, win = net(s, d, sel) - s.paid[sel];
    const k = [stamp(m), entry(s, sel).toPrecision(3), sel, iv, art, JSON.stringify(s.x.trade.g[sel] || 0), s.x.trade.n, s.x.trade.ord.length, side, ivK, waits() ? dist : '', levNow(s), s.x.trade.pos.map(p => p.id + ':' + p.sl.toPrecision(4) + ':' + p.tp.toPrecision(4))].join();
    if (key != k) {
      const q = alles() ? 0 : change(s, sel, cs[1]);
      set(el.price, kurs(E.price(s, sel))); set(el.chg, `${perc(q)} in ${!kerzen() && iv > 5 ? ['7 Tagen', '30 Tagen', '1 Jahr'][iv - 6] : ago(cs[1])}`); if (alles()) set(el.chg, `seit ${datum(Date.parse(c.born))}`); tone(el.chg, Math.abs(q) < .0005 ? 0 : q);
      const f = fenster(s, true), zs = schnitt(s, f.l, f.r), r = m.p / zs.avg - 1, zo = m.p < zs.lo ? -1 : m.p > zs.hi ? 1 : 0, md = E.mood(s, sel), t = m.p >= m.ath * .995 && m.ath > 1.05 ? 'Allzeithoch' : zo ? `${zo < 0 ? 'Günstig' : 'Teuer'}, ${Math.abs(r * 100).toFixed(0)} % ${r < 0 ? 'unter' : 'über'} Schnitt` : md.name; set(el.mood, t); set(el.vola, E.volName(sel)); tone(el.mood, zo ? -zo : md.id == 'ruhig' ? 0 : md.dir);
      press('iv', iv); press('ivk', ivK); press('art', art);
      attr(el.chart, 'aria-label', `Kursverlauf ${c.name}, aktuell ${kurs(E.price(s, sel))}, ${t}`); if (alles() ? drawAll(s) : drawChart(s)) key = k; knopf(); drawScrub();
    }
    set(el.hold, has ? eur(E.holdVal(s, sel)) : 'keiner'); set(el.amt, has ? `${amount(s.wallet[sel])} ${c.id}` : ''); set(el.gain, has ? `${plus(win)}${s.paid[sel] > 0 ? ` (${perc(win / s.paid[sel])})` : ''}` : ''); tone(el.gain, Math.abs(win) < .005 ? 0 : win);
    deal(s, d); positions(s, d); const fe = side == 'hebel' ? Trade.feeOf(d) : d.fee; set(el.fee, `Gebühr ${(fe * 100).toFixed(fe < .01 ? 2 : 1).replace('.', ',')} %${side == 'hebel' ? ' auf Einsatz mal Hebel' : d.sell > 1.0001 ? `, Verkaufsbonus ${perc(d.sell - 1)}` : ''}`);
    const u = Math.min(1, (s.paid[sel] + Trade.bound(s, sel)) / d.tradeCap), us = u.toFixed(3); if (el.barI._u !== us) { el.barI._u = us; el.barI.style.transform = `scaleX(${us})`; el.bar.classList.toggle('ex-full', u > .995); }
    set(el.lim, side == 'hebel' && s.x.trade.risk && !Trade.tipped(s, sel) ? 'Volles Risiko: gilt gerade nicht' : `${eur(s.paid[sel] + Trade.bound(s, sel))} von ${eur(d.tradeCap)}`);
    const dig = s.coin == sel; attr(el.dig, 'aria-pressed', dig); set(el.digT, dig ? 'Wird gerade geschürft' : 'Diese Währung schürfen'); set(el.digY, `Ertrag beim jetzigen Kurs ×${E.mineRate(s, sel).toFixed(2).replace('.', ',')}`);
    set(el.halt, s.auto ? 'Geschürfte Coins' : `Geschürfte Coins, ab ${eur(d.tradeCap * E.B.holdCap)} wird der Rest sofort verkauft`);
    attr(el.auto1, 'aria-pressed', !!s.auto); attr(el.auto0, 'aria-pressed', !s.auto);
    bot(s, d);
  }
  function log(e) { if (!e || !E.COINS[e.c] || e.sell == null) return; logDirty = true; logs.unshift({ c: e.c, dir: e.dir, win: +e.win || 0, t: Date.now() }); logs.length = Math.min(logs.length, 6); }

  return { mount, update, unmount, log, select, layout };
})();
