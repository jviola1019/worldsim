import sys
root=sys.argv[1]
p=root+'/src/economy/production.ts'
s=open(p,encoding='utf8').read()
a="  let demandYear = nationalShort ? Infinity : needYear * (1 + gap) + needYear * 0.05;"
assert s.count(a)==1
b=("  // v7 option B (probe): in free months also refill this town's share of the national pool toward its reserve (still capped by staffing)\n"
   "  const refill = Math.max(0, nationalNeed * BALANCE.foodReserveYears - civ.stock[Good.FOOD]) * (s.pop / Math.max(1, civ.population));\n"
   "  let demandYear = nationalShort ? Infinity : needYear * (1 + gap) + needYear * 0.05 + refill;")
s=s.replace(a,b)
open(p,'w',encoding='utf8').write(s)
print('ok',root)
