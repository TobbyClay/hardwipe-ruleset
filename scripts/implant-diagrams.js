// Category plates. All contours share a 200 × 112 drawing space.
// Leave room for a six-pixel registration mark at each corner.
export function diagram(id){
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 const twin=svg=>svg+'<g transform="translate(200 0) scale(-1 1)">'+svg+'</g>';
 const joint=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" class="plate"/><circle cx="${x}" cy="${y}" r="${r*.68}" class="deep"/><circle cx="${x}" cy="${y}" r="${r*.36}" class="hot"/>`;
 const line=(d,c='wire')=>`<path class="${c}" d="${d}"/>`;
 const dot=(x,y,r=1.65)=>`<circle class="hot" cx="${x}" cy="${y}" r="${r}"/>`;
 const hub=(x,y,r,n)=>`<g transform="translate(${x} ${y})">${repeat(n,i=>`<path transform="rotate(${i*360/n})" d="M0 -${r}v${i%3?2:5}" class="${i%3?'fine':'wire'}"/>`)}</g>`;
 let shape;
 switch(id){
 case 'brain':
 shape=`<path class="plate" d="M79 103l2-21-15-18C49 25 84 1 119 12Q147 17 146 43l-1 9 9 14-10 3-2 14-6 6-19-2-7 16Z"/>
 <path d="M119 86L98 73 91 78 88 90H77M143 52l-12 1-5-5-10 5-7 13 4 9 17 7M134 74l9 1m-2-17h-7" class="wire"/>
 <path class="deep" d="M69 47Q65 23 97 16Q130 8 141 38l-7 7-28-1-19 18H74Z"/>
 <path class="wire" d="M76 46V34l10-10h10m-18 28 9-9v-9l7-7h7m-16 25 8-8 1-8 8-2m6-13h9l10 10m-23 9-4 9-8 7v8m18-24 19-3"/>
 <g transform="rotate(-12 109 32)"><rect x="98" y="22" width="22" height="21" rx="3" class="hot"/><rect x="102" y="26" width="14" height="13" class="deep"/>${repeat(4,i=>line('M'+(102+i*4)+' 22v-3m0 24v3'))}</g>
 ${joint(99,63,10)}${dot(77,46)}${dot(127,31)}${dot(85,52)}
 <path class="bright" d="M139 54l-8 1 3 3h5Z"/>
 <path class="fine" d="M90 81l14 6 1 15m-17-16 13 5v11M81 43H48L32 26H12M124 30h37l8-9h16M97 69H67L44 92H19"/>
 ${dot(48,43)}${dot(161,30)}${dot(44,92)}`;break;
 case 'spine':
 shape=`<g transform="rotate(22 100 55)">
 <path d="M82 2C63 45 134 69 105 113M99-3C77 49 145 65 124 108" class="heavy"/>
 <path d="M64 8C48 42 109 85 86 106M113 -5Q104 26 133 50T140 103" class="wire"/>
 ${repeat(8,i=>{const x=[84,85,91,99,107,114,118,117][i],y=i*13+9;
 return `<g transform="translate(${x} ${y}) rotate(${[-6,-14,-27,-34,-28,-20,-6,8][i]})">
 <path d="M-14-3l-16-5-5 4L-25 6l15 2M13-2l17-6 5 4L24 6 9 8" class="deep"/>
 <path d="M-20-5L-9-7h18L20-5 18 4 6 8h-12L-18 4Z" class="plate"/>
 <path d="M-11-2H11V4H-11Z" class="deep"/>
 <path d="M-6 0H6M-6 3H6" class="wire"/>${dot(-15,-1,2.1)}${dot(15,-1,2.1)}</g>`})}
 </g>
 <path class="fine" d="M28 8h-5v96h5M171 8h5v96h-5M38 27h32l18 18h18M134 82h26l13-13"/>
 ${repeat(15,i=>line('M25 '+(14+i*6)+'h'+(i%4?5:11),'fine'))}${dot(108,45)}${dot(134,82)}`;break;
 case 'torso':
 shape=twin(`<path d="M89 8L85 20 48 28 36 44 49 56 60 55 69 96 94 105 100 98V12Z" class="plate"/>
 <path d="M88 20L66 33 46 35M82 25l12 10v60M43 45l18-7 8 7 16-2M62 56l15-6h13" class="wire"/>
 <path d="M65 55L91 49V95L72 87Z" class="deep"/>
 ${repeat(4,i=>line('M'+(65+i*2)+' '+(58+i*8)+'l16 6h9v4h-9l-15-5Z','plate'))}
 <path class="fine" d="M54 41H27L14 28H4M73 79H45L32 92H12"/>
 ${joint(49,43,8)}${dot(72,79)}`)+`<path d="M92 8H108V29H92Z" class="deep"/>
 ${repeat(4,i=>line('M94 '+(11+i*5)+'h12'))}
 <path d="M100 23l14 15v21l-10 14H96L86 59V38Z" class="deep"/>${joint(100,47,14)}${hub(100,47,18,24)}<path d="M100 71v30" class="wire"/>`;break;
 case 'arms':
 shape=`<path d="M13 31Q24 5 55 16L80 40 104 63 94 83 71 77 57 67 30 58Z" class="plate"/>
 <path class="deep" d="M45 30L64 28 93 56 78 67 41 50Z"/>
 <path d="M45 39l16-3 22 20M52 49l17 4 6 6M62 66l17 5" class="wire"/>
 ${joint(34,36,21)}${hub(34,36,18,24)}
 <path d="M88 55L117 57 150 36 162 53 126 81 92 88 75 75Z" class="plate"/>
 <path d="M100 61L119 63 148 43 153 51 120 73 102 78Z" class="deep"/>
 <path d="M110 66l10 1 24-16M122 79l18-14" class="wire"/>
 ${joint(93,71,17)}${hub(93,71,14,18)}
 <g transform="translate(155 46) rotate(-32)">
 <rect x="-5" y="-11" width="9" height="22" rx="2" class="deep"/>
 <path d="M4-10L20-14 29-10 27 6 15 11 4 10Z" class="plate"/>
 ${repeat(4,i=>`<rect x="19" y="${-11+5*i}" width="14" height="4" rx="1.6" class="deep"/>`)}
 <path d="M7-9l8-9h10l4 4-14 4-4 5" class="plate"/></g>
 <path class="fine" d="M65 31V16h49M129 72v21h32M56 63L39 80H14"/>${dot(65,31)}${dot(129,72)}${dot(56,63)}`;break;
 case 'hands':
 shape=`<g transform="translate(99 68) rotate(12)">
 <path class="deep" d="M-27-19L20-23 26-14 18 12 10 22-14 22-25 10Z"/>
 <path class="plate" d="M-20-15L16-19 21-10 16 8 7 18-9 17-20 6Z"/>
 <path d="M-16 21h29l3 14h-34Z" class="plate"/>${repeat(4,i=>line('M'+(-10+i*6)+' 23v9'))}
 ${repeat(4,i=>{const len=[11,14,12,8][i];return `<g transform="translate(${-22+14*i} ${-19-(i===1?3:0)}) rotate(${[-12,-2,5,17][i]})">
 ${repeat(3,j=>`<rect class="plate" rx="3" x="-5.3" y="${-j*len-len}" width="10.6" height="${len-1}"/>${line('M-2 '+(-j*len-3)+'v-'+(len-5),'wire')}${dot(2,-j*len-4,1.1)}`)}
 ${joint(0,0,5.7)}</g>`})}
 <path d="M-16 5L-28-7-35-25-43-28-47-20-39-3-29 13-14 17Z" class="plate"/>
 ${joint(-34,-5,6)}${joint(-43,-24,4.5)}${joint(1,-1,12)}${hub(1,-1,15,24)}
 <path class="fine" d="M0-13v-6M-12-2l-8-5M14-3l6-8M2 11v7"/></g>
 <path class="fine" d="M126 43l20-17h38M146 31h32M67 68L46 89H19M115 82h34l9 9h23"/>${dot(126,43)}${dot(67,68)}${dot(115,82)}`;break;
 case 'legs':
 shape=`<g transform="rotate(19 101 54)">
 <path class="deep" d="M68-5h55v29l4 23-13 27-5 47H80l-4-48L68 40Z"/>
 <path class="plate" d="M70-1h42l5 28-9 13-26-5-11-9Z"/>
 <path class="wire" d="M80-2l3 22 18 7 3-4V0M89 0l3 18 5 2V0"/>
 <path class="plate" d="M114 6l12 7 6 35-8 18-9-7 7-13-7-19Z"/>
 <path class="plate" d="M78 60l17 13 17-7-7 48H85Z"/><path d="M86 77l9 6 10-8-5 34h-8Z" class="deep"/>
 ${joint(94,51,23)}${hub(94,51,20,30)}
 <path d="M73 40L53 99M67 41L47 98" class="heavy"/><path d="M73 40L53 99M67 41L47 98" class="wire"/>${joint(71,41,7)}
 </g><path d="M116 68h34l17 17h22M83 21H52L32 41H15" class="fine"/>${dot(116,68)}${dot(83,21)}`;break;
 case 'eyes':
 shape=`<path d="M15 55Q49 17 95 18T185 55Q149 91 100 92T15 55Z" class="deep"/>
 <path d="M17 54Q65 13 103 24T184 56Q146 89 100 86T17 54Z" class="plate"/>
 <path class="wire" d="M34 47l24-12M37 65l26 13M146 37l17 11m-23 29 23-13"/>
 ${joint(100,55,42)}${hub(100,55,39,48)}
 <circle cx="100" cy="55" r="26" class="deep"/>
 ${repeat(8,i=>`<path transform="rotate(${i*45} 100 55)" class="wire" d="M100 29l14 19v8"/>`)}
 <circle cx="100" cy="55" r="13" class="hot"/><circle cx="100" cy="55" r="9" class="deep"/>${dot(95,49,4)}
 <path class="wire" d="M100 0v18m0 73v19M7 55h31m124 0h31"/><path class="fine" d="M61 29L46 14H21M141 81l13 14h28"/>${dot(46,14)}${dot(154,95)}`;break;
 case 'nervous':
 shape=`<path d="M100 4V109" class="heavy"/><path d="M100 4V109" class="wire"/>
 ${twin(`<path d="M92 8V38L74 52H48l-17 17H5M96 33L68 20H40L23 35H9M91 52L76 69 54 72 25 99M95 65L73 89v19M69 90l-15 7H42M53 53L43 41H23M93 13l-14 6M39 65H19M72 54L57 64H39" class="wire"/>
 <path d="M87 11V34L70 48H50L33 32M95 72L83 84v11l-13 10M57 24H42L27 37M65 71L40 86H18M23 81l15-12 19-1" class="fine"/>
 ${[[40,20],[31,69],[25,99],[43,41],[73,89],[65,71],[9,35],[54,97],[79,19],[48,52]].map(x=>dot(...x,2.2)).join('')}
 ${joint(72,52,6)}`)}
 ${repeat(5,i=>joint(100,14+21*i,i===2?11:6))}`;break;
 case 'audio':
 shape=`<path d="M68 63Q43 21 89 9Q123 0 136 29Q146 53 120 75Q114 100 97 103Q76 102 82 82L88 71" class="plate"/>
 <path d="M73 49Q62 17 97 16Q123 12 128 37Q132 55 112 63L104 82 93 86" class="wire"/>
 <path d="M86 46Q83 28 101 30Q119 32 113 44L96 62" class="deep"/>
 ${joint(91,57,22)}${hub(91,57,18,24)}
 <path class="wire" d="M89 71l10 14M107 24q14 6 13 19M83 57H65l-6-7H44l-6-13-6 32-5-17H10m116 9h16l6-14 5 22 6-36 7 21h23"/>
 <path class="fine" d="M81 20L66 7H36M95 95H56L45 84H12M120 74h27l10 10h32"/>${dot(66,7)}${dot(56,95)}${dot(147,74)}`;break;
 case 'dermal':
 shape=`${repeat(3,j=>`<g transform="translate(0 ${32-j*15})">
 <path d="M21 40L90 8 176 30 176 37 105 74 21 47Z" class="deep"/>
 <path d="M21 40L90 8 176 30 105 66Z" class="plate"/>
 <path d="M24 42L105 67 176 31M105 68V74" class="wire"/>
 ${repeat(8,i=>line('M'+(29+i*9.5)+' '+(44+i*3)+'v4','fine'))}</g>`)}
 <g transform="matrix(1 .30 -.99 .51 91 13)">
 ${repeat(5,j=>repeat(5,i=>`<path transform="translate(${i*14+(j%2)*7} ${j*12})" d="M0-7L6-3V4L0 8-6 4V-3Z" class="${i===2&&j===2?'hot':'wire'}"/>`))}</g>
 <path d="M33 63L20 83H4M130 22l13-13h30M142 80h31l16 16" class="fine"/>${dot(33,63)}${dot(130,22)}${dot(142,80)}`;break;
 }
 return `<svg class="detail-art" width="200" height="112" viewBox="0 0 200 112" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`;
}

// The figure, highlights, anchor and diagram share one coordinate system at every card width.
export function scan(s,body){
 const region=`<path class="hardwipe-implant-region-shape${s.lines?' is-lines':''}" d="${s.d}"`;
 const [ax,y]=s.xy,x=s.mirror?1024-ax:ax;
 const top=s.id==='legs'?984:24;
 const leader=y<=300?`H731`:y<400?`H687L740 266`:`H${Math.max(862,x+60)}L1060 ${y>840?top:top+352}`;
 return `<figure class="hardwipe-implant-doll mapped" role="img" aria-label="${s.label} highlighted with a detail drawing">
 <svg viewBox="96 -42 1260 1630">
 <image href="${body}" width="1024" height="1536"/>
 ${region}/>${s.mirror?region+' transform="translate(1024 0) scale(-1 1)"/>':''}
 ${s.pings.map(([x,y,r])=>`<circle class="hardwipe-implant-ping" cx="${x}" cy="${y}" r="${Math.round(r*1.8)}"/>`).join('')}
 <path class="leader" d="M${x} ${y}${leader}" stroke="currentColor" stroke-width="10" fill="none"/>
 <circle cx="${x}" cy="${y}" r="31" fill="currentColor"/><circle cx="${x}" cy="${y}" r="15" fill="#fff"/>
 <g transform="translate(725 ${top})">
 <path d="M0 0H530L586 56V352H0Z" fill="#0b151a" stroke="currentColor" stroke-width="7"/>
 <path d="M0 55V0H55M531 352H586V297" stroke="currentColor" stroke-width="18" fill="none"/>
 <g transform="translate(6 15) scale(2.87)">${diagram(s.id)}</g>
 </g></svg></figure>`;
}
