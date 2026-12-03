// Keep the existing labels array shared with the map and the command buttons.
let battleOutcome=null;
const cityNames = names.slice();
const theaterNames = {
  field:['西岸营地','牧原机务段','柳湾野机场','东堤起降场','谷仓补给站','高地庄园'],
  raid:['西岭营地','红岩修理厂','砂海机场','河床前哨','采石转运站','台地指挥所']
};
function setTheaterNames() {
  setOrderStills();
  names.splice(0,names.length,...(theaterNames[mission.id] || cityNames));
  sectorButtons.forEach((button,i) => {
    button.textContent = letter(i) + ' ' + names[i];
    button.title = names[i];
  });
}
function initialFrontState() {
  const enemyHold = [false,false,false,false,false,false];
  if (isFront()) {
    for (const i of [2,3,4,5]) enemyHold[i] = !owned(i);
  }
  return {lastSortie:-10,ready:{light:1,fighter:1,heli:1,bomber:1},rushReady:1,reserves:3,enemyHold};
}
function emptySpecialCounts() {
  return {light:0,fighter:0,heli:0,bomber:0,rush:0,transfer:0};
}
function frontStateValid(data, special, time) {
  const within = (n,max,min=0) => Number.isInteger(n) && n>=min && n<=max;
  if (!data || !special || !Array.isArray(data.enemyHold) || data.enemyHold.length!==6 ||
      data.enemyHold[0]!==false || !data.enemyHold.every(n=>typeof n==='boolean') ||
      !within(data.lastSortie,time,-10) || !within(data.reserves,5) ||
      !within(data.rushReady,time+3,1) || !data.ready) return false;
  return supportDefs.every(s=>within(data.ready[s.id],time+s.interval,1)) &&
         Object.keys(emptySpecialCounts()).every(k=>within(special[k],128));
}
const supportCards = supportDefs.map(support => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.support = support.id;
  const picture = document.createElement('img');
  picture.src = supportStills[support.id];
  picture.alt = '';
  picture.className = 'strategic-picture';
  const label = document.createElement('strong');
  label.textContent = letter(support.facility) + '　' + support.name + ' · ' + support.cost + ' 点';
  const description = document.createElement('span');
  const state = document.createElement('small');
  button.append(picture,label,description,state);
  button.onclick = () => useSupport(support.id);
  byId('strategicOrders').append(button);
  return {button,description,state};
});
byId('rushOrder').onclick = useRush;
function transferSource(i) {
  if (!isFront() || inf[i] || end || i===0 || !reachable(i)) return -1;
  const neighbors = edges.flatMap(([a,b])=>a===i?[b]:b===i?[a]:[]);
  const sources = neighbors.filter(j=>inf[j]>0 && !enemyHeld(j));
  sources.sort((a,b)=> Number(a===threat)-Number(b===threat) || v[b]-v[a] || a-b);
  return sources[0] ?? -1;
}
function transferInfantry() {
  const from = transferSource(sel);
  if (from<0 || cp<1) return;
  inf[from]--; inf[sel]++; cp--; stats.special.transfer++;
  fx={k:0,i:sel,t:performance.now()};
  playCommand(0);
  update(names[from]+'的步兵已调往'+names[sel]+'。原阵地失去每轮推进。');
}
byId('transferOrder').onclick = transferInfantry;
function renderStrategy() {
  const front = isFront();
  const facility = supportDefs.find(s=>s.facility===sel);
  let role = '';
  if (sel===1) role = '控制后每轮补给 +1。';
  if (sel===2) role = '控制后基础空袭整备缩短至 1 回合。';
  if (facility) role += '完全控制后可调动' + facility.name + '。';
  if (front) byId('bonus').textContent = role || (sel===0 ? '己方起始营地，始终安全。' : '夺取此地，并控制其余五个据点即可获胜。');
  else if (facility) byId('bonus').textContent += ' 解锁' + facility.name + '。';
  const ownership = owned(sel) ? '我方控制' : enemyHeld(sel) ? '敌方控制' : '争夺中';
  byId('frontIntel').textContent = front ? getTerrain(sel).name+' · '+ownership+'　／　装甲推进 +'+armorGain(sel) : '';
  byId('terrainRule').textContent = front ? '开阔地装甲 +44，可发起双点突进　·　每据点最多驻扎 1 队步兵' : '';
  byId('enemyLegend').hidden = !front;
  byId('enemyPlan').textContent = front && !end ? '预计控制度 −'+enemyPower()+'　·　敌军储备 '+frontState.reserves+'/5' +
    (enemyPower()===38?'　·　设施支援已集结':'') : '';
  byId('mapCode').textContent = mission.id==='field' ? 'WILLOW FLOODPLAIN' : mission.id==='raid' ? 'RED MESA BASIN' : 'FOGHARBOR CITY';
  byId('sortieStatus').textContent = '指挥点 '+cp+' / 8　·　设施出动 '+(frontState.lastSortie===turn?'0':'1')+' / 1';
  supportDefs.forEach((s,k)=>{
    const {button,description,state} = supportCards[k];
    const lock = supportLock(s.id);
    let detail = s.effect;
    if (s.id==='bomber') detail = front ? '选区 +52，敌军储备 −2' : '选区控制度 +52';
    if (s.id==='heli') {
      const other=previewSecond(sel,'heli');
      detail = other>=0 ? '选区和 '+letter(other)+' '+names[other]+' 各 +18' : '选区 +18，暂无可支援邻区';
    }
    description.textContent = detail;
    state.textContent = lock || '可出动 · 间隔 '+s.interval+' 回合';
    button.disabled = Boolean(lock);
    button.title = detail+'。出动后间隔 '+s.interval+' 回合。'+(lock||'');
  });
  const rush=byId('rushOrder'), transfer=byId('transferOrder');
  byId('mobileOps').hidden = !front;
  if (front) {
    const reason = rushLock();
    const other = previewSecond(sel,'rush');
    rush.disabled = Boolean(reason);
    byId('rushHint').textContent = (reason ? reason+'。' : '') +
      (other>=0 && getTerrain(sel).open ? letter(sel)+' +36 / '+letter(other)+' '+names[other]+' +20。' : '开阔据点 +36，邻区 +20。')+'间隔 3 回合。';
    const source = transferSource(sel);
    transfer.disabled = source<0 || cp<1;
    byId('transferHint').textContent = source>=0 ? '从 '+letter(source)+' '+names[source]+' 调 1 队到 '+letter(sel)+'。' : '可从相邻据点调来驻军，原据点失去驻军加成。';
  }
  sectorButtons.forEach((btn,i)=>btn.dataset.enemy=String(enemyHeld(i)));
}
for (const id of ['field','raid']) {
  byId('pick-'+id).onclick = () => {
    markMission(missions.find(item=>item.id===id));
    byId('missionDialog').showModal();
  };
}
