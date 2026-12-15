const test=require('node:test');
const assert=require('node:assert/strict');
const m=require('./cms-model');
const cheerio=require('cheerio');
test('importa los productos originales y conserva sus precios',()=>{
 assert.equal(m.seed.products.length,2);
 assert.equal(m.seed.products[0].price,49900);
 assert.equal(m.seed.products[1].price,49900);
 assert.ok(m.seedFields.length>30);
 assert.ok(m.images.length>5);
 assert.deepEqual(m.validate(m.seed).products,m.seed.products);
});
test('renderiza el catálogo, promos originales y configuración',()=>{
 const $=cheerio.load(m.render(m.seed));
 assert.equal($('article.product').length,2);
 assert.equal($('.combo .amount').eq(1).text(),'$84.900');
 assert.equal($('.combo .amount').eq(2).text(),'$119.900');
 const c=JSON.parse($('#shop-config').text());
 assert.equal(c.products.length,2);
 assert.equal(c.products[0].price,49900);
 assert.equal(m.discounts(6,m.seed.settings),59600);
});
test('edita productos, precios, imágenes, textos y visibilidad',()=>{
 const s=structuredClone(m.seed);
 s.products[0].name='Producto actualizado';
 s.products[0].price=60000;
 s.products[0].photo='https://example.org/photo.jpg';
 s.products[1].active=false;
 const f=m.seedFields.find(f=>f.kind==='text'&&f.value.includes('Cremas naturales'));
 assert.ok(f);s.fields[f.key]='Texto nuevo';
 s.hidden=['#instagram'];
 const $=cheerio.load(m.render(m.validate(s)));
 assert.equal($('article.product').length,1);
 assert.equal($('article.product h3').text(),'Producto actualizado');
 assert.equal($('article.product .price').text().includes('$60.000'),true);
 assert.equal($('article.product img').attr('src'),'https://example.org/photo.jpg');
 assert.ok($('body').text().includes('Texto nuevo'));
 assert.equal($('#instagram').length,0);
});
test('rechaza URLs ejecutables y precios inválidos',()=>{
 const s=structuredClone(m.seed);s.products[0].photo='javascript:alert(1)';
 assert.throws(()=>m.validate(s));s.products[0].photo=m.seed.products[0].photo;s.products[0].price=-1;
 assert.throws(()=>m.validate(s));
});
test('escapa HTML y configuración de catálogo',()=>{
 const s=structuredClone(m.seed);s.products[0].name='</script><script>alert(1)</script>';
 const $=cheerio.load(m.render(m.validate(s)));
 assert.equal($('article.product h3').first().text(),s.products[0].name);
 assert.equal($('script').length,2);
 assert.equal(JSON.parse($('#shop-config').text()).products[0].name,s.products[0].name);
});