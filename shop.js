'use strict';
(()=>{
const config=JSON.parse(document.getElementById('shop-config').textContent);
const strip=document.getElementById('stripTrack');if(strip)strip.innerHTML+=strip.innerHTML;
const el=document.getElementById('confirm-combo');
if(el){
const qty=Object.fromEntries(config.products.map(p=>[p.id,p.initial]));
const fmt=v=>'$'+v.toLocaleString('es-AR');
function update(){
 const n=Object.values(qty).reduce((a,b)=>a+b,0);
 const subtotal=config.products.reduce((a,p)=>a+p.price*qty[p.id],0);
 const dp=[0];for(let i=1;i<=n;i++)dp[i]=Math.max(dp[i-1],i>=2?dp[i-2]+config.pairDiscount:0,i>=3?dp[i-3]+config.trioDiscount:0);
 const saving=Math.min(subtotal,dp[n]), total=subtotal-saving;
 config.products.forEach(p=>document.getElementById('qty-'+p.id).textContent=qty[p.id]);
 document.getElementById('total').textContent=fmt(total);
 document.getElementById('total-label').textContent='Total · '+n+' producto'+(n===1?'':'s');
 document.getElementById('saving').textContent=n?(saving?'Ahorrás '+fmt(saving):'Elegí más productos para combinar'):'Elegí al menos un producto';
 if(n){const msg=['¡Hola! Quiero confirmar mi pedido de Aromática del Sur',...config.products.filter(p=>qty[p.id]).map(p=>qty[p.id]+' × '+p.name+' — '+fmt(p.price*qty[p.id])),'Subtotal: '+fmt(subtotal),'Descuento: '+fmt(saving),'Total: '+fmt(total)];el.href='https://wa.me/'+config.whatsapp+'?text='+encodeURIComponent(msg.join('\n'));el.removeAttribute('aria-disabled');}
 else{el.removeAttribute('href');el.setAttribute('aria-disabled','true');}
 document.querySelectorAll('[data-step]').forEach(b=>{const [id,d]=b.dataset.step.split(':');b.disabled=+d<0?!qty[id]:n>=9;});
}
document.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>{const [id,d]=b.dataset.step.split(':');qty[id]+=+d;update();}));update();
}
const els=document.querySelectorAll('.reveal');
if(!('IntersectionObserver'in window))els.forEach(e=>e.classList.add('in'));
else{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});els.forEach(e=>io.observe(e));}
})();