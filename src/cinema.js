const filmView = document.createElement('figure');
filmView.className = 'support-film';
filmView.setAttribute('aria-hidden','true');
const still = document.createElement('img');
still.alt = '';
const caption = document.createElement('figcaption');
filmView.append(still,caption);
field.append(filmView);
let filmTimeout;
const groundStills=['troops','rush','fighter'];
function orderStill(k) {
  return isFront() && supportStills[groundStills[k]] ? supportStills[groundStills[k]] : filmStills[k];
}
function showSupportFilm(k) {
  showFrontShot(orderStill(k),['步兵进驻','装甲抵达','空中支援'][k]);
}
function showFrontShot(image, action) {
  if (!image) return;
  window.clearTimeout(filmTimeout);
  filmView.classList.remove('playing');
  still.src = image;
  caption.textContent = names[sel] + '　／　' + action;
  void filmView.offsetWidth;
  filmView.classList.add('playing');
  filmTimeout = window.setTimeout(() => filmView.classList.remove('playing'), 2700);
}
function clearSupportFilm() {
  window.clearTimeout(filmTimeout);
  filmView.classList.remove('playing');
}
function setOrderStills() {
  orderButtons.forEach((button,k) => button.style.setProperty('--unit-still', 'url("' + orderStill(k) + '")'));
}
const equipmentCanvas = byId('modelCanvas');
const equipmentStill = byId('equipmentStill');
const equipmentView = byId('equipmentView');
let inspectMesh = false;
function setEquipmentView(useMesh) {
  inspectMesh = useMesh;
  equipmentStill.hidden = useMesh;
  equipmentView.textContent = useMesh ? '返回装备近景' : '查看 3D 模型';
  equipmentView.setAttribute('aria-pressed',String(useMesh));
}
const drawEquipment = chooseModel;
chooseModel = type => {
  drawEquipment(type);
  equipmentStill.src = filmStills[type === 'jet' ? 2 : 1];
};
equipmentView.onclick = () => setEquipmentView(!inspectMesh);
equipmentCanvas.addEventListener('pointerdown', () => setEquipmentView(true));
equipmentCanvas.addEventListener('keydown', e => {
  if (e.key.startsWith('Arrow')) setEquipmentView(true);
});
chooseModel('tank');
setEquipmentView(false);
