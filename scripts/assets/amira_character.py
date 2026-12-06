# Draws Amira, the museum guide, as layered SVG (closed mouth / talking mouth), then renders PNGs with Chrome.
SKIN='#b8835a'; SKIN_D='#9c6a45'; HAIR='#2a1a12'
def svg(mouth):
    mouths={
      'closed':'<path d="M282 318 Q300 330 318 318" stroke="#7a3328" stroke-width="5" fill="none" stroke-linecap="round"/>',
      'open':'<path d="M280 314 Q300 312 320 314 Q318 346 300 348 Q282 346 280 314 Z" fill="#5a1c1c"/><path d="M284 316 Q300 314 316 316 L314 323 Q300 325 286 323 Z" fill="#f6efe6"/><ellipse cx="300" cy="339" rx="11" ry="5" fill="#c8606a"/><path d="M280 314 Q300 308 320 314" stroke="#8a3a30" stroke-width="4" fill="none"/>',
    }
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1300" viewBox="0 0 600 1300">
<defs>
 <linearGradient id="vest" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#b79a68"/><stop offset="1" stop-color="#94784a"/></linearGradient>
 <linearGradient id="pants" x1="0" x2="1"><stop offset="0" stop-color="#2d3a5c"/><stop offset="0.5" stop-color="#3a4a72"/><stop offset="1" stop-color="#2a3554"/></linearGradient>
 <radialGradient id="face" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#c99169"/><stop offset="1" stop-color="{SKIN}"/></radialGradient>
 <linearGradient id="scarf" x1="0" x2="1"><stop offset="0" stop-color="#1f7a7a"/><stop offset="1" stop-color="#2a9a8e"/></linearGradient>
</defs>
<!-- legs -->
<path d="M222 860 L212 1230 L284 1230 L296 900 L304 900 L316 1230 L388 1230 L378 860 Z" fill="url(#pants)"/>
<path d="M300 905 L300 1228" stroke="#202a44" stroke-width="3"/>
<!-- shoes -->
<path d="M202 1226 Q206 1268 290 1268 L290 1228 Z" fill="#4a2e1c"/><path d="M310 1228 L310 1268 Q394 1268 398 1226 Z" fill="#4a2e1c"/>
<!-- back arm (left of picture) -->
<path d="M188 520 Q150 700 168 860 L210 862 Q205 720 232 560 Z" fill="#f4efe4"/>
<ellipse cx="190" cy="878" rx="26" ry="30" fill="{SKIN}"/>
<!-- body: shirt -->
<path d="M200 480 Q300 440 400 480 L416 880 L184 880 Z" fill="#f4efe4"/>
<!-- vest -->
<path d="M196 486 Q240 470 272 470 L292 760 L300 880 L184 880 Z" fill="url(#vest)"/>
<path d="M404 486 Q360 470 328 470 L308 760 L300 880 L416 880 Z" fill="url(#vest)"/>
<rect x="215" y="610" width="58" height="52" rx="6" fill="#a2865a" stroke="#7c6440" stroke-width="3"/>
<rect x="327" y="610" width="58" height="52" rx="6" fill="#a2865a" stroke="#7c6440" stroke-width="3"/>
<rect x="210" y="760" width="70" height="62" rx="6" fill="#a2865a" stroke="#7c6440" stroke-width="3"/>
<rect x="320" y="760" width="70" height="62" rx="6" fill="#a2865a" stroke="#7c6440" stroke-width="3"/>
<!-- belt -->
<rect x="184" y="855" width="232" height="26" fill="#5a3a22"/><rect x="288" y="853" width="26" height="30" rx="3" fill="#d4a640"/>
<!-- lanyard + badge -->
<path d="M262 470 L292 640 L308 640 L338 470" stroke="#c0392b" stroke-width="8" fill="none"/>
<rect x="272" y="636" width="56" height="74" rx="6" fill="#fff" stroke="#888" stroke-width="2"/>
<rect x="280" y="646" width="40" height="22" fill="#2a9a8e"/><rect x="280" y="676" width="40" height="5" fill="#999"/><rect x="280" y="686" width="30" height="5" fill="#999"/>
<!-- front arm holding a fossil brush -->
<path d="M410 500 Q452 620 430 700 Q400 760 352 760 L346 724 Q392 712 398 680 Q404 620 376 540 Z" fill="#f4efe4"/>
<ellipse cx="344" cy="742" rx="26" ry="24" fill="{SKIN}"/>
<rect x="318" y="660" width="12" height="110" rx="5" fill="#8a5a2b" transform="rotate(-25 324 715)"/>
<path d="M296 652 L318 640 L330 666 L310 678 Z" fill="#d9c08a" transform="rotate(-25 312 660)"/>
<!-- neck -->
<path d="M272 400 L272 470 Q300 490 328 470 L328 400 Z" fill="{SKIN_D}"/>
<!-- collar -->
<path d="M262 464 L300 500 L338 464 L330 452 L300 482 L270 452 Z" fill="#ffffff" stroke="#ddd" stroke-width="2"/>
<!-- hair back + scarf -->
<path d="M206 250 Q200 140 300 120 Q400 140 394 250 L400 430 Q300 470 200 430 Z" fill="url(#scarf)"/>
<!-- face -->
<ellipse cx="300" cy="262" rx="84" ry="104" fill="url(#face)"/>

<!-- scarf front edge and hair peek -->
<path d="M214 236 Q228 150 300 146 Q372 150 386 236 Q360 176 300 174 Q240 176 214 236 Z" fill="{HAIR}"/>
<path d="M206 250 Q210 130 300 118 Q390 130 394 250 Q384 150 300 140 Q216 150 206 250 Z" fill="#196666"/>

<!-- brows -->
<path d="M252 222 Q268 212 286 220" stroke="{HAIR}" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M314 220 Q332 212 348 222" stroke="{HAIR}" stroke-width="7" fill="none" stroke-linecap="round"/>
<!-- eyes -->
<ellipse cx="270" cy="250" rx="17" ry="12" fill="#fff"/><ellipse cx="330" cy="250" rx="17" ry="12" fill="#fff"/>
<circle cx="272" cy="251" r="9" fill="#4a2c18"/><circle cx="332" cy="251" r="9" fill="#4a2c18"/>
<circle cx="272" cy="251" r="4" fill="#120a06"/><circle cx="332" cy="251" r="4" fill="#120a06"/>
<circle cx="275" cy="247" r="3" fill="#fff"/><circle cx="335" cy="247" r="3" fill="#fff"/>
<path d="M252 246 Q270 234 288 246" stroke="{HAIR}" stroke-width="4" fill="none"/><path d="M312 246 Q330 234 348 246" stroke="{HAIR}" stroke-width="4" fill="none"/>
<!-- nose, cheeks -->
<path d="M300 262 Q296 284 290 292 Q300 298 310 292" stroke="{SKIN_D}" stroke-width="4" fill="none" stroke-linecap="round"/>
<ellipse cx="252" cy="296" rx="18" ry="10" fill="#d98a7a" opacity="0.45"/><ellipse cx="348" cy="296" rx="18" ry="10" fill="#d98a7a" opacity="0.45"/>
<!-- glasses -->
<circle cx="270" cy="252" r="26" fill="none" stroke="#6b4a2a" stroke-width="4"/><circle cx="330" cy="252" r="26" fill="none" stroke="#6b4a2a" stroke-width="4"/>
<path d="M296 250 Q300 246 304 250" stroke="#6b4a2a" stroke-width="4" fill="none"/>
{mouths[mouth]}
</svg>'''
for m in ['closed','open']: open(f'amira-{m}.svg','w').write(svg(m))
