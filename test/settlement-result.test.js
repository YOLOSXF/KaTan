import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalSetup, playerAct, serialize } from '../game/engine.js';

function game(n = 4) {
  return createGame({ mapSize: 'small', targetVP: 10, startBonus: 'none', playerNames: Array.from({ length: n }, (_, i) => `P${i}`) });
}

function setup(g) {
  while (g.phase === 'setup') {
    const step = g.setupSteps[g.setupStep];
    const action = step.kind === 'settlement'
      ? { type: 'placeSettlement', vertex: legalSetup(g)[0] }
      : { type: 'placeRoad', edge: legalSetup(g)[0] };
    assert.equal(playerAct(g, g.players[step.p].id, action), null);
  }
}

// P0 wins at 10, while P1 has 11 final VP. This can happen because the winner
// is whoever first reaches the target on their own turn, not the top score.
function finishedGame() {
  const g = game(8);
  setup(g);
  g.phase = 'over';
  g.winner = 0;
  g.endedAt = g.startedAt + 24 * 60 * 1000;
  g.turn = 37;
  g.longest = { holder: 1, len: 6 };
  g.army = { holder: 0, count: 5 };
  const vertices = g.map.vertices.map(v => v.id);
  const edges = g.map.edges.map(e => e.id);
  const cityCounts = [3, 4, 3, 3, 2, 2, 1, 0];
  const settlementCounts = [2, 1, 2, 2, 1, 2, 3, 3];
  const knights = [5, 3, 3, 2, 1, 1, 0, 0];
  let vertex = 0, edge = 0;
  for (const [i, p] of g.players.entries()) {
    const roads = Math.min(15, cityCounts[i] + settlementCounts[i] + 2);
    p.cities = vertices.slice(vertex, vertex + cityCounts[i]);
    vertex += cityCounts[i];
    p.settlements = vertices.slice(vertex, vertex + settlementCounts[i]);
    vertex += settlementCounts[i];
    p.roads = edges.slice(edge, edge + roads);
    edge += roads;
    p.knightsPlayed = knights[i];
    p.robberMoves = i % 4;
    p.dev.vp = 0;
  }
  g.players[4].dev.vp = 1;
  return g;
}

test('只有终局状态才生成结算排行榜，玩家与观众看到同一份结果', () => {
  const g = game(4);
  assert.equal(serialize(g, g.players[0].id).result, null);
  setup(g);
  assert.equal(serialize(g, null).result, null);

  const ended = finishedGame();
  const result = serialize(ended, ended.players[0].id).result;
  assert.deepEqual(result, serialize(ended, null).result);
  assert.equal(result.winner, 0);
  assert.equal(result.ranking.length, 8);
});

test('结算排行榜把冠军固定首位，其余按最终分数降序且同分并列', () => {
  const g = finishedGame();
  const result = serialize(g, g.players[0].id).result;
  assert.deepEqual(result.ranking.map(entry => entry.player), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(result.ranking.map(entry => entry.rank), [1, 2, 3, 3, 5, 5, 7, 8]);
  assert.deepEqual(result.ranking.map(entry => entry.vp), [10, 11, 8, 8, 6, 6, 5, 3]);
  assert.equal(result.ranking[0].player, result.winner, 'the official winner stays first even with a lower final VP');
});

test('每位玩家的得分构成与最终分数一致，并包含公开的关键数据', () => {
  const g = finishedGame();
  const result = serialize(g, g.players[0].id).result;
  for (const entry of result.ranking) {
    const { buildings, longestRoad, largestArmy, victoryPointCards } = entry.breakdown;
    assert.equal(buildings + longestRoad + largestArmy + victoryPointCards, entry.vp, `breakdown for P${entry.player}`);
    assert.equal(entry.breakdown.buildings, entry.stats.cities * 2 + entry.stats.settlements);
    assert.equal(entry.stats.roads, g.players[entry.player].roads.length);
    assert.equal(entry.stats.knightsPlayed, g.players[entry.player].knightsPlayed);
    assert.equal(entry.stats.robberMoves, g.players[entry.player].robberMoves);
  }
  const byPlayer = Object.fromEntries(result.ranking.map(entry => [entry.player, entry]));
  assert.deepEqual(byPlayer[0].breakdown, { buildings: 8, longestRoad: 0, largestArmy: 2, victoryPointCards: 0 });
  assert.deepEqual(byPlayer[1].breakdown, { buildings: 9, longestRoad: 2, largestArmy: 0, victoryPointCards: 0 });
  assert.deepEqual(byPlayer[4].breakdown, { buildings: 5, longestRoad: 0, largestArmy: 0, victoryPointCards: 1 });
});

test('冠军按获胜规则确定，其他人即使同分也不能共享冠军名次', () => {
  const g = finishedGame();
  g.players[2].dev.vp = 2;
  const result = serialize(g, g.players[0].id).result;
  const tiedWithWinner = result.ranking.find(entry => entry.player === 2);
  assert.equal(result.ranking[0].player, 0);
  assert.equal(result.ranking[0].rank, 1);
  assert.equal(tiedWithWinner.vp, 10);
  assert.equal(tiedWithWinner.rank, 3);
});

test('真实对局结束后，结果来自同一次序列化', () => {
  const g = game(2);
  setup(g);
  g.settings.targetVP = 3;
  g.rolled = true;
  g.players[1].dev.vp = 1;
  assert.equal(playerAct(g, g.players[0].id, { type: 'endTurn' }), null);
  const state = serialize(g, g.players[0].id);
  assert.equal(state.winner, 1);
  assert.equal(state.result.winner, 1);
  assert.equal(state.result.ranking[0].player, 1);
  assert.equal(state.result.ranking[0].vp, 3);
  assert.equal(state.result.ranking[0].rank, 1);
  assert.equal(state.result.ranking.length, 2);
});
