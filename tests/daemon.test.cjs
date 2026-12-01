const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const http=require('node:http');const {spawn,execFileSync}=require('node:child_process');const {once}=require('node:events');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.AGY_TEST_ROOT||path.join(__dirname,'..'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=7000){const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await delay(100)}throw Error('Condition not reached')}
test('real daemon synchronizes two pages without feedback and hot reload survives navigation',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'agy-daemon-'));let context,child;const servers=[];let logs='';let releaseSlow;
 t.after(async()=>{if(child&&!child.killed){child.kill('SIGTERM');await Promise.race([once(child,'exit'),delay(2000)])}await context?.close();for(const s of servers)await new Promise(r=>s.close(r));fs.rmSync(tmp,{recursive:true,force:true})});
 const app=path.join(tmp,'toolkit');fs.cpSync(root,app,{recursive:true,filter:p=>!['.git','node_modules','release'].some(n=>p.split(path.sep).includes(n))});execFileSync(process.env.PYTHON||'python3',[path.join(app,'scripts/build_payload.py')]);
 const fixture=fs.readFileSync(path.join(__dirname,'fixture.html'),'utf8');
 async function serve(){const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');if(req.url==='/slow'){res.write('<!doctype html><html><head><title>Loading</title></head>');releaseSlow=()=>res.end(fixture)}else res.end(fixture)});servers.push(server);server.listen(0,'127.0.0.1');await once(server,'listening');return `http://127.0.0.1:${server.address().port}`}
 const aUrl=await serve(),bUrl=await serve();const profile=path.join(tmp,'profile');context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--remote-debugging-port=0']});
 await context.addInitScript(()=>{window.themeBootCount=0;Object.defineProperty(window,'__AGY_INITIAL_CONFIG__',{configurable:true,get(){return this.__initial},set(v){this.themeBootCount++;this.__initial=v}})});
 const a=await context.newPage(),b=await context.newPage();await a.goto(aUrl);await b.goto(bUrl);
 const config=path.join(app,'theme_config.json');fs.writeFileSync(config,JSON.stringify({themeName:'Midnight Obsidian',inputStyle:'sync'}));
 child=spawn(process.execPath,[path.join(app,'daemon/theme_daemon.js')],{env:{...process.env,AGY_PORT_FILE:path.join(profile,'DevToolsActivePort'),AGY_CONFIG_PATH:config,AGY_DAEMON_STDOUT:'1'},stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
 await until(async()=>await a.evaluate(()=>!!window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__)&&await b.evaluate(()=>!!window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__));await delay(700);
 assert.ok(await a.evaluate(()=>themeBootCount)<=2,'page A repeatedly reinjected: '+logs);assert.ok(await b.evaluate(()=>themeBootCount)<=2,'page B repeatedly reinjected');
 await a.evaluate(()=>window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__({inputStyle:'minimal',dimming:47}));await until(async()=>await b.evaluate(()=>localStorage.getItem('agy_input_v3')==='minimal'));
 assert.equal(await b.evaluate(()=>localStorage.getItem('agy_dimming_v3')),'47');const settled=await b.evaluate(()=>themeBootCount);await delay(500);assert.equal(await b.evaluate(()=>themeBootCount),settled);
 assert.equal(JSON.parse(fs.readFileSync(config,'utf8')).inputStyle,'minimal');
 await b.goto(bUrl+'/slow',{waitUntil:'commit'});await until(()=>!!releaseSlow);await a.evaluate(()=>window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__({dimming:58}));await until(async()=>b.evaluate(()=>window.__AGY_INITIAL_CONFIG__?.dimming===58));releaseSlow();await b.waitForLoadState('domcontentloaded');await until(async()=>b.evaluate(()=>localStorage.getItem('agy_dimming_v3')==='58'));
 fs.writeFileSync(config,JSON.stringify({...JSON.parse(fs.readFileSync(config,'utf8')),avatarSize:41}));await until(async()=>await b.evaluate(()=>localStorage.getItem('agy_avatar_size_v3')==='41'));
 const payloadFile=path.join(app,'dist/theme_payload.js');fs.appendFileSync(payloadFile,'\nwindow.__themeReleaseMarker="latest";\n');await until(async()=>await a.evaluate(()=>window.__themeReleaseMarker==='latest'));
 const errors=[];a.on('pageerror',e=>errors.push(e.message));await a.reload();await until(async()=>await a.evaluate(()=>window.__themeReleaseMarker==='latest'&&localStorage.getItem('agy_input_v3')==='minimal'));
 assert.deepEqual(errors,[]);assert.equal(await a.locator('#agy-custom-theme-sidebar-btn').count(),1);
 const themesFile=path.join(app,'themes/themes.json');const presets=JSON.parse(fs.readFileSync(themesFile,'utf8'));presets['Audit Violet']={...presets['Midnight Obsidian']};fs.writeFileSync(themesFile,JSON.stringify(presets));execFileSync(process.env.PYTHON||'python3',[path.join(app,'scripts/build_payload.py')]);
 await until(async()=>a.evaluate(()=>{window.__ANTIGRAVITY_OPEN_THEME_MODAL__();return !!document.querySelector('.agy-preset-card[data-name="Audit Violet"]')}));
 await a.evaluate(()=>window.__ANTIGRAVITY_APPLY_CUSTOM_THEME__({themeName:'Audit Violet',bubbleName:'Audit Violet'}));await until(async()=>b.evaluate(()=>localStorage.getItem('agy_theme_v3')==='Audit Violet'));assert.equal(JSON.parse(fs.readFileSync(config,'utf8')).themeName,'Audit Violet');
 // Stop only the sandbox daemon, then run its uninstaller without touching OS services.
 child.kill('SIGTERM');await once(child,'exit');child=null;
 const uninstaller=spawn(process.execPath,[path.join(app,'scripts/uninstall.js'),'--keep-autostart'],{env:{...process.env,AGY_PORT_FILE:path.join(profile,'DevToolsActivePort')},stdio:['ignore','pipe','pipe']});let cleanup='';uninstaller.stdout.on('data',d=>cleanup+=d);uninstaller.stderr.on('data',d=>cleanup+=d);const [code]=await once(uninstaller,'exit');assert.equal(code,0,cleanup);assert.equal(await a.locator('#antigravity-custom-theme-active').count(),0);assert.equal(await b.locator('#antigravity-custom-theme-active').count(),0);await a.reload();await delay(500);assert.equal(await a.locator('#antigravity-custom-theme-active').count(),0,'uninstalled bootstrap resurrected theme');
});
