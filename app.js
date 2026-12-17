(() => {
  'use strict';

  const DEFAULT_DECISION_SECONDS = 10;
  const DEFAULT_DURATION = 30;
  const DEFAULT_LANG = 'en';
  const MIN_PLAYERS = 3;
  const MAX_PLAYERS = 6;

  const TRANSLATIONS = {
    en: {
      settingsAria: 'Settings',
      playersTitle: 'Players',
      playersSubtitle: 'Enter 3 to 6 player names',
      playerPlaceholder: 'Player {n}',
      btnAddPlayer: '+ Add player',
      btnStartGame: 'Start game',
      readyText: 'Are you ready?',
      readyInfo: 'You have {s}s to accept or decline<br>the drawn topic.',
      btnReady: "Yes, I'm ready!",
      pauseBadge: '⏸ Paused',
      pauseOverlay: '⏸ Paused<br><small>Tap to resume</small>',
      decisionAria: 'Countdown before start',
      pauseHint: 'Tap the middle of the screen to pause and resume the timer.',
      btnDecline: 'Decline',
      btnAccept: 'Accept',
      btnResetRound: 'End round early',
      endText: 'Round over!',
      btnNextPlayer: 'Next player ▶',
      prevTopicAria: 'Previous topic',
      nextTopicAria: 'Next topic',
      settingsTitle: 'Settings',
      labelLanguage: 'Language',
      labelDuration: 'Round duration',
      labelDecisionTime: 'Decision time',
      durationUnit: 'seconds',
      labelMode: 'Display mode',
      modeMobile: 'Mobile (group game)',
      modePresentation: 'Presentation (whiteboard)',
      labelSound: 'Sound effects',
      soundOn: 'On',
      soundOff: 'Off (Muted)',
      btnReshuffle: 'Reshuffle all topics',
      btnClose: 'Close'
    },
    fr: {
      settingsAria: 'Paramètres',
      playersTitle: 'Joueurs',
      playersSubtitle: 'Entrez 3 à 6 noms de joueurs',
      playerPlaceholder: 'Joueur {n}',
      btnAddPlayer: '+ Ajouter un joueur',
      btnStartGame: 'Commencer',
      readyText: 'Es-tu prêt ?',
      readyInfo: 'Tu disposes de {s}s pour accepter ou refuser le sujet tiré au sort.',
      btnReady: 'Oui, je suis prêt !',
      pauseBadge: '⏸ En pause',
      pauseOverlay: '⏸ En pause<br><small>Appuyez pour reprendre</small>',
      decisionAria: 'Compte à rebours avant le début',
      pauseHint: "Appuyez au milieu de l'écran pour mettre en pause et relancer le timer.",
      btnDecline: 'Refuser',
      btnAccept: 'Accepter',
      btnResetRound: 'Terminer la manche',
      endText: 'Manche terminée !',
      btnNextPlayer: 'Joueur suivant ▶',
      prevTopicAria: 'Sujet précédent',
      nextTopicAria: 'Sujet suivant',
      settingsTitle: 'Paramètres',
      labelLanguage: 'Langue',
      labelDuration: 'Durée de la manche',
      labelDecisionTime: 'Temps de décision',
      durationUnit: 'secondes',
      labelMode: "Mode d'affichage",
      modeMobile: 'Mobile (jeu en groupe)',
      modePresentation: 'Présentation (tableau blanc)',
      labelSound: 'Effets sonores',
      soundOn: 'Activés',
      soundOff: 'Désactivés (Muet)',
      btnReshuffle: 'Remélanger les sujets',
      btnClose: 'Fermer'
    }
  };

  const state = {
    topics: [],
    index: 0,
    players: [],       // [{ name: 'Player 1', score: 0 }, ...]
    duration: DEFAULT_DURATION,
    decisionTime: DEFAULT_DECISION_SECONDS,
    mode: 'mobile',
    lang: DEFAULT_LANG,
    sound: true,
    skipUsed: false,
    presIndex: -1,
    timerId: null,
    hiddenTimeoutId: null,
    remaining: 0,
    lastTickSecond: null,
    endTime: 0,
    paused: false,
    phase: 'players'   // players | ready | decision | running | end
  };

  const $ = id => document.getElementById(id);
  const el = {
    app: $('app'),
    screens: {
      players: $('screen-players'),
      ready: $('screen-ready'),
      game: $('screen-game'),
      end: $('screen-end'),
      presentation: $('screen-presentation')
    },
    playersTitle: $('players-title'),
    playersSubtitle: $('players-subtitle'),
    playersList: $('players-list'),
    btnAddPlayer: $('btn-add-player'),
    btnStartGame: $('btn-start-game'),
    readyText: $('ready-text'),
    readyInfo: $('ready-info'),
    topic: $('topic'),
    pauseBadge: $('pause-badge'),
    pauseOverlay: $('pause-overlay'),
    pauseOverlayText: $('pause-overlay-text'),
    pauseHint: $('pause-hint'),
    presTopic: $('pres-topic'),
    presCounter: $('pres-counter'),
    timerWrapper: $('timer-wrapper'),
    timer: $('timer-display'),
    timerBar: $('timer-bar'),
    decision: $('decision-display'),
    decisionBar: $('decision-bar'),
    gameActions: $('game-actions'),
    btnReady: $('btn-ready'),
    btnSkip: $('btn-skip'),
    btnStartNow: $('btn-start-now'),
    btnResetRound: $('btn-reset-round'),
    endText: $('end-text'),
    scoreboard: $('scoreboard'),
    btnNextPlayer: $('btn-next-player'),
    btnPrev: $('btn-prev'),
    btnNext: $('btn-next'),
    btnSettings: $('btn-settings'),
    btnCloseSettings: $('btn-close-settings'),
    btnCloseX: $('btn-close-x'),
    btnReshuffle: $('btn-reshuffle'),
    overlay: $('settings-overlay'),
    settingsTitle: $('settings-title'),
    labelLanguage: $('label-language'),
    labelDuration: $('label-duration'),
    labelDecisionTime: $('label-decision-time'),
    labelMode: $('label-mode'),
    labelSound: $('label-sound'),
    selLanguage: $('select-language'),
    selDuration: $('select-duration'),
    selDecisionTime: $('select-decision-time'),
    selMode: $('select-mode'),
    selSound: $('select-sound')
  };

  function t(key) {
    return (TRANSLATIONS[state.lang] || TRANSLATIONS[DEFAULT_LANG])[key];
  }

  function applyLanguage(lang) {
    state.lang = TRANSLATIONS[lang] ? lang : DEFAULT_LANG;
    document.documentElement.lang = state.lang;

    el.btnSettings.setAttribute('aria-label', t('settingsAria'));
    el.playersTitle.textContent = t('playersTitle');
    el.playersSubtitle.textContent = t('playersSubtitle');
    el.btnAddPlayer.textContent = t('btnAddPlayer');
    el.btnStartGame.textContent = t('btnStartGame');
    el.readyText.textContent = t('readyText');
    el.readyInfo.innerHTML = t('readyInfo').replace('{s}', state.decisionTime);
    el.btnReady.textContent = t('btnReady');
    el.pauseBadge.textContent = t('pauseBadge');
    el.pauseOverlayText.innerHTML = t('pauseOverlay');
    el.decision.setAttribute('aria-label', t('decisionAria'));
    el.pauseHint.textContent = t('pauseHint');
    el.btnSkip.textContent = t('btnDecline');
    el.btnStartNow.textContent = t('btnAccept');
    el.btnResetRound.textContent = t('btnResetRound');
    el.endText.textContent = t('endText');
    el.btnNextPlayer.textContent = t('btnNextPlayer');
    el.btnPrev.setAttribute('aria-label', t('prevTopicAria'));
    el.btnNext.setAttribute('aria-label', t('nextTopicAria'));

    el.settingsTitle.textContent = t('settingsTitle');
    el.labelLanguage.textContent = t('labelLanguage');
    el.labelDuration.textContent = t('labelDuration');
    el.labelDecisionTime.textContent = t('labelDecisionTime');
    el.labelMode.textContent = t('labelMode');
    el.labelSound.textContent = t('labelSound');
    el.btnReshuffle.textContent = t('btnReshuffle');
    el.btnCloseSettings.textContent = t('btnClose');

    Array.from(el.selDuration.options).forEach(opt => {
      opt.textContent = `${opt.value} ${t('durationUnit')}`;
    });
    Array.from(el.selDecisionTime.options).forEach(opt => {
      opt.textContent = `${opt.value} ${t('durationUnit')}`;
    });
    el.selMode.querySelector('option[value="mobile"]').textContent = t('modeMobile');
    el.selMode.querySelector('option[value="presentation"]').textContent = t('modePresentation');
    el.selSound.querySelector('option[value="on"]').textContent = t('soundOn');
    el.selSound.querySelector('option[value="off"]').textContent = t('soundOff');

    if (state.phase === 'players') renderPlayerInputs();
    if (state.mode === 'presentation' && state.presIndex < 0) renderPresentation();
  }

  // --- Audio cues (Web Audio API) ---
  let audioCtx = null;

  function playTone(freq, durationMs, type = 'sine', gainVal = 0.15) {
    if (!state.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationMs / 1000);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playTick() {
    playTone(880, 60, 'sine', 0.1);
  }

  function playBuzzer() {
    playTone(220, 350, 'sawtooth', 0.2);
    setTimeout(() => playTone(165, 400, 'sawtooth', 0.2), 180);
  }

  // --- Screen Wake Lock ---
  let wakeLock = null;

  async function requestWakeLock() {
    if (!('wakeLock' in navigator) || wakeLock !== null) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (err) {}
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      requestWakeLock();
      if (state.phase === 'running' && !state.paused) {
        updateRemainingFromClock();
      }
    }
  });

  // --- Topics & persistence ---
  function shuffle(array) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function saveTopicsState() {
    try {
      localStorage.setItem('jam-topics', JSON.stringify(state.topics));
      localStorage.setItem('jam-topic-index', String(state.index));
    } catch (e) {}
  }

  async function loadTopics(forceReshuffle = false) {
    if (!forceReshuffle) {
      try {
        const savedTopics = JSON.parse(localStorage.getItem('jam-topics') || 'null');
        const savedIndex = parseInt(localStorage.getItem('jam-topic-index'), 10);
        if (Array.isArray(savedTopics) && savedTopics.length > 0) {
          state.topics = savedTopics;
          state.index = Number.isFinite(savedIndex) ? savedIndex % savedTopics.length : 0;
          return;
        }
      } catch (e) {}
    }

    try {
      const res = await fetch('topics.txt', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      const list = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (list.length === 0) throw new Error('Empty file');
      state.topics = shuffle(list);
    } catch (err) {
      state.topics = shuffle(['My family', 'Football', 'Pizza', 'Summer holidays']);
    }
    state.index = 0;
    saveTopicsState();
  }

  function currentTopic() {
    return state.topics[state.index % state.topics.length];
  }

  function nextTopic() {
    state.index = (state.index + 1) % state.topics.length;
    saveTopicsState();
  }

  // --- Automatic text sizing ---
  const FIT_SAFETY_X = 4;
  const FIT_SCALE = 0.95;
  const FIT_MAX_PX = 280;
  const FIT_MIN_PX = 12;

  function fitText(container) {
    const span = container.firstElementChild;
    if (!span) return;

    const cs = getComputedStyle(container);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const maxW = container.clientWidth - padX - FIT_SAFETY_X;
    const maxH = container.clientHeight - padY;
    if (maxW <= 0 || maxH <= 0) return;

    span.style.width = maxW + 'px';

    const fits = size => {
      container.style.fontSize = size + 'px';
      return span.scrollWidth <= span.clientWidth + 1 && span.offsetHeight <= maxH;
    };

    let min = FIT_MIN_PX;
    let max = Math.min(maxH, FIT_MAX_PX);
    while (min < max) {
      const mid = Math.ceil((min + max) / 2);
      if (fits(mid)) min = mid;
      else max = mid - 1;
    }

    const finalSize = Math.max(FIT_MIN_PX, Math.floor(min * FIT_SCALE));
    container.style.fontSize = finalSize + 'px';
  }

  function setTopicText(container, text) {
    container.firstElementChild.textContent = text;
    requestAnimationFrame(() => fitText(container));
  }

  function refit() {
    if (el.screens.game.classList.contains('active')) fitText(el.topic);
    if (el.screens.presentation.classList.contains('active')) fitText(el.presTopic);
  }

  function showScreen(name) {
    Object.values(el.screens).forEach(s => s.classList.remove('active'));
    el.screens[name].classList.add('active');
    requestAnimationFrame(refit);
  }

  function stopTimer() {
    clearInterval(state.timerId);
    clearTimeout(state.hiddenTimeoutId);
    state.timerId = null;
    state.hiddenTimeoutId = null;
  }

  // --- Players setup ---
  let playerNamesDraft = ['Player 1', 'Player 2', 'Player 3'];

  function renderPlayerInputs() {
    el.playersList.innerHTML = '';
    playerNamesDraft.forEach((name, idx) => {
      const row = document.createElement('div');
      row.className = 'player-row';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'player-input';
      input.value = name;
      input.placeholder = t('playerPlaceholder').replace('{n}', idx + 1);
      input.maxLength = 24;
      input.addEventListener('input', e => {
        playerNamesDraft[idx] = e.target.value;
      });
      row.appendChild(input);

      if (playerNamesDraft.length > MIN_PLAYERS) {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn-remove-player';
        rm.textContent = '×';
        rm.addEventListener('click', () => {
          playerNamesDraft.splice(idx, 1);
          renderPlayerInputs();
        });
        row.appendChild(rm);
      }

      el.playersList.appendChild(row);
    });

    el.btnAddPlayer.disabled = playerNamesDraft.length >= MAX_PLAYERS;
    el.btnAddPlayer.classList.toggle('hidden', playerNamesDraft.length >= MAX_PLAYERS);
  }

  function startGameWithPlayers() {
    state.players = playerNamesDraft.map((name, idx) => ({
      name: name.trim() || t('playerPlaceholder').replace('{n}', idx + 1),
      score: 0
    }));
    resetToReady();
  }

  // --- Scoreboard ---
  function renderScoreboard() {
    el.scoreboard.innerHTML = '';
    state.players.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'score-row';

      const nameEl = document.createElement('span');
      nameEl.className = 'score-name';
      nameEl.textContent = p.name;

      const scoreEl = document.createElement('span');
      scoreEl.className = 'score-val';
      scoreEl.textContent = p.score;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-plus-one';
      btn.textContent = '+1';
      btn.addEventListener('click', () => {
        state.players[idx].score += 1;
        scoreEl.textContent = state.players[idx].score;
      });

      row.append(nameEl, scoreEl, btn);
      el.scoreboard.appendChild(row);
    });
  }

  // --- Mobile mode: round flow ---
  function resetToReady() {
    stopTimer();
    state.phase = 'ready';
    state.skipUsed = false;
    state.paused = false;
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseOverlay.classList.add('hidden');
    el.pauseHint.classList.add('hidden');
    el.btnResetRound.classList.add('hidden');
    el.readyText.textContent = t('readyText');
    showScreen('ready');
  }

  function startRound() {
    requestWakeLock();
    state.skipUsed = false;
    showTopicAndDecision();
  }

  function showTopicAndDecision() {
    stopTimer();
    state.phase = 'decision';

    el.timerWrapper.classList.add('hidden');
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseOverlay.classList.add('hidden');
    el.pauseHint.classList.add('hidden');

    el.gameActions.classList.remove('hidden');
    el.btnResetRound.classList.remove('hidden');
    el.btnSkip.disabled = state.skipUsed;
    el.btnSkip.textContent = t('btnDecline');
    el.btnStartNow.textContent = t('btnAccept');

    el.decision.classList.remove('hidden');
    el.decisionBar.style.animationDuration = state.decisionTime + 's';
    el.decisionBar.classList.remove('running');
    void el.decisionBar.offsetWidth;
    el.decisionBar.classList.add('running');

    showScreen('game');
    setTopicText(el.topic, currentTopic());

    state.hiddenTimeoutId = setTimeout(startTimer, state.decisionTime * 1000);
  }

  function skipTopic() {
    if (state.phase !== 'decision' || state.skipUsed) return;
    state.skipUsed = true;
    nextTopic();
    showTopicAndDecision();
  }

  function updateRemainingFromClock() {
    state.remaining = Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));
    if (state.remaining <= 5 && state.remaining > 0 && state.lastTickSecond !== state.remaining) {
      state.lastTickSecond = state.remaining;
      playTick();
    }
    renderTimer();
    if (state.remaining <= 0) endRound();
  }

  function startTimer() {
    stopTimer();
    state.phase = 'running';
    state.paused = false;
    state.remaining = state.duration;
    state.lastTickSecond = null;
    state.endTime = Date.now() + state.duration * 1000;

    el.decision.classList.add('hidden');
    el.decisionBar.classList.remove('running');
    el.gameActions.classList.add('hidden');
    el.topic.classList.add('clickable');
    el.topic.classList.remove('paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseOverlay.classList.add('hidden');
    el.pauseHint.classList.remove('hidden');
    el.btnResetRound.classList.remove('hidden');
    el.timerWrapper.classList.remove('hidden');
    renderTimer();
    requestAnimationFrame(refit);

    state.timerId = setInterval(() => {
      if (state.paused) return;
      updateRemainingFromClock();
    }, 200);
  }

  function renderTimer() {
    const rem = Math.max(state.remaining, 0);
    el.timer.textContent = rem;
    const isDanger = rem <= 10;
    el.timer.classList.toggle('danger', isDanger);
    el.timerBar.classList.toggle('danger', isDanger);
    const ratio = state.duration > 0 ? rem / state.duration : 0;
    el.timerBar.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  }

  function togglePause() {
    if (state.phase !== 'running') return;
    state.paused = !state.paused;
    if (state.paused) {
      state.remaining = Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));
    } else {
      state.endTime = Date.now() + state.remaining * 1000;
    }
    el.topic.classList.toggle('paused', state.paused);
    el.pauseBadge.classList.toggle('hidden', !state.paused);
    el.pauseOverlay.classList.toggle('hidden', !state.paused);
    requestAnimationFrame(refit);
  }

  function endRound() {
    stopTimer();
    state.phase = 'end';
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseOverlay.classList.add('hidden');
    el.pauseHint.classList.add('hidden');
    el.btnResetRound.classList.add('hidden');
    nextTopic();
    playBuzzer();
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    renderScoreboard();
    showScreen('end');
  }

  // --- Presentation mode ---
  function renderPresentation() {
    setTopicText(
      el.presTopic,
      state.presIndex < 0 ? t('readyText') : state.topics[state.presIndex]
    );
    el.presCounter.textContent = state.presIndex < 0
      ? ''
      : `${state.presIndex + 1} / ${state.topics.length}`;
  }

  function presNext() {
    state.presIndex = (state.presIndex + 1) % state.topics.length;
    renderPresentation();
  }

  function presPrev() {
    if (state.presIndex <= 0) state.presIndex = -1;
    else state.presIndex--;
    renderPresentation();
  }

  // --- Mode switching ---
  function applyMode(mode) {
    state.mode = mode;
    stopTimer();
    el.app.classList.toggle('mode-presentation', mode === 'presentation');
    el.app.classList.toggle('mode-mobile', mode === 'mobile');

    if (mode === 'presentation') {
      state.presIndex = -1;
      showScreen('presentation');
      renderPresentation();
    } else if (state.players.length >= MIN_PLAYERS) {
      resetToReady();
    } else {
      state.phase = 'players';
      renderPlayerInputs();
      showScreen('players');
    }
  }

  // --- Events ---
  el.btnAddPlayer.addEventListener('click', () => {
    if (playerNamesDraft.length < MAX_PLAYERS) {
      playerNamesDraft.push(t('playerPlaceholder').replace('{n}', playerNamesDraft.length + 1));
      renderPlayerInputs();
    }
  });
  el.btnStartGame.addEventListener('click', startGameWithPlayers);
  el.btnReady.addEventListener('click', startRound);
  el.btnSkip.addEventListener('click', skipTopic);
  el.btnStartNow.addEventListener('click', startTimer);
  el.btnResetRound.addEventListener('click', endRound);
  el.topic.addEventListener('click', togglePause);
  el.btnNextPlayer.addEventListener('click', resetToReady);
  el.btnNext.addEventListener('click', presNext);
  el.btnPrev.addEventListener('click', presPrev);

  el.btnSettings.addEventListener('click', () => {
    const midRound = state.phase === 'decision' || state.phase === 'running';
    el.selMode.disabled = midRound;
    el.overlay.classList.remove('hidden');
  });
  const closeSettings = () => el.overlay.classList.add('hidden');
  el.btnCloseSettings.addEventListener('click', closeSettings);
  el.btnCloseX.addEventListener('click', closeSettings);
  el.overlay.addEventListener('click', e => {
    if (e.target === el.overlay) closeSettings();
  });

  el.btnReshuffle.addEventListener('click', async () => {
    await loadTopics(true);
    if (state.mode === 'presentation') {
      state.presIndex = -1;
      renderPresentation();
    }
    closeSettings();
  });

  el.selLanguage.addEventListener('change', () => {
    localStorage.setItem('jam-lang', el.selLanguage.value);
    applyLanguage(el.selLanguage.value);
  });

  el.selDuration.addEventListener('change', () => {
    state.duration = parseInt(el.selDuration.value, 10);
    localStorage.setItem('jam-duration', state.duration);
  });

  el.selDecisionTime.addEventListener('change', () => {
    state.decisionTime = parseInt(el.selDecisionTime.value, 10);
    localStorage.setItem('jam-decision-time', state.decisionTime);
    el.readyInfo.innerHTML = t('readyInfo').replace('{s}', state.decisionTime);
  });

  el.selMode.addEventListener('change', () => {
    if (state.phase === 'decision' || state.phase === 'running') return;
    localStorage.setItem('jam-mode', el.selMode.value);
    applyMode(el.selMode.value);
  });

  el.selSound.addEventListener('change', () => {
    state.sound = el.selSound.value === 'on';
    localStorage.setItem('jam-sound', el.selSound.value);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !el.overlay.classList.contains('hidden')) {
      closeSettings();
      return;
    }
    if (state.mode !== 'presentation') return;
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      presNext();
    }
    if (e.key === 'ArrowLeft') presPrev();
  });

  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);

  // --- Init ---
  async function init() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    await loadTopics();
    requestWakeLock();

    const savedDecisionTime = parseInt(localStorage.getItem('jam-decision-time'), 10);
    state.decisionTime = [10, 15, 20].includes(savedDecisionTime)
      ? savedDecisionTime
      : DEFAULT_DECISION_SECONDS;
    el.selDecisionTime.value = state.decisionTime;

    const savedLang = localStorage.getItem('jam-lang');
    const initialLang = TRANSLATIONS[savedLang] ? savedLang : DEFAULT_LANG;
    el.selLanguage.value = initialLang;
    applyLanguage(initialLang);

    const savedDuration = parseInt(localStorage.getItem('jam-duration'), 10);
    state.duration = [30, 40, 50, 60].includes(savedDuration)
      ? savedDuration
      : DEFAULT_DURATION;
    el.selDuration.value = state.duration;

    const savedSound = localStorage.getItem('jam-sound');
    state.sound = savedSound !== 'off';
    el.selSound.value = state.sound ? 'on' : 'off';

    const savedMode = localStorage.getItem('jam-mode');
    if (savedMode === 'presentation') el.selMode.value = savedMode;

    applyMode(el.selMode.value);
  }

  init();
})();
