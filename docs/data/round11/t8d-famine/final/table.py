import glob,re,os,sys
base='t8d/famine/v7/'
def load(d):
    fam={};pop={};w={}
    for f in glob.glob(d+'/out/*.txt'):
        for l in open(f,encoding='utf8'):
            if 'hash' in l: continue
            if l.startswith('RUN'):
                k=l.split('\t')[1]; fam[k]=int(re.search(r'famine50 (\d+)',l).group(1)); pop[k]=int(re.search(r'nationPop0 (\d+)',l).group(1))
            if l.startswith('WORST20'):
                p=l.rstrip('\n').split('\t'); w[p[1]]=(p[2],float(p[3]))
    nat=re.findall(r'worldPop_end (\d+)',open(d+'/out/natural50.txt').read())
    adv=[l.strip() for f in glob.glob(d+'/advance/*.txt') for l in open(f,encoding='utf8') if l.startswith('summary')]
    return fam,pop,w,nat,adv
rows=[]
b=None
for name,v in [('HEAD 8175db0 (rerun)','head'),('E post-fit farm cap','E'),('B free-month pool refill','B'),('B + E post-fit','BE')]:
    d=base+v
    if not os.path.isdir(d+'/out'): continue
    fam,pop,w,nat,adv=load(d)
    oe=sum(x for k,x in fam.items() if k.startswith('observer-e10'))
    re_=sum(x for k,x in fam.items() if k.startswith('realistic-e10'))
    worst=min(w.values(),key=lambda x:x[1]) if w else ('?',float('nan'))
    sp=sum(x for k,x in pop.items() if k.startswith('observer-e10'))
    spr=sum(x for k,x in pop.items() if k.startswith('realistic-e10'))
    if b is None: b=(sp,spr)
    adv_s=' '.join(sorted(s.replace('summary ','').replace(' worlds gain an era within the horizon','').replace(': ','=') for s in adv))
    rows.append(f"{name}\tobs10 {oe}\treal10 {re_}\tworst {worst[0]} {worst[1]:.3f}\tnatural {'/'.join(nat)}\tstartpop obs10 {sp} ({(sp-b[0])/b[0]*100:+.1f}%) real10 {spr} ({(spr-b[1])/b[1]*100:+.1f}%)\tadvance {adv_s}")
print('\n'.join(rows))
