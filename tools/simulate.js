// Balance check: many bot games. Usage: node tools/simulate.js [games]
const RR=require('../engine.js'),C=require('../content/versions.js')(require('../content/base.js'),require('../content/texts.js'),process.argv[3]||'adult');
// Usage: node tools/simulate.js [games] [adult|kids]
const G=+process.argv[2]||300,res={games:G,finished:0,winRounds:[],escape:[],escapedPct:0,byHow:{},byProf:{}};let esc=0,tot=0;
for(let g=0;g<G;g++){
  const defs=[0,1,2,3].map(i=>({name:'בוט'+i,bot:1,prof:Math.floor(Math.random()*12),dream:Math.floor(Math.random()*17)}));
  const S=RR.create(C,defs,g*7919+13);let steps=0;
  while(!S.winner&&S.round<=200&&steps<200000){RR.bot(S,C);steps++}
  if(S.winner){res.finished++;res.winRounds.push(S.round);res.byHow[S.winner.how]=(res.byHow[S.winner.how]||0)+1;const w=S.players.find(p=>p.id===S.winner.id);res.byProf[w.prof]=(res.byProf[w.prof]||0)+1}
  S.players.forEach(p=>{tot++;if(p.escapedAt!=null){esc++;res.escape.push(p.escapedAt)}});
}
const st=a=>{a=[...a].sort((x,y)=>x-y);return a.length?{n:a.length,min:a[0],median:a[a.length>>1],p90:a[Math.floor(a.length*.9)],max:a[a.length-1]}:null};
console.log(JSON.stringify({games:G,finishedPct:Math.round(res.finished/G*100),winRound:st(res.winRounds),escapePct:Math.round(esc/tot*100),escapeTurn:st(res.escape),winBy:res.byHow,winnerProf:res.byProf},null,1));
