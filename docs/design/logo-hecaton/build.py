import sys
V=sys.argv[1]
def svg(n,w,body,title): open(f'{n}-{V}.svg','w',encoding='utf8').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} 256" width="{w}" height="256" role="img"><title>{title}</title>{body}</svg>\n')
P=lambda d:f'<path fill="#111" fill-rule="evenodd" d="{d}"/>'
def n(v): return f'{v:.2f}'.rstrip('0').rstrip('.')
# A Hundred: 10 x 10 cells. The H is large cells, the rest are small.
d=''
for r in range(10):
    for c in range(10):
        big=c<3 or c>6 or r in(4,5); s=20 if big else 8
        x,y=20+24*c-s/2,20+24*r-s/2; d+=f'M{n(x)} {n(y)}h{s}v{s}h-{s}z'
A=P(d)
# B Grip: two stems, four interlocked fingers
def finger(x0,x1,y,h):
    r=h/2; return (f'M{x0} {y}H{x1-r}A{r} {r} 0 0 1 {x1-r} {y+h}H{x0}Z' if x1>x0 else f'M{x0} {y}V{y+h}H{x1+r}A{r} {r} 0 0 1 {x1+r} {y}Z')
def grip(s,h,g,tip,cnt):
    L,R=16+s,240-s; top=128-(cnt*h+(cnt-1)*g)/2; q=24; o=f'M{16+q} 16H{L}V240H{16+q}A{q} {q} 0 0 1 16 {240-q}V{16+q}A{q} {q} 0 0 1 {16+q} 16ZM{R} 16H{240-q}A{q} {q} 0 0 1 240 {16+q}V{240-q}A{q} {q} 0 0 1 {240-q} 240H{R}Z'
    for i in range(cnt):
        y=top+i*(h+g); o+=finger(L-1,R-tip,y,h) if i%2==0 else finger(R+1,L+tip,y,h)
    return o
B=f'<path fill="#111" d="{grip(56,24,10,12,4)}"/>'
# C Hand at the prompt
tops=[52,20,32,68]; x0=60; w=40; g=8; d=''
pts=f'M{x0} {tops[0]+20}'
for i,t in enumerate(tops):
    a=x0+i*(w+g); pts+=(f'V{t+20}' if i else '')+f'A20 20 0 0 1 {a+w} {t+20}V136'+(f'A4 4 0 0 0 {a+w+g} 136' if i<3 else '')
pts+='V192A48 48 0 0 1 196 240H128A56 56 0 0 1 88.4 223.6L18 153.1A20 20 0 0 1 46.3 124.8L60 138.5Z'
C=P(pts+'M104 156H126.6L150.6 180L126.6 204H104L128 180ZM156 188H196V204H156Z')
# word: one stroke (28), one corner
def word(x0=0,dy=0):
    s,R,r=28,52,24; T,Bt=60+dy,200+dy; x=x0; o=''
    a=lambda q,sw,X,Y:f'A{q} {q} 0 0 {sw} {n(X)} {n(Y)}'
    def nn(x,w,top): return f'M{x} {Bt}V{top}'+(f'H{x+s}V{T}' if top<T else '')+f'H{x+w-R}{a(R,1,x+w,T+R)}V{Bt}H{x+w-s}V{T+R}{a(r,0,x+w-R,T+s)}H{x+s}V{Bt}Z'
    G=20
    o+=nn(x,120,dy); x+=120+G
    w=120; o+=f'M{x+w} {Bt}H{x+R}{a(R,1,x,Bt-R)}V{T+R}{a(R,1,x+R,T)}H{x+w-R}{a(R,1,x+w,T+R)}V{T+84}H{x+s}V{Bt-R}{a(r,0,x+R,Bt-s)}H{x+w}ZM{x+s} {T+56}V{T+R}{a(r,1,x+R,T+s)}H{x+w-R}{a(r,1,x+w-s,T+R)}V{T+56}Z'; x+=w+G
    w=100; o+=f'M{x+w} {T}H{x+R}{a(R,0,x,T+R)}V{Bt-R}{a(R,0,x+R,Bt)}H{x+w}V{Bt-s}H{x+R}{a(r,1,x+s,Bt-R)}V{T+R}{a(r,1,x+R,T+s)}H{x+w}Z'; x+=w+G-2
    w=120; o+=f'M{x+w} {T}V{Bt}H{x+R}{a(R,1,x,Bt-R)}V{T+R}{a(R,1,x+R,T)}ZM{x+w-s} {T+s}H{x+R}{a(r,0,x+s,T+R)}V{Bt-R}{a(r,0,x+R,Bt-s)}H{x+w-s}Z'; x+=w+G-4
    o+=f'M{x+22} {20+dy}H{x+50}V{T}H{x+88}V{T+s}H{x+50}V{Bt-R}{a(r,0,x+74,Bt-s)}H{x+88}V{Bt}H{x+74}{a(R,1,x+22,Bt-R)}V{T+s}H{x}V{T}H{x+22}Z'; x+=88+G-4
    w=124; o+=f'M{x+R} {T}H{x+w-R}{a(R,1,x+w,T+R)}V{Bt-R}{a(R,1,x+w-R,Bt)}H{x+R}{a(R,1,x,Bt-R)}V{T+R}{a(R,1,x+R,T)}ZM{x+R} {T+s}{a(r,0,x+s,T+R)}V{Bt-R}{a(r,0,x+R,Bt-s)}H{x+w-R}{a(r,0,x+w-s,Bt-R)}V{T+R}{a(r,0,x+w-R,T+s)}Z'; x+=w+G
    o+=nn(x,120,T); x+=120
    return o,x
for k,b,t in(('a',A,'Hundred'),('b',B,'Grip'),('c',C,'Hand')):
    svg(f'{k}-symbol',256,b,f'Hecaton - {t}')
    o,x=word(312,28); svg(f'{k}-lockup',x+16,b+P(o),f'Hecaton - {t}')

# small cuts, 16 to 32 px
svg('a-small',256,P('M16 16H88V104H168V16H240V240H168V152H88V240H16ZM112 32H144V64H112ZM112 192H144V224H112Z'),'Hecaton small')
svg('b-small',256,f'<path fill="#111" d="{grip(64,32,16,16,2)}"/>','Hecaton small')
svg('c-small',256,P(pts+'M96 152H130L162 184L130 216H96L128 184Z'),'Hecaton small')
