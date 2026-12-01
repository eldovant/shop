/* ELDOVANT Shop — behaviour. Everything here enhances pages that are already complete HTML. */
(function(){
'use strict';
var root=document.documentElement, RM=root.classList.contains('rm');
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var clamp=function(v,a,b){return Math.min(b,Math.max(a,v))};
var L=root.lang==='it'?'it':'en';
var T={
  en:{light:'Switch to light mode',dark:'Switch to dark mode',offline:'You appear to be offline. Reconnect and try again — nothing has been charged.',opening:'Opening checkout…',back:'Checkout did not open? Try again.',play:'Play preview',pause:'Pause preview',loadfail:'This preview could not be loaded.',
      status:{success:['Thank you.','If your payment went through, a confirmation is on its way. Access details follow the steps below.'],cancelled:['Checkout was cancelled.','Nothing has been charged. You can return to the release whenever you like.'],failed:['The payment did not go through.','Nothing has been charged, or the provider will refund any hold. You can try again from the release page.'],expired:['This checkout session has expired.','For your security, checkout sessions close after a while. Start again from the release page.']}},
  it:{light:'Passa alla modalità chiara',dark:'Passa alla modalità scura',offline:'Sembra che tu sia offline. Riconnettiti e riprova — non è stato addebitato nulla.',opening:'Apertura del checkout…',back:'Il checkout non si è aperto? Riprova.',play:'Ascolta l’anteprima',pause:'Metti in pausa',loadfail:'Non è stato possibile caricare questa anteprima.',
      status:{success:['Grazie.','Se il pagamento è andato a buon fine, la conferma è in arrivo. I dettagli di accesso seguono i passaggi qui sotto.'],cancelled:['Il checkout è stato annullato.','Non è stato addebitato nulla. Puoi tornare alla uscita quando vuoi.'],failed:['Il pagamento non è andato a buon fine.','Non è stato addebitato nulla, oppure il provider rilascerà l’eventuale blocco. Puoi riprovare dalla pagina della uscita.'],expired:['Questa sessione di checkout è scaduta.','Per sicurezza le sessioni di checkout si chiudono dopo un po’. Ricomincia dalla pagina della uscita.']}}
}[L];

/* ---------- analytics-ready, provider-free: a DOM event + dataLayer if one exists ---------- */
function track(name,detail){
  try{ document.dispatchEvent(new CustomEvent('eld:shop',{detail:Object.assign({event:name,lang:L},detail||{})})); }catch(e){}
  try{ if(window.dataLayer&&window.dataLayer.push) window.dataLayer.push(Object.assign({event:'eld_'+name,lang:L},detail||{})); }catch(e){}
}
window.ELDShop={track:track};

/* ---------- toast (never a browser alert); optionally with one action (Undo) ---------- */
var toastEl=null, toastT=null;
function toast(msg,act){
  if(!toastEl){ toastEl=document.createElement('div'); toastEl.className='toast'; toastEl.setAttribute('role','status'); toastEl.setAttribute('aria-live','polite'); document.body.appendChild(toastEl); }
  toastEl.textContent=msg;
  if(act){ var b=document.createElement('button'); b.type='button'; b.className='toast-act'; b.textContent=act.label; b.addEventListener('click',function(){ toastEl.classList.remove('on'); act.fn(); }); toastEl.appendChild(b); }
  void toastEl.offsetWidth; toastEl.classList.add('on');
  clearTimeout(toastT); toastT=setTimeout(function(){ toastEl.classList.remove('on'); },act?8000:5200);
}

/* ---------- year ---------- */
var y=$('#year'); if(y) y.textContent=new Date().getFullYear();

/* ---------- theme: one coordinated transition ---------- */
function eldThemeSwap(apply){
  if(root.__tvtBusy) return;
  if(RM){ apply(); return; }
  root.__tvtBusy=true;
  var done=function(){ root.classList.remove('tvt'); root.__tvtBusy=false; };
  try{
    if(document.startViewTransition){
      root.classList.add('tvt');
      var vt=document.startViewTransition(function(){ apply(); });
      vt.finished.then(done,done); return;
    }
    var v=document.createElement('div');
    v.setAttribute('aria-hidden','true');
    v.style.cssText='position:fixed;inset:0;z-index:399;pointer-events:none;opacity:0;background:'+getComputedStyle(root).backgroundColor;
    document.body.appendChild(v);
    var a=v.animate([{opacity:0},{opacity:1}],{duration:240,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
    a.onfinish=function(){ apply(); var b=v.animate([{opacity:1},{opacity:0}],{duration:560,easing:'cubic-bezier(.3,0,.2,1)',fill:'forwards'}); b.onfinish=function(){ v.remove(); done(); }; };
  }catch(err){ try{apply()}catch(e2){} done(); }
}
var btnTheme=$('#btnTheme');
function syncTheme(){ if(!btnTheme) return; var light=root.getAttribute('data-theme')==='light'; btnTheme.setAttribute('aria-label',light?T.dark:T.light); }
if(btnTheme){
  syncTheme();
  btnTheme.addEventListener('click',function(){
    var next=root.getAttribute('data-theme')==='light'?'dark':'light';
    eldThemeSwap(function(){ root.setAttribute('data-theme',next); try{localStorage.setItem('eld-theme',next)}catch(e){} syncTheme(); });
    track('theme_change',{theme:next});
  });
}

/* ---------- menu ---------- */
var menu=$('#menu'), btnMenu=$('#btnMenu');
function openMenu(){ menu.classList.remove('closing'); menu.showModal(); document.body.style.overflow='hidden'; }
function closeMenu(){
  if(!menu.open) return;
  if(RM){ menu.close(); return; }
  menu.classList.add('closing');
  setTimeout(function(){ menu.close(); menu.classList.remove('closing'); },520);
}
if(menu&&btnMenu){
  menu.addEventListener('close',function(){ document.body.style.overflow=''; btnMenu.focus({preventScroll:true}); });
  menu.addEventListener('cancel',function(e){ e.preventDefault(); closeMenu(); });
  btnMenu.addEventListener('click',openMenu);
  $('#menuClose').addEventListener('click',closeMenu);
  $$('a',menu).forEach(function(a){ a.addEventListener('click',function(){ if(a.getAttribute('href').charAt(0)==='#') closeMenu(); }); });
}

/* ---------- header, progress, hero depth ---------- */
var hdr=$('#hdr'), prog=$('#prog'), hero=$('.sh-hero'), tick=false;
function frame(){
  tick=false;
  var vh=innerHeight, yy=scrollY, max=Math.max(1,root.scrollHeight-vh);
  if(prog) prog.style.transform='scaleX('+clamp(yy/max,0,1).toFixed(4)+')';
  if(hdr) hdr.classList.toggle('solid',yy>vh*.35);
  if(hero&&!RM) hero.style.setProperty('--hp',clamp(yy/Math.max(1,hero.offsetHeight),0,1).toFixed(4));
}
addEventListener('scroll',function(){ if(!tick){ tick=true; requestAnimationFrame(frame); } },{passive:true});
addEventListener('resize',frame); frame();
if(hero&&!RM&&matchMedia('(hover:hover) and (pointer:fine)').matches){
  hero.addEventListener('pointermove',function(e){
    var r=hero.getBoundingClientRect();
    hero.style.setProperty('--mx',(((e.clientX-r.left)/r.width)-.5).toFixed(3));
    hero.style.setProperty('--my',(((e.clientY-r.top)/r.height)-.5).toFixed(3));
  },{passive:true});
}

/* ---------- opening plays once per session, skippable ---------- */
if(root.classList.contains('open')){
  var endOpen=function(){ root.classList.remove('open'); try{sessionStorage.setItem('eld-open-shop','1')}catch(e){} };
  setTimeout(endOpen,3200);
  setTimeout(function(){ ['wheel','touchmove','keydown'].forEach(function(t){ addEventListener(t,endOpen,{once:true,passive:true}); }); },300);
}

/* ---------- reveals ---------- */
(function(){
  var targets=$$('.wipe,.rise');
  if(RM||!('IntersectionObserver' in window)){ targets.forEach(function(t){ t.classList.add('in'); }); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); },{threshold:.15,rootMargin:'0px 0px -6% 0px'});
  targets.forEach(function(t){ io.observe(t); });
})();

/* ---------- catalogue: filters, search, sort (present only when the build says the catalogue needs them) ---------- */
(function(){
  var wall=$('[data-wall]'); if(!wall) return;
  var tiles=$$('.pc',wall), chips=$$('.chip[data-filter]'), q=$('#q'), sortEl=$('#sortBy'), av=$('#onlyAvail'), none=$('#noresults'), cnt=$('#resCount');
  if(!chips.length&&!q&&!sortEl&&!av) return;
  var cur='all', term='', sort='featured', onlyAv=false;
  function norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); }
  var I2={}; try{ I2=JSON.parse(document.getElementById('eld-i18n').textContent)||{}; }catch(e){}
  var cmp={
    featured:function(a,b){ return (+a.getAttribute('data-order'))-(+b.getAttribute('data-order')); },
    'price-asc':function(a,b){ return pr(a,1e12)-pr(b,1e12)||cmp.featured(a,b); },
    'price-desc':function(a,b){ return pr(b,-1)-pr(a,-1)||cmp.featured(a,b); },
    az:function(a,b){ return String(a.getAttribute('data-title')).localeCompare(String(b.getAttribute('data-title')),L)||cmp.featured(a,b); }
  };
  function pr(t,d){ var v=parseFloat(t.getAttribute('data-price')); return isNaN(v)?d:v; }
  function apply(first){
    var shown=0;
    tiles.sort(cmp[sort]||cmp.featured).forEach(function(t){
      var ok=(cur==='all'||t.getAttribute('data-pillar')===cur)&&(!term||norm(t.getAttribute('data-search')).indexOf(term)>=0)&&(!onlyAv||t.getAttribute('data-status')==='available');
      t.hidden=!ok; if(ok) shown++;
      wall.appendChild(t);
    });
    wall.setAttribute('data-count',shown>2?'many':String(shown));
    if(none) none.hidden=shown>0;
    if(cnt) cnt.textContent=shown===1?I2.results1:String(I2.resultsN||'{n}').replace('{n}',shown);
    if(!first){ try{ var u=new URL(location.href), sp=u.searchParams; var set=function(k,v,d){ if(v&&v!==d) sp.set(k,v); else sp.delete(k); }; set('c',cur,'all'); set('q',q?q.value.trim():'',''); set('s',sort,'featured'); set('a',onlyAv?'1':'',''); history.replaceState(null,'',u.pathname+(sp.toString()?'?'+sp.toString():'')+u.hash); }catch(e){} }
  }
  chips.forEach(function(c){ c.addEventListener('click',function(){
    cur=c.getAttribute('data-filter');
    chips.forEach(function(x){ x.setAttribute('aria-pressed',x===c?'true':'false'); });
    apply(); track('filter_use',{filter:cur});
  }); });
  if(q){ var st=null; q.addEventListener('input',function(){ term=norm(q.value.trim()); apply(); clearTimeout(st); st=setTimeout(function(){ if(term) track('search',{length:term.length}); },900); }); }
  if(sortEl) sortEl.addEventListener('change',function(){ sort=sortEl.value; apply(); track('sort_use',{sort:sort}); });
  if(av) av.addEventListener('change',function(){ onlyAv=av.checked; apply(); });
  var reset=$('#resetFilters'); if(reset) reset.addEventListener('click',function(){ cur='all'; term=''; sort='featured'; onlyAv=false; if(q) q.value=''; if(sortEl) sortEl.value='featured'; if(av) av.checked=false; chips.forEach(function(x){ x.setAttribute('aria-pressed',x.getAttribute('data-filter')==='all'?'true':'false'); }); apply(); });
  /* shareable state: ?c=music&q=…&s=price-asc&a=1 */
  try{
    var sp=new URL(location.href).searchParams;
    var c0=sp.get('c'); if(c0&&chips.some(function(x){return x.getAttribute('data-filter')===c0})){ cur=c0; chips.forEach(function(x){ x.setAttribute('aria-pressed',x.getAttribute('data-filter')===c0?'true':'false'); }); }
    if(q&&sp.get('q')){ q.value=sp.get('q'); term=norm(q.value.trim()); }
    var s0=sp.get('s'); if(sortEl&&cmp[s0]){ sort=s0; sortEl.value=s0; }
    if(av&&sp.get('a')==='1'){ onlyAv=true; av.checked=true; }
  }catch(e){}
  apply(true);
})();

/* ---------- tiles: analytics only ---------- */
$$('.pc a[href]').forEach(function(a){ a.addEventListener('click',function(){ var pc=a.closest('.pc'); track('select_product',{product:pc&&pc.getAttribute('data-id')}); }); });
var pdMain=$('[data-product]'); if(pdMain) track('view_product',{product:pdMain.getAttribute('data-product')});

/* ---------- checkout: transparent hand-off, with honest states ---------- */
(function(){
  var links=$$('a[data-checkout]'); if(!links.length) return;
  var restore=function(){ links.forEach(function(a){ a.removeAttribute('aria-busy'); var s=a.querySelector('[data-l]'); if(s&&a.__label) s.textContent=a.__label; }); };
  links.forEach(function(a){
    var s=a.querySelector('[data-l]'); if(s) a.__label=s.textContent;
    a.addEventListener('click',function(e){
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.button) return;
      if(navigator.onLine===false){ e.preventDefault(); toast(T.offline); track('checkout_blocked',{reason:'offline'}); return; }
      track('begin_checkout',{product:a.getAttribute('data-checkout')});
      links.forEach(function(x){ x.setAttribute('aria-busy','true'); var sl=x.querySelector('[data-l]'); if(sl) sl.textContent=T.opening; });
      setTimeout(function(){ if(document.visibilityState==='visible'){ restore(); toast(T.back); } },9000);
    });
  });
  addEventListener('pageshow',function(ev){ if(ev.persisted) restore(); });
})();


/* ==========================================================================
   Cart — ELDOVANT's own cart, kept in this browser (localStorage). Prices, covers and availability are always read from
   /catalog.json, so a Gumroad price change reaches the cart on its own. No payment data ever touches this site.
   ========================================================================== */
var I={}; try{ I=JSON.parse(document.getElementById('eld-i18n').textContent)||{}; }catch(e){}
var fmt=function(s,o){ return String(s||'').replace(/\{(\w+)\}/g,function(m,k){ return o&&o[k]!=null?o[k]:m; }); };
var nfs={};
function money(a,cur){ try{ var f=nfs[cur]||(nfs[cur]=new Intl.NumberFormat(L==='it'?'it-IT':'en-GB',{style:'currency',currency:cur})); return f.format(a); }catch(e){ return (Math.round(a*100)/100).toFixed(2)+' '+cur; } }
function el(tag,cls,text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text!=null) e.textContent=text; return e; }

var Cart=(function(){
  var KEY='eld-cart', subs=[], map=null, loading=null, dropped=false, st=load();
  function load(){
    var s=null; try{ s=JSON.parse(localStorage.getItem(KEY)||'null'); }catch(e){}
    var items=[], paid=[];
    if(s&&s.v===1&&Array.isArray(s.items)){
      s.items.forEach(function(it){ if(it&&typeof it.id==='string'&&/^[a-z0-9-]+$/.test(it.id)) items.push({id:it.id,variant:typeof it.variant==='string'?it.variant:''}); });
      if(Array.isArray(s.paid)) paid=s.paid.filter(function(k){ return typeof k==='string'; });
    }
    return {v:1,items:items,paid:paid};
  }
  function persist(){ try{ localStorage.setItem(KEY,JSON.stringify(st)); }catch(e){} }
  function save(){ persist(); emit(); }
  function emit(){ subs.forEach(function(f){ try{ f(); }catch(e){} }); }
  function key(it){ return it.id+'|'+it.variant; }
  function idx(k){ for(var i=0;i<st.items.length;i++) if(key(st.items[i])===k) return i; return -1; }
  function purchasable(p){ return !!(p&&p.status==='available'&&p.gumroad&&p.price); }
  function prune(){
    if(!map) return;
    var n=st.items.length, changed=false;
    st.items=st.items.filter(function(it){ return purchasable(map[it.id]); });
    if(st.items.length!==n){ dropped=true; changed=true; }
    st.items.forEach(function(it){
      var vs=map[it.id].gumroad.variants||[];
      if(vs.length){ if(!vs.some(function(v){ return v.value===it.variant; })){ it.variant=vs[0].value; changed=true; } }
      else if(it.variant){ it.variant=''; changed=true; }
    });
    var seen={}; st.items=st.items.filter(function(it){ var k=key(it); if(seen[k]){ changed=true; return false; } seen[k]=1; return true; });
    var before=st.paid.length; st.paid=st.paid.filter(function(k){ return idx(k)>=0; }); if(st.paid.length!==before) changed=true;
    if(changed) persist();
  }
  addEventListener('storage',function(e){ if(e.key===KEY||e.key===null){ st=load(); prune(); emit(); } });
  return {
    catalog:function(){
      if(map) return Promise.resolve(map);
      if(loading) return loading;
      loading=fetch('/catalog.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw new Error('catalog'); return r.json(); }).then(function(j){ map={}; (j.products||[]).forEach(function(p){ map[p.id]=p; }); prune(); emit(); return map; }).catch(function(e){ loading=null; throw e; });
      return loading;
    },
    ready:function(){ return !!map; },
    sub:function(f){ subs.push(f); },
    count:function(){ return st.items.length; },
    key:key,
    has:function(id,variant){ return idx(id+'|'+(variant||''))>=0; },
    add:function(id,variant){ var it={id:id,variant:variant||''}; if(idx(key(it))>=0) return false; st.items.push(it); save(); return true; },
    remove:function(k){ var i=idx(k); if(i<0) return null; var it=st.items.splice(i,1)[0]; st.paid=st.paid.filter(function(x){ return x!==k; }); save(); return {item:it,index:i}; },
    restore:function(r){ if(!r||idx(key(r.item))>=0) return; st.items.splice(Math.min(r.index,st.items.length),0,r.item); save(); },
    removeById:function(id){ var n=st.items.length; st.items=st.items.filter(function(it){ return it.id!==id; }); st.paid=st.paid.filter(function(k){ return k.split('|')[0]!==id; }); if(st.items.length!==n) save(); },
    setVariant:function(k,v){ var i=idx(k); if(i<0) return; var nk=st.items[i].id+'|'+v; if(nk!==k&&idx(nk)>=0) st.items.splice(i,1); else st.items[i].variant=v; st.paid=[]; save(); },
    markPaid:function(k){ if(st.paid.indexOf(k)<0) st.paid.push(k); save(); },
    clear:function(){ st.items=[]; st.paid=[]; save(); },
    consumeDropped:function(){ var d=dropped; dropped=false; return d; },
    lines:function(){
      if(!map) return [];
      return st.items.map(function(it){
        var p=map[it.id], vs=p.gumroad.variants||[], v=null; vs.forEach(function(x){ if(x.value===it.variant) v=x; });
        return {key:key(it),item:it,p:p,variant:v,amount:p.price.amount+(v?(v.delta||0):0),cur:p.price.currency,pwyw:!!p.price.pwyw,paid:st.paid.indexOf(key(it))>=0};
      });
    }
  };
})();
window.ELDShop.cart=Cart;

/* ---------- rendering (DOM only, textContent only: nothing from the catalogue is ever parsed as HTML) ---------- */
function priceEl(ln){
  var s=el('span','price'); if(ln.pwyw) s.appendChild(el('small','from',I.fromWord+' '));
  s.appendChild(document.createTextNode(money(ln.amount,ln.cur))); return s;
}
function renderLines(ul,lines,o){
  o=o||{}; ul.textContent='';
  lines.forEach(function(ln){
    var p=ln.p, li=el('li','line'+(o.fresh===ln.key?' fresh':'')+(o.ro&&ln.paid?' is-paid':'')); li.setAttribute('data-key',ln.key);
    var art=el('a','line-art'); art.href=p.url[L]; art.tabIndex=-1; art.setAttribute('aria-hidden','true');
    var img=new Image(); img.src=p.cover.src; img.width=p.cover.width; img.height=p.cover.height; img.alt=''; img.decoding='async'; art.appendChild(img); li.appendChild(art);
    var body=el('div','line-body'); body.appendChild(el('p','eyebrow',p.kind[L]));
    var h=el('h3','line-t'), a=el('a',null,p.title[L]); a.href=p.url[L]; h.appendChild(a); body.appendChild(h);
    var vs=p.gumroad.variants||[];
    if(vs.length){
      if(o.variant){
        var lab=el('label','sel line-var'), sp=el('span','sr-only',p.gumroad.variantTitle||I.version), sel=el('select'); sel.setAttribute('aria-label',(p.gumroad.variantTitle||I.version)+' — '+p.title[L]);
        vs.forEach(function(v){ var op=el('option',null,v.label[L]+(v.delta?' ('+(v.delta>0?'+':'−')+money(Math.abs(v.delta),ln.cur)+')':'')); op.value=v.value; if(v.value===ln.item.variant) op.selected=true; sel.appendChild(op); });
        sel.addEventListener('change',function(){ Cart.setVariant(ln.key,sel.value); track('variant_select',{product:p.id,variant:sel.value}); });
        lab.appendChild(sp); lab.appendChild(sel); body.appendChild(lab);
      } else body.appendChild(el('p','line-v',(p.gumroad.variantTitle||I.version)+': '+(ln.variant?ln.variant.label[L]:'')));
    }
    li.appendChild(body);
    var side=el('div','line-side'); side.appendChild(priceEl(ln));
    if(o.ro&&ln.paid) side.appendChild(el('span','line-done',I.done));
    if(o.rm){ var rm=el('button','line-rm',I.remove); rm.type='button'; rm.setAttribute('aria-label',fmt(I.removeAria,{t:p.title[L]})); rm.addEventListener('click',function(){ o.rm(ln); }); side.appendChild(rm); }
    li.appendChild(side); ul.appendChild(li);
  });
}
function renderTotals(dl,lines,label){
  dl.textContent=''; var by={}, order=[], pw={};
  lines.forEach(function(ln){ if(by[ln.cur]==null){ by[ln.cur]=0; order.push(ln.cur); } by[ln.cur]+=ln.amount; if(ln.pwyw) pw[ln.cur]=true; });
  order.forEach(function(cur){
    var row=el('div'), dt=el('dt',null,order.length>1?label+' ('+cur+')':label), dd=el('dd','price');
    if(pw[cur]) dd.appendChild(el('small','from',I.fromWord+' ')); dd.appendChild(document.createTextNode(money(by[cur],cur)));
    row.appendChild(dt); row.appendChild(dd); dl.appendChild(row);
  });
}
function gUrl(ln,wanted){
  var u=new URL(ln.p.gumroad.url); if(wanted) u.searchParams.set('wanted','true');
  if(ln.item.variant) u.searchParams.set('variant',ln.item.variant);
  u.searchParams.set('quantity','1'); return u.toString();
}

/* ---------- header button + drawer ---------- */
var onCartPage=!!$('[data-cart-page],[data-co-page]');
(function(){
  var btn=$('#btnCart'), badge=$('#cartN'), dr=$('#cartDrawer');
  function badgeSync(){
    var n=Cart.count(); if(badge){ badge.textContent=String(n); badge.hidden=!n; }
    if(btn) btn.setAttribute('aria-label',n?fmt(I.cartAria,{n:n}):btn.getAttribute('data-aria'));
  }
  Cart.sub(badgeSync); badgeSync();
  if(!btn||!dr) return;
  var ul=$('#drawerLines'), emp=$('#drawerEmpty'), foot=$('#drawerFoot'), tot=$('#drawerTotals'), fresh=null;
  function render(){
    if(!Cart.ready()) return;
    var ls=Cart.lines(); ul.hidden=!ls.length; emp.hidden=!!ls.length; foot.hidden=!ls.length;
    renderLines(ul,ls,{rm:function(ln){ Cart.remove(ln.key); track('remove_from_cart',{product:ln.p.id}); },fresh:fresh}); renderTotals(tot,ls,I.subtotal);
  }
  Cart.sub(function(){ if(dr.open) render(); });
  function open(f){
    fresh=f||null; dr.classList.remove('closing');
    Cart.catalog().then(function(){ if(!dr.open){ dr.showModal(); document.body.style.overflow='hidden'; } render(); },function(){ toast(I.loadFail); });
  }
  function close(){
    if(!dr.open) return;
    if(RM){ dr.close(); return; }
    dr.classList.add('closing'); setTimeout(function(){ dr.close(); dr.classList.remove('closing'); },420);
  }
  dr.addEventListener('close',function(){ document.body.style.overflow=''; fresh=null; try{ btn.focus({preventScroll:true}); }catch(e){} });
  dr.addEventListener('cancel',function(e){ e.preventDefault(); close(); });
  dr.addEventListener('click',function(e){ if(e.target===dr) close(); });
  $('#drawerClose').addEventListener('click',close);
  btn.addEventListener('click',function(e){ if(onCartPage||e.metaKey||e.ctrlKey||e.shiftKey||e.button) return; e.preventDefault(); open(); track('open_cart',{}); });
  window.ELDShop.openCart=open;
  if(Cart.count()) Cart.catalog().catch(function(){});
})();

/* ---------- add to cart / buy now (product pages and tiles) ---------- */
(function(){
  function pageVariant(id){
    var pd=document.querySelector('[data-product="'+id+'"]'); if(!pd) return '';
    var r=$('input[name="variant-'+id+'"]:checked',pd); return r?r.value:'';
  }
  function add(id,variant,go){
    return Cart.catalog().then(function(map){
      var p=map[id];
      if(!(p&&p.status==='available'&&p.gumroad)){ toast(I.unavailable); return; }
      var vs=p.gumroad.variants||[]; variant=vs.length?(vs.some(function(v){ return v.value===variant; })?variant:vs[0].value):'';
      var added=Cart.add(id,variant), key=Cart.key({id:id,variant:variant});
      track('add_to_cart',{product:id,variant:variant,already:!added});
      if(go){ location.href=$('#drawerGo').getAttribute('href'); return; }
      if(onCartPage) toast(fmt(added?I.added:I.already,{t:p.title[L]}));
      else if(window.ELDShop.openCart) window.ELDShop.openCart(key);
    },function(){ toast(I.loadFail); });
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('[data-add],[data-buy]'); if(!a) return;
    if(a.hasAttribute('data-buy')&&(e.metaKey||e.ctrlKey||e.shiftKey||e.button)) return;
    e.preventDefault();
    if(navigator.onLine===false){ toast(T.offline); return; }
    var id=a.getAttribute('data-add')||a.getAttribute('data-buy');
    add(id,pageVariant(id),a.hasAttribute('data-buy'));
  });
  /* the price follows the chosen version */
  var pd=$('[data-product]'); if(!pd) return;
  var radios=$$('input[name^="variant-"]',pd); if(!radios.length) return;
  function upd(){
    var sel=radios.filter(function(r){ return r.checked; })[0], d=sel?(parseFloat(sel.getAttribute('data-delta'))||0):0;
    $$('[data-price]').forEach(function(pe){
      var base=parseFloat(pe.getAttribute('data-base')), cur=pe.getAttribute('data-cur'); pe.textContent='';
      if(pe.hasAttribute('data-pwyw')) pe.appendChild(el('small','from',I.fromWord+' '));
      pe.appendChild(document.createTextNode(money(base+d,cur)));
    });
  }
  radios.forEach(function(r){ r.addEventListener('change',upd); });
})();

/* ---------- cart page ---------- */
(function(){
  var pg=$('[data-cart-page]'); if(!pg) return;
  var full=$('#cartFull'), empty=$('#cartEmpty'), ul=$('#cartLines'), tot=$('#cartTotals'), note=$('#cartNote');
  if(Cart.count()) empty.hidden=true;
  function render(){
    if(!Cart.ready()) return;
    var ls=Cart.lines(); full.hidden=!ls.length; empty.hidden=!!ls.length; if(!ls.length) return;
    renderLines(ul,ls,{variant:true,rm:remove}); renderTotals(tot,ls,I.subtotal);
  }
  function remove(ln){
    var r=Cart.remove(ln.key); track('remove_from_cart',{product:ln.p.id});
    toast(fmt(I.removed,{t:ln.p.title[L]}),{label:I.undo,fn:function(){ Cart.restore(r); }});
  }
  Cart.sub(render);
  Cart.catalog().then(function(){ render(); if(Cart.consumeDropped()){ note.textContent=I.dropped; note.hidden=false; } },function(){ full.hidden=true; empty.hidden=false; toast(I.loadFail); });
})();

/* ---------- checkout: ELDOVANT order summary → Gumroad's own payment window, one release at a time ----------
   Only officially supported pieces are used: the public gumroad.js overlay (loaded only when the visitor continues),
   and Gumroad's own product URL as the fallback. Gumroad has no multi-product cart URL, so each release is paid in
   its own window, in order; the cart remembers which ones are done. No card data ever touches this site. */
(function(){
  var co=$('[data-co-page]'); if(!co) return;
  var mode=co.getAttribute('data-mode')||'overlay', orderUrl=co.getAttribute('data-order');
  var views=$$('.co-view',co), steps=$$('.co-steps li',co), pay=$('#coPay'), doneBtn=$('#coDone');
  var lines=$('#coLines'), totals=$('#coTotals'), nextEl=$('#coNext'), multi=$('#coMulti'), curNote=$('#coCur');
  var CT={en:{pay:'Continue to payment',next:'Pay for the next release',next1:'Next: {t}',prog:'Payment {i} of {n}'},it:{pay:'Continua al pagamento',next:'Paga l’uscita successiva',next1:'Prossima: {t}',prog:'Pagamento {i} di {n}'}}[L];
  var veil=null, timer=null, slowT=null, scriptP=null, anchor=null, open=false, current=null, state='review';
  function show(name,focus){
    state=name; co.setAttribute('data-state',name);
    views.forEach(function(v){ v.hidden=v.getAttribute('data-view')!==name; });
    var idx=(name==='review'||name==='empty')?0:(name==='paying'||name==='opening'||name==='slow'||name==='blocked'||name==='offline')?1:2;
    steps.forEach(function(s,i){ if(i===idx) s.setAttribute('aria-current','step'); else s.removeAttribute('aria-current'); });
    var v=$('.co-view[data-view="'+name+'"]',co); if(v&&focus!==false){ try{ v.focus({preventScroll:true}); }catch(e){} }
    if(current) $$('a[data-direct]',co).forEach(function(a){ a.href=gUrl(current,true); });
  }
  function setVeil(on){
    if(!veil){ veil=el('div','co-veil'); veil.setAttribute('aria-hidden','true'); document.body.appendChild(veil); }
    veil.classList.toggle('on',on);
  }
  function unpaid(){ return Cart.lines().filter(function(l){ return !l.paid; }); }
  function refresh(focus){
    if(!Cart.ready()) return;
    var ls=Cart.lines();
    if(!ls.length){ show('empty',false); lines.textContent=''; totals.textContent=''; return; }
    renderLines(lines,ls,{ro:true}); renderTotals(totals,ls,I.total);
    var todo=ls.filter(function(l){ return !l.paid; }), done=ls.length-todo.length;
    current=todo[0]||null;
    var curs={}; ls.forEach(function(l){ curs[l.cur]=1; });
    multi.hidden=ls.length<2; curNote.hidden=Object.keys(curs).length<2;
    if(ls.length>1&&current){ nextEl.hidden=false; nextEl.textContent=fmt(CT.prog,{i:done+1,n:ls.length})+' — '+current.p.title[L]; } else nextEl.hidden=true;
    $('[data-l]',pay).textContent=done?CT.next:CT.pay;
    doneBtn.querySelector('span').textContent=todo.length>1?doneBtn.getAttribute('data-l-done'):doneBtn.getAttribute('data-l-last');
    if(state==='empty'||state==='review') show('review',focus);
  }
  function loadGumroad(){
    if(scriptP) return scriptP;
    scriptP=new Promise(function(res,rej){
      var s=document.createElement('script'); s.src='https://gumroad.com/js/gumroad.js'; s.async=true;
      s.onload=function(){ setTimeout(res,80); }; s.onerror=function(){ scriptP=null; rej(new Error('blocked')); };
      document.head.appendChild(s);
    });
    return scriptP;
  }
  function fail(name){ clearTimeout(timer); clearTimeout(slowT); setVeil(false); open=false; show(name); if(pay) pay.removeAttribute('aria-busy'); track('checkout_issue',{reason:name}); }
  function start(){
    var ln=unpaid()[0]; if(!ln) return; current=ln;
    if(navigator.onLine===false){ show('offline'); track('checkout_blocked',{reason:'offline'}); return; }
    track('begin_checkout',{product:ln.p.id,mode:mode,items:Cart.count()});
    if(mode==='redirect'){ setVeil(true); setTimeout(function(){ location.href=gUrl(ln,true); },RM?0:450); return; }
    pay.setAttribute('aria-busy','true'); show('opening'); setVeil(true); open=true;
    slowT=setTimeout(function(){ if(open&&state==='opening') show('slow'); },9000);
    loadGumroad().then(function(){
      if(anchor) anchor.remove();
      anchor=el('a',null,'Gumroad'); anchor.href=gUrl(ln,true); anchor.rel='noopener'; anchor.setAttribute('data-gumroad-single-product','true');
      anchor.style.cssText='position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';
      document.body.appendChild(anchor);
      setTimeout(function(){ if(open) anchor.click(); },120);
    },function(){ fail('blocked'); });
  }
  function finish(){
    var ls=Cart.lines();
    try{ sessionStorage.setItem('eld-last-order',JSON.stringify({t:Date.now(),lines:ls.map(function(l){ return {id:l.p.id,variant:l.item.variant,amount:l.amount,cur:l.cur}; })})); }catch(e){}
    try{ localStorage.setItem('eld-last-order',JSON.stringify({t:Date.now(),lines:ls.map(function(l){ return {id:l.p.id,variant:l.item.variant,amount:l.amount,cur:l.cur}; })})); }catch(e){}
    track('order_complete',{items:ls.length});
    Cart.clear(); location.href=orderUrl+'?status=success&o=1';
  }
  /* Gumroad's window tells the page when it has loaded (the only signal it sends) */
  addEventListener('message',function(e){
    if(!open) return;
    try{ if(!/(^|\.)gumroad\.com$/.test(new URL(e.origin).host)) return; }catch(x){ return; }
    if(e.data&&e.data.type==='loaded'){ clearTimeout(slowT); show('paying'); if(pay) pay.removeAttribute('aria-busy'); setTimeout(function(){ setVeil(false); },500); track('payment_window_open',{}); }
  });
  pay.addEventListener('click',start);
  doneBtn.addEventListener('click',function(){
    open=false; setVeil(false);
    if(current) Cart.markPaid(current.key);
    if(unpaid().length){ show('review'); refresh(); window.scrollTo({top:0,behavior:RM?'auto':'smooth'}); } else finish();
  });
  $$('[data-retry]',co).forEach(function(b){ b.addEventListener('click',function(){ show('review'); setTimeout(start,60); }); });
  $$('[data-back]',co).forEach(function(b){ b.addEventListener('click',function(){ open=false; setVeil(false); show('review'); }); });
  addEventListener('pageshow',function(ev){ if(ev.persisted){ open=false; setVeil(false); if(pay) pay.removeAttribute('aria-busy'); show('review'); refresh(false); } });
  Cart.sub(function(){ if(state==='review'||state==='empty') refresh(false); });
  Cart.catalog().then(function(){ refresh(false); },function(){ show('empty',false); toast(I.loadFail); });
})();

/* ---------- mobile purchase bar ---------- */
(function(){
  var bar=$('#pdBar'), buy=$('#buy'); if(!bar||!buy||!('IntersectionObserver' in window)) return;
  document.body.classList.add('has-bar');
  new IntersectionObserver(function(es){ bar.classList.toggle('on',!es[0].isIntersecting && es[0].boundingClientRect.top<0); },{threshold:0}).observe(buy);
})();

/* ---------- audio preview: never autoplays, one at a time ---------- */
$$('[data-audio]').forEach(function(box){
  var a=box.querySelector('audio'), b=box.querySelector('.pv-play'), bar=box.querySelector('.pv-bar'), fill=box.querySelector('.pv-bar i'), cur=box.querySelector('[data-cur]'), dur=box.querySelector('[data-dur]');
  var fmt=function(s){ s=Math.max(0,Math.floor(s||0)); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); };
  b.setAttribute('aria-label',T.play);
  b.addEventListener('click',function(){
    if(a.paused){ $$('[data-audio] audio').forEach(function(o){ if(o!==a) o.pause(); }); a.play().catch(function(){ toast(T.loadfail); }); track('preview_play',{}); } else a.pause();
  });
  a.addEventListener('play',function(){ b.setAttribute('aria-pressed','true'); b.setAttribute('aria-label',T.pause); });
  a.addEventListener('pause',function(){ b.setAttribute('aria-pressed','false'); b.setAttribute('aria-label',T.play); });
  a.addEventListener('ended',function(){ fill.style.width='0'; });
  a.addEventListener('loadedmetadata',function(){ dur.textContent=fmt(a.duration); });
  a.addEventListener('timeupdate',function(){ if(a.duration) fill.style.width=(a.currentTime/a.duration*100)+'%'; cur.textContent=fmt(a.currentTime); });
  a.addEventListener('error',function(){ toast(T.loadfail); });
  bar.addEventListener('click',function(e){ if(!a.duration) return; var r=bar.getBoundingClientRect(); a.currentTime=clamp((e.clientX-r.left)/r.width,0,1)*a.duration; });
});

/* ---------- order page: reflect ?status= honestly, and show what was purchased ----------
   Anyone can open this URL; it grants nothing (files and receipt always come from Gumroad). */
(function(){
  var box=$('#orderState'); if(!box) return;
  var sp=null; try{ sp=new URLSearchParams(location.search); }catch(e){ return; }
  var s=sp.get('status')||'', m=T.status[s]; if(!m) return;
  box.setAttribute('data-kind',s==='success'?'ok':s);
  $('h2',box).textContent=m[0]; $('p',box).textContent=m[1];
  box.hidden=false; box.setAttribute('tabindex','-1'); box.focus({preventScroll:false});
  track('order_status',{status:s});
  if(s!=='success') return;
  var card=$('#orderCard'), ul=$('#orderLines'), tot=$('#orderTotals'), note=$('#orderNote'); if(!card) return;
  var pid=sp.get('p'), last=null;
  if(sp.get('o')==='1'){ try{ last=JSON.parse(localStorage.getItem('eld-last-order')||sessionStorage.getItem('eld-last-order')||'null'); }catch(e){} if(last&&Date.now()-last.t>7*864e5) last=null; }
  if(!last&&!pid) return;
  Cart.catalog().then(function(map){
    var ls=[];
    if(last&&Array.isArray(last.lines)) last.lines.forEach(function(x){ var p=map[x.id]; if(!p) return; var vs=p.gumroad&&p.gumroad.variants||[], v=null; vs.forEach(function(y){ if(y.value===x.variant) v=y; }); ls.push({key:x.id+'|'+x.variant,item:{id:x.id,variant:x.variant||''},p:p,variant:v,amount:x.amount,cur:x.cur,pwyw:false}); });
    else if(pid&&map[pid]&&map[pid].gumroad){ var p0=map[pid]; ls.push({key:pid+'|',item:{id:pid,variant:''},p:p0,variant:null,amount:p0.price.amount,cur:p0.price.currency,pwyw:false,noprice:true}); }
    if(pid) Cart.removeById(pid);
    if(!ls.length) return;
    renderLines(ul,ls,{ro:true});
    if(last) renderTotals(tot,ls,I.total); else { tot.textContent=''; $$('.line-side .price',ul).forEach(function(n){ n.remove(); }); note.textContent=I.orderNone; }
    card.hidden=false;
  },function(){});
})();

/* ---------- language: the URL decides ----------
   A localized URL always shows its own language: no detection, no redirect. Detection lives only on the root (/).
   The switcher is the one manual choice; it is remembered and wins the next time someone enters from the root. */
(function(){
  function openShutter(minWait){
    setTimeout(function(){ requestAnimationFrame(function(){ requestAnimationFrame(function(){
      root.classList.add('lx-open');
      setTimeout(function(){ root.classList.remove('lx-in','lx-open'); },1000);
    }); }); },Math.max(0,minWait));
  }
  if(root.classList.contains('lx-in')){
    var started=false, t0=Date.now();
    var go=function(){ if(started) return; started=true; openShutter(150-(Date.now()-t0)); };
    var afterFonts=function(){ var f=document.fonts&&document.fonts.ready; if(f) f.then(go,go); else go(); };
    if(document.readyState==='complete') afterFonts(); else addEventListener('load',afterFonts,{once:true});
    setTimeout(go,1600);
  }
  var a=$('#btnLang'); if(!a) return;
  var busy=false, safety=null;
  a.addEventListener('click',function(e){
    if(busy){ e.preventDefault(); return; }
    var href=a.getAttribute('href'); if(!href) return;
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    var to=a.getAttribute('hreflang')||(L==='it'?'en':'it');
    try{ localStorage.setItem('eld-lang',to); }catch(err){}
    track('language_change',{to:to});
    if(RM) return;
    e.preventDefault(); busy=true;
    var path=''; try{ path=new URL(href,location.href).pathname; }catch(err){}
    try{ sessionStorage.setItem('eld-lx',JSON.stringify({t:Date.now(),to:path})); }catch(err){}
    root.classList.add('lx-out');
    setTimeout(function(){ location.href=href; },480);
    safety=setTimeout(function(){ busy=false; root.classList.remove('lx-out'); },5000);
  });
  addEventListener('pageshow',function(ev){
    if(!ev.persisted) return;
    clearTimeout(safety); busy=false;
    try{ sessionStorage.removeItem('eld-lx'); }catch(err){}
    if(root.classList.contains('lx-out')){ root.classList.add('lx-in'); root.classList.remove('lx-out'); openShutter(60); }
  });
})();
})();
