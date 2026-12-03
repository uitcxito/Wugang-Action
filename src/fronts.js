const supportDefs = [
  {id:'light',facility:1,name:'轻型坦克',cost:2,interval:2,effect:'选区控制度 +24'},
  {id:'fighter',facility:2,name:'战斗机',cost:3,interval:2,effect:'反扑区控制度 +8，并抵消本轮反扑'},
  {id:'heli',facility:3,name:'武装直升机',cost:3,interval:3,effect:'选区与一个已接通的相邻争夺区各 +18'},
  {id:'bomber',facility:4,name:'轰炸机',cost:5,interval:4,effect:'选区控制度 +52；争夺任务另削减 2 敌方储备'}
];

const frontTerrains = {
  standard: {name:'城市街区',open:false,armor:36},
  field: [
    {name:'西岸营地',open:false,armor:36},
    {name:'开阔草甸',open:true,armor:44},
    {name:'林带边缘',open:false,armor:36},
    {name:'开阔高地',open:true,armor:44},
    {name:'密林小径',open:false,armor:28},
    {name:'丘陵公路',open:true,armor:44}
  ],
  raid: [
    {name:'集结坡地',open:false,armor:36},
    {name:'采石窄道',open:false,armor:28},
    {name:'开阔跑道',open:true,armor:44},
    {name:'干河床',open:true,armor:44},
    {name:'矿区窄路',open:false,armor:28},
    {name:'高原公路',open:true,armor:44}
  ]
};

function isFront() {
  return mission.id === 'field' || mission.id === 'raid';
}
function getTerrain(i) {
  return isFront() ? frontTerrains[mission.id][i] : frontTerrains.standard;
}
function armorGain(i) {
  return getTerrain(i).armor;
}
function enemyHeld(i) {
  return isFront() && i > 0 && frontState.enemyHold[i];
}

// Ties resolve by sector index so the preview remains identical when the player confirms.
function previewSecond(i, mode) {
  let best = -1, highest = -1;
  for (const [a,b] of edges) {
    const adjacent = a === i ? b : b === i ? a : -1;
    if (adjacent <= 0 || owned(adjacent)) continue;
    if (mode !== 'rush' && !reachable(adjacent)) continue;
    // Reward advancing an active contest, then favor a district closest to capture.
    const score = (v[adjacent] > 0 ? 110 : 0) + v[adjacent];
    if (score > highest || (score === highest && adjacent < best)) {
      highest = score;
      best = adjacent;
    }
  }
  return best;
}
function supportLock(id) {
  const support = supportDefs.find(item => item.id === id);
  if (!support) return '未知支援';
  if (end) return '行动已结束';
  if (!owned(support.facility)) return '需完全控制' + names[support.facility];
  if (frontState.lastSortie === turn) return '本轮设施支援已用';
  if (turn < frontState.ready[id]) return '第 ' + frontState.ready[id] + ' 回合就绪';
  if (!reachable(sel)) return '目标尚未接通';
  if (id === 'fighter') {
    if (sel !== threat) return '请选择本轮反扑区';
    if (shield[sel]) return '本轮反扑已经抵消';
  } else if (owned(sel)) {
    return '请选择待夺取的区域';
  }
  if (cp < support.cost) return '需 ' + support.cost + ' 指挥点';
  return '';
}
function rushLock() {
  if (!isFront()) return '仅在野外与突袭任务开放';
  if (end) return '行动已结束';
  if (turn < frontState.rushReady) return '第 ' + frontState.rushReady + ' 回合就绪';
  if (!reachable(sel)) return '目标尚未接通';
  if (owned(sel)) return '请选择待夺取的区域';
  if (!getTerrain(sel).open) return '需从开阔地形发起';
  if (previewSecond(sel,'rush') < 0) return '没有相邻的待夺区域';
  if (cp < 5) return '需 5 指挥点';
  return '';
}
function addFrontProgress(i, gain) {
  const before = v[i];
  v[i] = Math.min(100, before + gain);
  return names[i] + ' ' + before + '% → ' + v[i] + '%';
}
function useSupport(id) {
  if (supportLock(id)) return false;
  const support = supportDefs.find(item => item.id === id);
  const before = v.slice();
  const secondary = id === 'heli' ? previewSecond(sel,'heli') : -1;
  const gain = {light:24,fighter:8,heli:18,bomber:52}[id];
  cp -= support.cost;
  frontState.lastSortie = turn;
  frontState.ready[id] = turn + support.interval;
  stats.special[id]++;
  const changes = [addFrontProgress(sel,gain)];
  if (secondary >= 0) changes.push(addFrontProgress(secondary,gain));
  if (id === 'fighter') shield[sel] = true;
  let reserveReport = '';
  if (id === 'bomber' && isFront()) {
    const beforeReserves = frontState.reserves;
    frontState.reserves = Math.max(0, beforeReserves - 2);
    reserveReport = '敌方储备 ' + beforeReserves + ' → ' + frontState.reserves + '。';
  }
  const k = id === 'light' ? 1 : 2;
  fx = {k,i:sel,t:performance.now(),kind:id};
  if (id === 'heli') fx.second = secondary;
  trackTerritory(before);
  showFrontShot(supportStills[id],support.name);
  playCommand(k);
  update(support.name + '已抵达。' + changes.join('，') + '。' + (id === 'fighter' ? '本轮反扑已抵消。' : reserveReport));
  return true;
}
function useRush() {
  if (rushLock()) return false;
  const before = v.slice(), other = previewSecond(sel,'rush');
  cp -= 5;
  frontState.rushReady = turn + 3;
  stats.special.rush++;
  const result = addFrontProgress(sel,36) + '，' + addFrontProgress(other,20);
  fx = {k:1,i:sel,t:performance.now(),kind:'rush',second:other};
  trackTerritory(before);
  showFrontShot(supportStills.rush,'装甲突进');
  playCommand(1);
  update('装甲突进完成。' + result + '。');
  return true;
}
function enemyPower() {
  if (!isFront()) return 25;
  const hasFacility = supportDefs.some(support => enemyHeld(support.facility));
  return turn % 3 === 0 && frontState.reserves >= 3 && hasFacility ? 38 : 28;
}
function settleEnemyControl(before, target) {
  if (!isFront()) return;
  for (let i = 1; i < v.length; i++) {
    if (v[i] >= 60) frontState.enemyHold[i] = false;
    else if (i === target && v[i] <= 15 && !frontState.enemyHold[i]) {
      frontState.enemyHold[i] = true;
      inf[i] = 0;
    }
  }
}
function advanceEnemyReserve(spent) {
  if (isFront()) frontState.reserves = Math.min(5, Math.max(0,frontState.reserves - spent) + 1);
}
function chooseEnemyTarget(previous) {
  const allFronts = [1,2,3,4,5].filter(i => reachable(i));
  const contested = allFronts.filter(i => v[i] > 0 || inf[i] > 0);
  const candidates = contested.length ? contested : allFronts;
  if (!candidates.length) return previous;
  const recentlyCaptured = new Set(stats.history.filter(event =>
    event.captured && event.turn >= turn-2).map(event=>event.i));
  const weights = candidates.map(i => {
    let weight = 1;
    if (i < 5) weight += 2;
    if (!owned(i) && v[i] > 0) weight += 3;
    if (owned(i) && recentlyCaptured.has(i)) weight += 3;
    return i === previous ? weight * .55 : weight;
  });
  let pick = Math.random() * weights.reduce((total,n) => total+n, 0);
  for (let j=0;j<candidates.length;j++) {
    pick -= weights[j];
    if (pick < 0) return candidates[j];
  }
  return candidates[candidates.length-1];
}
