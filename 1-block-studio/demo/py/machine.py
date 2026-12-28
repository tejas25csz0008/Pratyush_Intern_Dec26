"""Runs the project's own files, unchanged, and writes down every decision.

The three neural networks (reader, layout model, unwarper) cannot run in a web
page, so their recorded output is fed in. Everything after them is live code.
"""
import copy, json, sys, types
from difflib import SequenceMatcher
import numpy as np

def stubs():
    """Stand-ins for libraries that only the networks need."""
    cv2=types.ModuleType('cv2'); cv2.COLOR_RGB2GRAY=7; cv2.setNumThreads=lambda n:None
    def cvt(a,code):
        a=a.astype(np.int64); return ((a[...,0]*4899+a[...,1]*9617+a[...,2]*1868+8192)>>14).astype(np.uint8)
    cv2.cvtColor=cvt
    ocr=types.ModuleType('rapidocr_onnxruntime'); ocr.RapidOCR=None
    rl=types.ModuleType('rapid_layout'); rl.ModelType=rl.RapidLayout=None
    ut=types.ModuleType('rapid_layout.utils'); ty=types.ModuleType('rapid_layout.utils.typings'); ty.RapidLayoutInput=None
    sys.modules.update({'cv2':cv2,'rapidocr_onnxruntime':ocr,'rapid_layout':rl,'rapid_layout.utils':ut,'rapid_layout.utils.typings':ty})

CLAIM=('ingredient_spans','medicine_sections','medicine_identity','borderless_tables')
WATCH=CLAIM+('panels','layout_regions','orphan_headings','fold_headings','framed_tables','widen_tables','table_rows','ruled_rows',
             'region_blocks','rejoin','visual_blocks','layout','group','one_table','join_centred','name_the_product','one_box_per_table')
q=lambda s,n=42: '"'+(s if len(s)<=n else s[:n-1].rstrip()+'…').replace('\n',' ')+'"'
many=lambda n,w: f'{n} {w}'+('' if n==1 else 's')

def run(image,lines,regions,examples):
    """image: PIL; lines: OCR lines; regions: layout output per face. Returns (steps, blocks)."""
    import semantic, feedback
    lines=[dict(copy.deepcopy(l),i=k) for k,l in enumerate(lines)]
    text={l['i']:l['text'] for l in lines}; steps=[]; facts=dict(face_cuts=None,reread=False,table_rows=0); st=dict(blocks=[],regions=[],face=-1,off=0,spans=[[0,image.width]],n=0,panel=[])
    keep={n:getattr(semantic,n) for n in WATCH+('recognize','detect_panel','face_cuts','reread')}
    full=lambda b:[int(b[0]+st['off']),int(b[1]),int(b[2]+st['off']),int(b[3])]
    def part(b,blocks):
        """A row shown as part of its table, not as a block of its own."""
        return b['label']=='Composition row' and any(t['label']=='Composition table' and semantic.inside(b['box'],t['box']) for t in blocks)
    def own(blocks):
        """The line each block holds, by the project's own inside() test."""
        o={}
        for l in lines:
            c=[b for b in blocks if semantic.inside(l['box'],b['box'])]
            if c:o[l['i']]=min(c,key=lambda b:(b['box'][2]-b['box'][0])*(b['box'][3]-b['box'][1]))
        return o
    def push(fn,say,blocks=None,regions=None,claims=None,**k):
        """claims: [(block, line ids)] added; blocks: the whole list, replaced."""
        prev=st['blocks']
        if claims: new=prev+[dict(label=b['label'],box=full(b['box']),ids=sorted(i)) for b,i in claims]
        elif blocks is not None:
            shifted=[dict(label=b['label'],box=full(b['box']),text=b.get('text','')) for b in blocks if fn in ('one_box_per_table','apply_examples','export') or not part(b,blocks)]
            o=own(shifted); new=st['panel']+[dict(label=b['label'],box=b['box'],ids=sorted(i for i,h in o.items() if h is b)) for b in shifted]
        else: new=prev
        used=set()
        for b in new:            # a block keeps its number while it holds the same print
            if 'k' in b: used.add(b['k'])
        for b in new:
            if 'k' in b: continue
            best=max((p for p in prev if p['k'] not in used),key=lambda p:(len(set(p['ids'])&set(b['ids'])),p['box']==b['box']),default=None)
            if best and (set(best['ids'])&set(b['ids']) or best['box']==b['box']): b['k']=best['k']
            else: b['k']=st['n']; st['n']+=1
            used.add(b['k'])
        st['blocks']=new
        if regions is not None: st['regions']=[full(r[0])+[r[1]] for r in regions]
        steps.append(dict(fn=fn,say=say,blocks=copy.deepcopy(new),regions=st['regions'],face=st['face'],**k))
    def wrap(n):
        f=keep[n]
        def g(*a,**kw):
            before=copy.deepcopy(a[0]) if n in('one_table','join_centred','name_the_product','one_box_per_table','widen_tables','fold_headings') else None
            r=f(*a,**kw)
            if n=='table_rows': facts['table_rows']+=len(r)
            ln=a[0] if a and isinstance(a[0],list) else []
            if n in CLAIM:
                got=[(b,[ln[i]['i'] for i in ids]) for b,ids in r]
                if n=='borderless_tables': push(n,'Looking at rows and columns of figures, it '+(f"sees {many(len(got),'table')} covering {many(sum(len(i) for _,i in got),'line')}." if got else 'sees no table.'))
                elif got:
                    push(n,' '.join(f"It took {many(len(i),'line')} from {q(text[min(i,key=lambda j:lines[j]['box'][1])])} as {b['label']}." for b,i in got),claims=got)
                else: push(n,{'ingredient_spans':'No ingredients heading matched, so it took nothing.','medicine_sections':'No licence, holder or allergen section matched, so it took nothing.','medicine_identity':'This is not a medicine label, so it took nothing.'}[n])
            elif n=='panels':
                st['spans']=[list(map(int,s)) for s in r]; push(n,'It found no gap between faces, so the label stays in one piece.' if len(r)==1 else f'It found {len(r)} faces and cut the label at '+' and '.join(f'{int(s[0])} px' for s in r[1:])+'.',spans=st['spans'])
            elif n=='layout_regions': push(n,f"The layout network marked {many(len(r),'printed region')}.",regions=r)
            elif n=='orphan_headings':
                if r: push(n,f"{many(len(r),'heading')} had no region around it, so it gets one: {q(ln and [l for l in a[1] if l['box']==r[0][0]][0]['text'])}.",regions=before or st['last'] + r)
            elif n=='fold_headings':
                j=len(before)-len(r); push(n,f"{len(before)} regions became {len(r)}: headings were joined to the text under them." if j else 'No heading needed joining to the text under it.',regions=r)
            elif n=='framed_tables': push(n,f"{many(len(r),'printed region')} holds enough figures to be a table." if r else 'No printed region holds enough figures to be a table.')
            elif n=='widen_tables':
                if r:
                    cl=[(t,[l['i'] for l in a[1] if semantic.inside(l['box'],t['box'])]) for t in r]
                    grew=sum(x['box']!=y['box'] for x,y in zip(before,r)); push(n,(f"A stray column of figures was pulled in. " if grew else '')+' '.join(f"The table takes {many(len(i),'line')}." for _,i in cl),claims=cl)
            elif n=='ruled_rows':
                if r: push(n,f"Printed rules split this table into {many(len(r),'row')}.",claims=[(b,[l['i'] for l in a[2] if semantic.inside(l['box'],b['box'])]) for b in r])
            elif n=='region_blocks':
                got=[(b,[l['i'] for l in ln_(a[1],r[1]) if semantic.inside(l['box'],b['box'])]) for b,_ in r[0]]
                push(n,f"{many(sum(len(i) for _,i in got),'loose line')} went into {many(len(got),'block')} by printed region. {many(len(r[1]),'line')} matched no region." if got else 'No loose line sits in a printed region.',claims=got)
            elif n=='visual_blocks':
                got=[(b,[l['i'] for l in a[1] if semantic.inside(l['box'],b['box'])]) for b in r]
                push(n,f"It kept {many(len(r),'printed mark')}, such as a logo or barcode." if r else 'No extra logo, seal or barcode to keep.',claims=got)
            elif n=='layout':
                old=[id(t) for t in a[1]]; new=[b for b in r if id(b) not in old]
                push(n,f"The last {'loose line' if len(a[0])==1 else str(len(a[0]))+' loose lines'} became {many(len(new),'block')}, by wording, size and spacing.",claims=[(b,[l['i'] for l in a[0] if semantic.inside(l['box'],b['box'])]) for b in new])
            elif n=='group': push(n,f"Grouping is done: {many(sum(not part(b,r) for b in r),'block')} on this face.",blocks=r)
            elif n in('one_table','join_centred','one_box_per_table'):
                j=len(before)-len(r); rows=sum(b['label']=='Composition row' for b in before)-sum(b['label']=='Composition row' for b in r)
                why={'one_table':'Table headings and tables','join_centred':'Centred lines','one_box_per_table':'Pieces inside a table'}[n]
                push(n,(f"{why} were joined. "+(f"{many(rows,'table row')} went back into the table." if rows==j else f"{len(before)} blocks became {len(r)}.")) if j else f"{why} needed no joining.",blocks=r)
            elif n=='name_the_product':
                ch=[b for b,o in zip(r,before) if b['label']!=o['label']]
                push(n,' '.join(f"Big print near the top: {q(b['text'].replace(chr(10),' '))} is the product name." for b in ch) or 'It found no new product name to mark.',blocks=r)
            if n=='layout_regions': st['last']=r
            return r
        return g
    def ln_(all_,left): 
        gone={l['i'] for l in left}; return [l for l in all_ if l['i'] not in gone]
    def panel(image_,use_vlm=True,lines_=None):
        st['face']+=1; st['off']=st['spans'][st['face']][0]; st['panel']=[dict(b) for b in st['blocks']]; st['regions']=[]
        return keep['detect_panel'](image_,use_vlm,lines_)
    try:
        keep['layout_regions']=lambda rgb:[(list(b),n,s) for b,n,s in regions[min(st['face'],len(regions)-1)]]
        semantic.recognize=lambda rgb:lines; semantic.detect_panel=panel
        def cuts(*a):
            r=keep['face_cuts'](*a); facts['face_cuts']=[int(c) for c in r]; return r
        def again(*a): facts['reread']=True; return []   # needs the reading network; nothing new without it
        semantic.face_cuts=cuts; semantic.reread=again
        for n in WATCH: setattr(semantic,n,wrap(n))
        blocks=semantic.detect(image,use_vlm=False)
    finally:
        for n,f in keep.items():
            if n!='layout_regions': setattr(semantic,n,f)
    st['off']=0;st['panel']=[]; inferred=copy.deepcopy(blocks); gauge=None
    if examples:
        for e in examples:        # the same two measures apply_examples() tests
            for p in e['before']:
                for b in blocks:
                    if b['label']!=p['label']: continue
                    nb=feedback.normalized(b['box'],image.size); s=feedback.overlap(nb,p['box']); u=s/(feedback.area(nb)+feedback.area(p['box'])-s) if s else 0
                    r=SequenceMatcher(None,feedback.text_key(b['text']).replace(' ',''),p['key'].replace(' ',''),autojunk=False).ratio()
                    if gauge is None or u*r>gauge[0]*gauge[1]: gauge=[round(u,3),round(r,3)]
        blocks,count=feedback.apply_examples(blocks,image.size,examples,lambda:lines)
        push('apply_examples',(f"Best match: overlap {gauge[0]:.2f} (needs 0.75), text {gauge[1]:.2f} (needs 0.90). " if gauge else '')+(f"The saved correction was applied: {len(inferred)} blocks became {len(blocks)}." if count else 'No saved correction fits, so nothing changed.'),blocks=blocks,gauge=gauge)
    else: push('apply_examples','There is no saved correction to try.',blocks=blocks)
    assert len(st['blocks'])==len(blocks),(len(st['blocks']),len(blocks))
    out=[dict(label=b['label'],box=[int(v) for v in b['box']],text=b['text']) for b in blocks]
    push('export',f"{many(len(out),'block')} saved as JSON.",blocks=blocks,facts=facts)
    return steps,out

def web(image,payload):
    d=json.loads(payload); s,b=run(image,d['lines'],[[(r[0],r[1],r[2]) for r in f] for f in d['regions']],d['examples']); return json.dumps(dict(steps=s,out=b))
