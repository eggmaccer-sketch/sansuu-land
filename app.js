/* わくわく さんすうランド - browser-only, private automatic save */
const STORAGE_KEY = 'wakuwaku-sansuu-v1';
const ITEMS = [
  { id:'star', icon:'⭐', name:'にこにこスター', rarity:'ふつう', weight:38 },
  { id:'apple', icon:'🍎', name:'あかりんご', rarity:'ふつう', weight:34 },
  { id:'pencil', icon:'✏️', name:'まほうのえんぴつ', rarity:'ふつう', weight:31 },
  { id:'frog', icon:'🐸', name:'ぴょんぴょんカエル', rarity:'レア', weight:18 },
  { id:'rainbow', icon:'🌈', name:'にじのかけら', rarity:'レア', weight:16 },
  { id:'rocket', icon:'🚀', name:'はやぶさロケット', rarity:'レア', weight:14 },
  { id:'crown', icon:'👑', name:'おうさまかんむり', rarity:'すごい', weight:7 },
  { id:'unicorn', icon:'🦄', name:'にじいろユニコーン', rarity:'すごい', weight:5 },
  { id:'gem', icon:'💎', name:'ひみつのほうせき', rarity:'すごい', weight:4 },
  { id:'dragon', icon:'🐲', name:'ちいさなドラゴン', rarity:'きせき', weight:2 },
  { id:'planet', icon:'🪐', name:'きらめくわくせい', rarity:'きせき', weight:2 },
  { id:'trophy', icon:'🏆', name:'さんすうチャンピオン', rarity:'きせき', weight:1 }
];

const defaultData = { points:0, totalSolved:0, bestStreak:0, items:[], rankings:[], playerName:'', soundOn:true };
let data = loadData();
let game = null;
let timerId = null;
let toastId = null;
let audioContext = null;
let bgmTimer = null;
let bgmStep = 0;
const $ = (id) => document.getElementById(id);

function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; }
  catch { return { ...defaultData }; }
}
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); refreshChrome(); }
function refreshChrome() {
  $('pointValue').textContent = data.points;
  $('gachaPoints').textContent = data.points;
  $('homeStreak').textContent = data.bestStreak;
  $('homeSolved').textContent = data.totalSolved;
  $('homeItems').textContent = data.items.length;
  $('welcomeMessage').innerHTML = data.playerName ? `${escapeHtml(data.playerName)}さん、もんだいを といて、<br />たからものを あつめよう！` : 'もんだいを といて、<br />たからものを あつめよう！';
  $('soundToggle').textContent = data.soundOn ? '🔊' : '🔇';
  $('soundToggle').setAttribute('aria-label', data.soundOn ? '音をオフにする' : '音をオンにする');
}
function escapeHtml(value) { const box = document.createElement('span'); box.textContent = value; return box.innerHTML; }
function showToast(message) { clearTimeout(toastId); const toast=$('toast'); toast.textContent=message; toast.classList.add('show'); toastId=setTimeout(()=>toast.classList.remove('show'),2300); }

// 外部ファイルを使わない、やさしいゲームサウンド。
function getAudioContext() {
  if (!data.soundOn) return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioContext) audioContext = new AudioContextClass();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  return audioContext;
}
function playTone(frequency, duration, volume=.06, type='sine', delay=0) {
  const context = getAudioContext();
  if (!context) return;
  const startAt = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + .015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + .03);
}
function startBgm() {
  if (bgmTimer || !data.soundOn) return;
  getAudioContext();
  const notes = [523.25,659.25,783.99,659.25,587.33,698.46,783.99,698.46];
  const playNext = () => { if (data.soundOn) { playTone(notes[bgmStep % notes.length], .28, .025, 'triangle'); bgmStep++; } };
  playNext();
  bgmTimer = setInterval(playNext, 360);
}
function stopBgm() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }
function playCorrectSound() {
  playTone(659.25, .16, .09, 'sine');
  playTone(783.99, .22, .10, 'sine', .11);
  playTone(1046.5, .35, .07, 'triangle', .22);
}
function playWrongSound() { playTone(180, .14, .07, 'square'); }
function clearWrongAnswer(input, wrongValue) {
  setTimeout(() => {
    // 消去までに別の入力をしていたら、その新しい入力を優先する。
    if (!game || input.disabled || input.value !== wrongValue) return;
    input.value = '';
    input.classList.remove('wrong');
    $('answerMessage').textContent = 'もういちど やってみよう！';
    $('answerMessage').classList.remove('near');
    input.focus();
  }, 520);
}
function celebrate() {
  const layer = $('celebrationLayer');
  const colors = ['#ff7395','#ffd45a','#76d7ff','#72d9b8','#9c83ef'];
  layer.innerHTML = '';
  for (let index=0; index<20; index++) {
    const piece = document.createElement('i');
    piece.style.setProperty('--x', `${random(5,95)}vw`);
    piece.style.setProperty('--delay', `${index * 18}ms`);
    piece.style.setProperty('--turn', `${random(-300,300)}deg`);
    piece.style.backgroundColor = colors[index % colors.length];
    layer.appendChild(piece);
  }
  layer.classList.remove('show');
  void layer.offsetWidth;
  layer.classList.add('show');
  $('equation').classList.add('equation-pop');
  setTimeout(() => { layer.classList.remove('show'); $('equation').classList.remove('equation-pop'); }, 950);
}

function go(screen) {
  if (screen !== 'play') stopTimer();
  document.querySelectorAll('.screen').forEach(el=>el.classList.toggle('active',el.id===screen));
  document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.nav===screen || (screen==='result' && el.dataset.nav==='home')));
  if (screen==='gacha') renderCollection();
  if (screen==='ranking') renderRanking();
  window.scrollTo({top:0,behavior:'smooth'});
}
document.addEventListener('click', (event) => { const button=event.target.closest('[data-nav]'); if (button) go(button.dataset.nav); });

function selected(name) { return document.querySelector(`input[name="${name}"]:checked`).value; }
function startGame() {
  const player = $('playerName').value.trim().replace(/\s+/g,' ').slice(0,8);
  data.playerName = player || 'おともだち'; saveData();
  const seconds = Number(selected('time'));
  game = { difficulty:selected('difficulty'), carry:selected('carry'), target:selected('count'), timeLimit:seconds, timeLeft:seconds, number:0, correct:0, streak:0, roundPoints:0, gotItems:[], question:null, startedAt:Date.now() };
  startBgm();
  go('play'); nextQuestion();
  if (seconds) { updateTimer(); timerId=setInterval(()=>{ game.timeLeft--; updateTimer(); if(game.timeLeft<=0) endGame(true); },1000); }
}
function stopTimer(){ if(timerId){clearInterval(timerId);timerId=null;} }
function updateTimer(){ const m=Math.floor(game.timeLeft/60),s=game.timeLeft%60; $('timer').textContent=`⏱ ${m}:${String(s).padStart(2,'0')}`; $('timer').classList.toggle('hidden',!game.timeLimit); }
function nextQuestion() {
  if (!game) return;
  game.question = generateQuestion(); game.number++;
  const total=game.target==='endless' ? '∞' : game.target;
  $('questionProgress').textContent=`${game.number} / ${total}`;
  $('roundPoints').textContent=game.roundPoints;
  $('gameStreak').textContent=game.streak;
  $('equation').textContent=`${game.question.a} ＋ ${game.question.b}`;
  $('levelBadge').textContent=game.question.badge;
  game.lastWrongAnswer = '';
  const input=$('answerInput'); input.value=''; input.classList.remove('correct','wrong'); $('answerMessage').textContent='あっていたら すぐ つぎへ すすむよ！'; $('answerMessage').classList.remove('near');
  setTimeout(()=>input.focus(),80);
}
function random(min,max){return Math.floor(Math.random()*(max-min+1))+min;}
function hasCarry(a,b) { const au=String(a).padStart(2,'0'), bu=String(b).padStart(2,'0'); return Number(au[1])+Number(bu[1])>=10 || Number(au[0])+Number(bu[0])>=10; }
function getDifficulty() {
  if (game.difficulty !== 'progress') return game.difficulty;
  if (game.number < 5) return 'one-one';
  if (game.number < 10) return 'one-one-carry';
  if (game.number < 16) return 'one-two';
  return 'two-two';
}
function generateQuestion(){
  const type=getDifficulty(); let a,b,tries=0;
  // 「おまかせ」は、最初の5問だけ繰り上がりなし。できるようになったら繰り上がりへ進む。
  const forceCarry = type==='one-one-carry' ? 'yes' : (game.difficulty==='progress' && game.carry==='any' && type==='one-one' ? 'none' : game.carry);
  do {
    if(type==='one-one' || type==='one-one-carry'){a=random(1,9);b=random(1,9);}
    else if(type==='one-two'){a=random(1,9);b=random(10,89);}
    else {a=random(10,79);b=random(10,79);}
    tries++;
  } while (tries<120 && ((forceCarry==='yes'&&!hasCarry(a,b)) || (forceCarry==='none'&&hasCarry(a,b))));
  const badge = type==='one-one' ? 'はじめの けいさん' : type==='one-one-carry' ? 'くり上がりに チャレンジ！' : type==='one-two' ? '一けた と 二けた' : '二けた と 二けた';
  return {a,b,answer:a+b,badge};
}

$('answerInput').addEventListener('input', function(){
  if(!game) return;
  this.value=this.value.replace(/[^0-9]/g,'');
  const typed=Number(this.value);
  if(this.value && typed===game.question.answer){
    this.disabled=true; this.classList.remove('wrong'); this.classList.add('correct'); $('answerMessage').textContent='せいかい！ すごい！ 🎉';
    onCorrect();
  } else if(this.value.length>=String(game.question.answer).length){
    $('answerMessage').textContent='おしい！ ゆっくり みなおしてみよう'; $('answerMessage').classList.add('near'); this.classList.add('wrong');
    if (game.lastWrongAnswer !== this.value) {
      game.lastWrongAnswer = this.value;
      playWrongSound();
      this.closest('.answer-box').classList.add('shake');
      setTimeout(() => this.closest('.answer-box').classList.remove('shake'), 380);
      clearWrongAnswer(this, this.value);
    }
  } else { game.lastWrongAnswer=''; this.classList.remove('wrong'); $('answerMessage').textContent='あっていたら すぐ つぎへ すすむよ！'; $('answerMessage').classList.remove('near'); }
});
function onCorrect(){
  game.correct++; game.streak++;
  playCorrectSound(); celebrate();
  const gained=10 + Math.min(10,Math.floor(game.streak/3)*2); game.roundPoints+=gained;
  // 正解ごとにポイントも記録するので、途中で閉じても獲得分は失われない。
  data.points+=gained; data.totalSolved++; data.bestStreak=Math.max(data.bestStreak,game.streak);
  let gift='';
  if (game.correct % 5===0 || Math.random()<.12) { const item=pickItem(); game.gotItems.push(item); data.items.push(item.id); gift=` ${item.icon} ${item.name}も ゲット！`; }
  saveData();
  setTimeout(()=>{
    if(!game) return;
    $('answerInput').disabled=false;
    if(game.target!=='endless' && game.correct>=Number(game.target)) endGame(false);
    else { if(gift) showToast(`アイテムゲット！${gift}`); nextQuestion(); }
  },700);
}
function pickItem(){const pool=ITEMS.flatMap(item=>Array(item.weight).fill(item));return pool[random(0,pool.length-1)];}
function endGame(outOfTime){
  if(!game) return; stopTimer(); stopBgm();
  const elapsed=Math.max(1,Math.round((Date.now()-game.startedAt)/1000));
  if(game.correct>0) { data.rankings.push({name:data.playerName||'おともだち',points:game.roundPoints,correct:game.correct,at:Date.now(),elapsed}); data.rankings.sort((a,b)=>b.points-a.points||b.correct-a.correct||a.elapsed-b.elapsed); data.rankings=data.rankings.slice(0,20); }
  saveData();
  $('earnedPoints').textContent=game.roundPoints;
  $('resultSummary').textContent=outOfTime ? `じかんになったよ。${game.correct}もん せいかい！` : `${game.correct}もん ぜんぶ せいかい！`;
  $('resultMedal').textContent=game.correct>=10?'🏆':game.correct>=5?'🌟':'👏';
  const gifts=game.gotItems.map(i=>`${i.icon} ${i.name}`).join('　');
  $('earnedItem').textContent=gifts ? `みつけたよ！ ${gifts}` : '';
  $('earnedItem').classList.toggle('hidden',!gifts);
  game=null; go('result');
}
$('startButton').addEventListener('click',startGame);
$('quitGame').addEventListener('click',()=>{ if(game && confirm('いまの ゲームを やめる？\nポイントは もう ほぞんされているよ。')) {game=null;stopBgm();go('home');} });
$('soundToggle').addEventListener('click',()=>{
  data.soundOn = !data.soundOn;
  if (!data.soundOn) stopBgm();
  else if (game) startBgm();
  saveData();
  showToast(data.soundOn ? '🔊 おとを オンにしたよ！' : '🔇 おとを オフにしたよ');
});

function renderCollection(){
  const owned=new Set(data.items); $('collectionCount').textContent=`${owned.size} / ${ITEMS.length}`;
  $('collectionGrid').innerHTML=ITEMS.map(item=>`<div class="collectible ${owned.has(item.id)?'':'locked'}" title="${owned.has(item.id)?item.name:'まだ ひみつ'}"><span>${owned.has(item.id)?item.icon:'❔'}</span><small class="rarity">${owned.has(item.id)?item.rarity:'？？？'}</small></div>`).join('');
  $('gachaButton').disabled=data.points<100; $('gachaButton').style.opacity=data.points<100?'.5':'1';
}
$('gachaButton').addEventListener('click',()=>{
  if(data.points<100){showToast('ポイントが たりないよ。もんだいを とこう！');return;}
  data.points-=100; saveData(); const button=$('gachaButton'), display=$('gachaDisplay'); button.disabled=true; display.classList.add('spinning'); $('gachaText').textContent='くるくる くるくる…';
  setTimeout(()=>{const item=pickItem();data.items.push(item.id);saveData();display.classList.remove('spinning');display.textContent=item.icon;$('gachaText').textContent=`${item.rarity}！「${item.name}」を ゲット！`;button.disabled=false;renderCollection();showToast(`やったー！ ${item.name} をゲット！`);},900);
});
function renderRanking(){
  const list=$('rankingList');
  if(!data.rankings.length){list.innerHTML='<div class="empty-ranking">まだ きろくが ないよ。<br />あそんで ランキングに のろう！</div>';return;}
  list.innerHTML=data.rankings.slice(0,10).map((r,index)=>{const date=new Date(r.at);return `<div class="rank-row"><span class="rank-number">${index+1}</span><div><div class="rank-name">${escapeHtml(r.name)}</div><div class="rank-detail">${r.correct}もん せいかい ・ ${date.getMonth()+1}/${date.getDate()}</div></div><span class="rank-points">⭐${r.points}</span></div>`}).join('');
}

refreshChrome(); renderCollection();
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

