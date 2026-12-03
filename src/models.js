// The two hangar models are independent meshes with local materials and no external assets.
let chooseModel;
(() => {
  let canvas = document.getElementById('modelCanvas');
  const still = document.getElementById('equipmentStill');
  if (!canvas) { chooseModel = () => {}; return; }
  const tankButton = document.getElementById('modelTank');
  const jetButton = document.getElementById('modelJet');
  const title = document.getElementById('modelTitle');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const palettes = {
    armor: '#5c655e', deck: '#687166', flank: '#4c564f', armorDark: '#414942',
    edge: '#75796a', tire: '#262b2b', track: '#393e3c', recess: '#21282b', alloy: '#8c9090',
    glass: '#377c8a', lamp: '#ffe3a1', white: '#c2c7be',
    skin: '#6e7e88', lighter: '#89989c', darkSkin: '#495c68', nozzle: '#4e5358',
    bronze: '#9c8b73', canopy: '#47727d'
  };
  const colors = {};
  function color(name) {
    if (colors[name]) return colors[name];
    const hex = palettes[name] || name;
    return colors[name] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  }
  function sub(a,b) {return a.map((n,i)=>n-b[i]);}
  function cross(a,b) {return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
  function dot(a,b) {return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
  function unit(p) {const length=Math.hypot(...p)||1;return p.map(n=>n/length)}
  let faces = [];
  function face(vertices, material, outward) {
    let normal = unit(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
    if (outward && dot(normal,outward)<0) normal=normal.map(n=>-n);
    const col=color(material);
    for(let i=1;i<vertices.length-1;i++) faces.push({pts:[vertices[0],vertices[i],vertices[i+1]],normal,col,kind:material==='lamp'?2:material==='glass'||material==='canopy'?1:0});
  }
  function connect(rings, material, ends=material) {
    const center=(r)=>[0,1,2].map(k=>r.reduce((s,p)=>s+p[k],0)/r.length);
    const first=center(rings[0]),last=center(rings[rings.length-1]);
    face(rings[0],ends,sub(first,last)); face(rings[rings.length-1],ends,sub(last,first));
    for(let j=0;j<rings.length-1;j++) {
      const a=rings[j],b=rings[j+1],c=center(a);
      for(let i=0;i<a.length;i++) {
        const k=(i+1)%a.length,mid=a[i].map((n,j)=>(n+a[k][j])/2);
        face([a[i],a[k],b[k],b[i]],material,sub(mid,c));
      }
    }
  }
  function slab(outline,y,h,material) {
    connect([y,y+h].map(top=>outline.map(([x,z])=>[x,top,z])),material);
  }
  function box(x,y,z,dx,dy,dz,m) {
    slab([[x-dx/2,z-dz/2],[x+dx/2,z-dz/2],[x+dx/2,z+dz/2],[x-dx/2,z+dz/2]],y-dy/2,dy,m);
  }
  function cylinder(a,b,r,s,m,n=12,ends=m) {
    const axis=unit(sub(b,a)), u=unit(cross(axis,Math.abs(axis[1])>.8?[1,0,0]:[0,1,0])), v=cross(axis,u);
    const rings=[a,b].map((p,j)=>Array.from({length:n},(_,i)=>{
      const t=i*Math.PI*2/n,rad=j?s:r;
      return p.map((n,k)=>n+rad*(Math.cos(t)*u[k]+Math.sin(t)*v[k]));
    }));
    connect(rings,m,ends);
  }
  function xbody(stations,mat,n=12) {
    const rings=stations.map(([x,y,z,rY,rZ])=>Array.from({length:n},(_,i)=>{
      const a=Math.PI*2*i/n;return [x,y+rY*Math.cos(a),z+rZ*Math.sin(a)];
    }));
    connect(rings,mat);
  }
  function bevelOutline(x0,x1,width,clip) {
    return [[x0,-width+clip],[x0+clip,-width],[x1-clip,-width],[x1,-width+clip],[x1,width-clip],[x1-clip,width],[x0+clip,width],[x0,width-clip]];
  }
  function sideStencil(x,y,z,s) {
    // A small fleet number applied as individual pale stencil strips.
    for (const [dx,dy,w,h] of [[0,0,.087,.017],[0,.13,.087,.017],[-.044,.065,.016,.13],[.044,.065,.016,.13],[.145,.13,.088,.017],[.19,.065,.016,.13]]) {
      const X=x+dx*s,Y=y+dy;
      face([[X-w/2,Y-h/2,z],[X+w/2,Y-h/2,z],[X+w/2,Y+h/2,z],[X-w/2,Y+h/2,z]],'white',[0,0,s]);
    }
  }
  function buildTank() {
    faces=[];
    for(const s of [-1,1]) {
      const z=.83*s;
      const contour=[[-1.96,.22],[-1.65,.035],[1.48,.035],[1.99,.36],[1.99,.60],[1.73,.77],[-1.72,.77],[-2.03,.56]];
      const trackRings=[z-.20,z+.20].map(z=>contour.map(([x,y])=>[x,y,z]));
      connect(trackRings,'track','recess');
      for(let i=0;i<8;i++){
        const x=-1.67+i*.46,y=(i===0||i===7)?.43:.33;
        const r=(i===0||i===7)?.255:.279;
        cylinder([x,y,z],[x,y,s*1.03],r,r,'tire',18);
        cylinder([x,y,s*1.033],[x,y,s*1.05],r*.74,r*.74,'armorDark',16);
        cylinder([x,y,s*1.052],[x,y,s*1.069],r*.30,r*.33,'flank',14);
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3;
          const X=x+Math.cos(a)*r*.53,Y=y+Math.sin(a)*r*.53;
          cylinder([X,Y,1.051*s],[X,Y,1.065*s],.022,.020,'alloy',5);
        }
      }
      for(let x=-1.51;x<1.46;x+=.19)box(x,.072,z,.13,.055,.43,'flank');
      for(let i=0;i<6;i++){
        const x=-1.58+i*.60;
        connect([[.61,.97],[.72,1.10],[.96,1.10],[1.035,.99]].map(([y,W])=>
          bevelOutline(x-.28,x+.28,.048,.026).map(([X,Z])=>[X,y,W*s+Z])),'armorDark','flank');
        for(const dx of [-.20,.20])cylinder([x+dx,.912,1.119*s],[x+dx,.912,1.151*s],.030,.026,'edge',6);
        box(x,.996,z+s*.208,.49,.020,.024,'edge');
      }
    }
    connect([[-1.88,1.86,.75,.48],[-2.04,2.15,1.03,.85],[-1.92,1.79,.92,1.055]].map(([x0,x1,w,y])=>bevelOutline(x0,x1,w,.20).map(([x,z])=>[x,y,z])),'armor','deck');
    for(let i=0;i<10;i++)box(-1.74+i*.065,1.077,0,.036,.035,1.22,'recess');
    const turret=[[-1.15,.98,.73,1.06],[-1.12,1.43,.78,1.33],[-.96,1.06,.58,1.67]];
    connect(turret.map(([a,b,w,y])=>bevelOutline(a,b,w,.22).map(([x,z])=>[x,y,z])),'armor','deck');
    for(const s of [-1,1]){
      box(-1.18,1.36,.49*s,.28,.29,.37,'armorDark');
      for(let i=0;i<4;i++){
        const X=-.80+i*.46;
        connect([[1.16,.77],[1.33,.83],[1.54,.70]].map(([y,Z])=>
          bevelOutline(X-.215,X+.215,.044,.030).map(([x,z])=>[x,y,Z*s+z])),'flank','armor');
        cylinder([X-.10,1.33,.854*s],[X-.10,1.33,.878*s],.019,.022,'edge',6);
      }
      // Stowage rails and rear bustle.
      for(const X of [-1.26,-.91])cylinder([X,1.43,s*.76],[X,1.59,s*.88],.026,.026,'armorDark',8);
      cylinder([-1.33,1.58,s*.88],[-.78,1.58,s*.88],.025,.025,'edge',8);
      cylinder([-1.29,1.47,s*.88],[-.80,1.47,s*.88],.024,.024,'flank',8);
      box(-1.21,1.40,s*.34,.36,.30,.55,'flank');
      for(let j=0;j<4;j++)box(-1.28+j*.081,1.566,s*.36,.022,.025,.49,'armorDark');
      const panel=[[-.75,1.345],[-.47,1.345],[-.47,1.39],[-.75,1.39]];
      face(panel.map(([x,y])=>[x,y,.869*s]),'white',[0,0,s]);
      sideStencil(-.30,1.253,.884*s,s);
      box(1.92,.946,.77*s,.15,.14,.19,'recess');
      box(2.001,.962,.77*s,.014,.058,.14,'lamp');
    }
    cylinder([.90,1.41,0],[1.62,1.41,0],.21,.15,'armorDark',12);
    cylinder([1.58,1.41,0],[3.62,1.41,0],.092,.062,'armor',14);
    cylinder([2.03,1.41,0],[2.46,1.41,0],.145,.124,'flank',12);
    cylinder([3.51,1.41,0],[3.74,1.41,0],.092,.092,'flank',12,'recess');
    cylinder([-.44,1.66,-.23],[-.44,1.76,-.23],.29,.27,'armorDark',16,'deck');
    cylinder([.19,1.66,.28],[.19,1.71,.28],.19,.20,'armorDark',12);
    box(-.06,1.78,-.28,.24,.14,.21,'flank');box(.073,1.79,-.28,.025,.075,.13,'glass');
    // Periscope cluster, raised hatch hinges and the smoke-darkened engine grille.
    for(let i=0;i<5;i++){
      const a=i*.63+.55;
      box(-.44+Math.cos(a)*.233,1.754,-.23+Math.sin(a)*.229,.073,.061,.067,'recess');
      box(-.44+Math.cos(a)*.233,1.788,-.23+Math.sin(a)*.229,.056,.012,.046,'glass');
    }
    for(let j=0;j<2;j++)box(-.71+j*.43,1.712,.11,.066,.045,.16,'edge');
    box(.50,1.66,-.31,.36,.23,.29,'armorDark');
    box(.692,1.695,-.31,.017,.088,.197,'glass');
    for(let i=0;i<3;i++)cylinder([2.45+i*.34,1.41,0],[2.49+i*.34,1.41,0],.092-i*.007,.092-i*.007,'edge',12);
    cylinder([-.88,1.65,.42],[-.98,2.22,.43],.015,.007,'alloy',6);
    return faces;
  }
  function buildJet() {
    faces=[];
    xbody([[-2.51,.65,0,.20,.48],[-1.89,.70,0,.32,.64],[-.5,.76,0,.40,.68],[.63,.77,0,.35,.53],[1.44,.71,0,.28,.36],[2.34,.63,0,.18,.22],[3.23,.56,0,.018,.02]],'skin',22);
    for(const s of [-1,1]) {
      const wing=[[-1.55,.33],[.97,.38],[-.17,1.37],[-1.66,2.55],[-2.03,2.43],[-1.62,1.23]].map(([x,z])=>[x,z*s]);
      slab(wing,.60,.07,'skin');
      const aileron=[[-1.6,1.16],[-1.47,1.13],[-1.76,2.22],[-1.91,2.34]].map(([x,z])=>[x,z*s]);slab(aileron,.673,.009,'darkSkin');
      slab([[-1.89,.40],[-2.08,.80],[-2.92,1.40],[-3.08,1.40],[-2.83,.43]].map(([x,z])=>[x,z*s]),.68,.045,'lighter');
      const fin=[[-1.46,.87,.37],[-2.24,1.67,.77],[-2.60,1.72,.83],[-2.48,.84,.50]];
      connect([-.025,.025].map(d=>fin.map(([x,y,z])=>[x,y,z*s+d])),'darkSkin','skin');
      const stripe=[[-2.04,1.42,.65],[-2.51,1.45,.70],[-2.53,1.52,.74],[-2.10,1.50,.70]];
      face(stripe.map(([x,y,z])=>[x,y,z*s+.032*s]),'edge',[0,1,s]);
      xbody([[-2.56,.66,s*.32,.23,.235],[-1.60,.64,s*.32,.30,.27],[-.17,.60,s*.40,.27,.21],[.60,.70,s*.51,.19,.14]],'darkSkin',10);
      cylinder([-2.48,.66,s*.32],[-2.69,.66,s*.32],.211,.186,'nozzle',16,'bronze');
      cylinder([-2.691,.66,s*.32],[-2.702,.66,s*.32],.15,.15,'recess',16);
      box(.57,.665,s*.49,.12,.255,.235,'darkSkin');box(.634,.668,s*.49,.010,.204,.177,'recess');
      // Access panels, navigation light and the raised wing-root fairing.
      slab([[-1.08,.77],[-.13,.75],[-.63,1.19],[-1.24,1.16]].map(([x,z])=>[x,z*s]),.674,.009,'darkSkin');
      slab([[-1.07,.79],[-.20,.77],[-.64,1.15],[-1.20,1.14]].map(([x,z])=>[x,z*s]),.686,.008,'skin');
      box(-1.77,.68,2.45*s,.075,.025,.040,s>0?'lamp':'glass');
      const gearZ=.60*s;
      cylinder([-.85,.64,.46*s],[-.91,.20,gearZ],.035,.044,'alloy',7);
      cylinder([-.91,.18,gearZ-.05],[-.91,.18,gearZ+.05],.16,.16,'tire',14);
    }
    xbody([[.22,1.035,0,.015,.12],[.49,1.065,0,.16,.25],[.87,1.018,0,.23,.27],[1.38,.95,0,.13,.20],[1.67,.882,0,.025,.06]],'canopy',24);
    cylinder([1.42,.51,0],[1.36,.18,0],.029,.035,'alloy',7);
    cylinder([1.36,.14,-.055],[1.36,.14,.055],.125,.125,'tire',12);
    return faces;
  }
  // A repeating packed surface map carries paint mottling, chips and fine abrasion.
  const textureSize=128, surface=new Uint8Array(textureSize*textureSize*4);
  let textureSeed=5099;
  const random=()=>((textureSeed=Math.imul(textureSeed,1664525)+1013904223>>>0)/4294967296);
  const layers=[4,8,16,32].map(size=>({size,data:Array.from({length:size*size},()=>random())}));
  function sampleLayer(layer,x,y){
    const {size,data}=layer;
    const X=x*size/textureSize,Y=y*size/textureSize;
    const i=Math.floor(X),j=Math.floor(Y),sx=X-i,sy=Y-j;
    const u=sx*sx*(3-2*sx),v=sy*sy*(3-2*sy);
    const get=(a,b)=>data[(a%size)+(b%size)*size];
    return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v;
  }
  for(let y=0;y<textureSize;y++)for(let x=0;x<textureSize;x++){
    const i=4*(y*textureSize+x),h=layers.map(layer=>sampleLayer(layer,x,y));
    surface[i]=Math.min(255,(.45*h[0]+.29*h[1]+.16*h[2]+.10*random())*255);
    surface[i+1]=Math.min(255,(.66*h[2]+.34*random())*255);
    surface[i+2]=Math.min(255,(.56*h[3]+.44*random())*255);surface[i+3]=255;
  }
  for(let i=0;i<54;i++){
    const x=random()*128|0,y=random()*128|0,L=1+random()*8|0;
    for(let j=0;j<L;j++)surface[4*(((x+j)%128)+(y%128)*128)+2]=235;
  }
  const meshes={tank:buildTank(),jet:buildJet()};
  const floor = {pts:[[-28,0,-28],[28,0,-28],[28,0,28],[-28,0,28]],normal:[0,1,0],col:[0,0,0]};
  let type='tank', yaw=-.68, pitch=.23, drag=null, lastDraw=0, active=true;
  let gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  let draw;
  const camera=()=>({cy:Math.cos(yaw),sy:Math.sin(yaw),cp:Math.cos(pitch),sp:Math.sin(pitch)});
  function dims(w,h) {
    const factor=Math.min(w/(type==='tank'?6.9:7.6),h/(type==='tank'?2.86:3.14));
    return [2*factor/w,2*factor/h];
  }
  function glRenderer() {
    const program=gl.createProgram();
    const vert=`precision mediump float; attribute vec3 pos,nrm,col;attribute float material;varying float kind; uniform vec4 cam; uniform vec2 scale; uniform vec2 offset; varying vec3 normal,p,color; void main(){
      vec3 q=pos-vec3(offset.x,offset.y,0.);float x=q.x*cam.x+q.z*cam.y,z=-q.x*cam.y+q.z*cam.x;
      float y=q.y*cam.z-z*cam.w, depth=q.y*cam.w+z*cam.z;
      gl_Position=vec4(x*scale.x,y*scale.y,-depth/31.,1.);normal=nrm;p=pos;color=col;kind=material;
    }`;
    const frag=`precision mediump float; varying vec3 normal,p,color;varying float kind;
    uniform vec4 cam;uniform float plane;uniform sampler2D worn;uniform float tank;
    void main(){
      vec3 eye=vec3(-cam.y*cam.z,cam.w,cam.x*cam.z);
      if(plane>.5){
        vec3 tex=texture2D(worn,p.xz*.31).rgb;
        float broad=exp(-.088*p.x*p.x-.13*p.z*p.z);
        float trackShadow=exp(-pow(abs(p.x)*.49,6.)-pow(abs(p.z)*1.05,8.));
        float castShadow=exp(-.20*(p.x+.45)*(p.x+.45)-1.4*(p.z+.63)*(p.z+.63));
        float seam=min(abs(fract(p.x*.21+.5)-.5),abs(fract(p.z*.24+.5)-.5));
        float wet=smoothstep(.48,.73,tex.r);
        vec3 c=vec3(.051,.069,.077)+broad*vec3(.12,.135,.13);
        c+=vec3(.31,.15,.048)*exp(-.12*(p.x-3.)*(p.x-3.)-.12*(p.z+3.)*(p.z+3.))*(.5+wet*.45);
        c+=vec3(.15,.23,.27)*exp(-.17*p.x*p.x-.32*(p.z-2.8)*(p.z-2.8))*(.4+wet*.6);
        c*=.88+tex.g*.18;c*=1.-.38*castShadow-.53*trackShadow;c*=.83+.17*smoothstep(.0,.006,seam);
        gl_FragColor=vec4(c,1.);return;
      }
      vec3 n=normalize(normal),l=normalize(vec3(.56,.86,-.42)),fill=normalize(vec3(-.46,.42,.82));
      vec3 an=abs(n);
      vec2 uv=an.y>=max(an.x,an.z)?p.xz:an.z>an.x?p.xy:p.zy;
      vec3 tex=texture2D(worn,uv*.59).rgb;
      float camo=smoothstep(.49,.56,texture2D(worn,p.xz*.23+p.xy*.17).r);
      float dirt=smoothstep(.50,.73,tex.r)*(1.-smoothstep(.24,1.55,p.y));
      float mottling=.80+.32*tex.r+.12*tex.g;
      vec3 base=color*mottling*mix(1.,.70,camo*tank);
      base=mix(base,vec3(.30,.245,.17),dirt*.28*tank);
      float ao=.60+.40*smoothstep(.2,1.0,p.y);
      vec3 key=vec3(1.03,.79,.55)*max(dot(n,l),0.);
      vec3 sky=vec3(.45,.61,.72)*max(dot(n,fill),0.);
      vec3 lit=base*(vec3(.29,.35,.38)+key+sky)*ao;
      float spec=pow(max(dot(n,normalize(l+eye)),0.),24.);
      float rim=pow(1.-abs(dot(n,eye)),4.);
      float scrape=smoothstep(.77,.93,tex.b);
      lit+=vec3(.42,.35,.25)*spec+vec3(.12,.20,.25)*rim*(.4+tex.g)+scrape*vec3(.20,.19,.15);
      if(kind>.5){float glint=pow(max(0.,dot(n,normalize(fill+eye))),10.);
        lit=mix(vec3(.045,.15,.17),vec3(.40,.70,.77),glint+.27*rim);}
      if(kind>1.5)lit=vec3(1.,.81,.54);
      gl_FragColor=vec4(lit,1.);
    }`;
    for(const [kind,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
      const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const a=['pos','nrm','col','material'].map(name=>gl.getAttribLocation(program,name));
    const u=Object.fromEntries(['cam','scale','offset','plane','tank','worn'].map(name=>[name,gl.getUniformLocation(program,name)]));
    function buffer(facets) {
      const data=[];
      for(const f of facets)for(const pt of f.pts)data.push(...pt,...f.normal,...f.col,f.kind||0);
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {buf,count:data.length/10};
    }
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,textureSize,textureSize,0,gl.RGBA,gl.UNSIGNED_BYTE,surface);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(u.worn,0);
    const ground=buffer([{...floor,pts:[floor.pts[0],floor.pts[1],floor.pts[2],floor.pts[0],floor.pts[2],floor.pts[3]]}]);
    const buffers={tank:buffer(meshes.tank),jet:buffer(meshes.jet)};
    function use(data) {
      gl.bindBuffer(gl.ARRAY_BUFFER,data.buf);
      a.forEach((loc,i)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,i===3?1:3,gl.FLOAT,false,40,i*12)});
      gl.drawArrays(gl.TRIANGLES,0,data.count);
    }
    return (w,h)=>{
      const {cy,sy,cp,sp}=camera(); gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.055,.078,.09,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      gl.uniform1f(u.tank,type==='tank'?1:0);gl.uniform4f(u.cam,cy,sy,cp,sp);gl.uniform2fv(u.scale,dims(w,h));gl.uniform2f(u.offset,type==='tank'?.62:0,1.045);
      gl.uniform1f(u.plane,1);use(ground);gl.uniform1f(u.plane,0);use(buffers[type]);
    };
  }
  function painterRenderer() {
    const ctx=canvas.getContext('2d');
    return (w,h)=>{
      const {cy,sy,cp,sp}=camera(),s=dims(w,h)[0]*w/2;
      const project=([x,y,z])=>{x-=type==='tank'?.62:0;y-=1.045;const a=x*cy+z*sy,b=-x*sy+z*cy;return [w/2+a*s,h/2-(y*cp-b*sp)*s,y*sp+b*cp]};
      ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#283332');grad.addColorStop(.7,'#16252b');grad.addColorStop(1,'#0e181b');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
      const pools=ctx.createLinearGradient(0,0,w,h);pools.addColorStop(0,'#59473166');pools.addColorStop(.50,'#41575430');pools.addColorStop(1,'#44677566');ctx.fillStyle=pools;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.translate(w*.46,h*.75);ctx.scale(s*2.7,s*.42);
      const shadow=ctx.createRadialGradient(0,0,.25,0,0,1);shadow.addColorStop(0,'#030909e8');shadow.addColorStop(.68,'#061013a0');shadow.addColorStop(1,'#09151800');ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
      const eye=[-sy*cp,sp,cy*cp], light=unit([.56,.86,-.42]);
      const W=canvas.width,H=canvas.height,dx=W/w,dy=H/h;
      const frame=ctx.getImageData(0,0,W,H);
      const depth=new Float32Array(W*H);depth.fill(-Infinity);
      const invLight=unit([-.46,.42,.82]);
      for(const f of meshes[type]) {
        const {normal,col}=f;
        if(dot(normal,eye)<-.001)continue;
        const tri=f.pts.map(p=>{const [x,y,z]=project(p);return [x*dx,y*dy,z]});
        const [a,b,c]=tri;
        const D=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
        if(Math.abs(D)<.02)continue;
        const L=Math.max(0,dot(normal,light)),rim=Math.max(0,dot(normal,invLight));
        const fresnel=Math.pow(1-Math.abs(dot(normal,eye)),4);
        const rgb=col.map((v,k)=>v*255*([.29,.35,.38][k]+L*[1.03,.79,.55][k]+rim*[.45,.61,.72][k])+fresnel*[20,30,36][k]);
        const nx=Math.abs(normal[0]),ny=Math.abs(normal[1]),nz=Math.abs(normal[2]);
        const U=ny>=Math.max(nx,nz)||nz>nx?0:2,V=ny>=Math.max(nx,nz)?2:1;
        const [p0,p1,p2]=f.pts;
        const texU0=p0[U]-p2[U],texU1=p1[U]-p2[U],texV0=p0[V]-p2[V],texV1=p1[V]-p2[V];
        const height=(p0[1]+p1[1]+p2[1])/3,ao=.66+.34*Math.min(1,height);
        if(f.kind===2){rgb[0]=255;rgb[1]=219;rgb[2]=149}
        if(f.kind===1){rgb[0]=25+fresnel*69;rgb[1]=77+fresnel*88;rgb[2]=84+fresnel*93}
        const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxX=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
        const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxY=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        for(let py=minY;py<=maxY;py++)for(let px=minX;px<=maxX;px++) {
          const x=px+.5-c[0], y=py+.5-c[1];
          const u=((b[1]-c[1])*x+(c[0]-b[0])*y)/D;
          const v=((c[1]-a[1])*x+(a[0]-c[0])*y)/D;
          if(u<0||v<0||u+v>1)continue;
          const z=c[2]+u*(a[2]-c[2])+v*(b[2]-c[2]),n=py*W+px;
          if(z<=depth[n])continue;
          depth[n]=z;const q=n*4;
          const X=p2[U]+u*texU0+v*texU1,Y=p2[V]+u*texV0+v*texV1;
          const idx=4*((Math.floor(X*76)&127)+128*(Math.floor(Y*76)&127));
          const camo=type==='tank'&&surface[4*((Math.floor(X*28)&127)+128*(Math.floor(Y*28)&127))]>137?.74:1;
          const shade=f.kind?1:(.80+.00125*surface[idx]+.00048*surface[idx+1])*ao*camo;
          const scratch=f.kind?0:Math.max(0,surface[idx+2]-205)*.52;
          frame.data[q]=rgb[0]*shade+scratch;frame.data[q+1]=rgb[1]*shade+scratch*.95;frame.data[q+2]=rgb[2]*shade+scratch*.83;
        }
      }
      ctx.putImageData(frame,0,0);
    };
  }
  if(gl){
    try {draw=glRenderer()}
    catch(error) {
      // A WebGL canvas cannot be rebound to 2D. Preserve its accessible controls on a fresh element.
      const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
      gl.getExtension('WEBGL_lose_context')?.loseContext();gl=null;
    }
  }
  if(!draw)draw=painterRenderer();
  chooseModel = next => {
    if(!meshes[next])return;
    if(type!==next){type=next;yaw=next==='jet'?-.71:-.68;pitch=next==='jet'?.36:.23}
    tankButton?.setAttribute('aria-pressed',String(type==='tank'));jetButton?.setAttribute('aria-pressed',String(type==='jet'));
    if(title)title.textContent=type==='tank'?'灰熊 · 主战坦克':'游隼 · 支援战机';
    canvas.setAttribute('aria-label',(type==='tank'?'坦克':'战机')+'立体模型，拖动或使用方向键旋转');
    lastDraw=0;
  };
  tankButton?.addEventListener('click',()=>chooseModel('tank'));jetButton?.addEventListener('click',()=>chooseModel('jet'));
  canvas.style.touchAction='pan-y';canvas.style.cursor='grab';canvas.tabIndex=0;
  canvas.addEventListener('keydown',e=>{
    const n={ArrowLeft:-1,ArrowRight:1}[e.key];if(n){e.preventDefault();yaw+=n*.16;lastDraw=0}
  });
  canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;drag={x:e.clientX,y:e.clientY,angle:yaw,elevation:pitch};canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'});
  canvas.addEventListener('pointermove',e=>{if(!drag||!e.isPrimary)return;yaw=drag.angle+(e.clientX-drag.x)*.012;pitch=Math.max(.07,Math.min(.70,drag.elevation+(e.clientY-drag.y)*.006));lastDraw=0});
  canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.style.cursor='grab'});
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{active=entry.isIntersecting;lastDraw=0}).observe(canvas);
  function animate(t) {
    requestAnimationFrame(animate);
    if(document.hidden||!active||(still&&!still.hidden)||t-lastDraw<40)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(!drag&&!reduced.matches&&lastDraw)yaw+=Math.min(100,t-lastDraw)*.000065;
    lastDraw=t;
    const d=Math.min(devicePixelRatio||1,gl?2:1.25);
    const W=Math.round(w*d),H=Math.round(h*d);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    draw(w,h);
  }
  chooseModel('tank');requestAnimationFrame(animate);
})();
