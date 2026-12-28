// Level 2: every function of the app as a station, wired the way the code calls them, with the data of a real run.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,cyl,at,flat,plate,M,mat,Line,colour} from './machine.js';
mat('floor','#c2c0b8',.6,.1);mat('net','#1583ad',.4);
const W=11,D=15.6,PX=12.6,PZ=8.6,NW=2.95,ND=1.3,ROW=2.06,K=.4,mono='700 40px ui-monospace,Menlo,monospace';
const many=(n,w)=>`${n} ${w}${n==1?'':'s'}`;
/* n: [id, column, row, title, function, file, what it does, options] */
function plan(d){
  const by=f=>d.steps.filter(s=>s.fn==f),say=(...f)=>{const a=f.flatMap(by).map(s=>s.say);return a.length>1&&by('group').length>1&&f.length==1?a.map((t,i)=>`Face ${i+1}: ${t}`).join(' '):a.join(' ')},last=d.steps[d.steps.length-1],F=last.facts||{},T=d.turn||{},
    grew=f=>by(f).reduce((n,s)=>{const i=d.steps.indexOf(s),p=i?d.steps[i-1].blocks:[],k=new Set(p.map(b=>b.k));return n+s.blocks.filter(b=>!k.has(b.k)).length},0),faces=(by('panels')[0]?.spans||[[0]]).length,c=d.copies,w=c[d.win],co=k=>c.find(x=>x.kind==k),
    regs=by('layout_regions').reduce((n,s)=>n+s.regions.length,0),after=f=>{const s=by(f);return s.length?s[s.length-1].blocks.length:0},ap=by('apply_examples')[0],learned=ap&&/was applied/.test(ap.say),avg=d.lines.reduce((q,l)=>q+l.score,0)/Math.max(1,d.lines.length),n=last.blocks.length,ex=d.examples.length>0,left=by('layout').length>0;
  const N=[];let S;const stage=(t,f)=>{S={t,f,i:N.length?N[N.length-1].S.i+1:0}},add=(id,col,row,title,fn,file,about,res,txt,o={})=>N.push({id,col,row,title,fn,file,about,res,say:txt,S,...o});
  stage('Upload','app.py');
  add('upload',0,0,'upload()','upload','app.py','Takes one JPEG, PNG or WebP photo of up to 32 MB.','1 photo in','The browser sends one photo to the server.');
  add('process',0,1,'process()','process','app.py','Opens the photo, checks it is 24 megapixels or less, applies the camera rotation, then cleans the picture and stores it.',`${c[0].size[0]} × ${c[0].size[1]} px`,`The photo is opened at ${c[0].size[0]} × ${c[0].size[1]} pixels.`,{from:['upload']});
  stage('Preprocess','semantic.py');
  add('turn',0,0,'quarter_turns()','quarter_turns','semantic.py','Reads up to 12 big lines both ways round and turns the photo only on a clear win.',T.ret?`turned ${T.ret}°`:'not turned',T.flat!=null?`As it is, the biggest lines score ${Math.round(T.flat)}. Upside down they score ${Math.round(T.up)}. ${T.ret?`It turns the photo ${T.ret} degrees.`:'Nothing is turned.'}`:T.ret?`It turns the photo ${T.ret} degrees.`:'Nothing is turned.',{from:['process']});
  add('orig',-1,1,'original','deskew','semantic.py','The photo as it was taken. It is the one to beat.',`score ${c[0].score}`,`${c[0].score} characters are read with 85% confidence or more.`,{from:['turn']});
  for(const[id,col,fn,k,what]of[['flat',0,'rectify','flattened','Undoes the slant of a photo taken at an angle, using the slope of the text lines.'],['bent',1,'unbend','unbent','Runs a small network that straightens print on curved packs.']]){const q=co(k);add(id,col,1,fn+'()',fn,'semantic.py',what,q?`score ${q.score}`:'no change needed',q?`The ${k} copy reads ${q.score} characters with confidence.`:`There was nothing to ${k=='unbent'?'unbend':'flatten'}.`,{from:['turn'],skip:!q,net:id=='bent'})}
  add('deskew',0,2,'deskew()','deskew','semantic.py','Keeps the flattened copy if it reads at least as well, and the unbent copy only if it reads 5% better.',`${w.kind} wins`,`The ${w.kind} copy is kept, with ${w.score}.`,{from:['orig','flat','bent'],gate:1});
  add('prep',0,3,'preprocess()','preprocess','semantic.py','Can also enlarge the picture, boost contrast and sharpen it. These are options in the upload form, and all are off by default.',`${d.size[0]} × ${d.size[1]} px`,`The clean picture is ${d.size[0]} × ${d.size[1]} pixels. No enlarging or sharpening was asked for.`,{from:['deskew']});
  stage('Queue','app.py');
  add('save',0,0,'save()','save','app.py','Writes the picture as a PNG and its record as a JSON file. There is no database.','state: queued','The picture and its record are written to disk, marked as queued.',{from:['prep']});
  add('job',0,1,'regroup()','regroup','app.py','A single background worker takes one job at a time, so the page stays responsive.','state: processing','The background worker picks the job up.',{from:['save']});
  add('resume',1,2,'resume_jobs()','resume_jobs','app.py','After a restart, puts unfinished jobs back in the queue.','only after a restart','Only needed after a restart.',{skip:1,ghost:['job']});
  stage('Read','semantic.py');
  add('det',0,0,'Text detector','recognize','semantic.py','A PP-OCRv4 network finds a box around every printed line.',many(d.lines.length,'box').replace('boxs','boxes'),`The detector draws a box around ${many(d.lines.length,'line')} of print.`,{from:['job'],net:1});
  add('rec',0,1,'English reader','recognize','semantic.py','A PP-OCRv5 network reads the letters in each box and says how sure it is.',`${(avg*100).toFixed(0)}% sure`,`The reader turns each box into text. It is ${(avg*100).toFixed(0)}% sure on average.`,{from:['det'],net:1});
  add('spaced',1,2,'spaced()','spaced','semantic.py','Puts back missing word gaps. Only the older reader needs it, because the English reader prints its own spaces.','not needed','The English reader prints its own spaces.',{skip:1,ghost:['rec']});
  add('lines',0,3,'recognize()','recognize','semantic.py','Returns each line as a box, its text and a score.',many(d.lines.length,'line'),`${many(d.lines.length,'loose line')}. Nothing says yet which belong together.`,{from:['rec']});
  stage('Split faces','semantic.py');const flatgap=F.face_cuts==null&&faces>1;
  add('panels',0,0,'panels()','panels','semantic.py','Looks for a flat, one-colour gap with print on both sides.',flatgap?`${faces} faces`:'no flat gap',flatgap?say('panels'):'No flat gap runs between two faces.',{from:['lines']});
  add('cuts',0,1,'face_cuts()','face_cuts','semantic.py','Looks for an empty band where the background colour jumps. It runs only when there is no flat gap.',F.face_cuts?(faces>1?`cut at ${F.face_cuts.join(', ')} px`:'no cut'):'not needed',faces>1?say('panels'):'No jump in background colour between faces either.',{from:['panels'],skip:!F.face_cuts});
  add('detect',0,2,'detect()','detect','semantic.py','Sends each face on by itself, so a block can never cross two faces.',many(faces,'face'),faces>1?`Each of the ${faces} faces is grouped by itself.`:'The whole label goes on as one face.',{from:[F.face_cuts?'cuts':'panels'],gate:1});
  stage('Group','semantic.py');
  add('regions',-1,0,'layout_regions()','layout_regions','semantic.py','The PP-DocLayoutV3 network marks titles, paragraphs, tables and pictures.',many(regs,'region'),say('layout_regions'),{from:['detect'],net:1});
  add('reread',0,0,'reread()','reread','semantic.py','Reads empty regions again at 4 times the size, but only if most text regions came back empty.',F.reread?'faint print':'not needed',F.reread?'Most text regions came back empty, so they need a closer read. That network does not run in this page.':'The reader found print in most regions.',{from:['regions'],skip:!F.reread});
  add('ingr',1,0,'ingredient_spans()','ingredient_spans','ingredients.py','Finds an ingredients heading and takes the lines under it.',many(grew('ingredient_spans'),'block'),say('ingredient_spans'),{from:[F.reread?'reread':'regions'],over:!F.reread});
  add('med',1,1,'medicine_sections()','medicine_sections','sections.py','Takes licence numbers, licence holders and allergen advice. medicine_identity() then finds the medicine’s name.',many(grew('medicine_sections'),'block'),say('medicine_sections'),{from:['ingr']});
  add('fold',0,1,'fold_headings()','fold_headings','semantic.py','Joins a heading to all the text under it, after orphan_headings() has caught headings left on their own.',by('fold_headings').some(s=>/became/.test(s.say))?'headings joined':'nothing to join',say('fold_headings'),{from:['med']});
  add('tab',-1,1,'borderless_tables()','borderless_tables','sections.py','Finds rows and columns of figures. framed_tables() does the same for tables with a printed frame.',by('borderless_tables').some(s=>/sees [1-9]/.test(s.say))?'table found':'no table',say('borderless_tables'),{from:['fold']});
  add('wide',-1,2,'widen_tables()','widen_tables','semantic.py','Pulls stray figures back into their table, so a nutrient and its amount stay together. table_rows() adds the rows, and ruled_rows() handles tables nothing has read yet.',by('widen_tables').length?many(F.table_rows||0,'table row'):'no table',say('widen_tables')||'There is no table to widen.',{from:['tab']});
  add('reg',0,2,'region_blocks()','region_blocks','semantic.py','Puts each loose line in the printed region that covers more than 55% of it.',many(grew('region_blocks'),'block'),say('region_blocks'),{from:['wide']});
  add('vis',1,2,'visual_blocks()','visual_blocks','semantic.py','Keeps marks such as barcodes, logos and seals.',many(grew('visual_blocks'),'mark'),say('visual_blocks'),{from:['reg']});
  add('gate',1,3,'Lines left?','group','semantic.py','If every line has a block, grouping is done. If not, the vision model or the layout rules place the rest.',left?'yes':'no, all placed',left?'Some lines still have no block.':'Every line already has a block.',{from:['vis'],gate:1});
  add('layout',0,4,'layout()','layout','layout.py','Places the last lines by their wording, size and spacing.',left?many(grew('layout'),'block'):'not needed',say('layout')||'No loose line is left to place.',{from:['gate'],skip:!left});
  add('vlm',1,4,'propose()','propose','semantic.py','Asks an optional local vision model, Qwen2.5-VL, to group the leftover lines. If it fails, layout() takes over.','not chosen','This run used the faster layout rules, not the vision model.',{skip:1,net:1,ghost:['gate']});
  stage('Finish','semantic.py');
  add('one',-1,0,'one_table()','one_table','semantic.py','Keeps a nutrition panel as one block, with its heading.','checked',say('one_table'),{from:[left?'layout':'gate']});
  add('cent',0,0,'join_centred()','join_centred','semantic.py','Joins centred lines printed one under the other.',by('join_centred').some(s=>/were joined/.test(s.say))?'lines joined':'nothing to join',say('join_centred'),{from:['one']});
  add('name',1,0,'name_the_product()','name_the_product','semantic.py','Marks the big print near the top as the product name.',by('name_the_product').some(s=>/^Big/.test(s.say))?'name found':'no new name',say('name_the_product'),{from:['cent']});
  add('tidy',1,1,'one_box_per_table()','one_box_per_table','semantic.py','Folds rows, captions and notes into the table that holds them.',`${after('one_box_per_table')} blocks`,say('one_box_per_table'),{from:['name']});
  add('learn',0,2,'apply_examples()','apply_examples','feedback.py','Reuses a past human correction. The block must overlap by 75% and its text must match by 90%.',learned?'correction reused':ex?'no match':'none saved',say('apply_examples'),{from:['tidy']});
  add('ready',0,3,'save()','save','app.py','Stores the finished blocks in the record.','state: ready',`${many(n,'block')} stored. The label is ready to review.`,{from:['learn']});
  stage('Review and export','app.py');
  add('ui',0,0,'Review page','home','app.py','A person checks the boxes in the browser and can redraw, relabel or delete them. A box drawn by hand is read on the spot.',`${n} boxes shown`,`The ${n} blocks are drawn on the photo for a person to check.`,{from:['ready']});
  add('edit',0,1,'edit()','edit','app.py','Saves the reviewed blocks and marks the label as reviewed.',ex?'corrected earlier':'waits for a person',ex?'A person corrected this label by hand on an earlier upload and saved it.':'Nobody has corrected this label yet.',{from:['ui'],skip:!ex});
  add('corr',-1,2,'correction_examples()','correction_examples','feedback.py','Compares the machine’s blocks with the saved ones and keeps each change as an example.',ex?many(d.examples.length,'example'):'none yet',ex?`That change was kept as ${many(d.examples.length,'example')}.`:'Nothing has been corrected.',{from:['edit'],skip:!ex});
  add('spread',-1,3,'start_feedback()','start_feedback','app.py','Tries every saved example on the labels nobody has reviewed yet.',ex?'back to Finish':'none yet',ex?'The saved example feeds apply_examples(), which is how this run could reuse it.':'There is no example to spread.',{from:['corr'],skip:!ex});
  add('zip',1,2,'export_zip()','export_zip','app.py','Downloads a zip with one JSON file per photo.',`${n} blocks as JSON`,`${many(n,'block')} leave as one JSON file, named after the photo.`,{from:[ex?'edit':'ui']});
  add('all',1,3,'begin_export()','begin_export','app.py','Builds one combined JSON for a whole batch in the background.','for whole batches','Used to export a whole batch as one file.',{skip:1,ghost:['zip']});
  return N}

export class Level2{
  constructor(d,tex){this.d=d;this.tex=tex;this.g=new THREE.Group();this.g.name='Block Studio level 2';this.g.scale.setScalar(K);this.L=new Line();this.steps=[];this.cam=[];this.build()}
  add(o,x,y,z,n,p=this.g){at(o,x,y,z);o.name=n||'';p.add(o);return o}
  tell(){}
  view(T){return this.L.at(this.cam,T)}
  index(T){let k=0;this.steps.forEach((s,i)=>{if(T>=s.t0-1e-6)k=i});return k}
  dispose(){this.g.traverse(o=>o.geometry&&o.geometry.dispose())}
  /* the label as it stands after a stage: its photo, loose lines, cuts, or blocks */
  board({img,size=this.d.size,lines,blocks,spans,json}){const g=new THREE.Group(),[w,h]=size,s=4/Math.max(w,h),Y=.06;
    g.add(box(4.3,.1,4.3,'dark',.05));if(json){g.add(at(flat(plate(json,2.9,3.9,{bg:'#fbfaf7',lines:18})),0,Y,0));return g}
    const uv=(p,[a,b,c,e])=>{const u=p.attributes.uv;for(let k=0;k<4;k++)u.setXY(k,(u.getX(k)?c:a)/w,1-(u.getY(k)?b:e)/h);return p},m=new THREE.MeshStandardMaterial({map:this.tex[img],roughness:.7});
    if(!lines){const p=flat(new THREE.Mesh(new THREE.PlaneGeometry(w*s,h*s),m));p.receiveShadow=true;g.add(at(p,0,Y,0));return g}
    if(!blocks)g.add(at(box(w*s,.05,h*s,'paper',.01),0,Y,0));
    for(const b of blocks||[]){const[a,c,e,f]=b.box,k='c'+b.label,cm=M[k]||mat(k,colour(b.label),.45);g.add(at(box((e-a)*s+.05,.09,(f-c)*s+.05,cm,.015),((a+e)/2-w/2)*s,Y+.03,((c+f)/2-h/2)*s))}
    const top=[],sides=[];for(const l of lines){const[a,b,c,e]=l.box,x=((a+c)/2-w/2)*s,z=((b+e)/2-h/2)*s,W=Math.max((c-a)*s,.02),H=Math.max((e-b)*s,.02);top.push(uv(new THREE.PlaneGeometry(W,H),l.box).rotateX(-Math.PI/2).translate(x,Y+.142,z));sides.push(new THREE.BoxGeometry(W,.06,H).translate(x,Y+.11,z))}
    if(top.length){const p=new THREE.Mesh(mergeGeometries(top),m),q=new THREE.Mesh(mergeGeometries(sides),M.paper);p.receiveShadow=q.castShadow=true;g.add(q,p)}
    for(const q of(spans||[]).slice(1))g.add(at(box(.06,.3,h*s+.2,'orange',.01),(q[0]-w/2)*s,Y+.12,0));return g}
  build(){const d=this.d,L=this.L,N=plan(d),id={},ST=[];for(const n of N){id[n.id]=n;(ST[n.S.i]??={...n.S,n:[]}).n.push(n)}
    const px=i=>(i%4-1.5)*PX,pz=i=>i<4?-PZ:PZ;
    this.add(box(4*PX+1.6,.5,4*PZ-.6,'iron',.15),0,-.27,0,'Base');this.add(box(4*PX+1.7,.12,4*PZ-.5,'alu',.05),0,-.42,0,'Base trim');for(const x of[-1,0,1])for(const z of[-1,1]){this.add(box(1.1,8.2,1.1,'iron',.12),x*(2*PX-1.4),-4.6,z*(2*PZ-2),'Leg');this.add(cyl(.95,.35,'rubber'),x*(2*PX-1.4),-8.85,z*(2*PZ-2),'Foot')}
    const S=d.steps,find=f=>S.filter(s=>s.fn==f),grouped=find('group').slice(-1)[0],fin=S[S.length-1].blocks,o0=d.copies[0],spans=find('panels')[0]?.spans;
    const js=JSON.stringify(d.out.map(b=>({box:b.box,text:b.text.replace(/\n/g,' ').slice(0,16)}))).replace(/\},/g,'},\n').replace(/,"text/g,',\n "text');
    const shows=[{img:o0.img,size:o0.size},{img:d.img},{img:d.img},{img:d.img,lines:d.lines},{img:d.img,lines:d.lines,spans},{img:d.img,lines:d.lines,blocks:grouped?.blocks||[]},{img:d.img,lines:d.lines,blocks:fin},{json:js.split('\n').slice(0,34).join('\n')}],cap=['The photo','The copy that reads best','Waiting its turn','Loose lines','Faces','Blocks','Finished blocks','Exported JSON'];
    this.bd=[];ST.forEach((s,i)=>{const x=px(i),z=pz(i);s.x=x;s.z=z;this.add(box(W,.14,D,'floor',.12),x,.05,z,'Platform '+s.t);
      const sign=new THREE.Group();sign.add(box(5.0,.14,1.5,'dark',.06));sign.add(at(flat(plate(`${i+1}  ${s.t}`,4.7,.85,{bg:'#24282d',fg:'#ffffff',align:'left'})),0,.075,-.24),at(flat(plate(s.f,4.7,.42,{bg:'#24282d',fg:'#ff9a63',align:'left',font:mono})),0,.075,.45));sign.rotation.x=.62;this.add(sign,x-2.65,.75,z-D/2+1.35,'Sign '+s.t);
      this.add(box(.2,.75,.2,'steel',.03),x-4.4,.4,z-D/2+1.1,'Sign leg');this.add(box(.2,.75,.2,'steel',.03),x-.9,.4,z-D/2+1.1,'Sign leg');
      const b=this.board(shows[i]);b.rotation.x=.72;b.scale.setScalar(.95);this.add(b,x+2.85,1.65,z-D/2+2.05,cap[i]);b.userData.show=cap[i];L.hide(b,0);this.bd.push(b);for(const q of[-1.6,1.6])this.add(box(.2,2.6,.2,'steel',.03),x+2.85+q,1.2,z-D/2+.75,'Board leg');
      for(const n of s.n){n.x=x+n.col*3.55;n.z=z-D/2+5.15+n.row*ROW}});
    // stations
    for(const n of N){const g=new THREE.Group(),skip=n.skip,body=skip?'alu':'white';
      if(n.gate){const c=new THREE.Mesh(new THREE.CylinderGeometry(.86,.92,.62,4,1).rotateY(Math.PI/4),M[skip?'alu':'orange']);c.scale.set(1.85,1,.84);c.castShadow=c.receiveShadow=true;g.add(at(c,0,.31,0))}
      g.add(at(box(NW+.14,.12,ND+.14,'iron',.04),0,.06,0),at(box(NW,.58,ND,body,.09),0,.36,0));for(const q of[-1,1])g.add(at(box(.09,.34,ND-.3,n.gate?'orange':n.net?'net':'dark',.02),q*(NW/2),.36,0));
      g.add(at(flat(plate(n.title,NW-.24,.5,{bg:skip?'#8b939a':'#24282d',fg:'#fff',font:/\(/.test(n.title)?mono:undefined})),0,.655,-.3));const lamp=box(NW-.3,.07,.06,'orange',.02);
      const r=flat(plate(n.res,NW-.24,.42,{bg:skip?'#b9bfc4':'#fbfaf7',fg:skip?'#363d43':'#15191d'}));g.add(at(r,0,.656,.27));n.r=r;if(!skip){g.add(at(lamp,0,.36,ND/2+.01));n.lamp=lamp}
      this.add(g,n.x,.12,n.z,n.title);g.userData.node=n;n.g=g;L.of(g)}
    // belts
    const Y=.15,route=(a,b,over)=>{if(a.S.i==b.S.i){if(over){const z=a.z-ND/2-.24;return[[a.x,a.z],[a.x,z],[b.x,z],[b.x,b.z]]}if(Math.abs(a.x-b.x)<.1||Math.abs(a.z-b.z)<.1)return[[a.x,a.z],[b.x,b.z]];const m=b.z-ROW/2;return[[a.x,a.z],[a.x,m],[b.x,m],[b.x,b.z]]}
      const sb=ST[b.S.i],lane=sb.x-W/2-.8;if(b.S.i==4)return[[a.x,a.z],[a.x,0],[lane+.25,0],[lane+.25,b.z],[b.x,b.z]];const f=ST[a.S.i].z+D/2-.45;return[[a.x,a.z],[a.x,f],[lane,f],[lane,b.z],[b.x,b.z]]};
    const belt=(P,m='orange')=>P.slice(1).map((b,i)=>{const a=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),g=new THREE.Group(),r=-Math.atan2(b[1]-a[1],b[0]-a[0]);const k=box(l+.36,.1,.36,'dark',.04);k.rotation.y=r;this.add(k,(a[0]+b[0])/2,Y,(a[1]+b[1])/2,'Belt');if(m){g.add(at(box(l+.1,.03,.13,m,.01),l/2,0,0));g.rotation.y=r;this.add(g,a[0],Y+.06,a[1],'Path taken');L.hide(g,0)}return{g,l}});
    for(const n of N)for(const f of n.ghost||[])belt(route(id[f],n),null);
    const E=new Map();for(const n of N)for(const f of n.from||[])E.set(f+'>'+n.id,{P:route(id[f],n,n.over),n:n});for(const e of E.values()){e.B=belt(e.P,e.n.skip?null:'orange')}
    // the run
    let t=0,cur=-1;const cam=(p,l,t,dur)=>{const v=[...p,...l].map(q=>q*K),c=this.cam,z=c[c.length-1];if(z)c.push([Math.max(t,z[0]),z[1]]);c.push([t+(z?dur:0),v])};
    const all=[[0,45,36],[0,0,.6]];cam(...all,0);this.steps.push({fn:'process',file:'app.py',title:'The whole app',say:`Eight stages take one photo to JSON. Orange marks the route ${d.name?'this label':'the label'} really took.`,about:'Each station is one function. Blue ends mark a neural network, orange ends a decision, and grey stations were not needed on this run. Click any station to see what it does and its code.',t0:0,t1:4.2});t=3.2;
    const feed=[];for(const n of N){if(n.skip){L.hide(n.r,0);n.sk=1;continue}
      const s=ST[n.S.i],t0=t;if(n.S.i!=cur){if(cur>=0)L.show(this.bd[cur],t-.9,.5);cur=n.S.i}
      cam([s.x+.25*(n.x-s.x),19.2,s.z+15.2],[s.x+.3*(n.x-s.x),0,s.z-.5+.18*(n.z-s.z)],t,1.1);const inn=(n.from||[]).filter(f=>!id[f].skip);let go=.15;
      for(const f of inn){const e=E.get(f+'>'+n.id),tot=e.B.reduce((q,b)=>q+b.l,0),dur=Math.min(2.6,.55+tot*.09),p=new THREE.Group();p.add(box(.62,.16,.46,'orange',.04));p.add(at(flat(new THREE.Mesh(new THREE.PlaneGeometry(.5,.36),new THREE.MeshStandardMaterial({map:this.tex[d.img],roughness:.7}))),0,.085,0));this.add(p,e.P[0][0],Y+.14,e.P[0][1],'Carrier');L.hide(p,0);let a=t+.15;L.to(p,a,a+.02,{s:1});
        e.B.forEach((b,i)=>{const q=e.P[i+1],k=dur*b.l/tot;L.to(b.g,a,a+.01,{s:[.001,1,1]});L.to(b.g,a+.01,a+k,{s:1});L.to(p,a,a+k,{p:[q[0],Y+.14,q[1]]});a+=k});L.hide(p,a);go=Math.max(go,a-t)}
      const u=t+go;L.hide(n.lamp,0);L.to(n.lamp,u,u+.01,{s:[.001,1,1]});L.to(n.lamp,u+.01,u+.4,{s:1});L.to(n.g,u,u+.16,{p:[n.x,.02,n.z]});L.to(n.g,u+.16,u+.4,{p:[n.x,.12,n.z]});L.hide(n.r,0);L.show(n.r,u+.3,.3);
      t=u+1.5+Math.min(3.2,n.say.length*.017);if(n.id=='spread')feed.push(t);const st={fn:n.fn,file:n.file,title:n.title,say:n.say,about:n.about,t0,t1:t};n.step=st;this.steps.push(st)}
    for(const n of N)if(n.sk){const ix=N.indexOf(n),p=N.slice(0,ix).reverse().find(q=>q.step);L.show(n.r,p?p.step.t1-.5:1,.3)}
    // saved corrections go back to the Finish stage
    if(!id.spread.skip){const a=id.spread,b=id.learn,x=ST[7].x-W/2-.35,P=[[a.x,a.z],[a.x,a.z+1.35],[x,a.z+1.35],[x,b.z+.35],[b.x,b.z+.35]],B=belt(P,'blue'),tot=B.reduce((q,c)=>q+c.l,0);let k=a.step.t0+1.3;B.forEach(c=>{const e=k+1.6*c.l/tot;L.to(c.g,k,k+.01,{s:[.001,1,1]});L.to(c.g,k+.01,e,{s:1});k=e})}
    L.show(this.bd[7],t-.4,.5);cam(...all,t+.6,1.6);const n=d.out.length;this.steps.push({fn:'export',file:'app.py',title:'The whole app',say:`One photo became ${many(n,'labelled block')} of JSON.`,about:'Click any station to see what it did.',t0:t+.6,t1:t+4.5});this.end=t+4.5;L.seek(0)}
}
