const cityScene = {
  image: null,
  width: 0,
  height: 0,
  density: 0,
  scale: 0,
  project: null,
  missionId: '',
  asset: null,
  plate: null,
  cloud: null,
  lastTime: -100,
  key: ''
};

// Ground contacts expressed as fractions of the photographic plate.
const photoLandmarks = [[.115,.657],[.255,.445],[.423,.792],[.549,.473],[.744,.558],[.846,.317]];
const countrysideLandmarks = {
  field:[[.105,.791],[.169,.422],[.352,.747],[.583,.488],[.809,.515],[.890,.242]],
  raid:[[.13,.69],[.20,.43],[.44,.72],[.54,.43],[.80,.55],[.875,.211]]
};

function missionPhoto(id){
  const image=countrysideLandmarks[id]
    ? (typeof terrainArt==='undefined'?null:terrainArt[id])
    : (typeof battleArt==='undefined'?null:battleArt);
  return image && image.complete && image.naturalWidth>0 ? image : null;
}

// A low-cost contour map is usable while its matching terrain photo decodes.
function countrysideChart(id){
  const chart=document.createElement('canvas'),w=chart.width=960,h=chart.height=540;
  const c=chart.getContext('2d'),farm=id==='field';
  c.fillStyle=farm?'#46584b':'#625f55';c.fillRect(0,0,w,h);
  if(farm){
    const colors=['#67755c','#818461','#526b53','#6a7758','#738365','#7e8161'];
    c.save();c.transform(1,.1,-.32,.76,0,0);
    for(let x=-1;x<20;x++)for(let y=-3;y<15;y++){
      const px=x*83,py=y*63;
      c.fillStyle=colors[Math.abs(x*7+y*3+x*y)%colors.length];
      c.fillRect(px+2,py+2,79,59);
      c.fillStyle='#d5cc9818';
      for(let j=0;j<9;j++)c.fillRect(px+5,py+6+j*6,72,1);
    }
    c.restore();
    c.beginPath();c.moveTo(35,0);c.bezierCurveTo(420,105,220,270,596,369);
    c.bezierCurveTo(753,433,681,512,800,540);c.strokeStyle='#94a39a';c.lineWidth=24;c.stroke();
    c.strokeStyle='#516f71';c.lineWidth=16;c.stroke();
  }else{
    for(let j=0;j<43;j++){
      c.beginPath();for(let x=0;x<=w;x+=8){
        const y=-115+j*17+38*Math.sin(x*.009+j*.08)+21*Math.sin(x*.017+j*.23);
        if(x===0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.lineWidth=j%5===0?2:1;c.strokeStyle=j%5===0?'#acaa8d':'#8b8b78';c.stroke();
    }
  }
  return chart;
}

function paintPhotographicCity(c, scene, w, h, art) {
  const iw=art.naturalWidth||art.width, ih=art.naturalHeight||art.height;
  // Limit cropping to the empty edges, including in a narrow portrait viewport.
  const safeWidth=countrysideLandmarks[scene.missionId]? .96 : .86;
  const fit=Math.min(Math.max(w/iw,h/ih),w/(iw*safeWidth),h/(ih*.82));
  const dw=iw*fit, dh=ih*fit, left=(w-dw)*.5, top=(h-dh)*.5;
  const point=(u,v)=>[left+u*dw,top+v*dh];
  scene.plate={left,top,dw,dh,point};
  const scale=scene.scale=Math.min(dw/14.6,dh/7.9);
  const physical=(countrysideLandmarks[scene.missionId]||photoLandmarks).map(([u,v])=>point(u,v));
  // Blend local ground-plane projections between the six landmark anchors.
  // Commands and permanent units stay attached to the same place as its pin.
  scene.project=(x,y,z=0)=>{
    let weight=0,ax=0,ay=0;
    for(let i=0;i<loc.length;i++){
      const dx=x-loc[i][0]-.48, dy=y-loc[i][1]-.46;
      const share=1/Math.max(.00000001,(dx*dx+dy*dy)**2);
      ax+=share*(physical[i][0]+(dx-dy)*scale*.82);
      ay+=share*(physical[i][1]+(dx+dy)*scale*.41);
      weight+=share;
    }
    return [ax/weight,ay/weight-z*scale];
  };
  c.fillStyle='#101a20';c.fillRect(0,0,w,h);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // Reflect and defocus the overscan on tall screens, leaving the plate sharp.
  if(top>0){
    const sample=Math.min(ih*.1,top/fit);
    c.save();c.filter='blur(4px)';c.translate(0,top);c.scale(1,-1);
    c.drawImage(art,0,0,iw,sample,left,-3,dw,top+8);c.restore();
    c.save();c.filter='blur(4px)';c.translate(0,top+dh);c.scale(1,-1);
    c.drawImage(art,0,ih-sample,iw,sample,left,-top-5,dw,top+8);c.restore();
  }
  if(left>0){
    const sample=Math.min(iw*.1,left/fit);
    c.save();c.filter='blur(4px)';c.translate(left,0);c.scale(-1,1);
    c.drawImage(art,0,0,sample,ih,-3,top,left+8,dh);c.restore();
    c.save();c.filter='blur(4px)';c.translate(left+dw,0);c.scale(-1,1);
    c.drawImage(art,iw-sample,0,sample,ih,-left-5,top,left+8,dh);c.restore();
  }
  c.drawImage(art,left,top,dw,dh);
  const night=scene.missionId==='night',dawn=scene.missionId==='rail';
  if(night){
    c.globalCompositeOperation='multiply';c.fillStyle='#6583ae';c.fillRect(0,0,w,h);
  }
  c.globalCompositeOperation='soft-light';
  const film=c.createLinearGradient(dawn?w:0,0,dawn?w*.12:w*.79,h);
  if(night){film.addColorStop(0,'#526990');film.addColorStop(1,'#315878');}
  else if(dawn){film.addColorStop(0,'#ffce92');film.addColorStop(.53,'#e9ad77');film.addColorStop(1,'#778ea1');}
  else if(scene.missionId==='field'){film.addColorStop(0,'#b6bfa5');film.addColorStop(1,'#7c8e89');}
  else if(scene.missionId==='raid'){film.addColorStop(0,'#c3ad91');film.addColorStop(1,'#89969d');}
  else{film.addColorStop(0,'#c5afa0');film.addColorStop(.5,'#99a3a8');film.addColorStop(1,'#607c8b');}
  c.fillStyle=film;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';
  if(dawn){
    const ray=c.createRadialGradient(w*.92,0,0,w*.92,0,w*.72);
    ray.addColorStop(0,'#ffdc994d');ray.addColorStop(.6,'#ffcc8813');ray.addColorStop(1,'#ffd39b00');
    c.fillStyle=ray;c.fillRect(0,0,w,h);
  }
  const edge=c.createRadialGradient(w*.5,h*.52,Math.min(w,h)*.28,w*.5,h*.52,Math.max(w,h)*.72);
  edge.addColorStop(0,'#08151d00');edge.addColorStop(.74,'#08151d08');edge.addColorStop(1,'#06152080');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
  if(night){
    // The far runway markings converge in the photograph's perspective.
    for(let k=0;k<16;k++){
      const u=k/15;
      for(const [nearX,nearY,farX,farY] of [[.331,.879,.588,.628],[.389,.886,.611,.628]]){
        const [x,y]=point(nearX+(farX-nearX)*u,nearY+(farY-nearY)*u);
        const r=Math.max(1.5,scene.scale*(.045-.025*u));
        const glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#cbf4ffd9');glow.addColorStop(.25,'#86d2fa77');glow.addColorStop(1,'#70c6ff00');
        c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
      }
    }
  }
  // Darkening the extensions creates a soft frame on portrait screens.
  if(top>0){
    const ends=c.createLinearGradient(0,0,0,h),stop=top/h;
    ends.addColorStop(0,'#061019cf');ends.addColorStop(stop,'#06101914');
    ends.addColorStop(1-stop,'#06101914');ends.addColorStop(1,'#061019db');
    c.fillStyle=ends;c.fillRect(0,0,w,h);
  }
}

function citySmokeTexture(){
  const cloud=document.createElement('canvas');cloud.width=120;cloud.height=100;
  const c=cloud.getContext('2d');
  for(let k=0;k<17;k++){
    const phase=k*2.399, offset=12+9*Math.sin(k*.84);
    const x=58+Math.cos(phase)*offset,y=51+Math.sin(phase)*offset*.69;
    const r=15+(Math.sin(k*4.7)+1)*7, glow=c.createRadialGradient(x-r*.12,y-r*.25,0,x,y,r);
    glow.addColorStop(0,'rgba(177,170,147,.29)');glow.addColorStop(.46,'rgba(114,114,107,.42)');
    glow.addColorStop(.77,'rgba(67,73,72,.25)');glow.addColorStop(1,'rgba(61,65,64,0)');
    c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
  }
  return cloud;
}

function drawPhotoAtmosphere(c,scene,time) {
  const {point}=scene.plate,scale=scene.scale;
  if(!scene.cloud)scene.cloud=citySmokeTexture();
  c.save();
  for(const [u,v,offset,strength,wind] of [[.204,.235,.1,.33,-.75],[.588,.263,.7,.33,1],[.345,.37,.4,.54,-.5],[.663,.572,.6,.41,.37]]){
    const [x,y]=point(u,v);
    for(let i=0;i<5;i++){
      const phase=(time*.000076+i/5+offset)%1;
      const width=scale*(.22+phase*.91);
      const drift=(phase*wind+phase*Math.sin(phase*6+i+offset)*.054)*scale;
      c.globalAlpha=Math.sin(phase*Math.PI)*strength;
      c.drawImage(scene.cloud,x+drift-width*.5,y-phase*scale*.83-width*.58,width,width*.85);
    }
  }
  c.globalCompositeOperation='screen';
  for(const [u,v,offset] of [[.345,.368,1],[.657,.576,3],[.669,.55,2]]){
    const [x,y]=point(u,v),pulse=.68+.18*Math.sin(time*.0028+offset)+.11*Math.sin(time*.008);
    const r=Math.max(4,scale*.17);
    c.globalAlpha=pulse*(scene.missionId==='night'?.72:.42);
    const fire=c.createRadialGradient(x,y,0,x,y,r);
    fire.addColorStop(0,'#ffc67e');fire.addColorStop(.24,'#ff8e3bba');fire.addColorStop(1,'#ed5a1d00');
    c.fillStyle=fire;c.fillRect(x-r,y-r,r*2,r*2);
  }
  c.restore();
}

function paintCity(width, height, density) {
  const scene = cityScene;
  scene.width = width;
  scene.height = height;
  scene.density = density;
  scene.missionId = typeof mission === 'undefined' ? 'standard' : mission.id;
  const night = scene.missionId === 'night';
  const dawn = scene.missionId === 'rail';
  const image = document.createElement('canvas');
  image.width = Math.round(width * density);
  image.height = Math.round(height * density);
  scene.image = image;
  const c = image.getContext('2d');
  c.scale(density, density);
  scene.plate=null;
  scene.asset=missionPhoto(scene.missionId);
  if(scene.asset || countrysideLandmarks[scene.missionId]){
    paintPhotographicCity(c,scene,width,height,scene.asset||countrysideChart(scene.missionId));
    return;
  }
  const scale = scene.scale = Math.min(width / 14.1, height / 7.2);
  const cx = width * .473, cy = height * .53 - 3.43 * scale;
  const P = scene.project = (x, y, z = 0) => [cx + (x-y)*scale, cy + ((x+y)*.49-z)*scale];
  let dice = 79651;
  const random = () => ((dice = Math.imul(1664525, dice) + 1013904223 >>> 0) / 4294967296);
  const pick = array => array[Math.floor(random()*array.length)];
  function polygon(points, color) {
    c.fillStyle = color; c.beginPath(); c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++) c.lineTo(...points[i]);
    c.closePath(); c.fill();
  }
  function line(a,b,color,weight=1) {
    c.strokeStyle=color; c.lineWidth=weight; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
  }
  function tile(x,y,dx,dy,z,color) {
    polygon([P(x,y,z),P(x+dx,y,z),P(x+dx,y+dy,z),P(x,y+dy,z)],color);
  }
  function box(x,y,dx,dy,base,top,colors) {
    const l = [P(x,y+dy,base),P(x+dx,y+dy,base),P(x+dx,y+dy,top),P(x,y+dy,top)];
    const r = [P(x+dx,y,base),P(x+dx,y+dy,base),P(x+dx,y+dy,top),P(x+dx,y,top)];
    polygon(l,colors[1]); polygon(r,colors[2]); tile(x,y,dx,dy,top,colors[0]);
  }
  function lamp(x,y,z,color,radius) {
    const [u,v]=P(x,y,z);
    const gradient=c.createRadialGradient(u,v,0,u,v,radius);
    gradient.addColorStop(0,color); gradient.addColorStop(1,'rgba(248,192,119,0)');
    c.fillStyle=gradient; c.fillRect(u-radius,v-radius,radius*2,radius*2);
  }

  const sea=c.createLinearGradient(0,0,width*.6,height);
  const water = night ? ['#283b57','#172e48','#101e31']
    : dawn ? ['#8b9797','#546d72','#324d57'] : ['#344e58','#24414c','#142d39'];
  [0,.54,1].forEach((stop,i)=>sea.addColorStop(stop,water[i]));
  c.fillStyle=sea; c.fillRect(0,0,width,height);
  for(let i=0;i<width*height/85;i++){
    const x=random()*width,y=random()*height;
    line([x,y],[x+random()*scale*.30,y-random()*1.5],random()>.49?'#a4cac917':'#07182121',random()+.3);
  }
  // An irregular shoreline gives the waterfront a distinct edge at any zoom.
  box(-6,-7,14,13.8,-.125,0,['#465051','#586268','#222f39']);
  for(let x=-4;x<8;x++){
    box(x+.025,6.79,.87,.13,-.11,.018,['#747773','#536065','#29363c']);
    for(let n=0;n<4;n++)line(P(x+.08+n*.24,6.92,-.01),P(x+.08+n*.24,6.92,-.11),'#222f34',1.6);
  }
  box(8.15,-1,.16,6.8,-.11,.015,['#687472','#556366','#31444d']);
  // Faded lane dividers, sidewalks and zebra crossings across the road grid.
  for(let x=-4;x<9;x++) for(let y=-4;y<7;y++){
    if(x>=8||y>=6.8)continue;
    const extent=y===6?.70:.90;
    tile(x+.05,y+.05,.90,extent,0,pick(['#62685f','#656b64','#5c6462','#68706a']));
    tile(x+.09,y+.09,.82,extent-.08,.001,pick(['#535c58','#59625b','#525d59']));
    for(let j=0;j<4;j++){
      line(P(x+.12+j*.22,y),P(x+.20+j*.22,y),'#c1ad8069',Math.max(.5,scale*.008));
      line(P(x,y+.12+j*.22),P(x,y+.20+j*.22),'#bfad8360',Math.max(.5,scale*.008));
    }
    for(let j=0;j<4;j++){
      tile(x+.072,y-.044+j*.025,.041,.012,.001,'#b9bcadad');
      tile(x-.044+j*.025,y+.069,.012,.042,.001,'#b9bcadad');
    }
    if(random()>.35) {
      const x1=x+.06,y1=y+.85;
      if(night){
        const pole=P(x1,y1,.094), foot=P(x1,y1);
        line(pole,foot,'#344456',Math.max(.6,scale*.011));
        lamp(x1,y1,.01,'rgba(254,199,105,.66)',scale*.20);
        line(pole,[pole[0]+scale*.018,pole[1]],'#ffe1a0',Math.max(1,scale*.022));
      }else lamp(x1,y1,.01,'rgba(245,193,111,.45)',scale*.09);
    }
  }
  let items=[];
  function add(x,y,draw){items.push({depth:x+y,draw});}
  const walls=[
    ['#949689','#747c76','#49555a'],['#818e8c','#576f74','#3f535e'],
    ['#87817a','#796e65','#504d4d'],['#b2afa0','#8b8e82','#616963'],
    ['#899395','#64787d','#435760'],['#a5a39a','#888779','#5b615c']
  ];
  const glass=['#889c9d','#496870','#344f5c'];
  function building(x,y,dx,dy,h,pal,modern=false) {
    const heightStep=modern?.071:.082;
    const floors=Math.max(1,Math.floor(h/heightStep));
    const lit = night ? (modern ? .57 : .37) : (modern ? .26 : .13);
    const nx=Math.max(2,Math.floor(dx/.057)), ny=Math.max(2,Math.floor(dy/.057));
    const seedPatch=random();
    add(x+dx,y+dy,()=>{
      box(x,y,dx,dy,0,h,pal);
      for(let f=0;f<floors;f++){
        let z=(f+.70)*h/floors;
        if(modern) {
          line(P(x,y+dy,z-.026),P(x+dx,y+dy,z-.026),'#90a2a074',Math.max(.35,scale*.006));
          line(P(x+dx,y,z-.026),P(x+dx,y+dy,z-.026),'#8c9e9c4a',Math.max(.35,scale*.006));
        }
        for(let k=0;k<nx;k++){
          let a=x+(k+.15)*dx/nx, b=a+dx/nx*(modern?.71:.48);
          line(P(a,y+dy,z),P(b,y+dy,z),random()<lit?pick(['#f2bf7f','#d9c49a','#c9b28d']):pick(['#344852','#586769','#435459']),Math.max(.68,scale*.025));
        }
        for(let k=0;k<ny;k++){
          let a=y+(k+.15)*dy/ny,b=a+dy/ny*(modern?.71:.49);
          line(P(x+dx,a,z),P(x+dx,b,z),random()<lit*.85?pick(['#d2ac76','#dfb57d','#93abac']):pick(['#2a404a','#394a50','#44575b']),Math.max(.65,scale*.023));
        }
      }
      if(modern && h>1){
        for(let k=1;k<4;k++)line(P(x+k*dx/4,y+dy,.02),P(x+k*dx/4,y+dy,h),'#a6b2a986',Math.max(.5,scale*.01));
        for(let k=1;k<4;k++)line(P(x+dx,y+k*dy/4,.02),P(x+dx,y+k*dy/4,h),'#83949b65',Math.max(.5,scale*.009));
      }
      tile(x+.023,y+.023,dx-.046,dy-.046,h+.001,pal[1]);
      line(P(x,y+dy,h),P(x+dx,y+dy,h),'#c8cbb694',Math.max(.65,scale*.011));
      let roofHeight=.055+seedPatch*.068;
      box(x+dx*.21,y+dy*.19,dx*.46,dy*.38,h,h+roofHeight,[pal[0],pal[1],pal[2]]);
      for(let k=0;k<4;k++)line(P(x+dx*.26,y+dy*(.23+k*.07),h+roofHeight),P(x+dx*.61,y+dy*(.23+k*.07),h+roofHeight),'#545e5ed9',Math.max(.5,scale*.009));
      if(h>1){
        let p=P(x+dx*.60,y+dy*.27,h+.38);
        line(P(x+dx*.60,y+dy*.27,h+.03),p,'#566067',Math.max(.65,scale*.012));
        c.fillStyle='#ee9a77'; c.fillRect(p[0]-.6,p[1]-.6,1.4,1.4);
      }
    });
    // Shadows are painted on the ground before structures pass through the depth sort.
    const reach = dawn ? 1.10 : .56;
    polygon([P(x,y+dy),P(x+dx,y+dy),P(x+dx+h*reach,y+dy+h*.27),P(x+h*reach,y+dy+h*.27)],dawn?'#2c374f59':'#18292c3d');
  }
  function tree(x,y,size) {
    add(x,y,()=>{
      const [a,b]=P(x,y),r=scale*size;
      c.fillStyle='#253b3499'; c.beginPath(); c.ellipse(a+r*.26,b,r*.95,r*.35,0,0,Math.PI*2);c.fill();
      line([a,b],[a,b-r*.61],'#57544d',r*.17);
      for(let j=0;j<3;j++){
        c.fillStyle=['#374e48','#506459','#657568'][j];
        c.beginPath(); c.ellipse(a-r*.12*j,b-r*(.65+j*.11),r*(.84-j*.19),r*(.69-j*.13),-.3,0,Math.PI*2);c.fill();
      }
    });
  }
  function port(x,y) {
    const bins=[['#9d6f56','#825749','#634e44'],['#8f9486','#7c8072','#616962'],['#819695','#647d7d','#51696b']];
    for(let k=0;k<3;k++)for(let j=0;j<3;j++){
      const a=x+.12+k*.26,b=y+.11+j*.25;
      add(a+.2,b+.18,()=>{const colors=pick(bins);box(a,b,.21,.12,0,.094,colors);for(let n=0;n<7;n++)line(P(a+.016+n*.028,b+.12,.09),P(a+.016+n*.028,b+.10,.004),'#313f414f',.8)});
    }
  }
  function crane(x,y){
    add(x+.1,y+.26,()=>{
      const paint='#bd9365',dark='#675f53';
      for(const dx of [0,.13])line(P(x+dx,y,.02),P(x+dx,y,.49),dark,scale*.035);
      box(x-.036,y-.06,.22,.12,.45,.52,['#cfad79','#a58358','#816a50']);
      for(const dx of [0,.12])line(P(x+dx,y,.52),P(x+.06,y,.87),paint,scale*.022);
      line(P(x+.06,y,.87),P(x+.10,y+.46,.57),paint,scale*.014);
      line(P(x+.03,y-.22,.62),P(x+.10,y+.47,.58),paint,scale*.035);
      line(P(x+.10,y+.45,.57),P(x+.10,y+.45,.21),'#4b5453',Math.max(.55,scale*.008));
    });
  }
  // Railway has four parallel tracks, a staggered train and a sawtooth canopy.
  for(let k=0;k<4;k++){
    let x=2.10+k*.21;
    for(let q=0;q<29;q++)line(P(x-.04,2.08+q*.064),P(x+.08,2.08+q*.064),'#353d3a',scale*.019);
    for(let offset of [-.018,.05])line(P(x+offset,2.04),P(x+offset,3.89),'#b6b5a2',scale*.011);
  }
  for(let k=0;k<3;k++){
    let y=2.18+k*.49;
    add(2.81,y+.4,()=>{box(2.73,y,.115,.40,.025,.12,['#aeb1a7','#4e6770','#47616b']);line(P(2.845,y+.02,.077),P(2.845,y+.38,.077),'#d3c7a1',scale*.019)});
  }
  for(let k=0;k<5;k++){
    let y=2.35+k*.27;
    add(2.53,y+.24,()=>{
      for(let dx of [0,.27])line(P(2.2+dx,y+.1),P(2.2+dx,y+.1,.24),'#687477',scale*.031);
      box(2.14,y,.42,.25,.24,.275,['#a7b7b1','#89978b','#596c71']);
      line(P(2.16,y,.31),P(2.16,y+.25,.31),'#c2c9bb',scale*.015);
    });
  }
  // One diagonal, coastal airstrip runs parallel to the waterfront.
  tile(3.03,5.06,2.91,.78,.004,'#434b4d');
  tile(3.12,5.22,2.74,.44,.009,'#394347');
  for(let j=0;j<15;j++) {
    tile(3.15+j*.18,5.432,.092,.021,.011,'#c3c4b6');
    for(let y of [5.22,5.65]){
      const markerX=3.13+j*.185,[a,b]=P(markerX,y,.014);
      if(night)lamp(markerX,y,.014,'rgba(108,203,255,.86)',scale*.09);
      c.fillStyle=night?'#c1f3ff':'#9cd2cc';c.fillRect(a,b,1.30,1.30);
    }
  }
  for(let j=0;j<5;j++)for(let x of [3.16,5.66])tile(x,5.28+j*.067,.145,.026,.013,'#d0cfc1');
  for(let k=0;k<3;k++)building(3.28+k*.70,5.80,.39,.13,.13,walls[1]);
  building(5.65,5.75,.17,.18,.46,glass,true);
  // The civic square and its formal avenues stand out from the tower district.
  tile(4.09,2.09,.82,.82,.002,'#939487');
  for(let k=0;k<4;k++){tile(4.12+k*.19,2.12,.012,.76,.01,'#6c7973');tile(4.12,2.12+k*.19,.76,.012,.01,'#6c7973')}
  add(4.60,2.55,()=>{
    box(4.34,2.34,.32,.32,0,.05,['#bec0ad','#92998d','#71817e']);
    box(4.44,2.44,.12,.12,.05,.42,['#c9c9b6','#9caaa3','#798984']);
  });
  for(let x=-4;x<8;x++)for(let y=-4;y<7;y++){
    if(x===2&&(y===2||y===3)||x>=3&&x<=5&&y===5||x===4&&y===2)continue;
    if(y>=5 && x>=-1 && x<=2){port(x,y);if(y===6)crane(x+.38,6.62);continue}
    if(y===6 && x>=3){for(let j=0;j<6;j++)tree(x+.16+j*.14,y+.32,.062+random()*.04);continue}
    if(x===6&&y===0){
      building(x+.12,y+.16,.64,.60,.37,walls[3]);
      building(x+.27,y+.27,.36,.32,.65,walls[3]);
      continue;
    }
    let outside=x<0||y<0,nearCore=x>=4&&x<=7&&y>=1&&y<=4;
    if(nearCore && random()<.51){
      let a=x+.14+random()*.10,b=y+.13+random()*.14;
      building(a,b,.39+random()*.19,.38+random()*.17,.70+random()*1.03,glass,true);
      building(x+.71,y+.30,.16,.42,.22, walls[0]);tree(x+.16,y+.82,.10);
    } else if(random()<.15){
      for(let k=0;k<9;k++)tree(x+.15+random()*.66,y+.15+random()*.65,.07+random()*.075);
      if(random()>.5)building(x+.31,y+.32,.25,.25,.15,walls[1]);
    } else {
      const count=outside?2:(random()<.60?4:2), tall=outside?.32:.45;
      for(let j=0;j<count;j++){
        const a=x+.12+(j%2)*.41,b=y+.12+Math.floor(j/2)*.4;
        building(a,b,.25+random()*.12,count===2?.52+random()*.18:.24+random()*.1,.16+random()*tall,pick(walls));
      }
      tree(x+.9,y+.21,.07+random()*.03);
    }
  }
  function ship(x,y,length){
    add(x+length*.45,y+.15,()=>{
      const hull=(z)=>[P(x-length*.49,y,z),P(x-length*.40,y-.115,z),P(x+length*.38,y-.115,z),P(x+length*.5,y,z),P(x+length*.42,y+.12,z),P(x-length*.39,y+.12,z)];
      polygon(hull(-.07),'#182c34');polygon(hull(.025),'#707c76');
      box(x-length*.25,y-.075,length*.24,.15,.025,.13,['#a1a699','#87958f','#63797b']);
      for(let j=0;j<3;j++)box(x+length*(j*.10+.025),y-.086,length*.082,.17,.025,.09,['#8e8372','#786c60','#645f58']);
    });
  }
  ship(.3,7.23,1.24);ship(2.48,7.10,.91);
  items.sort((a,b)=>a.depth-b.depth);items.forEach(item=>item.draw());
  // Low coastal haze softens the most distant buildings.
  const haze=c.createLinearGradient(0,0,width*.22,height*.56);
  haze.addColorStop(0,'rgba(62,83,91,.73)');haze.addColorStop(.5,'rgba(63,83,91,.28)');haze.addColorStop(1,'rgba(62,83,91,0)');
  c.fillStyle=haze;c.fillRect(0,0,width,height);
  if(night){
    // Color the dark building faces and streets first, leaving room for the lit windows.
    c.globalCompositeOperation='multiply';c.fillStyle='#637eaa';c.fillRect(0,0,width,height);
    c.globalCompositeOperation='source-over';
    const mist=c.createLinearGradient(0,0,width*.15,height*.62);
    mist.addColorStop(0,'#495f874d');mist.addColorStop(1,'#1b385400');
    c.fillStyle=mist;c.fillRect(0,0,width,height);
    // Airport approach lights and reflections along the wharf.
    for(let j=0;j<15;j++)for(let y of [5.22,5.65]){
      const x=3.13+j*.185, point=P(x,y,.014);
      lamp(x,y,.014,'rgba(116,207,255,.86)',scale*.067);
      c.fillStyle='#cbf5ff';c.fillRect(point[0],point[1],1.1,1.1);
    }
    for(let j=0;j<11;j++){
      const x=-1.2+j*.49;lamp(x,6.86,.01,'rgba(255,181,90,.95)',scale*.085);
      for(let k=0;k<8;k++){
        const y=6.96+k*.031,reflection=P(x+k*.035,y,-.07);
        line(reflection,[reflection[0]+scale*.047,reflection[1]],'rgba(255,193,111,'+(.31-k*.031)+')',1);
      }
    }
  }else if(dawn){
    const morning=c.createLinearGradient(0,0,width*.84,height*.83);
    morning.addColorStop(0,'#f8bd8a');morning.addColorStop(.49,'#eebf9f');morning.addColorStop(1,'#a4b8cb');
    c.globalCompositeOperation='soft-light';c.fillStyle=morning;c.fillRect(0,0,width,height);
    c.globalCompositeOperation='source-over';
    const sun=c.createRadialGradient(width*.1,height*.06,0,width*.12,height*.08,width*.83);
    sun.addColorStop(0,'#ffdbab50');sun.addColorStop(.55,'#f8c69919');sun.addColorStop(1,'#c3cddd00');
    c.fillStyle=sun;c.fillRect(0,0,width,height);
    // Low banks of fog settle around the tracks rather than obscuring the whole map.
    for(const [x,y,span] of [[1.9,3.1,.86],[2.9,2.55,1.1],[2.05,3.8,.54]]){
      const [u,z]=P(x,y,.17),r=span*scale;
      c.save();c.translate(u,z);c.rotate(-.17);c.scale(1,.17);
      const fog=c.createRadialGradient(0,0,0,0,0,r);
      fog.addColorStop(0,'#ffe6ce55');fog.addColorStop(.55,'#ffead02d');fog.addColorStop(1,'#e9d8c900');
      c.fillStyle=fog;c.fillRect(-r,-r,r*2,r*2);c.restore();
    }
  }
  const vignette=c.createRadialGradient(width*.48,height*.50,width*.13,width*.48,height*.5,Math.max(width,height)*.72);
  vignette.addColorStop(0,'rgba(7,20,28,0)');vignette.addColorStop(.80,'rgba(7,22,31,.18)');vignette.addColorStop(1,'rgba(3,15,22,.57)');
  c.fillStyle=vignette;c.fillRect(0,0,width,height);
  // A subtle film grain holds detail across walls, roads and water.
  for(let n=0;n<width*height/17;n++){c.fillStyle=random()>.5?'#e9efdf0a':'#0411170d';c.fillRect(random()*width,random()*height,1,1);}
}
function drawCityUnits(ctx, P, scale, time, loc, infantry, fx) {
  const width = ctx.canvas.clientWidth;
  const height = ctx.canvas.clientHeight;
  const unitSize = Math.max(0.56, Math.min(1.55, scale / 58));
  const active = fx && time >= fx.t && time - fx.t < 2500;
  const progress = active ? (time - fx.t) / 2500 : 0;
  const polygon = (points, color) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const line = (x1, y1, x2, y2, color, weight) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const ellipse = (x, y, rx, ry, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  function carrier(x, y, direction, moving) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unitSize * direction * .86, unitSize * .86);
    ellipse(2, 2, 13, 4, '#0715218c');
    polygon([[-12,-2],[-2,-7],[12,-2],[12,1],[2,6],[-12,1]], '#142027');
    polygon([[-11,-4],[-1,-9],[13,-4],[13,-1],[2,4],[-11,0]], '#4b625a');
    polygon([[-11,-4],[-1,-9],[13,-4],[2,1]], '#9cae96');
    polygon([[-9,-4],[-3,-7],[5,-4],[-1,-1]], '#60766b');
    for (let i = 0; i < 5; i++) line(-10 + 2.3*i, -1 + i*.36, -9 + 2.3*i, 1 + i*.36, '#67766d', .8);
    ellipse(2,-4,4.3,2.2,'#34463f');
    ellipse(2,-5.4,4.2,2.3,'#7b9282');
    line(4,-5.5,13,-8.6,'#c2cbb3',1.7);
    line(-9,-3,-6,-2,'#8adbd3',1.5);
    if (moving) {
      for (let i = 0; i < 6; i++) {
        const drift = (time / 690 + i / 6) % 1;
        const x = -11 - drift * 22;
        const y = 1 + Math.sin(i * 3.7 + drift) * 2 - drift * 2;
        ctx.globalAlpha = .22 * (1 - drift);
        ellipse(x, y, 1 + drift * 5, .8 + drift * 2.5, '#c3afa0');
      }
    }
    ctx.restore();
  }
  function soldier(x, y, stride, moving) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unitSize * .85, unitSize * .85);
    const step = moving ? Math.sin(stride) * 1.4 : .35;
    ellipse(1.3,.8,3.8,1.4,'#06111bc0');
    line(-.6,-2.6,-1.3-step,.3,'#29362f',1.55);
    line(.7,-2.6,1.4+step,.4,'#58635a',1.55);
    polygon([[-1.7,-5.1],[.2,-5.9],[1.9,-4.8],[1.1,-2],[-1.4,-2.2]],'#879784');
    line(-1.9,-4.9,-2,-3.1,'#46594e',1.8);
    ellipse(-.1,-6.1,1.65,1.3,'#a1b1a2');
    line(.8,-4.4,3.5,-4.8,'#394b46',.9);
    ctx.restore();
  }
  function aircraft(x, y, zoom, bank, trails) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bank);
    ctx.scale(zoom, zoom);
    if (trails) {
      const vapor = ctx.createLinearGradient(-84, 0, -9, 0);
      vapor.addColorStop(0,'rgba(176,218,230,0)');
      vapor.addColorStop(1,'rgba(193,223,230,.46)');
      for (const wing of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(-82,wing*14);
        ctx.bezierCurveTo(-61,wing*11+Math.sin(time/230),-29,wing*13,-8,wing*10);
        ctx.strokeStyle=vapor;
        ctx.lineWidth=.85;
        ctx.stroke();
      }
      const jetGlow = ctx.createLinearGradient(-28,0,-11,0);
      jetGlow.addColorStop(0,'#fa935100');
      jetGlow.addColorStop(.65,'#ffb37690');
      jetGlow.addColorStop(1,'#f9e2b7');
      polygon([[-12,-1.65],[-28+Math.sin(time/73)*2,0],[-12,1.65]],jetGlow);
    }
    polygon([[19,0],[10,-1.8],[2,-2.2],[-7,-12],[-11,-11],[-7,-2.5],[-12,-3],[-15,-6],[-17,-5],[-15,0],[-17,5],[-15,6],[-12,3],[-7,2.5],[-11,11],[-7,12],[2,2.2],[10,1.8]],'#b9cbd1');
    polygon([[18,0],[-15,0],[-16,4],[-11,2.5],[-7,2.5],[-11,11],[-7,12],[2,2.2]],'#677986');
    polygon([[9,0],[3,-1.6],[-2,-1.2],[-3,.8],[3,1.2]],'#344853');
    line(-9,-11,-7,-11,'#bc6f57',1);
    line(-9,11,-7,11,'#8ce7cb',1);
    ctx.restore();
  }
  function bomber(x,y,heading) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(heading);
    ctx.scale(unitSize,unitSize);
    // Wide, folded flying wing catches different amounts of skylight on each panel.
    polygon([[21,0],[-10,-25],[-15,-24],[-11,-9],[-16,-7],[-12,0],[-16,7],[-11,9],[-15,24],[-10,25]],'#778791');
    polygon([[21,0],[-12,0],[-16,7],[-11,9],[-15,24]],'#45535d');
    polygon([[16,0],[-7,-4],[-12,0],[-7,4]],'#9aabae');
    polygon([[11,0],[7,-1.6],[3,-1.1],[4,1],[8,1.3]],'#293d48');
    line(-10,-23,-8,-21,'#c4cdd0',1);
    line(-10,23,-8,21,'#83baad',1);
    ctx.restore();
  }
  function helicopter(x,y,tilt) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(tilt);
    ctx.scale(unitSize,unitSize);
    line(-7,4,8,5,'#23343b',1.4);
    line(-4,1,-5,4,'#23343b',1);
    line(4,1,6,5,'#23343b',1);
    polygon([[-20,-3],[-8,-3],[0,-7],[8,-5],[12,-1],[9,2],[-4,3],[-10,-1],[-20,-1]],'#78887d');
    polygon([[5,-6],[9,-4],[12,-1],[6,0],[3,-2]],'#394e55');
    polygon([[-19,-2],[-23,-6],[-23,-2],[-19,0]],'#89998d');
    const angle=time/40;
    const rotorX=Math.cos(angle)*20,rotorY=Math.sin(angle)*5;
    ellipse(-1,-7,21,5,'#dae2dd28');
    line(-1-rotorX,-7-rotorY,-1+rotorX,-7+rotorY,'#c0c9c3b5',1.7);
    line(-1-Math.sin(angle)*18,-7+Math.cos(angle)*4,-1+Math.sin(angle)*18,-7-Math.cos(angle)*4,'#657975b3',1.3);
    ellipse(-20,-3,3.5,2.4,'#c6ceca58');
    ctx.restore();
  }
  function scout(x,y) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(unitSize,unitSize);
    ellipse(0,1,10,3,'#101c2188');
    ellipse(-4,1,2,2,'#172023');
    ellipse(5,3,2,2,'#172023');
    polygon([[-9,-3],[-2,-6],[9,-2],[9,1],[2,3],[-9,-1]],'#63776f');
    polygon([[-9,-3],[-2,-6],[9,-2],[2,1]],'#a4afa0');
    polygon([[-4,-5],[-2,-7],[3,-6],[5,-3],[1,-2]],'#465d61');
    line(-5,-5,-6,-10,'#acbcb1',.8);
    line(6,-1,8,-2,'#fff3bd',1.1);
    ctx.restore();
  }
  function burst(x, y, age, size, variation) {
    if (age < 0 || age > 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unitSize*size, unitSize*size);
    // Dust is pushed sideways along the street before the smoke rises.
    const spread = 1 - Math.exp(-age*5);
    const dustFade = Math.sin(Math.PI*age) * (1-age);
    for (let i=0; i<17; i++) {
      const angle = i*2.4+variation;
      const reach = spread*(20+(i%5)*3.5);
      const dx = Math.cos(angle)*reach, dy = Math.sin(angle)*reach*.38;
      ctx.globalAlpha = dustFade*(.18+i%3*.04);
      ellipse(dx,dy,2+spread*(2+i%4),1+spread*(1+i%3),'#c8ad91');
    }
    if (age < .33) {
      ctx.globalAlpha = .35 * (1-age/.33);
      ctx.beginPath();
      ctx.ellipse(0,0,2+spread*42,1+spread*17,0,.05,Math.PI*1.82);
      ctx.strokeStyle = '#ebc6a0';
      ctx.lineWidth = .9;
      ctx.stroke();
    }
    // Each smoke lobe carries a lit lower edge and a cooler crown.
    for (let i=0; i<10; i++) {
      const a = age - i*.019;
      if (a<=0) continue;
      const phase = i*2.4+variation;
      const height = a*(17+i%4*3.4);
      const dx = Math.sin(phase+a*1.5)*(2+a*5)+a*a*12;
      const dy = -height - i%3;
      const radius = 1.5+Math.sqrt(a)*(5+i%4);
      const cloud = ctx.createRadialGradient(dx-radius*.15,dy+radius*.25,0,dx,dy,radius);
      cloud.addColorStop(0, age<.35?'#a47b59':'#687176');
      cloud.addColorStop(.65,'#4b5358d9');
      cloud.addColorStop(1,'#3f484f00');
      ctx.globalAlpha = Math.min(1,a*12) * Math.min(1,(1-age)*4) * .72;
      ellipse(dx,dy,radius,radius,cloud);
    }
    if (age < .48) {
      const life = age/.48, heat = (1-life)*(1-life);
      const radius = 5+Math.sin(Math.PI*Math.sqrt(life))*14;
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=heat;
      const glow=ctx.createRadialGradient(0,-2,0,0,-2,radius);
      glow.addColorStop(0,'#fff9d5');
      glow.addColorStop(.18,'#ffdb94');
      glow.addColorStop(.43,'#ff943cd9');
      glow.addColorStop(1,'#ff643100');
      ellipse(0,-2,radius,radius,glow);
      if (life<.27) {
        const flare=ctx.createLinearGradient(-23,0,23,0);
        flare.addColorStop(0,'#ffb65d00');
        flare.addColorStop(.5,'#fff1bbdd');
        flare.addColorStop(1,'#ffb65d00');
        line(-23,-2,23,-2,flare,.9);
      }
      ctx.globalCompositeOperation='source-over';
    }
    if(age<.72) for(let i=0; i<14; i++){
      const a=age/.72, direction=i*2.4+variation, reach=spread*(10+i%5*4);
      const dx=Math.cos(direction)*reach;
      const dy=Math.sin(direction)*reach*.36-a*(1-a)*(31+i%4*6);
      ctx.globalAlpha=(1-a)*(.4+i%3*.19);
      line(dx-2*Math.cos(direction),dy+(1-2*a)*2,dx,dy,'#ffca81',.8);
    }
    ctx.restore();
  }
  ctx.save();
  const home=loc[0];
  const [baseX,baseY]=P(home[0]+.91,home[1]+.74);
  carrier(baseX,baseY,1,false);
  infantry.forEach((count,index)=>{
    if (!count) return;
    const [cx,cy]=loc[index];
    const visible=Math.min(7,count*2+1);
    for(let i=0;i<visible;i++){
      const [px,py]=P(cx+.34+(i%4)*.12,cy+.9+Math.floor(i/4)*.065);
      soldier(px,py,0,false);
    }
  });
  if(active) {
    const [cx,cy]=loc[fx.i];
    const [tx,ty]=P(cx+.75,cy+.86);
    const second=Number.isInteger(fx.second) && fx.second!==fx.i ? loc[fx.second] : null;
    if(fx.kind==='heli'){
      const [ex,ey]=second ? P(second[0]+.75,second[1]+.86) : [tx,ty];
      const approach=Math.max(0,1-progress/.22), departure=Math.max(0,(progress-.84)/.16);
      const travel=Math.max(0,Math.min(1,(progress-.30)/.40)), ease=travel*travel*(3-2*travel);
      const groundY=ty+(ey-ty)*ease, arc=second ? Math.sin(Math.PI*travel)*13*unitSize : 0;
      const x=tx+(ex-tx)*ease+(departure*departure-approach*approach)*Math.min(width*.7,430);
      const y=groundY-unitSize*(22+approach*30+departure*55)-arc+Math.sin(time/155)*1.3*unitSize;
      if(progress>.14 && progress<.92){
        const intensity=Math.min(1,(progress-.14)*9,(.92-progress)*9);
        ctx.save();
        for(let i=0;i<8;i++){
          const swirl=(progress*2.4+i/8)%1,angle=i*2.4+swirl*.95;
          const radius=(7+swirl*15)*unitSize;
          ctx.globalAlpha=intensity*(1-swirl)*.32;
          ellipse(x+Math.cos(angle)*radius,groundY+Math.sin(angle)*radius*.37,unitSize*(2+swirl*3),unitSize*1.4,'#c8b39b');
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(x,y);
      if(second && ex<tx) ctx.scale(-1,1);
      helicopter(0,0,.07*(approach-departure));
      ctx.restore();
    } else if(fx.kind==='bomber'){
      const distance=Math.max(width*.75,330), dx=(.50-progress)*distance*1.9;
      const x=tx+dx,y=ty-55*unitSize-dx*.14;
      if(x>-55 && x<width+55) bomber(x,y,Math.PI-.14);
      for(let i=0;i<3;i++){
        const hit=.46+i*.09, offset=(1-i)*13*unitSize;
        const fall=(progress-hit+.14)/.14;
        if(fall>=0 && fall<1){
          const dropY=ty-(1-fall*fall)*49*unitSize;
          line(tx+offset,dropY-5*unitSize,tx+offset,dropY,'#dfbf83',1.4*unitSize);
        }
        burst(tx+offset,ty-offset*.22,(progress-hit)/(1-hit),.8+i*.08,fx.i+i);
      }
    } else if(fx.kind==='fighter'){
      const length=Math.max(width*.85,400), distance=(progress-.41)*length*2;
      const turn=Math.max(0,progress-.45);
      const x=tx+distance,y=ty-45*unitSize-distance*.13-turn*turn*height*.70;
      const heading=Math.atan(-.13-turn*height*.70/length);
      if(x>-70 && x<width+120){
        aircraft(x,y,unitSize*.90,heading,true);
        aircraft(x-31*unitSize,y+14*unitSize,unitSize*.72,heading,true);
      }
      const guard=(progress-.34)/.60;
      if(guard>=0 && guard<1){
        ctx.save();
        ctx.translate(tx,ty);
        ctx.scale(unitSize,unitSize);
        ctx.globalAlpha=Math.sin(Math.PI*Math.sqrt(guard))*.85;
        const rim=14+Math.min(1,guard*4)*12;
        ctx.beginPath();
        ctx.ellipse(0,0,rim,rim*.40,0,0,Math.PI*2);
        ctx.fillStyle='#8cdfcf27';ctx.fill();
        ctx.strokeStyle='#a6dfcf';ctx.lineWidth=1;ctx.stroke();
        polygon([[0,-34],[8,-31],[7,-23],[0,-18],[-7,-23],[-8,-31]],'#a8e2cf');
        polygon([[0,-31],[5.5,-29],[4.5,-24],[0,-21],[-4.5,-24],[-5.5,-29]],'#305854');
        ctx.restore();
      }
    } else if(fx.kind==='light'){
      const travel=Math.min(1,progress/.63);
      const [px,py]=P(cx-.67+1.53*(1-Math.pow(1-travel,2)),cy+.97);
      scout(px,py);
      const wave=(progress-.49)/.45;
      if(wave>=0 && wave<1){
        ctx.save();
        ctx.globalAlpha=Math.sin(Math.PI*wave)*.59;
        ctx.beginPath();
        ctx.ellipse(px,py,unitSize*(4+wave*26),unitSize*(2+wave*12),0,0,Math.PI*2);
        ctx.strokeStyle='#9ee7d0';ctx.lineWidth=1;ctx.stroke();
        ctx.restore();
      }
    } else if(fx.kind==='rush'){
      for(let i=0;i<3;i++){
        const travel=Math.min(1,Math.max(0,(progress-i*.07)/.68));
        const [gx,gy]=i===2 && second ? second : [cx,cy];
        const offset=i===2 && second ? 0 : i*.27;
        const [px,py]=P(gx-.47+1.42*(1-Math.pow(1-travel,1.7))-offset,gy+.91+.065*(i%2));
        carrier(px,py,1,travel>0 && travel<1);
      }
      burst(tx+10*unitSize,ty,(progress-.68)/.32,.45,fx.i);
      if(second){
        const [ex,ey]=P(second[0]+.75,second[1]+.86);
        burst(ex+8*unitSize,ey,(progress-.79)/.21,.31,fx.second);
      }
    } else if(fx.k===2){
      const flightLength=Math.max(width*.82,520);
      const bank=-.26;
      const dx=(progress-.43)*flightLength*1.8;
      const ax=tx+dx, ay=ty-40*unitSize+dx*Math.tan(bank);
      if (ax>-90 && ax<width+100 && ay>-50 && ay<height+50) {
        aircraft(ax,ay,unitSize*1.05,bank,true);
      }
      if(progress>.37 && progress<.48){
        const drop=(progress-.37)/.11;
        const startX=tx-.06*flightLength*1.8;
        const startY=ty-40*unitSize+(startX-tx)*Math.tan(bank);
        const dx=tx-startX,dy=ty-startY;
        const ex=startX+drop*dx,ey=startY+drop*drop*dy;
        const tail=Math.max(0,drop-.17);
        const sx=startX+tail*dx,sy=startY+tail*tail*dy;
        const streak=ctx.createLinearGradient(sx,sy,ex,ey);
        streak.addColorStop(0,'#d4c79b00');
        streak.addColorStop(1,'#ffe3a9');
        line(sx,sy,ex,ey,streak,1.8*unitSize);
        ellipse(ex,ey,1.6*unitSize,unitSize,'#fff2c9');
      }
      burst(tx,ty,(progress-.48)/.52,1,fx.i);
      burst(tx-12*unitSize,ty+5*unitSize,(progress-.54)/.39,.58,fx.i+1.8);
    } else {
      const advance=1-Math.pow(1-Math.min(1,progress/.8),2);
      const startX=cx-.55, stopX=cx+.59, laneY=cy+.96;
      if(fx.k===1) {
        const [px,py]=P(startX+(stopX-startX)*advance,laneY);
        carrier(px,py,1,progress<.8);
        const [backX,backY]=P(startX+(stopX-startX)*advance-.38,laneY+.02);
        carrier(backX,backY,1,progress<.8);
      } else {
        for(let i=0;i<5;i++){
          const [px,py]=P(startX+(stopX-startX)*advance-(i%3)*.12,laneY+Math.floor(i/3)*.085);
          soldier(px,py,time/82+i,progress<.8);
        }
      }
    }
  }
  ctx.restore();
}

function renderCity(t) {
  requestAnimationFrame(renderCity);
  if(document.hidden) return;
  const scene=cityScene;
  const w=cv.clientWidth,h=cv.clientHeight,d=Math.min((window.devicePixelRatio||1)*mapScale,3);
  if(!w||!h)return;
  const missionId=typeof mission==='undefined'?'standard':mission.id;
  if(scene.image===null||w!==scene.width||h!==scene.height||d!==scene.density||
     missionId!==scene.missionId||scene.asset!==missionPhoto(missionId)){
    cv.width=Math.round(w*d);cv.height=Math.round(h*d);
    paintCity(w,h,d);scene.lastTime=-100;
  }
  const signature=[sel,threat,v.join(),fx?.t].join('/');
  if(t-scene.lastTime<32&&signature===scene.key)return;
  scene.lastTime=t;scene.key=signature;
  const P=scene.project,s=scene.scale,compact=w<590;
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);g.drawImage(scene.image,0,0,w,h);
  if(scene.plate&&!countrysideLandmarks[scene.missionId])drawPhotoAtmosphere(g,scene,t);
  if(scene.missionId==='night'){
    // Short, widely spaced streaks keep the runway and route network readable in the rain.
    g.beginPath();
    for(let i=0;i<Math.min(65,w/11);i++){
      const x=(w+i*233-t*.026%(w+12))%(w+12),y=(i*157+t*.20)%(h+30)-15;
      g.moveTo(x,y);g.lineTo(x-1.5,y+6+i%5);
    }
    g.strokeStyle='#b8daef32';g.lineWidth=.65;g.stroke();
  }
  drawCityUnits(g,P,s,t,loc,inf,fx);
  if(fx&&t-fx.t>2500)fx=null;
  const anchors=loc.map(([x,y])=>P(x+.48,y+.46,.05));
  pins=anchors.map(([x,y],i)=>[x,y-Math.max(compact?13:18,s*(scene.plate?.30:[.44,.80,.52,.45,.71,.91][i]))]);
  function path(a,b,color,width,dash=[]){
    g.setLineDash(dash);g.beginPath();g.lineWidth=width;g.strokeStyle=color;
    g.moveTo(...a);g.lineTo(...b);g.stroke();g.setLineDash([]);
  }
  for(const [a,b] of edges){
    const hot=(a===sel||b===sel),friendly=v[a]===100&&v[b]===100;
    const color=friendly?'#90eac9':hot?'#d3e7dbbf':'#c3d1cd88';
    path(pins[a],pins[b],'#0b202654',hot?3:2);
    path(pins[a],pins[b],color,hot?1.6:1,hot?[]:[3,4]);
  }
  const recent=typeof changedDistricts==='undefined'?[]:changedDistricts;
  for(const event of recent){
    const elapsed=(t-event.at)/1850;
    if(elapsed<0||elapsed>=1||!anchors[event.i])continue;
    const [x,y]=anchors[event.i],progress=1-(1-elapsed)**2;
    const radius=(.18+.69*progress)*s;
    g.save();g.globalAlpha=(1-elapsed)*.9;
    g.beginPath();g.ellipse(x,y,radius,radius*.47,0,0,Math.PI*2);
    g.strokeStyle=event.captured?'#b1ffdb':'#ffae82';g.fillStyle=event.captured?'#93ffd11c':'#ff955a1c';
    g.lineWidth=2.2;g.fill();g.stroke();g.restore();
    if(scene.plate){
      g.save();g.globalAlpha=Math.sin(Math.PI*elapsed)*.65;
      const beam=g.createLinearGradient(x,y,x,y-radius*1.6);
      beam.addColorStop(0,event.captured?'#a4ffd166':'#ffb38860');
      beam.addColorStop(1,event.captured?'#a4ffd100':'#ffb38800');
      g.fillStyle=beam;g.beginPath();g.moveTo(x-radius*.37,y);g.lineTo(x-radius*.66,y-radius*1.6);
      g.lineTo(x+radius*.66,y-radius*1.6);g.lineTo(x+radius*.37,y);g.closePath();g.fill();g.restore();
    }
  }
  pins.forEach(([x,y],i)=>{
    const hostile=typeof enemyHeld==='function'&&enemyHeld(i);
    const color=hostile?'#ff8a80':v[i]===100?'#8ce6c5':v[i]>0?'#f3c17d':'#e5e9d9';
    const active=i===sel;
    const r=compact?10:12;
    path([x,y+r],anchors[i],active?'#c6ddc6bb':'#dbe5d36b',1);
    if(active){
      const k=r+4+Math.sin(t*.003)*.65;
      g.strokeStyle='#e4f4c4';g.lineWidth=1.25;
      g.beginPath();g.moveTo(x,y-k);g.lineTo(x+k,y);g.lineTo(x,y+k);g.lineTo(x-k,y);g.closePath();g.stroke();
    }
    g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();
    g.fillStyle=active?color:hostile?'#46272b':'#142b30';g.fill();g.lineWidth=1.5;g.strokeStyle=color;g.stroke();
    g.textAlign='center';g.textBaseline='middle';g.font='bold '+(compact?10:12)+'px monospace';g.fillStyle=active?'#1c3430':color;
    g.fillText(String.fromCharCode(65+i),x,y+.3);
    if(shield[i]){
      const sx=x+r+5,sy=y-12;
      g.beginPath();g.moveTo(sx,sy-7);g.lineTo(sx+6,sy-4);g.lineTo(sx+5,sy+2);g.lineTo(sx,sy+6);
      g.lineTo(sx-5,sy+2);g.lineTo(sx-6,sy-4);g.closePath();
      g.fillStyle='#173e3b';g.fill();g.strokeStyle='#a0efd5';g.lineWidth=1.45;g.stroke();
      path([sx-2,sy-.5],[sx-.2,sy+1],'#b0f6d9',1.2);path([sx-.2,sy+1],[sx+2.7,sy-2.6],'#b0f6d9',1.2);
    }else if(i===threat){
      g.fillStyle='#f5a765';g.beginPath();g.moveTo(x+r-1,y-8);g.lineTo(x+r+14,y-8);g.lineTo(x+r+6.5,y-22);g.closePath();g.fill();
      g.fillStyle='#332b23';g.font='bold 10px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('!',x+r+6.5,y-12.8);
    }
    if(!compact||active){
      const label=names[i];
      g.font=(active?'600 ':'500 ')+(compact?10:11)+'px system-ui,sans-serif';
      const labelWidth=g.measureText(label).width+13;
      const lx=Math.min(w-labelWidth-3,Math.max(3,x-labelWidth/2));
      const ly=y+r+7;
      g.fillStyle=active?'rgba(13,37,37,.94)':'rgba(16,34,39,.82)';
      g.fillRect(lx,ly,labelWidth,compact?17:19);
      if(active){g.fillStyle=color;g.fillRect(lx,ly,2,compact?17:19);}
      if(v[i]>0&&v[i]<100){
        const labelHeight=compact?17:19;
        g.fillStyle='#bfdbc14d';g.fillRect(lx,ly+labelHeight-1,labelWidth,1.5);
        g.fillStyle=color;g.fillRect(lx,ly+labelHeight-1,labelWidth*v[i]/100,1.5);
      }
      g.fillStyle=active?'#e8f2de':'#dfebe3';g.fillText(label,lx+labelWidth/2,ly+(compact?8:9.5));
    }
  });
  if(battleOutcome && t>=battleOutcome.t && t-battleOutcome.t<1900){
    const f=(t-battleOutcome.t)/1900;
    const [px,py]=pins[battleOutcome.i];
    g.save();g.globalAlpha=Math.min(1,(1-f)*4);
    g.font='600 12px system-ui,sans-serif';
    const boxWidth=g.measureText(battleOutcome.text).width+16;
    const x=Math.min(w-boxWidth/2-2,Math.max(boxWidth/2+2,px)),y=Math.max(23,py-30-f*10);
    g.fillStyle='#201d1ced';g.fillRect(x-boxWidth/2,y-10,boxWidth,21);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffcf9d';g.fillText(battleOutcome.text,x,y);
    g.restore();
  }

}
