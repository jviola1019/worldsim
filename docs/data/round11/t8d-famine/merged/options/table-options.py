import glob,re,os,sys
base='t8d/famine/v7/'
def load(d):
    fam={}; w=[]
    for f in glob.glob(d+'/out/*.txt'):
        for l in open(f,encoding='utf8'):
            if l.startswith('RUN'):
                k=l.split('\t')[1]; m=re.search(r'famine50 (\d+)',l)
                if m: fam[k]=int(m.group(1))
            if l.startswith('WORST20'):
                p=l.rstrip('\n').split('\t'); w.append((float(p[3]),p[1],p[2]))
    nat=re.findall(r'worldPop_end (\d+)',open(d+'/out/natural50.txt').read())
    adv=[l for f in glob.glob(d+'/advance/*.txt') for l in open(f,encoding='utf8') if l.startswith('summary')]
    hashes=open(d+'/out/hash.txt',encoding='utf8').read().strip().splitlines()
    return fam,min(w),nat,adv,hashes
for lab in sys.argv[1:]:
    d=base+'options-'+lab
    if not os.path.isdir(d+'/out'): print(lab,'missing'); continue
    fam,worst,nat,adv,hashes=load(d)
    obs=sum(v for k,v in fam.items() if k.startswith('observer-e10')); real=sum(v for k,v in fam.items() if k.startswith('realistic-e10'))
    print(f"{lab}\tobs10 {obs}\treal10 {real}\tworst {worst[0]:.3f} ({worst[1]} {worst[2]})\tnatural {'/'.join(nat)}\tadvance {sum(1 for a in adv if '6/6 worlds' in a)}/6 combos at 6/6\thash-lines {len(hashes)}")
    print('  hashes', ' | '.join(h.split(' ')[1][:18]+'..'+h.split(' ')[2][-10:] for h in hashes))
