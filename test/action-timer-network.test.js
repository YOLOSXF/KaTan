import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import WebSocket from 'ws';

class Client {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.queue = [];
    this.waiters = [];
    this.ws.on('message', raw => {
      const msg = JSON.parse(raw);
      const index = this.waiters.findIndex(w => w.type === msg.type && w.predicate(msg));
      if (index >= 0) {
        const waiter = this.waiters.splice(index, 1)[0];
        waiter.resolve(msg);
      } else this.queue.push(msg);
    });
  }
  async open() { await once(this.ws, 'open'); return this; }
  next(type, predicate = () => true, timeout = 5000) {
    const index = this.queue.findIndex(m => m.type === type && predicate(m));
    if (index >= 0) return Promise.resolve(this.queue.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { type, predicate, resolve: null };
      waiter.resolve = msg => { clearTimeout(timer); resolve(msg); };
      this.waiters.push(waiter);
      const timer = setTimeout(() => {
        const i = this.waiters.indexOf(waiter);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`Timed out waiting for ${type}`));
      }, timeout);
    });
  }
  send(msg) { this.ws.send(JSON.stringify(msg)); }
  close() { this.ws.close(); }
}

async function startServer(port) {
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), CATAN_AI_BASE_URL: '', CATAN_AI_MODEL: '', CATAN_AI_KEY: '' },
    stdio: 'ignore',
  });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try {
      await new Promise((resolve, reject) => http.get(`http://127.0.0.1:${port}/api/rooms`, r => { r.resume(); resolve(); }).on('error', reject));
      ready = true;
    } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
  }
  assert.equal(ready, true, 'server started');
  return child;
}

test('行动倒计时设置受房主权限保护，跨重连保留截止时间并真实超时推进', { timeout: 50000 }, async () => {
  const port = 23000 + Math.floor(Math.random() * 8000);
  const base = `127.0.0.1:${port}`;
  const server = await startServer(port);
  const clients = [];
  try {
    const creator = await new Client(`ws://${base}/ws`).open();
    clients.push(creator);
    const { code } = await creator.next('created');
    creator.close();

    const host = await new Client(`ws://${base}/ws?room=${code}&name=Host`).open();
    const guest = await new Client(`ws://${base}/ws?room=${code}&name=Guest&spectate=1`).open();
    clients.push(host, guest);
    const hostMe = await host.next('me');
    const hostJoined = await host.next('joined');
    await guest.next('joined');
    assert.equal(hostJoined.room.settings.actionSeconds, 0, '默认不限时');

    guest.send({ type: 'settings', settings: { actionSeconds: 60 } });
    assert.match((await guest.next('error')).msg, /房主/);

    host.send({ type: 'settings', settings: { actionSeconds: 45 } });
    assert.match((await host.next('error')).msg, /行动倒计时/);
    const unchanged = await fetch(`http://${base}/api/rooms`).then(r => r.json());
    assert.equal(unchanged.find(r => r.code === code).settings.actionSeconds, 0, '非法档位不改变设置');

    host.send({ type: 'settings', settings: { actionSeconds: 30 } });
    const roomUpdate = await host.next('room', m => m.room.settings.actionSeconds === 30);
    assert.equal(roomUpdate.room.settings.actionSeconds, 30);
    assert.equal((await guest.next('room', m => m.room.settings.actionSeconds === 30)).room.settings.actionSeconds, 30);

    host.send({ type: 'start', bots: [{ type: 'rule' }] });
    const initial = (await host.next('state', m => m.state.phase === 'setup')).state;
    assert.equal(initial.settings.actionSeconds, 30);
    const initialClock = initial.timers.find(t => t.kind === 'setup' && t.actor === 0);
    assert.ok(initialClock, '真人初始摆放步骤有时钟');
    assert.deepEqual(initial.timers.map(t => t.kind), ['setup'], '机器人尚未轮到时不产生时钟');
    const initialRemaining = initialClock.deadline - initial.serverNow;
    assert.ok(initialRemaining > 25000 && initialRemaining <= 30500, `initial window is about 30s (${initialRemaining}ms)`);

    host.send({ type: 'settings', settings: { actionSeconds: 60 } });
    assert.match((await host.next('error')).msg, /游戏已开始/);

    // Reconnect before expiry: the deadline must not be restarted.
    const resumed = await new Client(`ws://${base}/ws?room=${code}&name=Host&token=${hostMe.token}`).open();
    clients.push(resumed);
    assert.equal((await resumed.next('joined')).room.isHost, true);
    const restored = (await resumed.next('state', m => m.state.phase === 'setup')).state;
    const restoredClock = restored.timers.find(t => t.kind === 'setup' && t.actor === 0);
    assert.equal(restoredClock?.deadline, initialClock.deadline, '重连沿用原截止时间');

    const advanced = (await resumed.next('state', m => m.state.players?.[0]?.settlements >= 1 || m.state.phase === 'play', 40000)).state;
    assert.ok(advanced.log.some(entry => entry.text.includes('摆放超时')), '公开日志记录自动摆放');
    assert.ok(advanced.history.some(entry => entry.actor === 0 && entry.type === 'placeSettlement'), '超时自动摆放写入公开动作历史');
    assert.equal(advanced.players[0].settlements >= 1, true);
  } finally {
    clients.forEach(client => client.close());
    server.kill();
  }
});
