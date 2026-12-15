'use strict';
const cheerio = require('cheerio');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const original = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const images = [];
const $base = cheerio.load(original);
const mediaMap = new Map();
function media(src) {
  if (!/^data:image\/(?:jpeg|png|webp|gif);base64,/.test(src || '')) return src || '';
  if (!mediaMap.has(src)) { mediaMap.set(src, images.length); images.push(src); }
  return '/original-media/'+mediaMap.get(src);
}
$base('img[src],link[rel="icon"][href]').each((_,el)=>{
  const n=$base(el), attr=n.is('img')?'src':'href'; n.attr(attr,media(n.attr(attr)));
});
const template=$base.html();
const fmt=n=>'$'+Number(n).toLocaleString('es-AR');
const defaults={whatsapp:'5491164269509',phoneLabel:'11 6426-9509',instagram:'aromaticadelsur_',pairDiscount:14900,trioDiscount:29800,css:''};
function seedProduct(el,i) {
  const p=$base(el), img=p.find('.p-media img').first(), price=p.find('.price').clone();
  price.children().remove();
  return {id:'p'+(i+1),name:p.find('h3').text(),eyebrow:p.find('.eyebrow').text(),description:p.children('div').last().children('p').not('.eyebrow').first().text(),price:Number(price.text().replace(/\D/g,'')),photo:img.attr('src'),alt:img.attr('alt')||'',tag:p.find('.p-tag').text(),ingredients:p.find('.chips li').map((_,e)=>$base(e).text()).get().join(', '),usageTitle:p.find('.how b').text(),usage:p.find('.how span').text(),size:p.find('.price small').text(),button:p.find('.buy-row a').text(),active:true};
}
function sectionName($,el) {
  const n=$(el.type==='text'?el.parent:el), s=n.closest('section,header,footer,.hero,.strip');
  if(!s.length)return 'General';
  return s.attr('id')|| (s.is('header')?'Cabecera':s.is('footer')?'Pie':s.hasClass('hero')?'Portada':s.hasClass('strip')?'Cinta':s.find('.eyebrow').first().text()||'Sección');
}
function fields($) {
  const result=[];
  const skip='article.product,.builder-grid,.hero-note,.price-badge,.combo .amount,.combo .was,.combo .save,.combo .flag,script,style,svg';
  const excluded=n=>n.closest(skip).length>0;
  function add(el,kind,attr,value) {
    const n=$(el.type==='text'?el.parent:el); if(excluded(n))return;
    const group=sectionName($,el);
    const key='f'+result.length;
    result.push({key,group,kind,attr,value,el,label:kind==='text'?(n.prop('tagName')||'Texto'):kind==='image'?(n.attr('alt')||n.attr('property')||n.attr('name')||'Imagen'):(n.attr('name')||n.attr('property')||attr||'Título')});
  }
  function walk(el) {
    if(el.type==='text' && el.data.trim() && el.parent && !excluded($(el.parent))) add(el,'text',null,el.data);
    else if(el.children) el.children.forEach(walk);
  }
  walk($('body')[0]);
  $('body img,body a,head title,head meta[content],head link[rel="icon"],head link[rel="canonical"]').each((_,el)=>{
    const n=$(el); if(excluded(n))return;
    if(n.is('img')) {add(el,'image','src',n.attr('src')||'');add(el,'attribute','alt',n.attr('alt')||'');}
    else if(n.is('a')) {const href=n.attr('href')||''; if(!/wa\.link|wa\.me|instagram\.com\/aromaticadelsur_\/?$/.test(href))add(el,'link','href',href);}
    else if(n.is('title'))add(el,'title',null,n.text());
    else if(n.is('link'))add(el,n.attr('rel')==='icon'?'image':'link','href',n.attr('href')||'');
    else if(n.is('meta') && !['viewport','color-scheme','og:image:width','og:image:height','og:image:type'].includes(n.attr('name')||n.attr('property')))add(el,/^(og:image|og:image:secure_url|twitter:image)$/.test(n.attr('property')||n.attr('name'))?'image':'attribute','content',n.attr('content')||'');
  });
  return result;
}
const seedFields=fields(cheerio.load(template)).map(({el,...f})=>f);
const seed={products:$base('article.product').map((i,e)=>seedProduct(e,i)).get(),settings:defaults,fields:{},hidden:[]};
const groups=[...new Set(seedFields.map(f=>f.group))];
const sections=['.hero','.strip','#productos','#combos','#ingredientes','#instagram','section:has(.steps)','section:has(.faq)','.final'];
function isImage(s){return typeof s==='string' && s.length<=2800000 && (/^\/original-media\/\d+$/.test(s)||/^\/og-image\.jpg$/.test(s)||/^https:\/\/[^\s]+$/i.test(s)||/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(s));}
function isLink(s){return typeof s==='string' && s.length<=2000 && (/^https:\/\/[^\s]+$/i.test(s)||/^#[\w-]+$/.test(s)||/^\/(?!\/)[\w./?#=&%-]*$/.test(s)||/^mailto:[^\s]+$/.test(s)||/^tel:[+\d-]+$/.test(s));}
function validate(input) {
  if(!input||!Array.isArray(input.products)||input.products.length>100||!input.settings||!input.fields||typeof input.fields!=='object')throw Error('Formato inválido');
  const str=(x,max=5000)=>{if(typeof x!=='string'||x.length>max)throw Error('Texto inválido');return x;};
  const num=x=>{if(!Number.isSafeInteger(x)||x<0||x>100000000)throw Error('Importe inválido');return x;};
  const ids=new Set();
  const products=input.products.map(p=>{
    const id=str(p.id,70);if(!/^[a-zA-Z0-9_-]+$/.test(id)||ids.has(id))throw Error('ID inválido');ids.add(id);
    const o={id};for(const k of ['name','eyebrow','description','alt','tag','ingredients','usageTitle','usage','size','button'])o[k]=str(p[k]||'');
    if(!o.name.trim())throw Error('Ingresá un nombre');
    o.price=num(p.price);if(o.price===0)throw Error('El precio debe ser mayor a cero');
    if(!isImage(p.photo))throw Error('Foto inválida: usá HTTPS o una imagen JPG/PNG/WebP/GIF');
    o.photo=p.photo;o.active=p.active===true;return o;
  });
  const s=input.settings;
  const settings={whatsapp:str(s.whatsapp,16),phoneLabel:str(s.phoneLabel,80),instagram:str(s.instagram,40),pairDiscount:num(s.pairDiscount),trioDiscount:num(s.trioDiscount),css:str(s.css||'',30000)};
  if(!/^\d{8,15}$/.test(settings.whatsapp)||!/^[a-zA-Z0-9_.]+$/.test(settings.instagram))throw Error('Contacto inválido');
  // CSS is served as text/css, never inserted into HTML. Disallow network imports.
  if(/@import|url\s*\(|\\|<\/style/i.test(settings.css))throw Error('CSS: no se permiten importaciones ni URLs');
  const clean={};for(const f of seedFields) if(Object.hasOwn(input.fields,f.key)){
    const v=input.fields[f.key];if(f.kind==='image'){if(!isImage(v))throw Error('Imagen inválida: '+f.label);}
    else if(f.kind==='link'){if(!isLink(v))throw Error('Enlace inválido');}
    else str(v,10000);
    clean[f.key]=v;
  }
  const hidden=Array.isArray(input.hidden)?input.hidden.filter(x=>sections.includes(x)):[];
  return {products,settings,fields:clean,hidden};
}
function discounts(n,s){const dp=[0];for(let i=1;i<=n;i++)dp[i]=Math.max(dp[i-1],i>=2?dp[i-2]+s.pairDiscount:0,i>=3?dp[i-3]+s.trioDiscount:0);return dp[n];}
function render(state) {
  const $=cheerio.load(template), s=state.settings, active=state.products.filter(p=>p.active);
  const min=active.length?Math.min(...active.map(p=>p.price)):0;
  const range=active.length&&active.every(p=>p.price===min)?fmt(min):'Desde '+fmt(min);
  const duo=fmt(Math.max(0,2*min-discounts(2,s))),trio=fmt(Math.max(0,3*min-discounts(3,s)));
  const tokens=v=>v.replaceAll('{telefono}',s.phoneLabel).replaceAll('{instagram}','@'+s.instagram).replaceAll('{precio}',range).replaceAll('{duo}',duo).replaceAll('{trio}',trio).replaceAll('{ahorro_duo}',fmt(s.pairDiscount)).replaceAll('{ahorro_trio}',fmt(s.trioDiscount));
  const auto=v=>tokens(v.replaceAll('11 6426-9509','{telefono}').replaceAll('@aromaticadelsur_','{instagram}').replaceAll('$84.900','{duo}').replaceAll('$119.900','{trio}').replaceAll('$49.900','{precio}').replaceAll('hasta −20%','hasta {ahorro_trio}').replaceAll('−20%','{ahorro_trio}').replaceAll('−15%','{ahorro_duo}'));
  for(const f of fields($)){
    const overridden=Object.hasOwn(state.fields,f.key), v=overridden?state.fields[f.key]:f.value;
    if(f.kind==='text')f.el.data=overridden?tokens(v):auto(v);
    else if(f.kind==='title')$(f.el).text(v);
    else $(f.el).attr(f.attr,v);
  }
  const wa='https://wa.me/'+s.whatsapp;
  $('a[href*="wa.link"],a[href*="wa.me"]').attr('href',wa);
  $('a[href="https://www.instagram.com/aromaticadelsur_"],a[href="https://www.instagram.com/aromaticadelsur_/"]').attr('href','https://www.instagram.com/'+s.instagram+'/');
  const baseArticle=$('article.product').first().clone();
  $('article.product').remove();
  active.forEach((p,i)=>{
    const a=baseArticle.clone();a.toggleClass('flip',i%2===1);
    a.find('.p-media img').attr({src:p.photo,alt:p.alt});a.find('.p-tag').text(p.tag);
    a.find('.eyebrow').text(p.eyebrow);a.find('h3').text(p.name);
    a.children('div').last().children('p').not('.eyebrow').first().text(p.description);
    const chips=a.find('.chips').empty();p.ingredients.split(',').filter(x=>x.trim()).forEach(x=>chips.append($('<li>').text(x.trim())));
    a.find('.how b').text(p.usageTitle);a.find('.how span').text(p.usage);
    a.find('.price').empty().text(fmt(p.price)).append($('<small>').text(p.size));
    a.find('.buy-row a').text(p.button||'Pedir').attr('href',wa+'?text='+encodeURIComponent('Hola, quiero '+p.name+' — '+fmt(p.price)));
    $('#productos .wrap').first().append(a);
  });
  if(!active.length)$('#productos .wrap').first().append($('<p>').text('No hay productos disponibles.'));
  $('.hero-note').text(active.length?range+' · Dúo desde '+duo+' · Trío desde '+trio:'Consultá disponibilidad');
  $('.price-badge b').text(active.length?range:'Sin stock');$('.price-badge').attr('aria-label',active.length?range:'Sin productos');
  $('.combo').each((i,el)=>{const n=i+1, d=discounts(n,s), c=$(el);c.find('.amount').text((active.every(p=>p.price===min)?'':'Desde ')+fmt(Math.max(0,n*min-d)));if(n>1){c.find('.was').text('Desde '+fmt(n*min));c.find('.save').text('Descuento de hasta '+fmt(d));c.find('.flag').text('Promo · '+fmt(d)+' de descuento');}});
  if(!active.length)$('#combos').hide();
  const grid=$('.builder-grid'), pick=grid.find('.pick').first().clone();grid.find('.pick').remove();
  active.forEach((p,i)=>{const a=pick.clone();a.find('img').attr({src:p.photo,alt:p.alt});a.find('b').text(p.name);a.find('small').text(fmt(p.price));a.find('output').attr('id','qty-'+p.id).text(i<2?'1':'0');a.find('button').each((j,b)=>$(b).attr({'data-step':p.id+':'+(j===0?-1:1),'aria-label':(j===0?'Quitar ':'Agregar ')+p.name}));grid.find('.total-box').before(a);});
  for(const sel of state.hidden)$(sel).remove();
  $('body > script').remove();
  const cfg=JSON.stringify({products:active.map(({id,name,price},i)=>({id,name,price,initial:i<2?1:0})),whatsapp:s.whatsapp,pairDiscount:s.pairDiscount,trioDiscount:s.trioDiscount}).replace(/</g,'\\u003c');
  $('body').append($('<script>').attr({id:'shop-config',type:'application/json'}).text(cfg));
  $('body').append($('<script>').attr('src','/shop.js'));
  if(s.css)$('head').append($('<link>').attr({rel:'stylesheet',href:'/custom.css'}));
  return $.html();
}
module.exports={seed,seedFields,groups,sections,images,validate,render,discounts,original};
