import glob,re,os
def load(d):
    fam={};pop={};w={}
    for f in glob.glob(d+'/out/*.txt'):
        for l in open(f,encoding='utf8'):
            if 'hash' in l: continue
            if l.startswith('RUN'):
                k=l.split('\t')[1]; m=re.search(r'famine50 (\d+)',l); fam[k]=int(m.group(1)) if m else 0
                m=re.search(r'nationPop0 (\d+)',l); pop[k]=int(m.group(1)) if m else 0
            if l.startswith('WORST20'):
                p=l.rstrip('\n').split('\t'); w[p[1]]=(p[2],float(p[3]))
    nat=re.findall(r'worldPop_end (\d+)',open(d+'/out/natural50.txt').read())
    adv=[l.strip() for f in glob.glob(d+'/advance/*.txt') for l in open(f,encoding='utf8') if l.startswith('summary')]
    return fam,pop,w,nat,adv
for name,d in [('final','t8d/famine/v7/final'),('merged','t8d/famine/v7/merged')]:
    if not os.path.isdir(d+'/out'): print(name,'missing'); continue
    fam,pop,w,nat,adv=load(d)
    print(name,'famine keys',len(fam))
    for k in sorted(fam): print(f"  {k} famine50={fam[k]} nationPop0={pop[k]}")
    print('  natural',nat)
    print('  adv',sorted(adv))
