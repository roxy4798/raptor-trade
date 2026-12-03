/* Raptor v23 — verified-data Deep-Dive Terminal.
   All displayed figures derive from the original snapshot. The level map
   compares exported values; it deliberately does NOT simulate price history. */
(()=>{'use strict';
const D=window.RAPTOR_DATA||{};
const S=(D.signals||[]).slice().sort((a,b)=>Number(b.close_ts)-Number(a.close_ts));
const L=window.RaptorLang||{get:()=>"en",useWIB:()=>false,onChange:()=>{}};
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const nodes={section:$('#deep-terminal'),top:$('#ddt-top-metrics'),search:$('#ddt-search'),filters:$('#ddt-filters'),list:$('#ddt-list'),detail:$('#ddt-detail'),gauges:$('#ddt-gauges'),recent:$('#ddt-recent')};
if(!S.length||!nodes.section)return;
const lang=()=>L.get()==='id'?'id':'en';
const id=()=>lang()==='id';
const T={
 en:{kicker:'00 / ADVANCED INTELLIGENCE',heading:'Deep-Dive Terminal',meta:'VERIFIED SNAPSHOT / READ ONLY',finder:'SIGNAL EXPLORER',search:'Search symbol...',all:'All',long:'Long',short:'Short',high:'RVOL ≥ 3x',noData:'No +4H result yet',scope:'Snapshot, not live',universe:'Eligible universe',signals:'Closed 4H signals',bias:'Signal directions',cycle:'Next 4H grid close',contracts:'contracts at export',wsmonitored:'WS-monitored',verified:'Historical 4H snapshot',derived:'Within these exported alerts',count:'in this snapshot',scan:'Grid timing only · not scanner status',review:'SIGNAL INSPECTOR',noResults:'No matching signal. Try a different filter.',close:'Signal close',market:'Market',volume:'Relative volume',breakout:'Breakout margin',direction:'Direction',quality:'RVOL classification',historical:'HISTORICAL DATA · READ ONLY',source:'Official PNG',levels:'Signal Levels',sourceDesc:'Original chart generated at export. This is an image, not a live feed.',levelDesc:'Interactive comparison of actual exported price levels. No historical candles are estimated or invented.',open:'Open',entry:'Close',ema20:'EMA 20',ema50:'EMA 50',breakoutLevel:'Breakout level',chartNote:'Prices and levels are from this signal snapshot.',openDetail:'Open complete signal detail',levelInstruction:'Select a level to inspect its value',vsClose:'vs close',levelsSync:'Same levels, colours and values as the lines on the LIVE 4H tab',unavailable:'Not available',indicators:'EMA 20 · EMA 50 · breakout level · 4H close',tracker:'+4H',notEvaluated:'No +4H result yet · not a losing signal',gauge:'Signal distribution',directionMix:'Direction within alerts',volumeMix:'RVOL ≥ 3x',normalVolume:'RVOL below 3x',recent:'Recently exported alerts',pick:'Select to inspect',noNew:'No new data after export',last:'Latest in snapshot',snapshot:'Original timestamp',live:'LIVE 4H',liveDesc:'Real Binance Futures 4H candlesticks · latest candle can be open · historical signal remains pinned.',wibChart:'Chart PNG contains its original WIB labels',mobileList:'Scroll to explore the signal list',titleLong:'Long',titleShort:'Short',dataNote:'The source contains LONG alerts only. No SHORT signals have been fabricated.',format:'Signal data only · no execution'},
 id:{kicker:'00 / INTELIJEN LANJUTAN',heading:'Terminal Deep-Dive',meta:'SNAPSHOT TERVERIFIKASI / HANYA BACA',finder:'JELAJAH SINYAL',search:'Cari simbol...',all:'Semua',long:'Long',short:'Short',high:'RVOL ≥ 3x',noData:'Belum ada hasil +4H',scope:'Snapshot, bukan live',universe:'Universe memenuhi syarat',signals:'Sinyal 4J tertutup',bias:'Arah sinyal',cycle:'Tutup grid 4J berikutnya',contracts:'kontrak saat ekspor',wsmonitored:'Dipantau WS',verified:'Snapshot 4J historis',derived:'Dalam alert yang diekspor',count:'pada snapshot ini',scan:'Hanya waktu grid · bukan status scanner',review:'INSPEKTOR SINYAL',noResults:'Tidak ada sinyal yang cocok. Coba filter lain.',close:'Harga tutup sinyal',market:'Market',volume:'Volume relatif',breakout:'Margin breakout',direction:'Arah',quality:'Klasifikasi RVOL',historical:'DATA HISTORIS · HANYA BACA',source:'PNG Resmi',levels:'Level Sinyal',sourceDesc:'Chart asli saat ekspor. Ini adalah gambar, bukan feed live.',levelDesc:'Perbandingan interaktif level harga asli dari ekspor. Tidak ada candle historis yang direkayasa.',open:'Open',entry:'Close',ema20:'EMA 20',ema50:'EMA 50',breakoutLevel:'Level breakout',chartNote:'Harga dan level berasal dari snapshot sinyal ini.',openDetail:'Buka detail sinyal lengkap',levelInstruction:'Pilih level untuk melihat nilainya',vsClose:'dari close',levelsSync:'Level, warna, dan nilai yang sama dengan garis di tab LIVE 4H',unavailable:'Tidak tersedia',indicators:'EMA 20 · EMA 50 · level breakout · harga tutup 4J',tracker:'+4H',notEvaluated:'Belum ada hasil +4H · bukan sinyal rugi',gauge:'Distribusi sinyal',directionMix:'Arah dalam alert',volumeMix:'RVOL ≥ 3x',normalVolume:'RVOL di bawah 3x',recent:'Alert historis terbaru',pick:'Pilih untuk melihat',noNew:'Tidak ada data baru setelah ekspor',last:'Terbaru di snapshot',snapshot:'Timestamp asli',live:'LIVE 4J',liveDesc:'Candlestick 4J Binance Futures asli · candle terakhir mungkin masih berjalan · sinyal historis tetap ditandai.',wibChart:'PNG chart memuat label WIB aslinya',mobileList:'Geser untuk menjelajahi daftar sinyal',titleLong:'Long',titleShort:'Short',dataNote:'Sumber hanya memuat alert LONG. Tidak ada sinyal SHORT yang direkayasa.',format:'Hanya data sinyal · tanpa eksekusi'}
};
const t=k=>(T[lang()]||T.en)[k]||T.en[k]||k;
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fin=n=>typeof n==='number'&&Number.isFinite(n);
const num=(n,d=2)=>fin(n)?n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
/* v40b (25 Nov 2026): money() used to force fixed decimals by magnitude
   band (>=100 -> 2dp, >=1 -> 4dp, <1 -> 6dp), padding tick-aligned closes
   with trailing zeros ($97.8500, $0.062970). It now mirrors the main
   table's fmtPrice (app.js) / fmt_price (build.py) — one price format
   across the product. The '—' fallback for non-finite values is kept. */
const money=n=>{ if(!fin(n)) return '—'; const a=Math.abs(n); if(a>=10000) return '$'+n.toLocaleString('en-US',{maximumFractionDigits:0}); if(a>=100) return '$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); return '$'+String(Number(n.toPrecision(6))); };
const pct=n=>fin(n)?(n>0?'+':'')+num(n,2)+'%':'—';
const dir=s=>{const v=String(s.direction||s.side||s.signal_id||'').toUpperCase();return v.includes('SHORT')?'SHORT':'LONG'};
const time=s=>id()?`${s.close_wib} WIB`:`${s.close_utc} UTC`;
/* v43 (25 Nov 2026, Raka: no +30m anywhere): "no return" now means no
   EVALUATED +4H result — the tracker r30 check is gone. */
const noReturn=s=>{const h=(s.tf||{}).h4||{};return h.status!=='evaluated'||!fin(h.return_pct);};
/* v41: the focus metric is the +4H return (was Tracker +30m) — frozen
   when evaluated, live when it is the nearest pending horizon, "—"
   otherwise. Same cell rule as the main table; the live span is
   filled by live-prices.js (MutationObserver picks it up) and the
   .tf-value.tf-live wrapper gives it the green dot. */
const tfLiveKey=s=>{for(const k of ['h4','h12','h1d','h2d','h3d','h1w']){const h=(s.tf||{})[k]||{};if(h.status==='pending')return k;}return null;};
const tf4hHtml=s=>{const h=(s.tf||{}).h4||{};if(h.status==='evaluated'&&fin(h.return_pct))return pct(h.return_pct);if(tfLiveKey(s)==='h4')return '<span class="tf-value tf-live"><span data-live-symbol="'+esc(s.symbol)+'" data-live-market="'+esc(s.market||'USD-M')+'" data-live-close="'+(s.price??'')+'" data-live-mode="pct" data-live-compact="1">…</span></span>';return '—';};
const rvolHigh=s=>fin(s.rvol)&&s.rvol>=3;
const snapshot=()=>S[0];
const state={search:'',filter:'all',selected:S[0].signal_id,mode:'live',focusLevel:'entry'};
function filtered(){return S.filter(s=>{
 const match=!state.search||`${s.symbol} ${s.market}`.toLowerCase().includes(state.search);
 const f=state.filter==='all'||(state.filter==='long'&&dir(s)==='LONG')||(state.filter==='short'&&dir(s)==='SHORT')||(state.filter==='high'&&rvolHigh(s))||(state.filter==='nodata'&&noReturn(s));
 return match&&f;
});}
const selected=()=>S.find(s=>s.signal_id===state.selected)||S[0];
function nextGrid(){const d=new Date(),hour=d.getUTCHours(),n=(Math.floor(hour/4)+1)*4;return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),n,0,0));}
function duration(ms){let t=Math.max(0,Math.floor(ms/1000));return [Math.floor(t/3600),Math.floor((t%3600)/60),t%60].map(n=>String(n).padStart(2,'0')).join(':')}
function upcoming(){const d=nextGrid(),fmt=new Intl.DateTimeFormat(id()?'id-ID':'en-GB',{timeZone:id()?'Asia/Jakarta':'UTC',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});return `${fmt.format(d)} ${id()?'WIB':'UTC'}`}
function tag(s){let d=dir(s),rv=rvolHigh(s);return `<span class="v23-tag ${d==='LONG'?'v23-long':'v23-short'}">${d}</span><span class="v23-tag ${rv?'v23-high':'v23-normal'}">RVOL ${fin(s.rvol)?num(s.rvol,2)+'×':'—'}</span>`}
function metric(label,value,sub=''){return `<div class="v23-stat"><span>${esc(label)}</span><strong>${value}</strong><small>${esc(sub)}</small></div>`}
function renderTop(){
 const long=S.filter(s=>dir(s)==='LONG').length,short=S.length-long;
 nodes.top.innerHTML=
 metric(t('universe'),num(D.kpis?.universe_total??D.health?.universe_total??D.meta?.universe_n??0,0),t('contracts')+' · '+num(D.kpis?.eligible??D.health?.eligible??0,0)+' '+t('wsmonitored'))+
 metric(t('signals'),String(S.length).padStart(2,'0'),t('verified'))+
 metric(t('bias'),`<span class="v23-green">${S.length?num(long/S.length*100,0):'0'}%</span><span class="v23-small">${t('titleLong')}</span>`,`${long} LONG · ${short} SHORT`)+
 `<div class="v23-stat"><span>${esc(t('cycle'))}</span><strong id="v23-timer">${duration(nextGrid()-Date.now())}</strong><small id="v23-next-close" title="${esc(t('scan'))}">${esc(upcoming())}</small></div>`;
}
function tickTimer(){const el=$('#v23-timer');if(el)el.textContent=duration(nextGrid()-Date.now());const c=$('#v23-next-close');if(c)c.textContent=upcoming();}
function renderFilters(){const types=[['all',t('all'),S.length],['long',t('long'),S.filter(s=>dir(s)==='LONG').length],['short',t('short'),S.filter(s=>dir(s)==='SHORT').length],['high',t('high'),S.filter(rvolHigh).length],['nodata',t('noData'),S.filter(noReturn).length]];
 nodes.filters.innerHTML=types.map(([k,l,n])=>`<button type="button" class="ddt-filter" data-filter="${k}" aria-pressed="${String(k===state.filter)}" ${n===0?'disabled':''}>${esc(l)} <span>${n}</span></button>`).join('');
 $$('.ddt-filter',nodes.filters).forEach(b=>b.addEventListener('click',()=>{state.filter=b.dataset.filter;let list=filtered();if(list.length&&!list.some(s=>s.signal_id===state.selected))state.selected=list[0].signal_id;renderFilters();renderList();if(list.length)renderDetail();else nodes.detail.innerHTML=`<p class="ddt-empty">${esc(t('noResults'))}</p>`;}));
}
function renderList(){const list=filtered();if(!list.length){nodes.list.innerHTML=`<p class="ddt-empty">${esc(t('noResults'))}</p>`;return}
 nodes.list.innerHTML=list.map(s=>`<button type="button" class="ddt-item ${s.signal_id===state.selected?'is-active':''}" data-sid="${esc(s.signal_id)}" aria-pressed="${s.signal_id===state.selected}"><span class="ddt-item-main"><span class="ddt-item-head"><strong class="ddt-item-symbol">${esc(s.symbol)}</strong><span class="ddt-item-price">${money(s.price)}</span></span><span class="ddt-item-setup">${esc(time(s))}</span><span class="ddt-item-foot"><span class="ddt-badges">${tag(s)}</span><span class="ddt-item-time">${pct(s.chg_4h)}</span></span></span></button>`).join('');
 $$('.ddt-item',nodes.list).forEach(b=>b.addEventListener('click',()=>{state.selected=b.dataset.sid;state.focusLevel='entry';renderList();renderDetail();if(matchMedia('(max-width:900px)').matches)nodes.detail.scrollIntoView({behavior:document.documentElement.classList.contains('motion-off')?'instant':'smooth',block:'start'});}));
}
/* v42 (25 Nov 2026): level colours are now the LIVE 4H chart's exact line
   colours (signal line #c6ff55, breakout #4dcbff, EMA20 #33d9d0,
   EMA50 #ffa93c) so the Levels tab and the live chart read as one system.
   `short` is the chart-side label (TradingView-style, both languages). */
function levelItems(s){return [
 {id:'entry',name:t('entry'),short:'CLOSE',value:s.price,color:'#c6ff55'},
 {id:'open',name:t('open'),short:'OPEN',value:s.open,color:'#aab6ca'},
 {id:'breakout',name:t('breakoutLevel'),short:'BREAKOUT',value:s.breakout_level,color:'#4dcbff'},
 {id:'ema20',name:'EMA 20',short:'EMA 20',value:s.ema20,color:'#33d9d0'},
 {id:'ema50',name:'EMA 50',short:'EMA 50',value:s.ema50,color:'#ffa93c'}].filter(o=>fin(o.value)&&o.value>0)}
/* v42 (25 Nov 2026): levels redrawn so they read at a glance and match the
   LIVE 4H tab exactly. Every line now carries its own name (left) and a
   value tag (right, TradingView price-scale style) instead of hiding the
   values in the chips below; the left axis showed arbitrary grid values,
   not level values, so it is gone. Colours are the live chart's exact
   line colours. Tags de-collide: levels closer than 22px stack with a
   thin connector to their true price, so tags never print on top of each
   other (the BWET case: open 759.88 vs EMA20 756.08). Chips + readout add
   the distance from the signal close, which is what makes a level
   meaningful. Same values, same money() format, same interaction. */
function makeMap(s){const lv=levelItems(s);if(lv.length<2)return `<p class="ddt-empty">${esc(t('unavailable'))}</p>`;
 const values=lv.map(v=>v.value),lo=Math.min(...values),hi=Math.max(...values),pad=Math.max((hi-lo)*.16,Math.abs(hi)*.005,1e-8),min=lo-pad,max=hi+pad;
 const Y=v=>Math.round((max-v)/(max-min)*260+36);
 const plain=v=>money(v).replace('$','');
 const dist=o=>s.price?((o.value-s.price)/s.price*100):NaN;
 /* Tag Y positions: at the true price unless the tags would collide
    (closer than 22px), then stacked downward with a connector elbow;
    shifted back up as a block if the stack would leave the plot. */
 const order=[...lv].sort((a,b)=>b.value-a.value),tagY={};let prev=-1e9;
 order.forEach(o=>{const y=Math.max(Y(o.value),prev+22);tagY[o.id]=y;prev=y;});
 if(prev>286){const sh=prev-286;order.forEach(o=>{tagY[o.id]-=sh;});}
 const points=lv.map(o=>{const y=Y(o.value),ty=tagY[o.id],hitTop=Math.min(y,ty)-11,hitH=Math.abs(y-ty)+22;
  return `<g class="v23-price-level" data-level="${o.id}" style="--level-color:${o.color}" role="button" tabindex="0" aria-label="${esc(o.name)} ${money(o.value)}"><text x="90" y="${y+4}" text-anchor="end" font-family="monospace" font-size="11" font-weight="700" fill="${o.color}">${o.short}</text><line x1="96" x2="556" y1="${y}" y2="${y}" stroke="${o.color}" stroke-width="1.6" stroke-dasharray="${o.id==='entry'?'0':'7 5'}" opacity="${o.id==='entry'?'1':'.65'}"/>${Math.abs(ty-y)>1?`<line x1="556" y1="${y}" x2="562" y2="${ty}" stroke="${o.color}" stroke-width="1" opacity=".55"/>`:''}<rect x="562" y="${ty-10}" width="132" height="20" rx="4" fill="rgba(4,12,20,.92)" stroke="${o.color}" stroke-opacity=".55"/><text x="628" y="${ty+4}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="${o.color}">${plain(o.value)}</text><rect x="0" y="${hitTop}" width="700" height="${hitH}" fill="transparent"/></g>`;}).join('');
 const labels=[...lv].sort((a,b)=>b.value-a.value).map(o=>`<button type="button" class="v23-level-chip" data-level="${o.id}" aria-pressed="${state.focusLevel===o.id}"><i style="background:${o.color}"></i><span>${esc(o.name)}</span><b>${money(o.value)}</b>${o.id==='entry'?'':'<small>'+pct(dist(o))+'</small>'}</button>`).join('');
 const open=lv.find(v=>v.id==='open'),entry=lv.find(v=>v.id==='entry');
 const body=open&&entry?`<rect x="302" y="${Math.min(Y(open.value),Y(entry.value))}" width="46" height="${Math.max(Math.abs(Y(open.value)-Y(entry.value)),2)}" fill="${entry.value>=open.value?'rgba(75,237,176,.38)':'rgba(250,93,117,.38)'}" stroke="${entry.value>=open.value?'#4deeb0':'#fa5d75'}" rx="4"/><text x="325" y="${Math.min(Y(open.value),Y(entry.value))-12}" text-anchor="middle" fill="#9cbed2" font-size="12" font-family="monospace">OPEN → CLOSE ${pct(s.chg_4h)}</text>`:'';
 return `<div class="v23-map"><div class="v23-map-head"><span>${esc(t('levelInstruction'))}</span><strong id="v23-level-readout">${esc(t('entry'))}: ${money(s.price)}</strong></div><svg class="v23-map-svg" viewBox="0 0 700 360" role="img" aria-label="Signal level comparison using exported values"><defs><linearGradient id="v23-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#062230"/><stop offset="100%" stop-color="#030910"/></linearGradient></defs><rect x="0" y="0" width="700" height="360" fill="url(#v23-fill)"/><g stroke="rgba(106,157,182,.15)" stroke-width="1">${Array.from({length:5},(_,i)=>`<line x1="96" y1="${36+i*65}" x2="556" y2="${36+i*65}"/>`).join('')}${Array.from({length:6},(_,i)=>`<line x1="${96+i*92}" y1="36" x2="${96+i*92}" y2="296"/>`).join('')}</g>${body}${points}<text x="350" y="333" fill="#698598" font-size="12" text-anchor="middle" font-family="monospace">${esc(t('chartNote'))}</text></svg><div class="v23-level-list">${labels}</div><p class="v23-levels-sync">${esc(t('levelsSync'))}</p></div>`;
}

function renderDetail(){const s=selected(); const noData=noReturn(s); const lbl=id()?'LABEL WAKTU PNG: WIB':'PNG TIME LABELS: WIB';
 const focus=`<div class="ddt-focus-card"><span class="ddt-focus-kicker">${esc(t('review'))}</span><span class="ddt-focus-time">${esc(time(s))}</span><strong class="ddt-focus-symbol">${esc(s.symbol)}</strong><small class="ddt-focus-market">${esc(s.market||'USD-M')} · 4H</small><div class="ddt-badges">${tag(s)}</div><div class="v23-focus-price">${money(s.price)} <small>${pct(s.chg_4h)} · 4H</small></div><div class="ddt-focus-meta"><div class="m"><span>${esc(t('breakout'))}</span><strong>${pct(s.breakout_margin)}</strong></div><div class="m"><span>${esc(t('volume'))}</span><strong>${num(s.rvol,2)}×</strong></div><div class="m"><span>RSI 4H</span><strong>${num(s.rsi_4h,1)}</strong></div><div class="m"><span>${esc(t('tracker'))}</span><strong>${tf4hHtml(s)}</strong></div></div><p class="v23-focus-note">${esc(noData?t('notEvaluated'):t('verified'))}</p><button type="button" id="v23-open-modal" class="ddt-focus-cta">${esc(t('openDetail'))} <span aria-hidden="true">↗</span></button></div>`;
 const mode=state.mode==='source';
 const source=s.chart?`<div class="ddt-image-frame v23-image-frame"><img src="${esc(s.chart)}" loading="lazy" decoding="async" alt="${esc(t('sourceDesc'))} ${esc(s.symbol)}"/><span class="v23-image-watermark">${lbl}</span></div>`:`<div class="ddt-empty">${esc(t('unavailable'))}</div>`;
 const liveHtml=`<div class="v24-live-shell" id="v24-live-shell" data-sid="${esc(s.signal_id)}"><div class="v24-live-banner"><span class="v24-live-indicator" id="v24-live-status" data-state="connecting">${id()?'MENGHUBUNGKAN DATA 4J...':'CONNECTING 4H DATA...'}</span><span id="v24-live-quote" class="v24-live-quote">—</span></div><div id="v24-live-chart" class="v24-live-chart" role="img" aria-label="Real 4H Binance Futures candles matching the selected historical signal"></div><div class="v24-live-foot"><span id="v24-live-alignment">${id()?'Mencocokkan candle historis…':'Matching historical signal candle…'}</span><a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">Charts by TradingView</a></div></div>`;
 nodes.detail.innerHTML=`<div class="ddt-detail-top">${focus}<div class="ddt-chart-wrap"><div class="ddt-chart-head"><div class="ddt-chart-title"><b>${esc(s.symbol)}</b><small>${esc(s.market||'USD-M')} · 4H · ${esc(t('historical'))}</small></div><div class="ddt-chart-tabs" role="group" aria-label="Chart modes"><button type="button" class="ddt-tab" data-mode="live" aria-pressed="${state.mode==='live'}">${esc(t('live'))}</button><button type="button" class="ddt-tab" data-mode="source" aria-pressed="${mode}">${esc(t('source'))}</button><button type="button" class="ddt-tab" data-mode="levels" aria-pressed="${state.mode==='levels'}">${esc(t('levels'))}</button></div></div><div class="v23-detail-ribbon">${metricMini(t('close'),money(s.price))}${metricMini('EMA 20',money(s.ema20))}${metricMini('EMA 50',money(s.ema50))}${metricMini('RVOL',num(s.rvol,2)+'×')}${metricMini('ATR',pct(s.atr14_pct))}</div><div class="ddt-chart-surface v23-chart-surface ${state.mode==='live'?'v24-live-surface':''}">${state.mode==='live'?liveHtml:(mode?source:makeMap(s))}</div><div class="v23-chart-caption"><span>${esc(state.mode==='live'?t('liveDesc'):(mode?t('sourceDesc'):t('levelDesc')))}</span><span>${esc(t('format'))}</span></div></div></div>`;
 $$('.ddt-tab',nodes.detail).forEach(b=>b.addEventListener('click',()=>{state.mode=b.dataset.mode;renderDetail();}));
 $('#v23-open-modal',nodes.detail)?.addEventListener('click',()=>{const row=$$('#signal-rows tr[data-sid]').find(e=>e.dataset.sid===s.signal_id);if(row)row.click();else document.getElementById('signals')?.scrollIntoView({behavior:'smooth',block:'start'});});
 $$('.v23-level-chip',nodes.detail).forEach(b=>b.addEventListener('click',()=>{state.focusLevel=b.dataset.level;focusLevel(s);}));
 $$('.v23-price-level',nodes.detail).forEach(g=>{g.addEventListener('click',()=>{state.focusLevel=g.dataset.level;focusLevel(s)});g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();state.focusLevel=g.dataset.level;focusLevel(s)}})});
 if(state.mode==='levels')focusLevel(s);
 if(window.RaptorLiveChart) window.RaptorLiveChart.onRender(s,state.mode);
}
function metricMini(name,value){return `<div><span>${esc(name)}</span><strong>${value}</strong></div>`}
function focusLevel(s){const sel=state.focusLevel,lv=levelItems(s).find(l=>l.id===sel);const readout=$('#v23-level-readout',nodes.detail);if(readout){if(!lv)readout.textContent='—';else{const d=s.price&&lv.id!=='entry'?((lv.value-s.price)/s.price*100):NaN;readout.textContent=`${lv.name}: ${money(lv.value)}${fin(d)?' · '+pct(d)+' '+t('vsClose'):''}`;}}$$('.v23-level-chip',nodes.detail).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===sel)));$$('.v23-price-level',nodes.detail).forEach(g=>g.classList.toggle('v23-selected',g.dataset.level===sel));}
function renderGauges(){const long=S.filter(s=>dir(s)==='LONG').length,high=S.filter(rvolHigh).length,p=long/S.length*100,h=high/S.length*100;
 nodes.gauges.innerHTML=`<div class="ddt-card-title"><h3>${esc(t('gauge'))}</h3><small>${S.length} ${esc(t('count'))}</small></div><div class="ddt-gauge-block"><div class="ddt-gauge-item"><div class="ddt-gauge-head"><span>${esc(t('directionMix'))}</span><span class="v">${num(p,1)}% LONG</span></div><div class="ddt-bar"><i style="width:${p}%"></i></div><div class="ddt-legend-chips"><span>${long} LONG</span><span class="negv">${S.length-long} SHORT</span></div></div><div class="ddt-gauge-item"><div class="ddt-gauge-head"><span>${esc(t('volumeMix'))}</span><span class="v">${num(h,1)}%</span></div><div class="ddt-bar"><i style="width:${h}%;background:linear-gradient(90deg,#9485ff,#55b4ff)"></i></div><div class="ddt-legend-chips"><span class="strongv">${high} ${esc(t('volumeMix'))}</span><span class="stdv">${S.length-high} ${esc(t('normalVolume'))}</span></div></div></div><p class="v23-gauge-note">${esc(t('dataNote'))}</p>`;
}
function renderRecent(){nodes.recent.innerHTML=`<div class="ddt-card-title"><h3>${esc(t('recent'))}</h3><small>${esc(t('pick'))}</small></div><div class="ddt-recent-list">${S.slice(0,6).map(s=>`<button type="button" class="ddt-recent-item" data-sid="${esc(s.signal_id)}"><span class="name"><b>${esc(s.symbol)}</b><span>${esc(time(s))}</span></span><span class="px">${money(s.price)}</span><span class="rv">${num(s.rvol,2)}× RVOL</span></button>`).join('')}</div><p class="v23-recent-note">${esc(t('noNew'))}</p>`;
 $$('.ddt-recent-item',nodes.recent).forEach(b=>b.addEventListener('click',()=>{state.selected=b.dataset.sid;state.focusLevel='entry';renderList();renderDetail();nodes.detail.scrollIntoView({behavior:document.documentElement.classList.contains('motion-off')?'instant':'smooth',block:'start'});}));
}
function render(){const heading=$('.ddt-title'),kicker=$('.ddt-kicker'),meta=$('.ddt-meta'),finder=$('.ddt-panel-label');if(heading)heading.innerHTML=esc(t('heading'))+'<span class="section-heading-period">.</span>';if(kicker)kicker.textContent=t('kicker');if(meta)meta.textContent=t('meta');if(finder)finder.textContent=t('finder');nodes.search.placeholder=t('search');nodes.search.setAttribute('aria-label',t('search'));renderTop();renderFilters();renderList();renderDetail();renderGauges();renderRecent();}
nodes.search.addEventListener('input',e=>{state.search=String(e.target.value).trim().toLowerCase();const list=filtered();if(list.length&&!list.some(s=>s.signal_id===state.selected))state.selected=list[0].signal_id;renderList();if(list.length)renderDetail();else nodes.detail.innerHTML=`<p class="ddt-empty">${esc(t('noResults'))}</p>`;});
L.onChange(render);
window.RaptorTerminal={openSignal:function(sid,view){if(!S.some(s=>s.signal_id===sid))return false;state.selected=sid;state.mode=view||'live';state.focusLevel='entry';if(filtered().every(s=>s.signal_id!==sid)){state.filter='all';state.search='';nodes.search.value='';renderFilters()}renderList();renderDetail();return true;},setMode:function(view){if(!['source','levels','live'].includes(view))return;state.mode=view;renderDetail();},getSelected:function(){return selected()},getMode:function(){return state.mode}};
render();
let timer=null;const everySecond=()=>{if(document.hidden)return;tickTimer()};timer=setInterval(everySecond,1000);
if('IntersectionObserver'in window&&!document.documentElement.classList.contains('motion-off')){const io=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('v23-visible');io.unobserve(e.target)}})},{threshold:.08});$$('.ddt-metric,.ddt-sidebar,.ddt-detail,.ddt-gauges,.ddt-recent',nodes.section).forEach(el=>io.observe(el));}
})();
