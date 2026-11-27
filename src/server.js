'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) { for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['\"])(.*)\1$/, '$2'); } }
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DB_FILE = process.env.DB_FILE || path.join(DATA_DIR, 'database.json');
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || 'local-demo-secret-change-before-deployment';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@interviewai.demo').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@12345';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
let db = { users: [], interviews: [] };

function id(){ return crypto.randomUUID(); }
function now(){ return new Date().toISOString(); }
function save(){ fs.mkdirSync(DATA_DIR,{recursive:true}); const tmp=DB_FILE+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(db,null,2)); fs.renameSync(tmp,DB_FILE); }
function load(){ fs.mkdirSync(DATA_DIR,{recursive:true}); if(fs.existsSync(DB_FILE)){try{db=JSON.parse(fs.readFileSync(DB_FILE,'utf8'));}catch{throw new Error('Database file is invalid JSON.');}} if(!Array.isArray(db.users)||!Array.isArray(db.interviews)) throw new Error('Database structure is invalid.'); }
function hashPassword(password,salt=crypto.randomBytes(16).toString('hex')){return new Promise((resolve,reject)=>crypto.scrypt(password,salt,64,(e,key)=>e?reject(e):resolve(`${salt}:${key.toString('hex')}`)));}
async function checkPassword(password,stored){const [salt,hex]=String(stored||'').split(':');if(!salt||!hex)return false;const actual=await hashPassword(password,salt);const a=Buffer.from(actual.split(':')[1],'hex'),b=Buffer.from(hex,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b);}
function b64(v){return Buffer.from(JSON.stringify(v)).toString('base64url');}
function signToken(user){const head=b64({alg:'HS256',typ:'JWT'}),body=b64({id:user.id,role:user.role,name:user.name,exp:Math.floor(Date.now()/1000)+7*86400});const sig=crypto.createHmac('sha256',JWT_SECRET).update(`${head}.${body}`).digest('base64url');return `${head}.${body}.${sig}`;}
function verifyToken(token){const p=String(token||'').split('.');if(p.length!==3)throw new Error('Invalid token');const sig=crypto.createHmac('sha256',JWT_SECRET).update(`${p[0]}.${p[1]}`).digest();const got=Buffer.from(p[2],'base64url');if(sig.length!==got.length||!crypto.timingSafeEqual(sig,got))throw new Error('Invalid token');const payload=JSON.parse(Buffer.from(p[1],'base64url').toString());if(payload.exp<Date.now()/1000)throw new Error('Expired token');return payload;}
function send(res,status,data,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));}
function publicUser(u){return {id:u.id,name:u.name,email:u.email,role:u.role,createdAt:u.createdAt};}
function safeInterview(i,hideAnswers=false){const copy=JSON.parse(JSON.stringify(i));copy._id=copy.id;if(hideAnswers)copy.questions=copy.questions.map(q=>{delete q.answer;return q;});return copy;}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>1024*1024)throw Object.assign(new Error('Request body is too large.'),{status:413});}if(!raw)return {};try{return JSON.parse(raw);}catch{throw Object.assign(new Error('Invalid JSON body.'),{status:400});}}
function auth(req){const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!token)throw Object.assign(new Error('Please sign in first.'),{status:401});try{return verifyToken(token);}catch{throw Object.assign(new Error('Session expired. Please sign in again.'),{status:401});}}
const questionBank={
 technical:[
  'Explain the difference between a stack and a queue, and give one practical use for each.',
  'What is the difference between frontend and backend development?',
  'How would you find and fix a bug in a program that produces an unexpected result?',
  'Explain what an API is and how a web application uses one.',
  'What is the purpose of version control, such as Git, in software development?',
  'Describe the difference between SQL and NoSQL databases.',
  'What happens when a user enters a website address in a browser?'
 ],general:[
  'Tell me about yourself and the experiences that are most relevant to this opportunity.',
  'What are your greatest strengths, and how have you demonstrated them?',
  'Describe a challenging situation you faced and how you handled it.',
  'Why are you interested in this role or subject?',
  'What is one skill you are currently working to improve, and how are you developing it?',
  'How do you organize your work when you have several deadlines?',
  'Where would you like to be professionally or academically in the next few years?'
 ],behavioral:[
  'Describe a time you worked with someone whose approach was different from yours.',
  'Tell me about a time you made a mistake. What did you learn?',
  'Give an example of when you took initiative to solve a problem.',
  'Describe a situation where you had to meet a difficult deadline.',
  'Tell me about a time you received feedback and how you responded.'
 ],hr:[
  'Why should we select you for this position?',
  'What motivates you to do your best work?',
  'How do you handle pressure or unexpected changes?',
  'What kind of work environment helps you perform well?',
  'What are your expectations from this opportunity?'
 ],academic:[
  'What interested you in choosing this subject or field of study?',
  'Which topic in your studies has challenged you the most, and why?',
  'How do you apply theoretical knowledge to practical problems?',
  'Describe a project or assignment you are proud of.',
  'What academic skill would you most like to strengthen?'
 ]};
function localQuestions(role,type,count){const key=String(type||'General').toLowerCase();let pool=questionBank[key]||questionBank.general;if(key==='technical')pool=questionBank.technical;const roleSafe=String(role).trim();const first=`What are the most important skills and concepts someone needs to succeed as a ${roleSafe}?`;const list=[first,...pool.filter(q=>q!==first)];return Array.from({length:count},(_,i)=>({question:list[i%list.length]}));}
async function gemini(prompt){if(!GEMINI_API_KEY)return null;const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',temperature:0.7}}),signal:AbortSignal.timeout(25000)});if(!response.ok)throw new Error(`Gemini request failed (${response.status}). The local question/evaluation fallback is available when no API key is configured.`);const data=await response.json();const text=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';return JSON.parse(text.replace(/^```json\s*/i,'').replace(/```$/,'').trim());}
function localEvaluation(interview,answers){const evaluations=interview.questions.map((q,i)=>{const words=answers[i].trim().split(/\s+/).filter(Boolean);const score=Math.min(10,Math.max(2,Math.round(2+Math.min(words.length,100)/15)));let feedback=words.length<15?'Your answer is quite short. Add a clear explanation and a specific example.':words.length<40?'Good start. Improve it by organizing your points and including a practical example.':'You provided a detailed response. Make it even stronger by highlighting the result, relevant evidence, and what you learned.';return {score,feedback};});const totalScore=Math.round(evaluations.reduce((s,x)=>s+x.score,0)/evaluations.length*10);return {evaluations,overallFeedback:'This practice evaluation is based on answer completeness and clarity indicators. Review each suggestion, add specific examples, and practice explaining your reasoning. For expert AI-generated feedback, configure a valid Gemini API key.',totalScore};}
async function seedAdmin(){if(!db.users.some(u=>u.email===ADMIN_EMAIL)){db.users.push({id:id(),name:'System Administrator',email:ADMIN_EMAIL,password:await hashPassword(ADMIN_PASSWORD),role:'admin',createdAt:now()});save();}}
async function handler(req,res){
 const url=new URL(req.url,'http://localhost');const pathname=url.pathname;const method=req.method;
 if(method==='GET'&&pathname==='/api/health')return send(res,200,{status:'ok',service:'AI Interview System',database:'connected',ai:GEMINI_API_KEY?'gemini-configured':'local-fallback'});
 if(method==='POST'&&pathname.startsWith('/api/')){
  const data=await body(req);
  if(pathname==='/api/auth/register'){
   const name=String(data.name||'').trim(),email=String(data.email||'').trim().toLowerCase(),password=String(data.password||'');
   if(!name||!/^\S+@\S+\.\S+$/.test(email)||password.length<8)return send(res,400,{message:'Enter a valid name, email and a password of at least 8 characters.'});
   if(db.users.some(u=>u.email===email))return send(res,409,{message:'An account with this email already exists.'});
   const user={id:id(),name,email,password:await hashPassword(password),role:'user',createdAt:now()};db.users.push(user);save();return send(res,201,{token:signToken(user),user:publicUser(user)});
  }
  if(pathname==='/api/auth/login'){
   const email=String(data.email||'').trim().toLowerCase(),user=db.users.find(u=>u.email===email);if(!user||!await checkPassword(String(data.password||''),user.password))return send(res,401,{message:'Incorrect email or password.'});return send(res,200,{token:signToken(user),user:publicUser(user)});
  }
  if(pathname==='/api/interviews'){
   const user=auth(req),roleTitle=String(data.roleTitle||'').trim(),interviewType=String(data.interviewType||'General'),difficulty=String(data.difficulty||'Intermediate'),count=Math.min(10,Math.max(3,Number(data.count)||5));if(!roleTitle)return send(res,400,{message:'Please enter a job role or subject.'});
   let questions;try{const ai=await gemini(`Create ${count} original ${difficulty} ${interviewType} interview questions for the role ${roleTitle}. Return JSON only: {"questions":[{"question":"..."}]}`);questions=ai?.questions?.slice(0,count).map(q=>({question:String(q.question||'')})).filter(q=>q.question);}catch(e){console.warn('Gemini question generation unavailable; using local question bank:',e.message);}
   if(!questions||questions.length<count)questions=localQuestions(roleTitle,interviewType,count);
   const interview={id:id(),userId:user.id,roleTitle,interviewType,difficulty,questions,status:'in-progress',createdAt:now(),updatedAt:now()};db.interviews.push(interview);save();return send(res,201,{interview:safeInterview(interview)});
  }
  const submitMatch=pathname.match(/^\/api\/interviews\/([^/]+)\/submit$/);if(submitMatch){const user=auth(req),interview=db.interviews.find(i=>i.id===submitMatch[1]&&i.userId===user.id);if(!interview)return send(res,404,{message:'Interview not found.'});if(interview.status==='completed')return send(res,409,{message:'This interview has already been submitted.'});const answers=Array.isArray(data.answers)?data.answers:[];if(answers.length!==interview.questions.length||answers.some(a=>!String(a||'').trim()))return send(res,400,{message:'Please answer every question before submitting.'});const clean=answers.map(a=>String(a).slice(0,5000));let evaluation;try{evaluation=await gemini(`Evaluate these interview answers for ${interview.roleTitle}. Give each answer a score 0-10 and constructive feedback. Return JSON only: {"evaluations":[{"score":0,"feedback":"..."}],"overallFeedback":"...","totalScore":0}. Data: ${JSON.stringify(interview.questions.map((q,i)=>({question:q.question,answer:clean[i]})))}`);}catch(e){console.warn('Gemini evaluation unavailable; using local practice evaluation:',e.message);}
   if(!evaluation||!Array.isArray(evaluation.evaluations)||evaluation.evaluations.length!==clean.length)evaluation=localEvaluation(interview,clean);
   interview.questions=interview.questions.map((q,i)=>({...q,answer:clean[i],score:Math.max(0,Math.min(10,Number(evaluation.evaluations[i].score)||0)),feedback:String(evaluation.evaluations[i].feedback||'')}));interview.totalScore=Math.max(0,Math.min(100,Number(evaluation.totalScore)||0));interview.overallFeedback=String(evaluation.overallFeedback||'Review your answers and continue practicing.');interview.status='completed';interview.updatedAt=now();save();return send(res,200,{interview:safeInterview(interview)});
  }
 }
 if(method==='GET'&&pathname.startsWith('/api/')){
  if(pathname==='/api/me'){const user=auth(req),found=db.users.find(u=>u.id===user.id);if(!found)return send(res,404,{message:'User not found.'});return send(res,200,{user:publicUser(found)});}
  if(pathname==='/api/interviews'){const user=auth(req),interviews=db.interviews.filter(i=>i.userId===user.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(i=>safeInterview(i,true));return send(res,200,{interviews});}
  const one=pathname.match(/^\/api\/interviews\/([^/]+)$/);if(one){const user=auth(req),interview=db.interviews.find(i=>i.id===one[1]&&i.userId===user.id);return interview?send(res,200,{interview:safeInterview(interview)}):send(res,404,{message:'Interview not found.'});}
  if(pathname==='/api/admin/overview'){const user=auth(req);if(user.role!=='admin')return send(res,403,{message:'Administrator access required.'});const all=db.interviews.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));return send(res,200,{users:db.users.filter(u=>u.role==='user').length,total:all.length,completed:all.filter(i=>i.status==='completed').length,recent:all.slice(0,10).map(i=>({...i,user:(()=>{const u=db.users.find(x=>x.id===i.userId);return u?{name:u.name,email:u.email}:null;})(),questions:undefined}))});}
  return send(res,404,{message:'API route not found.'});
 }
 if(method==='GET'||method==='HEAD'){
  const requested=pathname==='/'?'/index.html':decodeURIComponent(pathname);const file=path.resolve(PUBLIC,'.'+requested);if(!file.startsWith(PUBLIC+path.sep)&&file!==path.join(PUBLIC,'index.html'))return send(res,403,{message:'Forbidden'});if(!fs.existsSync(file)||!fs.statSync(file).isFile())return send(res,404,{message:'Not found'});res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});return res.end(method==='HEAD'?undefined:fs.readFileSync(file));
 }
 return send(res,405,{message:'Method not allowed.'});
}
async function main(){load();await seedAdmin();const server=http.createServer((req,res)=>{handler(req,res).catch(err=>{console.error(err);if(!res.headersSent)send(res,err.status||500,{message:err.status?err.message:'Internal server error.'});else res.destroy();});});server.listen(PORT,'0.0.0.0',()=>console.log(`AI Interview System running at http://localhost:${PORT}`));}
main().catch(e=>{console.error('Startup failed:',e.message);process.exit(1);});
