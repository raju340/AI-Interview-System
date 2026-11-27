'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {setTimeout:delay}=require('node:timers/promises');
(async()=>{
 const root=path.resolve(__dirname,'..');const port=Number(process.env.TEST_PORT||5187);const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aiis-test-'));const testDb=path.join(temp,'database.json');
 const child=spawn(process.execPath,[path.join(root,'src/server.js')],{cwd:root,env:{...process.env,PORT:String(port),JWT_SECRET:'test-secret-which-is-long-enough',ADMIN_EMAIL:'admin@interviewai.demo',ADMIN_PASSWORD:'Admin@12345',DB_FILE:testDb,DATA_DIR:temp},stdio:['ignore','pipe','pipe']});let logs='';child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x);
 const base=`http://127.0.0.1:${port}`;async function req(url,options={}){const r=await fetch(base+url,{...options,headers:{'content-type':'application/json',...(options.headers||{})}});const data=await r.json();return {status:r.status,data};}
 try{
  let ready=false;for(let i=0;i<60;i++){if(child.exitCode!==null)throw new Error('Server exited: '+logs);try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break;}}catch{}await delay(250);}assert.ok(ready,'server starts and health endpoint responds');
  let page=await fetch(base+'/');assert.equal(page.status,200,'landing page loads');assert.match(await page.text(),/InterviewAI/);let r;
  r=await req('/api/auth/register',{method:'POST',body:JSON.stringify({name:'Test Student',email:'student@example.com',password:'Password123'})});assert.equal(r.status,201,'student registration');const studentToken=r.data.token;assert.ok(studentToken);
  r=await req('/api/auth/register',{method:'POST',body:JSON.stringify({name:'Test Student',email:'student@example.com',password:'Password123'})});assert.equal(r.status,409,'duplicate email blocked');
  r=await req('/api/me',{headers:{authorization:'Bearer '+studentToken}});assert.equal(r.status,200,'authenticated profile');assert.equal(r.data.user.email,'student@example.com');
  r=await req('/api/interviews',{method:'POST',headers:{authorization:'Bearer '+studentToken},body:JSON.stringify({roleTitle:'Junior Web Developer',interviewType:'Technical',difficulty:'Beginner',count:3})});assert.equal(r.status,201,'interview generation');const interviewId=r.data.interview.id;assert.equal(r.data.interview.questions.length,3);
  r=await req('/api/interviews',{headers:{authorization:'Bearer '+studentToken}});assert.equal(r.status,200,'history endpoint');assert.equal(r.data.interviews.length,1);
  r=await req(`/api/interviews/${interviewId}`,{headers:{authorization:'Bearer '+studentToken}});assert.equal(r.status,200,'interview detail');
  r=await req(`/api/interviews/${interviewId}/submit`,{method:'POST',headers:{authorization:'Bearer '+studentToken},body:JSON.stringify({answers:['I build web applications using HTML CSS and JavaScript. I test my work and fix issues.','An API lets different parts of software communicate.','Git tracks code changes and supports teamwork.']})});assert.equal(r.status,200,'interview evaluation');assert.equal(r.data.interview.status,'completed');assert.equal(r.data.interview.questions.length,3);assert.ok(r.data.interview.totalScore>=0);
  r=await req(`/api/interviews/${interviewId}/submit`,{method:'POST',headers:{authorization:'Bearer '+studentToken},body:JSON.stringify({answers:['again','again','again']})});assert.equal(r.status,409,'duplicate submission blocked');
  r=await req('/api/admin/overview',{headers:{authorization:'Bearer '+studentToken}});assert.equal(r.status,403,'student blocked from admin endpoint');
  r=await req('/api/auth/login',{method:'POST',body:JSON.stringify({email:'admin@interviewai.demo',password:'Admin@12345'})});assert.equal(r.status,200,'default admin login');const adminToken=r.data.token;
  r=await req('/api/admin/overview',{headers:{authorization:'Bearer '+adminToken}});assert.equal(r.status,200,'admin overview');assert.equal(r.data.users,1);assert.equal(r.data.total,1);assert.equal(r.data.completed,1);
  r=await req('/api/interviews',{headers:{authorization:'Bearer invalid'}});assert.equal(r.status,401,'invalid token rejected');
  console.log('PASS: server startup, static page, health, registration, duplicate protection, profile, interview creation, history, detail, evaluation, duplicate submit protection, role authorization, admin login/dashboard, invalid token.');
 }catch(e){console.error('FAIL:',e.message,'\nSERVER LOGS:\n'+logs);process.exitCode=1;}finally{child.kill('SIGTERM');await delay(200);fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
