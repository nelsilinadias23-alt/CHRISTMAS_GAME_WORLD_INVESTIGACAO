const $ = (selector) => document.querySelector(selector);
const home = $('#homeScreen');
const gameScreen = $('#gameScreen');
const area = $('#gameArea');
let current = '';
let score = 0;
let best = Number(localStorage.getItem('cgw-best') || 0);
let soundOn = false;
let timers = [];
let clockInterval = null;
let elapsed = 0;
let gameData = {};
let currentLevel = 1;

$('#bestScore').textContent = best;

function setScore(value) {
  score = value;
  $('#gameScore').textContent = String(value);
  if (value > best) {
    best = value;
    localStorage.setItem('cgw-best', String(best));
    $('#bestScore').textContent = String(best);
  }
}
function clearTimers() {
  timers.forEach(clearTimeout); timers = [];
  if (clockInterval) clearInterval(clockInterval);
  clockInterval = null;
}
function later(callback, delay) {
  const timer = setTimeout(() => { timers = timers.filter((item) => item !== timer); callback(); }, delay);
  timers.push(timer); return timer;
}
function status(message) { $('#gameStatus').textContent = message; }
function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2,'0')}:${String(seconds % 60).padStart(2,'0')}`; }
function startClock() {
  elapsed = 0; $('#gameTimer').textContent = '00:00';
  clockInterval = setInterval(() => { elapsed += 1; $('#gameTimer').textContent = formatTime(elapsed); }, 1000);
}
function tone(frequency = 520, duration = 0.09) {
  if (!soundOn) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const context = new AudioContext(); const oscillator = context.createOscillator(); const gain = context.createGain();
    oscillator.frequency.value = frequency; oscillator.type = 'sine';
    gain.gain.setValueAtTime(0.08, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + duration);
    oscillator.onended = () => context.close();
  } catch (_) {}
}
function showGame(id) {
  if (!['memory', 'mystery'].includes(id)) return;
  current = id; clearTimers(); gameData = {}; currentLevel = 1;
  home.classList.remove('active'); gameScreen.classList.add('active');
  $('#gameTitle').textContent = id === 'memory' ? 'CHRISTMAS MEMORY' : 'CHRISTMAS MYSTERY';
  $('#gameInstructions').textContent = id === 'memory' ? 'Escolhe um nível e encontra todos os pares antes de o tempo acabar.' : 'Escolhe um nível, analisa as pistas e resolve o mistério.';
  setScore(0); area.innerHTML = ''; status('Escolhe o nível para começar.');
  renderLevels();
}
function renderLevels() {
  area.innerHTML = `<div class="level-picker"><h3>ESCOLHE O NÍVEL</h3><p>Quanto maior o nível, maior o desafio!</p><div class="level-buttons"><button data-level="1">🎄 Nível 1 <small>Fácil</small></button><button data-level="2">⭐ Nível 2 <small>Médio</small></button><button data-level="3">💎 Nível 3 <small>Difícil</small></button></div></div>`;
  area.querySelectorAll('[data-level]').forEach(button => button.addEventListener('click', () => {
    currentLevel = Number(button.dataset.level); clearTimers(); gameData = {}; setScore(0); startClock();
    current === 'memory' ? memory() : mystery(); status(`Nível ${currentLevel} iniciado. Boa sorte!`);
  }));
}
function finishGame(message, bonus = 0) {
  clearTimers(); if (bonus) setScore(score + bonus);
  status(message);
  saveRanking();
  const result = document.createElement('div'); result.className = 'result';
  result.innerHTML = `${message}<br>Pontuação: <b>${score}</b> · Tempo: <b>${formatTime(elapsed)}</b>`;
  area.appendChild(result);
  const next = document.createElement('button'); next.className = 'primary-btn next-level';
  if (currentLevel < 3) { next.textContent = 'AVANÇAR PARA O NÍVEL ' + (currentLevel + 1) + ' →'; next.addEventListener('click', () => { currentLevel++; clearTimers(); gameData = {}; setScore(0); startClock(); current === 'memory' ? memory() : mystery(); status(`Nível ${currentLevel} iniciado.`); }); }
  else { next.textContent = 'VER RANKING'; next.addEventListener('click', () => showRanking()); }
  area.appendChild(next);
}
function memory() {
  const allSymbols = ['🎄','🎁','⭐','🦌','🔔','❄️','🧦','🍬'];
  const count = currentLevel === 1 ? 4 : currentLevel === 2 ? 6 : 8;
  const symbols = allSymbols.slice(0, count); const deck = [...symbols, ...symbols];
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  let firstCard = null, locked = false, matches = 0, attempts = 0;
  area.innerHTML = `<div class="level-label">NÍVEL ${currentLevel} · ${count} PARES</div><div class="memory-grid" id="memoryGrid"></div><p class="memory-info">Pares: <b id="pairs">0</b>/${count} · Tentativas: <b id="tries">0</b></p>`;
  deck.forEach((symbol,index) => {
    const card = document.createElement('button'); card.type='button'; card.className='memory-card'; card.textContent='?'; card.setAttribute('aria-label',`Carta ${index+1}, fechada`);
    card.addEventListener('click', () => {
      if (locked || card.classList.contains('revealed') || card.classList.contains('matched')) return;
      card.textContent=symbol; card.classList.add('revealed'); tone(560);
      if (!firstCard) { firstCard={element:card,symbol}; return; }
      attempts++; $('#tries').textContent=String(attempts);
      if (firstCard.symbol===symbol) {
        matches++; $('#pairs').textContent=String(matches); card.classList.add('matched'); firstCard.element.classList.add('matched');
        card.classList.remove('revealed'); firstCard.element.classList.remove('revealed'); firstCard=null;
        setScore(score+20); tone(820,.16); status('Boa! Encontraste um par.');
        if (matches===symbols.length) finishGame('Parabéns! Encontraste todos os pares.', Math.max(0,100-elapsed));
      } else {
        locked=true; const previous=firstCard.element; firstCard=null; status('Não foi um par. Tenta novamente!');
        later(()=>{[previous,card].forEach(item=>{item.textContent='?';item.classList.remove('revealed');});locked=false;},850);
      }
    });
    $('#memoryGrid').appendChild(card);
  });
}
function mystery() {
  const cases = [
    {
      title: 'O CRISTAL DE NATAL DESAPARECIDO',
      intro: 'Na noite de 24 de dezembro, durante a preparação da festa da vila, o famoso Cristal de Natal desapareceu da vitrina da mansão. O cristal estava lá às 18:00, quando a diretora da festa verificou a sala. Às 18:30, as luzes da mansão apagaram-se durante alguns minutos. Quando voltaram, a vitrina estava aberta e o cristal tinha desaparecido. A porta principal permaneceu fechada e não havia sinais de entrada forçada. Tu foste chamado para descobrir o que aconteceu.',
      evidence: [
        'A vitrina não estava partida. A fechadura foi aberta com uma chave própria.',
        'Foi encontrada uma pequena mancha de tinta azul no puxador da vitrina.',
        'O livro de registos mostra que apenas três pessoas tinham acesso à chave: o mordomo, a responsável pela decoração e o técnico de luzes.',
        'O técnico de luzes estava no quadro elétrico durante a falha, confirmado por duas testemunhas. A responsável pela decoração estava no salão, a preparar a árvore.',
        'O mordomo afirmou que não entrou na sala, mas as suas luvas tinham tinta azul fresca, igual à usada para pintar as etiquetas da vitrina.'
      ],
      questions: [
        {kind:'OBSERVAÇÃO',q:'A que horas foi confirmada a última presença do cristal?',options:['17:30','18:00','18:30','19:00'],a:1,why:'A diretora da festa verificou a sala às 18:00.'},
        {kind:'MATEMÁTICA',q:'Entre a verificação das 18:00 e a falha de luz das 18:30 passaram quantos minutos?',options:['15 minutos','20 minutos','30 minutos','45 minutos'],a:2,why:'18:30 − 18:00 = 30 minutos.'},
        {kind:'LÓGICA',q:'Quantas pessoas tinham acesso à chave da vitrina?',options:['Duas','Três','Quatro','Cinco'],a:1,why:'O registo identifica três pessoas com acesso.'},
        {kind:'ANÁLISE DE PISTAS',q:'Que pista indica que a vitrina foi aberta normalmente?',options:['A tinta azul','A falha de luz','A fechadura foi aberta com uma chave e o vidro não estava partido','A porta principal estava fechada'],a:2,why:'A fechadura foi aberta com a chave certa e a vitrina não foi partida.'},
        {kind:'DEDUÇÃO',q:'Quem fica afastado da suspeita pela confirmação das testemunhas?',options:['O mordomo','A responsável pela decoração','O técnico de luzes','Ninguém'],a:2,why:'O técnico estava junto ao quadro elétrico durante a falha, segundo duas testemunhas.'},
        {kind:'CONCLUSÃO',q:'Quem reúne as pistas mais fortes sobre o desaparecimento?',options:['O técnico de luzes','A responsável pela decoração','O mordomo','A diretora da festa'],a:2,why:'O mordomo tinha acesso à chave, negou ter entrado e tinha tinta azul fresca nas luvas.'}
      ]
    },
    {
      title: 'O MAPA RASGADO DA OFICINA',
      intro: 'Na manhã de 23 de dezembro, o mapa que indicava onde estavam guardados os presentes especiais desapareceu da oficina do Pai Natal. A oficina fechou às 16:00 para uma pausa e reabriu às 16:25. Nesse intervalo, alguém entrou e levou o mapa. A janela estava fechada por dentro e a porta não tinha sinais de arrombamento. No chão havia três pedaços de papel, um fio vermelho e marcas de farinha. Quatro pessoas estiveram perto da oficina nessa tarde. Tens de reconstruir os acontecimentos e descobrir quem levou o mapa.',
      evidence: [
        'O registo da porta indica entradas às 15:40, 15:55 e 16:12. A oficina esteve oficialmente fechada entre as 16:00 e as 16:25.',
        'A ajudante entrou às 15:40 e saiu às 15:50. O carteiro entrou às 15:55 e saiu às 16:05. A pasteleira entrou às 16:12 e saiu às 16:20.',
        'O responsável pelos brinquedos afirma que ficou no armazém durante toda a pausa. O registo do armazém confirma a sua presença às 16:10 e às 16:20.',
        'O fio vermelho é igual ao usado nos sacos de correio do carteiro. Porém, vários sacos estavam guardados no corredor, acessível a todos.',
        'As marcas de farinha começam no corredor e terminam junto à porta da oficina. A pasteleira tinha farinha nas mãos porque preparava bolachas.'
      ],
      questions: [
        {kind:'MATEMÁTICA',q:'Quanto tempo esteve a oficina oficialmente fechada?',options:['15 minutos','20 minutos','25 minutos','30 minutos'],a:2,why:'Das 16:00 às 16:25 são 25 minutos.'},
        {kind:'LEITURA DE REGISTOS',q:'Quem entrou na oficina durante o período de fecho?',options:['A ajudante','O carteiro','A pasteleira','O responsável pelos brinquedos'],a:2,why:'O registo mostra a entrada da pasteleira às 16:12.'},
        {kind:'MATEMÁTICA',q:'O carteiro entrou às 15:55 e saiu às 16:05. Quanto tempo permaneceu na oficina?',options:['5 minutos','10 minutos','15 minutos','20 minutos'],a:1,why:'De 15:55 a 16:05 passam 10 minutos.'},
        {kind:'LÓGICA',q:'Qual das pistas liga diretamente uma pessoa ao interior da oficina durante o período de fecho?',options:['O fio vermelho no corredor','A entrada da pasteleira às 16:12','A ajudante ter saído às 15:50','O responsável estar no armazém'],a:1,why:'A pasteleira entrou às 16:12, dentro do período em que a oficina estava fechada.'},
        {kind:'ANÁLISE',q:'Porque é que o fio vermelho não prova, por si só, que o carteiro levou o mapa?',options:['Porque o fio não era vermelho','Porque os sacos com esse fio estavam num corredor acessível a todos','Porque o carteiro não entrou na oficina','Porque o mapa não era de papel'],a:1,why:'O fio podia ter sido deixado por qualquer pessoa que passasse pelo corredor.'},
        {kind:'DEDUÇÃO',q:'Que pessoa é confirmada no armazém durante a pausa?',options:['A ajudante','O carteiro','A pasteleira','O responsável pelos brinquedos'],a:3,why:'O registo do armazém confirma a presença do responsável às 16:10 e às 16:20.'},
        {kind:'CONCLUSÃO',q:'Quem teve oportunidade confirmada de entrar durante o fecho e corresponde à pista da farinha?',options:['A ajudante','O carteiro','A pasteleira','O responsável pelos brinquedos'],a:2,why:'A pasteleira entrou às 16:12 e tinha farinha nas mãos; as marcas seguem até à porta.'}
      ]
    },
    {
      title: 'O CÓDIGO DA TORRE DO RELÓGIO',
      intro: 'Pouco antes da contagem decrescente para o Natal, o relógio da torre parou e a caixa com o mecanismo de reserva desapareceu. Sem essa peça, a torre não conseguirá tocar à meia-noite. A equipa encontrou um bilhete com uma sequência numérica, um horário escrito ao contrário e uma mensagem incompleta. A sala da torre só pode ser aberta com um código de quatro algarismos. Três técnicos e uma mensageira estiveram no edifício. Este caso exige atenção aos detalhes, cálculos e raciocínio lógico. Analisa o relatório antes de acusares alguém.',
      evidence: [
        'O relógio estava certo às 20:00. Às 20:36, o mecanismo parou. A ronda de segurança seguinte foi registada às 20:45.',
        'No bilhete aparece a sequência: 3, 6, 12, 24, __. O último número é uma pista para descobrir a primeira parte do código.',
        'Outro bilhete diz: “A diferença entre 20:45 e 20:15 indica o segundo algarismo, em dezenas de minutos”.',
        'A mensagem incompleta diz: “O código termina com o resultado de 9 × 7 menos 60”.',
        'A técnica Marta estava na sala de controlo, confirmada pelo registo eletrónico. O técnico Rui saiu do edifício às 20:10. A mensageira Lia entregou um envelope às 20:30 e assinou a receção.',
        'O técnico Tomás disse que não subiu à torre, mas o registo da chave mostra a sua entrada às 20:32. A caixa de ferramentas dele tinha uma pequena etiqueta igual à da caixa desaparecida.'
      ],
      questions: [
        {kind:'MATEMÁTICA · SEQUÊNCIAS',q:'Qual é o próximo número da sequência 3, 6, 12, 24, ...?',options:['27','36','48','52'],a:2,why:'Cada número é o dobro do anterior: 24 × 2 = 48.'},
        {kind:'MATEMÁTICA · TEMPO',q:'Quantos minutos passaram entre as 20:15 e as 20:45?',options:['20','25','30','35'],a:2,why:'20:45 − 20:15 = 30 minutos.'},
        {kind:'MATEMÁTICA · CÁLCULO',q:'Quanto é 9 × 7 − 60?',options:['2','3','4','7'],a:1,why:'9 × 7 = 63; 63 − 60 = 3.'},
        {kind:'RACIOCÍNIO',q:'Se a sequência duplica sempre, que operação deve ser usada para continuar?',options:['Somar 3','Subtrair 2','Multiplicar por 2','Dividir por 2'],a:2,why:'Cada termo é o dobro do anterior.'},
        {kind:'LEITURA DE HORÁRIOS',q:'A que horas foi registada a paragem do mecanismo?',options:['20:00','20:10','20:36','20:45'],a:2,why:'O relatório indica que o mecanismo parou às 20:36.'},
        {kind:'DEDUÇÃO',q:'Quem fica excluído por ter saído antes da paragem do relógio?',options:['Marta','Rui','Lia','Tomás'],a:1,why:'Rui saiu às 20:10, antes de o relógio parar às 20:36.'},
        {kind:'ANÁLISE DE PROVAS',q:'Qual é a prova mais direta de que Tomás esteve na torre?',options:['A sua declaração','O registo da chave às 20:32','A entrega do envelope','A ronda das 20:45'],a:1,why:'O registo da chave mostra a entrada de Tomás às 20:32.'},
        {kind:'CONCLUSÃO FINAL',q:'Quem é o principal suspeito, considerando o acesso à torre e a etiqueta encontrada?',options:['Marta','Rui','Lia','Tomás'],a:3,why:'Tomás negou ter subido, mas o registo prova a entrada e a caixa tinha uma etiqueta igual à da peça desaparecida.'}
      ]
    }
  ];
  const c = cases[currentLevel - 1];
  gameData.questionIndex = 0;
  gameData.correct = 0;
  area.innerHTML = `<div class="mystery-box"><div class="level-label">NÍVEL ${currentLevel} · DOSSIÊ DE INVESTIGAÇÃO</div><div class="mystery-gem">🕵️</div><h3>${c.title}</h3><div class="case-story"><b>RELATÓRIO DO CASO</b><p>${c.intro}</p></div><h3>PROVAS RECOLHIDAS</h3>${c.evidence.map((item,i)=>`<div class="clue"><b>PROVA ${i+1}</b><br>${item}</div>`).join('')}<div class="case-start"><p>O teu objetivo é responder a todas as perguntas. Existem desafios de matemática, lógica, leitura e dedução.</p><button class="primary-btn" id="startInvestigation">COMEÇAR INVESTIGAÇÃO →</button></div></div>`;
  $('#startInvestigation').addEventListener('click', renderMysteryQuestion);
  function renderMysteryQuestion() {
    const index = gameData.questionIndex;
    const q = c.questions[index];
    area.innerHTML = `<div class="mystery-box"><div class="level-label">NÍVEL ${currentLevel} · PERGUNTA ${index+1} DE ${c.questions.length}</div><div class="question-progress"><span style="width:${(index/c.questions.length)*100}%"></span></div><div class="question-kind">${q.kind}</div><h3>${q.q}</h3><div class="choice-list">${q.options.map((option,i)=>`<button type="button" data-option="${i}">${String.fromCharCode(65+i)}) ${option}</button>`).join('')}</div><p id="mysteryResult" class="result" aria-live="polite"></p><p class="muted">Respostas certas: ${gameData.correct} · Pontos nesta investigação: ${score}</p></div>`;
    const buttons = [...area.querySelectorAll('[data-option]')];
    buttons.forEach(button => button.addEventListener('click', () => {
      if (gameData.answered) return;
      const selected = Number(button.dataset.option);
      if (selected === q.a) {
        gameData.answered = true;
        gameData.correct++;
        setScore(score + 20);
        button.classList.add('correct-answer');
        buttons.forEach(b => b.disabled = true);
        $('#mysteryResult').textContent = `CORRETO! ${q.why}`;
        tone(820,.16);
        const next = document.createElement('button'); next.className='primary-btn';
        next.textContent = index === c.questions.length - 1 ? 'TERMINAR INVESTIGAÇÃO' : 'PRÓXIMA PERGUNTA →';
        next.addEventListener('click', () => {
          gameData.answered = false;
          gameData.questionIndex++;
          if (gameData.questionIndex >= c.questions.length) finishGame('Caso resolvido! Excelente trabalho, detetive!', Math.max(0, 100 - elapsed));
          else renderMysteryQuestion();
        });
        area.querySelector('.mystery-box').appendChild(next);
      } else {
        button.classList.add('wrong-answer');
        button.disabled = true;
        $('#mysteryResult').textContent = 'Resposta incorreta. Analisa novamente as provas e tenta outra opção.';
        tone(260,.12);
      }
    }));
  }
}
function saveRanking() {
  const board=JSON.parse(localStorage.getItem('cgw-ranking')||'[]');
  board.push({game:current==='memory'?'Memory':'Mystery',level:currentLevel,score,time:elapsed,date:new Date().toLocaleDateString('pt-PT')});
  board.sort((a,b)=>b.score-a.score||a.time-b.time); localStorage.setItem('cgw-ranking',JSON.stringify(board.slice(0,10)));
}
function showRanking() {
  clearTimers(); const board=JSON.parse(localStorage.getItem('cgw-ranking')||'[]');
  area.innerHTML=`<div class="ranking-box"><h3>🏆 RANKING DOS MELHORES</h3>${board.length?`<div class="ranking-list">${board.map((item,i)=>`<div class="ranking-row"><b>#${i+1}</b><span>${item.game} · Nível ${item.level}<small>${item.date} · ${formatTime(item.time)}</small></span><strong>${item.score} pts</strong></div>`).join('')}</div>`:'<p>Ainda não existem resultados. Joga para apareceres no ranking!</p>'}<button class="secondary-btn" id="backToGame">VOLTAR AO JOGO</button></div>`;
  $('#backToGame').addEventListener('click',renderLevels); status('Ranking guardado neste navegador.');
}
function returnHome(){clearTimers();gameData={};gameScreen.classList.remove('active');home.classList.add('active');setScore(0);}
document.querySelectorAll('[data-game]').forEach(button=>button.addEventListener('click',()=>showGame(button.dataset.game)));
$('#backBtn').addEventListener('click',returnHome);
$('#brandHome').addEventListener('click',event=>{event.preventDefault();returnHome();});
$('#exploreBtn').addEventListener('click',()=>document.querySelector('.section-heading').scrollIntoView({behavior:'smooth'}));
$('#restartBtn').addEventListener('click',()=>{clearTimers();gameData={};setScore(0);startClock();current==='memory'?memory():mystery();status('Jogo reiniciado. Boa sorte!');});
$('#soundToggle').addEventListener('click',()=>{soundOn=!soundOn;$('#soundToggle').textContent=soundOn?'🔊 Som':'🔇 Sem som';$('#soundToggle').setAttribute('aria-pressed',String(soundOn));status(soundOn?'Efeitos sonoros ativados.':'Efeitos sonoros desativados.');tone(660);});
$('#rankingBtn').addEventListener('click',showRanking);
