# Zeichnet das Maskottchen Vincent in drei Posen nach public/vincent/. Aufruf im Ordner web: python3 scripts/maskottchen.py
import math, random
def strokes(cx, cy, rx, ry, n, cols, w, seed, a0=0, a1=360, jitter=1.5, ln=7):
    r=random.Random(seed); out=[]
    for i in range(n):
        t=math.radians(a0+(a1-a0)*i/max(n-1,1)+r.uniform(-3,3))
        rr=r.uniform(.55,1.0)
        x=cx+math.cos(t)*rx*rr; y=cy+math.sin(t)*ry*rr
        # stroke direction mostly vertical-ish downward for beard
        dx=r.uniform(-2,2); dy=ln*r.uniform(.7,1.2)
        out.append(f'<path d="M{x:.1f} {y:.1f}q{dx:.1f} {dy/2:.1f} {dx*0.5:.1f} {dy:.1f}" stroke="{r.choice(cols)}" stroke-width="{w*r.uniform(.8,1.2):.1f}"/>')
    return ''.join(out)
def hatch(x0,y0,x1,y1,n,cols,w,seed,horizontal=True):
    r=random.Random(seed); out=[]
    for i in range(n):
        x=r.uniform(x0,x1); y=r.uniform(y0,y1); L=r.uniform(8,16)
        if horizontal: out.append(f'<path d="M{x:.1f} {y:.1f}q{L/2:.1f} {r.uniform(-1.5,1.5):.1f} {L:.1f} {r.uniform(-1,1):.1f}" stroke="{r.choice(cols)}" stroke-width="{w:.1f}"/>')
        else: out.append(f'<path d="M{x:.1f} {y:.1f}q{r.uniform(-1.5,1.5):.1f} {L/2:.1f} {r.uniform(-1,1):.1f} {L:.1f}" stroke="{r.choice(cols)}" stroke-width="{w:.1f}"/>')
    return ''.join(out)
def swirl(cx,cy,R,col,w,turns=2.2):
    pts=[]
    for i in range(60):
        t=i/59*turns*2*math.pi; rr=R*(i/59)
        pts.append((cx+math.cos(t)*rr, cy+math.sin(t)*rr))
    d='M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)
    return f'<path d="{d}" stroke="{col}" stroke-width="{w}"/>'
YEL=['#F2C94C','#E9B949','#F6DC8A']; ORA=['#D9652B','#E07A35','#C4521F','#EB8A45']; BLU=['#2E5FA8','#3A6FBF','#244E8F']
def figur(pose):
    o=[]
    o.append('<circle cx="120" cy="120" r="116" fill="#172748"/>')
    o.append('<clipPath id="k"><circle cx="120" cy="120" r="116"/></clipPath><g clip-path="url(#k)">')
    for (x,y,R) in [(44,62,26),(200,70,22),(38,178,20),(206,170,24)]:
        o.append(swirl(x,y,R,'#2B4A82',5)); o.append(swirl(x,y,R*.9,'#3E6FB8',2))
    # Körper
    o.append('<path d="M40 240 Q46 186 120 176 Q194 186 200 240Z" fill="#2E5FA8"/>')
    o.append(hatch(48,190,192,236,55,BLU+['#4B82CF'],3.2,7,horizontal=False))
    o.append('<path d="M104 178 L120 206 L136 178Z" fill="#F7F8FB"/>')
    # Hals, Kopf
    o.append('<rect x="106" y="150" width="28" height="30" rx="8" fill="#E6B48E"/>')
    o.append('<ellipse cx="120" cy="118" rx="40" ry="46" fill="#F1C9A5"/>')
    o.append('<ellipse cx="80" cy="122" rx="7" ry="11" fill="#E6B48E"/><ellipse cx="160" cy="122" rx="7" ry="11" fill="#E6B48E"/>')
    # Bart
    o.append('<path d="M82 120 Q84 172 120 176 Q156 172 158 120 Q150 150 120 150 Q90 150 82 120Z" fill="#D9652B"/>')
    o.append(strokes(120,148,34,22,70,ORA,3.2,3,a0=0,a1=180,ln=8))
    # Augen + Brauen je Pose
    if pose=='skeptisch':
        o.append('<ellipse cx="104" cy="114" rx="7" ry="5" fill="#fff"/><ellipse cx="136" cy="112" rx="7" ry="6" fill="#fff"/>')
        o.append('<circle cx="107" cy="114" r="3.4" fill="#1E2433"/><circle cx="139" cy="112" r="3.6" fill="#1E2433"/>')
        o.append('<path d="M94 104 L114 108" stroke="#C4521F" stroke-width="5"/><path d="M127 100 Q137 95 147 100" stroke="#C4521F" stroke-width="5"/>')
        mund='<path d="M110 146 Q120 142 130 146" stroke="#8B3A2B" stroke-width="3"/>'
    elif pose=='zufrieden':
        o.append('<path d="M97 115 Q104 109 111 115" stroke="#1E2433" stroke-width="3.4"/><path d="M129 115 Q136 109 143 115" stroke="#1E2433" stroke-width="3.4"/>')
        o.append('<path d="M95 102 Q104 98 113 102" stroke="#C4521F" stroke-width="5"/><path d="M127 102 Q136 98 145 102" stroke="#C4521F" stroke-width="5"/>')
        mund='<path d="M108 143 Q120 152 132 143" stroke="#8B3A2B" stroke-width="3.4"/>'
    else:
        o.append('<ellipse cx="104" cy="114" rx="7" ry="6" fill="#fff"/><ellipse cx="136" cy="114" rx="7" ry="6" fill="#fff"/>')
        o.append('<circle cx="105" cy="115" r="3.6" fill="#1E2433"/><circle cx="137" cy="115" r="3.6" fill="#1E2433"/>')
        o.append('<path d="M94 103 Q104 99 114 104" stroke="#C4521F" stroke-width="5"/><path d="M126 104 Q136 99 146 103" stroke="#C4521F" stroke-width="5"/>')
        mund='<path d="M110 145 Q120 147 130 145" stroke="#8B3A2B" stroke-width="3"/>'
    o.append('<path d="M118 118 Q114 130 120 133 Q124 133 126 131" stroke="#C99A74" stroke-width="3"/>')
    # Schnurrbart
    o.append('<path d="M98 140 Q110 130 120 136 Q130 130 142 140 Q130 138 120 141 Q110 138 98 140Z" fill="#C4521F"/>')
    o.append(strokes(120,137,18,4,18,['#B8481B','#D9652B'],2.4,5,a0=180,a1=360,ln=5))
    o.append(mund)
    # Hut
    o.append('<ellipse cx="120" cy="80" rx="72" ry="16" fill="#E9B949"/>')
    o.append(hatch(54,70,186,90,60,YEL,3,11))
    o.append('<path d="M86 80 Q86 40 120 38 Q154 40 154 80Z" fill="#F2C94C"/>')
    o.append(hatch(90,44,150,76,45,YEL+['#D9A83A'],3,13))
    o.append('<path d="M87 72 Q120 80 153 72 L153 64 Q120 72 87 64Z" fill="#8B3A2B"/>')
    # Hand mit Stift
    if pose=='skeptisch':
        o.append('<g transform="rotate(10 182 190)"><rect x="177" y="132" width="11" height="64" rx="3" fill="#C63B32"/><rect x="177" y="132" width="11" height="8" fill="#8B3A2B"/><path d="M177 132 L182.5 116 L188 132Z" fill="#F1C9A5"/><path d="M180.6 121 L182.5 116 L184.4 121Z" fill="#C63B32"/></g>')
        o.append('<ellipse cx="180" cy="198" rx="17" ry="14" fill="#F1C9A5"/><path d="M166 192 Q180 186 194 192" stroke="#D9A47E" stroke-width="2.4"/>')
    elif pose=='zufrieden':
        o.append('<circle cx="190" cy="168" r="22" fill="#F2C94C"/><path d="M179 168 L187 176 L202 160" stroke="#172748" stroke-width="5"/>')
    o.append('</g>')
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none" stroke-linecap="round" stroke-linejoin="round">'+''.join(o)+'</svg>'
for p in ['neutral','zufrieden','skeptisch']:
    open(f'public/vincent/{p}.svg','w').write(figur(p))
