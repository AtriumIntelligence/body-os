'use strict';
{
const $=i=>document.getElementById(i),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),num=v=>{const n=parseFloat(v);return Number.isFinite(n)?n:0},R=Math.round;
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),D=k=>{const[a,b,c]=k.split('-');return new Date(+a,b-1,+c)},add=(k,n)=>{const d=D(k);d.setDate(d.getDate()+n);return key(d)},gap=(a,b)=>R((D(b)-D(a))/864e5);
const nice=(k,o={month:'short',day:'numeric'})=>D(k).toLocaleDateString('en-US',o),uid=()=>Math.random().toString(36).slice(2,9);
const SUP=[['creatine','Creatine'],['multi','Animal Pak'],['fish','Fish oil'],['psyllium','Psyllium'],['mag','Magnesium']];
const MUS=[[/bench|chest|pec|incline db|fly|dip|push-?up/i,['chest']],[/shoulder|overhead|lateral|front raise/i,['shoulders']],[/shrug/i,['traps']],[/tricep|pushdown|skull/i,['triceps']],[/curl(?!.*leg)/i,['biceps']],[/row|pull-?up|pulldown|\bchin\b/i,['back']],[/romanian|rdl/i,['hamstrings','glutes']],[/^deadlift|deadlift/i,['back','hamstrings','glutes']],[/squat|leg press|lunge/i,['quads','glutes']],[/leg ext/i,['quads']],[/leg curl/i,['hamstrings']],[/calf/i,['calves']],[/crunch|ab |plank|sit-?up/i,['core']]];
const mus=x=>/leg curl/i.test(x)?['hamstrings']:(MUS.find(m=>m[0].test(x))||[0,[]])[1];
const NAMES=['chest','back','shoulders','traps','triceps','biceps','core','quads','hamstrings','glutes','calves'];
let days={},cfg=null,presets=[],tab='today',today=key(new Date()),day=today,hor=8,undoFn=null;
const cur=()=>days[day]||{},T=()=>cfg||{cal:2000,p:120,c:225,f:65,water:80,heightCm:175,age:30};
const tot=d=>(d?.food||[]).reduce((a,x)=>(a.cal+=num(x.cal),a.p+=num(x.p),a.c+=num(x.c),a.f+=num(x.f),a),{cal:0,p:0,c:0,f:0});
const keys=()=>Object.keys(days).sort();

// ---- data: rows from GitHub become one object per day
const SUPCSV={creatine:/creatine/i,multi:/animal pak/i,fish:/fish oil/i};
function load(){const v=Sync.view();if(!v)return;const o={},day_=k=>o[k]??={food:[],sets:[],cardio:[],supps:{}},each=(f,fn)=>v[f].rows.forEach(r=>{const x=rowObj(v[f],r);if(/^\d{4}-\d\d-\d\d$/.test(x.Date)){const{Set:_,...ref}=x;refs.push({f,row:f==='lifts'?ref:x});fn(x,day_(x.Date),String(refs.length-1))}});
 refs=[];each('food',(x,d,id)=>{for(const k in SUPCSV)if(SUPCSV[k].test(x.Food))d.supps[k]=true;if(num(x.Calories)||!/creatine|animal pak/i.test(x.Food))d.food.push({id,name:x.Food,cal:num(x.Calories),p:num(x['Protein (g)']),c:num(x['Carbs (g)']),f:num(x['Fat (g)']),meal:x.Meal})});
 each('lifts',(x,d,id)=>d.sets.push({id,ex:x.Exercise,w:num(x['Weight (lb)']),r:num(x.Reps),warm:/warm-?up/i.test(x.Notes),note:x.Notes}));
 each('cardio',(x,d,id)=>d.cardio.push({id,type:x.Type,min:num(x.Minutes),incline:num(x['Incline (%)']),speed:num(x['Speed (mph)'])}));
 each('markers',(x,d)=>{Object.assign(d,{weight:num(x['Weight (lb)']),sleep:num(x['Sleep (h)']),energy:num(x['Energy (1-5)']),water:num(x['Water (oz)']),approx:/approx/i.test(x.Notes)});(x.Supplements||'').split(';').filter(Boolean).forEach(s=>d.supps[s.replace('-','')]=s[0]!=='-')});
 days=o;cfg=v.cfg.targets||null;presets=v.cfg.presets||[]}
let refs=[];
function say(t,u){$('toast').hidden=false;$('toast').firstElementChild.textContent=t;undoFn=u;$('undo').hidden=!u;clearTimeout(say.t);say.t=setTimeout(()=>$('toast').hidden=true,7000)}
function commit(ops,msg,undo){ops.forEach(o=>Sync.push(o));if(msg)say(msg,undo&&(()=>{undo.forEach(o=>Sync.push(o));say('Undone')}))}
const FR=(k,f)=>({Date:k,Food:f.name,Calories:R(num(f.cal)*10)/10,'Protein (g)':num(f.p),'Carbs (g)':num(f.c),'Fat (g)':num(f.f),Meal:f.meal||'',Notes:''}),SR=(k,s)=>({Date:k,Exercise:s.ex,'Weight (lb)':s.w,Reps:s.r,'Volume (lb)':R(s.w*s.r),Workout:'',Notes:s.warm?'Warm-up':''}),CR=(k,c)=>({Date:k,Type:c.type,Minutes:c.min,'Incline (%)':c.incline||'','Speed (mph)':c.speed||'',Notes:''});
const addRows=(f,rows,msg)=>commit([{t:'add',f,rows}],msg,[{t:'del',f,rows}]);
function markOp(k,p){const o={},old=days[k]||{},und={};for(const[a,c]of[['weight','Weight (lb)'],['sleep','Sleep (h)'],['energy','Energy (1-5)']])if(p[a]){o[c]=p[a];und[c]=old[a]||''}return[{t:'mark',f:'markers',date:k,set:o},{t:'mark',f:'markers',date:k,set:und}]}
const conf=(key,val,msg)=>commit([{t:'set',f:'cfg',key,val}],msg);

// ---- analytics
const warm=s=>s.warm;
function sessions(){const o={};for(const k of keys())for(const s of days[k].sets||[])((o[s.ex]??={})[k]??=[]).push(s);return o}
const rm=s=>num(s.w)*(num(s.r)>1?1+num(s.r)/30:1);
function nextSet(ex,by){const ks=Object.keys(by).sort(),k=ks.at(-1),w=by[k].filter(s=>!warm(s));if(!w.length)return null;const top=Math.max(...w.map(s=>num(s.w))),t=w.filter(s=>num(s.w)===top),r=t.map(s=>num(s.r)),same=t.length>1&&r.every(x=>x===r[0]);
 if(t.some(s=>/max weight/i.test(s.note||'')))return{k,last:t,w:top,r:Math.max(...r)+2,why:'machine is maxed, so add reps'};
 const inc=/squat|deadlift|leg press/i.test(ex)?10:5;return same?{k,last:t,w:top+inc,r:r[0],why:'all top sets matched'}:{k,last:t,w:top,r:Math.max(...r),why:t.length>1?'even out the reps first':'repeat it for more sets'}}
const weights=()=>keys().filter(k=>num(days[k].weight)>0).map(k=>({k,w:num(days[k].weight),a:!!days[k].approx}));
function fit(p){const n=p.length,x0=p[0].k,xs=p.map(a=>gap(x0,a.k)),mx=xs.reduce((a,b)=>a+b)/n,my=p.reduce((a,b)=>a+b.v,0)/n;let u=0,d=0;xs.forEach((x,i)=>{u+=(x-mx)*(p[i].v-my);d+=(x-mx)**2});return d?u/d:0}
function forecast(){const W=weights().filter(x=>!x.a);if(!W.length)return null;const t=T(),last=W.at(-1),rec=W.filter(x=>gap(x.k,last.k)<7),start=rec.length>2?rec.reduce((a,b)=>a+b.w,0)/rec.length:last.w;
 const full=keys().filter(k=>k<today&&gap(k,today)<=14&&tot(days[k]).cal>=1800),intake=full.length?full.reduce((a,k)=>a+tot(days[k]).cal,0)/full.length:t.cal;
 const bmr=w=>10*w/2.2046+6.25*num(t.heightCm)-5*num(t.age)+5;let maint=num(t.maint)||bmr(start)*1.5,src=num(t.maint)?'the maintenance you entered':'an estimate from your height, weight and age',err=300;
 const m=W.filter(x=>gap(x.k,last.k)<=28);if(m.length>=7&&gap(m[0].k,last.k)>=10){maint=intake-fit(m.map(x=>({k:x.k,v:x.w})))*3500;src=m.length+' of your own weigh-ins';err=150}
 const run=e=>{let w=start,o=[w];for(let i=1;i<=112;i++){w+=(intake-(maint+e+(bmr(w)-bmr(start))*1.5))/3500;o.push(w)}return o};
 return{last,start,intake,n:full.length,maint,src,mid:run(0),hi:run(-err),lo:run(err),m}}

// ---- drawing
const bar=(l,v,max,t,c)=>`<div class="hb"><span>${E(l)}</span><div class="bar"><i style="width:${Math.min(100,Math.max(0,v/max*100))}%;background:${c||'var(--lake)'}"></i></div><span>${E(t)}</span></div>`;
function scene(){const d=cur(),t=T(),x=tot(d),s=SUP.filter(a=>d.supps?.[a[0]]).length/SUP.length,p=(Math.min(1,x.cal/t.cal)+Math.min(1,x.p/t.p)+Math.min(1,num(d.water)/t.water)+s)/4;
 $('pct').textContent=R(p*100)+'%';$('sun').style.transform=`translateY(${30-p*165}px)`;$('glow').style.opacity=p*.9;
 const n=new Date(),h=n.getHours()+n.getMinutes()/60,b=day===today?Math.min(1,Math.max(0,(h-6)/17)):1;$('boat').style.transform=`translate(${230+b*340}px,252px)`;
 $('hi').textContent=day===today?(h<12?'Good morning':h<18?'Good afternoon':'Good evening')+', '+nice(day,{weekday:'long',month:'short',day:'numeric'}):nice(day,{weekday:'long',month:'short',day:'numeric'});$('sub').textContent=day===today?"of today's targets hit":"of that day's targets hit";
 $('glint').innerHTML=[0,1,2,3,4].map(i=>`<rect x="${500-(46-i*7)*(.4+p)}" y="${213+i*13}" width="${(92-i*14)*(.4+p)}" height="3" rx="2" opacity="${(.15+p*.6).toFixed(2)}"/>`).join('');$('next').disabled=day>=today}
function drawToday(){const d=cur(),t=T(),x=tot(d);
 $('mac').innerHTML=[['Calories','cal','','var(--sun)'],['Protein','p',' g','var(--lake)'],['Carbs','c',' g','var(--sand)'],['Fat','f',' g','#c9a2d8']].map(([l,k,u,c])=>{const left=R(t[k]-x[k]);return`<div><span class="dim">${l}</span><div class="n">${Math.abs(left)}${u}</div><span class="dim">${left>=0?'left':'over'}, ${R(x[k])} of ${R(t[k])}</span><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100,x[k]/t[k]*100)}%;background:${c}"></i></div></div>`}).join('');
 $('pre').innerHTML=presets.map((p,i)=>{const s=tot(p);return`<button data-p="${i}">${E(p.name)}<br><span class="dim">${R(s.cal)} cal, ${R(s.p)} g protein</span></button>`}).join('')||'<span class="dim">No meals saved yet.</span>';
 $('foods').innerHTML=(d.food||[]).map(f=>`<div class="item"><span>${E(f.name)}<br><span class="dim">${E(f.meal||'')}</span></span><span class="dim">${R(num(f.cal))} cal, ${R(num(f.p))} g</span><button data-del="food" data-id="${E(f.id)}" aria-label="Remove ${E(f.name)}">×</button></div>`).join('')||'<p class="dim">Nothing logged for this day.</p>';
 $('sup').innerHTML=SUP.map(([k,l])=>`<button data-s="${k}" class="${d.supps?.[k]?'on':''}" aria-pressed="${!!d.supps?.[k]}">${l}${d.supps?.[k]?' ✓':''}</button>`).join('');
 $('wat-n').textContent=`${R(num(d.water))} / ${R(t.water)} oz`;$('wat-b').style.width=Math.min(100,num(d.water)/t.water*100)+'%';
 $('m-now').textContent=[d.weight&&`${num(d.weight)} lb${d.approx?' (approximate)':''}`,d.sleep&&`${num(d.sleep)} h sleep`,d.energy&&`energy ${num(d.energy)}/5`].filter(Boolean).join(', ')||'Nothing saved for this day yet.'}
function lastHit(){const o={};for(const k of keys())if(k<=today)for(const s of days[k].sets||[])if(!warm(s))for(const m of mus(s.ex))o[m]=k;return o}
function drawTrain(){const o=lastHit(),col=m=>{if(!o[m])return'#3a5158';const g=gap(o[m],today);return g<2?'#ff8d63':g<=4?'#f1cf94':'#3fa79a'};
 const P=(m,d)=>`<path d="${d}" fill="${col(m)}"><title>${m}</title></path>`,base=`<circle cx="0" cy="24" r="16" fill="#2a454d"/><path d="M-8 36H8V52H-8Z" fill="#2a454d"/>`,
 arm=`<path d="M45 126C52 130 57 150 55 172L48 174C44 156 41 142 40 128Z" fill="#2a454d"/>`,
 F=P('traps','M3 48L22 58L3 60Z')+P('shoulders','M24 58C40 56 48 66 47 86L36 88C35 74 30 66 22 62Z')+P('chest','M2 63C14 60 28 62 34 76C34 90 20 96 2 92Z')+P('biceps','M37 91L48 89C51 104 49 116 45 124L38 124C35 112 35 102 37 91Z')+arm+P('core','M2 96C12 98 22 98 28 94C27 116 25 134 22 152L2 160Z')+P('quads','M3 164L25 154C34 178 32 208 24 232L10 232C5 210 3 190 3 164Z')+P('calves','M11 240H24C28 262 24 288 19 306H12C8 284 8 262 11 240Z'),
 B=P('traps','M1 46L24 58L10 92L1 96Z')+P('shoulders','M26 58C40 56 48 66 47 86L36 88C35 76 30 68 24 63Z')+P('back','M22 66C32 74 35 86 32 104C28 122 22 134 18 146L2 148V100L12 94Z')+P('triceps','M37 91L48 89C51 104 49 116 45 124L38 124C35 112 35 102 37 91Z')+arm+P('glutes','M2 151L22 148C32 160 31 176 24 184C16 190 7 188 2 184Z')+P('hamstrings','M3 191C14 194 22 192 29 184C31 204 28 220 23 234H10C5 220 3 206 3 191Z')+P('calves','M11 240H24C30 258 26 280 19 306H12C6 282 6 258 11 240Z');
 const fig=(x,h,l)=>`<g transform="translate(${x} 0)">${base}${h}<g transform="scale(-1 1)">${h}</g><text y="324" text-anchor="middle" fill="#9fb9bb" font-size="13">${l}</text></g>`;
 document.querySelector('#body svg').innerHTML=fig(82,F,'Front')+fig(238,B,'Back');
 const big=['chest','back','shoulders','quads','hamstrings'],rest=big.filter(m=>!o[m]||gap(o[m],today)>=3).sort((a,b)=>(o[a]||'')<(o[b]||'')?-1:1);
 $('ready').textContent=rest.length?`Most rested: ${rest.slice(0,2).map(m=>m+(o[m]?` (${gap(o[m],today)} days)`:'')).join(' and ')}`:'Everything was trained in the last 3 days';
 const S=sessions(),L=Object.keys(S).map(ex=>[ex,nextSet(ex,S[ex])]).filter(a=>a[1]).sort((a,b)=>a[1].k<b[1].k?1:-1);
 $('exl').innerHTML=Object.keys(S).map(e=>`<option value="${E(e)}">`).join('');
 $('sug').innerHTML=L.map(([ex,n])=>`<div class="item"><span><b>${E(ex)}</b><br><span class="dim">${nice(n.k)}: ${num(n.last[0].w)} lb × ${n.last.map(s=>num(s.r)).join(', ')}. ${n.why[0].toUpperCase()+n.why.slice(1)}.</span></span><button data-ex="${E(ex)}" data-w="${n.w}" data-r="${n.r}">${n.w} × ${n.r}</button></div>`).join('')||'<p class="dim">Log a workout and targets show up here.</p>';
 const d=cur();$('sets').innerHTML=(d.sets||[]).map(s=>`<div class="item"><span>${E(s.ex)}${s.warm?' <span class="dim">warm-up</span>':''}</span><span>${num(s.w)} × ${num(s.r)}</span><button data-del="sets" data-id="${E(s.id)}" aria-label="Remove set">×</button></div>`).join('')+(d.cardio||[]).map(c=>`<div class="item"><span>${E(c.type)}</span><span class="dim">${num(c.min)} min${c.incline?`, ${num(c.incline)}%`:''}${c.speed?`, ${num(c.speed)} mph`:''}</span><button data-del="cardio" data-id="${E(c.id)}" aria-label="Remove cardio">×</button></div>`).join('')||`<p class="dim">No training logged for ${nice(day)}.</p>`}
function drawTrends(){const f=forecast(),t=T();document.querySelectorAll('#hor button').forEach(b=>b.classList.toggle('on',+b.dataset.h===hor));
 if(!f){$('fh').textContent='Add a weigh-in to start the forecast';$('fx').textContent='';$('wc').innerHTML='';}else{
 const n=hor*7,end=f.mid[n],goal=num(t.goal);$('fh').textContent=`On track for about ${R(end)} lb by ${nice(add(f.last.k,n))}`;
 let eta='';if(goal){const i=f.mid.findIndex(w=>f.start>goal?w<=goal:w>=goal);eta=i<0?` ${goal} lb is more than 16 weeks out at this pace.`:` You would reach ${goal} lb around ${nice(add(f.last.k,i))}.`}
 const rate=(f.mid[7]-f.mid[0]);let rule='';if(f.m.length>=7&&gap(f.m[0].k,f.last.k)>=14)rule=rate<-2.5?' That is faster than your 2.5 lb limit, so your plan says add about 150 calories.':rate>-1?' That is under 1 lb a week. If it holds for two weeks, your plan says cut about 150 calories.':' That is inside your 1 to 2.5 lb a week range.';
 $('fx').textContent=`Range ${R(f.lo[n])} to ${R(f.hi[n])} lb. Uses ${R(f.intake).toLocaleString()} calories a day (${f.n?`average of ${f.n} fully logged day${f.n>1?'s':''}`:'your target'}) against about ${(R(f.maint/10)*10).toLocaleString()} to maintain, from ${f.src}.${f.m.length<7?' After 7 weigh-ins over 10 days, it switches to your own results.':''}${rule}${eta}`;
 const W=weights(),v=$('wc'),w=v.clientWidth,h=290;if(w){const x0=W[0].k<add(today,-60)?add(today,-60):W[0].k,x1=add(f.last.k,n),pts=W.filter(p=>p.k>=x0),ys=[...pts.map(p=>p.w),f.lo[n],f.hi[n],...(goal&&Math.abs(goal-f.start)<45?[goal]:[])],a=Math.floor((Math.min(...ys)-2)/5)*5,b=Math.ceil((Math.max(...ys)+1)/5)*5,X=k=>40+gap(x0,k)/gap(x0,x1)*(w-58),Y=u=>14+(b-u)/(b-a)*(h-46),xy=(arr)=>Array.from({length:n+1},(_,i)=>`${X(add(f.last.k,i)).toFixed(1)} ${Y(arr[i]).toFixed(1)}`);
 let s='';const st=(b-a)>25?10:5;for(let u=a;u<=b;u+=st)s+=`<path d="M40 ${Y(u)}H${w-18}" stroke="#1f424c"/><text x="4" y="${Y(u)+4}">${u}</text>`;
 s+=`<path d="M${xy(f.hi).join('L')}L${xy(f.lo).reverse().join('L')}Z" fill="#63d6c6" opacity=".18"/><path d="M${xy(f.mid).join('L')}" fill="none" stroke="#63d6c6" stroke-width="3" stroke-dasharray="7 6"/>`;
 if(goal&&goal>=a&&goal<=b)s+=`<path d="M40 ${Y(goal)}H${w-18}" stroke="#f1cf94" stroke-dasharray="3 4"/><text x="46" y="${Y(goal)-6}">Goal ${goal}</text>`;
 s+=`<path d="M${pts.map(p=>X(p.k)+' '+Y(p.w)).join('L')}" fill="none" stroke="#ff8d63" stroke-width="3"/>`+pts.map(p=>`<circle cx="${X(p.k)}" cy="${Y(p.w)}" r="5" fill="${p.a?'#0e272f':'#ff8d63'}" stroke="#ff8d63" stroke-width="2"><title>${nice(p.k)}: ${p.w} lb</title></circle>`).join('');
 s+=`<text x="40" y="${h-8}">${nice(x0)}</text><text x="${w-18}" y="${h-8}" text-anchor="end">${nice(x1)}</text>`;v.innerHTML=s}}
 const ks=keys().filter(k=>k<=today&&(days[k].food||[]).length).slice(-10),mx=Math.max(t.cal*1.15,...ks.map(k=>tot(days[k]).cal));$('cx').textContent=`Target ${R(t.cal).toLocaleString()}. Days under 1,800 are treated as partly logged and left out of the forecast.`;
 $('cals').innerHTML=ks.map(k=>{const c=tot(days[k]).cal;return bar(nice(k),c,mx,R(c).toLocaleString(),k===today||c<1800?'#4b6b73':c>t.cal*1.08?'var(--sun)':'var(--lake)')}).join('')||'<p class="dim">Log food to see this.</p>';
 const c={};for(const k of keys())if(k<=today&&gap(k,today)<7)for(const s of days[k].sets||[])if(!warm(s))for(const m of mus(s.ex))c[m]=(c[m]||0)+1;$('vol').innerHTML=NAMES.map(m=>bar(m[0].toUpperCase()+m.slice(1),c[m]||0,20,String(c[m]||0),(c[m]||0)>=10?'var(--lake)':'var(--sand)')).join('');
 const S=sessions(),L=Object.entries(S).map(([ex,by])=>{const p=Object.keys(by).sort().map(k=>({k,v:Math.max(...by[k].filter(s=>num(s.r)<=10).map(rm),0)})).filter(p=>p.v>0);return{ex,p,best:Math.max(0,...p.map(a=>a.v))}}).filter(a=>a.best&&/squat|deadlift|bench|press|row|pull/i.test(a.ex)).sort((a,b)=>b.best-a.best),top=L[0]?.best||1;
 $('rm').innerHTML=L.map(l=>bar(l.ex,l.best,top,R(l.best)+' lb','var(--sun)')+(l.p.length>2?`<p class="dim">In 4 weeks at this trend: about ${R(l.p.at(-1).v+Math.max(-.1*l.best,Math.min(.1*l.best,fit(l.p)*28)))} lb</p>`:'')).join('')||'<p class="dim">Log lifts to see this.</p>'}
function draw(){scene();({today:drawToday,train:drawTrain,trends:drawTrends,setup(){$('pl').innerHTML=presets.map((p,i)=>`<div class="item"><span>${E(p.name)}</span><button data-rp="${i}" aria-label="Remove ${E(p.name)}">×</button></div>`).join('')||'<p class="dim">None saved.</p>'}})[tab]()}
function fillT(){const t=T();for(const k of['goal','cal','p','c','f','water','maint'])if(document.activeElement!==$('t-'+k))$('t-'+k).value=t[k]||''}
function go(t){tab=t;document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==t);document.querySelectorAll('nav button').forEach(b=>b.dataset.t===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));draw()}
$('pines').innerHTML=Array.from({length:26},(_,i)=>{const x=i<14?i*17-6:650+(i-14)*13,h=34+(i*37%29);return`<path d="M${x} ${208-h}l${h*.24} ${h}h${-h*.48}z"/>`}).join('');

// ---- actions
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button');if(b){go(b.dataset.t);scrollTo(0,0)}};
$('prev').onclick=()=>{day=add(day,-1);draw()};$('next').onclick=()=>{if(day<today){day=add(day,1);draw()}};$('undo').onclick=()=>{const u=undoFn;undoFn=null;$('toast').hidden=true;u?.()};
const btn=(id,fn)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b)fn(b)});
btn('pre',b=>{const p=presets[b.dataset.p];addRows('food',p.food.map(f=>FR(day,{...f,meal:p.name})),p.name+' logged')});
btn('sup',b=>commit([{t:'mark',f:'markers',date:day,sup:{[b.dataset.s]:!cur().supps?.[b.dataset.s]}}]));
$('today').addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(b)commit([{t:'mark',f:'markers',date:day,inc:{'Water (oz)':+b.dataset.w}}])});
document.querySelector('main').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b){const{f,row}=refs[+b.dataset.id];commit([{t:'del',f,rows:[row]}],'Removed',[{t:'add',f,rows:[row]}])}const r=e.target.closest('[data-rp]');if(r)conf('presets',presets.filter((_,i)=>i!==+r.dataset.rp),'Removed')});
$('ff').onsubmit=e=>{e.preventDefault();const f={name:$('f-name').value.trim(),cal:num($('f-cal').value),p:num($('f-p').value),c:num($('f-c').value),f:num($('f-f').value)};if($('f-save').checked)conf('presets',[...presets,{name:f.name,food:[f]}]);addRows('food',[FR(day,{...f,meal:'Added'})],f.name+' logged');e.target.reset()};
$('mf').onsubmit=e=>{e.preventDefault();const p={weight:num($('m-w').value),sleep:num($('m-s').value),energy:num($('m-e').value)};if(!p.weight&&!p.sleep&&!p.energy)return say('Fill in at least one box first');const[o,u]=markOp(day,p);commit([o],'Morning check saved',[u]);e.target.reset()};
$('sf').onsubmit=e=>{e.preventDefault();const s={ex:$('s-ex').value.trim(),w:num($('s-w').value),r:num($('s-r').value),warm:$('s-warm').checked};addRows('lifts',[SR(day,s)],`${s.ex} ${s.w} × ${s.r} logged`)};
$('cf').onsubmit=e=>{e.preventDefault();const c={type:$('c-t').value.trim(),min:num($('c-m').value),incline:num($('c-i').value),speed:num($('c-s').value)};addRows('cardio',[CR(day,c)],c.type+' logged');e.target.reset()};
$('sug').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('s-ex').value=b.dataset.ex;$('s-w').value=b.dataset.w;$('s-r').value=b.dataset.r;$('s-warm').checked=false;$('s-hint').textContent='Filled in from your next target. Change it to what you actually lift.';$('sf').scrollIntoView({block:'center'})};
$('hor').onclick=e=>{const b=e.target.closest('button');if(b){hor=+b.dataset.h;draw()}};
$('tf').onsubmit=e=>{e.preventDefault();const t={...T()};for(const k of['goal','cal','p','c','f','water','maint'])t[k]=num($('t-'+k).value);conf('targets',t,'Targets saved')};
// quick log: plain rules, works offline
function exName(t){const L=Object.keys(sessions()),q=t.toLowerCase().trim();return L.find(x=>x.toLowerCase()===q)||L.filter(x=>x.toLowerCase().includes(q)||q.split(/\s+/).every(w=>x.toLowerCase().includes(w))).sort((a,b)=>a.toLowerCase().indexOf(q)-b.toLowerCase().indexOf(q)||a.length-b.length)[0]||t.trim().replace(/^./,c=>c.toUpperCase())}
function read(line){const o={sets:[],food:[],p:{},water:0,sup:{},miss:[],got:[]};
 for(const raw of line.split(/[,;\n]|\band\b/i)){const s=raw.trim();if(!s)continue;let m;
  if(m=s.match(/^(?:weight|weighed|weigh(?:ed)? in(?: at)?)\s*(?:at\s*)?(\d+(?:\.\d+)?)/i)){if(+m[1]>50&&+m[1]<700){o.p.weight=+m[1];o.got.push(m[1]+' lb');continue}}
  if(m=s.match(/^(?:sleep|slept)\s*(\d+(?:\.\d+)?)/i)){if(+m[1]<=24){o.p.sleep=+m[1];o.got.push(m[1]+' h sleep');continue}}
  if(m=s.match(/^energy\s*([1-5])$/i)){o.p.energy=+m[1];o.got.push('energy '+m[1]);continue}
  if(m=s.match(/^(?:water\s*(\d+)|(\d+)\s*(?:oz)?\s*(?:of\s*)?water)/i)){const w=+(m[1]||m[2]);o.water+=w;o.got.push(w+' oz water');continue}
  const p=presets.find(p=>p.name.toLowerCase()===s.toLowerCase())||(s.length>3&&!/\d/.test(s)&&presets.find(p=>p.name.toLowerCase().includes(s.toLowerCase())));if(p){o.food.push(...p.food.map(f=>({...f,meal:p.name})));o.got.push(p.name);continue}
  const u=SUP.find(([k,l])=>s.toLowerCase().includes(l.toLowerCase())||(k==='multi'&&/multi/i.test(s))||(k==='mag'&&/^mag/i.test(s)));if(u){o.sup[u[0]]=true;o.got.push(u[1]);continue}
  let ex,w,r,n=1;if(m=s.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:lbs?)?\s+(\d+)\s*x\s*(\d+)$/i))[,ex,w,n,r]=m;else if(m=s.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:lbs?)?\s*(?:x|×|for)\s*(\d+)(?:\s*x\s*(\d+))?$/i)){[,ex,w,r]=m;n=m[4]||1}
  if(ex&&+n<=12&&+r>0&&+r<=100){const e=exName(ex);for(let i=0;i<+n;i++)o.sets.push({ex:e,w:+w,r:+r});o.got.push(`${e} ${w} × ${r}${+n>1?`, ${n} sets`:''}`);continue}
  o.miss.push(s)}return o}
$('say').onsubmit=e=>{e.preventDefault();const o=read($('line').value),k=day,A=$('ans'),ops=[],un=[];
 if(o.sets.length){const rows=o.sets.map(s=>SR(k,s));ops.push({t:'add',f:'lifts',rows});un.push({t:'del',f:'lifts',rows})}
 if(o.food.length){const rows=o.food.map(f=>FR(k,f));ops.push({t:'add',f:'food',rows});un.push({t:'del',f:'food',rows})}
 if(Object.keys(o.p).length){const[a,b]=markOp(k,o.p);ops.push(a);un.push(b)}
 if(o.water){ops.push({t:'mark',f:'markers',date:k,inc:{'Water (oz)':o.water}});un.push({t:'mark',f:'markers',date:k,inc:{'Water (oz)':-o.water}})}
 if(Object.keys(o.sup).length){ops.push({t:'mark',f:'markers',date:k,sup:o.sup});un.push({t:'mark',f:'markers',date:k,sup:Object.fromEntries(Object.keys(o.sup).map(s=>[s,!!cur().supps?.[s]]))})}
 if(ops.length)commit(ops,'Logged',un);A.hidden=false;A.textContent=(o.got.length?'Logged: '+o.got.join('; ')+'.':'Nothing logged.')+(o.miss.length?` I did not understand: ${o.miss.join('; ')}. Try "squat 185 3x5", "weight 180", "water 16" or a saved meal name.`:'');$('line').value=o.miss.join(', ')};

// ---- start
const ro=new ResizeObserver(()=>{if(tab==='trends'&&!$('app').hidden)drawTrends()});ro.observe($('trends'));
function status(){const n=Sync.ops().length,at=store.get('at'),w=n?`${n} change${n>1?'s':''} waiting`:'';$('s-txt').textContent=Sync.state==='busy'?(w?w+', syncing…':'Checking GitHub…'):Sync.state==='error'?`${Sync.error}${w?' '+w+', saved on this device.':''}`:w||(at?'Synced with GitHub at '+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'')}
function show(){const ok=Sync.ready();$('gate').hidden=ok;$('app').hidden=!ok;if(!ok)return;load();fillT();draw();status()}
let last='';Sync.onchange=()=>{const sig=JSON.stringify([Sync.ops().map(o=>o.id),store.get('head'),Sync.ready()]);if(sig!==last){last=sig;show()}else status()};
$('gf').onsubmit=async e=>{e.preventDefault();const m=$('g-msg');$('g-go').disabled=true;m.textContent='Connecting…';try{await Sync.connect($('g-key').value.trim());$('g-key').value='';show();go('today')}catch(x){m.textContent=x.status===401?'GitHub did not accept that key. Copy it again and check that it has not expired.':x.status===404||x.status===403?'That key works, but it cannot write to life-projects. Give it that repository with Contents: Read and write.':'Could not reach GitHub. Check your connection and try again.'}$('g-go').disabled=false};
$('s-now').onclick=()=>Sync.run(true);
$('g-off').onclick=e=>{const b=e.target;if(b.dataset.sure){Sync.disconnect();location.reload()}else{b.dataset.sure=1;const n=Sync.ops().length;b.textContent=n?`Tap again: ${n} unsynced change${n>1?'s':''} will be lost`:'Tap again to disconnect'}};
const wake=()=>{const n=key(new Date());if(n!==today){if(day===today)day=n;today=n}if(!$('app').hidden)scene();if(document.visibilityState==='visible')Sync.run()};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')wake()});addEventListener('online',wake);setInterval(wake,60000);
addEventListener('storage',()=>Sync.onchange());
go('today');show();Sync.run();navigator.storage?.persist?.();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');

}
