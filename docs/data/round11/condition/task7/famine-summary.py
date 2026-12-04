import re,glob,sys
d=sys.argv[1]
runs={}; worst={}
for f in glob.glob(d+'/*.txt'):
    for ln in open(f):
        p=ln.rstrip('\n').split('\t')
        if p[0]=='RUN':
            s=' '.join(p)
            runs[p[1]]={'f50':int(re.search(r'famine50 (\d+)',s).group(1)),'f10':int(re.search(r'famine1-10 (\d+)',s).group(1))}
        if p[0]=='WORST20': worst.setdefault(p[1],[]).append((float(p[3]),p[2]))
def tot(prefix,key='f50'): return sum(v[key] for k,v in runs.items() if k.startswith(prefix))
print('runs', len(runs), sorted(runs))
print('observer e10 famine50 sum (4):', tot('observer-e10'))
print('realistic e10 famine50 sum (4):', tot('realistic-e10'))
print('observer e10 famine1-10 sum:', tot('observer-e10','f10'), ' realistic e10 famine1-10 sum:', tot('realistic-e10','f10'))
print('worst nation y20 per run:', {k: round(min(v for v,_ in vs),3) for k,vs in sorted(worst.items())})
print('worst nation y20 min:', round(min(v for vs in worst.values() for v,_ in vs),3))
