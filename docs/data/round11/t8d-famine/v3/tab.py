import re,sys,glob
def runs(fn):
    d={}
    for ln in open(fn,encoding='utf8'):
        if not ln.startswith('RUN'): continue
        p=ln.rstrip('\n').split('\t'); t=p[1]; kv={}
        for x in p[2:]:
            m=re.match(r'^(\S+) (.*)$',x)
            if m: kv[m.group(1)]=m.group(2)
        d[t]=kv
    return d
def worst(dirn):
    w={}
    for f in glob.glob(dirn+'/*.txt'):
        for ln in open(f,encoding='utf8'):
            if ln.startswith('WORST20'):
                p=ln.split('\t'); w[p[1]]=(p[2],float(p[3]))
    return w
tag=sys.argv[1]; dirn=sys.argv[2]
R='C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-famine/docs/data/round11/t8d-famine/'
b=runs(R+'v2/50y-base-runs.tsv'); v1={}
for ln in open(R+'summary.tsv').read().split('\n')[1:13]:
    p=ln.split('\t'); v1[p[0]]=int(p[2])
v3=runs(dirn+'/'+'x') if False else None
import itertools
