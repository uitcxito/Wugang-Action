const missions = [
  {id:'standard', name:'港城登陆', limit:16, base:0, points:6, target:1, enemy:2,
    brief:'从西港登陆。先夺车站增加补给，或先抢机场缩短空袭整备。'},
  {id:'night', name:'夜航窗口', limit:12, base:2, points:5, target:2, enemy:2,
    brief:'机场已接管，首轮即遭反扑。控制机场时，夜航空袭只消耗 3 点。'},
  {id:'rail', name:'破晓班列', limit:11, base:1, points:4, target:1, enemy:1,
    brief:'沿铁路推进。守住车站，进入第 3、6、9 回合时各有 2 点列车补给。'},
  {id:'field', name:'柳湾田野争夺', limit:16, base:1, points:6, target:3, enemy:1,
    brief:'机务段已接管，首轮有敌军反扑。调轻坦争夺东堤，或留守机务段保住支援。'},
  {id:'raid', name:'赤岭装甲突袭', limit:16, base:0, points:7, target:2, enemy:1,
    brief:'修理厂与砂海机场已有推进。可从开阔跑道发起双点突进，或集中兵力先夺一处设施。'}
];
let mission = missions[0], pendingMission = mission;
let changedDistricts = [], stats, frontState;
const SAVE_KEY = 'fogharbor.campaign.v1';
function orderCost(k) {
  return k === 2 && mission.id === 'night' && owned(2) ? 3 : cost[k];
}
function trackTerritory(before) {
  settleEnemyControl(before,-1);
  const events = [];
  v.forEach((value,i) => {
    const captured = value === 100;
    if (captured === (before[i] === 100)) return;
    events.push({i,at:performance.now(),captured});
    stats.history.push({i,turn,captured});
  });
  changedDistricts = changedDistricts.filter(event => performance.now()-event.at < 2400).concat(events);
}
function saveGame() {
  const state = {version:2, frontState, mission:mission.id, v, inf, shield, cp, turn, sel, threat, end,
    lastStrike, stats, log:byId('log').textContent};
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    byId('saveState').textContent = '进度已存至本机';
  } catch {
    byId('saveState').textContent = '本机存储不可用';
  }
}
function loadGame() {
  let state;
  try { state = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return false; }
  if (!state || ![1,2].includes(state.version)) return false;
  const scenario = missions.find(item => item.id === state.mission);
  if (!scenario) return false;
  const int = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
  const six = (list, valid) => Array.isArray(list) && list.length === 6 && list.every(valid);
  if (!six(state.v, n => int(n,0,100)) || state.v[0] !== 100 ||
      !six(state.inf, n => int(n,0,100)) || !six(state.shield, b => typeof b === 'boolean') ||
      !int(state.turn,1,scenario.limit) || !int(state.cp,0,8) || !int(state.sel,0,5) ||
      !int(state.threat,1,5) || !int(state.lastStrike,-2,state.turn) || typeof state.end !== 'boolean' ||
      typeof state.log !== 'string' || !state.stats || !Array.isArray(state.stats.orders) ||
      state.stats.orders.length !== 3 || !state.stats.orders.every(n => int(n,0,128)) ||
      !int(state.stats.stopped,0,scenario.limit) || !Array.isArray(state.stats.history) ||
      !state.stats.history.every(e => e && int(e.turn,1,state.turn) && int(e.i,1,5) && typeof e.captured === 'boolean')) return false;
  if (state.version===1 && ['field','raid'].includes(scenario.id)) return false;
  if (state.version===2 && !frontStateValid(state.frontState,state.stats.special,state.turn)) return false;
  mission = scenario;
  setTheaterNames();
  ({v, inf, shield, cp, turn, sel, threat, end, lastStrike, stats} = state);
  frontState = state.version===2 ? state.frontState : initialFrontState();
  if (state.version===1) stats.special=emptySpecialCounts();
  changedDistricts = [];
  fx = null;
  update(state.log);
  return true;
}
function openReport() {
  if (!end) return;
  const victory = v.every(n => n === 100);
  const captures = stats.history.filter(e => e.captured);
  const losses = stats.history.length - captures.length;
  byId('reportTitle').textContent = victory ? (isFront()?'全战区接管':'全城接管') : '行动时限已到';
  byId('reportSummary').textContent = mission.name + '　／　第 ' + turn + ' 回合　／　控制 ' + v.filter(n => n === 100).length + ' 个据点';
  const list = byId('reportStats');
  list.replaceChildren();
  const lines = [
    '支援记录　步兵 ' + stats.orders[0] + ' 队 · 装甲 ' + stats.orders[1] + ' 次 · 空袭 ' + stats.orders[2] + ' 次',
    '阵地变化　夺取 ' + captures.length + ' 次 · 失守 ' + losses + ' 次 · 压制反扑 ' + stats.stopped + ' 次'
  ];
  const special = [...supportDefs.map(s=>[s.id,s.name]),['rush','装甲突进'],['transfer','驻军调防']].filter(([key])=>stats.special[key]>0);
  if (special.length) lines.push('设施与机动　'+special.map(([key,label])=>label+' '+stats.special[key]+' 次').join(' · '));
  if (captures.length) lines.push('推进顺序　' + captures.map(e => 'R' + e.turn + ' ' + names[e.i]).join(' → '));
  if (!victory) lines.push('尚待控制　' + names.filter((_,i) => !owned(i)).join('、'));
  for (const line of lines) {
    const item = document.createElement('li');
    item.textContent = line;
    list.append(item);
  }
  if (!byId('reportDialog').open) byId('reportDialog').showModal();
}
const optionsBox = byId('missionOptions');
for (const scenario of missions) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.id = scenario.id;
  const title = document.createElement('strong');
  title.textContent = scenario.name + '　·　' + scenario.limit + ' 回合';
  const description = document.createElement('span');
  description.textContent = scenario.brief;
  button.append(title,description);
  button.onclick = () => markMission(scenario);
  optionsBox.append(button);
}
function markMission(scenario) {
  pendingMission = scenario;
  for (const button of optionsBox.children) button.setAttribute('aria-pressed', String(button.dataset.id === scenario.id));
}
byId('missionOpen').onclick = () => {
  markMission(mission);
  byId('missionDialog').showModal();
};
byId('missionCancel').onclick = () => byId('missionDialog').close();
byId('missionStart').onclick = () => {
  mission = pendingMission;
  byId('missionDialog').close();
  reset();
};
byId('reportClose').onclick = () => byId('reportDialog').close();
byId('reportOpen').onclick = openReport;
byId('reportReplay').onclick = () => {
  byId('reportDialog').close();
  reset();
};
