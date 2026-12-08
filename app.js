(() => {
  'use strict';

  const DEFAULT_DECISION_SECONDS = 10; // default visible countdown to decide
  const DEFAULT_DURATION = 30;
  const DEFAULT_LANG = 'en';

  const TRANSLATIONS = {
    en: {
      settingsAria: 'Settings',
      readyText: 'Are you ready?',
      readyInfo: 'You have {s}s to accept or decline<br>the drawn topic.',
      btnReady: "Yes, I'm ready!",
      pauseBadge: '⏸ Paused',
      decisionAria: 'Countdown before start',
      pauseHint: 'Tap the middle of the screen to pause and resume the timer.',
      btnDecline: 'Decline',
      btnAccept: 'Accept',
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
      btnClose: 'Close'
    },
    fr: {
      settingsAria: 'Paramètres',
      readyText: 'Es-tu prêt ?',
      readyInfo: 'Tu disposes de {s}s pour accepter ou refuser le sujet tiré au sort.',
      btnReady: 'Oui, je suis prêt !',
      pauseBadge: '⏸ En pause',
      decisionAria: 'Compte à rebours avant le début',
      pauseHint: "Appuyez au milieu de l'écran pour mettre en pause et relancer le timer.",
      btnDecline: 'Refuser',
      btnAccept: 'Accepter',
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
      btnClose: 'Fermer'
    }
  };

  // --- Application state ---
  const state = {
    topics: [],
    index: 0,          // current topic position in shuffled list
    duration: DEFAULT_DURATION,
    decisionTime: DEFAULT_DECISION_SECONDS,
    mode: 'mobile',
    lang: DEFAULT_LANG,
    skipUsed: false,
    presIndex: -1,     // -1 = show "Are you ready?"
    timerId: null,
    hiddenTimeoutId: null,
    remaining: 0,
    endTime: 0,
    paused: false,
    phase: 'ready'     // ready | decision | running | end
  };

  // --- DOM shortcuts ---
  const $ = id => document.getElementById(id);
  const el = {
    app: $('app'),
    screens: {
      ready: $('screen-ready'),
      game: $('screen-game'),
      end: $('screen-end'),
      presentation: $('screen-presentation')
    },
    readyText: $('ready-text'),
    readyInfo: $('ready-info'),
    topic: $('topic'),
    pauseBadge: $('pause-badge'),
    pauseHint: $('pause-hint'),
    presTopic: $('pres-topic'),
    timer: $('timer-display'),
    decision: $('decision-display'),
    decisionBar: $('decision-bar'),
    gameActions: $('game-actions'),
    btnReady: $('btn-ready'),
    btnSkip: $('btn-skip'),
    btnStartNow: $('btn-start-now'),
    endText: $('end-text'),
    btnNextPlayer: $('btn-next-player'),
    btnPrev: $('btn-prev'),
    btnNext: $('btn-next'),
    btnSettings: $('btn-settings'),
    btnCloseSettings: $('btn-close-settings'),
    overlay: $('settings-overlay'),
    settingsTitle: $('settings-title'),
    labelLanguage: $('label-language'),
    labelDuration: $('label-duration'),
    labelDecisionTime: $('label-decision-time'),
    labelMode: $('label-mode'),
    selLanguage: $('select-language'),
    selDuration: $('select-duration'),
    selDecisionTime: $('select-decision-time'),
    selMode: $('select-mode')
  };

  function t(key) {
    return (TRANSLATIONS[state.lang] || TRANSLATIONS[DEFAULT_LANG])[key];
  }

  function applyLanguage(lang) {
    state.lang = TRANSLATIONS[lang] ? lang : DEFAULT_LANG;
    document.documentElement.lang = state.lang;

    el.btnSettings.setAttribute('aria-label', t('settingsAria'));
    el.readyText.textContent = t('readyText');
    el.readyInfo.innerHTML = t('readyInfo').replace('{s}', state.decisionTime);
    el.btnReady.textContent = t('btnReady');
    el.pauseBadge.textContent = t('pauseBadge');
    el.decision.setAttribute('aria-label', t('decisionAria'));
    el.pauseHint.textContent = t('pauseHint');
    el.btnSkip.textContent = t('btnDecline');
    el.btnStartNow.textContent = t('btnAccept');
    el.endText.textContent = t('endText');
    el.btnNextPlayer.textContent = t('btnNextPlayer');
    el.btnPrev.setAttribute('aria-label', t('prevTopicAria'));
    el.btnNext.setAttribute('aria-label', t('nextTopicAria'));

    el.settingsTitle.textContent = t('settingsTitle');
    el.labelLanguage.textContent = t('labelLanguage');
    el.labelDuration.textContent = t('labelDuration');
    el.labelDecisionTime.textContent = t('labelDecisionTime');
    el.labelMode.textContent = t('labelMode');
    el.btnCloseSettings.textContent = t('btnClose');

    Array.from(el.selDuration.options).forEach(opt => {
      opt.textContent = `${opt.value} ${t('durationUnit')}`;
    });
    Array.from(el.selDecisionTime.options).forEach(opt => {
      opt.textContent = `${opt.value} ${t('durationUnit')}`;
    });
    el.selMode.querySelector('option[value="mobile"]').textContent = t('modeMobile');
    el.selMode.querySelector('option[value="presentation"]').textContent = t('modePresentation');

    if (state.mode === 'presentation' && state.presIndex < 0) {
      renderPresentation();
    }
  }

  // --- Keep screen awake (Screen Wake Lock API) ---
  let wakeLock = null;

  async function requestWakeLock() {
    if (!('wakeLock' in navigator) || wakeLock !== null) return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    } catch (err) {
      // Silent if unsupported or denied (e.g. battery saver mode)
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      requestWakeLock();
      if (state.phase === 'running' && !state.paused) {
        updateRemainingFromClock();
      }
    }
  });

  // --- Utilities ---
  function shuffle(array) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  async function loadTopics() {
    try {
      const res = await fetch('topics.txt', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      const list = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (list.length === 0) throw new Error('Empty file');
      state.topics = shuffle(list);
    } catch (err) {
      console.error('Unable to load topics.txt:', err);
      state.topics = shuffle(['My family', 'Football', 'Pizza', 'Summer holidays']);
    }
  }

  function currentTopic() {
    return state.topics[state.index % state.topics.length];
  }

  function nextTopic() {
    state.index = (state.index + 1) % state.topics.length;
  }

  // --- Automatic text sizing ---
  const FIT_SAFETY_X = 4;    // horizontal safety px (rendering rounding)
  const FIT_SCALE = 0.95;    // slight final scale down
  const FIT_MAX_PX = 280;    // max font size
  const FIT_MIN_PX = 12;     // min font size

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
      if (fits(mid)) {
        min = mid;
      } else {
        max = mid - 1;
      }
    }

    let finalSize = Math.max(FIT_MIN_PX, Math.floor(min * FIT_SCALE));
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

  // --- Mobile mode: round flow ---
  function resetToReady() {
    stopTimer();
    state.phase = 'ready';
    state.skipUsed = false;
    state.paused = false;
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseHint.classList.add('hidden');
    el.readyText.textContent = t('readyText');
    showScreen('ready');
  }

  function startRound() {
    requestWakeLock();
    state.skipUsed = false;
    showTopicAndDecision();
  }

  // Visible countdown to accept or decline the topic.
  function showTopicAndDecision() {
    stopTimer();
    state.phase = 'decision';

    el.timer.classList.add('hidden');
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseHint.classList.add('hidden');

    el.gameActions.classList.remove('hidden');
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
    renderTimer();
    if (state.remaining <= 0) endRound();
  }

  function startTimer() {
    stopTimer();
    state.phase = 'running';
    state.paused = false;
    state.remaining = state.duration;
    state.endTime = Date.now() + state.duration * 1000;

    el.decision.classList.add('hidden');
    el.decisionBar.classList.remove('running');
    el.gameActions.classList.add('hidden');
    el.topic.classList.add('clickable');
    el.topic.classList.remove('paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseHint.classList.remove('hidden');
    el.timer.classList.remove('hidden');
    renderTimer();
    requestAnimationFrame(refit);

    state.timerId = setInterval(() => {
      if (state.paused) return;
      updateRemainingFromClock();
    }, 250);
  }

  function renderTimer() {
    el.timer.textContent = Math.max(state.remaining, 0);
    el.timer.classList.toggle('danger', state.remaining <= 10);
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
    requestAnimationFrame(refit);
  }

  function endRound() {
    stopTimer();
    state.phase = 'end';
    el.topic.classList.remove('clickable', 'paused');
    el.pauseBadge.classList.add('hidden');
    el.pauseHint.classList.add('hidden');
    nextTopic(); // next player gets a new topic
    showScreen('end');
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }

  // --- Presentation mode ---
  function renderPresentation() {
    setTopicText(
      el.presTopic,
      state.presIndex < 0 ? t('readyText') : state.topics[state.presIndex]
    );
  }

  function presNext() {
    state.presIndex = (state.presIndex + 1) % state.topics.length;
    renderPresentation();
  }

  function presPrev() {
    if (state.presIndex <= 0) {
      state.presIndex = -1;
    } else {
      state.presIndex--;
    }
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
    } else {
      resetToReady();
    }
  }

  // --- Events ---
  el.btnReady.addEventListener('click', startRound);
  el.btnSkip.addEventListener('click', skipTopic);
  el.btnStartNow.addEventListener('click', startTimer);
  el.topic.addEventListener('click', togglePause);
  el.btnNextPlayer.addEventListener('click', resetToReady);
  el.btnNext.addEventListener('click', presNext);
  el.btnPrev.addEventListener('click', presPrev);

  el.btnSettings.addEventListener('click', () => {
    const midRound = state.phase === 'decision' || state.phase === 'running';
    el.selMode.disabled = midRound;
    el.overlay.classList.remove('hidden');
  });
  el.btnCloseSettings.addEventListener('click', () => el.overlay.classList.add('hidden'));
  el.overlay.addEventListener('click', e => {
    if (e.target === el.overlay) el.overlay.classList.add('hidden');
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

  // Keyboard shortcuts in presentation mode
  document.addEventListener('keydown', e => {
    if (state.mode !== 'presentation') return;
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      presNext();
    }
    if (e.key === 'ArrowLeft') presPrev();
  });

  // Refit text on window resize / orientation change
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

    const savedMode = localStorage.getItem('jam-mode');
    if (savedMode === 'presentation') el.selMode.value = savedMode;

    applyMode(el.selMode.value);
  }

  init();
})();
