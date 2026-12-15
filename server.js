'use strict';
const express=require('express');
const crypto=require('node:crypto');
const path=require('node:path');
const {Pool}=require('pg');
const model=require('./cms-model');
const app=express();
app.disable('x-powered-by');
const origin=new URL(process.env.PUBLIC_ORIGIN||'https://aromaticadelsur.knjpro.site').origin;
const secure=origin.startsWith('https:');
const email=(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
const password=process.env.ADMIN_PASSWORD||'';
const salt=crypto.randomBytes(32);
const passwordHash=password?crypto.scryptSync(password,salt,32):null;
const sessionKey=crypto.createHash('sha256').update(email+'\0'+password).digest();
const cookie='aromatica_admin';
let pool;
let dbConfigError='missing_database_url';
function dbReason(err){
 const code=String(err?.code||'');
 const msg=String(err?.message||'');
 if(code==='DB_CONFIG')return dbConfigError;
 if(code==='ECONNREFUSED')return 'connection_refused';
 if(['ETIMEDOUT','EHOSTUNREACH','ENETUNREACH','ENOTFOUND','EAI_AGAIN'].includes(code)||/timeout/i.test(msg))return 'network_or_timeout';
 if(code==='28P01'||code==='28000')return 'authentication_failed';
 if(code==='3D000')return 'database_not_found';
 if(code==='42501')return 'insufficient_permissions';
 if(/server does not support ssl|server does not support tls/i.test(msg))return 'tls_not_supported';
 if(code==='ERR_TLS_CERT_ALTNAME_INVALID')return 'tls_hostname_mismatch';
 if(['DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT','UNABLE_TO_GET_ISSUER_CERT_LOCALLY'].includes(code))return 'tls_untrusted_certificate';
 if(code==='CERT_HAS_EXPIRED')return 'tls_certificate_expired';
 if(code.startsWith('ERR_TLS')||code.includes('CERT')||/SSL|TLS|certificate/i.test(msg))return 'tls_configuration';
 return 'database_or_schema_error';
}
if(process.env.DATABASE_URL){
 try{
  const url=new URL(process.env.DATABASE_URL.trim());
  if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||!url.pathname.slice(1))throw Error('Invalid database URL');
  for(const k of ['sslmode','sslcert','sslkey','sslrootcert','ssl'])url.searchParams.delete(k);
  pool=new Pool({connectionString:url.href,ssl:process.env.DB_SSL==='disable'?false:{rejectUnauthorized:true,...(process.env.DB_CA_CERT?{ca:process.env.DB_CA_CERT.replace(/\\n/g,'\n')}:{})},max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:10000});
  pool.on('error',err=>console.error('PostgreSQL:',dbReason(err)));
 }catch{dbConfigError='invalid_database_url';console.error('PostgreSQL:',dbConfigError);}
}
let initializing;
async function db(){
 if(!pool)throw Object.assign(Error('Database unavailable'),{code:'DB_CONFIG'});
 if(!initializing)initializing=(async()=>{
 const client=await pool.connect();
 try{
 await client.query('BEGIN');
 await client.query('SELECT pg_advisory_xact_lock(947235201)');
 await client.query('CREATE TABLE IF NOT EXISTS aromatica_cms_site_v1 (id integer PRIMARY KEY CHECK(id=1), data jsonb NOT NULL, revision bigint NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now())');
 await client.query('CREATE TABLE IF NOT EXISTS aromatica_cms_sessions_v1 (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL)');
 await client.query('INSERT INTO aromatica_cms_site_v1(id,data) VALUES(1,$1::jsonb) ON CONFLICT(id) DO NOTHING',[JSON.stringify(model.seed)]);
 await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
 })().catch(e=>{initializing=null;throw e;});
 await initializing;return pool;
}
async function getSite(){const p=await db();return (await p.query('SELECT data, revision, updated_at FROM aromatica_cms_site_v1 WHERE id=1')).rows[0];}
app.use((req,res,next)=>{
 res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
 if(req.path.startsWith('/admin')||req.path.startsWith('/api/'))res.set('Cache-Control','no-store');
 next();
});
app.use('/api/admin',(req,res,next)=>{
 res.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
 if(!['GET','HEAD'].includes(req.method)&&(req.get('origin')!==origin||req.get('x-cms-request')!=='1'||!req.is('application/json')))return res.status(403).json({error:'Solicitud de origen inválido'});
 next();
});
app.use('/api/admin',express.json({limit:'20mb'}));
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split('=')).filter(x=>x.length===2));
const tokenHash=t=>crypto.createHmac('sha256',sessionKey).update(t).digest('hex');
const opts={httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:8*3600000};
async function auth(req,res,next){
 if(!email||!passwordHash)return res.status(503).json({error:'Administrador no configurado'});
 const token=cookies(req)[cookie];
 if(!token||!(/^[a-f0-9]{64}$/).test(token))return res.status(401).json({error:'Iniciá sesión'});
 const p=await db();
 const found=await p.query('SELECT 1 FROM aromatica_cms_sessions_v1 WHERE token_hash=$1 AND expires_at>now()',[tokenHash(token)]);
 if(!found.rowCount)return res.status(401).json({error:'Sesión vencida'});
 req.token=token;next();
}
let attempts=0,windowStart=Date.now();
app.post('/api/admin/login',async(req,res)=>{
 if(!email||!passwordHash)return res.status(503).json({error:'Configurá ADMIN_EMAIL y ADMIN_PASSWORD en Coolify'});
 if(Date.now()-windowStart>60000){windowStart=Date.now();attempts=0;}
 if(++attempts>12)return res.status(429).json({error:'Demasiados intentos. Probá en un minuto.'});
 const input=req.body||{};
 if(typeof input.password!=='string'||input.password.length>256||typeof input.email!=='string'||input.email.length>254)return res.status(401).json({error:'Credenciales incorrectas'});
 const hash=await new Promise((resolve,reject)=>crypto.scrypt(input.password,salt,32,(err,key)=>err?reject(err):resolve(key)));
 const valid=crypto.timingSafeEqual(hash,passwordHash)&&input.email.trim().toLowerCase()===email;
 if(!valid)return res.status(401).json({error:'Credenciales incorrectas'});
 const p=await db(),token=crypto.randomBytes(32).toString('hex');
 await p.query('DELETE FROM aromatica_cms_sessions_v1 WHERE expires_at<=now()');
 await p.query("INSERT INTO aromatica_cms_sessions_v1(token_hash,expires_at) VALUES($1,now()+interval '8 hours')",[tokenHash(token)]);
 res.cookie(cookie,token,opts).json({ok:true});
});
app.post('/api/admin/logout',auth,async(req,res)=>{
 const p=await db();await p.query('DELETE FROM aromatica_cms_sessions_v1 WHERE token_hash=$1',[tokenHash(req.token)]);
 const {maxAge,...clear}=opts;res.clearCookie(cookie,clear).json({ok:true});
});
app.get('/api/admin/site',auth,async(req,res)=>{
 const row=await getSite();
 res.json({site:row.data,revision:String(row.revision),updatedAt:row.updated_at,fields:model.seedFields,sections:model.sections});
});
app.put('/api/admin/site',auth,async(req,res)=>{
 let site;
 try{site=model.validate(req.body.site);}catch(e){return res.status(400).json({error:e.message});}
 const revision=req.body.revision;
 if(typeof revision!=='string'||!/^\d{1,18}$/.test(revision))return res.status(400).json({error:'Revisión inválida'});
 const p=await db();
 const result=await p.query('UPDATE aromatica_cms_site_v1 SET data=$1::jsonb,revision=revision+1,updated_at=now() WHERE id=1 AND revision=$2 RETURNING revision,updated_at',[JSON.stringify(site),revision]);
 if(!result.rowCount)return res.status(409).json({error:'Otra sesión publicó cambios. Recargá antes de guardar.'});
 res.json({ok:true,revision:String(result.rows[0].revision),updatedAt:result.rows[0].updated_at});
});
app.get('/api/health/db',async(req,res)=>{
 try{const p=await db();await p.query('SELECT 1');res.json({database:'connected'});}
 catch(err){const reason=dbReason(err);console.error('PostgreSQL:',reason);res.status(503).json({database:'unavailable',reason});}
});
app.get('/healthz',(req,res)=>res.json({ok:true}));
app.get('/admin', (req,res)=>{
 res.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 res.sendFile(path.join(__dirname,'admin.html'));
});
for(const name of ['admin.js','admin.css','shop.js','og-image.jpg'])app.get('/'+name,(req,res)=>res.sendFile(path.join(__dirname,name)));
app.get('/original-media/:id',(req,res)=>{
 if(!/^\d+$/.test(req.params.id))return res.sendStatus(404);
 const src=model.images[Number(req.params.id)];if(!src)return res.sendStatus(404);
 const match=src.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.*)$/);if(!match)return res.sendStatus(404);
 res.set('Cache-Control','public,max-age=3600').type(match[1]).send(Buffer.from(match[2],'base64'));
});
app.get('/custom.css',async(req,res)=>{const row=await getSite();res.set('Cache-Control','no-store').type('text/css').send(row.data.settings.css||'');});
app.get(['/', '/index.html'],async(req,res)=>{
 try{const row=await getSite();res.set('Cache-Control','no-store').type('html').send(model.render(row.data));}
 catch(err){console.error('No se pudo cargar el catálogo:',dbReason(err));res.status(503).type('text').send('Tienda temporalmente no disponible. Intentá nuevamente.');}
});
app.use((req,res)=>res.status(404).type('text').send('No encontrado'));
app.use((err,req,res,next)=>{
 if(res.headersSent)return next(err);
 console.error('Error de aplicación:',err.code||err.type||'internal');
 res.status(err.type==='entity.too.large'?413:err.status===400?400:503).json({error:err.type==='entity.too.large'?'Contenido demasiado grande (máximo 20 MB)':err.status===400?'Solicitud inválida':'Servicio temporalmente no disponible'});
});
app.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>{console.log('Aromática del Sur CMS iniciado');db().then(()=>console.log('PostgreSQL: conectado e inicializado')).catch(err=>console.error('PostgreSQL:',dbReason(err)));});
