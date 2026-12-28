import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const COL={'Product name':'#d02650','Ingredients':'#2f9a4c','Composition table':'#1583ad','Dietary suitability':'#7fae1e','Pack description':'#4a5fd0','Other text':'#7d8790','Directions':'#c77a00','Warnings':'#c2410c','Allergens':'#8a3fb0','Origin':'#0f8a7a','Barcode':'#30363c','Brand':'#a83279','Storage':'#5d7a99'};
export const colour=l=>COL[l]||'#6a5acd';
const BED=4.3,DX=5.35,TOP=.62,HI=3.3,RZ=-4.55;
// tool -> [functions it performs, where it hangs]
export const TOOLS={camera:['layout_regions'],clamp:['fold_headings','orphan_headings'],ingredient:['ingredient_spans'],medicine:['medicine_sections','medicine_identity'],table:['widen_tables','framed_tables','borderless_tables','ruled_rows'],region:['region_blocks'],visual:['visual_blocks'],layout:['layout','group'],merge:['one_table','join_centred','one_box_per_table'],stamp:['name_the_product'],caliper:['apply_examples']};
const NAMES=Object.keys(TOOLS),toolOf={};for(const t of NAMES)for(const f of TOOLS[t])toolOf[f]=t;
export const M={},mat=(k,c,r,m=0,e)=>M[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,name:k,...(e?{emissive:c,emissiveIntensity:e}:{})});
mat('white','#e4e1d9',.42);mat('base','#a9a79f',.75);mat('dark','#24282d',.6);mat('steel','#c3c8cd',.25,.9);mat('iron','#4a5057',.4,.6);mat('orange','#ec5a1d',.38);mat('paper','#fbfaf7',.8);mat('light','#bdf3ff',.4,0,2.2);mat('glass','#0d1218',.08);mat('blue','#1583ad',.45);mat('alu','#aab1b7',.32,.85);mat('rubber','#15181b',.85);mat('brass','#c79a4b',.3,.9);M.tube=new THREE.MeshStandardMaterial({color:'#dfeef5',roughness:.08,transparent:true,opacity:.13,envMapIntensity:.15,name:'glass tube',depthWrite:false});
export const box=(w,h,d,m,r=.04)=>{const o=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)),typeof m=='string'?M[m]:m);o.castShadow=o.receiveShadow=true;return o};
export const cyl=(r,h,m,n=40)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,n),M[m]);o.castShadow=o.receiveShadow=true;return o};
export const at=(o,x,y,z)=>(o.position.set(x,y,z),o);
const TX={};
export function plate(text,w,h,{bg='#e9e7e1',fg='#15191d',font='700 64px "Avenir Next",system-ui,sans-serif',align='center',lines}={}){
  const key=[text,w,h,bg,fg,font,align].join('|');let t=TX[key];
  if(!t){const c=document.createElement('canvas'),k=lines?200:260;c.width=Math.max(8,Math.round(w*k));c.height=Math.max(8,Math.round(h*k));const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;g.textBaseline='middle';
    if(lines){g.font=`500 ${lines}px ui-monospace,Menlo,monospace`;g.textAlign='left';text.split('\n').forEach((s,i)=>g.fillText(s,14,14+lines*(.6+i*1.25)))}
    else{let px=c.height*.62;g.font=font.replace(/\d+px/,px+'px');const m=g.measureText(text).width;if(m>c.width*.9){px*=c.width*.9/m;g.font=font.replace(/\d+px/,px+'px')}g.textAlign=align;g.fillText(text,align=='center'?c.width/2:c.width*.05,c.height*.53)}
    t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;TX[key]=t}
  const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,roughness:.6}));o.receiveShadow=true;return o}
export const flat=o=>(o.rotation.x=-Math.PI/2,o);

/* A timeline: every moving part has keys for place, turn and size. Any moment can be computed directly. */
export class Line{
  constructor(){this.tr=new Map()}
  of(o){let r=this.tr.get(o);if(!r){r={p:[[0,o.position.toArray()]],r:[[0,[o.rotation.x,o.rotation.y,o.rotation.z]]],s:[[0,o.scale.toArray()]]};this.tr.set(o,r)}return r}
  last(o,k){const a=this.of(o)[k];return a[a.length-1][1]}
  to(o,t0,t1,v){const r=this.of(o);for(const k in v){const a=r[k],l=a[a.length-1];t0=Math.max(t0,l[0]);if(t0>l[0])a.push([t0,l[1]]);a.push([Math.max(t1,t0+1e-3),typeof v[k]=='number'?[v[k],v[k],v[k]]:v[k]])}return o}
  hide(o,t){return this.to(o,t,t+.001,{s:0})} show(o,t,d=.35){return this.to(o,t,t+d,{s:1})}
  at(a,T){let lo=0,hi=a.length-1;if(T>=a[hi][0])return a[hi][1];while(hi-lo>1){const m=lo+hi>>1;a[m][0]<=T?lo=m:hi=m}const[A,B]=[a[lo],a[hi]];let u=(T-A[0])/(B[0]-A[0]);u=Math.max(0,Math.min(1,u));u=u*u*(3-2*u);return A[1].map((x,i)=>x+(B[1][i]-x)*u)}
  seek(T){T=Math.max(T,.002);for(const[o,r]of this.tr){if(r.p.length>1)o.position.fromArray(this.at(r.p,T));if(r.r.length>1)o.rotation.set(...this.at(r.r,T));if(r.s.length>1){const s=this.at(r.s,T);o.visible=Math.max(...s)>.002;o.scale.set(...s.map(x=>Math.max(x,.0001)))}}}
}
export class Machine{
  constructor(d,tex){this.d=d;this.tex=tex;this.g=new THREE.Group();this.g.name='Block Studio machine';this.L=new Line();this.steps=[];this.cam=[];this.tiles=[];this.build()}
  add(o,x=0,y=0,z=0,n,fn){at(o,x,y,z);if(n)o.name=n;if(fn)o.userData.fn=fn;this.g.add(o);return o}
  frame(){
    // the bench: a drilled plate on a steel frame
    {const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#b4b3ad';g.fillRect(0,0,128,128);g.fillStyle='#d5d4ce';g.beginPath();g.arc(64,64,11,0,7);g.fill();g.fillStyle='#2b2f33';g.beginPath();g.arc(64,64,8,0,7);g.fill();
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(26,16);t.anisotropy=16;const p=flat(new THREE.Mesh(new THREE.PlaneGeometry(18.3,11.5),new THREE.MeshStandardMaterial({map:t,roughness:.42,metalness:.35,name:'drilled plate'})));p.receiveShadow=true;this.add(p,.3,.002,0,'Bench top')}
    this.add(box(18.4,.3,11.6,'alu',.06),.3,-.152,0,'Bench plate');this.add(box(17.6,.42,10.8,'iron',.05),.3,-.5,0,'Bench frame');
    for(const x of[-7.9,.3,8.5])for(const z of[-4.8,4.8]){this.add(box(.5,2.9,.5,'iron',.06),x,-2.1,z,'Bench leg');this.add(cyl(.42,.14,'rubber'),x,-3.6,z,'Bench foot');this.add(cyl(.12,.3,'steel',20),x,-3.45,z,'Foot screw')}
    for(const z of[-4.8,4.8])this.add(box(16.4,.24,.24,'iron',.04),.3,-2.9,z,'Bench brace');
    // linear rails for the reading arch and the blade, with end stops
    for(const z of[-2.45,2.45]){this.add(box(5.1,.07,.13,'steel',.015),0,.535,z,'Linear rail');for(const x of[-2.5,2.5])this.add(box(.1,.14,.2,'orange',.02),x,.57,z,'End stop')}
    this.bolts([[-2.47,-2.2],[2.47,-2.2],[-2.47,2.2],[2.47,2.2]].flatMap(([x,z])=>[[x,.5,z],[x+DX,.5,z]]),.055);
    for(const[a,b,w,h]of[[DX,-2.42,4.9,.1],[DX,2.42,4.9,.1],[DX-2.42,0,.1,4.9],[DX+2.42,0,.1,4.9]])this.add(box(w,.09,h,'alu',.02),a,.53,b,'Deck frame');
    // the wall screen shows the step that is running
    this.add(box(6.5,1.75,.16,'dark',.07),.3,5.28,-5.75,'Screen');for(const x of[-1.7,2.3])this.add(box(.16,.9,.12,'iron',.03),x,4.15,-5.72,'Screen arm');
    {const c=this.sc=document.createElement('canvas');c.width=1600;c.height=400;this.st=new THREE.CanvasTexture(c);this.st.colorSpace=THREE.SRGBColorSpace;this.st.anisotropy=8;const p=new THREE.Mesh(new THREE.PlaneGeometry(6.3,1.575),new THREE.MeshStandardMaterial({color:'#000',emissive:'#fff',emissiveMap:this.st,emissiveIntensity:.95,roughness:.3,name:'screen'}));this.add(p,.3,5.28,-5.665,'Screen picture')}
    this.add(box(5.2,.5,5.2,'white',.1),0,.25,0,'Work bed');this.add(box(5.2,.5,5.2,'white',.1),DX,.25,0,'Block deck');this.add(box(4.7,.02,4.7,'dark',.01),DX,.51,0,'Deck mat');
    this.add(box(3.9,.36,6.6,'white',.1),-5.75,.18,0,'Copy table','deskew');
    for(const x of[-8.35,8.9])this.add(box(.3,HI+.3,.3,'white',.06),x,(HI+.3)/2,-5.3,'Gantry post');for(const x of[-8.35,8.9]){this.add(box(.62,.12,.62,'iron',.03),x,.06,-5.3,'Post base');for(const s of[-1,1])this.add(box(.035,HI,.06,'dark',.01),x+s*.055,HI/2+.2,-5.14,'Post groove')}this.bolts([-8.35,8.9].flatMap(x=>[-1,1].flatMap(a=>[-1,1].map(b=>[x+a*.23,.12,-5.3+b*.23]))),.045);
    this.add(box(17.5,.22,.26,'iron',.05),.27,HI+.38,-5.3,'Gantry rail');for(const y of[HI+.32,HI+.45])this.add(box(17.1,.045,.05,'steel',.01),.27,y,-5.155,'Gantry track');for(const x of[-8.3,8.84])this.add(box(.36,.5,.5,'dark',.05),x,HI+.5,-5.3,'Rail end cap');
    this.bridge=this.add(box(.3,.26,7.4,'white',.07),8.1,HI+.68,-5.6,'Gantry arm beam');this.bridge.add(at(box(.32,.06,6.6,'orange',.02),0,0,0));this.car=this.add(box(.7,.62,.62,'iron',.08),8.1,HI+.6,-5.3,'Gantry carriage');
    this.trolley=this.add(box(.74,.5,.74,'orange',.1),8.1,HI+.64,-2,'Gantry trolley');this.quill=this.add(cyl(.11,2.3,'steel'),8.1,HI+1.0,-2,'Gantry arm');
    // motors, a hose and a collar ride with the arm
    this.trolley.add(at(cyl(.19,.42,'dark'),.0,.44,.12),at(cyl(.2,.05,'alu'),0,.67,.12),at(box(.5,.3,.06,'dark',.02),0,0,.375),at(box(.1,.05,.02,'light',.01),-.14,.06,.41));this.bolts([[-.3,.25,-.3],[.3,.25,-.3],[.3,.25,.3],[-.3,.25,.3]],.035,this.trolley);
    this.car.add(at(cyl(.17,.4,'dark'),0,.46,0),at(cyl(.18,.05,'alu'),0,.68,0));this.quill.add(at(cyl(.17,.16,'alu'),0,-.86,0),at(cyl(.15,.12,'orange'),0,-1.09,0));
    {const c=new THREE.CatmullRomCurve3([[0,.05,3.0],[.32,.5,2.2],[.34,.55,1],[.3,.35,.35]].map(p=>new THREE.Vector3(...p))),h=new THREE.Mesh(new THREE.TubeGeometry(c,30,.045,10),M.rubber);h.castShadow=true;this.bridge.add(h)}
    this.add(box(15.4,.12,.16,'iron',.03),.27,2.62,RZ-.3,'Tool rack');for(const x of[-7.2,7.7])this.add(box(.14,2.7,.14,'iron',.03),x,1.3,RZ-.3,'Rack leg');for(let i=0;i<NAMES.length;i++){const x=-6.6+i*1.37;this.add(box(.34,.07,.34,'iron',.02),x,2.53,RZ-.1,'Tool holder')}
    this.tool={};NAMES.forEach((n,i)=>{const x=-6.6+i*1.37,g=this.tools(n);this.add(g,x,2.42,RZ,'Tool '+n,TOOLS[n][0]);this.tool[n]={g,x};const p=plate(TOOLS[n][0]+'()',1.27,.26,{font:'700 40px ui-monospace,Menlo,monospace'});this.add(p,x,2.86,RZ-.2,'Name '+n,TOOLS[n][0]);this.add(box(1.31,.3,.05,'white',.02),x,2.86,RZ-.235,'Name back '+n)});
    // reading arch and cutting blade ride on the bed itself
    this.arch=new THREE.Group();for(const z of[-2.45,2.45])this.arch.add(at(box(.24,1.1,.12,'white',.04),0,.55,z));this.arch.add(at(box(.34,.22,5.02,'white',.07),0,1.14,0),at(box(.12,.05,4.6,'light',.02),0,1.01,0),at(box(.36,.05,3.6,'orange',.02),0,1.16,0));for(const z of[-1.5,-.5,.5,1.5])this.arch.add(at(cyl(.09,.16,'dark',24),.0,.98,z));for(const z of[-2.45,2.45])this.arch.add(at(box(.4,.12,.22,'iron',.03),0,.07,z));this.add(this.arch,-2.38,.5,0,'Reading arch','recognize');
    this.blade=new THREE.Group();for(const z of[-2.45,2.45])this.blade.add(at(box(.12,.9,.12,'iron',.03),0,.45,z));this.blade.add(at(box(.16,.16,5.02,'iron',.04),0,.92,0),at(box(.03,.42,4.5,'steel',.01),0,.66,0));for(const z of[-2.45,2.45])this.blade.add(at(box(.34,.12,.22,'iron',.03),0,.07,z),at(cyl(.1,.22,'orange',24),0,1.06,z*.86));this.add(this.blade,2.42,.5,0,'Cutting blade','panels');
    // the saved-correction drawer and the JSON printer
    this.add(box(1.5,.55,.8,'white',.06),DX-1.2,.28,3.75,'Correction drawer','apply_examples');this.add(box(1.3,.03,.02,'dark',.005),DX-1.2,.47,4.15,'Drawer gap');this.add(box(.4,.05,.09,'steel',.02),DX-1.2,.13,4.19,'Drawer handle');const pl=plate('saved corrections',1.3,.24);this.add(pl,DX-1.2,.3,4.155,'Drawer label','apply_examples');
    this.add(box(2.0,.7,.8,'white',.08),DX+.9,.35,3.6,'JSON printer','export');this.add(box(1.7,.04,.1,'dark',.01),DX+.9,.71,3.75,'Printer slot');{const r=cyl(.07,1.66,'rubber',24);r.rotation.z=Math.PI/2;this.add(r,DX+.9,.73,3.62,'Printer roller')}for(let i=0;i<3;i++)this.add(cyl(.045,.04,['orange','light','iron'][i],20),DX+.12+i*.14,.71,3.36,'Printer button');
  }
  bolts(P,r,to=this.g){const g=new THREE.CylinderGeometry(r,r,r*.9,6),n=P.length,m=[];for(const p of P)m.push(g.clone().translate(p[0],p[1]+r*.4,p[2]));const o=new THREE.Mesh(mergeGeometries(m),M.steel);o.castShadow=true;o.name='Bolts';to.add(o)}
  tell(s){if(this.said==s)return;this.said=s;const g=this.sc.getContext('2d');g.fillStyle='#0c1318';g.fillRect(0,0,1600,400);g.fillStyle='#ff8a4c';g.font='700 84px ui-monospace,Menlo,monospace';g.textBaseline='alphabetic';g.fillText(s.fn+'()',54,122);g.fillStyle='#eef5f8';g.font='500 58px "Avenir Next",system-ui,sans-serif';let l='',y=214;for(const w of s.say.split(' ')){if(g.measureText(l+w).width>1490){g.fillText(l,54,y);y+=70;l='';if(y>370)return void(this.st.needsUpdate=true)}l+=w+' '}g.fillText(l,54,y);this.st.needsUpdate=true}
  tools(n){const g=new THREE.Group();g.add(at(cyl(.13,.16,'orange'),0,-.08,0),at(cyl(.15,.04,'alu'),0,-.18,0),at(cyl(.06,.5,'steel'),0,-.35,0));const y=-.62;
    const pad=(w,d,m)=>{g.add(at(box(w,.1,d,'white',.03),0,y,0));for(const a of[-1,1])for(const b of[-1,1])g.add(at(cyl(.03,.12,'steel',12),a*w*.36,y+.06,b*d*.36),at(cyl(.05,.05,'rubber',20),a*w*.36,y-.07,b*d*.36),at(cyl(.062,.03,m,20),a*w*.36,y-.11,b*d*.36),at(cyl(.05,.04,'rubber',20),a*w*.36,y-.14,b*d*.36),at(cyl(.07,.03,m,20),a*w*.36,y-.175,b*d*.36))};
    if(n=='camera')g.add(at(box(.6,.32,.44,'white',.07),0,y,0),at(cyl(.15,.16,'dark'),0,y-.2,0),at(cyl(.11,.17,'glass'),0,y-.21,0));
    else if(n=='clamp'||n=='merge'){g.add(at(box(.86,.1,.2,'white',.03),0,y,0));for(const a of[-1,1])g.add(at(box(.07,.34,.26,n=='merge'?'orange':'blue',.02),a*.38,y-.16,0))}
    else if(n=='stamp')g.add(at(cyl(.1,.2,'iron'),0,y,0),at(box(.6,.13,.34,M.stampred||(M.stampred=new THREE.MeshStandardMaterial({color:COL['Product name'],roughness:.4,name:'stamp'})),.04),0,y-.15,0));
    else if(n=='caliper'){g.add(at(box(.96,.09,.12,'steel',.02),0,y,0));for(const a of[-.44,.1])g.add(at(box(.05,.4,.1,'steel',.01),a,y-.2,0));g.add(at(box(.26,.2,.18,'orange',.03),.12,y,0))}
    else pad(.66,.44,{ingredient:'lIng',medicine:'lMed',table:'lTab',region:'blue',visual:'dark',layout:'iron'}[n]);
    return g}
  build(){
    for(const[k,l]of[['lIng','Ingredients'],['lMed','Allergens'],['lTab','Composition table']])if(!M[k])mat(k,colour(l),.45);
    const d=this.d,L=this.L,[W,H]=d.size,s=BED/Math.max(W,H);this.s=s;this.frame();
    const px=(x,y)=>[(x-W/2)*s,(y-H/2)*s];let t=0;
    const cam=(t,p,l)=>this.cam.push([t,[...p,...l]]);
    const V={all:[[.1,10.6,17.4],[.3,.95,-.5]],copies:[[-4.9,6.6,8.8],[-4.2,.5,.2]],bed:[[-.3,6.7,7.7],[.05,.5,.05]],both:[[2.4,8.3,9.5],[2.75,.4,-.15]],deck:[[5.1,6.6,7.5],[DX,.5,0]],print:[[4.2,6.8,10.6],[4.45,.5,1.75]],gap:[[1.8,6.0,7.2],[.3,.6,-.3]]};
    const view=(v,t)=>{const l=this.cam[this.cam.length-1];if(l&&l[2]==v)return;if(l)this.cam.push([t,l[1],l[2]]);this.cam.push([t+(l?1.3:0),[...V[v][0],...V[v][1]],v])};
    const step=(fn,say,t0,t1,extra={})=>this.steps.push({fn,say,t0,t1,...extra});
    // ---- intake
    const sheet=(img,w,h,big,n)=>{const k=big/Math.max(w,h),g=new THREE.Group(),p=flat(new THREE.Mesh(new THREE.PlaneGeometry(w*k,h*k),new THREE.MeshStandardMaterial({map:this.tex[img],roughness:.75})));p.position.y=.021;p.receiveShadow=true;g.add(p,at(box(w*k+.03,.03,h*k+.03,'paper',.008),0,0,0));g.name=n;return g};
    const o0=d.copies[0],orig=sheet(o0.img,...o0.size,BED,'Photo');this.table=this.add(cyl(2.35,.1,'dark',80),0,.55,0,'Turntable','quarter_turns');const ringm=new THREE.Mesh(new THREE.TorusGeometry(2.4,.045,12,90),M.orange);ringm.rotation.x=Math.PI/2;this.add(ringm,0,.56,0,'Turntable ring','quarter_turns');
    this.add(orig,-5.75,.9,0);orig.scale.setScalar(.8);view('all',0);
    step('process','One product photo goes in. The machine has to find every block of information on it.',0,3.6);
    L.to(orig,1.4,2.1,{p:[-5.75,2.1,0]});L.to(orig,2.1,3.0,{p:[0,2.1,0],s:1});L.to(orig,3.0,3.5,{p:[0,TOP,0]});t=3.6;
    if(d.turn){const T=d.turn,side=T.flat==null,a=side?T.right:T.flat,b=side?T.left:T.up,ns=side?['turned right','turned left']:['as it is','upside down'];view('bed',t);
      const spin=(o)=>{L.to(o,t+.9,t+1.9,{r:[0,side?-Math.PI/2:Math.PI,0]});L.to(o,t+2.7,t+3.6,{r:[0,T.ret?-T.ret*Math.PI/180:0,0]})};spin(orig);spin(this.table);this.sweep(t,.8);this.sweep(t+1.9,.8);
      this.gauges(t+.3,[[ns[0],a],[ns[1],b]],[-1.1,1.1],2.98,'quarter_turns',t+6.1);
      step('quarter_turns',T.n?`It reads the ${T.n} biggest lines both ways round: ${Math.round(a)} ${ns[0]}, ${Math.round(b)} ${ns[1]}. ${T.ret?'It turns the photo '+T.ret+' degrees.':side?'Neither side wins clearly, so nothing is turned.':'Upside down would have to win by 1.5 times, so nothing is turned.'}`:'There is too little text to judge, so nothing is turned.',t,t+5.6);t+=5.6}
    // ---- the copies compete
    view('copies',t);const zs=[-2.15,0,2.15],cs=d.copies.map((c,i)=>{const g=sheet(c.img,...c.size,1.85,'Copy '+c.kind);this.add(g,-5.1,.4,zs[i]);g.userData.fn=i?(c.kind=='unbent'?'unbend':'rectify'):'deskew';L.hide(g,0);return g});
    const mx=Math.max(...d.copies.map(c=>c.score));d.copies.forEach((c,i)=>{const a=t+.3+i*.9;L.to(cs[i],a,a+.01,{p:[-3.9,.4,zs[i]],s:[.02,1,1]});L.to(cs[i],a+.01,a+.8,{p:[-5.1,.4,zs[i]],s:1});
      const n=plate(c.kind,1.1,.24);n.rotation.x=-Math.PI/2;n.rotation.z=0;this.add(n,-5.1,.372,zs[i]+1.05,'Name '+c.kind,'deskew');this.column(-6.75,.36,zs[i],c.score/mx*1.9,String(c.score),t+3.1+i*.45,i==d.win)});
    const w=d.copies[d.win];step('deskew',`It makes copies and reads each one: ${d.copies.map(c=>c.kind+' '+c.score).join(', ')} characters read with confidence. The ${w.kind} copy is kept.`,t,t+7.2);
    if(d.win){L.to(orig,t+4.9,t+5.5,{p:[0,1.7,0]});L.to(orig,t+5.5,t+6.1,{p:[0,1.7,4.4],s:.0});L.to(cs[d.win],t+5.2,t+5.7,{p:[-5.1,1.8,zs[d.win]]});L.to(cs[d.win],t+5.7,t+6.7,{p:[0,1.8,0],s:BED/1.85});L.to(cs[d.win],t+6.7,t+7.1,{p:[0,TOP,0]})}
    else{L.to(cs[0],t+5,t+5.4,{p:[-5.1,.9,zs[0]]});L.to(cs[0],t+5.6,t+6,{p:[-5.1,.4,zs[0]]})}
    t+=7.2;const main=d.win?cs[d.win]:orig;
    // ---- read: the arch passes, and every line it reads comes loose as a tile
    view('bed',t);const blank=this.add(box(W*s+.03,.03,H*s+.03,'paper',.008),0,TOP-.004,0,'Blank label');L.hide(blank,0);
    const tm=new THREE.MeshStandardMaterial({map:this.tex[d.img],roughness:.7,name:'print'}),T0=t+.5,TD=3.4;
    d.lines.forEach((l,i)=>{const[x0,y0,x1,y1]=l.box,w=Math.max((x1-x0)*s,.02),h=Math.max((y1-y0)*s,.02),[cx,cz]=px((x0+x1)/2,(y0+y1)/2),g=new THREE.Group(),pg=new THREE.PlaneGeometry(w,h),u=pg.attributes.uv;
      for(let k=0;k<4;k++)u.setXY(k,(u.getX(k)?x1:x0)/W,1-(u.getY(k)?y0:y1)/H);const p=flat(new THREE.Mesh(pg,tm));p.position.y=.027;p.receiveShadow=true;g.add(box(w+.012,.05,h+.01,'paper',.006),p);
      this.add(g,cx,TOP-.01,cz,'Line '+(i+1)+': '+l.text.slice(0,40));g.userData.line=i;L.hide(g,0);const a=T0+(cx+2.38)/4.76*TD;L.to(g,a,a+.01,{s:1});L.to(g,a+.01,a+.3,{p:[cx,TOP+.42,cz]});L.to(g,a+.75,a+1.15,{p:[cx,TOP+.045,cz]});this.tiles.push({g,x:cx,z:cz,own:null})});
    L.to(this.arch,T0,T0+TD,{p:[2.38,.5,0]});L.to(this.arch,T0+TD+1.2,T0+TD+2.3,{p:[-2.38,.5,0]});L.to(blank,T0+TD+.02,T0+TD+.03,{s:1});L.to(main,T0+TD+.03,T0+TD+.04,{s:0});
    const avg=d.lines.reduce((q,l)=>q+l.score,0)/d.lines.length;step('recognize',`The reading networks found ${d.lines.length} lines of print, ${(avg*100).toFixed(0)}% sure on average. Each line is now a loose tile. Nothing says yet which lines belong together.`,t,t+6.6);t+=6.6;
    // ---- the project's rules, one recorded decision at a time
    let held=null,prev=[],frames=new Map();this.tray=new Map();const Q=[this.quill.position.x,HI+1.0,-2];
    const go=(x,y,z,t0,t1)=>{L.to(this.bridge,t0,t1,{p:[x,HI+.68,z-3.6]});L.to(this.car,t0,t1,{p:[x,HI+.6,-5.3]});L.to(this.trolley,t0,t1,{p:[x,HI+.64,z]});L.to(this.quill,t0,t1,{p:[x,y+1.15,z]});if(held)L.to(this.tool[held].g,t0,t1,{p:[x,y,z]})};
    const take=n=>{if(held==n)return;if(held){const q=this.tool[held];go(q.x,3.0,RZ,t,t+.55);go(q.x,2.42,RZ,t+.55,t+.75);held=null;t+=.75}if(n){const q=this.tool[n];go(q.x,3.0,RZ,t,t+.4);go(q.x,2.42,RZ,t+.4,t+.6);held=n;go(q.x,3.0,RZ,t+.65,t+.85);t+=.85}};
    const setFrames=(R,t0)=>{const want=new Map(R.map(r=>[r.join(),r]));for(const[k,f]of frames)if(!want.has(k)){L.to(f,t0,t0+.4,{s:[1,.0,1]});L.to(f,t0+.4,t0+.41,{s:0});frames.delete(k)}
      let i=0;for(const[k,r]of want)if(!frames.has(k)){const[a,b]=px(r[0],r[1]),[c,e]=px(r[2],r[3]),g=new THREE.Group(),m=r[4]=='table'?'orange':'blue',w=c-a+.05,h=e-b+.05;for(const q of[-1,1])g.add(at(box(w,.05,.028,m,.008),0,0,q*h/2),at(box(.028,.05,h,m,.008),q*w/2,0,0));this.add(g,(a+c)/2,2.1,(b+e)/2,'Region '+r[4]);g.userData.fn='layout_regions';L.hide(g,0);const q=t0+.25+i++*.07;L.show(g,q,.25);L.to(g,q+.25,q+.8,{p:[(a+c)/2,TOP+.1,(b+e)/2]});frames.set(k,g)}return i};
    const tray=(b,t0,ti)=>{const[a,c]=px(b.box[0],b.box[1]),[e,f]=px(b.box[2],b.box[3]),g=new THREE.Group(),w=Math.max(e-a,.1)+.07,h=Math.max(f-c,.08)+.07,cm=M['c'+b.label]||mat('c'+b.label,colour(b.label),.45),y=.55+(b.k%7)*.0015;g.add(box(w,.06,h,cm,.02));for(const q of[-1,1])g.add(at(box(w,.05,.025,cm,.008),0,.045,q*(h/2-.0125)),at(box(.025,.05,h,cm,.008),q*(w/2-.0125),.045,0));const tw=Math.min(Math.max(b.label.length*.088,.42),1.7),p=flat(plate(b.label,tw,.17,{bg:colour(b.label),fg:'#fff'})),pb=box(tw,.035,.17,cm,.01);at(p,-w/2+tw/2,.119,-h/2-.03);at(pb,-w/2+tw/2,.1,-h/2-.03);g.add(p,pb);this.add(g,DX+(a+e)/2,y,(c+f)/2,'Block '+b.label);g.userData.block=b.k;L.hide(g,0);L.show(g,t0,.3);this.tray.set(b.k,g);return g};
    const lay=(i,t0,td,fly)=>{const q=this.tiles[i],y=TOP+.0;if(q.own!=null&&!fly)return;const c=L.last(q.g,'p');if(fly){const tx=DX+q.x;L.to(q.g,t0,t0+td*.25,{p:[c[0],1.35,c[2]]});L.to(q.g,t0+td*.25,t0+td*.8,{p:[tx,1.35,q.z]});L.to(q.g,t0+td*.8,t0+td,{p:[tx,y,q.z]})}};
    for(const S of d.steps){const fn=S.fn,t0=t;
      if(fn=='panels'){view('bed',t);const c=(S.spans||[]).slice(1).map(q=>px(q[0],0)[0]);let p=2.42,a=t+.3;const ord=[...c].sort((x,y)=>y-x);
          for(const x of ord){L.to(this.blade,a,a+.8,{p:[x,.5,0]});L.to(this.blade,a+.8,a+1.05,{p:[x,.22,0]});L.to(this.blade,a+1.05,a+1.3,{p:[x,.5,0]});const m=this.add(box(.05,.05,H*s+.3,'orange',.01),x,TOP+.03,0,'Cut',fn);L.hide(m,0);L.show(m,a+1.0,.1);a+=1.3}
          L.to(this.blade,a,a+1.1,{p:[-2.1,.5,0]});L.to(this.blade,a+1.1,a+2.0,{p:[2.42,.5,0]});t=a+2.2;step(fn,S.say,t0,t);continue}
      const nw=S.blocks,old=new Map(prev.map(b=>[b.k,b])),fresh=nw.filter(b=>!old.has(b.k)),gone=prev.filter(b=>!nw.some(n=>n.k==b.k)),chg=nw.filter(b=>old.has(b.k)&&(old.get(b.k).label!=b.label||old.get(b.k).box.join()!=b.box.join()));
      if(fn=='export'){take(null);go(8.1,3,RZ+.6,t,t+.8);view('print',t);const js=JSON.stringify(d.out.map(b=>({label:b.label,box:b.box,text:b.text.replace(/\n/g,' ').slice(0,26)})),null,0).replace(/\},/g,'},\n').replace(/,"text/g,',\n   "text').slice(0,1500),pp=new THREE.Group(),n=js.split('\n').length,h=Math.min(2.2,.12+n*.079),p=flat(plate(js,1.6,h,{bg:'#fbfaf7',lines:12}));at(p,0,.0,h/2);pp.add(p);this.add(pp,DX+.9,.735,3.78,'JSON strip',fn);pp.rotation.x=.16;L.of(pp);L.to(pp,0,.001,{s:0});L.to(pp,t+.4,t+.41,{s:[1,1,.01]});L.to(pp,t+.41,t+3,{s:1});nw.forEach((b,i)=>{const o=this.tray.get(b.k),a=t+.3+i*.12;if(!o)return;const up=(g)=>{const c=L.last(g,'p');L.to(g,a,a+.2,{p:[c[0],c[1]+.22,c[2]]});L.to(g,a+.2,a+.5,{p:c})};up(o);b.ids.forEach(q=>up(this.tiles[q].g))});t+=5.2;step(fn,S.say,t0,t);view('all',t-.6);t+=1.2;break}
      take(toolOf[fn]);const onDeck=['one_table','join_centred','name_the_product','one_box_per_table','apply_examples','group'].includes(fn);
      view(fn=='apply_examples'?'print':onDeck?'deck':fresh.length?'both':'bed',t);
      if(['layout_regions','orphan_headings','fold_headings'].includes(fn)){go(0,2.7,.1,t,t+.6);const n=setFrames(S.regions,t+.5);t+=1.6+n*.07;if(fn=='fold_headings'){go(0,1.75,.1,t-.9,t-.5);go(0,2.6,.1,t-.4,t)}t+=.5}
      else{setFrames(onDeck?[]:S.regions,t);
        const swap=(b,a)=>{const o=this.tray.get(b.k);L.to(o,a,a+.25,{s:0});tray(b,a+.12)};
        const c=fresh.length,D=c>4?.95:1.9;
        if(fn=='apply_examples'&&S.gauge){const b=chg[0]||nw[0],[x,z]=px((b.box[0]+b.box[2])/2,(b.box[1]+b.box[3])/2);go(DX+x,1.55,z,t,t+.7);this.gauges(t+.6,[['overlap',S.gauge[0],1,.75],['text',S.gauge[1],1,.9]],[DX-3.15,DX-2.3],4.25,fn);t+=2.4}
        else if(!c&&!chg.length&&!gone.length){const x=onDeck?DX:0;go(x-.8,1.75,.5,t,t+.5);go(x+.7,1.75,-.5,t+.5,t+1.3);go(x+.7,2.6,-.5,t+1.3,t+1.6);t+=1.6}
        for(const b of fresh){const[x,z]=px((b.box[0]+b.box[2])/2,(b.box[1]+b.box[3])/2),from=b.ids.filter(i=>this.tiles[i].own==null),mv=b.ids.filter(i=>this.tiles[i].own!=null);
          if(from.length){go(x,1.42,z,t,t+D*.3);const a=t+D*.32;go(x,2.05,z,a,a+D*.6*.25);go(DX+x,2.05,z,a+D*.6*.25,a+D*.6*.8);go(DX+x,1.36,z,a+D*.6*.8,a+D*.6);from.forEach(i=>{lay(i,a,D*.6,true);this.tiles[i].own=b.k});tray(b,a+D*.35);t=a+D*.6+.06}
          else{go(DX+x,1.36,z,t,t+.5);const a=t+.5;mv.forEach(i=>{const g=this.tiles[i].g,p=L.last(g,'p');L.to(g,a,a+.4,{p:[p[0],1.5,p[2]]});L.to(g,a+.9,a+1.3,{p});this.tiles[i].own=b.k});tray(b,a+.5);t=a+1.5}}
        for(const b of chg){const[x,z]=px((b.box[0]+b.box[2])/2,(b.box[1]+b.box[3])/2);if(!fresh.length)go(DX+x,1.3,z,t,t+.45),t+=.45;swap(b,t);b.ids.forEach(i=>{const q=this.tiles[i];if(q.own==null){lay(i,t,.9,true)}q.own=b.k});t+=.5}
        for(const b of gone){L.to(this.tray.get(b.k),t,t+.3,{s:0});this.tray.delete(b.k)}if(gone.length)t+=.4;
        t+=fn=='apply_examples'?2.2:S.say.length*.011}
      step(fn,S.say,t0,t);prev=nw}
    this.end=t;L.seek(0)}
  sweep(t,d){this.L.to(this.arch,t,t+d,{p:[2.38,.5,0]});this.L.to(this.arch,t+d,t+d+.0011,{p:[2.38,.5,0]});this.L.to(this.arch,t+d+.1,t+d*2+.1,{p:[-2.38,.5,0]})}
  column(x,y,z,h,txt,t,win,mark){const L=this.L,c=new THREE.Group(),b=box(.34,1,.34,win===false?'iron':'orange',.02);b.position.y=.5;c.add(b);{const T=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,2.0,40,1,true),M.tube);T.scale.y=mark!=null?.62:x<-5?1:.62;this.add(T,x,y+T.scale.y,z,'Gauge tube');this.add(cyl(.34,.06,'iron'),x,y+.03,z,'Gauge foot');for(let i=1;i<5;i++)this.add(box(.1,.012,.012,'dark',.003),x-.26,y+T.scale.y*2*i/5,z+.16,'Gauge tick')}this.add(c,x,y,z,'Gauge '+txt);L.of(c);L.hide(c,0);L.to(c,t-.02,t-.01,{s:[1,.001,1]});L.to(c,t,t+.9,{s:[1,Math.max(h,.02),1]});
    const p=plate(txt,.72,.27);this.add(p,x,y+.02,z+.3,'Reading '+txt);p.position.set(x,y+h+.2,z+.33);p.rotation.x=-.45;L.hide(p,0);L.show(p,t+.8,.25);if(mark!=null){const m=box(.52,.03,.52,'dark',.01);this.add(m,x,y+mark,z,'Pass mark');L.hide(m,0);L.show(m,t-.3,.2)}return[c,p]}
  gauges(t,list,xs,z,fn,off){const mx=Math.max(...list.map(l=>l[2]||l[1]||1));list.forEach((l,i)=>{const o=this.column(xs[i],.0,z,(l[1]||0)/mx*1.15,l[2]?l[1].toFixed(2):String(Math.round(l[1]||0)),t+i*.9,i==0||!!l[2],l[3]?l[3]*1.15:null),n=flat(plate(l[0],.8,.2));this.add(n,xs[i],.012,z+.42,'Gauge name '+l[0],fn);o.forEach(q=>q.userData.fn=fn)})}
  view(T){const a=this.cam;return this.L.at(a,T)}
  index(T){let k=0;this.steps.forEach((s,i)=>{if(T>=s.t0-1e-6)k=i});return k}
  dispose(){this.g.traverse(o=>o.geometry&&o.geometry.dispose())}
}
