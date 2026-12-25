/* KatanPro 前端 */
const $ = (s) => document.querySelector(s);
const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const CN = { wood: '木材', brick: '砖块', sheep: '羊毛', wheat: '小麦', ore: '矿石', desert: '沙漠' };
const IC = { wood: '🌲', brick: '🧱', sheep: '🐑', wheat: '🌾', ore: '🪨', desert: '🏜️' };
const HEXC = { wood: '#33513e', brick: '#96523f', sheep: '#6b8a55', wheat: '#b3934a', ore: '#66707e', desert: '#a89068' };
const DEV = { knight: ['骑士', '🛡️'], vp: ['胜利点', '⭐'], road: ['筑路工', '🛤️'], year: ['丰收之年', '🌻'], mono: ['垄断之年', '🏦'] };
const DICEU = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const BANK_SIZE = 29;
// Presentation-only mapping also updates pieces in games held by an older server.
const PLAYER_COLOR_DISPLAY = {
  '#c05f4f':'#cf342d', '#3f7b9b':'#1763c0', '#568361':'#197344', '#b5843e':'#b95d00',
  '#896699':'#733bb3', '#a69836':'#92720a', '#378c85':'#00838b', '#b45f85':'#c32e7a',
};
const playerColor = color => PLAYER_COLOR_DISPLAY[color] || color;
const MAP_NAMES = {small:'小地图',medium:'中地图',large:'大地图',epic:'超大大陆',twin:'双岛地峡'};
const MAP_DESCRIPTIONS = {
  small:'19 块地形 · 9 座港口。紧凑的经典岛屿，适合 2–4 人。',
  medium:'30 块地形 · 11 座港口。纵向延展的海岸，适合 5–6 人。',
  large:'37 块地形 · 12 座港口。完整的大岛，适合 7–8 人。',
  epic:'61 块地形 · 18 座港口。广阔完整大陆，适合 6–8 人长局；手机可双指放大后建造。',
  twin:'73 块地形 · 20 座港口。两座大岛由中央地峡连通，可沿陆地修路争夺通道；适合 6–8 人。',
};
const EXP = { 2: 2.78, 3: 5.56, 4: 8.33, 5: 11.11, 6: 13.89, 7: 16.67, 8: 13.89, 9: 11.11, 10: 8.33, 11: 5.56, 12: 2.78 };
const hasBundle = (res, bundle) => RES.every(r => (res?.[r] || 0) >= (bundle?.[r] || 0));
const bundleLabel = bundle => RES.filter(r => bundle?.[r]).map(r => `${resourceIcon(r)} ${bundle[r]}`).join(' + ');

const ICON_PATHS = {
  road: '<path d="m5 20 4-16m6 0 4 16M12 5v3m0 3v3m0 3v3"/>',
  settlement: '<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',
  city: '<path d="M3 21V9h7v12M10 21V3h10v18M1 21h22M6 12v2m0 3v1M14 7h2m-2 4h2m-2 4h2"/>',
  cards: '<rect x="7" y="3" width="13" height="17" rx="2"/><path d="M7 6H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11M13.5 7l3 4-3 4-3-4Z"/>',
  trade: '<path d="M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4"/>',
  end: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  knight: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6ZM12 7v9M8 11h8"/>',
  wheat: '<path d="M12 21V3M12 9c-5 0-7-3-6-6 4 0 6 3 6 6Zm0 5c5 0 7-3 6-6-4 0-6 3-6 6Zm0 5c-5 0-7-3-6-6 4 0 6 3 6 6Z"/>',
  mono: '<path d="m3 8 9-5 9 5H3Zm0 13h18M5 10v8m7-8v8m7-8v8"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1"/><circle cx="16" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/>'
};
function icon(type) { return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[type] || ICON_PATHS.cards}</svg>`; }
function resourceIcon(r) { return `<img class="resource-icon" src="/assets/resources/${r}.webp" alt="${CN[r]}" draggable="false" onerror="this.onerror=null;this.src='/assets/${r}.svg'"/>`; }
// 底部建设选项的水彩成本卡：icon 用于按钮，card 用于悬停/长按预览。
const BUILD_ART = {
  road: { icon:'/assets/ui/build-road-icon.webp', card:'/assets/ui/build-road.webp', alt:'道路建造成本：木材 1、砖块 1' },
  settlement: { icon:'/assets/ui/build-settlement-icon.webp', card:'/assets/ui/build-settlement.webp', alt:'村庄建造成本：木材 1、砖块 1、羊毛 1、小麦 1' },
  city: { icon:'/assets/ui/build-city-icon.webp', card:'/assets/ui/build-city.webp', alt:'城市建造成本：小麦 2、矿石 3' },
  buyDev: { icon:'/assets/ui/build-dev-icon.webp', card:'/assets/ui/build-dev.webp', alt:'发展卡建造成本：羊毛 1、小麦 1、矿石 1' },
};
const buildIcon = mode => `<img class="build-icon" src="${BUILD_ART[mode]?.icon || ''}" alt="" width="22" height="22" draggable="false">`;
let actionPending = false, retryAllowed = true, lastDiceStamp = null, pendingBuild = null;
let buildPreviewTimer = 0, buildPreviewFor = null, buildPress = null, buildLongPress = null;
let offerDialogDismissedKey = '', offerDialogRenderKey = '', offerOutcomeDismissedAt = 0, offerActiveKey = '';
const DICE_MIN_ROLL_MS = 700, DICE_REMOTE_ROLL_MS = 650, DICE_SETTLE_MS = 480,
  DICE_RESULT_HOLD_MS = 350, DICE_RETURN_MS = 320, DICE_WAIT_TIMEOUT_MS = 8000,
  DICE_FACE_INTERVAL_MS = 80;
const PRODUCTION_HOLD_MS = 460, PRODUCTION_FLIGHT_MS = 720, PRODUCTION_MAX_CONCURRENT = 4,
  PRODUCTION_STAGGER_MS = 120;
let diceMotion = null, productionFx = null, productionRail = null, productionRailHideTimer = 0;
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let ws = null, S = null, myToken = null, pickMode = null, hoverTarget = null, modalKind = null;
let resultOpen = false, resultShownGameId = null, resultExpandedPlayer = null, resultRestartPending = false;
let botProgress = null;
const BOT_TOOL_LABELS = Object.freeze({ inspectBuilds:'建造位置', inspectResources:'资源缺口',
  evaluateTrade:'交易收益', inspectRobber:'强盗落点', inspectHistory:'近期局势' });
const BOT_PHASE_LABELS = Object.freeze({ thinking:'分析当前局面', continue:'继续决策', tool:'读取只读工具结果',
  repair:'校正不合法的建议', review:'复核关键动作', formatFallback:'切换兼容输出格式' });
let name = localStorage.getItem('catan_name') || '';
let reconnectTimer = null, reconnectAttempts = 0;
let reconnectPassword = '';
let roomCode = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
let currentRoom = null;
let watchRoom = new URLSearchParams(location.search).get('watch') === '1';
const tokenKey = (code, watching = watchRoom) => (watching ? 'catan_watch_tk_' : 'catan_tk_') + code;
function esc(value) {
  return String(value ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

function toast(msg, ok) {
  const d = document.createElement('div');
  d.className = 'toast' + (ok ? ' ok' : '');
  d.textContent = msg;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), 3400);
}
function unavailable(reason = '') {
  return `aria-disabled="${!!reason}"${reason ? ` data-disabled-reason="${esc(reason)}" title="${esc(reason)}"` : ''}`;
}
function setUnavailable(button, reason = '') {
  button.disabled = false;
  button.setAttribute('aria-disabled', String(!!reason));
  button.dataset.disabledReason = reason;
  button.title = reason;
}
// Keep unavailable actions focusable and explain them on mouse, touch or keyboard activation.
document.addEventListener('click', e => {
  const button = e.target.closest('[aria-disabled="true"][data-disabled-reason]');
  if (!button) return;
  e.preventDefault(); e.stopImmediatePropagation(); toast(button.dataset.disabledReason);
}, true);
document.addEventListener('pointerdown', e => {
  const field = e.target.closest('.fld,.checkline')?.querySelector(':disabled');
  if (field) toast(field.title || '只有房主可以修改此设置');
}, true);
function resourceShortage(cost) {
  const missing = RES.filter(r => (me()?.res?.[r] || 0) < (cost[r] || 0));
  return missing.length ? '资源不足：还缺 ' + missing.map(r => `${CN[r]} ${cost[r] - (me()?.res?.[r] || 0)} 张`).join('、') : '';
}
function actionReason(action) {
  const m = me();
  if (!m) return '你正在观战，不能操作其他玩家的回合';
  if (S.phase === 'over') return '本局已结束';
  if (S.phase === 'setup') return '请先完成初始摆放';
  if (S.viewer !== S.current) return '还没轮到你，请等待自己的回合';
  if (S.discardCount) return m.needDiscard ? '请先选择并确认要弃掉的资源卡' : '请等待其他玩家完成弃牌';
  if (S.robberPending) return '请先移动强盗';
  if (S.stealPending) return '请先选择抢牌目标';
  if (S.roadBuildLeft && action !== 'road') return '请先完成筑路工的免费道路';
  if (action === 'roll') return S.rolled ? '本回合已经掷过骰子' : '';
  if (!S.rolled && !(action === 'road' && S.roadBuildLeft)) return '请先掷骰子';
  if (action === 'endTurn' && S.offer) return '请先等待交易回复，或取消当前提案';
  const costs = {road:{wood:1,brick:1},settlement:{wood:1,brick:1,sheep:1,wheat:1},city:{wheat:2,ore:3},buyDev:{sheep:1,wheat:1,ore:1}};
  if (!costs[action]) return '';
  const limit = {road:[m.roads,15,'道路'],settlement:[m.settlements,5,'村庄'],city:[m.cities,4,'城市']}[action];
  if (limit && limit[0] >= limit[1]) return `${limit[2]}已达到 ${limit[1]} 个的上限`;
  if (action === 'buyDev' && !S.deckLeft) return '发展卡牌堆已空';
  const missing = action === 'road' && S.roadBuildLeft ? '' : resourceShortage(costs[action]);
  if (missing) return missing;
  if (action === 'buyDev') return '';
  if (S.legal?.[action]?.length) return '';
  return {road:'没有可连接的空路段；道路不能穿过对手的建筑',settlement:'没有合法交点：需要连接自己的道路，且与其他建筑至少隔一条边',city:'没有可升级的村庄'}[action];
}
function connectionStatus(text, offline = false) {
  $('#connectionStatus').textContent = text;
  $('#connectionStatus').classList.toggle('offline', offline);
}
function connect(code, password = '') {
  if (ws) { ws.onclose = null; ws.close(); }
  clearTimeout(reconnectTimer); reconnectTimer = null;
  retryAllowed = true;
  if (password) reconnectPassword = password;
  if (code && !password) password = reconnectPassword;
  connectionStatus('连接中', true);
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  let u = `${proto}://${location.host}/ws?name=${encodeURIComponent(name)}${code ? '&room=' + code : ''}${password ? '&password=' + encodeURIComponent(password) : ''}`;
  if (!code) u += '&mode=' + encodeURIComponent(document.querySelector('[name="createMode"]:checked').value);
  if (code && watchRoom) u += '&spectate=1';
  if (code && myToken) u += '&token=' + encodeURIComponent(myToken);
  const socket = ws = new WebSocket(u);
  ws.onopen = () => { reconnectAttempts = 0; connectionStatus('已连接'); };
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    let m; try { m = JSON.parse(e.data); } catch { return toast('收到无效服务器消息'); }
    if (m.type === 'created') { location.href = '/?room=' + m.code; }
    else if (m.type === 'left') {
      retryAllowed = false;
      localStorage.removeItem(tokenKey(roomCode));
      location.href = '/';
    }
    else if (m.type === 'me') {
      myToken = m.token;
      watchRoom = !!m.spectator;
      if (code && m.token) {
        localStorage.setItem(tokenKey(code), m.token);
        if (localStorage.getItem(tokenKey(code, !watchRoom)) === m.token) localStorage.removeItem(tokenKey(code, !watchRoom));
      }
    }
    else if (m.type === 'joined' || m.type === 'room') {
      if (!m.room.started && S) { resetDicePresentation(); cancelResourceMotion(false); S = null; botProgress = null; closeModal(); hideResultScreen(false); resultShownGameId = null; }
      $('#endGameBtn').hidden = !(m.room.started && m.room.isHost && m.room.mode === 'ai-only');
      showRoom(m.room);
    }
    else if (m.type === 'state') {
      const previous = S;
      const keepProduction = !!(productionFx && previous && previous.id === m.state.id
        && productionFx.gameId === m.state.id && productionFx.diceWhen === m.state.dice?.when
        && m.state.winner == null);
      if (!keepProduction) cancelResourceMotion(false);
      if ((S && S.id !== m.state.id) || m.state.winner != null) botProgress = null;
      actionPending = false;
      if (S && (S.id !== m.state.id || S.current !== m.state.current || m.state.eventPending)) {
        pendingBuild = null;
        if (!['discard', 'steal'].includes(modalKind)) closeModal();
      }
      syncRobberMotion(previous, m.state);
      S = m.state; clockReceivedAt = performance.now(); showGame();
      syncDiceMotion(previous, m.state);
      queueProductionMotion(previous, m.state);
      if (S.roadBuildLeft && S.viewer === S.current) pickMode = 'road';
      render();
      if (modalKind === 'trade') window.refreshTrade?.();
    }
    else if (m.type === 'bot-progress') {
      if (!S || m.gameId !== S.id || !Number.isInteger(m.actor) || !S.players[m.actor]) return;
      if (m.phase === 'done') {
        if (botProgress?.runId === m.runId) botProgress = null;
      } else if (Object.hasOwn(BOT_PHASE_LABELS, m.phase)) {
        if (botProgress?.runId !== m.runId) botProgress = { runId:m.runId, actor:m.actor, tools:[] };
        botProgress.phase = m.phase;
        if (m.phase === 'tool' && Object.hasOwn(BOT_TOOL_LABELS, m.tool) && !botProgress.tools.includes(m.tool))
          botProgress.tools.push(m.tool);
      }
      renderBotProgress();
    }
    else if (m.type === 'error') {
      actionPending = false;
      if (resultRestartPending) {
        resultRestartPending = false;
        if (resultOpen) { renderResultActions(); $('#resultRestart')?.focus({ preventScroll: true }); }
      }
      stopDiceMotion(true); cancelResourceMotion(true); toast(m.msg);
      if (/密码|不存在|已满/.test(m.msg)) { retryAllowed = false; connectionStatus('未连接', true); }
      if (/密码/.test(m.msg)) $('#passwordInput').focus();
    }
  };
  ws.onclose = e => {
    if (ws !== socket) return;
    botProgress = null;
    if (S) renderBotProgress();
    stopDiceMotion(true);
    cancelResourceMotion(true);
    actionPending = false; connectionStatus('连接断开', true);
    if (e.code === 4001) { retryAllowed = false; toast('此席位已在另一个页面打开'); }
    if (!retryAllowed || !roomCode || reconnectTimer) return;
    toast('连接断开，正在重连…');
    const delay = Math.min(15000, 1500 * 2 ** Math.min(reconnectAttempts++, 3));
    reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(roomCode); }, delay);
  };
}
window.addEventListener('online', () => {
  if (roomCode && (!ws || ws.readyState !== WebSocket.OPEN) && !reconnectTimer) connect(roomCode);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && roomCode && (!ws || ws.readyState !== WebSocket.OPEN) && !reconnectTimer) connect(roomCode);
});
/* ---------- 大厅 ---------- */
$('#nameInput').value = name;
$('#nameInput').addEventListener('input', e => { name = e.target.value.trim(); localStorage.setItem('catan_name', name); });
async function loadRooms() {
  const list = $('#roomList');
  try {
    const rooms = await fetch('/api/rooms', { cache: 'no-store' }).then(r => r.json());
    $('#roomCount').textContent = `${rooms.length} 个`;
    list.innerHTML = rooms.length ? rooms.map(r => `<div class="room-item"><div><b>${r.locked ? '🔒' : '🌐'} ${esc(r.code)}</b><span>${r.players}/${r.maxPlayers} 席 · ${r.bots ?? r.settings.botCount ?? 0} 位 AI · ${r.spectators || 0} 人观战</span><span>${({waiting:'准备中',playing:'对局中',finished:'已结束'})[r.status] || '准备中'} · ${MAP_NAMES[r.settings.mapSize] || '小地图'}${r.settings.actionSeconds ? ` · 限时 ${r.settings.actionSeconds} 秒` : ''}</span></div><div class="room-join-actions">${((r.canJoin ?? r.mode !== 'ai-only') || localStorage.getItem(tokenKey(r.code, false))) ? `<button class="btn tiny" onclick="quickJoin('${esc(r.code)}', ${!!r.locked}, false)">${localStorage.getItem(tokenKey(r.code, false)) ? '返回' : '加入'}</button>` : ''}<button class="btn tiny" onclick="quickJoin('${esc(r.code)}', ${!!r.locked}, true)">观战</button></div></div>`).join('') : '<div class="empty-state">暂无公开房间，创建一个吧</div>';
  } catch { list.innerHTML = '<div class="empty-state">大厅暂时不可用</div>'; }
}
window.quickJoin = (code, locked, watching = false) => { watchRoom = watching; $('#codeInput').value = code; $('#joinBtn').textContent = watching ? '观战' : '加入'; if (locked) $('#passwordInput').focus(); else joinRoom(); };
$('#codeInput').addEventListener('input', () => { watchRoom = false; $('#joinBtn').textContent = '加入'; });
function joinRoom() {
  const code = $('#codeInput').value.trim().toUpperCase();
  const password = $('#passwordInput').value.trim();
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(code)) return toast('请输入有效的 4 位房间码');
  if (!name) return toast('先输入昵称');
  roomCode = code; myToken = localStorage.getItem(tokenKey(code));
  connect(code, password);
}
$('#createBtn').onclick = async () => {
  if (!name) return toast('先输入昵称');
  const supportsProfiles = await botCatalogReady;
  if (document.querySelector('[name="createMode"]:checked').value === 'ai-only' && !supportsProfiles) return toast('当前服务版本不支持纯 AI 观战，请重启服务后重试');
  connect(null);
};
$('#joinBtn').onclick = joinRoom;
$('#refreshRooms').onclick = loadRooms;
loadRooms();
function showRoom(r) {
  currentRoom = r;
  roomCode = r.code;
  watchRoom = r.viewerKind === 'spectator' || r.mode === 'ai-only';
  const query = '?room=' + r.code + (watchRoom ? '&watch=1' : '');
  if (location.search !== query) history.replaceState(null, '', '/' + query);
  $('#lobbyMain').hidden = true;
  $('#roomView').hidden = false;
  $('#roomCode').textContent = r.code;
  const isHost = r.isHost;
  const aiOnly = r.mode === 'ai-only';
  $('#roomTitle').textContent = aiOnly ? '让 AI 开拓，你来观战' : '等待伙伴入座';
  $('#roomRole').textContent = [isHost ? '房主' : '', watchRoom ? '观战' : '玩家'].filter(Boolean).join(' · ');
  renderRoomRoster();
  $('#setMap').value = r.settings.mapSize; $('#setVP').value = r.settings.targetVP; $('#setBonus').value = r.settings.startBonus;
  $('#setActionSeconds').value = String(r.settings.actionSeconds ?? 0);
  $('#mapDescription').textContent = MAP_DESCRIPTIONS[r.settings.mapSize] || '';
  ['setMap', 'setVP', 'setBonus', 'setActionSeconds', 'setPassword'].forEach(id => $('#' + id).disabled = !isHost || r.started);
  const reason = !r.rosterVersion ? '请重启服务以使用逐个 AI 席位' : !isHost ? '只有房主可以开始游戏' : r.started ? '游戏已开始' : r.players.length < 2 ? '至少需要 2 个席位，可以添加 AI 或邀请朋友' : r.players.some(p => !p.connected) ? '请等待离线玩家重连，45 秒后会释放席位' : '';
  setUnavailable($('#startBtn'), reason);
  $('#hostTip').textContent = reason || (isHost ? '席位已就绪。你可以逐个调整 AI 难度；开局后固定阵容。' : '等待房主开始游戏');
  $('#startBtn').textContent = watchRoom ? '开始对局，进入观战 →' : '启程，开始游戏 →';
  $('#roomRoleBtn').hidden = aiOnly || !!r.started || !r.rosterVersion;
  $('#roomRoleBtn').textContent = watchRoom ? '入座，参与对局 →' : '退到观众席';
  setUnavailable($('#roomRoleBtn'), watchRoom && r.players.length >= 8 ? '席位已满，请等待空位或由房主移除 AI' : '');
  syncBotOptions();
}
function difficultyBadge(p) {
  if (p.kind !== 'bot') return '';
  const profile = botProfiles.find(b => b.id === p.difficulty);
  return `<span class="difficulty-badge" data-difficulty="${esc(profile?.id || 'medium')}">${esc(profile?.label || '中')}</span>`;
}
function renderRoomRoster() {
  const r = currentRoom;
  if (!r) return;
  $('#seatCount').textContent = `${r.players.length} / 8`;
  $('#roomSpectators').textContent = `${r.spectatorCount || 0} 人观战`;
  $('#roomPlayers').innerHTML = r.players.map((p, i) => `<div class="room-seat" data-seat-id="${esc(p.seatId)}"><span class="seat-number">${i + 1}</span><div class="seat-identity"><strong>${esc(p.name)}</strong><small>${p.seatId === r.viewerSeatId ? '你 · ' : ''}${p.isHost ? '房主' : p.kind === 'bot' ? '机器人' : '玩家'}${p.connected === false ? ' · 离线' : ''}</small></div>${p.kind === 'bot' ? r.isHost && !r.started ? `<select class="seat-difficulty" aria-label="席位 ${i+1} AI 难度">${botProfiles.map(b => `<option value="${esc(b.id)}" ${b.id === p.difficulty ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}</select><button class="remove-bot" aria-label="移除席位 ${i+1} 的 AI" title="移除 AI">×</button>` : difficultyBadge(p) : '<span class="human-tag">真人</span>'}</div>`).join('') || '<div class="empty-state">席位空着，添加 AI 或邀请朋友入座</div>';
}

const settingKeys = {setMap:'mapSize',setVP:'targetVP',setBonus:'startBonus',setActionSeconds:'actionSeconds',setPassword:'password'};
Object.entries(settingKeys).forEach(([id,key]) => $('#' + id).addEventListener('change', () => {
  const numeric = id === 'setVP' || id === 'setActionSeconds';
  send({type:'settings',settings:{[key]:numeric ? +$('#'+id).value : $('#'+id).value}});
}));
const botDifficulty = $('#botDifficulty');
let botProfiles = [
  {id:'low',label:'低',description:'纯本地规则策略，不调用外部模型，速度最快。'},
  {id:'medium',label:'中',description:'近期公开历史辅助的一次模型决策；失败时自动回退规则策略。'},
  {id:'high',label:'高',description:'近期历史与短期目标；每步最多两次调用、一次只读查询或动作修正。'},
  {id:'very-high',label:'极高',description:'详细局面与跨回合计划；每步最多三次调用、一次只读查询。'},
  {id:'highest',label:'最高',description:'跨回合计划与公开历史；每步最多五次调用、两次只读查询和复核。'},
];
const botCatalogReady = fetch('/api/bot-profiles').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(catalog => {
  const selected = botDifficulty.value || catalog.defaultDifficulty;
  botProfiles = catalog.profiles;
  botDifficulty.innerHTML = botProfiles.map(p => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');
  botDifficulty.value = selected;
  renderRoomRoster(); syncBotOptions();
  return true;
}).catch(() => false);
function syncBotOptions() {
  const reason = !currentRoom?.rosterVersion ? '请重启服务以使用逐个 AI 席位' : !currentRoom.isHost ? '只有房主可以管理 AI' : currentRoom.started ? '游戏已开始' : currentRoom.players.length >= 8 ? '8 个席位已满，可移除 AI 或退到观众席' : '';
  botDifficulty.disabled = !!reason; botDifficulty.title = reason;
  setUnavailable($('#addBotBtn'), reason);
  $('#botDescription').textContent = reason || botProfiles.find(p => p.id === botDifficulty.value)?.description || '';
}
botDifficulty.addEventListener('change', syncBotOptions);
$('#addBotBtn').onclick = () => send({type:'addBot',difficulty:botDifficulty.value});
$('#roomPlayers').addEventListener('change', e => {
  if (e.target.matches('.seat-difficulty')) send({type:'updateBot',seatId:e.target.closest('[data-seat-id]').dataset.seatId,difficulty:e.target.value});
});
$('#roomPlayers').addEventListener('click', e => {
  const button = e.target.closest('.remove-bot');
  if (button) send({type:'removeBot',seatId:button.closest('[data-seat-id]').dataset.seatId});
});
$('#roomRoleBtn').onclick = () => send({type:'setRole',role:watchRoom ? 'player' : 'spectator'});
syncBotOptions();
$('#startBtn').onclick = () => send({type:'start'});
$('#endGameBtn').onclick = () => {
  if (confirm('结束当前 AI 对局并返回准备房间？')) send({ type: 'endGame' });
};
$('#copyLink').onclick = () => copyLink();
$('#leaveRoom').onclick = () => { if (!currentRoom?.rosterVersion || !send({type:'leaveRoom'})) location.href = '/'; };
$('#shareBtn').onclick = () => copyLink();
function copyLink() {
  const url = location.origin + '/?room=' + roomCode + (watchRoom ? '&watch=1' : '');
  if (!navigator.clipboard?.writeText) { prompt('复制链接发给朋友：', url); return; }
  navigator.clipboard.writeText(url).then(() => toast('邀请链接已复制', true), () => prompt('复制链接发给朋友：', url));
}

function send(obj) {
  if (!ws || ws.readyState !== 1) { toast('连接尚未恢复，请稍后重试'); return false; }
  ws.send(JSON.stringify(obj)); return true;
}
function act(a) {
  if (actionPending) return false;
  const localRoll = a?.type === 'roll' && !actionReason('roll') && !prefersReducedMotion();
  actionPending = send({ type: 'action', action: a });
  if (actionPending && localRoll) startDiceMotion({ local: true, rollMs: DICE_MIN_ROLL_MS });
  return actionPending;
}

/* ---------- 对局 ---------- */
function showGame() {
  $('#lobby').hidden = true;
  $('#game').hidden = false;
  $('#hRoom').textContent = roomCode;
}
let lastViewportWidth = window.innerWidth;
function resetBoardView() {
  if (window.innerWidth !== lastViewportWidth) { needResizeFit = true; lastViewportWidth = window.innerWidth; }
  hoverTarget = null;
  if (S) requestAnimationFrame(drawBoard);
}
window.addEventListener('resize', resetBoardView);
window.addEventListener('orientationchange', () => { needResizeFit = true; resetBoardView(); });
function me() { return S && S.viewer >= 0 ? S.players[S.viewer] : null; }

let clockReceivedAt = performance.now();
function renderDuration() {
  if (!S?.startedAt) return;
  const now = S.endedAt ?? ((S.serverNow ?? S.startedAt) + performance.now() - clockReceivedAt);
  const seconds = Math.max(0, Math.floor((now - S.startedAt) / 1000));
  $('#gameDuration').textContent = `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
function actionTimerForViewer() {
  if (!S || S.winner != null || !Array.isArray(S.timers) || !S.timers.length) return null;
  const sorted = S.timers.slice().sort((a, b) => a.deadline - b.deadline || a.actor - b.actor);
  const mine = S.viewer >= 0 ? sorted.filter(t => t.actor === S.viewer) : [];
  if (mine.length) return mine[0];
  const main = sorted.find(t => t.kind === 'turn' || t.kind === 'setup');
  if (main) return main;
  return S.viewer < 0 ? sorted[0] : null;
}
function actionTimerLabel(timer) {
  const actor = S.players?.[timer.actor];
  const own = timer.actor === S.viewer;
  const who = actor ? `${actor.name}${actor.kind === 'bot' ? ` · ${timer.actor + 1} 号` : ''}` : '玩家';
  if (timer.kind === 'turn') return own ? '你的回合' : `${who} 的回合`;
  if (timer.kind === 'setup') return own ? '你的摆放' : `${who} 的摆放`;
  if (timer.kind === 'discard') return own ? '你的弃牌' : `${who} 的弃牌`;
  if (timer.kind === 'offer') return own ? '回应交易' : `${who} 回应交易`;
  return own ? '你的行动' : `${who} 的行动`;
}
const TIMER_INNER_HTML = '<span class="timer-label"></span><b class="timer-value"></b><span class="timer-progress" aria-hidden="true"><i></i></span>';
function renderTurnTimer() {
  const elements = document.querySelectorAll('[data-turn-timer]');
  if (!elements.length) return;
  const timer = actionTimerForViewer();
  if (!timer) {
    for (const el of elements) {
      el.hidden = true;
      el.classList.remove('is-urgent', 'is-expired');
      delete el.dataset.kind;
      el.style.removeProperty('--timer-progress');
      el.removeAttribute('aria-label');
      el.removeAttribute('title');
    }
    return;
  }
  const serverNow = S.serverNow + performance.now() - clockReceivedAt;
  const remaining = Math.max(0, timer.deadline - serverNow);
  const seconds = Math.ceil(remaining / 1000);
  const label = actionTimerLabel(timer);
  const text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const totalMs = Math.max(0, (S.settings?.actionSeconds || 0) * 1000);
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, remaining / totalMs)) : 0;
  const urgent = remaining > 0 && remaining <= 10000;
  const expired = remaining <= 0;
  const aria = remaining > 0 ? `${label}，剩余 ${seconds} 秒` : `${label}，时间已到，正在等待系统处理`;
  const title = remaining > 0 ? '行动超时后由系统自动继续' : '时间已到，正在等待系统处理';
  for (const el of elements) {
    let labelEl = el.querySelector('.timer-label');
    let valueEl = el.querySelector('.timer-value');
    if (!labelEl || !valueEl) {
      el.innerHTML = TIMER_INNER_HTML;
      labelEl = el.querySelector('.timer-label');
      valueEl = el.querySelector('.timer-value');
    }
    if (labelEl.textContent !== label) labelEl.textContent = label;
    if (valueEl.textContent !== text) valueEl.textContent = text;
    el.hidden = false;
    el.dataset.kind = timer.kind;
    el.classList.toggle('is-urgent', urgent);
    el.classList.toggle('is-expired', expired);
    el.style.setProperty('--timer-progress', progress.toFixed(4));
    if (el.getAttribute('aria-label') !== aria) el.setAttribute('aria-label', aria);
    if (el.title !== title) el.title = title;
  }
}
setInterval(renderDuration, 1000);
setInterval(renderTurnTimer, 250);
function render() {
  renderDuration();
  S.players.forEach(p => { p.color = playerColor(p.color); });
  S.log.forEach(entry => { entry.color = playerColor(entry.color); });
  if (S.offer) S.offer.fromColor = playerColor(S.offer.fromColor);
  const spectating = !me();
  if ($('#game').classList.contains('spectating') !== spectating) needResizeFit = true;
  $('#game').classList.toggle('spectating', spectating);
  if (S.phase !== 'play' || S.viewer !== S.current || (!S.rolled && !S.roadBuildLeft)) pickMode = null;
  else if (pickMode && !S.legal?.[pickMode === 'road' ? 'road' : pickMode]?.length) pickMode = null;
  renderHeader(); renderSidebar(); renderHand(); renderActionBar(); renderOfferBar(); renderModals(); renderResultScreen(); drawBoard(); renderHint(); renderBuildConfirm(); renderTurnTimer();
}

function activePlayer() { return S.phase === 'setup' ? S.legal?.setupPlayer ?? S.current : S.current; }
/* ---------- 骰子动效 ---------- */
const DICE_POSITIONS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function dicePipMarkup(n) {
  const positions = DICE_POSITIONS[n] || [];
  return Array.from({length:9},(_,i)=>`<i${positions.includes(i) ? ' class="dice-pip"' : ''}></i>`).join('');
}
function dieMarkup(n) {
  return `<span class="dice-tile" aria-hidden="true">${dicePipMarkup(n)}</span>`;
}
function diceAnnouncement(dice) {
  return `骰子落定，${dice.a} 点加 ${dice.b} 点，共 ${dice.a + dice.b} 点`;
}
function setDicePhase(phase) {
  const view = $('#diceView'), stage = $('#diceStage'), card = $('#diceStageCard');
  view.dataset.phase = phase;
  if (phase === 'rolling') view.setAttribute('aria-busy', 'true');
  else view.removeAttribute('aria-busy');
  view.classList.toggle('rolled', phase === 'idle' && !!S?.dice);
  stage.hidden = phase === 'idle';
  if (phase === 'idle') delete stage.dataset.phase;
  else stage.dataset.phase = phase;
  if (phase !== 'idle') card.dataset.phase = phase;
}
function renderDiceStatic(dice) {
  const view = $('#diceView'), stage = $('#diceStage');
  view.innerHTML = dice
    ? `<span class="dice-caption">本轮骰点</span>${dieMarkup(dice.a)}${dieMarkup(dice.b)}<strong class="dice-total" aria-hidden="true">${dice.a + dice.b}</strong><span class="sr-only">${esc(diceAnnouncement(dice))}</span>`
    : '<span class="dice-caption">资源产出</span><span class="dice-pending">等待掷骰</span>';
  view.classList.toggle('rolled', !!dice);
  view.dataset.phase = 'idle';
  view.removeAttribute('aria-busy');
  stage.hidden = true;
  delete stage.dataset.phase;
}
function paintDiceStage(phase, a, b, total, caption) {
  const card = $('#diceStageCard');
  card.dataset.phase = phase;
  card.innerHTML = `<span class="dice-caption">${caption}</span><div class="dice-stage-dice">${dieMarkup(a)}${dieMarkup(b)}</div><strong class="dice-total dice-stage-total">${total}</strong>`;
}
function randomDiceFace() { return Math.floor(Math.random() * 6) + 1; }
function refreshDiceStageFaces(faces) {
  const tiles = $('#diceStageCard').querySelectorAll('.dice-tile');
  if (tiles.length !== 2) return;
  tiles[0].innerHTML = dicePipMarkup(faces[0]);
  tiles[1].innerHTML = dicePipMarkup(faces[1]);
}
function scheduleDiceTimer(ms, fn) {
  const motion = diceMotion;
  if (!motion) return;
  clearTimeout(motion.timer);
  motion.timer = setTimeout(() => {
    if (diceMotion !== motion) return;
    motion.timer = 0;
    fn();
  }, Math.max(0, ms));
}
function diceAnimationFrame(now) {
  const motion = diceMotion;
  if (!motion || motion.phase !== 'rolling') { if (motion) motion.frame = 0; return; }
  if (now - motion.lastFaceAt >= DICE_FACE_INTERVAL_MS) {
    motion.faces = [randomDiceFace(), randomDiceFace()];
    refreshDiceStageFaces(motion.faces);
    motion.lastFaceAt = now;
  }
  motion.frame = requestAnimationFrame(diceAnimationFrame);
}
function startDiceMotion({ local = false, result = null, rollMs = DICE_REMOTE_ROLL_MS } = {}) {
  if (!S || prefersReducedMotion()) return false;
  stopDiceMotion(false);
  const now = performance.now();
  const motion = diceMotion = {
    phase: 'rolling', local, result: local ? null : result, stamp: result?.when ?? null,
    start: now, minRollUntil: now + rollMs, faces: [randomDiceFace(), randomDiceFace()],
    lastFaceAt: now, gameId: S.id, frame: 0, timer: 0, watchdog: 0, animation: null,
  };
  setDicePhase('rolling');
  $('#diceView').innerHTML = '<span class="sr-only">骰子摇动中</span>';
  paintDiceStage('rolling', motion.faces[0], motion.faces[1], '…', '摇骰中');
  motion.frame = requestAnimationFrame(diceAnimationFrame);
  if (!local && result) scheduleDiceTimer(motion.minRollUntil - now, beginDiceSettle);
  else if (local) motion.watchdog = setTimeout(() => {
    if (diceMotion === motion && motion.phase === 'rolling' && !motion.result) stopDiceMotion(true);
  }, DICE_WAIT_TIMEOUT_MS);
  return true;
}
function receiveDiceResult(dice) {
  const motion = diceMotion;
  if (!motion || motion.phase !== 'rolling' || motion.result) return false;
  motion.result = dice;
  motion.stamp = dice.when;
  clearTimeout(motion.watchdog); motion.watchdog = 0;
  scheduleDiceTimer(motion.minRollUntil - performance.now(), beginDiceSettle);
  return true;
}
function beginDiceSettle() {
  const motion = diceMotion;
  if (!motion || motion.phase !== 'rolling' || !motion.result) return;
  motion.phase = 'settling';
  cancelAnimationFrame(motion.frame); motion.frame = 0;
  clearTimeout(motion.watchdog); motion.watchdog = 0;
  const dice = motion.result;
  setDicePhase('settling');
  paintDiceStage('settling', dice.a, dice.b, dice.a + dice.b, '本轮骰点');
  $('#diceView').innerHTML = `<span class="sr-only">${esc(diceAnnouncement(dice))}</span>`;
  scheduleDiceTimer(DICE_SETTLE_MS + DICE_RESULT_HOLD_MS, beginDiceReturn);
}
function beginDiceReturn() {
  const motion = diceMotion;
  if (!motion || motion.phase !== 'settling') return;
  motion.phase = 'returning';
  setDicePhase('returning');
  const card = $('#diceStageCard'), view = $('#diceView');
  const from = card.getBoundingClientRect(), to = view.getBoundingClientRect();
  if (!prefersReducedMotion() && from.width && from.height && typeof card.animate === 'function') {
    const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
    const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
    const scale = Math.min(to.width / from.width, to.height / from.height);
    motion.animation = card.animate([
      { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: .25 }
    ], { duration: DICE_RETURN_MS, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' });
  }
  scheduleDiceTimer(DICE_RETURN_MS, () => {
    if (diceMotion !== motion) return;
    stopDiceMotion(true);
    startProductionMotion();
  });
}
function stopDiceMotion(restore = true) {
  const motion = diceMotion;
  if (!motion) return;
  diceMotion = null;
  cancelAnimationFrame(motion.frame);
  clearTimeout(motion.timer);
  clearTimeout(motion.watchdog);
  try { motion.animation?.cancel(); } catch {}
  const stage = $('#diceStage'), card = $('#diceStageCard');
  stage.hidden = true;
  delete stage.dataset.phase;
  card.removeAttribute('style');
  card.innerHTML = '';
  if (restore) {
    renderDiceStatic(S?.dice ?? null);
    lastDiceStamp = S?.dice?.when ?? null;
  } else {
    $('#diceView').dataset.phase = 'idle';
    $('#diceView').removeAttribute('aria-busy');
    $('#diceView').innerHTML = '';
  }
}
function resetDicePresentation() {
  stopDiceMotion(false);
  lastDiceStamp = null;
  $('#diceStage').hidden = true;
  delete $('#diceStage').dataset.phase;
  $('#diceStageCard').removeAttribute('style');
  $('#diceStageCard').innerHTML = '';
  $('#diceView').dataset.phase = 'idle';
  $('#diceView').removeAttribute('aria-busy');
  $('#diceView').innerHTML = '';
}
function syncDiceMotion(previous, next) {
  if (!previous || previous.id !== next.id) {
    resetDicePresentation();
    return;
  }
  const prevStamp = previous.dice?.when ?? null;
  const nextStamp = next.dice?.when ?? null;
  if (diceMotion) {
    if (diceMotion.phase === 'rolling' && diceMotion.local && !diceMotion.result) {
      if (next.dice && nextStamp !== prevStamp) receiveDiceResult(next.dice);
      return;
    }
    if (next.dice && nextStamp !== prevStamp) startDiceMotion({ local: false, result: next.dice });
    return;
  }
  if (next.dice && nextStamp !== prevStamp) startDiceMotion({ local: false, result: next.dice });
}
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', event => {
  if (!event.matches) return;
  if (diceMotion) stopDiceMotion(true);
  cancelResourceMotion(true);
});

/* ---------- 掷骰产出动效 ---------- */
function displayOwnRes(r) {
  if (!S || S.viewer < 0) return 0;
  const own = S.players[S.viewer];
  if (productionFx && productionFx.gameId === S.id) {
    const pending = (productionFx.ownResGranted?.[r] || 0) - (productionFx.arrivedRes?.[r] || 0);
    return Math.max(0, (own.res?.[r] ?? 0) - pending);
  }
  return own.res?.[r] ?? 0;
}
function displayTotal(i) {
  const p = S?.players?.[i];
  if (!p) return 0;
  if (productionFx && productionFx.gameId === S.id) {
    const pending = (productionFx.totalsGranted?.[i] || 0) - (productionFx.arrivedTotals?.[i] || 0);
    return Math.max(0, p.total - pending);
  }
  return p.total;
}
function queueProductionMotion(previous, next) {
  if (!previous || previous.id !== next.id || !next.dice || !next.production) return;
  if (next.production.when !== next.dice.when || previous.dice?.when === next.dice.when) return;
  if (prefersReducedMotion() || !diceMotion) return;
  const hexIds = new Set(next.map.hexes.map(h => h.id));
  const grants = (Array.isArray(next.production.grants) ? next.production.grants : [])
    .filter(g => g && Number.isInteger(g.player) && next.players[g.player] && Number.isInteger(g.amount) && g.amount > 0
      && RES.includes(g.resource) && hexIds.has(g.hexId))
    .map(g => ({ player: g.player, hexId: g.hexId, resource: g.resource, amount: g.amount }));
  if (!grants.length) return;
  const hexOrder = new Map(next.map.hexes.map((h, i) => [h.id, i]));
  grants.sort((a, b) => (hexOrder.get(a.hexId) - hexOrder.get(b.hexId)) || a.player - b.player);
  const viewer = next.viewer;
  const totalsGranted = next.players.map(() => 0);
  const ownResGranted = Object.fromEntries(RES.map(r => [r, 0]));
  for (const g of grants) {
    totalsGranted[g.player] += g.amount;
    if (g.player === viewer) ownResGranted[g.resource] += g.amount;
  }
  productionFx = {
    gameId: next.id, diceWhen: next.dice.when, grants, totalsGranted, ownResGranted,
    arrivedTotals: next.players.map(() => 0),
    arrivedRes: Object.fromEntries(RES.map(r => [r, 0])),
    queue: [], active: 0, started: false, tokens: new Set(), layer: null, usesRail: false,
  };
}
function productionSideVisible() {
  const side = $('#side');
  if (!side) return false;
  const r = side.getBoundingClientRect();
  return r.width > 0 && r.left < innerWidth - 36 && r.right > 24;
}
function removeProductionRail(immediate = true) {
  clearTimeout(productionRailHideTimer);
  productionRailHideTimer = 0;
  const rail = productionRail;
  productionRail = null;
  if (!rail) return;
  if (immediate || prefersReducedMotion() || typeof rail.animate !== 'function') {
    rail.remove();
    return;
  }
  const anim = rail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
  anim.finished.catch(() => {}).finally(() => rail.remove());
}
function cancelResourceMotion(align = true) {
  const fx = productionFx;
  productionFx = null;
  if (fx) {
    for (const node of fx.tokens || []) {
      try { node.getAnimations?.().forEach(animation => animation.cancel()); } catch {}
      node.remove();
    }
    fx.tokens?.clear();
    fx.layer?.remove();
  }
  removeProductionRail(true);
  if (align && S) { renderHand(); renderPlayerCards(); }
}
function buildProductionRail(fx) {
  const railPlayers = new Set();
  if (!productionSideVisible()) {
    for (const g of fx.grants) if (g.player !== S.viewer) railPlayers.add(g.player);
  }
  fx.usesRail = railPlayers.size > 0;
  if (!fx.usesRail) return;
  removeProductionRail(true);
  const rail = document.createElement('div');
  rail.id = 'productionRail';
  rail.className = 'production-rail';
  rail.setAttribute('aria-hidden', 'true');
  const hintRect = $('#hint')?.getBoundingClientRect?.();
  const top = hintRect && hintRect.height > 0 ? hintRect.bottom + 8 : (innerWidth < 900 ? 86 : 62);
  rail.style.top = `${Math.round(Math.max(64, top))}px`;
  rail.innerHTML = `<span class="production-rail-title">本轮产出</span>` + [...railPlayers].sort((a, b) => a - b).map(i => {
    const p = S.players[i];
    return `<span class="prod-chip" data-player-index="${i}" style="--seat-color:${p.color}"><i class="prod-seat">${i + 1}</i><span class="prod-chip-name">${esc(p.name)}</span><b data-prod-total>手 ${displayTotal(i)}</b></span>`;
  }).join('');
  document.body.appendChild(rail);
  productionRail = rail;
}
function announceProduction(fx) {
  const el = $('#productionAnnounce');
  if (!el) return;
  const byPlayer = new Map();
  for (const g of fx.grants) {
    if (!byPlayer.has(g.player)) byPlayer.set(g.player, new Map());
    const byRes = byPlayer.get(g.player);
    byRes.set(g.resource, (byRes.get(g.resource) || 0) + g.amount);
  }
  const parts = [...byPlayer.entries()].sort((a, b) => a[0] - b[0]).map(([i, byRes]) => {
    const p = S.players[i];
    return `${i + 1} 号 ${p.name} 获得 ${[...byRes.entries()].map(([r, n]) => `${CN[r]} ${n} 张`).join('、')}`;
  });
  el.textContent = `资源产出：${parts.join('；')}`;
}
function startProductionMotion() {
  const fx = productionFx;
  if (!fx || fx.started || prefersReducedMotion() || !S || fx.gameId !== S.id || fx.diceWhen !== S.dice?.when) return;
  fx.started = true;
  fx.queue = fx.grants.slice();
  fx.layer = document.createElement('div');
  fx.layer.className = 'resource-fx-layer';
  fx.layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fx.layer);
  buildProductionRail(fx);
  announceProduction(fx);
  launchNextProductionTokens(fx);
}
function resolveProductionTarget(fx, grant) {
  if (grant.player === S.viewer) {
    const card = document.querySelector(`#handTray .hand-card.res-${grant.resource}`);
    if (card) {
      const icon = card.querySelector('.resource-icon') || card;
      return { rect: icon.getBoundingClientRect(), kind: 'hand' };
    }
  }
  if (!fx.usesRail) {
    const card = document.querySelector(`#playerCards .pcard[data-player-index="${grant.player}"]`);
    if (card) {
      const avatar = card.querySelector('.avatar') || card;
      const rect = avatar.getBoundingClientRect();
      if (rect.width && rect.height) return { rect, kind: 'player' };
    }
  }
  const chip = productionRail?.querySelector(`.prod-chip[data-player-index="${grant.player}"]`);
  if (chip) {
    const totalEl = chip.querySelector('[data-prod-total]') || chip;
    return { rect: totalEl.getBoundingClientRect(), kind: 'rail' };
  }
  const fallback = document.querySelector(`#playerCards .pcard[data-player-index="${grant.player}"] .avatar`)
    || $('#handTray') || $('#boardwrap');
  if (fallback) {
    const rect = fallback.getBoundingClientRect();
    if (rect.width && rect.height) return { rect, kind: 'fallback' };
  }
  return { rect: { left: innerWidth / 2 - 10, top: innerHeight / 2 - 10, width: 20, height: 20 }, kind: 'fallback' };
}
function pulseResourceTarget(el) {
  if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return;
  el.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.22)', offset: .45 },
    { transform: 'scale(1)' }
  ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function updateProductionArrivalDOM(grant) {
  if (!S) return;
  const i = grant.player, total = displayTotal(i);
  const pcard = document.querySelector(`#playerCards .pcard[data-player-index="${i}"]`);
  if (pcard) {
    const handSpan = pcard.querySelector('.pcard-inventory span:first-child');
    if (handSpan) handSpan.textContent = `手 ${total}`;
    const detail = pcard.querySelectorAll('.pcard-details span')[2];
    if (detail) detail.textContent = `手牌 ${total}`;
    pulseResourceTarget(pcard.querySelector('.avatar'));
  }
  if (i === S.viewer) {
    const count = displayOwnRes(grant.resource);
    const card = document.querySelector(`#handTray .hand-card.res-${grant.resource}`);
    if (card) {
      const counter = card.querySelector('.hand-count');
      if (counter) { counter.textContent = String(count); pulseResourceTarget(counter); }
      card.classList.toggle('empty', !count);
      card.title = `${CN[grant.resource]} ${count} 张`;
    }
    const label = document.querySelector('#handTray .hand-label b');
    if (label) label.innerHTML = `${total}<small>张手牌</small>`;
  }
  const chip = productionRail?.querySelector(`.prod-chip[data-player-index="${i}"]`);
  if (chip) {
    const totalEl = chip.querySelector('[data-prod-total]');
    if (totalEl) totalEl.textContent = `手 ${total}`;
    pulseResourceTarget(chip);
  }
}
function applyProductionArrival(fx, grant) {
  if (productionFx !== fx) return;
  fx.arrivedTotals[grant.player] = (fx.arrivedTotals[grant.player] || 0) + grant.amount;
  if (grant.player === S.viewer) fx.arrivedRes[grant.resource] = (fx.arrivedRes[grant.resource] || 0) + grant.amount;
  updateProductionArrivalDOM(grant);
}
async function runProductionToken(fx, grant, delay = 0) {
  if (productionFx !== fx) return;
  const hex = S.map.hexes.find(h => h.id === grant.hexId);
  if (!hex) { applyProductionArrival(fx, grant); return; }
  const canvasRect = cv.getBoundingClientRect(), boardRect = $('#boardwrap').getBoundingClientRect();
  const [px, py] = W2S(hex.x, hex.y);
  const startX = Math.min(Math.max(canvasRect.left + px, boardRect.left + 18), boardRect.right - 18);
  const startY = Math.min(Math.max(canvasRect.top + py, boardRect.top + 18), boardRect.bottom - 18);
  const same = fx.grants.filter(g => g.hexId === grant.hexId);
  const fanStep = innerWidth <= 600 ? 58 : 64;
  const fan = same.length > 1 ? (same.indexOf(grant) - (same.length - 1) / 2) * fanStep : 0;
  const x0 = Math.min(Math.max(startX + fan, boardRect.left + 18), boardRect.right - 18);
  const target = resolveProductionTarget(fx, grant).rect;
  const dx = target.left + target.width / 2 - x0;
  const dy = target.top + target.height / 2 - startY;
  const arc = Math.min(96, Math.max(30, Math.hypot(dx, dy) * .16));
  const total = PRODUCTION_HOLD_MS + PRODUCTION_FLIGHT_MS, fly = PRODUCTION_HOLD_MS / total;
  const node = document.createElement('div');
  node.className = 'resource-token';
  node.dataset.player = String(grant.player);
  node.dataset.resource = grant.resource;
  node.dataset.amount = String(grant.amount);
  node.dataset.hex = grant.hexId;
  node.style.left = `${x0}px`; node.style.top = `${startY}px`;
  node.style.setProperty('--seat-color', S.players[grant.player].color);
  node.innerHTML = `<img src="/assets/resources/${grant.resource}.webp" alt="" draggable="false"/><b>×${grant.amount}</b><i>${grant.player + 1}</i>`;
  fx.layer.appendChild(node);
  fx.tokens.add(node);
  if (typeof node.animate === 'function' && !prefersReducedMotion()) {
    const anim = node.animate([
      { offset: 0, transform: 'translate(-50%,-50%) translate(0px,0px) scale(.3)', opacity: 0 },
      { offset: .12, transform: 'translate(-50%,-50%) translate(0px,-4px) scale(1.08)', opacity: 1 },
      { offset: .28, transform: 'translate(-50%,-50%) translate(0px,0px) scale(1)', opacity: 1 },
      { offset: fly, transform: 'translate(-50%,-50%) translate(0px,0px) scale(1)', opacity: 1, easing: 'cubic-bezier(.25,.7,.3,1)' },
      { offset: fly + (1 - fly) * .42, transform: `translate(-50%,-50%) translate(${dx * .62}px, ${dy * .62 - arc}px) scale(.74)`, opacity: 1 },
      { offset: 1, transform: `translate(-50%,-50%) translate(${dx}px, ${dy}px) scale(.35)`, opacity: .15 }
    ], { duration: total, delay, easing: 'linear', fill: 'forwards' });
    await anim.finished.catch(() => {});
  } else {
    await new Promise(resolve => setTimeout(resolve, total + delay));
  }
  if (productionFx !== fx) return;
  node.remove(); fx.tokens.delete(node);
  applyProductionArrival(fx, grant);
}
function finishProductionMotion(fx) {
  if (productionFx !== fx) return;
  productionFx = null;
  fx.layer?.remove();
  fx.layer = null;
  fx.tokens.clear();
  if (productionRail) {
    clearTimeout(productionRailHideTimer);
    productionRailHideTimer = setTimeout(() => {
      productionRailHideTimer = 0;
      if (productionRail) removeProductionRail(false);
    }, 900);
  }
}
function launchNextProductionTokens(fx) {
  if (productionFx !== fx || !fx.started) return;
  let stagger = 0;
  while (fx.active < PRODUCTION_MAX_CONCURRENT && fx.queue.length) {
    const grant = fx.queue.shift();
    const delay = stagger++ * PRODUCTION_STAGGER_MS;
    fx.active += 1;
    runProductionToken(fx, grant, delay).finally(() => {
      if (productionFx !== fx) return;
      fx.active -= 1;
      if (fx.queue.length) launchNextProductionTokens(fx);
      else if (fx.active === 0) finishProductionMotion(fx);
    });
  }
  if (!fx.queue.length && fx.active === 0) finishProductionMotion(fx);
}

function renderHeader() {
  const stamp = S.dice?.when ?? null;
  if (!diceMotion && (stamp !== lastDiceStamp || !$('#diceView').innerHTML)) {
    renderDiceStatic(S.dice ?? null);
    lastDiceStamp = stamp;
  }
  const cur = S.players[activePlayer()];
  const ph = S.phase === 'setup' ? '摆放' : S.phase === 'over' ? '已结束' : `回合 ${S.turn}`;
  $('#turnBanner').innerHTML = `<span class="turn-pill">${ph}</span><span><b style="color:${cur.color}">${esc(cur.name)}${cur.kind === 'bot' ? ` · ${S.players.indexOf(cur) + 1} 号` : ''}</b>${S.phase === 'over' ? '' : ' 的回合'}</span><span id="turnTimer" class="turn-timer" data-turn-timer role="timer" aria-live="off" hidden></span>`;
  $('#gameGoal').textContent = `${S.players.length} 位玩家 · 目标 ${S.settings.targetVP} 分`;
  $('#boardSubtitle').textContent = `${S.map.hexes.length} 块地形 · ${S.map.ports.length} 座港口`;
}
function renderSidebar() {
  renderPlayerCards();
  $('#badgeBar').innerHTML = `<div class="achievement">${icon('road')} 最长道路 · +2<b>${esc(S.longest.name || '等待 5 段连路')}${S.longest.len ? ' · ' + S.longest.len + ' 段' : ''}</b></div><div class="achievement">${icon('knight')} 最大骑士团 · +2<b>${esc(S.army.name || '等待 3 张骑士')}</b></div>`;
  $('#bankBar').innerHTML = `<strong>银行储备 <span> / 每种共 ${BANK_SIZE} 张</span></strong>${RES.map(r => `<span title="${CN[r]}剩余 ${S.bank?.[r] ?? BANK_SIZE} 张">${resourceIcon(r)}${S.bank?.[r] ?? BANK_SIZE}</span>`).join('')}`;
  $('#deckLeft').textContent = `发展卡余 ${S.deckLeft}`;
  renderBotProgress();
  const log = $('#log'), nearTop = log.scrollTop < 45;
  const oldHeight = log.scrollHeight, oldTop = log.scrollTop;
  log.innerHTML = S.log.slice().reverse().map(l => {
    const thought = l.kind === 'bot-thought';
    const fallback = l.kind === 'bot-fallback';
    const tools = thought && Array.isArray(l.detail?.tools)
      ? l.detail.tools.filter(tool => Object.hasOwn(BOT_TOOL_LABELS, tool)).slice(0, 2) : [];
    return `<div class="logline ${thought ? 'bot-thought' : ''} ${fallback ? 'bot-fallback' : ''}">${thought ? '<span class="thought-tag">AI 决策摘要</span>' : fallback ? '<span class="thought-tag fallback-tag">规则接手</span>' : ''}<b style="color:${l.color || '#7e8f69'}">${esc(l.name)}${l.seat ? ` · ${l.seat} 号` : ''}</b> ${esc(l.text)}${tools.length ? `<div class="thought-tools">${tools.map(tool => `<span>查验 ${BOT_TOOL_LABELS[tool]}</span>`).join('')}</div>` : ''}</div>`;
  }).join('');
  log.scrollTop = nearTop ? 0 : oldTop + log.scrollHeight - oldHeight;
  renderStats();
}
function renderPlayerCards() {
  const list = $('#playerCards');
  const gameId = String(S.id);
  const sameGame = list.dataset.gameId === gameId;
  if (!sameGame) list.replaceChildren();
  const current = S.phase === 'over' ? -1 : activePlayer();
  const active = Number.isInteger(current) && current >= 0 && current < S.players.length ? current : -1;
  const previousActive = Number(list.dataset.active);
  const moved = sameGame && previousActive !== active;
  const motion = moved && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A new actor should be visible even when the viewer scrolled the roster.
  // This runs before the browser paints, so the FLIP starts from the visible top.
  if (moved) list.scrollTop = 0;
  const oldTops = motion ? new Map([...list.children].map(card =>
    [Number(card.dataset.playerIndex), card.getBoundingClientRect().top])) : null;
  if (moved) for (const card of list.children) for (const animation of card.getAnimations()) animation.cancel();
  const cards = new Map([...list.children].map(card => [Number(card.dataset.playerIndex), card]));
  const seats = S.players.map((_, i) => i);
  const order = active < 0 ? seats : [active, ...seats.filter(i => i !== active)];
  order.forEach((i, position) => {
    const p = S.players[i];
    const total = displayTotal(i);
    const card = cards.get(i) || document.createElement('div');
    card.className = `pcard${i === active ? ' cur' : ''}`;
    card.dataset.playerIndex = i;
    card.setAttribute('aria-current', String(i === active));
    card.style.setProperty('--player-color', p.color);
    card.innerHTML = `<div class="top"><span class="avatar" aria-label="玩家 ${i + 1}" title="玩家 ${i + 1}">${i + 1}</span><span class="player-identity"><span class="nm" title="${esc(p.name)}">${esc(p.name)}${i === S.viewer ? '<small class="you-tag">你</small>' : ''}</span>${difficultyBadge(p)}</span>${i === active ? '<span class="turn-status"><i></i>行动中</span>' : ''}<span class="vp"><b>${p.vp}</b>分</span></div>
      <div class="pcard-metrics" aria-label="${esc(p.name)}的建筑与行动统计">
        <div title="村庄"><span>${icon('settlement')}村庄</span><strong>${p.settlements}</strong></div>
        <div title="城市"><span>${icon('city')}城市</span><strong>${p.cities}</strong></div>
        <div title="最长连续道路"><span>${icon('road')}道路</span><strong>${p.roadLength ?? p.roads}</strong></div>
        <div title="仅统计主动打出骑士卡后的成功移动；掷出 7 不计入"><span>${icon('knight')}骑士</span><strong>${p.robberMoves ?? 0}</strong></div>
      </div>
      <div class="pcard-inventory"><span title="资源手牌数量">手 ${total}</span><span title="发展卡数量">卡 ${p.devCount}</span>${p.needDiscard ? '<span title="等待弃牌">弃</span>' : ''}</div>
      <div class="pcard-details"><span>已建道路 ${p.roads}</span><span>骑士出牌 ${p.knightsPlayed || 0}</span><span>手牌 ${total}</span><span>${p.needDiscard ? '待弃牌' : `发展卡 ${p.devCount}`}</span></div>
      <div class="score-track"><span style="width:${Math.min(100,p.vp/S.settings.targetVP*100)}%"></span></div>`;
    if (list.children[position] !== card) list.insertBefore(card, list.children[position] || null);
  });
  list.dataset.gameId = gameId;
  list.dataset.active = String(active);
  if (motion) {
    for (const card of list.children) {
      const oldTop = oldTops.get(Number(card.dataset.playerIndex));
      if (oldTop == null) continue;
      const dy = oldTop - card.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) card.animate([
        { transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }
      ], { duration: 580, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    list.querySelector('.pcard.cur')?.animate([
      { boxShadow: '0 0 0 5px color-mix(in srgb,var(--player-color),transparent 80%)' },
      { boxShadow: '0 3px 14px color-mix(in srgb,var(--player-color),transparent 84%)' }
    ], { duration: 850, easing: 'ease-out' });
  }
}
function renderBotProgress() {
  const box = $('#botProgress');
  if (!S || !botProgress || !S.players[botProgress.actor]) { box.hidden = true; box.innerHTML = ''; return; }
  const player = S.players[botProgress.actor];
  const phase = BOT_PHASE_LABELS[botProgress.phase] || BOT_PHASE_LABELS.thinking;
  box.hidden = false;
  box.innerHTML = `<div class="bot-progress-head"><span class="bot-progress-dot"></span><b style="color:${player.color}">${esc(player.name)} · ${botProgress.actor + 1} 号</b><span>${phase}…</span></div>${botProgress.tools.length ? `<div class="thought-tools">${botProgress.tools.map(tool => `<span>已查 ${BOT_TOOL_LABELS[tool]}</span>`).join('')}</div>` : '<small>正在整理公开局势和自己的短期目标</small>'}`;
}
function renderHand() {
  const m = me();
  const total = m ? displayTotal(S.viewer) : 0;
  $('#handTray').innerHTML = m ? `<div class="hand-label"><span class="eyebrow">你的资源</span><b>${total}<small>张手牌</small></b></div>${RES.map(r => { const n = displayOwnRes(r); return `<div class="hand-card res-${r} ${n ? '' : 'empty'}" title="${CN[r]} ${n} 张"><span class="hand-count">${n}</span>${resourceIcon(r)}<span class="hand-card-name">${CN[r]}</span></div>`; }).join('')}<button class="hand-dev" onclick="openCards()" aria-label="查看我的发展卡"><img class="hand-dev-art" src="/assets/ui/dev-card-back.webp" alt="" aria-hidden="true"/><strong>${m.devCount}</strong><span>发展卡</span></button>` : '<span class="waitmsg">你正在观战 · 资源手牌仅对持有者可见</span>';
}
for (const dock of [$('#handTray'), $('#actionbar')]) {
  const items = () => dock.querySelectorAll('.hand-card,.hand-dev,.abtn');
  const reset = () => items().forEach(item => { item.style.removeProperty('--dock-scale'); item.style.removeProperty('--dock-lift'); });
  dock.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion:reduce)').matches) return reset();
    items().forEach(item => {
      const box = item.getBoundingClientRect();
      const proximity = Math.max(0, 1 - Math.abs(e.clientX - box.x - box.width / 2) / 125);
      item.style.setProperty('--dock-scale', String(1 + proximity * .075));
      item.style.setProperty('--dock-lift', `${-proximity * 6}px`);
    });
  });
  dock.addEventListener('pointerleave', reset);
  dock.addEventListener('focusout', reset);
}
$('#mobileInfoBtn').onclick = () => {
  const open = $('#game').classList.toggle('info-open');
  $('#mobileInfoBtn').setAttribute('aria-expanded', String(open));
  $('#mobileInfoBtn').textContent = open ? '收起信息 ×' : '玩家与动态 ↑';
};
function renderStats() {
  const box = $('#diceStats');
  if (box.hidden) return;
  const rolls = Object.values(S.tally || {}).reduce((a, b) => a + b, 0);
  let rows = `<div style="font-size:12px;color:var(--muted);margin-bottom:6px">骰子统计（共 ${rolls} 次 · 白线 = 理论概率）</div>`;
  for (let n = 2; n <= 12; n++) {
    const c = S.tally?.[n] || 0;
    const pct = rolls ? c / rolls * 100 : 0;
    rows += `<div class="srow"><span>${n}${[6, 8].includes(n) ? '🔥' : ''}</span>
      <span class="sbar"><span class="sfill" style="width:${Math.min(100, pct * 5)}%"></span><span class="smark" style="left:${EXP[n] * 5}%"></span></span>
      <span>${pct.toFixed(1)}%</span></div>`;
  }
  box.innerHTML = rows;
}
$('#statsBtn').onclick = () => { $('#diceStats').hidden = !$('#diceStats').hidden; if (!$('#diceStats').hidden && matchMedia('(max-width:900px)').matches && !$('#game').classList.contains('info-open')) $('#mobileInfoBtn').click(); renderStats(); };
$('#helpBtn').onclick = () => openModal(`<h3>❔ 玩法速览</h3>
  <div class="help-grid">
    <div><b>1. 初始摆放</b><p>每人摆 2 个村庄与相连道路，顺序为正序再倒序。第二个村庄会带来相邻资源。</p></div>
    <div><b>2. 每回合</b><p>掷骰子后产出资源，再建造、交易或购买发展卡。点击高亮处建造；手机先预览，再确认位置。双指可缩放棋盘。</p></div>
    <div><b>3. 强盗与交易</b><p>掷出 7 时，手牌超过 7 张的玩家各弃一半；然后移动强盗并抢夺一张牌。港口能降低银行交易比例。</p></div>
    <div><b>4. 胜利点</b><p>村庄 1 分、城市 2 分；最长路至少 5 段和最大骑士团至少 3 张各加 2 分。胜利点发展卡只对持有者显示。</p></div>
  </div><div class="help-cost">🛣️ 木1 砖1 · 🏠 木1 砖1 羊1 麦1 · 🏛️ 麦2 矿3 · 🃏 羊1 麦1 矿1</div>
  <div class="help-grid">
    <div><b>5. 发展卡</b><p>骑士可移动强盗；筑路工免费修两段路；丰收之年取两张资源；垄断之年收取全场一种资源。购入的卡要等下个自己的回合才能打出，每回合至多打一张。</p></div>
    <div><b>6. 港口</b><p>在港口所连接的任一海岸交点建房，即可使用 3:1 或对应资源 2:1 的银行交易比例。</p></div>
  </div><div class="tip">每人至多 15 条路、5 个村庄、4 座城市；本版本每种资源各 29 张。详细规则：<a href="https://game.hullqin.cn/ktd" target="_blank" rel="noopener">原站</a> · <a href="https://www.catan.com/understand-catan/game-rules" target="_blank" rel="noopener">CATAN 官方</a></div>
  <div class="mbtns"><button class="btn primary" onclick="closeModal()">明白了</button></div>`);

function renderActionBar() {
  hideBuildPreview();
  const bar = $('#actionbar'), m = me();
  if (S.phase === 'over') {
    const winner = S.players[S.winner];
    const host = !!currentRoom?.isHost;
    bar.innerHTML = `<span class="waitmsg">本局冠军 <b style="color:${esc(winner.color)}">${esc(winner.name)}</b> · ${winner.vp} 分</span>
      ${hasFinalResult() ? '<button class="btn" id="resultOpenBtn" type="button" onclick="openResultScreen()">查看本局结算</button>' : ''}
      ${host ? '<button class="btn primary" type="button" onclick="send({type:\'restart\'})">再来一局 →</button>' : '<span class="waitmsg">等待房主开始下一局</span>'}`;
    return;
  }
  if (S.phase === 'setup') {
    bar.innerHTML = `<span class="waitmsg">${activePlayer() === S.viewer ? (S.legal.kind === 'settlement' ? '选择高亮交点，安放你的村庄' : '选择相连的高亮道路，开启你的路网') : `等待 ${esc(S.players[activePlayer()].name)} 完成摆放`}<div class="wait-secondary">先放村庄，再放道路 · 正序与倒序各一轮</div></span>`;
    return;
  }
  if (!m) {
    bar.innerHTML = `<span class="waitmsg">正在观战 · ${currentRoom?.mode === 'ai-only' ? 'AI 会自动掷骰、交易与建造' : '等待各位开拓者行动'}<div class="wait-secondary">可查看玩家、骰子统计与岛上动态</div></span>`;
    return;
  }
  const myTurn = !!m && S.viewer === S.current && !S.eventPending;
  const free = S.roadBuildLeft || 0;
  const build = (mode,label,cost) => `<button class="btn abtn build-btn ${pickMode===mode?'active':''}" data-build="${mode}" ${unavailable(actionReason(mode))} onclick="togglePick('${mode}')" aria-pressed="${pickMode===mode}"><span class="action-name">${buildIcon(mode)}${label}</span><span class="cost">${cost}</span></button>`;
  bar.innerHTML = `<span class="phase-step">${myTurn ? '轮到你了' : '等待对手'}<br>${S.rolled ? '交易与建设' : '掷骰与产出'}</span>
    <button class="btn primary abtn rollbtn" ${unavailable(actionReason('roll'))} onclick="act({type:'roll'})"><span class="action-name">${icon('dice')}${S.rolled ? '已掷骰' : '掷骰子'}</span><span class="cost">${S.rolled && S.dice ? S.dice.a + ' + ' + S.dice.b : '开始你的回合'}</span></button>
    ${build('road','道路',free ? '剩余 ' + free + ' 段免费' : '木 1 · 砖 1')}
    ${build('settlement','村庄','木 · 砖 · 羊 · 麦')}
    ${build('city','城市','麦 2 · 矿 3')}
    <button class="btn abtn build-btn" data-build="buyDev" ${unavailable(actionReason('buyDev'))} onclick="act({type:'buyDev'})"><span class="action-name">${buildIcon('buyDev')}发展卡</span><span class="cost">羊 1 · 麦 1 · 矿 1</span></button>
    <button class="btn abtn" ${unavailable(actionReason('trade'))} onclick="openTrade()"><span class="action-name">${icon('trade')}交易</span><span class="cost">玩家 / 银行</span></button>
    <button class="btn abtn end-btn" ${unavailable(actionReason('endTurn'))} onclick="act({type:'endTurn'})"><span class="action-name">结束回合 ${icon('end')}</span><span class="cost">交给下一位</span></button>`;
}
window.togglePick = (mode) => { pendingBuild = null; pickMode = pickMode === mode ? null : mode; render(); };
window.act = act; window.send = send;

/* ---------- 建设成本卡预览 ---------- */
function buildPreviewEl() { return $('#buildCardPreview'); }
function placeBuildPreview(btn) {
  const preview = buildPreviewEl();
  if (!preview || buildPreviewFor !== btn) return;
  const r = btn.getBoundingClientRect(), w = preview.offsetWidth, h = preview.offsetHeight;
  const margin = 10;
  const left = Math.max(margin, Math.min(innerWidth - w - margin, r.left + r.width / 2 - w / 2));
  const bar = btn.closest('#actionbar');
  const anchorTop = bar ? Math.min(r.top, bar.getBoundingClientRect().top) : r.top;
  let top = anchorTop - h - 12;
  if (top < margin) top = Math.min(innerHeight - h - margin, r.bottom + 12);
  preview.style.left = `${Math.round(left)}px`;
  preview.style.top = `${Math.round(Math.max(margin, top))}px`;
}
function showBuildPreview(btn) {
  if (buildPreviewTimer) { clearTimeout(buildPreviewTimer); buildPreviewTimer = 0; }
  const preview = buildPreviewEl(), art = btn && BUILD_ART[btn.dataset.build];
  if (!preview || !art) return;
  const img = preview.querySelector('img');
  if (img.getAttribute('src') !== art.card) {
    img.src = art.card;
    img.alt = art.alt;
  }
  const cost = btn.querySelector('.cost')?.textContent?.trim() || '';
  const hint = btn.dataset.build === 'buyDev' ? '点击购买一张发展卡' : '点击后选择建造位置';
  preview.querySelector('.build-card-note').textContent = cost ? `${cost} · ${hint}` : hint;
  preview.classList.add('is-visible');
  buildPreviewFor = btn;
  placeBuildPreview(btn);
  requestAnimationFrame(() => placeBuildPreview(btn));
  img.onload = () => placeBuildPreview(btn);
}
function hideBuildPreview() {
  if (buildPreviewTimer) { clearTimeout(buildPreviewTimer); buildPreviewTimer = 0; }
  buildPreviewFor = null;
  buildPreviewEl()?.classList.remove('is-visible');
}
function queueBuildPreview(btn) {
  if (buildPreviewFor === btn) return;
  if (buildPreviewTimer) clearTimeout(buildPreviewTimer);
  buildPreviewTimer = setTimeout(() => {
    buildPreviewTimer = 0;
    if (btn.isConnected) showBuildPreview(btn);
  }, 140);
}
(() => {
  const bar = $('#actionbar');
  if (!bar) return;
  for (const art of Object.values(BUILD_ART)) { const img = new Image(); img.src = art.card; }
  bar.addEventListener('pointerover', e => {
    // A mouse pointer event is already an explicit hover intent. Do not also
    // depend on the primary-pointer media query: hybrid/touch-first devices
    // (and emulation that has switched back to desktop) can report hover:none
    // even while a real mouse is attached.
    if (e.pointerType !== 'mouse') return;
    const btn = e.target.closest?.('.build-btn');
    if (!btn || btn.contains(e.relatedTarget)) return;
    queueBuildPreview(btn);
  });
  bar.addEventListener('pointerout', e => {
    const btn = e.target.closest?.('.build-btn');
    if (!btn || btn.contains(e.relatedTarget)) return;
    if (buildPreviewTimer) { clearTimeout(buildPreviewTimer); buildPreviewTimer = 0; }
    if (buildPreviewFor === btn) hideBuildPreview();
  });
  bar.addEventListener('focusin', e => {
    const btn = e.target.closest?.('.build-btn');
    if (btn && btn.matches(':focus-visible')) queueBuildPreview(btn);
  });
  bar.addEventListener('focusout', e => {
    const btn = e.target.closest?.('.build-btn');
    if (btn && buildPreviewFor === btn) hideBuildPreview();
  });
  document.addEventListener('pointerdown', e => {
    const btn = e.target.closest?.('.build-btn');
    if (buildPreviewFor && e.pointerType !== 'mouse') hideBuildPreview();
    if (!btn || e.pointerType === 'mouse') return;
    if (buildPress) { clearTimeout(buildPress.timer); buildPress = null; }
    const press = { btn, x: e.clientX, y: e.clientY, timer: 0, fired: false };
    press.timer = setTimeout(() => {
      if (buildPress !== press || !btn.isConnected) return;
      press.fired = true;
      showBuildPreview(btn);
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch {} }
    }, 480);
    buildPress = press;
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (buildPress && Math.hypot(e.clientX - buildPress.x, e.clientY - buildPress.y) > 10) {
      clearTimeout(buildPress.timer); buildPress = null;
    }
  }, { passive: true });
  document.addEventListener('pointerup', () => {
    if (!buildPress) return;
    clearTimeout(buildPress.timer);
    const press = buildPress; buildPress = null;
    if (!press.fired) return;
    buildLongPress = press;
    setTimeout(() => { if (buildLongPress === press) buildLongPress = null; }, 700);
  }, { passive: true });
  document.addEventListener('pointercancel', () => {
    if (buildPress) { clearTimeout(buildPress.timer); buildPress = null; }
  }, { passive: true });
  document.addEventListener('click', e => {
    if (!buildLongPress) return;
    const press = buildLongPress; buildLongPress = null;
    if (e.target.closest?.('.build-btn') === press.btn) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('.build-btn')) e.preventDefault(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideBuildPreview(); });
  window.addEventListener('resize', hideBuildPreview);
})();

function renderHint() {
  const h = $('#hint');
  if (S.phase === 'setup') h.textContent = activePlayer() === S.viewer ? (S.legal.kind === 'settlement' ? '选择一个交点 · 村庄之间至少隔一条边' : '选择与新村庄相连的一条路') : `等待 ${S.players[activePlayer()].name} 摆放`;
  else if (me()?.needDiscard) h.textContent = '请点选要弃掉的资源卡';
  else if (S.discardCount) {
    const waiting=S.players.filter(p=>p.needDiscard);
    h.textContent=waiting.length<=2 ? `等待 ${waiting.map(p=>p.name).join('、')} 弃牌` : `等待 ${waiting.length} 位玩家弃牌`;
  }
  else if (S.robberPending) h.textContent = S.viewer === S.current ? '选择另一块地形，移动强盗' : '等待对手移动强盗';
  else if (S.stealPending) h.textContent = '等待选择抢牌目标';
  else if (S.roadBuildLeft) h.textContent = S.viewer === S.current ? `筑路工 · 还可免费修建 ${S.roadBuildLeft} 段道路` : '对手正在修建免费道路';
  else if (pickMode) h.textContent = `${{road:'选择高亮路段',settlement:'选择高亮交点',city:'选择你的村庄'}[pickMode]} · 再按一次操作按钮可取消`;
  else if (S.phase === 'over') h.textContent = '本局已结束';
  else if (S.viewer === S.current) h.textContent = S.rolled ? '选择下方操作，或直接点击棋盘高亮处' : '掷骰开始回合，也可以先打出发展卡';
  else h.textContent = `等待 ${S.players[S.current].name} 行动`;
  if(S.phase==='setup' && activePlayer()===S.viewer && S.map.hexes.length>37 && innerWidth<=620) h.textContent+=' · 可双指放大';
}
document.addEventListener('keydown', e => {
  if (resultOpen) { handleResultKeydown(e); return; }
  if (e.key === 'Escape') { if (!['discard','steal'].includes(modalKind)) closeModal(); pendingBuild = null; pickMode = null; if (S) render(); }
  if (e.key === 'Tab' && !$('#modal').hidden) {
    const nodes = [...$('#modalCard').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]')];
    const first = nodes[0], last = nodes.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#modalCard'))) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
});

const bundlePlain = bundle => RES.filter(r => bundle?.[r]).map(r => `${CN[r]} ${bundle[r]} 张`).join('、');
const offerSignature = o => `${S.id}|${o.from}|${RES.map(r => o.give?.[r] || 0).join(',')}|${RES.map(r => o.want?.[r] || 0).join(',')}`;
function offerRowsHTML(bundle) {
  const rows = RES.filter(r => (bundle?.[r] || 0) > 0);
  return rows.map(r => `<span class="tp-res-row">${resourceIcon(r)}<span class="tp-res-name">${CN[r]}</span><span class="tp-res-count">×${bundle[r]}</span></span>`).join('');
}
function offerAvailableHTML(player) {
  const res = player?.res || {};
  return RES.map(r => {
    const count = res[r] || 0;
    return `<span class="tp-avail-item res-${r}${count === 0 ? ' is-empty' : ''}" title="${CN[r]}：${count} 张" aria-label="${CN[r]} ${count} 张">${resourceIcon(r)}<span class="tp-avail-count">${count}</span></span>`;
  }).join('');
}
function offerResponseHTML(o, view) {
  if (view === 'incoming') return '';
  const players = i => S.players[i];
  const chip = (i, kind, label) => {
    const p = players(i);
    if (!p) return '';
    return `<span class="tp-respond is-${kind}"><i style="background:${esc(p.color)}"></i>${esc(p.name)}<small>${label}</small></span>`;
  };
  const chips = [];
  if (view === 'outgoing') {
    for (const i of o.targets || []) chips.push(chip(i, 'waiting', '等待'));
    for (const i of o.rejected || []) chips.push(chip(i, 'rejected', '已拒绝'));
  } else {
    if (o.acceptedBy != null) chips.push(chip(o.acceptedBy, 'accepted', '已接受'));
    for (const i of o.rejected || []) if (i !== o.acceptedBy) chips.push(chip(i, 'rejected', '已拒绝'));
    for (const i of o.targets || []) chips.push(chip(i, 'waiting', '未回应'));
  }
  if (!chips.length) return '';
  return `<div class="tp-responses" aria-label="回应情况"><span class="tp-responses-label">回应情况</span>${chips.join('')}</div>`;
}
function hideOfferDialog() {
  const dlg = $('#offerDialog');
  if (!dlg) return;
  if (!dlg.hidden) dlg.hidden = true;
  offerDialogRenderKey = '';
}
function renderOfferDialog(o, view) {
  const dlg = $('#offerDialog'), card = $('#offerDialogCard');
  if (!dlg || !card) return;
  const fromViewer = o.from === S.viewer;
  const receive = fromViewer ? o.want : o.give;
  const pay = fromViewer ? o.give : o.want;
  const acceptReason = view === 'incoming' ? (S.eventPending ? '请先完成弃牌、移动强盗或抢牌' : resourceShortage(o.want)) : '';
  const rejectReason = '';
  const viewKey = [view, offerSignature(o), o.acceptedBy ?? '', (o.rejected || []).join(','), (o.targets || []).join(','), S.viewer,
    RES.map(r => me()?.res?.[r] ?? 0).join(','), S.eventPending, S.current, S.phase].join('|');
  const wasHidden = dlg.hidden;
  if (viewKey !== offerDialogRenderKey) {
    const title = view === 'incoming' ? '收到交易提案' : view === 'outgoing' ? '等待交易回复' : view === 'accepted' ? '交易已成交' : '交易未达成';
    let subtitle;
    if (view === 'incoming') {
      subtitle = `${o.fromName} 向你发起资源交易`;
    } else if (view === 'outgoing') {
      subtitle = '你向其他玩家发起资源交易';
    } else if (view === 'accepted') {
      const acceptor = S.players[o.acceptedBy];
      subtitle = o.acceptedBy === S.viewer ? `你接受了 ${o.fromName} 的交易` : `${acceptor?.name || '对方'} 接受了交易`;
    } else {
      subtitle = '所有受邀玩家均已拒绝';
    }
    const leftRows = RES.filter(r => (receive?.[r] || 0) > 0).length;
    const rightRows = RES.filter(r => (pay?.[r] || 0) > 0).length;
    const art = view === 'incoming' ? '/assets/ui/trade-proposal-incoming.webp' : '/assets/ui/trade-proposal.webp';
    const actions = view === 'incoming'
      ? `<button type="button" class="tp-action tp-reject" aria-label="拒绝交易" ${unavailable(rejectReason)} onclick="act({type:'rejectOffer'})"></button>
         <button type="button" class="tp-action tp-accept" aria-label="接受交易" ${unavailable(acceptReason)} onclick="act({type:'acceptOffer'})"></button>`
      : view === 'outgoing'
      ? `<div class="tp-own-actions"><button type="button" class="tp-own-btn" onclick="dismissOfferDialog()">收起</button><button type="button" class="tp-own-btn danger" onclick="act({type:'cancelOffer'})">取消提案</button></div>`
      : `<div class="tp-own-actions single"><button type="button" class="tp-own-btn primary" onclick="dismissOfferDialog()">关闭</button></div>`;
    card.innerHTML = `<div class="tp-frame">
        <img class="tp-art" src="${art}" alt="" draggable="false">
        <h2 class="sr-only" id="offerDialogTitle">${esc(title)}</h2>
        <p class="sr-only">${esc(subtitle)}：你将获得 ${esc(bundlePlain(receive))}，你需要支付 ${esc(bundlePlain(pay))}。</p>
        <button type="button" class="tp-close" aria-label="收起交易提案" onclick="dismissOfferDialog()"></button>
        <div class="tp-name" style="--offer-color:${esc(o.fromColor)}" title="${esc(o.fromName)}">${esc(o.fromName)}</div>
        ${view === 'incoming' ? '' : `<div class="tp-title"><span>${esc(title)}</span></div>`}
        <div class="tp-subtitle"><span>${esc(subtitle)}</span></div>
        <div class="tp-res tp-res-left" data-rows="${leftRows}">${offerRowsHTML(receive)}</div>
        <div class="tp-res tp-res-right" data-rows="${rightRows}">${offerRowsHTML(pay)}</div>
        <div class="tp-avail" role="group" aria-label="当前玩家可用资源">${offerAvailableHTML(me())}</div>
        ${actions}
      </div>${offerResponseHTML(o, view)}`;
    offerDialogRenderKey = viewKey;
  }
  dlg.hidden = false;
  if (wasHidden && $('#modal').hidden && !document.hidden) {
    requestAnimationFrame(() => { if (!dlg.hidden) card.focus({ preventScroll: true }); });
  }
}
window.dismissOfferDialog = () => {
  if (S?.offer) offerDialogDismissedKey = offerSignature(S.offer);
  else if (S?.lastOffer) offerOutcomeDismissedAt = S.lastOffer.at;
  render();
};
window.reopenOfferDialog = () => { offerDialogDismissedKey = ''; render(); };
$('#offerDialog')?.addEventListener('click', e => { if (e.target.id === 'offerDialog') window.dismissOfferDialog(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const dlg = $('#offerDialog');
  if (!dlg || dlg.hidden || !$('#modal').hidden) return;
  window.dismissOfferDialog();
}, true);
function renderOfferBar() {
  const bar = $('#offerBar'), o = S.offer, last = S.lastOffer;
  if (o) {
    const isOfferor = o.from === S.viewer;
    const isTarget = S.viewer >= 0 && o.targets?.includes(S.viewer);
    if (!isOfferor && !isTarget) { bar.hidden = true; bar.innerHTML = ''; hideOfferDialog(); return; }
    offerActiveKey = offerSignature(o);
    if (offerDialogDismissedKey === offerSignature(o)) {
      bar.hidden = false;
      bar.innerHTML = isOfferor
        ? `<span>📜 你的交易提案 · 等待 ${o.targets?.length || 0} 人回复</span><button class="btn tiny primary" onclick="reopenOfferDialog()">查看提案</button><button class="btn tiny" onclick="act({type:'cancelOffer'})">取消</button>`
        : `<span>📜 ${esc(o.fromName)} 的交易提案 · 你获得 ${bundleLabel(o.give)} · 你付出 ${bundleLabel(o.want)}</span><button class="btn tiny primary" onclick="reopenOfferDialog()">查看提案</button>`;
      hideOfferDialog();
    } else {
      bar.hidden = true; bar.innerHTML = '';
      renderOfferDialog(o, isOfferor ? 'outgoing' : 'incoming');
    }
    return;
  }
  offerDialogDismissedKey = '';
  if (last && last.at !== offerOutcomeDismissedAt && offerActiveKey === offerSignature(last)
    && (last.from === S.viewer || last.acceptedBy === S.viewer)) {
    bar.hidden = true; bar.innerHTML = '';
    renderOfferDialog(last, last.acceptedBy == null ? 'rejected' : 'accepted');
    return;
  }
  if (last && offerActiveKey === offerSignature(last) && last.at === offerOutcomeDismissedAt) offerActiveKey = '';
  bar.hidden = true; bar.innerHTML = '';
  hideOfferDialog();
}

/* ---------- 弹窗 ---------- */
let modalFocus = null, devPress = null;
function clearDevPress() {
  if (!devPress) return;
  clearTimeout(devPress.timer);
  devPress = null;
}
function closeDevCardTips(except = null) {
  for (const card of document.querySelectorAll('.dev-card.is-explaining')) {
    if (card !== except) card.classList.remove('is-explaining');
  }
}
function closeModal() { clearDevPress(); closeDevCardTips(); modalKind = null; $('#modal').hidden = true; if (modalFocus?.isConnected) modalFocus.focus(); }
function openModal(html, kind = 'x') { clearDevPress(); closeDevCardTips(); if ($('#modal').hidden) modalFocus = document.activeElement; modalKind = kind; $('#modalCard').innerHTML = html; $('#modal').hidden = false; $('#modalCard').focus({preventScroll:true}); renderTurnTimer(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && modalKind !== 'discard') closeModal(); });
document.addEventListener('pointerdown', e => {
  clearDevPress();
  const art = e.target.closest?.('.dev-card-art');
  if (!art) { closeDevCardTips(); return; }
  if (e.pointerType === 'mouse') return;
  const card = art.closest('.dev-card');
  if (!card) return;
  closeDevCardTips(card);
  devPress = { art, card, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
    devPress = null;
    if (!art.isConnected || !card.isConnected) return;
    const open = !card.classList.contains('is-explaining');
    closeDevCardTips(card);
    card.classList.toggle('is-explaining', open);
    if (open && navigator.vibrate) { try { navigator.vibrate(8); } catch {} }
  }, 520) };
}, { passive: true });
document.addEventListener('pointermove', e => {
  if (!devPress) return;
  if (Math.hypot(e.clientX - devPress.x, e.clientY - devPress.y) > 10) clearDevPress();
}, { passive: true });
document.addEventListener('pointerup', clearDevPress, { passive: true });
document.addEventListener('pointercancel', clearDevPress, { passive: true });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.dev-card-art')) e.preventDefault(); });
// Keep mouse hover explanations working on hybrid/touch-first devices where the
// primary-pointer media query reports hover:none even though a mouse is active.
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const art = e.target.closest?.('.dev-card-art');
  const card = art?.closest('.dev-card');
  if (!card) return;
  closeDevCardTips(card);
  card.classList.add('is-explaining');
});
document.addEventListener('pointerout', e => {
  if (e.pointerType !== 'mouse') return;
  const card = e.target.closest?.('.dev-card');
  if (!card || card.contains(e.relatedTarget)) return;
  if (!card.querySelector('.dev-card-art')?.matches(':focus-visible')) card.classList.remove('is-explaining');
});

window.openCards = () => {
  if (!S.cards || !me()) return;
  const c = S.cards, fresh = c.fresh || [];
  const turn = S.viewer === S.current && S.phase === 'play';
  const types = {knight:['骑士','移动强盗，并从相邻玩家处抢一张资源。',"act({type:'playKnight'});closeModal()"],road:['筑路工','免费修建两段道路，不需要消耗资源。',"act({type:'playRoad'});closeModal()"],year:['丰收之年','从银行选择两张资源，可以选同一种。','openYear()'],mono:['垄断之年','选一种资源，收取其他所有玩家手中的该资源。','openMono()']};
  const rows = Object.entries(types).filter(([t])=>c[t]>0).map(([t,[label,desc,action]])=> {
    const ready = c[t] - fresh.filter(x=>x===t).length;
    const reason = !turn ? '等待自己的回合' : S.eventPending || S.roadBuildLeft ? '先完成当前事件' : S.devPlayed ? '本回合已使用发展卡' : !ready ? '新购入 · 下回合可用' : t==='road' && !S.legal?.canPlayRoad ? '暂无可修建的道路' : '';
    const status = reason || '可用 '+ready+' 张';
    return `<div class="dev-card dev-${t}${reason?' is-unavailable':''}" data-dev="${t}"><button type="button" class="dev-card-art" aria-label="${label}发展卡：${desc} ${status}"><img src="/assets/ui/dev-${t}.webp" alt="${label}发展卡" draggable="false"/><span class="dev-count" title="持有 ${c[t]} 张">×${c[t]}</span><span class="dev-info-hint" aria-hidden="true"><span class="for-hover">ⓘ 悬停查看说明</span><span class="for-touch">ⓘ 长按查看说明</span></span><span class="dev-tooltip" role="tooltip"><strong>${label}</strong><span>${desc}</span><small>${status}</small></span></button><button class="btn ${reason?'':'primary'}" ${unavailable(reason)} onclick="${action}">${reason?'暂不可用':'打出这张卡'}</button></div>`;
  });
  openModal(`<div class="dev-modal-head"><div><span class="eyebrow">YOUR DEVELOPMENT</span><h3>每张卡，都是新的可能</h3><p class="tip">每回合可打一张行动发展卡，新购入的卡要等下回合。</p></div><div class="dev-deck" aria-hidden="true"><img class="dev-deck-art dev-deck-under" src="/assets/ui/dev-card-back.webp" alt=""/><img class="dev-deck-art" src="/assets/ui/dev-card-back.webp" alt=""/></div></div><div class="dev-grid">${rows.join('')}</div>${!rows.length ? '<div class="empty-state dev-empty">还没有行动发展卡。<br>用羊毛、小麦、矿石各一张购买。</div>' : ''}<div class="dev-vp"><img class="dev-vp-art" src="/assets/ui/dev-vp.webp" alt="" aria-hidden="true"/><span><b>胜利点卡 · ${me().dev.vp} 张</b><small>已自动计入自己的分数</small></span></div><div class="mbtns"><button class="btn" onclick="closeModal()">返回棋盘</button></div>`, 'cards');
};
window.openYear = () => {
  openModal(`<h3>🌻 丰收之年 — 从银行领 2 张资源</h3>
    <div class="mrow">${RES.map(r => `<button class="btn year-choice" data-res="${r}" onclick="yearPick('${r}')">${resourceIcon(r)} ${CN[r]} <small>剩 ${S.bank?.[r] ?? 0}</small></button>`).join('')}</div>
    <div class="mrow">已选: <b id="yearSel">无</b><button class="text-btn" onclick="openYear()">重新选择</button></div>
    <div class="mbtns"><button class="btn" onclick="closeModal()">取消</button>
    <button id="yearConfirm" class="btn primary" onclick="yearOk()" ${unavailable("请选择 2 张资源")}>确认</button></div>`);
  window._year = [];
  window.yearPick = (r) => {
    if (window._year.length >= 2 || window._year.filter(x => x === r).length >= (S.bank?.[r] || 0)) return;
    window._year.push(r);
    $('#yearSel').innerHTML = window._year.map(x => resourceIcon(x) + CN[x]).join(' + ');
    setUnavailable($('#yearConfirm'), window._year.length !== 2 ? '请选择 2 张资源' : '');
    document.querySelectorAll('.year-choice').forEach(b => { setUnavailable(b, window._year.length >= 2 ? '已选满 2 张，请重新选择后再修改' : window._year.filter(x => x === b.dataset.res).length >= (S.bank?.[b.dataset.res] || 0) ? '银行的这类资源已选完' : ''); });
  };
  document.querySelectorAll('.year-choice').forEach(b => { setUnavailable(b, !S.bank?.[b.dataset.res] ? '银行已没有这类资源' : ''); });
  window.yearOk = () => { if (window._year.length !== 2) return toast('请选择 2 张资源'); act({ type: 'playYear', r1: window._year[0], r2: window._year[1] }); closeModal(); };
};
window.openMono = () => {
  openModal(`<h3>🏦 垄断之年 — 选一种资源，全场交给你</h3>
    <div class="mrow">${RES.map(r => `<button class="btn" onclick="act({type:'playMono',res:'${r}'});closeModal()">${resourceIcon(r)} ${CN[r]}</button>`).join('')}</div>
    <div class="mbtns"><button class="btn" onclick="closeModal()">取消</button></div>`);
};

window.openTrade = () => {
  const m = me(); if (!m) return toast('观战时不能发起交易');
  const r = m.res || {};
  const rate = (g) => me().ports?.[g] || 4;
  const bundleInputs = (prefix, max) => RES.map(res => `<div class="trade-res-row"><span class="trade-res-label">${resourceIcon(res)}<span>${CN[res]}<small id="${prefix}_state_${res}"></small></span></span><div class="stepper"><button type="button" aria-label="减少${CN[res]}" onclick="tradeStep('${prefix}_${res}',-1)">−</button><input aria-label="${prefix==='give'?'给出':'想要'}${CN[res]}数量" id="${prefix}_${res}" type="number" min="0" max="${max(res)}" value="0" readonly tabindex="-1"><button type="button" aria-label="增加${CN[res]}" onclick="tradeStep('${prefix}_${res}',1)">＋</button></div></div>`).join('');
  const targetInputs = S.players.map((p, i) => i === S.viewer ? '' : `<label class="trade-person"><input type="checkbox" class="trade-target" value="${i}" checked><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</label>`).join('');
  openModal(`<div id="tradeTimer" class="turn-timer turn-timer--trade" data-turn-timer role="timer" aria-live="off" hidden></div><div class="trade-scroll"><span class="eyebrow">A FAIR EXCHANGE</span><h3>让每一张资源，物尽其用</h3>
    <div class="trade-inventory" aria-label="我的资源与银行库存">${RES.map(res => `<div class="res-${res}">${resourceIcon(res)}<span>${CN[res]}</span><strong id="stock_${res}"></strong><small id="bank_stock_${res}"></small></div>`).join('')}</div>
    <div class="trade-title">银行交易 <span>有港口时自动采用最优比例</span></div>
    <div class="mrow">出 <select id="bg"></select><b id="bn">4</b> 张 → 得 1 张 <select id="bw"></select>
    <button id="bankConfirm" class="btn tiny primary" onclick="bankGo()">成交</button></div><p id="bankPreview" class="trade-preview" aria-live="polite"></p>
    <div class="trade-title">玩家交易 <span>可组合多种资源</span></div>
    <div class="trade-grid"><div><b>我给出</b>${bundleInputs('give', res => r[res] || 0)}</div><div><b>我想要</b>${bundleInputs('want', () => BANK_SIZE)}</div></div>
    <p id="tradePreview" class="trade-preview" aria-live="polite"></p><div class="trade-title">发送给</div><div class="trade-targets">${targetInputs}</div></div>
    <div class="trade-actions"><button class="btn" onclick="closeModal()">关闭</button><button id="offerConfirm" class="btn primary" onclick="offerGo()">发出提案</button></div>`, 'trade');
  $('#bg').innerHTML = RES.map(x => `<option value="${x}">${CN[x]}（持有${r[x]}）</option>`).join('');
  $('#bw').innerHTML = RES.map(x => `<option value="${x}">${CN[x]}（银行${S.bank?.[x] ?? BANK_SIZE}）</option>`).join('');
  $('#bw').value = 'brick';
  const readBundle = prefix => Object.fromEntries(RES.map(res => [res, +$('#' + prefix + '_' + res).value]));
  const validBundle = b => RES.every(res => Number.isInteger(b[res]) && b[res] >= 0 && b[res] <= BANK_SIZE);
  const countBundle = b => RES.reduce((n, res) => n + b[res], 0);
  window.tradeStep = (id, delta) => { const input = $('#' + id); const next = +input.value + delta; if (next < 0) return toast('数量已经为 0'); if (next > +input.max) return toast(id.startsWith('give') ? '持有的这类资源已全部选中' : `每种资源最多 ${BANK_SIZE} 张`); input.value = next; updateTrade(); };
  const updateTrade = window.refreshTrade = () => {
    const r = me().res;
    const give = readBundle('give'), want = readBundle('want');
    RES.forEach(res => {
      $('#give_' + res).max = r[res];
      $('#stock_' + res).textContent = `持有 ${r[res]}`;
      $('#bank_stock_' + res).textContent = `银行 ${S.bank?.[res] ?? 0}`;
      $('#give_state_' + res).textContent = `选 ${give[res]} · 剩 ${Math.max(0,r[res] - give[res])}`;
      $('#want_state_' + res).textContent = `成交后 ${r[res] - give[res] + want[res]} 张`;
      $('#give_state_' + res).classList.toggle('shortage', give[res] > r[res]);
      $('#bg').querySelector(`[value="${res}"]`).textContent = `${CN[res]}（持有 ${r[res]}）`;
      $('#bw').querySelector(`[value="${res}"]`).textContent = `${CN[res]}（银行 ${S.bank?.[res] ?? 0}）`;
    });
    $('#bn').textContent = rate($('#bg').value);
    const bankGive = $('#bg').value, bankWant = $('#bw').value;
    $('#bankPreview').textContent = bankGive === bankWant ? '请选择两种不同的资源' : `成交后：${CN[bankGive]}剩 ${Math.max(0,r[bankGive] - rate(bankGive))} 张，${CN[bankWant]}共 ${r[bankWant] + 1} 张 · 银行${CN[bankWant]}余 ${Math.max(0,(S.bank?.[bankWant] || 0) - 1)} 张`;
    $('#tradePreview').textContent = `本次给出 ${countBundle(give)} 张，换回 ${countBundle(want)} 张 · 对方各类手牌保密，以实际回复为准`;
    setUnavailable($('#bankConfirm'), actionReason('trade') || (bankGive === bankWant ? '请选择两种不同的资源' : r[bankGive] < rate(bankGive) ? `资源不足：需要 ${rate(bankGive)} 张${CN[bankGive]}，当前只有 ${r[bankGive]} 张` : !S.bank?.[bankWant] ? `银行已没有${CN[bankWant]}` : ''));
    setUnavailable($('#offerConfirm'), actionReason('trade') || (S.offer ? '请先等待或取消当前交易提案' : !validBundle(give) || !validBundle(want) ? '请选择有效的资源数量' : !countBundle(give) ? '请先选择要给出的资源' : !countBundle(want) ? '请先选择想要的资源' : RES.every(res => give[res] === want[res]) ? '给出和想要的资源不能完全相同' : resourceShortage(give) || (!document.querySelector('.trade-target:checked') ? '请至少选择一位交易对象' : '')));
  };
  ['#bg', '#bw'].forEach(id => $(id).addEventListener('input', updateTrade));
  document.querySelectorAll('.trade-grid input, .trade-target').forEach(input => input.addEventListener('input', updateTrade));
  updateTrade();
  window.bankGo = () => { if ($('#bankConfirm').getAttribute('aria-disabled') === 'true') return toast($('#bankConfirm').dataset.disabledReason); act({ type: 'bankTrade', give: $('#bg').value, want: $('#bw').value }); closeModal(); };
  window.offerGo = () => {
    if ($('#offerConfirm').getAttribute('aria-disabled') === 'true') return toast($('#offerConfirm').dataset.disabledReason);
    const targets = [...document.querySelectorAll('.trade-target:checked')].map(x => +x.value);
    act({ type: 'offerTrade', give: readBundle('give'), want: readBundle('want'), targets }); closeModal();
  };
};

/* ---------- 本局结算排行榜 ---------- */
const RESULT_TROPHY_SVG = `
  <svg class="result-trophy" viewBox="0 0 80 88" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="rtGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff3b5"/><stop offset=".28" stop-color="#eabf61"/>
        <stop offset=".58" stop-color="#bc822e"/><stop offset=".82" stop-color="#e0aa4a"/>
        <stop offset="1" stop-color="#875019"/>
      </linearGradient>
      <linearGradient id="rtBowl" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#7d4812"/><stop offset=".2" stop-color="#cb9230"/>
        <stop offset=".45" stop-color="#ffe79c"/><stop offset=".63" stop-color="#efc165"/>
        <stop offset=".82" stop-color="#b57622"/><stop offset="1" stop-color="#69390d"/>
      </linearGradient>
      <linearGradient id="rtLid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff5c3"/><stop offset=".55" stop-color="#e5b652"/>
        <stop offset="1" stop-color="#aa7024"/>
      </linearGradient>
      <linearGradient id="rtPedestal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#98602d"/><stop offset="1" stop-color="#46210d"/>
      </linearGradient>
    </defs>
    <g stroke="#4b270c" stroke-linejoin="round" stroke-linecap="round">
      <g fill="none">
        <path d="M26 29C14 27 7 35 10 47c3 12 14 14 24 8" stroke-width="6.4"/>
        <path d="M54 29c12-2 19 6 16 18-3 12-14 14-24 8" stroke-width="6.4"/>
        <path d="M26 29C14 27 7 35 10 47c3 12 14 14 24 8" stroke="url(#rtGold)" stroke-width="4.2"/>
        <path d="M54 29c12-2 19 6 16 18-3 12-14 14-24 8" stroke="url(#rtGold)" stroke-width="4.2"/>
      </g>
      <path d="M20 25c1 17 8 28 20 36 12-8 19-19 20-36Z" fill="url(#rtBowl)" stroke-width="1.6"/>
      <ellipse cx="40" cy="25" rx="20" ry="5.6" fill="url(#rtGold)" stroke-width="1.8"/>
      <ellipse cx="40" cy="22.8" rx="16.1" ry="2.9" fill="url(#rtLid)" stroke="none"/>
      <g fill="none" stroke="#895319" stroke-width="1.15" opacity=".85" stroke-linecap="round">
        <path d="M31 37c3 8 15 8 18 0"/>
        <path d="M32.5 41.5c2 5 13 5 15 0"/>
        <path d="M35 45.2l2.5-2 2.5 2-2.5 2.1ZM41.5 45.2l2.5-2 2.5 2-2.5 2.1Z" fill="#a66d24" stroke="none"/>
      </g>
      <ellipse cx="40" cy="62" rx="7" ry="2.3" fill="url(#rtGold)" stroke-width="1.3"/>
      <path d="M36.5 61.5h7L42 67h-4Z" fill="url(#rtGold)" stroke-width="1.4"/>
      <path d="M37.5 67h5l3 4.5h-11Z" fill="url(#rtGold)" stroke-width="1.4"/>
      <rect x="25" y="71" width="30" height="4.5" rx="2" fill="url(#rtGold)" stroke-width="1.3"/>
      <path d="M23.5 75.5h33L62 82.5H18Z" fill="url(#rtPedestal)" stroke-width="1.5"/>
      <rect x="30" y="77" width="20" height="4.6" rx="1.2" fill="url(#rtGold)" stroke="none"/>
      <path d="M34 79.2h12" stroke="#8d581d" stroke-width=".8" fill="none"/>
      <rect x="17.5" y="82" width="45" height="4.4" rx="2.2" fill="url(#rtGold)" stroke-width="1.4"/>
      <path d="M26 31c3 11 8 19 14 25" fill="none" stroke="#fff0b0" stroke-width="1.1" opacity=".68"/>
    </g>
  </svg>`;

function hasFinalResult() {
  const result = S?.result;
  return !!result && S.phase === 'over' && S.winner != null
    && Array.isArray(result.ranking) && result.ranking.length === S.players.length
    && result.ranking[0]?.player === S.winner;
}

function resultDuration(start, end) {
  const seconds = Math.max(0, Math.floor(((end ?? start) - start) / 1000));
  return `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function resultRankCounts(ranking) {
  return ranking.reduce((counts, entry) => counts.set(entry.rank, (counts.get(entry.rank) || 0) + 1), new Map());
}

function resultRankMarkup(entry, tied) {
  const tag = entry.rank === 1 ? '冠军' : tied ? '并列' : '';
  return `<span class="result-rank"><span class="result-rank-no">${String(entry.rank).padStart(2, '0')}</span><span class="result-rank-tag">${tag}</span></span>`;
}

function renderResultBreakdown(entry) {
  const parts = [['建筑', entry.breakdown.buildings], ['最长路', entry.breakdown.longestRoad], ['最大骑士团', entry.breakdown.largestArmy], ['胜利点卡', entry.breakdown.victoryPointCards]];
  return `<span class="result-formula" title="建筑 = 城市×2 + 村庄；最长路、最大骑士团各 +2；胜利点卡每张 +1">${parts.map(([label, value], index) => `${index ? '<span class="result-plus" aria-hidden="true">+</span>' : ''}<span class="result-formula-item">${label} <b>${value}</b></span>`).join('')}</span>`;
}

function renderResultRanking() {
  if (!hasFinalResult()) return;
  const ranking = S.result.ranking;
  const counts = resultRankCounts(ranking);
  $('#resultRanking').innerHTML = ranking.map(entry => {
    const p = S.players[entry.player];
    if (!p) return '';
    const me = S.viewer === entry.player;
    const winner = entry.player === S.winner;
    const tied = (counts.get(entry.rank) || 0) > 1;
    const classes = ['result-row', winner ? 'is-champion' : '', me ? 'is-me' : ''].filter(Boolean).join(' ');
    const bot = p.kind === 'bot' ? `<span class="result-ai">AI</span>${difficultyBadge(p)}` : '';
    const stats = [
      ['城市', entry.stats.cities, '座'], ['村庄', entry.stats.settlements, '座'], ['道路', entry.stats.roads, '条'],
      ['最长道路', entry.stats.longestRoadLength, '段'], ['已出骑士', entry.stats.knightsPlayed, '张'], ['强盗行动', entry.stats.robberMoves, '次'],
    ];
    return `<article class="${classes}" data-result-player="${entry.player}" style="--player-color:${esc(p.color)}">
      <button type="button" class="result-row-toggle" aria-expanded="false" aria-controls="resultDetail${entry.player}" onclick="toggleResultRow(${entry.player})">
        ${resultRankMarkup(entry, tied)}
        <span class="result-who"><span class="result-player-dot" aria-hidden="true"></span><span class="result-name">${esc(p.name)}</span>${me ? '<span class="you-tag">你</span>' : ''}${bot}</span>
        ${renderResultBreakdown(entry)}
        <span class="result-total"><span class="result-eq" aria-hidden="true">=</span><b>${entry.vp}</b><small>分</small></span>
        <span class="result-chevron" aria-hidden="true"></span>
      </button>
      <div class="result-detail" id="resultDetail${entry.player}" hidden>
        <div class="result-detail-grid">${stats.map(([label, value, unit]) => `<div class="result-stat"><span>${label}</span><strong>${value}</strong><small>${unit}</small></div>`).join('')}</div>
      </div>
    </article>`;
  }).join('');
  syncResultExpansion();
}

function renderResultMeta() {
  if (!hasFinalResult()) return;
  $('#resultMeta').textContent = `${MAP_NAMES[S.settings.mapSize] || '自定义地图'} · ${S.players.length} 位玩家 · ${resultDuration(S.startedAt, S.endedAt)} · 共 ${S.turn} 回合`;
}

function renderResultHero() {
  if (!hasFinalResult()) return;
  const ranking = S.result.ranking;
  const winnerEntry = ranking.find(entry => entry.player === S.winner) || ranking[0];
  const w = S.players[winnerEntry.player];
  $('#resultHero').innerHTML = `
    <div class="result-crest" aria-hidden="true">${RESULT_TROPHY_SVG}</div>
    <div class="result-champion${w.name.length > 6 ? ' is-long' : ''}">
      <span class="result-champion-label">本局冠军</span>
      <strong id="resultChampion" class="result-champion-name" title="${esc(w.name)}">${esc(w.name)}</strong>
      <span class="result-champion-score"><strong>${winnerEntry.vp}</strong><small>/ ${S.settings.targetVP} 分</small></span>
    </div>`;
}

function renderResultPersonal() {
  if (!hasFinalResult()) return;
  const ranking = S.result.ranking;
  const counts = resultRankCounts(ranking);
  const mine = S.viewer >= 0 ? ranking.find(entry => entry.player === S.viewer) : null;
  if (mine) {
    const rankLabel = mine.rank === 1 ? '冠军' : counts.get(mine.rank) > 1 ? `并列第 ${mine.rank} 名` : `第 ${mine.rank} 名`;
    $('#resultPersonal').innerHTML = `<span class="result-personal-label">你的成绩</span><strong class="result-personal-value">${rankLabel} · ${mine.vp} 分</strong><span class="result-personal-note">本局目标 ${S.settings.targetVP} 分</span>`;
  } else {
    $('#resultPersonal').innerHTML = `<span class="result-personal-label">观战席</span><strong class="result-personal-value">观战中</strong><span class="result-personal-note">本局共 ${S.players.length} 位玩家</span>`;
  }
}

function renderResultActions() {
  const host = !!currentRoom?.isHost;
  const pending = resultRestartPending;
  const hostAction = host
    ? `<button type="button" class="btn primary" id="resultRestart" ${unavailable(pending ? '正在开始下一局，请稍候' : '')} onclick="restartFromResult()">${pending ? '正在开始…' : '再来一局 →'}</button>`
    : '<span class="result-wait">等待房主开始下一局</span>';
  $('#resultActions').innerHTML = `
    <button type="button" class="btn" id="resultViewBoard" onclick="closeResultScreen()">查看棋盘</button>
    ${hostAction}`;
}

function renderResultContent() {
  if (!hasFinalResult()) return;
  renderResultMeta();
  renderResultHero();
  renderResultPersonal();
  renderResultRanking();
  renderResultActions();
}

function renderResultScreen() {
  if (!hasFinalResult()) {
    if (resultOpen) hideResultScreen(false);
    if (!S || S.winner == null) resultShownGameId = null;
    return;
  }
  if (resultShownGameId !== S.id) {
    resultShownGameId = S.id;
    resultRestartPending = false;
    resultExpandedPlayer = null;
    openResultScreen();
    return;
  }
  if (resultOpen) renderResultContent();
}

function openResultScreen() {
  if (!hasFinalResult() || resultOpen) return;
  if (!$('#modal').hidden) closeModal();
  resultOpen = true;
  resultExpandedPlayer = null;
  renderResultContent();
  $('#result').classList.add('is-open');
  $('#result').hidden = false;
  $('#game').inert = true;
  requestAnimationFrame(() => { if (resultOpen) $('#resultSheet').focus({ preventScroll: true }); });
}

function hideResultScreen(restoreFocus = true) {
  const wasOpen = resultOpen;
  resultOpen = false;
  resultExpandedPlayer = null;
  resultRestartPending = false;
  $('#result').classList.remove('is-open');
  $('#result').hidden = true;
  $('#game').inert = false;
  if (restoreFocus && wasOpen) {
    requestAnimationFrame(() => {
      if (resultOpen) return;
      $('#resultOpenBtn')?.focus({ preventScroll: true });
    });
  } else if ($('#result').contains(document.activeElement)) document.activeElement.blur();
}

function syncResultExpansion() {
  for (const row of $('#resultRanking').querySelectorAll('.result-row')) {
    const expanded = Number(row.dataset.resultPlayer) === resultExpandedPlayer;
    row.querySelector('.result-row-toggle')?.setAttribute('aria-expanded', String(expanded));
    const detail = row.querySelector('.result-detail');
    if (detail) detail.hidden = !expanded;
  }
}

function toggleResultRow(player) {
  resultExpandedPlayer = resultExpandedPlayer === player ? null : player;
  syncResultExpansion();
}

function handleResultKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    hideResultScreen(true);
    return;
  }
  if (e.key !== 'Tab') return;
  const sheet = $('#resultSheet');
  const root = $('#result');
  const nodes = [...root.querySelectorAll('button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el => el.getClientRects().length > 0);
  if (!nodes.length) return;
  const first = nodes[0], last = nodes.at(-1), active = document.activeElement;
  if (!root.contains(active) || active === sheet) {
    e.preventDefault(); e.stopImmediatePropagation();
    (e.shiftKey ? last : first).focus();
  } else if (e.shiftKey && active === first) {
    e.preventDefault(); e.stopImmediatePropagation(); last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault(); e.stopImmediatePropagation(); nodes[0].focus();
  }
}

function restartFromResult() {
  if (!hasFinalResult() || !currentRoom?.isHost || resultRestartPending) return;
  if (!send({ type: 'restart' })) return;
  resultRestartPending = true;
  renderResultActions();
  $('#resultRestart')?.focus({ preventScroll: true });
}

window.openResultScreen = openResultScreen;
window.closeResultScreen = () => hideResultScreen(true);
window.toggleResultRow = toggleResultRow;
window.restartFromResult = restartFromResult;

function renderModals() {
  const m = me();
  if (S.phase === 'over') {
    if (!$('#modal').hidden) closeModal();
    return;
  }
  if (S.stealFrom?.length && S.viewer === S.current) {
    if (modalKind !== 'steal') {
      modalKind = 'steal';
      const btns = S.stealFrom.map(i => { const p = S.players[i]; return `<button class="stealbtn" onclick="act({type:'steal',from:${i}});closeModal()"><span class="dot" style="background:${p.color}"></span>抢 <b>${esc(p.name)}</b>（手里 ${p.total} 张）</button>`; }).join('');
      openModal(`<h3>🥷 强盗来袭 — 选择抢劫目标</h3>${btns}`, 'steal');
    }
    return;
  }
  if (m?.needDiscard) {
    if (modalKind !== 'discard') {
      const need = Math.floor(m.total / 2);
      const cards = RES.flatMap(r => Array.from({ length: m.res[r] }, (_, i) => ({ r, i })));
      const picked = new Set();
      openModal(`<div class="discard-head"><span class="discard-mark">🃏</span><div><h3>选择要弃的资源卡</h3><p>掷出 7 · 手牌 ${m.total} 张 · 需弃 ${need} 张</p></div></div>
        <div class="discard-progress"><span>已选 <b id="dSelected">0</b> / ${need}</span><span id="dLeft">再选 ${need} 张</span></div>
        <div class="discard-cards" id="discCards">${cards.map(({ r, i }) => `<button type="button" class="resource-card res-${r}" data-key="${r}-${i}" data-res="${r}" aria-pressed="false" aria-label="选择${CN[r]}卡"><span class="resource-card-art">${resourceIcon(r)}</span><span class="resource-card-name">${CN[r]}</span><span class="resource-card-check">✓</span></button>`).join('')}</div>
        <div class="discard-actions"><button class="btn" id="discAuto" type="button">帮我选择</button><button class="btn primary" id="discOk" type="button" ${unavailable(`请先选满 ${need} 张资源卡`)}>确认弃牌</button></div>`, 'discard');
      const refresh = () => {
        $('#dSelected').textContent = picked.size;
        $('#dLeft').textContent = picked.size === need ? '可以弃牌' : `再选 ${need - picked.size} 张`;
        setUnavailable($('#discOk'), picked.size !== need ? `还需选择 ${need - picked.size} 张资源卡` : '');
        $('#discCards').querySelectorAll('.resource-card').forEach(card => {
          const selected = picked.has(card.dataset.key);
          card.classList.toggle('selected', selected);
          card.setAttribute('aria-pressed', String(selected));
          setUnavailable(card, !selected && picked.size >= need ? '已选够弃牌数量，可先取消一张再更换' : '');
        });
      };
      $('#discCards').addEventListener('click', e => {
        const card = e.target.closest('.resource-card');
        if (!card) return;
        const key = card.dataset.key;
        if (picked.has(key)) picked.delete(key);
        else if (picked.size < need) picked.add(key);
        refresh();
      });
      $('#discAuto').onclick = () => {
        picked.clear();
        for (const card of [...cards].sort(() => Math.random() - .5).slice(0, need)) picked.add(`${card.r}-${card.i}`);
        refresh();
      };
      $('#discOk').onclick = () => {
        if (picked.size !== need) return;
        const selected = Object.fromEntries(RES.map(r => [r, 0]));
        for (const key of picked) selected[key.split('-')[0]]++;
        act({ type: 'discard', res: selected });
      };
    }
    return;
  }
  if (modalKind === 'discard' || modalKind === 'steal') { modalKind = null; $('#modal').hidden = true; }
}
window.closeModal = closeModal;

/* ---------- 棋盘绘制（美术资产：从参考站点包中解出的原始 SVG 路径数据，Path2D 复刻）---------- */
const cv = $('#board'), ctx = cv.getContext('2d');
let view = { scale: 40, ox: 0, oy: 0 };
let fitScale = 40;
let boardSize = { w: 0, h: 0 };
let geom = null, geomKey = '';
let robberMotion = null, robberFrame = null;
const ROBBER_DURATION = 760;
const ROBBER_PATH = new Path2D('M-33 32Q-32 6-16-9C-42-46 42-46 16-9Q32 6 33 32Z');

function robberPose(now = performance.now()) {
  const h = S?.map.hexes.find(h=>h.id===S.map.robber);
  if (!h) return null;
  if (!robberMotion) return {x:h.x,y:h.y,progress:1};
  if (robberMotion.game !== S.id || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    robberMotion = null; return {x:h.x,y:h.y,progress:1};
  }
  const t = Math.min(1,Math.max(0,(now-robberMotion.start)/ROBBER_DURATION));
  const ease = t*t*(3-2*t), m = robberMotion;
  const pose = {x:m.from.x+(m.to.x-m.from.x)*ease,y:m.from.y+(m.to.y-m.from.y)*ease-Math.sin(Math.PI*t)*.45,progress:t};
  if(t===1) robberMotion=null;
  return pose;
}

function syncRobberMotion(previous, next) {
  if(!previous || previous.id!==next.id || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    cancelAnimationFrame(robberFrame);robberFrame=null;robberMotion=null;return;
  }
  if(previous.map.robber===next.map.robber) return;
  const from=robberPose(),to=next.map.hexes.find(h=>h.id===next.map.robber);
  if(!from||!to) return;
  cancelAnimationFrame(robberFrame);
  robberMotion={game:next.id,from:{x:from.x,y:from.y},to:{x:to.x,y:to.y},start:performance.now()};
  const tick=()=>{robberFrame=null;if(!S) return;drawBoard();if(robberMotion) robberFrame=requestAnimationFrame(tick);};
  robberFrame=requestAnimationFrame(tick);
}

// 地形调色板：[描边、底色、受光面]
const PAL = {
  wood: ['#356b47', '#4f8c61', '#9bc783'],
  brick: ['#a45330', '#c77749', '#e7a77d'],
  sheep: ['#78963b', '#a6c66b', '#d4e5a2'],
  wheat: ['#b08425', '#d8b33e', '#f1d371'],
  ore: ['#536e8b', '#7895ad', '#b1c7d4'],
  desert: ['#b49776', '#cfb28a', '#ead5b4'],
};
let boardLayer = null;
const resourceImages = Object.fromEntries([...RES, 'desert'].map(r => {
  const img = new Image();
  img.onload = () => { boardLayer = null; if (S) drawBoard(); };
  img.src = r === 'desert' ? '/assets/desert.svg' : `/assets/resources/${r}.webp`;
  return [r,img];
}));
const TERRAIN_DRAW_WIDTH = Math.sqrt(3) * 198, TERRAIN_DRAW_HEIGHT = 198 * 2;
const terrainImages = Object.fromEntries([...RES, 'desert'].map(r => {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { boardLayer = null; if (S) drawBoard(); };
  img.src = `/assets/terrain/${r}.webp`;
  return [r, img];
}));
const oceanImage = new Image();
let oceanLayer = null;
oceanImage.decoding = 'async';
oceanImage.onload = () => { oceanLayer = null; if (S) drawBoard(); };
oceanImage.src = '/assets/terrain/ocean.webp';

// Shoreline under the tiles: wooden borders stay the main tile divider. The
// coast is painted from the transparent layer strips exported out of
// ui/海岸透明分层素材.png (see docs/superpowers/specs/2026-12-24-coastline-module-system.md).
// Each exposed hex edge receives one copy of every strip — anchored at the
// edge midpoint, long axis along the edge, art top facing the sea. The strips
// overlap well past the shared vertex (1.36L) so adjacent edges merge into one
// continuous painted band around convex corners without a separate corner
// patch, and the union clip trims their ends into a rounded corner.
const COAST_LAYERS = {};
for (const [name, file] of Object.entries({
  deep: 'water_bg', water: 'shallow_water_layer', sand: 'sand_layer', foam: 'foam_layer',
})) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { boardLayer = null; if (S) drawBoard(); };
  img.src = `/assets/coastline/layers/${file}.png`;
  COAST_LAYERS[name] = img;
}

const COAST = {
  seeds: { small: .8, medium: 1.9, large: 3.2, epic: 4.4, twin: 5.7 },
  corners: [-90, -30, 30, 90, 150, 210].map(d => d * Math.PI / 180),
  // Neighbor directions in axial order and the matching hex edge (0 = upper-right
  // of the vertex sequence, 2 = lower-right).
  neighborEdges: [[[1,0],1],[[1,-1],0],[[0,-1],5],[[-1,0],4],[[-1,1],3],[[0,1],2]],
};
(() => {
  const p = COAST.corners.map(a => [Math.cos(a), Math.sin(a)]);
  COAST.normals = p.map((a, i) => {
    const b = p[(i + 1) % 6], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    return [dy / len, -dx / len];
  });
})();

function getOceanLayer(w, hgt, dpr) {
  const ready = !!(oceanImage.complete && oceanImage.naturalWidth);
  if (oceanLayer && oceanLayer.w === w && oceanLayer.h === hgt && oceanLayer.dpr === dpr && oceanLayer.ready === ready) return oceanLayer.canvas;
  const layer = document.createElement('canvas');
  layer.width = Math.max(1, Math.round(w * dpr));
  layer.height = Math.max(1, Math.round(hgt * dpr));
  const g = layer.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (ready) {
    const iw = oceanImage.naturalWidth, ih = oceanImage.naturalHeight;
    const scale = Math.max(w / iw, hgt / ih);
    const dw = iw * scale, dh = ih * scale;
    g.save();
    g.filter = 'saturate(.78) contrast(.85) brightness(1.05)';
    g.drawImage(oceanImage, (w - dw) / 2, (hgt - dh) / 2, dw, dh);
    g.restore();
    // Soften the painted waves so the island leads; a light cool glaze and a
    // gentle radial wash keep the sea calm without flattening its texture.
    g.fillStyle = 'rgba(120,170,180,.06)';
    g.fillRect(0, 0, w, hgt);
    const vignette = g.createRadialGradient(w / 2, hgt / 2, Math.min(w, hgt) * .18, w / 2, hgt / 2, Math.max(w, hgt) * .78);
    vignette.addColorStop(0, 'rgba(214,238,232,.16)');
    vignette.addColorStop(.46, 'rgba(120,196,204,.05)');
    vignette.addColorStop(.76, 'rgba(9,64,86,.045)');
    vignette.addColorStop(1, 'rgba(6,48,70,.14)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, hgt);
  } else {
    const sea = g.createLinearGradient(0, 0, w, hgt);
    sea.addColorStop(0, '#e4eeea'); sea.addColorStop(.5, '#dcece7'); sea.addColorStop(1, '#ceded8');
    g.fillStyle = sea; g.fillRect(0, 0, w, hgt);
    g.fillStyle = 'rgba(52,107,94,.08)';
    for (let x=18; x<w; x+=26) for(let y=18; y<hgt; y+=26) { g.beginPath();g.arc(x,y,.8,0,Math.PI*2);g.fill(); }
  }
  oceanLayer = { w, h: hgt, dpr, ready, canvas: layer };
  return layer;
}

// A tile buffered by `extra` pixels, sampled along its rounded sides and arcs
// so the shoreline can be gently displaced without per-tile joints. Filling all
// tile subpaths as one Path2D gives a seamless union for any 1/2/3-edge coast.
function wavyShoreSubpath(path, cx, cy, radius, extra, wobble, hex, seed) {
  let first = true;
  const addPoint = (lx, ly) => {
    const n = shoreNoise(hex.x + lx / radius, hex.y + ly / radius, seed);
    const len = Math.hypot(lx, ly) || 1;
    const x = cx + lx + lx / len * wobble * n;
    const y = cy + ly + ly / len * wobble * n;
    if (first) { path.moveTo(x, y); first = false; } else path.lineTo(x, y);
  };
  for (let i = 0; i < 6; i++) {
    const prev = COAST.normals[(i + 5) % 6], next = COAST.normals[i];
    const a0 = Math.atan2(prev[1], prev[0]);
    let da = Math.atan2(next[1], next[0]) - a0;
    if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2;
    const vx = Math.cos(COAST.corners[i]) * radius, vy = Math.sin(COAST.corners[i]) * radius;
    for (let j = 0; j <= 6; j++) {
      const a = a0 + da * j / 6;
      addPoint(vx + Math.cos(a) * extra, vy + Math.sin(a) * extra);
    }
    const nvx = Math.cos(COAST.corners[(i + 1) % 6]) * radius;
    const nvy = Math.sin(COAST.corners[(i + 1) % 6]) * radius;
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      addPoint(vx + (nvx - vx) * t + next[0] * extra,
        vy + (nvy - vy) * t + next[1] * extra);
    }
  }
  path.closePath();
}

function shoreNoise(x, y, seed) {
  return .47 * Math.sin(x * 2.05 + y * .55 + seed * 1.6)
    + .26 * Math.sin(y * 2.55 - x * .45 + seed)
    + .15 * Math.sin((x + y) * 4.2 - seed * 1.3)
    + .08 * Math.sin((x - y) * 6.6 + seed * .8)
    + .04 * Math.sin((x * 1.7 - y) * 9.4 + seed * 2.2);
}

// Radial layout of the painted strips, measured off the coastline module
// sheets: a thin gold beach, ragged foam lace at its seaward rim, the painted
// turquoise band and a deep outer edge that feathers into the sea. Distances
// run from the hex edge line seawards; negative margins tuck under the wooden
// border so the terrain art covers them. Ratios mirror coastline_config.json.
function shoreBands(s) {
  return {
    deep: [.13 * s, .25 * s],
    water: [-.01 * s, .17 * s],
    sand: [-.05 * s, .075 * s],
    foam: [.02 * s, .115 * s],
    outer: Math.max(.25 * s, 3),
  };
}

// The layered shoreline and terrain art are composed into one view-sized
// layer. Per-frame drawing is then just the ocean plus this layer; numbers,
// highlights, ports and pieces are drawn above it as before.
function getBoardLayer(w, hgt, dpr) {
  const key = [S.id || '', S.map.hexes.length, S.map.robber, view.scale, w, hgt, dpr].join('|');
  const padX = Math.ceil(w * .22), padY = Math.ceil(hgt * .22);
  if (boardLayer && boardLayer.key === key && boardLayer.padX === padX && boardLayer.padY === padY
    && Math.abs(view.ox - boardLayer.ox) <= padX && Math.abs(view.oy - boardLayer.oy) <= padY) return boardLayer.canvas;
  const cw = w + padX * 2, ch = hgt + padY * 2;
  const layer = document.createElement('canvas');
  layer.width = Math.max(1, Math.round(cw * dpr));
  layer.height = Math.max(1, Math.round(ch * dpr));
  const g = layer.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = view.scale, k = s / 202;
  const seed = COAST.seeds[S.settings?.mapSize] ?? (S.map.hexes.length * .173);
  const bands = shoreBands(s);
  const shore = S.map.hexes.map(h => {
    const [sx, sy] = W2S(h.x, h.y);
    return { h, cx: sx + padX, cy: sy + padY };
  });
  const occupied = new Set(S.map.hexes.map(h => `${h.q},${h.r}`));
  const openEdges = [];
  for (const t of shore) {
    const h = t.h;
    for (const [dir, edge] of COAST.neighborEdges) {
      if (occupied.has(`${h.q + dir[0]},${h.r + dir[1]}`)) continue;
      const c1 = COAST.corners[edge], c2 = COAST.corners[(edge + 1) % 6], nrm = COAST.normals[edge];
      openEdges.push({
        t, edge, nrm,
        lx1: Math.cos(c1) * s, ly1: Math.sin(c1) * s,
        lx2: Math.cos(c2) * s, ly2: Math.sin(c2) * s,
        phase: seed + h.x * .13 + h.y * .17 + edge * .31,
      });
    }
  }
  const seeded = (e, salt) => {
    const v = Math.sin((e.t.h.x * 17.3 + e.t.h.y * 31.7 + e.edge * 7.13
      + salt * 13.17 + seed * 41.9) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const stripsReady = ['deep', 'water', 'sand', 'foam']
    .every(n => COAST_LAYERS[n].complete && COAST_LAYERS[n].naturalWidth);

  // A faint union wash seats the painted strips on continuous colour even
  // while assets stream in: a gold rim under the beach, a soft turquoise
  // glow under the water. Both are buffered unions of every tile, so they
  // follow the island outline exactly and vanish under inland borders.
  const unionPath = (radius, wobble) => {
    const p = new Path2D();
    for (const t of shore) wavyShoreSubpath(p, t.cx, t.cy, s, radius, wobble * s, t.h, seed);
    return p;
  };
  g.fillStyle = 'rgba(96,186,194,.20)'; g.fill(unionPath(bands.water[1], .05));
  g.fillStyle = '#e6c084'; g.fill(unionPath(bands.sand[1], 0));

  if (stripsReady) {
    const drawBand = (name, ex, ey, ux, uy, len, shrink, alpha, flip) => {
      const img = COAST_LAYERS[name];
      const rIn = bands[name][0] * shrink, rOut = bands[name][1] * shrink;
      g.save();
      g.globalAlpha = alpha;
      g.translate(ex, ey);
      g.rotate(Math.atan2(uy, ux));
      if (flip) g.scale(-1, 1);
      g.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, -len / 2, -rOut, len, rOut - rIn);
      g.restore();
    };
    // Outside-in passes keep every layer's stacking identical along the whole
    // outline: deep water, turquoise band, gold beach, then foam lace on top
    // of the sand/water seam. Each strip runs 0.18L past both of its vertices
    // (1.36L total), so neighbouring edges overlap across convex corners and
    // cover the full clipped corner radius without a separate patch.
    for (const [name, alpha] of [['deep', .42], ['water', 1], ['sand', 1], ['foam', .92]]) {
      g.save();
      // Each layer gets the same single rounded corner outline as a straight
      // edge, at exactly its own outer band radius. This trims the miter where
      // two overlapping straight strips meet instead of letting their union
      // bulge past the band width.
      g.clip(unionPath(bands[name][1], 0));
      for (const e of openEdges) {
        const ex = e.t.cx + (e.lx1 + e.lx2) / 2, ey = e.t.cy + (e.ly1 + e.ly2) / 2;
        const ux = e.lx2 - e.lx1, uy = e.ly2 - e.ly1;
        const ul = Math.hypot(ux, uy) || 1;
        drawBand(name, ex, ey, ux / ul, uy / ul, s * 1.36, 1, alpha, seeded(e, 3.1) > .5);
      }
      g.restore();
    }
  }

  // Terrain art only: the coast stays outside the wooden tile borders.
  for (const h of S.map.hexes) {
    const [sx, sy] = W2S(h.x, h.y);
    const cx = sx + padX, cy = sy + padY;
    const blocked = h.id === S.map.robber;
    const pal = PAL[h.resource] || PAL.desert;
    const terrain = terrainImages[h.resource] || terrainImages.desert;
    g.save();
    g.translate(cx, cy); g.scale(k, k);
    if (terrain?.complete && terrain.naturalWidth) {
      g.save();
      g.shadowColor = 'rgba(72,49,23,.22)'; g.shadowBlur = 9; g.shadowOffsetY = 3;
      g.globalAlpha = blocked ? .68 : 1;
      g.drawImage(terrain, -TERRAIN_DRAW_WIDTH / 2, -TERRAIN_DRAW_HEIGHT / 2, TERRAIN_DRAW_WIDTH, TERRAIN_DRAW_HEIGHT);
      g.restore();
    } else {
      g.shadowColor = 'rgba(72,49,23,.18)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
      g.fillStyle = '#f6f2df'; g.fill(hexP(198));
      g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.fillStyle = pal[0]; g.fill(hexP(187));
      const grad = g.createLinearGradient(-100, -160, 140, 140);
      grad.addColorStop(0, pal[2]); grad.addColorStop(1, pal[1]); g.fillStyle = grad; g.fill(hexP(181));
      g.strokeStyle = '#ffffff45'; g.lineWidth = 2; g.stroke(hexP(176));
      const img = resourceImages[h.resource];
      const iw = h.resource === 'desert' ? 160 : 140, ih = h.resource === 'desert' ? 134 : 140;
      if (img?.complete && img.naturalWidth) { g.globalAlpha = blocked ? .62 : 1; g.drawImage(img, -iw / 2, -149, iw, ih); g.globalAlpha = 1; }
    }
    g.restore();
  }
  boardLayer = { key, canvas: layer, ox: view.ox, oy: view.oy, padX, padY, cw, ch, dpr };
  return layer;
}

// Derive piece shading from the actual player color, keeping canvas and UI consistent.
const srOf = color => {
  const rgb = [1,3,5].map(i => parseInt(color.slice(i,i+2),16));
  const mix = (target, amount) => '#' + rgb.map(v => Math.round(v+(target-v)*amount).toString(16).padStart(2,'0')).join('');
  return [mix(255,.12), color, mix(0,.38)];
};

// —— 原版路径数据 ——
const hexPCache = {};
function hexP(r) {
  if (!hexPCache[r]) {
    const pts = [];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 90); pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`); }
    hexPCache[r] = new Path2D('M' + pts.join('L') + 'Z');
  }
  return hexPCache[r];
}
const P_VILL_F = new Path2D('M99,91L89,111H39L29,91L23,95L30,48L64,19L98,48L105,95Z');
const P_VILL_S = new Path2D('M99,91L87,111H39L31,91M64,19V65L23,95L30,48L64,19L98,48L105,95L64,65');
const P_CITY_F1 = new Path2D('M122,96L121,69L112,59H82L69,96Z');
const P_CITY_F2 = new Path2D('M43,10L8,29L2,80L9,76L23.4,112H109L116,96H69L77,76L84,80L78,29Z');
const P_CITY_S = new Path2D('M77,76L69,96H122L121,69L112,59H82M116,96L109,112H23.4L9,76M43,57L84,79.9L78,29L43,10L8,29L2,80L43,57L43,10');
const P_ROAD = new Path2D('M-20,85V-85L0,-96L20,-85V85L0,96Z');

function buildGeom() {
  const key = S.id || S.map.hexes.length + ':' + S.map.vertices.length;
  if (geomKey === key) return;
  geomKey = key;
  const vs = Object.fromEntries(S.map.vertices.map(v => [v.id, v]));
  geom = { vs, es: S.map.edges, hs: S.map.hexes };
  fitBoard();
}
function portPosition(port) {
  if (Number.isFinite(port.x) && Number.isFinite(port.y)) return [port.x, port.y];
  // Existing rooms created before fixed port anchors still render consistently.
  const a = geom.vs[port.a], b = geom.vs[port.b];
  const land = S.map.hexes.find(h => h.id === port.hex);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const nx = mx - (land?.x ?? 0), ny = my - (land?.y ?? 0), len = Math.hypot(nx, ny) || 1;
  return [mx + nx / len * Math.sqrt(3) / 2, my + ny / len * Math.sqrt(3) / 2];
}
function fitBoard() {
  const w=cv.clientWidth,h=cv.clientHeight;
  const points=S.map.vertices.map(v=>[v.x,v.y]);
  for(const port of S.map.ports||[]) {
    const [x,y]=portPosition(port);
    points.push([x-.3,y-.3],[x+.3,y+.3]);
  }
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const landscape=w>h*1.8&&h<400,top=landscape?43:w<620?87:57,bottom=landscape?49:w<620?77:67;
  let scale=Math.max(1,Math.min((w-30)/(maxX-minX),(h-top-bottom)/(maxY-minY)));
  // The base fit already leaves ~15px of breathing room. Only reserve extra
  // room when the layered coast is wider than that, so small screens do not pay
  // for a slightly bigger shore by shrinking the whole board. The radii have
  // pixel floors, hence a couple of short fixed-point passes.
  for(let i=0;i<4;i++){
    const extra=Math.max(0,shoreBands(scale).outer-15)/scale;
    scale=Math.max(1,Math.min((w-30)/(maxX-minX+extra*2),(h-top-bottom)/(maxY-minY+extra*2)));
  }
  fitScale=scale;view={scale,ox:w/2-(minX+maxX)/2*scale,oy:top+(h-top-bottom)/2-(minY+maxY)/2*scale};
  boardSize={w,h};
}
function preserveBoardViewOnResize() {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!boardSize.w || !boardSize.h || (boardSize.w === w && boardSize.h === h)) return;
  const centerX = (boardSize.w / 2 - view.ox) / view.scale;
  const centerY = (boardSize.h / 2 - view.oy) / view.scale;
  view.ox = w / 2 - centerX * view.scale;
  view.oy = h / 2 - centerY * view.scale;
  boardSize = { w, h };
}
const W2S = (x, y) => [x * view.scale + view.ox, y * view.scale + view.oy];
function zoomBoard(factor) {
  if (!S || !geom) return;
  const next = Math.max(fitScale, Math.min(fitScale * 3.5, view.scale * factor));
  const f = next / view.scale;
  const cx = cv.clientWidth / 2, cy = cv.clientHeight / 2;
  view.ox = cx - (cx - view.ox) * f;
  view.oy = cy - (cy - view.oy) * f;
  view.scale = next;
  drawBoard();
}
$('#zoomIn').onclick = () => zoomBoard(1.4);
$('#zoomOut').onclick = () => zoomBoard(1 / 1.4);
$('#zoomFit').onclick = () => { if (S) { fitBoard(); drawBoard(); } };
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBoard(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });

function targets() {
  if (!S) return { verts: new Set(), edges: new Set(), hexes: new Set() };
  const t = { verts: new Set(), edges: new Set(), hexes: new Set() };
  if (S.phase === 'setup' && S.legal?.setupPlayer === S.viewer) {
    if (S.legal.kind === 'settlement') S.legal.setup.forEach(v => t.verts.add(v));
    else S.legal.setup.forEach(e => t.edges.add(e));
  } else if (S.needMoveRobber && S.viewer === S.current) {
    S.map.hexes.forEach(h => { if (h.id !== S.map.robber) t.hexes.add(h.id); });
  } else if (S.viewer === S.current && !S.eventPending && (S.rolled || S.roadBuildLeft)) {
    const L = S.legal || {};
    if (!pickMode || pickMode === 'road') L.road?.forEach(e => t.edges.add(e));
    if (!S.roadBuildLeft && (!pickMode || pickMode === 'settlement')) L.settlement?.forEach(v => t.verts.add(v));
    if (!S.roadBuildLeft && (!pickMode || pickMode === 'city')) L.city?.forEach(v => t.verts.add(v));
  }
  return t;
}

function drawBoard() {
  if (!S) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(cv.clientWidth * dpr) || cv.height !== Math.round(cv.clientHeight * dpr)) {
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = cv.clientWidth, hgt = cv.clientHeight;
  ctx.clearRect(0, 0, w, hgt);
  buildGeom();
  if (needResizeFit) { fitBoard(); needResizeFit = false; }
  else preserveBoardViewOnResize();
  ctx.drawImage(getOceanLayer(w, hgt, dpr), 0, 0, w, hgt);
  getBoardLayer(w, hgt, Math.min(dpr, 1.5));
  ctx.drawImage(boardLayer.canvas, -boardLayer.padX + view.ox - boardLayer.ox, -boardLayer.padY + view.oy - boardLayer.oy, boardLayer.cw, boardLayer.ch);
  const s = view.scale, k = s / 202, T = targets();
  const pulse = matchMedia('(prefers-reduced-motion: reduce)').matches ? .7 : .65 + .35 * Math.sin(Date.now()/380);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const h of S.map.hexes) {
    const [cx, cy] = W2S(h.x, h.y);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    const blocked = h.id === S.map.robber;
    if (S.dice && S.rolled && h.number === S.dice.a + S.dice.b && !blocked) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,227,126,.12)'; ctx.fill(hexP(186));
      ctx.shadowColor = 'rgba(255,183,49,.95)'; ctx.shadowBlur = 16;
      ctx.strokeStyle = 'rgba(255,239,178,.98)'; ctx.lineWidth = 9; ctx.stroke(hexP(182));
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.2; ctx.stroke(hexP(178));
      ctx.restore();
    }
    if (T.hexes.has(h.id)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(39,97,74,.55)'; ctx.lineWidth = 13; ctx.stroke(hexP(186));
      ctx.strokeStyle = `rgba(151,224,173,${.5+.4*pulse})`; ctx.lineWidth = 6; ctx.stroke(hexP(186));
      ctx.restore();
    }
    if(h.number) {
      const hot=[6,8].includes(h.number), y=blocked?103:67;
      ctx.save();
      ctx.shadowColor = 'rgba(48,37,16,.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.beginPath();ctx.arc(0,y,42,0,Math.PI*2);ctx.fillStyle='#fffbea';ctx.fill();
      ctx.restore();
      ctx.beginPath();ctx.arc(0,y,42,0,Math.PI*2);ctx.strokeStyle='#b5a074';ctx.lineWidth=2.5;ctx.stroke();
      ctx.fillStyle=hot?'#b3604d':'#4c6250';ctx.font='600 54px Georgia, serif';ctx.fillText(String(h.number),0,y-4);
      const count=6-Math.abs(7-h.number);
      for(let i=0;i<count;i++){ctx.beginPath();ctx.arc((i-(count-1)/2)*10,y+25,2.9,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();
  }

  // 两段木码头沿海上六边形的半径伸出，终点留出港口徽章的空间。
  for (const port of S.map.ports || []) {
    const a = geom.vs[port.a], b = geom.vs[port.b];
    const [px, py] = W2S(...portPosition(port));
    for (const v of [a, b]) {
      const [vx, vy] = W2S(v.x, v.y);
      const len = Math.hypot(px-vx, py-vy), dx = (px-vx)/len, dy = (py-vy)/len;
      const start = s*.10, end = len-s*.34, width = Math.max(3, s*.13);
      ctx.save(); ctx.lineCap='butt';
      ctx.beginPath(); ctx.moveTo(vx+dx*start,vy+dy*start); ctx.lineTo(vx+dx*end,vy+dy*end);
      ctx.strokeStyle='#94794e';ctx.lineWidth=width+1.5;ctx.stroke();
      ctx.strokeStyle='#d9bc84';ctx.lineWidth=width;ctx.stroke();
      ctx.strokeStyle='#a58a59';ctx.lineWidth=Math.max(.65,s*.012);
      for(let d=start+s*.10;d<end;d+=s*.12){
        const x=vx+dx*d,y=vy+dy*d;
        ctx.beginPath();ctx.moveTo(x-dy*width/2,y+dx*width/2);ctx.lineTo(x+dy*width/2,y-dx*width/2);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(px, py); ctx.scale(k, k);
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, 7); ctx.fillStyle = '#52756230'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 50, 0, 7); ctx.fillStyle = '#fffbed'; ctx.fill();
    ctx.strokeStyle = '#a8b89a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#536b56';
    if (port.type === '3') { ctx.font = 'bold 40px system-ui'; ctx.fillText('3:1', 0, 2); }
    else {
      const portImage = resourceImages[port.type.slice(2)];
      if(portImage?.complete && portImage.naturalWidth) ctx.drawImage(portImage,-29,-45,58,58);
      ctx.font = 'bold 29px system-ui'; ctx.fillText('2:1', 0, 31);
    }
    ctx.restore();
  }

  // —— 道路（原版木板路径 + 渐变 + 描边）——
  for (const e of S.map.edges) {
    const a = geom.vs[e.a], b = geom.vs[e.b];
    const [x1, y1] = W2S(a.x, a.y), [x2, y2] = W2S(b.x, b.y);
    if (T.edges.has(e.id)) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = `rgba(51,126,91,${0.3 + 0.4 * pulse})`;
      ctx.lineWidth = Math.max(9, s * 0.26); ctx.lineCap = 'round'; ctx.stroke();
    }
    if (!e.owner) continue;
    const owner = S.players.find(p => p.id === e.owner); if (!owner) continue;
    const [light, main, dark] = srOf(owner.color);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save(); ctx.translate((x1 + x2) / 2, (y1 + y2) / 2); ctx.rotate(ang + Math.PI / 2); ctx.scale(k, k);
    const g = ctx.createLinearGradient(-23, 0, 23, 0);
    g.addColorStop(0, light); g.addColorStop(.4, main); g.addColorStop(.5, main); g.addColorStop(1, light);
    ctx.strokeStyle = '#fffbed'; ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.stroke(P_ROAD);
    ctx.fillStyle = g; ctx.fill(P_ROAD);
    ctx.strokeStyle = dark; ctx.lineWidth = 4.8; ctx.stroke(P_ROAD);
    ctx.restore();
  }

  // —— 村庄 / 城市（原版 vill/city 路径 + 径向渐变）——
  for (const p of S.players) {
    for (const vid of p.settleVerts) drawHouse(geom.vs[vid], p.color, false);
    for (const vid of p.cityVerts) drawHouse(geom.vs[vid], p.color, true);
  }

  // —— 放置高亮 ——
  for (const vid of T.verts) {
    const v = geom.vs[vid]; const [x, y] = W2S(v.x, v.y);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7);
    ctx.fillStyle = `rgba(51,126,91,${0.24 * pulse + 0.14})`; ctx.fill();
    ctx.strokeStyle = `rgba(51,126,91,${0.5 + 0.5 * pulse})`; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
  }
  for (const eid of T.edges) {
    const e = S.map.edges.find(x => x.id === eid);
    const a = geom.vs[e.a], b = geom.vs[e.b];
    const [x, y] = W2S((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.beginPath(); ctx.arc(x, y, Math.max(5, s * 0.1), 0, 7);
    ctx.fillStyle = `rgba(65,126,76,${0.6 + 0.4 * pulse})`; ctx.fill();
  }
  if (hoverTarget || pendingBuild?.target) {
    const t=pendingBuild?.target || hoverTarget;
    const point=t.kind==='vert'?geom.vs[t.id]:t.kind==='hex'?S.map.hexes.find(h=>h.id===t.id):(()=>{const e=S.map.edges.find(e=>e.id===t.id),a=geom.vs[e.a],b=geom.vs[e.b];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};})();
    const [x,y]=W2S(point.x,point.y);
    ctx.beginPath(); ctx.arc(x, y, Math.max(8, s * 0.16), 0, 7);
    ctx.strokeStyle = '#2f7459'; ctx.lineWidth = 3; ctx.stroke();
  }

  // Draw once above the board, so travel between tiles stays visible.
  const pose = robberPose();
  if (pose) {
    if (robberMotion) {
      const [tx,ty]=W2S(robberMotion.to.x,robberMotion.to.y);
      ctx.save();ctx.strokeStyle=`rgba(157,112,51,${.25+.45*pose.progress})`;ctx.lineWidth=Math.max(1.5,s*.035);
      ctx.setLineDash([s*.08,s*.06]);ctx.beginPath();ctx.arc(tx,ty,s*(.40+.12*Math.sin(Math.PI*pose.progress)),0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    const [x,y]=W2S(pose.x,pose.y);
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    ctx.fillStyle='#34403725';ctx.beginPath();ctx.ellipse(0,38,34,10,0,0,Math.PI*2);ctx.fill();
    ctx.shadowColor='#34403750';ctx.shadowBlur=12;
    ctx.fillStyle='#394a44';ctx.strokeStyle='#f0ddb4';ctx.lineWidth=5;
    ctx.fill(ROBBER_PATH);ctx.stroke(ROBBER_PATH);ctx.shadowBlur=0;
    ctx.fillStyle='#7a6241';ctx.font='18px sans-serif';ctx.fillText('强盗',0,58);ctx.restore();
  }

  function drawHouse(v, color, city) {
    if (!v) return;
    const [x, y] = W2S(v.x, v.y);
    const [light, main, dark] = srOf(color);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-64, -64);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fffbed'; ctx.lineWidth = 11;
    if (city) { ctx.stroke(P_CITY_F2); ctx.stroke(P_CITY_F1); }
    else ctx.stroke(P_VILL_F);
    if (city) {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, light); g.addColorStop(1, main);
      ctx.fillStyle = g; ctx.fill(P_CITY_F2);
      const g2 = ctx.createLinearGradient(0, 59, 0, 96);
      g2.addColorStop(.26, light); g2.addColorStop(.4, main);
      ctx.fillStyle = g2; ctx.fill(P_CITY_F1);
      ctx.strokeStyle = dark; ctx.lineWidth = 4.8; ctx.stroke(P_CITY_S);
    } else {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
      g.addColorStop(0, light); g.addColorStop(1, main);
      ctx.fillStyle = g; ctx.fill(P_VILL_F);
      ctx.strokeStyle = dark; ctx.lineWidth = 4.8; ctx.stroke(P_VILL_S);
    }
    ctx.restore();
  }
}
let needResizeFit = false;
new ResizeObserver(() => { if (S) drawBoard(); }).observe($('#boardwrap'));

/* 高亮存在时的脉动动画 */
setInterval(() => {
  if (!S || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t = targets();
  if (t.verts.size || t.edges.size || t.hexes.size) drawBoard();
}, 66);

/* ---------- 交互 ---------- */
function evPos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
// 资源不足时，村庄不会出现在 legal.settlement 里，但路口本身仍是可点击的建造意图：
// 点击这些位置应提示资源缺口，绝不能因为距离相邻道路更近就改建成道路。
function blockedSettlementTargets() {
  if (!S || S.phase !== 'play' || S.viewer !== S.current || !S.rolled || S.eventPending || S.roadBuildLeft) return new Set();
  if (pickMode && pickMode !== 'settlement') return new Set();
  const legal = new Set(S.legal?.settlement || []);
  return new Set((S.legal?.settlementSites || []).filter(id => !legal.has(id)));
}
function pickAt(mx, my) {
  const T=targets(), coarse=matchMedia('(pointer: coarse)').matches, hits=[];
  const vertexRadius=Math.max(coarse?17:12,view.scale*.2);
  for(const vid of T.verts) {
    const v=geom.vs[vid], [x,y]=W2S(v.x,v.y), d=Math.hypot(mx-x,my-y);
    if(d<vertexRadius) hits.push({kind:'vert',id:vid,screen:[x,y],d});
  }
  // 资源不足的路口按“点更靠近路口还是道路圆点”来判定意图，避免抢走本想点的相邻道路。
  const blocked=blockedSettlementTargets();
  if(blocked.size) {
    let nearestRoadDot=Infinity;
    for(const eid of T.edges) {
      const e=S.map.edges.find(x=>x.id===eid), a=geom.vs[e.a], b=geom.vs[e.b];
      const [ex,ey]=W2S((a.x+b.x)/2,(a.y+b.y)/2);
      nearestRoadDot=Math.min(nearestRoadDot,Math.hypot(mx-ex,my-ey));
    }
    let blockedHit=null;
    for(const vid of blocked) {
      const v=geom.vs[vid], [x,y]=W2S(v.x,v.y), d=Math.hypot(mx-x,my-y);
      if(d<vertexRadius && d<=nearestRoadDot && (!blockedHit || d<blockedHit.d)) blockedHit={kind:'vert',id:vid,screen:[x,y],d,blocked:true};
    }
    if(blockedHit) return blockedHit;
  }
  for(const eid of T.edges) {
    const e=S.map.edges.find(x=>x.id===eid), a=geom.vs[e.a],b=geom.vs[e.b];
    const [ax,ay]=W2S(a.x,a.y),[bx,by]=W2S(b.x,b.y),d=distSeg(mx,my,ax,ay,bx,by);
    if(d<Math.max(coarse?13:9,view.scale*.15)) hits.push({kind:'edge',id:eid,screen:[(ax+bx)/2,(ay+by)/2],d:d+2});
  }
  for(const hid of T.hexes) {
    const h=S.map.hexes.find(x=>x.id===hid),[x,y]=W2S(h.x,h.y),d=Math.hypot(mx-x,my-y);
    if(d<view.scale*.86) hits.push({kind:'hex',id:hid,screen:[x,y],d});
  }
  return hits.sort((a,b)=>a.d-b.d)[0] || null;
}
function renderBuildConfirm() {
  const el=$('#buildConfirm');
  if(pendingBuild) {
    const t=targets(), target=pendingBuild.target;
    const valid=target.kind==='vert'?t.verts.has(target.id):target.kind==='edge'?t.edges.has(target.id):t.hexes.has(target.id);
    if(!valid) pendingBuild=null;
  }
  el.hidden=!pendingBuild;
  if(pendingBuild) el.innerHTML=`<span>${pendingBuild.label}</span><button class="btn primary" onclick="confirmBoardAction()">确认</button><button class="text-btn" onclick="cancelBoardAction()">取消</button>`;
}
window.confirmBoardAction=()=>{ if(pendingBuild && act(pendingBuild.action)){pendingBuild=null;renderBuildConfirm();} };
window.cancelBoardAction=()=>{pendingBuild=null;renderBuildConfirm();drawBoard();};
function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
}
cv.addEventListener('mousemove', e => {
  if (!S || !geom) return;
  const [mx, my] = evPos(e);
  hoverTarget = pickAt(mx, my);
  cv.style.cursor = hoverTarget ? 'pointer' : 'default';
});
let dragBoard=null, suppressBoardClick=false;
const touchPoints=new Map();
let pinch=null;
cv.addEventListener('pointerdown',e=>{
  touchPoints.set(e.pointerId,evPos(e));
  cv.setPointerCapture(e.pointerId);
  if(touchPoints.size===1) suppressBoardClick=false;
  if(touchPoints.size===2){
    const [a,b]=[...touchPoints.values()],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
    pinch={distance:Math.hypot(a[0]-b[0],a[1]-b[1]),scale:view.scale,worldX:(cx-view.ox)/view.scale,worldY:(cy-view.oy)/view.scale};
    dragBoard=null;suppressBoardClick=true;
  }
  else if(view.scale>fitScale*1.01) dragBoard={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};
});
cv.addEventListener('pointermove',e=>{
  if(!touchPoints.has(e.pointerId))return;
  touchPoints.set(e.pointerId,evPos(e));
  if(pinch && touchPoints.size===2){
    const [a,b]=[...touchPoints.values()],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
    const next=Math.max(fitScale,Math.min(fitScale*3.5,pinch.scale*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.max(1,pinch.distance)));
    view.ox=cx-pinch.worldX*next;view.oy=cy-pinch.worldY*next;view.scale=next;drawBoard();return;
  }
  if(!dragBoard)return;
  const dx=e.clientX-dragBoard.x,dy=e.clientY-dragBoard.y;
  if(Math.hypot(e.clientX-dragBoard.startX,e.clientY-dragBoard.startY)>5)dragBoard.moved=true;
  if(dragBoard.moved){view.ox+=dx;view.oy+=dy;drawBoard();}
  dragBoard.x=e.clientX;dragBoard.y=e.clientY;
});
function endPointer(e){
  touchPoints.delete(e.pointerId);
  if(pinch){suppressBoardClick=true;if(touchPoints.size<2)pinch=null;}
  if(dragBoard){suppressBoardClick=dragBoard.moved;dragBoard=null;}
  if(cv.hasPointerCapture(e.pointerId))cv.releasePointerCapture(e.pointerId);
}
cv.addEventListener('pointerup',endPointer);cv.addEventListener('pointercancel',endPointer);
cv.addEventListener('contextmenu',e=>{e.preventDefault();pendingBuild=null;pickMode=null;render();});
cv.addEventListener('click',e=>{
  if(suppressBoardClick){suppressBoardClick=false;return;}
  if(!S||!geom||e.button!==0)return;
  const [mx,my]=evPos(e),t=pickAt(mx,my);
  if(!t){pendingBuild=null;renderBuildConfirm();return;}
  if(t.blocked){pendingBuild=null;renderBuildConfirm();toast(actionReason('settlement')||'资源不足，暂时无法建造村庄');return;}
  let action,label;
  if(S.phase==='setup' && activePlayer()===S.viewer){
    if(S.legal.kind==='settlement'&&t.kind==='vert'){action={type:'placeSettlement',vertex:t.id};label='在此安放村庄';}
    if(S.legal.kind==='road'&&t.kind==='edge'){action={type:'placeRoad',edge:t.id};label='在此安放道路';}
  }else if(S.needMoveRobber&&S.viewer===S.current&&t.kind==='hex'){action={type:'moveRobber',hex:t.id};label='把强盗移到这里';}
  else if(S.viewer===S.current&&!S.eventPending){
    if(t.kind==='edge'&&S.legal?.road?.includes(t.id)){action={type:'buildRoad',edge:t.id};label=S.roadBuildLeft?'免费修建道路':'修建道路 · 木1 砖1';}
    else if(t.kind==='vert'&&S.legal?.city?.includes(t.id)){action={type:'buildCity',vertex:t.id};label='升级城市 · 麦2 矿3';}
    else if(t.kind==='vert'&&S.legal?.settlement?.includes(t.id)){action={type:'buildSettlement',vertex:t.id};label='建村庄 · 木砖羊麦各1';}
  }
  if(!action)return;
  if(matchMedia('(pointer: coarse)').matches){pendingBuild={action,label,target:t};renderBuildConfirm();drawBoard();}
  else act(action);
});

/* ---------- 启动 ---------- */
if (roomCode) {
  myToken = localStorage.getItem(tokenKey(roomCode));
  if (name) { $('#nameInput').value = name; connect(roomCode); }
  else {
    // 需要先起昵称
    $('#joinBtn').textContent = '进入房间';
    $('#codeInput').value = roomCode;
    $('#joinBtn').onclick = joinRoom;
  }
}
