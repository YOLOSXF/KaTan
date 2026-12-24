// Local Chrome UI regression: real room, canvas setup, trade, reconnection and mobile layouts.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {createGame,serialize,playerAct,legalSetup} from '../game/engine.js';
import {ruleBotAction} from '../bot.js';
const chromeBin=process.env.CHROME_BIN || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
if(!chromeBin) throw new Error('Set CHROME_BIN to a Chrome/Chromium executable.');
const port=22000+Math.floor(Math.random()*8000),origin=`http://127.0.0.1:${port}`;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'catan-ui-'));
const output=path.resolve('artifacts/ui');fs.mkdirSync(output,{recursive:true});
const chromeStartupTimeout=Math.max(5000,Number(process.env.UI_CHROME_STARTUP_TIMEOUT_MS)||30000);
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),CATAN_AI_BASE_URL:'',CATAN_AI_MODEL:'',CATAN_AI_KEY:''},stdio:'ignore'});
const chrome=spawn(chromeBin,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let socket;const errors=[];let seq=0;const callbacks=new Map();
try{
  const endpoint=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error(`Chrome startup timed out after ${chromeStartupTimeout}ms`)),chromeStartupTimeout);
    chrome.stderr.on('data',b=>{const match=b.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
    chrome.on('error',reject);
  });
  for(let n=0;n<80;n++){try{if((await fetch(origin+'/api/rooms')).ok)break;}catch{}await pause(50);}
  const debuggerOrigin=endpoint.replace('ws:','http:').split('/devtools/')[0];
  const target=await fetch(debuggerOrigin+'/json/new?'+origin,{method:'PUT'}).then(r=>r.json());
  socket=new WebSocket(target.webSocketDebuggerUrl);await once(socket,'open');
  socket.on('message',bytes=>{const m=JSON.parse(bytes);if(m.id){const c=callbacks.get(m.id);if(c){callbacks.delete(m.id);m.error?c.reject(new Error(JSON.stringify(m.error))):c.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;callbacks.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
  const run=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value;};
  const until=async(expression,ms=10000)=>{for(let i=0;i<ms/60;i++){try{const v=await run(expression);if(v)return v;}catch{}await pause(60);}throw new Error('Timed out: '+expression);};
  // optimizeForSpeed keeps artifact PNGs quick to produce on slow/headless CI and
  // avoids the dice-return transition finishing while the screenshot is encoding.
  const screenshot=async name=>{await pause(140);const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,optimizeForSpeed:true});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));};
  const viewport=async(width,height,mobile=false)=>{await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});await call('Emulation.setTouchEmulationEnabled',{enabled:mobile});await pause(180);};
  const click=async(x,y)=>{await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
  const touch=(type,touchPoints)=>call('Input.dispatchTouchEvent',{type,touchPoints});
  const tap=async(x,y)=>{await touch('touchStart',[{x,y,id:1}]);await touch('touchEnd',[]);await pause(60);};
  const tapElement=async selector=>{const pos=await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);await tap(...pos);};
  await call('Page.enable');await call('Runtime.enable');await viewport(1440,960);
  await until("typeof terrainImages!=='undefined'&&Object.keys(terrainImages).length===6&&Object.values(terrainImages).every(i=>i.complete&&i.naturalWidth===444&&i.naturalHeight===512)");
  assert.equal(await run("fetch('/assets/terrain/wood.webp').then(r=>r.headers.get('content-type'))"),'image/webp','terrain art is served with image/webp');
  await until("typeof oceanImage!=='undefined'&&oceanImage.complete&&oceanImage.naturalWidth===676&&oceanImage.naturalHeight===488");
  assert.equal(await run("fetch('/assets/terrain/ocean.webp').then(r=>r.headers.get('content-type'))"),'image/webp','ocean art is served with image/webp');
  await until("typeof COAST_LAYERS!=='undefined'&&['deep','water','sand','foam'].every(n=>COAST_LAYERS[n].complete&&COAST_LAYERS[n].naturalWidth>1000&&COAST_LAYERS[n].naturalHeight>80)");
  assert.equal(await run("fetch('/assets/coastline/layers/sand_layer.png').then(r=>r.headers.get('content-type'))"),'image/png','coast layer strips are served as PNG with alpha');
  assert.equal(await run("fetch('/assets/coastline/config/coastline_config.json').then(r=>r.json()).then(c=>[c.hexOrientation,c.edgeDirectionStart,c.edgeDirectionOrder,c.useTerrainWoodBorder].join('|'))"),'pointy-top|upper-right|clockwise|true','coast config documents the shared direction system');
  await until("Object.entries(resourceImages).filter(([r])=>r!=='desert').every(([,i])=>i.complete&&i.naturalWidth===256&&i.naturalHeight===256)");
  assert.equal(await run("fetch('/assets/resources/wood.webp').then(r=>r.headers.get('content-type'))"),'image/webp','resource art is served with image/webp');
  await until("[...document.querySelectorAll('.art-hex img')].every(i=>i.complete&&i.naturalWidth===256&&i.src.includes('/assets/resources/'))");
  await until("document.querySelector('#nameInput')");await screenshot('lobby-desktop');await viewport(390,844,true);await screenshot('lobby-mobile');await viewport(1440,960);
  await run("$('#nameInput').value='海岸旅人';$('#nameInput').dispatchEvent(new Event('input'));$('#createBtn').click()");
  await until("document.querySelector('#roomView')&&!$('#roomView').hidden");
  // A stale server must not silently pretend to accept the new roster controls.
  await run("window._modernRoom=currentRoom;showRoom({...currentRoom,rosterVersion:undefined})");
  assert.equal(await run("$('#addBotBtn').getAttribute('aria-disabled')"),'true');
  await run('showRoom(_modernRoom)');
  await tapElement('#addBotBtn');await until('currentRoom.players.length===2');
  await run("$('#roomPlayers .seat-difficulty').value='highest';$('#roomPlayers .seat-difficulty').dispatchEvent(new Event('change',{bubbles:true}))");
  await until("currentRoom.players[1].difficulty==='highest'");
  await tapElement('#roomPlayers .remove-bot');await until('currentRoom.players.length===1');
  await tapElement('#roomRoleBtn');await until("currentRoom.viewerKind==='spectator'");
  assert.equal(await run('currentRoom.isHost'),true);
  assert.equal(await run("$('#setActionSeconds').disabled"),false,'host can still edit countdown as a spectator');
  await call('Page.reload');await until("typeof currentRoom!=='undefined'&&currentRoom?.viewerKind==='spectator'");
  assert.equal(await run('currentRoom.isHost'),true,'room role and host survive reload');
  await tapElement('#roomRoleBtn');await until("currentRoom.viewerKind==='human'");
  assert.equal(await run("$('#setActionSeconds').disabled"),false,'host can edit countdown before the game');
  await run("$('#botDifficulty').value='low';$('#botDifficulty').dispatchEvent(new Event('change'))");
  for(let i=2;i<=3;i++){await tapElement('#addBotBtn');await until(`currentRoom.players.length===${i}`);}
  assert.equal(await run("currentRoom.players.slice(1).every(p=>p.name==='AI'&&p.difficulty==='low')"),true);
  for(const [i,level] of ['medium','high','very-high','highest','low'].entries()) {
    await run(`$('#botDifficulty').value='${level}';$('#addBotBtn').click()`);
    await until(`currentRoom.players.length===${i+4}`);
  }
  assert.equal(await run("$('#addBotBtn').getAttribute('aria-disabled')"),'true','full roster cannot add bots');
  await screenshot('mixed-room-eight-desktop');
  await viewport(320,568,true);await run("$('#roomPlayers').scrollIntoView({block:'start'})");await screenshot('mixed-room-eight-mobile');
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true,'eight-seat roster fits narrow phones');
  assert.equal(await run("$('#roomPlayers').scrollHeight>$('#roomPlayers').clientHeight"),true,'long mobile roster scrolls within its own area');
  for(let i=7;i>=3;i--){await tapElement('#roomPlayers .room-seat:last-child .remove-bot');await until(`currentRoom.players.length===${i}`);}
  await viewport(1440,960);await run('window.scrollTo(0,0)');
  for(const size of ['epic','twin','small']) {
    await run(`$('#setMap').value='${size}';$('#setMap').dispatchEvent(new Event('change'))`);
    await until(`currentRoom.settings.mapSize==='${size}'`);
    assert.ok(await run("$('#mapDescription').textContent.length>10"));
  }
  await run("$('#setActionSeconds').value='60';$('#setActionSeconds').dispatchEvent(new Event('change'))");
  await until("currentRoom.settings.actionSeconds===60");
  assert.equal(await run("$('#setActionSeconds').value"),'60','host-selected countdown is reflected in the room');
  await run("$('#setActionSeconds').value='0';$('#setActionSeconds').dispatchEvent(new Event('change'))");
  await until("currentRoom.settings.actionSeconds===0");
  await run("$('#startBtn').click()");
  await until("typeof S !== 'undefined' && S?.phase==='setup'");
  assert.equal(await run("oceanLayer?.ready===true"),true,'ocean background is painted from the watercolor layer');
  await until("typeof boardLayer!=='undefined'&&boardLayer?.canvas?.width>0");
  assert.equal(await run("(()=>{const l=boardLayer.canvas,p=l.getContext('2d').getImageData(Math.round(l.width/2),Math.round(l.height/2),1,1).data;return p[3]>240})()"),true,'board layer composes the shared baseplate and terrain');
  assert.equal(await run("(()=>{drawBoard();const l=boardLayer.canvas;drawBoard();return boardLayer.canvas===l})()"),true,'board layer is reused while the view is stable');
  assert.equal(await run("(()=>{const old=boardLayer,x=view.ox;view.ox=old.ox+old.padX*.5;drawBoard();const same=boardLayer===old;view.ox=x;drawBoard();return same})()"),true,'board layer reuses its pan buffer while the view stays inside it');
  await until("[...document.querySelectorAll('.resource-icon')].every(i=>i.complete&&i.naturalWidth===256&&i.src.includes('/assets/resources/'))");
  assert.ok(await run("document.querySelectorAll('.resource-icon').length>=10"),'hand, bank and trade use watercolor resource icons');
  assert.equal(await run("Number($('#playerCards').firstElementChild.dataset.playerIndex)"),await run('activePlayer()'),'setup actor is pinned first');
  const setupSnapshot=await run('JSON.stringify(S)');
  await viewport(390,844,true);
  let canvasClicks=0;
  for(let n=0;n<180;n++){
    const phase=await run('S.phase');if(phase==='play')break;
    const pos=await run(`S.legal.setupPlayer===S.viewer?(()=>{const id=S.legal.setup[0],v=S.legal.kind==='settlement'?geom.vs[id]:(()=>{const e=S.map.edges.find(e=>e.id===id),a=geom.vs[e.a],b=geom.vs[e.b];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}})(),p=W2S(v.x,v.y),r=cv.getBoundingClientRect();return [r.x+p[0],r.y+p[1]]})():null`);
    if(pos){
      await tap(...pos);assert.ok(await run('pendingBuild'),'touch opens placement confirmation');
      await tapElement('#buildConfirm .primary');canvasClicks++;
    }
    await pause(160);
  }
  await until("S.phase==='play'");assert.ok(canvasClicks>=4);await viewport(1440,960);
  // 用孤立的时钟快照校验倒计时显示状态；真实超时推进由网络与规则测试覆盖。
  const timerView=await run(`(()=>{
    const saved={timers:S.timers,now:S.serverNow,at:clockReceivedAt};
    const out={};
    const timer=()=>$('#turnTimer');
    S.timers=[{actor:S.viewer,kind:'turn',deadline:S.serverNow+65000}];
    clockReceivedAt=performance.now();renderHeader();renderTurnTimer();
    out.visible=!timer().hidden;out.ownLabel=timer().querySelector('.timer-label')?.textContent;out.ownValue=timer().querySelector('.timer-value')?.textContent;out.urgent1=timer().classList.contains('is-urgent');
    S.timers=[{actor:S.viewer,kind:'discard',deadline:S.serverNow+9000}];
    clockReceivedAt=performance.now();renderHeader();renderTurnTimer();
    out.discardLabel=timer().querySelector('.timer-label')?.textContent;out.urgent=timer().classList.contains('is-urgent');
    S.timers=[{actor:S.viewer,kind:'turn',deadline:S.serverNow-1}];
    renderHeader();renderTurnTimer();out.expiredValue=timer().querySelector('.timer-value')?.textContent;out.expired=timer().classList.contains('is-expired');
    S.timers=[{actor:(S.viewer+1)%S.players.length,kind:'turn',deadline:S.serverNow+30000}];
    renderHeader();renderTurnTimer();out.otherLabel=timer().querySelector('.timer-label')?.textContent;
    S.timers=[];renderHeader();renderTurnTimer();out.hidden=timer().hidden;
    S.timers=saved.timers;S.serverNow=saved.now;clockReceivedAt=saved.at;renderHeader();renderTurnTimer();
    return out;
  })()`);
  assert.equal(timerView.visible,true,'countdown is visible for an active clock');
  assert.equal(timerView.ownLabel,'你的回合');
  assert.match(timerView.ownValue,/^01:0[45]$/,'countdown is rendered as mm:ss from the server deadline');
  assert.equal(timerView.urgent1,false);
  assert.equal(timerView.discardLabel,'你的弃牌');
  assert.equal(timerView.urgent,true,'ten seconds or fewer uses the urgent style');
  assert.equal(timerView.expiredValue,'00:00');
  assert.equal(timerView.expired,true,'expired clock shows waiting state');
  assert.match(timerView.otherLabel,/的回合$/,'non-active viewers still see the current actor countdown');
  assert.equal(timerView.hidden,true,'countdown hides when no clock is active');
  // 底部建设选项使用水彩成本卡素材；桌面悬停可查看完整建造成本卡。
  await until("[...document.querySelectorAll('#actionbar .build-icon')].every(i=>i.complete&&i.naturalWidth===128&&i.naturalHeight===128)");
  assert.equal(await run("fetch('/assets/ui/build-road.webp').then(r=>r.headers.get('content-type'))"),'image/webp');
  assert.equal(await run("document.querySelectorAll('#actionbar .build-btn').length"),4,'the four build actions show watercolor cost artwork');
  assert.equal(await run("document.querySelector('#actionbar .build-btn[data-build=\"settlement\"] .action-name').textContent.trim()"),'村庄');
  assert.equal(await run("document.querySelector('#actionbar .build-btn[data-build=\"buyDev\"] .action-name').textContent.trim()"),'发展卡');
  const buildHover=await run("(()=>{const r=document.querySelector('#actionbar .build-btn[data-build=\"city\"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:buildHover.x,y:buildHover.y});
  await until("$('#buildCardPreview').classList.contains('is-visible')");
  const buildCard=await run("(()=>{const p=$('#buildCardPreview'),img=p.querySelector('img'),r=p.getBoundingClientRect(),bar=$('#actionbar').getBoundingClientRect();return {w:img.naturalWidth,h:img.naturalHeight,note:p.querySelector('.build-card-note').textContent,left:r.left,right:r.right,top:r.top,bottom:r.bottom,vw:innerWidth,vh:innerHeight,barTop:bar.top}})()");
  assert.equal(buildCard.w,600);assert.equal(buildCard.h,409,'city cost artwork keeps its aspect ratio');
  assert.match(buildCard.note,/麦 2 · 矿 3/);
  assert.ok(buildCard.left>=0&&buildCard.right<=buildCard.vw&&buildCard.top>=0,'build cost card preview stays on screen');
  assert.ok(buildCard.bottom<=buildCard.barTop+1,'build cost card preview opens above the action bar');
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});
  await until("!$('#buildCardPreview').classList.contains('is-visible')");
  await screenshot('game-desktop');
  // 本人掷骰：先在屏幕中央滚动，再落定、回弹并飞回原骰子区域。
  await run("act({type:'roll'})");
  await until("$('#diceView').dataset.phase==='rolling'");
  const rollStart=await run(`(()=>{const stage=$('#diceStage'),card=$('#diceStageCard'),r=card.getBoundingClientRect();return {visible:!stage.hidden,phase:card.dataset.phase,busy:$('#diceView').getAttribute('aria-busy'),cx:r.x+r.width/2,cy:r.y+r.height/2,vw:innerWidth,vh:innerHeight,text:card.textContent,faces:[...card.querySelectorAll('.dice-tile')].map(t=>t.querySelectorAll('.dice-pip').length)}})()`);
  assert.equal(rollStart.visible,true,'own roll opens the center dice stage');
  assert.equal(rollStart.phase,'rolling');
  assert.equal(rollStart.busy,'true');
  assert.ok(Math.abs(rollStart.cx-rollStart.vw/2)<2&&Math.abs(rollStart.cy-rollStart.vh/2)<2,'dice stage is centered in the viewport');
  assert.ok(rollStart.text.includes('摇骰中')&&!/[0-9]/.test(rollStart.text),'rolling hides the numeric total');
  assert.ok(rollStart.faces.every(n=>n>=1&&n<=6),'rolling dice show temporary faces');
  await screenshot('dice-rolling-center');
  await until('S.rolled');
  await until("$('#diceView').dataset.phase==='settling'",10000);
  const rolled=await run('({a:S.dice.a,b:S.dice.b})');
  const settle=await run(`(()=>{const c=$('#diceStageCard');return {phase:c.dataset.phase,total:c.querySelector('.dice-total').textContent.trim(),faces:[...c.querySelectorAll('.dice-tile')].map(t=>t.querySelectorAll('.dice-pip').length),view:$('#diceView').dataset.phase,visible:!$('#diceStage').hidden}})()`);
  assert.equal(settle.phase,'settling');assert.equal(settle.view,'settling');assert.equal(settle.visible,true);
  assert.equal(settle.total,String(rolled.a+rolled.b),'center stage shows the authoritative total');
  assert.deepEqual(settle.faces,[rolled.a,rolled.b],'center stage shows the authoritative faces');
  // The returning window is only DICE_RETURN_MS long: verify the phase
  // transition first (one batched evaluate), then screenshot, so a slow
  // capture round-trip under machine load cannot swallow the window.
  await until("$('#diceView').dataset.phase==='returning'",10000);
  const flyback=await run("({opacity:getComputedStyle($('#diceView')).opacity,anims:$('#diceStageCard').getAnimations().length})");
  assert.equal(flyback.opacity,'0','header dice stay hidden while the card flies back');
  assert.ok(flyback.anims>0,'returning card uses a transform animation');
  await screenshot('dice-returning-flyback');
  await until("$('#diceView').dataset.phase==='idle'",15000);
  assert.equal(await run("$('#diceStage').hidden"),true,'stage hides after returning');
  assert.equal(await run("getComputedStyle($('#diceView')).opacity"),'1','header dice becomes visible after returning');
  assert.equal(await run("$('#diceView .dice-total').textContent.trim()"),String(rolled.a+rolled.b),'header dice retains the final total');
  assert.deepEqual(await run("[...$('#diceView').querySelectorAll('.dice-tile')].map(t=>t.querySelectorAll('.dice-pip').length)"),[rolled.a,rolled.b]);
  // Same-timestamp state must not replay; a newer timestamp from another seat should animate.
  const rolledSnapshot=await run('JSON.stringify(S)');
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:JSON.parse(${JSON.stringify(rolledSnapshot)})})})`);
  assert.equal(await run("$('#diceView').dataset.phase"),'idle','same dice timestamp does not replay');
  const remoteState=await run(`(()=>{const n=structuredClone(S);n.dice={a:2,b:4,when:(S.dice?.when||Date.now())+1000};return JSON.stringify(n)})()`);
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${remoteState}})})`);
  assert.equal(await run("$('#diceView').dataset.phase"),'rolling','a newer dice timestamp from another player animates');
  await until("$('#diceView').dataset.phase==='settling'",10000);
  assert.equal(await run("$('#diceStageCard .dice-total').textContent.trim()"),'6');
  await until("$('#diceView').dataset.phase==='idle'",15000);
  await run(`S=JSON.parse(${JSON.stringify(rolledSnapshot)});render()`);
  assert.equal(await run("$('#diceView .dice-total').textContent.trim()"),String(rolled.a+rolled.b));
  if(await run('S.needMoveRobber')){
    await run("act({type:'moveRobber',hex:S.map.hexes.find(h=>h.id!==S.map.robber).id})");await pause(180);
    if(await run('S.stealFrom.length'))await run("act({type:'steal',from:S.stealFrom[0]})");
  }
  await until('!S.eventPending');await screenshot('game-dice');
  const tradeRes=await run('Object.entries(me().res).find(([,n])=>n>0)?.[0]');
  if(tradeRes){await run(`act({type:'offerTrade',give:{${tradeRes}:1},want:{ore:29},targets:[1,2]})`);await until('S.log.some(l=>l.text.includes("均已拒绝"))');assert.equal(await run('S.offer'),null);}
  await run('openTrade()');await screenshot('trade-desktop');await run('closeModal()');
  const originalCode=await run('roomCode'), originalToken=await run('myToken');
  const seat=await run('S.viewer');await call('Page.reload');await until('typeof S!=="undefined" && S?.phase==="play"');assert.equal(await run('S.viewer'),seat);assert.equal(await run('currentRoom.isHost'),true);
  assert.equal(await run("$('#diceStage').hidden"),true,'reload does not replay the dice animation');
  const savedDiceState=await run('JSON.stringify(S)');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const reducedNext=await run(`(()=>{const n=structuredClone(S);n.dice={a:6,b:1,when:(S.dice?.when||Date.now())+2000};return JSON.stringify(n)})()`);
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${reducedNext}})})`);
  assert.equal(await run("$('#diceStage').hidden"),true,'reduced motion skips the center stage');
  assert.equal(await run("$('#diceView').dataset.phase"),'idle');
  assert.equal(await run("$('#diceView .dice-total').textContent.trim()"),'7','reduced motion renders the result immediately');
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:JSON.parse(${JSON.stringify(savedDiceState)})})})`);
  await call('Emulation.setEmulatedMedia',{features:[]});
  // An error and a new game both cancel the center stage without leaving stray timers.
  await run('startDiceMotion({local:true})');
  assert.equal(await run("$('#diceView').dataset.phase"),'rolling');
  await run("ws.onmessage({data:JSON.stringify({type:'error',msg:'测试错误'})})");
  assert.equal(await run("$('#diceStage').hidden"),true,'error cancels the center stage');
  assert.equal(await run("$('#diceView').dataset.phase"),'idle');
  assert.match(await run("$('#toasts').lastElementChild.textContent"),/测试错误/);
  await run("$('#toasts').lastElementChild.remove()");
  await run('startDiceMotion({local:true})');
  const nextGameState=await run(`(()=>{const n=structuredClone(S);n.id='ui-smoke-next-game';n.dice=null;n.rolled=false;return JSON.stringify(n)})()`);
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${nextGameState}})})`);
  assert.equal(await run("$('#diceStage').hidden"),true,'new game cancels a running dice animation');
  await run(`S=JSON.parse(${JSON.stringify(savedDiceState)});render()`);
  // The enlarged card must stay inside a narrow phone viewport.
  await run('startDiceMotion({local:true})');
  await viewport(320,568,true);
  await screenshot('dice-rolling-mobile');
  const stageFit=await run(`(()=>{const r=$('#diceStageCard').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,vw:innerWidth,vh:innerHeight}})()`);
  assert.ok(stageFit.left>=0&&stageFit.right<=stageFit.vw&&stageFit.top>=0&&stageFit.bottom<=stageFit.vh,'center dice card fits a 320px viewport');
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true);
  await run('stopDiceMotion(true)');
  await viewport(1440,960);await run('fitBoard();drawBoard()');
  await viewport(390,844,true);await screenshot('game-mobile');
  const before=await run('zoomBoard(1.4); view.scale');
  await run("S.current=(S.current+1)%S.players.length;render()");await pause(100);
  assert.equal(await run('view.scale'),before,'turn change preserves zoom');
  await run('S.current=S.viewer;render();fitBoard();drawBoard()');
  await run("$('#mobileInfoBtn').click()");await screenshot('info-mobile');await run("$('#mobileInfoBtn').click()");
  await run('openTrade()');await screenshot('trade-mobile');
  await tapElement('#want_ore + button');assert.equal(await run("$('#want_ore').value"),'1');
  assert.equal(await run("$('#stock_ore').textContent"),await run("'持有 '+me().res.ore"));
  assert.equal(await run("$('#want_state_ore').textContent"),await run("'成交后 '+(me().res.ore+1)+' 张'"));
  await run("me().res.ore=4;S.bank.ore=20;refreshTrade()");
  assert.equal(await run("$('#stock_ore').textContent"),'持有 4');
  assert.equal(await run("$('#bank_stock_ore').textContent"),'银行 20');
  await tapElement('#give_ore + button');
  assert.equal(await run("$('#give_state_ore').textContent"),'选 1 · 剩 3');
  assert.equal(await run("$('#want_state_ore').textContent"),'成交后 4 张');await run('closeModal()');
  // Isolated client fixtures exercise all card UI states without granting server resources.
  const snapshot=await run('JSON.stringify(S)');
  await run("me().res={wood:0,brick:0,sheep:0,wheat:0,ore:0};S.rolled=true;S.roadBuildLeft=0;S.eventPending=false;S.discardCount=0;S.robberPending=false;S.stealPending=false;render()");
  await tapElement('#actionbar button[onclick*="city"]');
  assert.match(await run("$('#toasts').lastElementChild.textContent"),/还缺 小麦 2 张、矿石 3 张/);
  assert.equal(await run('pickMode'),null,'unavailable build does not enter placement');
  await tapElement('#actionbar .rollbtn');
  assert.match(await run("$('#toasts').lastElementChild.textContent"),/已经掷过/);
  await run('openTrade()');await tapElement('#bankConfirm');
  assert.match(await run("$('#toasts').lastElementChild.textContent"),/资源不足/);
  assert.equal(await run('modalKind'),'trade','unavailable bank action keeps the dialog open');
  await tapElement('#offerConfirm');assert.match(await run("$('#toasts').lastElementChild.textContent"),/选择要给出/);
  await run(`closeModal();S=JSON.parse(${JSON.stringify(snapshot)});render()`);
  // 木砖够修路、羊麦不足时点击村庄路口：不能吸附到相邻道路并自动修路，应提示资源不足。
  const guardGame=createGame({mapSize:'small',targetVP:10,startBonus:'none',playerNames:['海岸旅人','地图对手']});
  while(guardGame.phase==='setup'){
    const step=guardGame.setupSteps[guardGame.setupStep],id=legalSetup(guardGame)[0];
    assert.equal(playerAct(guardGame,guardGame.players[step.p].id,step.kind==='settlement'?{type:'placeSettlement',vertex:id}:{type:'placeRoad',edge:id}),null);
  }
  const guardPlayer=guardGame.players[0];
  {
    const busy=new Set();
    for(const q of guardGame.players)for(const v of q.settlements.concat(q.cities)){busy.add(v);for(const a of guardGame.map.vAdj.get(v))busy.add(a);}
    let extended=false;
    for(const eid of [...guardPlayer.roads]){
      if(extended)break;
      const r=guardGame.map.eById[eid],anchor=guardPlayer.settlements.find(v=>v===r.a||v===r.b),near=r.a===anchor?r.b:r.a;
      for(const e of guardGame.map.edges){
        if(e.owner)continue;
        const other=e.a===near?e.b:e.b===near?e.a:null;
        if(!other||busy.has(other))continue;
        e.owner=guardPlayer.id;guardPlayer.roads.push(e.id);extended=true;break;
      }
    }
  }
  guardGame.current=0;guardGame.rolled=true;
  guardPlayer.res={wood:1,brick:1,sheep:0,wheat:0,ore:0};
  const guardState=serialize(guardGame,guardPlayer.id),guardSite=guardState.legal.settlementSites[0];
  assert.ok(guardSite&&guardState.legal.road.length>0,'fixture has a settlement site and affordable roads');
  await run(`S=${JSON.stringify(guardState)};pickMode=null;pendingBuild=null;render();fitBoard();drawBoard();$('#toasts').replaceChildren()`);
  const guardPos=await run(`(()=>{const v=geom.vs[${JSON.stringify(guardSite)}];const [x,y]=W2S(v.x,v.y);const r=cv.getBoundingClientRect();return [r.x+x,r.y+y]})()`);
  await tap(...guardPos);
  assert.match(await run("$('#toasts').lastElementChild.textContent"),/资源不足：还缺 羊毛 1 张、小麦 1 张/);
  assert.equal(await run('pendingBuild'),null,'blocked settlement tap does not queue a build');
  assert.equal(await run('S.players[0].roads'),guardState.players[0].roads,'blocked settlement tap does not auto-build a road');
  // 移动端长按建设按钮查看成本卡，不触发选点；短按仍能进入建设。
  const buildTap=await run("(()=>{const r=document.querySelector('#actionbar .build-btn[data-build=\"road\"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
  await touch('touchStart',[{x:buildTap[0],y:buildTap[1],id:1}]);await pause(620);
  assert.equal(await run("$('#buildCardPreview').classList.contains('is-visible')"),true,'long press shows the build cost card on touch');
  assert.match(await run("$('#buildCardPreview img').getAttribute('src')"),/build-road\.webp/);
  await touch('touchEnd',[]);await pause(140);
  assert.equal(await run('pickMode'),null,'long press release does not enter placement');
  await touch('touchStart',[{x:buildTap[0],y:buildTap[1],id:1}]);await touch('touchEnd',[]);await pause(140);
  assert.equal(await run('pickMode'),'road','short tap still selects the build action');
  await run(`S=JSON.parse(${JSON.stringify(snapshot)});render()`);
  await run("$('#toasts').replaceChildren();S.cards={knight:1,road:1,year:1,mono:1,fresh:['mono']};me().dev.vp=1;openCards()");
  await until("document.querySelectorAll('.dev-card').length===4&&[...document.querySelectorAll('.dev-card-art img')].every(i=>i.complete&&i.naturalWidth===392&&i.naturalHeight===526)&&[...document.querySelectorAll('.dev-deck-art')].every(i=>i.complete&&i.naturalWidth===240&&i.naturalHeight===322)");
  assert.equal(await run("$('#modal').hidden"),false);
  assert.equal(await run("new Set([...document.querySelectorAll('.dev-card-art img')].map(i=>i.getAttribute('src'))).size"),4,'each development type uses its own card art');
  assert.equal(await run("fetch('/assets/ui/dev-knight.webp').then(r=>r.headers.get('content-type'))"),'image/webp');
  assert.equal(await run("fetch('/assets/ui/dev-card-back.webp').then(r=>r.headers.get('content-type'))"),'image/webp');
  assert.equal(await run("getComputedStyle(document.querySelector('.dev-tooltip')).visibility"),'hidden','explanations are hidden by default');
  await screenshot('development-mobile');
  await viewport(1440,960);
  assert.equal(await run("new Set([...document.querySelectorAll('.dev-card')].map(c=>Math.round(c.getBoundingClientRect().top))).size"),1,'desktop development cards share one row');
  const artPos=await run("(()=>{const r=document.querySelector('.dev-card-art').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:artPos.x,y:artPos.y});await pause(240);
  assert.equal(await run("getComputedStyle(document.querySelector('.dev-tooltip')).visibility"),'visible','hovering a development card reveals its explanation');
  // The fade-in is a CSS transition; poll for the final opacity instead of a
  // fixed sleep so machine load cannot race it.
  await until("parseFloat(getComputedStyle(document.querySelector('.dev-tooltip')).opacity)>.9",4000);
  assert.ok(await run("$('.dev-tooltip').textContent.includes('移动强盗')"));
  await screenshot('development-hover-desktop');
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});await pause(240);
  assert.equal(await run("getComputedStyle(document.querySelector('.dev-tooltip')).visibility"),'hidden','moving away hides the explanation');
  await screenshot('development-desktop');
  await viewport(390,844,true);
  const touchArt=await run("(()=>{const r=document.querySelector('.dev-card-art').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await touch('touchStart',[{x:touchArt.x,y:touchArt.y,id:1}]);await pause(240);
  assert.equal(await run("document.querySelector('.dev-card').classList.contains('is-explaining')"),false,'short press does not open the explanation');
  await pause(410);await touch('touchEnd',[]);await pause(80);
  assert.equal(await run("document.querySelector('.dev-card').classList.contains('is-explaining')"),true,'long press opens the card explanation');
  assert.equal(await run("getComputedStyle(document.querySelector('.dev-tooltip')).visibility"),'visible');
  assert.equal(await run("(()=>{const a=$('.dev-card-art').getBoundingClientRect(),t=$('.dev-tooltip').getBoundingClientRect();return t.left>=a.left-1&&t.right<=a.right+1&&t.top>=a.top-1&&t.bottom<=a.bottom+1})()"),true,'tooltip stays inside the card');
  await screenshot('development-longpress-mobile');
  await run("document.querySelector('.dev-modal-head h3').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}))");await pause(60);
  assert.equal(await run("document.querySelectorAll('.dev-card.is-explaining').length"),0,'tapping elsewhere closes the explanation');
  await viewport(320,568,true);
  assert.equal(await run("document.documentElement.scrollWidth<=innerWidth"),true,'development cards fit the narrow phone viewport');
  assert.equal(await run("$('#modalCard').scrollWidth<=$('#modalCard').clientWidth"),true);
  await run("document.querySelector('.dev-card-art').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',clientX:10,clientY:10}))");await pause(650);
  assert.equal(await run("document.querySelector('.dev-card').classList.contains('is-explaining')"),true,'long press works at 320px');
  assert.equal(await run("(()=>{const a=$('.dev-card-art').getBoundingClientRect(),t=$('.dev-tooltip').getBoundingClientRect();return t.left>=a.left-1&&t.right<=a.right+1&&t.top>=a.top-1&&t.bottom<=a.bottom+1&&t.height<=a.height+1})()"),true,'narrow-phone tooltip stays within the card');
  await screenshot('development-320');
  await run("document.querySelector('.dev-modal-head h3').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}))");
  await viewport(390,844,true);
  await run('closeModal()');
  await run("me().res={wood:3,brick:2,sheep:2,wheat:1,ore:1};me().total=9;me().needDiscard=true;renderModals()");
  for(let i=1;i<=4;i++)await tapElement(`.resource-card:nth-child(${i})`);
  assert.equal(await run("document.querySelectorAll('.resource-card.selected').length"),4);assert.equal(await run("$('#discOk').getAttribute('aria-disabled')"),'false');await screenshot('discard-mobile');
  await run(`closeModal();S=JSON.parse(${JSON.stringify(setupSnapshot)});render()`);
  await run('fitBoard();drawBoard()');
  const center=await run('(()=>{const r=cv.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,wx:(r.width/2-view.ox)/view.scale,wy:(r.height/2-view.oy)/view.scale,scale:view.scale}})()');
  await touch('touchStart',[{x:center.x-40,y:center.y,id:1},{x:center.x+40,y:center.y,id:2}]);
  await touch('touchMove',[{x:center.x-60,y:center.y+30,id:1},{x:center.x+100,y:center.y+30,id:2}]);
  await touch('touchEnd',[]);await pause(80);
  assert.ok(await run('view.scale')>center.scale*1.5,'two-finger pinch zooms board');
  const anchor=await run(`W2S(${center.wx},${center.wy})`),rect=await run('(()=>{const r=cv.getBoundingClientRect();return{x:r.x,y:r.y}})()');
  assert.ok(Math.abs(anchor[0]+rect.x-center.x-20)<3&&Math.abs(anchor[1]+rect.y-center.y-30)<3,'pinch follows moving finger midpoint');
  assert.equal(await run('pendingBuild'),null,'pinch cannot place pieces');
  const panBefore=await run('({x:view.ox,y:view.oy})');
  await touch('touchStart',[{x:center.x,y:center.y,id:1}]);
  await touch('touchMove',[{x:center.x+35,y:center.y+25,id:1}]);
  await touch('touchEnd',[]);await pause(60);
  const panAfter=await run('({x:view.ox,y:view.oy})');
  assert.ok(Math.abs(panAfter.x-panBefore.x-35)<3&&Math.abs(panAfter.y-panBefore.y-25)<3,'one-finger drag pans zoomed board');
  assert.equal(await run('pendingBuild'),null,'drag cannot place pieces');
  await tapElement('#zoomFit');
  const touchTarget=await run("(()=>{const v=geom.vs[S.legal.setup[0]],p=W2S(v.x,v.y),r=cv.getBoundingClientRect();return [p[0]+r.x,p[1]+r.y]})()");
  await tap(...touchTarget);assert.ok(await run('pendingBuild'),'mobile tap after pinch previews placement');
  await screenshot('placement-mobile');await run('cancelBoardAction()');assert.equal(await run('pendingBuild'),null);
  await run(`closeModal();S=JSON.parse(${JSON.stringify(snapshot)});render()`);
  for(const width of [320,768]){await viewport(width,844,true);assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true,`no horizontal page overflow at ${width}`);await screenshot('game-'+width);}
  for(const width of [320,390,768]) {
    await viewport(width,844,true);
    const fit=await run(`(()=>{
      const saved={timers:S.timers,now:S.serverNow,at:clockReceivedAt};
      S.timers=[{actor:S.viewer,kind:'turn',deadline:S.serverNow+300000}];
      clockReceivedAt=performance.now();renderHeader();renderTurnTimer();
      const r=$('#turnTimer').getBoundingClientRect();
      const out={hidden:$('#turnTimer').hidden,left:r.left,right:r.right,vw:innerWidth,scroll:document.documentElement.scrollWidth<=innerWidth,text:$('#turnTimer').textContent};
      S.timers=saved.timers;S.serverNow=saved.now;clockReceivedAt=saved.at;renderHeader();renderTurnTimer();
      return out;
    })()`);
    assert.equal(fit.hidden,false,`countdown visible at ${width}px`);
    assert.ok(fit.left>=0&&fit.right<=fit.vw,`countdown stays inside ${width}px viewport`);
    assert.equal(fit.scroll,true,`countdown does not cause horizontal overflow at ${width}px`);
  }
  await viewport(1440,960);
  await viewport(320,568,true);await run('openTrade()');
  assert.equal(await run("[...document.querySelectorAll('.stepper button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=39&&r.height>=43})"),true,'small-phone trade targets remain tappable');
  assert.equal(await run("document.querySelector('.trade-grid').scrollWidth<=document.querySelector('.trade-grid').clientWidth"),true,'small-phone trade grid does not overflow');
  await tapElement('#want_ore + button');assert.equal(await run("$('#want_ore').value"),'1');
  await screenshot('trade-320');await run('closeModal()');
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true,'320x568 has no page overflow');
  await viewport(844,390,true);await screenshot('game-landscape');
  assert.equal(await run("(()=>{const r=$('#handTray').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#handTray')!==null})()"),true,'closed information drawer must not cover landscape controls');
  // Render each server-generated layout at desktop and phone sizes. These are
  // isolated display fixtures; the real multiplayer path above stays separate.
  // Authoritative-state messages trigger travel for players and spectators.
  await viewport(1440,960);
  for(const spectator of [false,true]) {
    const game=createGame({mapSize:'small',targetVP:10,startBonus:'none',playerNames:['动画玩家','另一位玩家']});
    game.phase='play';
    const before=serialize(game,spectator?null:game.players[0].id);
    const origin=game.map.hexes.find(h=>h.id===game.map.robber);
    const destination=game.map.hexes.reduce((best,h)=>Math.hypot(h.x-origin.x,h.y-origin.y)>Math.hypot(best.x-origin.x,best.y-origin.y)?h:best);
    game.map.robber=destination.id;const after=serialize(game,spectator?null:game.players[0].id);
    await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(before)}})})`);
    assert.equal(await run('robberMotion'),null,'new game does not animate from previous board');
    await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(after)}})})`);
    await pause(200);
    const midway=await run('robberPose()');
    assert.ok(midway.progress>0&&midway.progress<1,'robber visibly travels over multiple frames');
    assert.ok(Math.hypot(midway.x-destination.x,midway.y-destination.y)>.1,'not teleporting');
    if(!spectator)await screenshot('robber-moving');
    await until('robberMotion===null');
    const end=await run('robberPose()');assert.ok(Math.hypot(end.x-destination.x,end.y-destination.y)<1e-8);
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(before)}})})`);
    assert.equal(await run('robberMotion'),null,'reduced motion places robber immediately');
    await call('Emulation.setEmulatedMedia',{features:[]});
  }
  const terrainDrawMs={};let smallHighlightState=null;
  for(const [mapSize,count,ports] of [['small',19,9],['medium',30,11],['large',37,12],['epic',61,18],['twin',73,20]]) {
    const game=createGame({mapSize,targetVP:10,startBonus:'none',playerNames:['海岸旅人','地图对手']});
    const state=serialize(game,game.players[0].id);if(mapSize==='small')smallHighlightState=state;
    assert.equal(state.map.hexes.length,count);assert.equal(state.map.ports.length,ports);
    await run(`S=${JSON.stringify(state)};pickMode=null;pendingBuild=null;render()`);
    for(const [width,height,name] of [[1440,960,'desktop'],[390,844,'mobile'],[320,568,'mobile-320']]) {
      await viewport(width,height,width<600);await run('fitBoard();drawBoard()');
      assert.equal(await run(`(()=>{const l=boardLayer?.canvas;if(!l||!l.width)return false;const g=l.getContext('2d'),padX=boardLayer.padX,padY=boardLayer.padY,kx=l.width/boardLayer.cw,ky=l.height/boardLayer.ch;return S.map.hexes.every(h=>{const [x,y]=W2S(h.x,h.y);return g.getImageData(Math.round((x+padX)*kx),Math.round((y+padY)*ky),1,1).data[3]===255})})()`),true,`${mapSize} board layer covers every tile center in ${name}`);
      assert.equal(await run('S.map.ports.every(p=>{const [x,y]=W2S(...portPosition(p)),r=view.scale*.3;return x-r>=0&&x+r<=cv.clientWidth&&y-r>=0&&y+r<=cv.clientHeight})'),true,`${mapSize} ports stay in ${name} viewport`);
      if(name==='desktop')assert.equal(await run(`(()=>{const l=boardLayer?.canvas;if(!l||!l.width)return false;const g=l.getContext('2d'),padX=boardLayer.padX,padY=boardLayer.padY,kx=l.width/boardLayer.cw,ky=l.height/boardLayer.ch;return S.map.vertices.filter(v=>v.hexes.length===1).every(v=>{const h=S.map.hexes.find(h=>h.id===v.hexes[0]),dx=v.x-h.x,dy=v.y-h.y,dl=Math.hypot(dx,dy);const [x,y]=W2S(v.x+dx/dl*.225,v.y+dy/dl*.225);const ix=Math.round((x+padX-view.ox+boardLayer.ox)*kx),iy=Math.round((y+padY-view.oy+boardLayer.oy)*ky);return g.getImageData(ix,iy,1,1).data[3]>0})})()`),true,`${mapSize} overlapping coast strips cover every convex corner in desktop`);
      if(name==='desktop')terrainDrawMs[mapSize]=await run(`(()=>{const t=performance.now();for(let i=0;i<12;i++)drawBoard();return +((performance.now()-t)/12).toFixed(2)})()`);
      await screenshot(`map-${mapSize}-${name}`);
    }
  }
  await viewport(1440,960);
  await run(`S=${JSON.stringify(smallHighlightState)};S.phase='play';S.dice={a:3,b:4,when:Date.now()};S.rolled=true;S.needMoveRobber=true;S.current=S.viewer;render()`);
  await screenshot('terrain-highlights');
  await run(`S=${JSON.stringify(smallHighlightState)};S.phase='play';S.dice={a:2,b:3,when:Date.now()};S.rolled=true;S.current=S.viewer;S.legal=null;S.needMoveRobber=false;S.eventPending=false;render()`);
  await screenshot('terrain-dice-highlight');
  // 掷骰产出：资源先从来源地块放大，再按玩家飞向手牌、玩家卡或移动端收益条。
  await viewport(1440,960);
  const prodGame=createGame({mapSize:'small',targetVP:10,startBonus:'none',playerNames:['海岸旅人','地图对手','贸易对手']});
  const prodBase=serialize(prodGame,prodGame.players[0].id);
  Object.assign(prodBase,{phase:'play',rolled:false,dice:null,production:null,current:0,eventPending:false,legal:null,roadBuildLeft:0,winner:null});
  prodBase.players[0].res={wood:1,brick:2,sheep:0,wheat:0,ore:1};prodBase.players[0].total=4;
  prodBase.players[0].needDiscard=false;prodBase.players[1].needDiscard=false;prodBase.players[2].needDiscard=false;
  prodBase.players[1].total=2;prodBase.players[2].total=0;
  const prodHexes=prodBase.map.hexes.filter(h=>h.resource!=='desert');
  const prodHexA=prodHexes[0],prodHexB=prodHexes[1];
  const prodAfter=structuredClone(prodBase);
  prodAfter.rolled=true;prodAfter.dice={a:2,b:3,when:Date.now()+10000};
  prodAfter.production={when:prodAfter.dice.when,roll:5,grants:[
    {player:0,hexId:prodHexA.id,resource:prodHexA.resource,amount:1},
    {player:1,hexId:prodHexA.id,resource:prodHexA.resource,amount:2},
    {player:2,hexId:prodHexB.id,resource:prodHexB.resource,amount:1},
  ]};
  prodAfter.players[0].res[prodHexA.resource]++;prodAfter.players[0].total+=1;
  prodAfter.players[1].total+=2;prodAfter.players[2].total+=1;
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(prodBase)}})})`);
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(prodAfter)}})})`);
  assert.equal(await run("productionFx?.started===true"),false,'resource animation waits for the dice to return');
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexA.resource} .hand-count').textContent`),String(prodBase.players[0].res[prodHexA.resource]),'hand count stays at the pre-roll value during dice animation');
  assert.equal(await run(`document.querySelector('#playerCards .pcard[data-player-index="1"] .pcard-details span:nth-child(3)').textContent`),`手牌 ${prodBase.players[1].total}`);
  // 其他玩家或 AI 在掷骰后很快继续行动，同一次掷骰的后续状态不能取消已排队的产出动画。
  const prodCont=structuredClone(prodAfter);
  prodCont.players[1].total+=1;
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(prodCont)}})})`);
  assert.equal(await run("!!productionFx && productionFx.started===false"),true,'same-roll follow-up state keeps pending production');
  await until("document.querySelectorAll('.resource-token').length===3",15000);
  const prodTokens=await run("[...document.querySelectorAll('.resource-token')].map(t=>({player:t.dataset.player,resource:t.dataset.resource,amount:t.dataset.amount}))");
  assert.deepEqual(prodTokens.slice().sort((a,b)=>a.player.localeCompare(b.player)),[
    {player:'0',resource:prodHexA.resource,amount:'1'},
    {player:'1',resource:prodHexA.resource,amount:'2'},
    {player:'2',resource:prodHexB.resource,amount:'1'},
  ]);
  assert.equal(await run("getComputedStyle(document.querySelector('.resource-token b')).fontWeight"),'700');
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexA.resource} .hand-count').textContent`),String(prodBase.players[0].res[prodHexA.resource]),'hand count still waits for the resource to arrive');
  await screenshot('resource-gain-desktop');
  await pause(420);await screenshot('resource-gain-fly-desktop');
  await until('productionFx===null',10000);
  assert.equal(await run("document.querySelectorAll('.resource-token').length"),0,'flying tokens are removed after landing');
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexA.resource} .hand-count').textContent`),String(prodAfter.players[0].res[prodHexA.resource]),'self hand count increments when the resource arrives');
  assert.equal(await run("$('#handTray .hand-label b').firstChild.textContent"),String(prodAfter.players[0].total));
  assert.equal(await run(`document.querySelector('#playerCards .pcard[data-player-index="1"] .pcard-details span:nth-child(3)').textContent`),`手牌 ${prodCont.players[1].total}`,'other player card count follows the latest state when its resource arrives');
  assert.equal(await run(`document.querySelector('#playerCards .pcard[data-player-index="2"] .pcard-details span:nth-child(3)').textContent`),`手牌 ${prodAfter.players[2].total}`);
  assert.match(await run("$('#productionAnnounce').textContent"),/资源产出/,'screen readers receive a public production summary');
  // 移动端：自己的资源飞入手牌，其他玩家的资源飞向顶部临时收益条。
  const railAfter=structuredClone(prodCont);
  railAfter.rolled=false;railAfter.rolled=true;
  railAfter.dice={a:1,b:3,when:railAfter.dice.when+1000};
  railAfter.production={when:railAfter.dice.when,roll:4,grants:[
    {player:0,hexId:prodHexB.id,resource:prodHexB.resource,amount:1},
    {player:1,hexId:prodHexA.id,resource:prodHexA.resource,amount:1},
    {player:2,hexId:prodHexB.id,resource:prodHexB.resource,amount:2},
  ]};
  railAfter.players[0].res[prodHexB.resource]++;railAfter.players[0].total+=1;
  railAfter.players[1].total+=1;railAfter.players[2].total+=2;
  await viewport(390,844,true);
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(railAfter)}})})`);
  await until("document.querySelectorAll('.resource-token').length===3",15000);
  assert.equal(await run("!!document.querySelector('#productionRail')"),true,'mobile shows the temporary production rail');
  assert.deepEqual(await run("[...document.querySelectorAll('#productionRail .prod-chip')].map(c=>c.dataset.playerIndex)"),['1','2'],'mobile rail only lists other players; self still flies to the hand');
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexB.resource} .hand-count').textContent`),String(prodCont.players[0].res[prodHexB.resource]),'mobile self hand still waits for arrival');
  await pause(180);await screenshot('resource-gain-mobile');
  await until('productionFx===null',10000);
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexB.resource} .hand-count').textContent`),String(railAfter.players[0].res[prodHexB.resource]));
  assert.equal(await run("$('#productionRail .prod-chip[data-player-index=\"1\"] b').textContent"),`手 ${railAfter.players[1].total}`);
  assert.equal(await run("$('#productionRail .prod-chip[data-player-index=\"2\"] b').textContent"),`手 ${railAfter.players[2].total}`);
  await until("!document.querySelector('#productionRail')",5000);
  assert.equal(await run("document.querySelectorAll('.resource-token').length"),0);
  // 新状态到来时取消尚未完成的资源动画，并直接对齐最新数量。
  const cancelAfter=structuredClone(railAfter);
  cancelAfter.dice={a:2,b:4,when:cancelAfter.dice.when+1000};
  cancelAfter.production={when:cancelAfter.dice.when,roll:6,grants:[
    {player:0,hexId:prodHexA.id,resource:prodHexA.resource,amount:2},
    {player:1,hexId:prodHexB.id,resource:prodHexB.resource,amount:1},
  ]};
  cancelAfter.players[0].res[prodHexA.resource]+=2;cancelAfter.players[0].total+=2;cancelAfter.players[1].total+=1;
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(cancelAfter)}})})`);
  await until("document.querySelectorAll('.resource-token').length===2",15000);
  const cancelledGame=structuredClone(cancelAfter);
  cancelledGame.id='ui-smoke-production-cancelled';cancelledGame.dice=null;cancelledGame.rolled=false;cancelledGame.production=null;
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(cancelledGame)}})})`);
  assert.equal(await run('productionFx'),null,'a new game cancels pending resource animation');
  assert.equal(await run("document.querySelectorAll('.resource-token').length"),0);
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexA.resource} .hand-count').textContent`),String(cancelledGame.players[0].res[prodHexA.resource]),'cancelled animation snaps to authoritative counts');
  // 减少动态效果时完全跳过资源飞行动画，数字直接更新。
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const reducedProd=structuredClone(cancelledGame);
  reducedProd.rolled=true;reducedProd.dice={a:2,b:2,when:Date.now()+20000};
  reducedProd.production={when:reducedProd.dice.when,roll:4,grants:[{player:0,hexId:prodHexA.id,resource:prodHexA.resource,amount:1}]};
  reducedProd.players[0].res[prodHexA.resource]+=1;reducedProd.players[0].total+=1;
  await run(`ws.onmessage({data:JSON.stringify({type:'state',state:${JSON.stringify(reducedProd)}})})`);
  assert.equal(await run('productionFx'),null,'reduced motion skips resource animation');
  assert.equal(await run("document.querySelectorAll('.resource-token').length"),0);
  assert.equal(await run(`$('#handTray .hand-card.res-${prodHexA.resource} .hand-count').textContent`),String(reducedProd.players[0].res[prodHexA.resource]),'reduced motion updates counts immediately');
  await call('Emulation.setEmulatedMedia',{features:[]});
  await viewport(1440,960);
  const crowded=createGame({mapSize:'large',targetVP:10,startBonus:'none',playerNames:Array.from({length:8},(_,i)=>'开拓者 '+(i+1))});
  while(crowded.phase==='setup') {
    const index=serialize(crowded,null).legal.setupPlayer,id=crowded.players[index].id;
    assert.equal(playerAct(crowded,id,ruleBotAction(serialize(crowded,id))),null);
  }
  crowded.log=Array.from({length:50},(_,i)=>({name:'系统',text:'布局检查日志 '+i}));
  crowded.log.push({name:'最高 AI',color:crowded.players[1].color,kind:'bot-thought',text:'看过建造位置后，觉得继续修路先等等：现在更需要直接争取分数，于是选择升级城市。'});
  await viewport(1280,720);
  await run(`S=${JSON.stringify(serialize(crowded,crowded.players[0].id))};render();$('#diceStats').hidden=false;renderStats();$('#side').scrollTop=$('#side').scrollHeight;$('#log').scrollTop=$('#log').scrollHeight`);
  assert.equal(await run("(()=>{const s=$('#side').getBoundingClientRect();return ['#handTray','#actionbar'].every(id=>$(id).getBoundingClientRect().right<=s.left+1)&&s.bottom<=innerHeight})()"),true,'desktop controls never overlap sidebar');
  assert.equal(await run("(()=>{const e=$('#log').lastElementChild,r=e.getBoundingClientRect();return r.bottom<=innerHeight&&document.elementFromPoint(r.x+10,r.y+r.height/2)?.closest('#log')!==null})()"),true,'last log remains visible with eight players and statistics');
  assert.equal(await run("document.querySelectorAll('#log .bot-thought').length"),1,'agent summary uses its own visible log style');
  await run(`ws.onmessage({data:JSON.stringify({type:'bot-progress',gameId:S.id,actor:1,runId:99,phase:'thinking'})});ws.onmessage({data:JSON.stringify({type:'bot-progress',gameId:S.id,actor:1,runId:99,phase:'tool',tool:'inspectBuilds'})})`);
  assert.equal(await run("!$('#botProgress').hidden && $('#botProgress').textContent.includes('已查 建造位置')"),true,'live tool status is visible');
  assert.equal(await run("$('.bot-progress-head b').textContent"),`${crowded.players[1].name} · 2 号`,'live status names the acting seat');
  assert.equal(await run("$('#log').getBoundingClientRect().height>=100"),true,'island activity has a dedicated scrolling area');
  assert.equal(await run("$('#log').firstElementChild.textContent.includes(S.log.at(-1).text)"),true,'newest activity appears first');
  assert.equal(await run("(()=>{S.startedAt=1000;S.endedAt=66000;renderDuration();return $('#gameDuration').textContent})()"),'00:01:05','finished game duration uses server timestamps');
  assert.equal(await run("[...$('#playerCards').children].every(card=>{const rect=card.getBoundingClientRect();return rect.top>=70&&rect.bottom<$('.logbox').getBoundingClientRect().top}) && $('#playerCards').scrollHeight<=$('#playerCards').clientHeight+1"),true,'all eight players are visible without roster scrolling');
  await screenshot('sidebar-eight-players');
  await run(`ws.onmessage({data:JSON.stringify({type:'bot-progress',gameId:S.id,actor:1,runId:99,phase:'done'})})`);
  assert.equal(await run("$('#botProgress').hidden"),true,'live status clears after the decision');
  const dockSize=await run("({h:$('#handTray').offsetHeight,a:$('#actionbar').offsetHeight})");
  const dockCard=await run("(()=>{const r=$('.hand-card').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...dockCard});await pause(200);
  if(await run("matchMedia('(hover:hover) and (pointer:fine)').matches")) assert.ok(await run("parseFloat($('.hand-card').style.getPropertyValue('--dock-scale'))")>1,'mouse proximity magnifies dock icons');
  assert.equal(await run("({h:$('#handTray').offsetHeight,a:$('#actionbar').offsetHeight})").then(v=>JSON.stringify(v)),JSON.stringify(dockSize),'dock hover preserves board layout');
  await screenshot('dock-desktop');
  assert.deepEqual(await run("[...document.querySelectorAll('.avatar')].map(e=>e.textContent)"),['1','2','3','4','5','6','7','8'],'player numbers supplement color identity');
  assert.equal(await run("[...document.querySelectorAll('.pcard')].every((card,i)=>[S.players[i].settlements,S.players[i].cities,S.players[i].roadLength,S.players[i].robberMoves].every((n,j)=>card.querySelectorAll('.pcard-metrics strong')[j].textContent===String(n)))"),true,'buildings, connected roads and robber moves are prominent');
  assert.equal(await run("parseFloat(getComputedStyle($('.pcard-metrics strong')).fontSize)>parseFloat(getComputedStyle($('.pcard-details')).fontSize)"),true,'resource hand count is secondary');
  await viewport(1440,960);await run("$('#diceStats').hidden=true;$('#side').scrollTop=0;render()");await screenshot('players-contrast-desktop');
  const nextSeat=await run('(activePlayer()+3)%S.players.length');
  await run(`$('#playerCards').scrollTop=$('#playerCards').scrollHeight;S.current=${nextSeat};render()`);
  assert.deepEqual(await run("[...$('#playerCards').children].map(card=>Number(card.dataset.playerIndex))"),[nextSeat,...Array.from({length:8},(_,i)=>i).filter(i=>i!==nextSeat)],'turn actor moves first without changing seat identities');
  assert.equal(await run("$('#playerCards').firstElementChild.getAttribute('aria-current')"),'true');
  assert.equal(await run("[...$('#playerCards').children].some(card=>card.getAnimations().some(animation=>animation.effect.getKeyframes().some(frame=>String(frame.transform||'').startsWith('translateY('))))"),true,'turn change animates card travel');
  await pause(180);await screenshot('players-turn-moving');await pause(720);
  assert.ok(await run("$('#playerCards').scrollTop")<2,'new actor is brought into view');
  await run('render()');
  assert.equal(await run("[...$('#playerCards').children].some(card=>card.getAnimations().some(animation=>animation.effect.getKeyframes().some(frame=>String(frame.transform||'').startsWith('translateY('))))"),false,'same turn does not replay travel');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await run('S.current=(S.current+1)%S.players.length;render()');
  assert.equal(await run("Number($('#playerCards').firstElementChild.dataset.playerIndex)"),await run('activePlayer()'),'reduced motion still reorders cards');
  assert.equal(await run("[...$('#playerCards').children].some(card=>card.getAnimations().some(animation=>animation.effect.getKeyframes().some(frame=>String(frame.transform||'').startsWith('translateY('))))"),false,'reduced motion skips travel');
  await call('Emulation.setEmulatedMedia',{features:[]});
  await viewport(390,844,true);await run("$('#mobileInfoBtn').click()");await screenshot('players-contrast-mobile');await run("$('#mobileInfoBtn').click()");
  await call('Page.navigate',{url:origin+'/?ui-smoke=ai-only'});
  await until("location.search==='?ui-smoke=ai-only' && document.readyState==='complete' && typeof $==='function' && !!document.querySelector('[name=createMode]')");
  await run("document.querySelector('[name=createMode][value=\"ai-only\"]').checked=true;$('#createBtn').click()");
  await until("typeof currentRoom!=='undefined'&&currentRoom?.mode==='ai-only'");
  assert.equal(await run("$('#botDifficulty').value"),'medium','medium is the default');
  assert.equal(await run('currentRoom.players.length'),4,'AI seats exist before start');
  assert.equal(await run("currentRoom.players.every(p=>p.kind==='bot')"),true,'host does not occupy a player seat');
  for(let i=3;i>=2;i--){await tapElement('#roomPlayers .remove-bot');await until(`currentRoom.players.length===${i}`);}
  await viewport(390,844,true);await screenshot('ai-room-mobile');await viewport(1440,960);await screenshot('ai-room-desktop');
  await run("$('#startBtn').click()");await until("typeof S!=='undefined'&&S?.phase==='play'",15000);
  await until("document.querySelectorAll('.resource-token').length>0",20000);
  await screenshot('ai-resource-gain');
  assert.equal(await run('S.viewer'),-1);assert.equal(await run('S.players.every(p=>p.kind===\'bot\'&&p.res===null)'),true);
  assert.equal(await run("document.querySelectorAll('#playerCards .difficulty-badge').length"),2);
  assert.equal(await run("[...document.querySelectorAll('.pcard .top')].every(top=>{const mid=e=>{const r=e.getBoundingClientRect();return r.top+r.height/2};const y=mid(top.querySelector('.avatar'));return [...top.querySelectorAll('.nm,.difficulty-badge,.turn-status,.vp')].every(e=>Math.abs(mid(e)-y)<=2)})"),true,'player name, difficulty and turn status share one row');
  await screenshot('ai-spectator-desktop');
  await call('Page.reload');await until("typeof S!=='undefined'&&S?.viewer===-1");
  assert.equal(await run('currentRoom.isHost'),true,'spectator host survives reload');
  await viewport(390,844,true);await screenshot('ai-spectator-mobile');
  assert.equal(await run("getComputedStyle($('#handTray')).display"),'none','spectators have more board space');
  await viewport(844,390,true);await screenshot('ai-spectator-landscape');
  assert.equal(await run('document.documentElement.scrollWidth<=innerWidth'),true,'spectator landscape has no overflow');
  await call('Page.navigate',{url:origin+'/?ui-smoke=rooms'});
  await until("location.search==='?ui-smoke=rooms' && document.readyState==='complete' && typeof $==='function' && !!$('#roomList .room-item')");
  await viewport(1440,960);await screenshot('lobby-active-rooms');
  assert.ok(await run("$('#roomList').textContent.includes('对局中')"),'active games remain discoverable');
  assert.ok(await run("$('#roomList').textContent.includes('返回')"),'existing players can return from the lobby');
  await run(`quickJoin('${originalCode}',false,true)`);
  await until("typeof S!=='undefined'&&S?.viewer===-1");
  assert.equal(await run(`localStorage.getItem('catan_tk_${originalCode}')`),originalToken,'watching never replaces the player resume token');
  assert.notEqual(await run('myToken'),originalToken);
  await call('Page.navigate',{url:origin+'/?room='+originalCode});
  await until("typeof S!=='undefined'&&S?.viewer===0");
  assert.equal(await run('myToken'),originalToken,'normal room link resumes the player seat');
  assert.deepEqual(errors,[],'browser runtime errors');
  console.log(JSON.stringify({passed:true,canvasClicks,players:3,touchChecks:['setup-confirm','pinch-with-pan','single-finger-pan','tap-after-pinch','discard-cards','trade-stepper'],viewports:['1440×960','390×844','320×844','320×568','768×844','844×390'],featureChecks:['trade-inventory','unavailable-reasons','sidebar-eight-players','turn-card-sort-motion','dock-hover','ai-only-room','mixed-room-eight','per-seat-difficulty','role-switch-reload','lobby-watch','spectator-token-isolation','spectator-host-reload','dice-roll-center-return','dice-roll-dedup','dice-roll-cancel','dice-roll-reduced-motion','watercolor-terrain-art','watercolor-ocean-background','layered-island-coast','watercolor-resource-icons','watercolor-dev-cards','dev-card-hover-longpress','resource-gain-animation'],terrainDrawMs,screenshots:output,browserErrors:errors},null,2));
} finally {
  socket?.terminate();chrome.kill();server.kill();
  await pause(200);try{fs.rmSync(profile,{recursive:true,force:true});}catch{}
}
