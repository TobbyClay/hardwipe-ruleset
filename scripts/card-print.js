// Safe™. The mark keeps the same face and orange arcs at sticker size.
export function ztMascot(pose='wave'){
 const meal=pose==='meal',wink=pose==='award';
 return `<svg class="zt-mascot" viewBox="0 0 120 110" aria-hidden="true" stroke="#073c3b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="#fff7dd">
 <ellipse cx="62" cy="104" rx="36" ry="4" fill="#093437" opacity=".17" stroke="none"/>
 <path d="M47 79L44 96M75 79L79 96" stroke-width="7"/>
 <path d="M49 102H29Q27 93 37 91Q46 89 50 96ZM74 102H95Q96 93 87 91Q78 89 74 96Z"/>
 <path d="M87 62Q104 64 96 77M32 61Q17 73 13 60" fill="none" stroke-width="6"/>
 <circle cx="95" cy="77" r="8"/>
 <circle cx="61" cy="52" r="36" fill="#18b9a5"/>
 <path d="M33 61Q41 77 61 77T93 58Q90 84 61 86Q40 86 33 61Z" fill="#079786" stroke="none"/>
 <g stroke="#fff9e8" fill="none">
 <path d="M48 49v5${wink?'M69 52q5-6 10 0':'M74 49v5'}" stroke-width="6"/>
 <path d="M50 64Q61 76 73 64" stroke-width="4.6"/>
 </g>
 <g stroke="#ffbc70" stroke-width="4"><path d="M38 60h4m38 0h4"/></g>
 <g transform="rotate(-6 60 35)">
 <path d="M28 31C29 -4 90 -5 93 31Z" fill="#ff842b"/>
 <path d="M52 27L50 7Q60 2 70 7L68 27" fill="#ffd46d"/>
 <path d="M37 23Q38 17 43 15" stroke="#ffdf8c" stroke-width="4"/>
 <rect x="19" y="27" width="83" height="10" rx="5" fill="#ffad37"/>
 </g>
 <path d="M103 43q5 7 0 14M110 39q8 10 0 22" stroke="#ff7c1b" stroke-width="4" fill="none"/>
 ${meal?`<circle cx="15" cy="64" r="7"/><path d="M4 55Q5 39 17 39T31 55Z" fill="#ffac3e"/><path d="M2 57H33M17 39V35"/><path d="M8 35Q4 31 8 27" stroke="#ff7a1a" fill="none"/>`:
 `<path d="M9 67Q3 64 3 52Q4 42 12 44Q19 44 19 54Q25 49 26 55Q26 65 17 68Z"/><path d="M5 36l-2-4m10 4 2-6" stroke="#ff7a1a"/>`}
 ${wink?'<path d="M88 70L96 86L104 70Z" fill="#ff7e23"/><circle cx="96" cy="87" r="9" fill="#ffd264"/><path d="M94 83h3v7" stroke-width="2.3" fill="none"/>':''}
 </svg>`;
}

const plates={
 'budget-arms':'<span>COUNTER 04 · FINAL SALE</span><i></i>',
 'ba-clear':'<span>Final sale</span><span>Bin 3 · damaged stock</span>',
 'ba-gold':'<span>*Gold finish</span><i></i>',
 'ba-used':'<span>Trade-in credit €$ 7.50</span><i></i>',
 'as-boot':'Arasakka Corp · Kabuki, stall 9',
 'mt-mre':'<span>Personal issue · 1 each</span>',
 'kang-tao':'Kang Tao · Series 4',
 'kt-offline':'Offline · local record only',
 'ts-match':'Osaka · inspection sheet enclosed',
 'ma-bench':'Night City · repair slip 0036',
 'ma-target':'Test sheet 0412 · Night City',
 'ca-vote':'Paid for by Citizens for Constitutional Arms',
 'pl-crash':'Recovery paused at 13%',
 'un-printed':'One copy · file deleted',
 'un-pipe':'Aisle 14 · sales slip 0374',
 'ms-parts':'All Foods · parts cage',
 'ms-tally':'17 · Gantry’s count',
 'ms-volt':'All Foods · substation 3',
 'ms-graft':'Neural port · Bay 2',
 'ms-gantry':'For Gantry',
 'ms-dip':'Red dip · second coat',
 'ms-flyer':'TOTENTANZ · DOORS 23:00 · €$ 10',
 'ms-weld':'All Foods · service entrance',
 'ms-board':'Cash only · ask for Gantry',
 'rostovic':'Rostović · Series 12',
 'ro-farm':'Farm co-op · 04',
 'ro-tech':'Satara · series 03',
 'ro-wed':'Svadba · 14 VI 2035',
 'ro-sign':'Rostović · Dvocevka',
 'da-nova':'Nova · Workshop 12','da-umbra':'Umbra · cast no. 7','da-pulsar':'Pulsar · lab 4',
 'da-atlas':'Darra Polytechnic · plate VII',
 'nokota':'Nokota · motor pool',
 'nk-copper':'Copperhead · batch 06','nk-side':'Sidewinder · batch 04',
 'nk-convoy':'Convoy 03 · return to dispatch','nk-poster':'Sat. 19:00 · county fairgrounds',
 'mn-pintle':'Vehicle pool · unit 7','mn-over':'Night watch · post 3','mn-mount':'<span>Station 04</span><span>Shift 3</span><span>Locked</span>',
 'mn-moon':'Lunar series · delivery by appointment','mn-clock':'<span>● AL 1</span><span>Night shift</span>',
 'fd-cut':'Training sample · property of FA','fd-memo':'Distribution restricted · copy 2',
 'fd-arcs':'FA · Catalogue 2020',
 'dl-insert':'Dai Lung · export edition · rev. 3',
 'tw-demo':'<b>発破</b> Site 09 · contractor issue',
 'tw-nine':'Type-9 · yard stock','tw-hana':'<b>花火</b> Festival issue',
 'towa':'<b>安全第一</b> Towa · site 09',
 'tsukasa':'Kinetic division · Type 07',
 'tk-hammer':'Hammerfall · No. 014','tk-sun':'Sunbeam · No. 212','tk-grav':'Graviton · No. 063',
 'tk-smoke':'Smoke Sermon · first run','tk-scatter':'Scatterblast · No. 046',
 'tk-charge':'Kinetic division · Type 07',
 'ie-track':'AutoTrack Elite · profile 03',
 'ie-neural':'Neural driver v3 · user 01',
 'kd-therm':'Thermal series · lot 08','kd-chip':'Appraisal 0412 · condition C',
 'zetatech':'Safe™ · Subject 31',
 'zt-wipe':'Wipe-Proof™ · trademark filed 2036',
 'zt-vol':'Trial 12 · signed by Subject 31',
 'zt-hum':'Acoustics · 3rd floor · tape 06',
 'zt-log':'Trial 114 · copy for Legal',
 'zt-poster':'Zetatech Applied Testing &nbsp; / &nbsp; Employee Health Office &nbsp; / &nbsp; 2036'
};
const meleePlates={
 'ts-quiet':'<b>静</b> Shizuka · Osaka',
 'ma-target':'<span>Impression sheet · specimen 0412</span>',
 'ca-ranch':'Ranch issue · saddle shop 02',
 'ro-stamp':'Rostović · 50 din.',
 'st-club':'<span>Schützenverein · Nr. 4</span>',
 'st-bauhaus':'Werkstatt 04 · 1932',
 'federated':'Model X-9 · service issue',
 'fd-punch':'<b>FA FORM 9-X</b> Personnel copy',
 'techtronika':'<b>ЗАВОД № 7</b> · 04',
 'midnight':'Night shift · personal issue',
 'mn-heavy':'Night shift · stores',
 'mn-lift':'<span>Operator record · personal issue</span>'
};
export function lettering(l,w,tone){
 let emblems=l.emblems||"",plate=plates[l.key];
 const melee=w.melee;
 if(melee)plate=meleePlates[l.key]??plate;
 if (l.key==='tk-facts'&&melee)plate='*Figures per inspection sheet.';

 if(w.blunt||!melee){
   const labels={kendachi:'Kendachi · workshop 03','kd-chef':'Workshop series · Kyoto','kd-shira':'<b>白鞘</b> Shirasaya · Kyoto','kd-cut':'Kendachi · specimen 1','kd-daisho':'<b>大小</b> Pair no. 04'};
   plate=labels[l.key]??plate;
   emblems=emblems.replace('CHEF\'S LINE','WORKSHOP').replace('EDGE 71%','GRADE C').replace('0.3 nm','No. 03').replace('1 MOLECULE','SAMPLE 1').replace('>TIP<','>QC<');
 }
 switch(l.key){
  case 'zt-radio':if(tone)plate={hit:'“I want a copy for the board. Leave the sound on.”',miss:'“That’s the second window this week. Move my office.”',critical:'“Keep that take. Cut it right before I duck.”',fumble:'“Is the camera insured?”'}[tone];break;
  case 'zt-hum':if(tone)plate={hit:'Tape 06 · hum audible in stairwell',miss:'Tape 06 · hum precedes test by 0.4 s',critical:'Tape 06 · second voice on recording',fumble:'Tape 06 · recording ends here'}[tone];break;
  case 'zt-form':emblems=emblems.replace('I asked what ™ means','I received a copy');break;
  case 'kt-hud':emblems=emblems.replace('RNG 180 FT<br>WIND 02 L<br>LOCK ◉ 1',melee?'CLOSE<br>CONTACT<br>ID 01':'OPTICS<br>REMOTE<br>ID 01');plate="<span>KT</span><span>FW 4.1.8</span>";break;
  case 'mn-over':emblems=emblems.replace('RANGE 800 M','POST 03').replace('WIND 3 L',melee?'CLOSE':'REMOTE');break;
  case 'mn-lift':emblems=emblems.replace('84<small>LB','04<small>ID');plate="Night shift · personnel copy";break;
  case 'ro-wed':emblems=emblems.replace('FIRED AT THE SKY','SVADBA');break;
  case 'ro-wood':if(melee)emblems=emblems.replace('DEDINA PUŠKA','DEDINO');break;
  case 'nk-convoy':emblems=emblems.replace('POOL GUN','POOL 03');break;
  case 'dl-mag':emblems=emblems.replace('15 SHOTS!','€$ 15!');break;
  case 'ma-bench':emblems=emblems.replace('RE-TIMED','RECEIVED').replace('NEW SPRING','COLLECTED');break;
  case 'mn-pintle':emblems=emblems.replace('40 N·m','BAY 04');break;
  case 'un-missing':plate='<span>manufacturer.png</span><span>0 × 0 px</span>';break;
  case 'da-truck':plate='Peshawar · Coachworks 07';break;
  case 'ms-board':plate='PICKUP AT TOTENTANZ · 02:00';break;
  case 'ba-tv':plate='<span>Night City Shopping Network</span><b>CH 06</b>';break;
  case 'un-pipe':emblems=emblems.replace('½ IN NIPPLE ×2','RECEIPT 0374').replace('HOSE CLAMP','SALES TAX');break;
 }
 if(emblems.includes('hwm-face'))emblems=emblems.replace(/<svg class="hwm-emblem hwm-face"[\s\S]*?<\/svg>/,()=>ztMascot(l.key==='zt-vol'?'meal':'wave').replace('class="zt-mascot"', 'class="hwm-emblem hwm-face zt-mascot"'));
 return {emblems,plate:plate??l.plate};
}
