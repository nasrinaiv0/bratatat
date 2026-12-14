from town import *
from retail import shop
from buildings import block,edge_blocks,shade_fins
from plaza import market_stalls,plaza,parking,utility_lines
def build():
    t=Town('davao','Davao • Palma Market',54,13.6,12.4,'golden',
           {'source':'davao','at':[0,0],'angle':1.881,'label':'J. Palma Gil Street'})
    streets(t)
    shop(t,'supply',20.5,17,0,True)
    shop(t,'armor',-20.5,17,0,True)
    shop(t,'cafe',-20.5,-17,pi,True)
    shop(t,'mini',20.5,-17,pi,True)
    t.pond(-18,36,4.68,8)
    plaza(t,-18,36)
    block(t,38.6,17,12.4,12,3,0,'pharmacy')
    block(t,-38.6,17,12.4,12,5,0,'tech')
    block(t,38.6,-17,12.4,12,3,pi,'food')
    block(t,-38.6,-17,12.4,12,3,pi,'garage')
    block(t,18,38,17,12,3,-pi/2,'hardware')
    block(t,18,-38,17,12,4,-pi/2,'repair')
    block(t,-18,-38,17,12,5,pi/2,'depot')
    block(t,36,-40,17,11,4,pi)
    block(t,-36,-40,17,11,6,pi)
    shade_fins(t,-42.1,10.07,12.6,0,16)
    market_stalls(t,1)
    market_stalls(t,-1)
    parking(t,-36,-29.6)
    parking(t,36,-29.6)
    utility_lines(t)
    for s in (-1,1):
        for k in (14.3,26.2,34.2,45.2):
            t.plant(k*s,8.54,0,.87+t.rng.random()*.23)
            t.plant(k*s,-8.54,0,.87+t.rng.random()*.23)
        for k in (-45,-27.6,27.6,44.1):
            t.plant(s*9.11,k,0 if k<0 else 1,1.12)
        for k in (-38,0,36):t.plant(s*60,k+11,1,1.38)
    edge_blocks(t)
    t.dump()

