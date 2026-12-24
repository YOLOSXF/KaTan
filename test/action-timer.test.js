import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTION_SECONDS_OPTIONS, RES, createGame, legalSetup, legalBuild, playerAct, serialize,
  actionTimers, expireActionTimers, syncActionClocks, normalizeActionSeconds,
} from '../game/engine.js';

function game(settings = {}) {
  return createGame({
    mapSize: 'small', targetVP: 15, startBonus: 'none', actionSeconds: 60,
    playerNames: ['A', 'B'], playerKinds: ['human', 'human'], ...settings,
  });
}
function finishSetupAt(g, now) {
  while (g.phase === 'setup') {
    const step = g.setupSteps[g.setupStep];
    const action = step.kind === 'settlement'
      ? { type: 'placeSettlement', vertex: legalSetup(g)[0] }
      : { type: 'placeRoad', edge: legalSetup(g)[0] };
    assert.equal(playerAct(g, g.players[step.p].id, action, now), null);
  }
}
const cards = p => RES.reduce((n, r) => n + p.res[r], 0);
const timer = (g, kind, actor) => actionTimers(g).find(t => t.kind === kind && (actor === undefined || t.actor === actor));

test('行动倒计时仅接受固定档位，默认与非法值均为不限时', () => {
  assert.deepEqual([...ACTION_SECONDS_OPTIONS], [0, 30, 60, 90, 120, 180, 300]);
  for (const value of ACTION_SECONDS_OPTIONS) {
    const g = game({ actionSeconds: value });
    assert.equal(g.settings.actionSeconds, value);
    assert.equal(actionTimers(g).length, value ? 1 : 0);
  }
  for (const value of [-1, 15, 45, 60.5, '60', null, undefined, 301]) {
    assert.equal(normalizeActionSeconds(value), 0);
    const g = game({ actionSeconds: value });
    assert.equal(g.settings.actionSeconds, 0);
    assert.deepEqual(actionTimers(g), []);
  }
});

test('初始摆放每一步独立计时，超时自动选择合法位置并进入正式回合', () => {
  const g = game({ actionSeconds: 30 });
  const first = actionTimers(g)[0];
  assert.equal(first.kind, 'setup');
  assert.equal(first.actor, 0);
  let now = first.deadline;
  for (let step = 0; step < 8; step++) {
    const before = g.setupStep;
    const expired = expireActionTimers(g, now);
    assert.equal(expired[0].kind, 'setup');
    assert.equal(g.setupStep, before + 1);
    now += 30000;
  }
  assert.equal(g.phase, 'play');
  assert.equal(g.current, 0);
  assert.equal(g.players.every(p => p.settlements.length === 2 && p.roads.length === 2), true);
  const turn = timer(g, 'turn', 0);
  assert.ok(turn);
  assert.equal(turn.deadline, now);
  assert.ok(g.log.some(entry => entry.text.includes('摆放超时')));
});

test('正常回合的同一截止时间不会被普通操作延长', () => {
  const g = game({ actionSeconds: 60 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const turn = timer(g, 'turn', 0);
  assert.equal(turn.deadline, now + 60000);
  assert.equal(playerAct(g, g.players[0].id, { type: 'roll' }, now + 5000), null);
  assert.equal(timer(g, 'turn', 0).deadline, turn.deadline, '掷骰与事件处理不重置整回合时限');
  const stripped = serialize(g, g.players[0].id);
  assert.equal(JSON.stringify(stripped).includes('actionClocks'), false);
  assert.equal(stripped.timers.some(t => t.kind === 'turn' && t.actor === 0 && t.deadline === turn.deadline), true);
});

test('正常回合超时自动补掷骰并结束回合，下一位获得完整时限', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const turn = timer(g, 'turn', 0);
  const expired = expireActionTimers(g, turn.deadline);
  assert.ok(expired.some(entry => entry.kind === 'turn' && entry.actor === 0));
  assert.equal(g.current, 1);
  assert.equal(g.turn, 2);
  assert.equal(g.rolled, false);
  assert.equal(g.dice, null);
  assert.equal(g.discardQueue.length + g.stealFrom.length, 0);
  assert.equal(g.needMoveRobber, false);
  assert.ok(g.events.some(entry => entry.type === 'roll'), '超时回合会补掷骰');
  const next = timer(g, 'turn', 1);
  assert.ok(next);
  assert.equal(next.deadline, turn.deadline + 30000);
});

test('7 点弃牌独立计时，超时按固定顺序替该玩家弃足手牌', () => {
  const g = game({ actionSeconds: 30, playerKinds: ['bot', 'human'] });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  assert.deepEqual(actionTimers(g), [], '机器人回合不产生倒计时');
  const p = g.players[1];
  p.res = { wood: 5, brick: 3, sheep: 0, wheat: 0, ore: 0 };
  g.rolled = true;
  g.discardQueue = [1];
  syncActionClocks(g, now);
  const discard = timer(g, 'discard', 1);
  assert.ok(discard);
  assert.equal(discard.deadline, now + 30000);
  const expired = expireActionTimers(g, discard.deadline);
  assert.equal(expired[0].kind, 'discard');
  assert.equal(g.discardQueue.length, 0);
  assert.equal(cards(p), 4);
  assert.equal(p.res.wood, 1);
  assert.equal(p.res.brick, 3);
  assert.equal(g.current, 0, '只处理超时玩家的弃牌，不改变当前回合');
  assert.ok(g.log.some(entry => entry.text.includes('弃牌超时，系统自动弃掉 4 张')));
});

test('交易回应独立计时，超时自动拒绝；机器人目标不产生计时', () => {
  const g = game({ actionSeconds: 30, playerKinds: ['bot', 'human'] });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  g.rolled = true;
  g.offer = { from: 0, give: { wood: 1 }, want: { ore: 1 }, targets: [1] };
  syncActionClocks(g, now);
  const offer = timer(g, 'offer', 1);
  assert.ok(offer);
  assert.equal(offer.deadline, now + 30000);
  const expired = expireActionTimers(g, offer.deadline);
  assert.equal(expired[0].kind, 'offer');
  assert.equal(g.offer, null);
  assert.ok(g.log.some(entry => entry.text.includes('回应交易超时，系统自动拒绝')));
  assert.equal(g.turn, 1, '拒绝回应不会结束当前回合');
});

test('当前玩家回合超时能处理机器人 7 点的弃牌、强盗与抢牌并结束回合', () => {
  const g = game({ actionSeconds: 30, playerKinds: ['human', 'bot'], playerNames: ['A', 'B'] });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const p1 = g.players[1];
  p1.res = { wood: 4, brick: 4, sheep: 0, wheat: 0, ore: 0 };
  g.rolled = true;
  g.dice = { a: 3, b: 4, when: now };
  g.discardQueue = [1];
  g.needMoveRobber = true;
  g.robberByKnight = false;
  syncActionClocks(g, now);
  const turn = timer(g, 'turn', 0);
  assert.equal(timer(g, 'discard', 1), undefined, '机器人弃牌不产生独立时钟，也不暂停真人回合');
  expireActionTimers(g, turn.deadline);
  assert.equal(g.current, 1);
  assert.equal(g.turn, 2);
  assert.equal(g.rolled, false);
  assert.equal(g.needMoveRobber, false);
  assert.equal(g.discardQueue.length, 0);
  assert.equal(g.stealFrom.length, 0);
  assert.equal(g.pendingStealer, null);
  assert.ok(cards(p1) <= 4, '超时弃牌与可能的抢牌均已结算');
  assert.ok(g.log.some(entry => entry.text.includes('行动超时，系统自动处理并结束回合')));
});

test('当前玩家回合超时可取消未完成提案并自动放置筑路工免费道路', () => {
  const g = game({ actionSeconds: 30, playerKinds: ['human', 'bot'] });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const p = g.players[0];
  assert.ok(legalBuild(g, p, true).road.length > 0);
  p.dev.road = 1;
  assert.equal(playerAct(g, p.id, { type: 'playRoad' }, now), null);
  assert.equal(g.roadBuildLeft, 2);
  g.offer = { from: 0, give: { wood: 1 }, want: { ore: 1 }, targets: [1] };
  syncActionClocks(g, now);
  assert.deepEqual(actionTimers(g).map(t => t.kind), ['turn'], '机器人作为交易目标没有回应计时');
  const beforeRoads = p.roads.length;
  const turn = timer(g, 'turn', 0);
  expireActionTimers(g, turn.deadline);
  assert.equal(g.offer, null);
  assert.equal(g.roadBuildLeft, 0);
  assert.ok(p.roads.length > beforeRoads, '系统自动修建了免费道路');
  assert.equal(g.current, 1);
  assert.equal(g.turn, 2);
  assert.equal(g.settings.actionSeconds, 30);
});

test('机器人回合、不限时与已结束对局均不产生时钟', () => {
  const bots = game({ actionSeconds: 30, playerKinds: ['bot', 'bot'] });
  assert.deepEqual(actionTimers(bots), []);
  finishSetupAt(bots, Date.now() + 1000);
  assert.deepEqual(actionTimers(bots), []);
  assert.deepEqual(expireActionTimers(bots, Date.now() + 1000000), []);

  const off = game({ actionSeconds: 0 });
  assert.deepEqual(actionTimers(off), []);
  assert.deepEqual(expireActionTimers(off, Date.now() + 1000000), []);

  const ended = game({ actionSeconds: 30 });
  finishSetupAt(ended, Date.now() + 1000);
  ended.phase = 'over';
  ended.winner = 0;
  syncActionClocks(ended);
  assert.deepEqual(actionTimers(ended), []);
  assert.deepEqual(expireActionTimers(ended, Date.now() + 1000000), []);
});

test('等待真人回应交易时暂停发起者回合时限，回应结束后恢复剩余时间', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  assert.equal(timer(g, 'turn', 0).deadline, now + 30000);
  g.players[0].res.wood = 1;
  g.rolled = true;
  assert.equal(playerAct(g, g.players[0].id, { type: 'offerTrade', give: { wood: 1 }, want: { ore: 1 }, targets: [1] }, now + 5000), null);
  assert.deepEqual(actionTimers(g).map(t => t.kind), ['offer'], '人类回应期间发起者回合不再倒计时');
  assert.equal(timer(g, 'offer', 1).deadline, now + 35000);
  assert.equal(timer(g, 'turn', 0), undefined);
  assert.equal(playerAct(g, g.players[1].id, { type: 'rejectOffer' }, now + 10000), null);
  assert.equal(g.offer, null);
  assert.equal(timer(g, 'turn', 0).deadline, now + 35000, '发起者保留行动前剩余的 25 秒');
});

test('真人交易回应超时自动拒绝后恢复发起者剩余回合时限', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  g.players[0].res.wood = 1;
  g.rolled = true;
  assert.equal(playerAct(g, g.players[0].id, { type: 'offerTrade', give: { wood: 1 }, want: { ore: 1 }, targets: [1] }, now + 5000), null);
  const offerDeadline = now + 35000;
  const expired = expireActionTimers(g, offerDeadline);
  assert.equal(expired.filter(t => t.kind === 'offer').length, 1);
  assert.equal(g.offer, null);
  assert.equal(g.current, 0);
  assert.equal(timer(g, 'turn', 0).deadline, offerDeadline + 25000, '回应超时后发起者继续拥有剩余回合时间');
});

test('待处理事件期间交易回应超时仍会自动拒绝，不会重置回应时限', () => {
  const g = game({ actionSeconds: 30, playerKinds: ['bot', 'human', 'human'], playerNames: ['A', 'B', 'C'] });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const bot = g.players[0];
  bot.res = { wood: 1, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  bot.dev.knight = 1;
  g.rolled = true;
  assert.equal(playerAct(g, bot.id, { type: 'offerTrade', give: { wood: 1 }, want: { ore: 1 }, targets: [1, 2] }, now), null);
  assert.equal(playerAct(g, bot.id, { type: 'playKnight' }, now), null);
  assert.equal(g.needMoveRobber, true);
  assert.ok(g.offer);
  const timers = actionTimers(g);
  assert.deepEqual(timers.map(t => t.kind), ['offer', 'offer']);
  const deadline = timers[0].deadline;
  const expired = expireActionTimers(g, deadline);
  assert.equal(expired.filter(t => t.kind === 'offer').length, 2, '两个真人目标均按原时限自动拒绝');
  assert.equal(g.offer, null);
  assert.equal(g.needMoveRobber, true, '拒绝提案不应替发起者移动强盗');
  assert.equal(g.log.filter(l => l.text.includes('回应交易超时，系统自动拒绝')).length, 2);
  assert.equal(actionTimers(g).some(t => t.kind === 'offer'), false, '过期回应不会被重新计时');
});

test('其他真人玩家弃牌时暂停当前玩家回合时限，弃牌结束后恢复剩余时间', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const rollAt = now + 5000;
  assert.equal(timer(g, 'turn', 0).deadline, now + 30000);
  const p1 = g.players[1];
  p1.res = { wood: 4, brick: 4, sheep: 0, wheat: 0, ore: 0 };
  g.rolled = true;
  g.dice = { a: 3, b: 4, when: rollAt };
  g.discardQueue = [1];
  g.needMoveRobber = true;
  syncActionClocks(g, rollAt);
  assert.equal(timer(g, 'turn', 0), undefined, '其他真人弃牌期间当前玩家回合暂停计时');
  assert.deepEqual(actionTimers(g).map(t => t.kind), ['discard']);
  assert.equal(timer(g, 'discard', 1).deadline, rollAt + 30000);
  const discardAt = rollAt + 10000;
  assert.equal(playerAct(g, p1.id, { type: 'discard', res: { wood: 4 } }, discardAt), null);
  assert.equal(timer(g, 'discard', 1), undefined);
  assert.equal(timer(g, 'turn', 0).deadline, discardAt + 25000, '弃牌结束后恢复掷骰前剩余的 25 秒');
});

test('其他真人弃牌超时后恢复当前玩家剩余回合时限，且不会提前结束其回合', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  const rollAt = now + 5000;
  const p1 = g.players[1];
  p1.res = { wood: 5, brick: 3, sheep: 0, wheat: 0, ore: 0 };
  g.rolled = true;
  g.dice = { a: 3, b: 4, when: rollAt };
  g.discardQueue = [1];
  g.needMoveRobber = true;
  syncActionClocks(g, rollAt);
  const discard = timer(g, 'discard', 1);
  const expired = expireActionTimers(g, discard.deadline);
  assert.deepEqual(expired.map(entry => entry.kind), ['discard']);
  assert.equal(g.current, 0, '其他玩家弃牌超时不会结束当前玩家回合');
  assert.equal(g.discardQueue.length, 0);
  assert.equal(cards(p1), 4);
  assert.equal(timer(g, 'turn', 0).deadline, discard.deadline + 25000, '回合时限从弃牌结束后恢复剩余 25 秒');
  const ended = expireActionTimers(g, timer(g, 'turn', 0).deadline);
  assert.equal(ended.some(entry => entry.kind === 'turn' && entry.actor === 0), true);
  assert.equal(g.current, 1);
});

test('当前玩家自己的弃牌仍计入其回合时限，不暂停回合计时', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  g.players[0].res = { wood: 8, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const rollAt = now + 5000;
  g.rolled = true;
  g.dice = { a: 3, b: 4, when: rollAt };
  g.discardQueue = [0];
  g.needMoveRobber = true;
  syncActionClocks(g, rollAt);
  assert.deepEqual(actionTimers(g).map(t => t.kind).sort(), ['discard', 'turn']);
  assert.equal(timer(g, 'turn', 0).deadline, now + 30000);
  assert.equal(timer(g, 'discard', 0).deadline, rollAt + 30000);
});

test('交易回应与其他真人弃牌同时待处理时，两者都结束才恢复当前回合时限', () => {
  const g = game({ actionSeconds: 30 });
  const now = Date.now() + 1000;
  finishSetupAt(g, now);
  g.players[0].res.wood = 1;
  g.players[1].res = { wood: 5, brick: 3, sheep: 0, wheat: 0, ore: 0 };
  g.rolled = true;
  assert.equal(playerAct(g, g.players[0].id, { type: 'offerTrade', give: { wood: 1 }, want: { ore: 1 }, targets: [1] }, now + 5000), null);
  assert.deepEqual(actionTimers(g).map(t => t.kind), ['offer']);
  g.rolled = true;
  g.dice = { a: 3, b: 4, when: now + 6000 };
  g.discardQueue = [1];
  g.needMoveRobber = true;
  syncActionClocks(g, now + 6000);
  assert.equal(timer(g, 'turn', 0), undefined);
  assert.deepEqual(actionTimers(g).map(t => t.kind).sort(), ['discard', 'offer']);
  assert.equal(playerAct(g, g.players[1].id, { type: 'rejectOffer' }, now + 16000), null);
  assert.equal(timer(g, 'turn', 0), undefined, '仍待弃牌时不恢复回合时限');
  assert.deepEqual(actionTimers(g).map(t => t.kind), ['discard']);
  const discardAt = now + 17000;
  assert.equal(playerAct(g, g.players[1].id, { type: 'discard', res: { wood: 4 } }, discardAt), null);
  assert.equal(timer(g, 'turn', 0).deadline, discardAt + 25000);
});
