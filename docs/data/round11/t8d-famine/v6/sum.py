import sys,glob,re,os
def load(d):
    rows={}
    for f in sorted(glob.glob(os.path.join(d,'out','*.txt'))):
        if os.path.basename(f) in ('natural50.txt','hash.txt'): continue
        for line in open(f,encoding='utf8'):
            if line.startswith('RUN'):
                p=line.split('\t'); w=p[1]; kv={}
                for x in p[2:]:
                    s=x.split(); 
                    if len(s)>=2: kv[s[0]]=s[1]
                rows[w]=kv
            if line.startswith('WORST20'):
                p=line.rstrip('\n').split('\t'); rows.setdefault(p[1],{})['worst']=(p[2],p[3])
    return rows
for d in sys.argv[1:]:
    r=load(d)
    print('==',d)
    for w in sorted(r):
        print(w, r[w].get('famine50'), r[w].get('worst'), r[w].get('nationPop0'), r[w].get('worldPop_end'))
