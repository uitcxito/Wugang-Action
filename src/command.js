const byId = id => document.getElementById(id);
const cv = document.querySelector('canvas');
const g = cv.getContext('2d');
const names = ['西港码头', '旧城车站', '滨海机场', '中央广场', '金融中心', '市政大厦'];
const loc = [[1,5], [2,3], [4,5], [4,2], [6,3], [6,0]];
const edges = [[0,1], [0,2], [1,3], [2,4], [3,4], [3,5], [4,5]];
const cost = [2, 3, 4];
const commandNames = ['部署步兵', '装甲推进', '呼叫空袭'];
const gains = [8, 36, 48];
const sectorIntel = [
  '指挥总部。西港始终在我方控制下。',
  '铁路运输。控制车站后，每轮补给从 4 点升至 5 点。',
  '航空整备。控制机场后，空袭可在下一回合再次出动。',
  '通往金融中心和市政大厦的交汇点。',
  '连接机场、广场和市政大厦的东岸枢纽。',
  '行政核心。占领这里后，仍需确保其余城区全部在手。'
];
let v, inf, shield, cp, turn, sel, threat, end, lastStrike, fx, pins = [];
const letter = i => String.fromCharCode(65 + i);
const owned = i => v[i] === 100;
function reachable(i) {
  return v[i] > 0 || edges.some(([a,b]) => (a === i && owned(b)) || (b === i && owned(a)));
}
function nextAirTurn() {
  return lastStrike + (owned(2) ? 1 : 2);
}
function canIssue(k) {
  if (end || !reachable(sel) || cp < orderCost(k)) return false;
  if (k===0 && isFront() && inf[sel]>=1) return false;
  if (owned(sel) && (sel !== threat || k === 1 || shield[sel])) return false;
  return k !== 2 || turn >= nextAirTurn();
}
function selectDistrict(i) {
  if (!Number.isInteger(i) || i < 0 || i >= names.length) return;
  sel = i;
  update();
}
function reset() {
  setTheaterNames();
  v = [100, 0, 0, 0, 0, 0];
  inf = Array(6).fill(0);
  shield = Array(6).fill(false);
  v[mission.base] = 100;
  if (mission.id==='raid') { v[1]=26; v[2]=38; }
  frontState=initialFrontState();
  cp = mission.points;
  stats = {orders:[0,0,0], stopped:0, history:[], special:emptySpecialCounts()};
  changedDistricts = [];
  turn = 1;
  sel = mission.target;
  threat = mission.enemy;
  end = false;
  lastStrike = -2;
  fx = null;
  battleOutcome=null;
  clearSupportFilm();
  zoomMap(1);
  update(mission.brief);
}
function issueOrder(k) {
  if (!Number.isInteger(k) || k < 0 || k > 2 || !canIssue(k)) return;
  const previous = v.slice();
  const before = v[sel];
  stats.orders[k]++;
  cp -= orderCost(k);
  if (k === 0) inf[sel]++;
  if (k === 2) {
    lastStrike = turn;
    shield[sel] = true;
  }
  v[sel] = Math.min(100, before + (k===1 ? armorGain(sel) : gains[k]));
  fx = {k, i: sel, t: performance.now()};
  let result = names[sel] + '控制度 ' + before + '% → ' + v[sel] + '%。';
  if (k === 0) result += '该区每轮推进 +' + inf[sel] * 16 + '。';
  if (k === 2 && threat === sel) result += '本轮反扑已压制。';
  if (before < 100 && owned(sel)) result += '已夺取城区。';
  trackTerritory(previous);
  if (k === 1 || k === 2) chooseModel(k === 1 ? 'tank' : 'jet');
  showSupportFilm(k);
  playCommand(k);
  update(commandNames[k] + '已执行。' + result);
}
function advanceTurn() {
  if (end) return openReport();
  const before = v.slice();
  const target = threat;
  clearSupportFilm();
  const power=enemyPower();
  v = v.map((value, i) => {
    const retaliation = i === threat && !shield[i] ? power : 0;
    return Math.max(0, Math.min(100, value + inf[i] * 16 - retaliation));
  });
  let result = names[target] + (shield[target] ? '的反扑被压制。' : '遭遇反扑。');
  for (let i = 1; i < v.length; i++) {
    if (before[i] < 100 && owned(i)) result += '已夺取' + names[i] + '。';
    if (before[i] === 100 && !owned(i)) result += names[i] + '失守。';
  }
  const wasHostile=enemyHeld(target);
  settleEnemyControl(before,shield[target]?-1:target);
  if (isFront()) {
    battleOutcome={i:target,t:performance.now(),text:shield[target]?'反扑已拦截':'敌军反扑 −'+power};
  }
  if (!wasHostile && enemyHeld(target)) result+=names[target]+'被敌军夺回。';
  advanceEnemyReserve(power===38?3:0);
  trackTerritory(before);
  if (shield[target]) stats.stopped++;
  shield.fill(false);
  if (v.every(value => value === 100) || turn === mission.limit) {
    end = true;
  } else {
    turn++;
    const train = mission.id === 'rail' && owned(1) && turn % 3 === 0;
    const income = (owned(1) ? 5 : 4) + (train ? 2 : 0);
    if (train) result += '班列到站。';
    const received = Math.min(income, 8 - cp);
    cp += received;
    result += '指挥点 +' + received + '。';
    // Focus the next response on contested or exposed districts.
    const fronts = [1,2,3,4,5].filter(i => reachable(i) && i !== target);
    threat = isFront() ? chooseEnemyTarget(target) : fronts[Math.floor(Math.random() * fronts.length)] ?? target;
  }
  update(result);
}
const sectorButtons = names.map((name, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = letter(i) + ' ' + name;
  button.title = name;
  button.onclick = () => {
    selectDistrict(i);
    if (mapScale > 1) zoomMap(mapScale);
  };
  byId('districtList').append(button);
  return button;
});
const orderButtons = commandNames.map((name,k) => {
  const button = document.createElement('button');
  button.type = 'button';
  const label = document.createElement('span');
  label.textContent = name;
  const amount = document.createElement('span');
  amount.textContent = cost[k] + ' 点';
  button.append(label, amount);
  button.onclick = () => issueOrder(k);
  byId('orders').append(button);
  return button;
});
function update(message) {
  const previouslyFinished = !byId('reportOpen').hidden;
  const total = v.filter(value => value === 100).length;
  if (total === 6) end = true;
  byId('missionName').textContent = mission.name;
  byId('sector').textContent = letter(sel) + ' ／ ' + names[sel];
  byId('intel').textContent = '控制度 ' + v[sel] + '%　·　步兵 ' + inf[sel] + ' 队';
  byId('meter').value = v[sel];
  byId('power').textContent = '指挥点　' + cp + ' / 8';
  byId('bonus').textContent = sectorIntel[sel];
  byId('roundTag').textContent = String(turn).padStart(2, '0') + ' / ' + mission.limit;
  byId('ownedTag').textContent = String(total).padStart(2, '0') + ' / 06';
  byId('bonusList').textContent = '每轮补给 +' + (owned(1) ? '5（含铁路 +1）' : '4') + '　·　' + (owned(2) ? '机场整备 1 回合' : '后方整备 2 回合');
  if (mission.id === 'night') byId('bonusList').textContent += '　·　夜航 ' + orderCost(2) + ' 点';
  if (mission.id === 'rail') {
    const arrival = Math.ceil((turn + 1) / 3) * 3;
    byId('bonusList').textContent += arrival <= 9 ? '　·　班列 R' + arrival + ' 到站' : '　·　班列已结束';
  }
  byId('cooldown').textContent = turn >= nextAirTurn() ? '空袭就绪' : '空袭整备至第 ' + nextAirTurn() + ' 回合';
  byId('statusText').textContent = end ? (total === 6 ? '行动成功 · 六处据点已控制' : '行动结束 · 未能按时控制六处据点') : '本轮反扑　' + letter(threat) + ' ／ ' + names[threat] + (shield[threat] ? '（已压制）' : '');
  let hint = '步兵立即 +8，每轮 +16。装甲 +'+armorGain(sel)+'，空袭 +48。';
  if (!reachable(sel)) hint = '先控制相邻的连线据点，即可向这里推进。';
  else if (sel === threat) hint = shield[sel] ? '空中支援已抵消本轮反扑。' : '敌方本轮反扑 −'+enemyPower()+'。空袭可抵消此次损失。';
  else if (owned(sel)) hint = '据点已控制。选择相邻据点继续推进。';
  byId('tip').textContent = end ? '本次行动已结束。可重新指挥，再试一条路线。' : hint;
  byId('next').hidden = end;
  byId('reportOpen').hidden = !end;
  byId('next').textContent = '结束回合 →';
  sectorButtons.forEach((button,i) => {
    button.setAttribute('aria-pressed', String(i === sel));
    button.setAttribute('aria-label', letter(i) + ' ' + names[i] + '，控制度 ' + v[i] + '%');
    button.dataset.owned = String(owned(i));
  });
  orderButtons.forEach((button,k) => {
    button.disabled = !canIssue(k);
    button.lastElementChild.textContent = orderCost(k) + ' 点';
  });
  renderStrategy();
  if (end) message = total === 6 ? '行动成功。第 ' + turn + ' 回合，六处据点全部接入指挥网。' : '行动时限已到。最终控制 ' + total + ' / 6 个据点。';
  if (message) byId('log').textContent = message;
  saveGame();
  if (end && !previouslyFinished) openReport();
}
byId('next').onclick = advanceTurn;
cv.addEventListener('click', event => {
  if (mapDragged || !pins.length) return;
  const rect = cv.getBoundingClientRect();
  const distance = pins.map(([x,y]) => Math.hypot((event.clientX - rect.left) / mapScale - x, (event.clientY - rect.top) / mapScale - y));
  const nearest = distance.indexOf(Math.min(...distance));
  if (distance[nearest] <= 32) selectDistrict(nearest);
});
