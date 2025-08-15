// Burraco Buddy v2 - Offline PWA
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

const KEYS = { live:'bb2_live', matches:'bb2_matches', settings:'bb2_settings', theme:'bb2_theme' };

function load(k, d=null){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function save(k, v){ localStorage.setItem(k, JSON.stringify(v)); }

document.addEventListener('DOMContentLoaded', () => {
  // Tabs (delegation)
  document.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if(!b) return;
    $$('.tab').forEach(x => x.classList.remove('active')); b.classList.add('active');
    const id = b.dataset.tab; $$('.panel').forEach(p => p.classList.remove('active'));
    $('#'+id)?.classList.add('active'); window.scrollTo({top:0, behavior:'smooth'});
  });

  // Theme
  function setTheme(mode){
    document.documentElement.classList.remove('light');
    if(mode === 'light') document.documentElement.classList.add('light');
    save(KEYS.theme, mode);
  }
  $('#themeAuto')?.addEventListener('click', ()=> setTheme('auto'));
  $('#themeLight')?.addEventListener('click', ()=> setTheme('light'));
  $('#themeDark')?.addEventListener('click', ()=> setTheme('dark'));
  (function applyTheme(){
    const t = load(KEYS.theme,'auto');
    if(t==='auto'){ matchMedia('(prefers-color-scheme: light)').matches ? setTheme('light') : setTheme('dark'); }
    else setTheme(t);
  })();

  // Settings
  const defaults = { defaultTarget: 2000 };
  function applySettingsUI(){
    const s = load(KEYS.settings, defaults);
    $('#defaultTarget').value = s.defaultTarget;
  }
  applySettingsUI();
  $('#defaultTarget')?.addEventListener('change', ()=>{
    const v = Math.max(100, parseInt($('#defaultTarget').value,10)||2000);
    save(KEYS.settings, { defaultTarget: v });
  });

  // Mode switch
  function applyModeUI(){
    const v = $('#mode').value;
    if(v==='2p'){ $('#players2').classList.remove('hidden'); $('#players4').classList.add('hidden'); }
    else { $('#players4').classList.remove('hidden'); $('#players2').classList.add('hidden'); }
  }
  $('#mode')?.addEventListener('change', applyModeUI);
  applyModeUI();

  // Live state + matches
  let live = load(KEYS.live, null);
  let matches = load(KEYS.matches, []);

  function startMatch(){
    const s = load(KEYS.settings, defaults);
    const mode = $('#mode').value;
    const target = parseInt($('#target').value,10) || s.defaultTarget || 2000;
    const name = $('#matchName').value.trim() || `Burraco ${new Date().toLocaleDateString()}`;
    let teamAName, teamBName, players=[];
    if(mode==='4p'){
      const A1 = $('#A1').value.trim() || 'A1', A2 = $('#A2').value.trim() || 'A2';
      const B1 = $('#B1').value.trim() || 'B1', B2 = $('#B2').value.trim() || 'B2';
      teamAName = `${A1} & ${A2}`; teamBName = `${B1} & ${B2}`; players=[A1,A2,B1,B2];
    } else {
      const A = $('#A').value.trim() || 'A', B = $('#B').value.trim() || 'B';
      teamAName = A; teamBName = B; players=[A,B];
    }
    live = { id:'m_'+Date.now(), mode, name, target, players,
             teamA:{name:teamAName, score:0}, teamB:{name:teamBName, score:0},
             rounds:[], startedAt:new Date().toISOString(), finishedAt:null, winner:null };
    save(KEYS.live, live); renderLive();
  }
  $('#startMatch')?.addEventListener('click', startMatch);

  function updateBars(){
    if(!live) return;
    const ta = Math.min(1, live.teamA.score / live.target);
    const tb = Math.min(1, live.teamB.score / live.target);
    $('#barA').style.width = (ta*100)+'%';
    $('#barB').style.width = (tb*100)+'%';
    const leadA = live.teamA.score >= live.teamB.score;
    $('#scoreA').parentElement.parentElement.classList.toggle('lead', leadA);
    $('#scoreB').parentElement.parentElement.classList.toggle('lead', !leadA);
  }

  function renderLive(){
    const liveCard = $('#live'); if(!liveCard) return;
    if(!live){ liveCard.classList.add('hidden'); return; }
    liveCard.classList.remove('hidden');
    $('#nameA').textContent = live.teamA.name;
    $('#nameB').textContent = live.teamB.name;
    $('#scoreA').textContent = live.teamA.score;
    $('#scoreB').textContent = live.teamB.score;
    $('#roundsMeta').textContent = `${live.rounds.length} ${live.rounds.length===1?'mano':'mani'}`;
    $('#targetMeta').textContent = live.target;
    const ul = $('#roundsList'); ul.innerHTML='';
    live.rounds.forEach((r,i)=>{
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>Mano ${i+1}</strong><div class="meta">${new Date(r.at).toLocaleString()}</div></div>
      <div><strong>A:</strong> ${r.A} · <strong>B:</strong> ${r.B}</div>`;
      ul.appendChild(li);
    });
    updateBars();
  }
  renderLive();

  function addHand(){
    if(!live) return;
    const a = parseInt($('#handA').value,10)||0;
    const b = parseInt($('#handB').value,10)||0;
    if(a===0 && b===0) return;
    live.teamA.score += a; live.teamB.score += b;
    live.rounds.push({A:a, B:b, at:new Date().toISOString()});
    $('#handA').value=''; $('#handB').value='';
    save(KEYS.live, live);
    renderLive(); bumpScores(); checkWinner();
  }
  $('#addHand')?.addEventListener('click', addHand);

  function bumpScores(){
    ['scoreA','scoreB'].forEach(id=>{
      const el = $('#'+id);
      el.animate([{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}], {duration:220, easing:'ease-out'});
    });
  }

  $('#undo')?.addEventListener('click', ()=>{
    if(!live || live.rounds.length===0) return;
    const last = live.rounds.pop();
    live.teamA.score -= last.A; live.teamB.score -= last.B;
    save(KEYS.live, live); renderLive();
  });

  $('#reset')?.addEventListener('click', ()=>{
    if(!live) return;
    if(confirm('Azzerare punteggi e mani?')){
      live.teamA.score = 0; live.teamB.score = 0; live.rounds = [];
      save(KEYS.live, live); renderLive();
    }
  });

  $('#finish')?.addEventListener('click', ()=>{
    if(!live) return;
    if(confirm('Termino la partita e salvo nello storico?')){
      live.finishedAt = new Date().toISOString();
      live.winner = live.teamA.score === live.teamB.score ? 'Pareggio' :
        (live.teamA.score > live.teamB.score ? live.teamA.name : live.teamB.name);
      matches.unshift(live); save(KEYS.matches, matches); save(KEYS.live, null); live=null;
      renderLive(); renderHistory(); renderStats();
    }
  });

  function checkWinner(){
    if(!live) return;
    if(live.teamA.score >= live.target || live.teamB.score >= live.target){
      live.finishedAt = new Date().toISOString();
      live.winner = live.teamA.score >= live.target ? live.teamA.name : live.teamB.name;
      matches.unshift(live); save(KEYS.matches, matches); save(KEYS.live, null); live=null;
      alert('Partita finita!'); renderLive(); renderHistory(); renderStats();
    }
  }

  // History
  function renderHistory(){
    const ul = $('#historyList'); ul.innerHTML='';
    if(matches.length===0){ ul.innerHTML='<li><span class="meta">Nessuna partita salvata</span></li>'; return; }
    matches.forEach(m=>{
      const li = document.createElement('li');
      const date = new Date(m.startedAt).toLocaleString();
      li.innerHTML = `<div><strong>${m.name}</strong><div class="meta">${date}</div></div>
      <div><div><strong>${m.teamA.name}</strong> ${m.teamA.score} — <strong>${m.teamB.name}</strong> ${m.teamB.score}</div>
      <div class="meta">${m.rounds.length} mani · Target ${m.target} · ${m.winner?('Vincitore: '+m.winner):''}</div></div>`;
      ul.appendChild(li);
    });
  }
  renderHistory();

  $('#exportData')?.addEventListener('click', ()=>{
    const data = JSON.stringify({matches, exportedAt:new Date().toISOString()}, null, 2);
    const blob = new Blob([data], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='burraco-buddy-export.json'; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  });
  $('#clearHistory')?.addEventListener('click', ()=>{
    if(confirm('Sicuro di voler cancellare lo storico?')){ matches=[]; save(KEYS.matches, matches); renderHistory(); renderStats(); }
  });

  // Stats
  function computeStats(){
    const s={total:matches.length,winsA:0,winsB:0,draws:0,topScore:0,topName:'',avgA:0,avgB:0,byPlayer:{}};
    if(!matches.length) return s;
    let sumA=0,sumB=0;
    matches.forEach(m=>{
      sumA+=m.teamA.score; sumB+=m.teamB.score;
      if(m.winner===m.teamA.name) s.winsA++; else if(m.winner===m.teamB.name) s.winsB++; else s.draws++;
      const maxTeamScore=Math.max(m.teamA.score,m.teamB.score);
      const maxName=m.teamA.score>=m.teamB.score?m.teamA.name:m.teamB.name;
      if(maxTeamScore>s.topScore){s.topScore=maxTeamScore;s.topName=maxName;}
      (m.players||[]).forEach(p=>{ if(!s.byPlayer[p]) s.byPlayer[p]={played:0,wins:0}; s.byPlayer[p].played++; if(m.winner && m.winner.includes(p)) s.byPlayer[p].wins++; });
    });
    s.avgA=Math.round(sumA/matches.length); s.avgB=Math.round(sumB/matches.length);
    return s;
  }
  function renderStats(){
    const st=computeStats(); const ul=$('#statsList'); ul.innerHTML='';
    const items=[['Partite totali',String(st.total)],['Vittorie lato A',String(st.winsA)],['Vittorie lato B',String(st.winsB)],['Pareggi',String(st.draws)],['Punteggio medio A',String(st.avgA)],['Punteggio medio B',String(st.avgB)],['Top punteggio',st.topName?`${st.topName} (${st.topScore})`:'—']];
    items.forEach(([k,v])=>{ const li=document.createElement('li'); li.innerHTML=`<div>${k}</div><div><strong>${v}</strong></div>`; ul.appendChild(li); });
    const players=st.byPlayer; if(Object.keys(players).length){ const hr=document.createElement('li'); hr.innerHTML=`<div class="meta">Per giocatore</div><div></div>`; ul.appendChild(hr);
      Object.entries(players).forEach(([p,rec])=>{ const li=document.createElement('li'); li.innerHTML=`<div>${p}</div><div><strong>${rec.wins}</strong>/<span class="meta">${rec.played}</span> vittorie</div>`; ul.appendChild(li); });
    }
  }
  renderStats();

  // Rules (FAQ offline)
  const RULES = [
    {q:'Quanti mazzi si usano?', a:'Di norma 2 mazzi francesi da 54 carte (jolly inclusi), per un totale di 108 carte.'},
    {q:'Qual è il punteggio per vincere?', a:'Spesso si gioca a 2000 punti su più mani, ma il target può variare (1500/2500). Nelle Impostazioni puoi scegliere il target di default.'},
    {q:'Come funziona il pozzetto?', a:'Quando un giocatore finisce le carte in mano, prende il pozzetto corrispondente e continua a giocare. Alcune varianti richiedono di aver calato prima.'},
    {q:'Quando posso chiudere?', a:'Si chiude terminando le carte in mano. In molte tavolate è richiesto almeno un Burraco (puro o sporco) prima di chiudere; accordate la regola a inizio partita.'},
    {q:'Che differenza c’è tra Burraco puro e sporco?', a:'Il puro è senza jolly/pinelle; lo sporco include jolly/pinelle. Il valore varia per regolamento: comunemente +200 puro, +100 sporco.'},
    {q:'Ci sono penalità per le carte rimaste?', a:'Sì, molte varianti sottraggono i punti delle carte rimaste in mano a fine mano. Poiché le regole cambiano, in questa app inserisci direttamente i punti mano già “netti”.'},
    {q:'Quante persone possono giocare?', a:'Si gioca spesso in 4 (due coppie) ma anche in 2 è comune. L’app supporta entrambe.'},
    {q:'Come si calcolano i punti nella nostra app?', a:'Inserisci a ogni mano i punti totali guadagnati da ciascuna squadra. L’app li somma e chiude la partita al raggiungimento del target.'}
  ];
  function renderRules(filter=''){
    const ul=$('#rulesList'); ul.innerHTML='';
    RULES.filter(r=> (r.q+' '+r.a).toLowerCase().includes(filter.toLowerCase())).forEach(r=>{
      const li=document.createElement('li');
      li.innerHTML = `<div><strong>${r.q}</strong><div class="meta">${r.a}</div></div><div></div>`;
      ul.appendChild(li);
    });
    if(!ul.children.length){ ul.innerHTML='<li><span class="meta">Nessun risultato</span></li>'; }
  }
  renderRules();
  $('#searchRule')?.addEventListener('input', e => renderRules(e.target.value));
});
