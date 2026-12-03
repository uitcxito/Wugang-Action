let mapScale = 1, mapX = 0, mapY = 0, mapDrag = null, mapDragged = false;
const field = cv.parentElement;
function placeMap() {
  const minX = cv.clientWidth * (1 - mapScale);
  const minY = cv.clientHeight * (1 - mapScale);
  mapX = Math.max(minX, Math.min(0, mapX));
  mapY = Math.max(minY, Math.min(0, mapY));
  cv.style.transform = 'translate(' + mapX + 'px,' + mapY + 'px) scale(' + mapScale + ')';
  field.classList.toggle('zoomed', mapScale > 1);
  byId('zoomReset').textContent = Math.round(mapScale * 100) + '%';
  byId('zoomOut').disabled = mapScale === 1;
  byId('zoomIn').disabled = mapScale === 2;
}
function zoomMap(scale) {
  const [x,y] = pins[sel] || [cv.clientWidth / 2, cv.clientHeight / 2];
  mapScale = Math.min(2, Math.max(1, scale));
  mapX = cv.clientWidth / 2 - x * mapScale;
  mapY = cv.clientHeight / 2 - y * mapScale;
  placeMap();
}
byId('zoomIn').onclick = () => zoomMap(mapScale + 0.5);
byId('zoomOut').onclick = () => zoomMap(mapScale - 0.5);
byId('zoomReset').onclick = () => zoomMap(1);
cv.addEventListener('pointerdown', event => {
  mapDragged = false;
  if (mapScale === 1 || !event.isPrimary) return;
  mapDrag = {x: event.clientX, y: event.clientY, left: mapX, top: mapY};
  cv.setPointerCapture(event.pointerId);
});
cv.addEventListener('pointermove', event => {
  if (!mapDrag || !event.isPrimary) return;
  const dx = event.clientX - mapDrag.x;
  const dy = event.clientY - mapDrag.y;
  if (!mapDragged && Math.hypot(dx, dy) < 5) return;
  mapDragged = true;
  mapX = mapDrag.left + dx;
  mapY = mapDrag.top + dy;
  placeMap();
});
cv.addEventListener('lostpointercapture', () => {mapDrag = null});
window.addEventListener('resize', placeMap);
placeMap();

let audioContext = null;
let soundOn = false;
const audioButton = byId('soundSwitch');
audioButton.onclick = async () => {
  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      audioButton.textContent = '音效不可用';
      audioButton.disabled = true;
      return;
    }
    audioContext = new Context();
  }
  soundOn = !soundOn;
  audioButton.textContent = soundOn ? '音效开' : '音效关';
  audioButton.setAttribute('aria-pressed', String(soundOn));
  if (soundOn) {
    await audioContext.resume();
    playCommand(0);
  } else {
    await audioContext.suspend();
  }
};
let noiseBuffer;
function playCommand(k) {
  if (!soundOn || !audioContext || audioContext.state !== 'running') return;
  const context = audioContext;
  const now = context.currentTime;
  function tone(delay, length, frequency, finish, level, waveform) {
    const source = context.createOscillator();
    const gain = context.createGain();
    const start = now + delay, stop = start + length;
    source.type = waveform;
    source.frequency.setValueAtTime(frequency,start);
    source.frequency.exponentialRampToValueAtTime(finish,stop);
    gain.gain.setValueAtTime(0.0001,start);
    gain.gain.exponentialRampToValueAtTime(level,start + length * .18);
    gain.gain.exponentialRampToValueAtTime(.0001,stop);
    source.connect(gain).connect(context.destination);
    source.onended = () => {source.disconnect();gain.disconnect()};
    source.start(start);
    source.stop(stop);
  }
  function rush(delay, length, from, to, level, peak) {
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1,Math.ceil(context.sampleRate * 2.5),context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = now + delay, stop = start + length;
    source.buffer = noiseBuffer;
    filter.type = 'lowpass';
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(from,start);
    filter.frequency.exponentialRampToValueAtTime(to,stop);
    gain.gain.setValueAtTime(0.0001,start);
    gain.gain.exponentialRampToValueAtTime(level,start+length*peak);
    gain.gain.exponentialRampToValueAtTime(0.0001,stop);
    source.connect(filter).connect(gain).connect(context.destination);
    source.onended = () => {source.disconnect();filter.disconnect();gain.disconnect()};
    source.start(start);
    source.stop(stop);
  }
  if (k === 0) {
    rush(0,.16,2400,900,.10,.20);
    tone(.06,.09,720,660,.045,'sine');
    tone(.18,.11,680,900,.040,'sine');
  } else if (k === 1) {
    tone(0,1.25,68,41,.125,'triangle');
    rush(0,1.2,690,220,.30,.28);
    for (let i=0; i<7; i++) rush(.13*i,.10,2200,290,.13,.16);
  } else {
    rush(0,1.65,4800,350,.29,.48);
    tone(.04,1.35,245,52,.055,'triangle');
    tone(.93,.68,75,34,.16,'sine');
    rush(.94,.77,1400,150,.34,.05);
  }
}
