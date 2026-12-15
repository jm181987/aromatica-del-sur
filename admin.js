'use strict';
const $=id=>document.getElementById(id);
let state,revision,definitions,sections,activeTab='products',dirty=false;
const sectionNames={'.hero':'Portada','.strip':'Cinta de beneficios','#productos':'Productos','#combos':'Promociones','#ingredientes':'Ingredientes','#instagram':'Instagram','section:has(.steps)':'Cómo pedir','section:has(.faq)':'Preguntas frecuentes','.final':'Cierre'};
const productFields=[['name','Nombre'],['eyebrow','Texto superior'],['description','Descripción','area'],['tag','Etiqueta'],['alt','Descripción accesible de la foto'],['ingredients','Ingredientes separados por coma','area'],['usageTitle','Título de instrucciones'],['usage','Modo de uso','area'],['size','Presentación y envío'],['button','Texto del botón']];
function node(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;}
function notice(msg,error=false){$('notice').textContent=msg;$('notice').className=error?'error':'';}
function mark(){dirty=true;$('save').textContent='Publicar cambios *';}
function clean(){dirty=false;$('save').textContent='Publicar cambios';$('revision').textContent='Revisión '+revision+' · Cambios publicados';}
async function api(path,method='GET',body){
 const r=await fetch('/api/admin/'+path,{method,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json','X-CMS-Request':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>({error:'Respuesta inválida'}));
 if(!r.ok){const e=Error(data.error||'Error '+r.status);e.status=r.status;throw e;}return data;
}
function labelInput(label,value,change,type='text'){
 const wrap=node('label',label), input=node(type==='area'?'textarea':'input');
 if(type!=='area')input.type=type;
 if(type==='number'){input.min='0';input.step='1';input.max='100000000';}
 input.value=value??'';input.addEventListener('input',()=>{change(type==='number'?input.valueAsNumber:input.value);mark();});wrap.append(input);return wrap;
}
function check(label,value,change){const wrap=node('label',undefined,'check'), input=node('input');input.type='checkbox';input.checked=value;input.addEventListener('change',()=>{change(input.checked);mark();});wrap.append(input,node('span',label));return wrap;}
function button(text,handler,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',handler);return b;}
function imageControl(label,value,change){
 const wrap=node('div',undefined,'field'), photo=node('img');photo.className='photo';photo.alt=label;photo.src=value||'';
 const input=labelInput(label+' — URL HTTPS o imagen actual',value?.startsWith('data:')?'':value,v=>{change(v);photo.src=v;});
 const upload=node('input');upload.type='file';upload.accept='image/jpeg,image/png,image/webp,image/gif';
 const uploadLabel=node('label','Subir JPG, PNG, WebP o GIF (hasta 2 MB)');uploadLabel.append(upload);
 upload.addEventListener('change',()=>{
  const file=upload.files[0];if(!file)return;
  if(file.size>2000000||!/^image\/(jpeg|png|webp|gif)$/.test(file.type)){notice('Elegí una imagen compatible de hasta 2 MB.',true);return;}
  const reader=new FileReader();reader.onload=()=>{change(reader.result);photo.src=reader.result;input.querySelector('input').value='';mark();notice('Foto preparada. Publicá para guardar.');};reader.onerror=()=>notice('No se pudo leer la foto',true);reader.readAsDataURL(file);
 });
 wrap.append(photo,input,uploadLabel);return wrap;
}
function renderProducts(panel){
 const top=node('div',undefined,'card-head');top.append(node('h2','Catálogo · '+state.products.length+' productos'),button('+ Nuevo producto',()=>{
  if(state.products.length>=100)return notice('Máximo de 100 productos',true);
  state.products.push({id:crypto.randomUUID(),name:'Nuevo producto',eyebrow:'',description:'',price:1,photo:'/original-media/0',alt:'',tag:'',ingredients:'',usageTitle:'Cómo usarlo',usage:'',size:'',button:'Pedir',active:false});mark();render();
 },'primary'));panel.append(top,node('p','Los cambios de precio se reflejan en el catálogo y el selector de combos. Los productos desactivados no aparecen en la tienda.'));
 const grid=node('div',undefined,'grid');
 state.products.forEach((p,i)=>{
  const card=node('article',undefined,'card product-card'), head=node('div',undefined,'card-head');
  head.append(node('h2',p.name),button('Eliminar',()=>{if(confirm('¿Eliminar este producto del catálogo?')){state.products.splice(i,1);mark();render();}},'danger'));
  card.append(head,imageControl('Foto del producto',p.photo,v=>p.photo=v),labelInput('Precio en pesos argentinos',p.price,v=>p.price=v,'number'),check('Visible y disponible',p.active,v=>p.active=v));
  productFields.forEach(([key,title,type])=>card.append(labelInput(title,p[key],v=>p[key]=v,type)));
  const actions=node('div',undefined,'actions');const up=button('↑ Subir',()=>{[state.products[i-1],state.products[i]]=[state.products[i],state.products[i-1]];mark();render();});up.disabled=i===0;const down=button('↓ Bajar',()=>{[state.products[i+1],state.products[i]]=[state.products[i],state.products[i+1]];mark();render();});down.disabled=i===state.products.length-1;actions.append(up,down);card.append(actions);grid.append(card);
 });panel.append(grid);
}
function renderSettings(panel){
 const card=node('div',undefined,'card');card.append(node('h2','Promociones y contacto'),node('p','Los descuentos son importes fijos en pesos argentinos por cada grupo de dos o tres productos. El selector busca la combinación que más ahorra, sin superar el subtotal.'));
 [['pairDiscount','Descuento por 2 unidades','number'],['trioDiscount','Descuento por 3 unidades','number'],['whatsapp','WhatsApp internacional, solo dígitos'],['phoneLabel','Teléfono visible'],['instagram','Usuario de Instagram, sin @']].forEach(([key,title,type])=>card.append(labelInput(title,state.settings[key],v=>state.settings[key]=v,type)));
 panel.append(card);
}
function renderContent(panel){
 panel.append(node('h2','Textos, fotos y enlaces del sitio'),node('p','Editá las secciones originales, incluyendo cabecera, portada, ingredientes, preguntas frecuentes, Instagram, pie y SEO. Las etiquetas conservan el formato del diseño. Podés usar {telefono}, {instagram}, {precio}, {duo} y {trio} como valores dinámicos.'));
 const groups=[...new Set(definitions.map(f=>f.group))];
 for(const group of groups){
  const block=node('details',undefined,'card');block.append(node('summary',group));
  for(const f of definitions.filter(x=>x.group===group)){
   const row=node('div',undefined,'field'),current=Object.hasOwn(state.fields,f.key)?state.fields[f.key]:f.value;
   const set=v=>{state.fields[f.key]=v;};
   if(f.kind==='image')row.append(imageControl(f.label,current,set));
   else row.append(labelInput(f.label+' · '+f.key,current,set,f.kind==='text'?'area':'text'));
   const reset=button('Restaurar original',()=>{delete state.fields[f.key];mark();render();});row.append(reset);block.append(row);
  }panel.append(block);
 }
}
function renderDesign(panel){
 const card=node('div',undefined,'card');card.append(node('h2','Secciones visibles'));
 sections.forEach(s=>card.append(check(sectionNames[s]||s,!state.hidden.includes(s),v=>{state.hidden=v?state.hidden.filter(x=>x!==s):[...state.hidden,s];})));
 card.append(node('h2','Estilos personalizados'),node('p','CSS adicional para ajustar tipografías, colores, fondos y espaciado. No se permiten importaciones ni URLs.'),labelInput('CSS',state.settings.css,v=>state.settings.css=v,'area'));panel.append(card);
}
function render(){
 const panel=$('panel');panel.replaceChildren();
 document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('selected',b.dataset.tab===activeTab);b.setAttribute('aria-pressed',String(b.dataset.tab===activeTab));});
 if(activeTab==='products')renderProducts(panel);
 if(activeTab==='settings')renderSettings(panel);
 if(activeTab==='content')renderContent(panel);
 if(activeTab==='design')renderDesign(panel);
 if(activeTab==='preview'){panel.append(node('p','Vista pública de los cambios ya publicados. Publicá para ver las últimas ediciones.'));const frame=node('iframe');frame.title='Vista de la tienda publicada';frame.src='/';frame.setAttribute('sandbox','allow-scripts');panel.append(frame);}
}
async function load(){
 const result=await api('site');state=result.site;revision=result.revision;definitions=result.fields;sections=result.sections;
 $('login').hidden=true;$('workspace').hidden=false;clean();render();
}
function showLogin(){state=undefined;dirty=false;$('workspace').hidden=true;$('login').hidden=false;}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const form=e.currentTarget, b=form.querySelector('button');
 if(b.disabled)return;
 const data=Object.fromEntries(new FormData(form));b.disabled=true;
 try{
  await api('login','POST',data);
  form.reset();
  await load();
  notice('Sesión iniciada');
 }catch(err){notice(err.message,true);}finally{b.disabled=false;}
});
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){activeTab=b.dataset.tab;render();}});
$('save').addEventListener('click',async()=>{
 const b=$('save');b.disabled=true;
 try{const r=await api('site','PUT',{site:state,revision});revision=r.revision;clean();notice('Cambios publicados correctamente.');if(activeTab==='preview')render();}
 catch(err){notice(err.message,true);if(err.status===401)showLogin();}finally{b.disabled=false;}
});
$('logout').addEventListener('click',async()=>{
 if(dirty&&!confirm('¿Salir sin publicar los cambios?'))return;
 try{await api('logout','POST',{});showLogin();notice('Sesión cerrada');}catch(err){if(err.status===401)showLogin();else notice(err.message,true);}
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
const loginButton=$('login-form').querySelector('button');
loginButton.disabled=true;
load().catch(e=>{showLogin();if(e.status!==401)notice(e.message,true);}).finally(()=>{loginButton.disabled=false;});
