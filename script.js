/* =========================================================
   Rock Paper Scissors - Neon RPS (upgraded)
   Vanilla JavaScript - no frameworks, no backend

   Sections
   1. Constants & game data
   2. Saved data (localStorage)
   3. Session state & DOM references
   4. Helpers
   5. Sound effects
   6. Confetti
   7. Toast notifications
   8. Computer AI (difficulty levels)
   9. Rendering (stats, badges, leaderboard, history, ...)
   10. Achievements
   11. Game flow (rounds, matches, reset)
   12. Preferences (theme, sound, difficulty, name)
   13. Event listeners
   14. Start-up
   ========================================================= */
(() => {
  "use strict";

  /* ---------------------------------------------------------
     1. Constants & game data
     --------------------------------------------------------- */
  const TOTAL_ROUNDS = 5;           // Best-of-5 mode: exactly 5 rounds are played
  const COUNTDOWN_STEPS = ["3", "2", "1"];
  const COUNTDOWN_STEP_MS = 550;    // How long each countdown number is shown
  const FINAL_RESULT_DELAY_MS = 1800;

  const STORAGE_KEY = "neon-rps-data-v2";
  const HISTORY_LIMIT = 10;         // Rounds kept in the history tab
  const LEADERBOARD_LIMIT = 10;     // Matches kept on the leaderboard
  const NAME_MAX_LENGTH = 14;
  const DEFAULT_NAME = "Player";
  const TOAST_DURATION_MS = 3600;

  // AI tuning
  const EASY_HANDICAP_CHANCE = 0.35;  // Easy: chance the computer throws a losing move on purpose
  const HARD_PREDICT_CHANCE = 0.6;    // Hard: chance the computer counters your favourite move

  // Each choice knows what it beats and the verb used in the result text
  const CHOICES = {
    rock:     { emoji: "✊", label: "Rock",     beats: "scissors", verb: "smashes" },
    paper:    { emoji: "✋", label: "Paper",    beats: "rock",     verb: "covers"  },
    scissors: { emoji: "✌️", label: "Scissors", beats: "paper",    verb: "cuts"    },
  };
  const CHOICE_KEYS = Object.keys(CHOICES);

  // Keyboard shortcuts
  const KEY_MAP = { r: "rock", p: "paper", s: "scissors" };

  // Difficulty levels. "multiplier" scales the leaderboard points of a match.
  const DIFFICULTIES = {
    easy:   { label: "Easy",   multiplier: 1,   description: "The computer sometimes goes easy on you. Great for learning." },
    medium: { label: "Medium", multiplier: 1.5, description: "Completely random moves. A fair fight." },
    hard:   { label: "Hard",   multiplier: 2,   description: "The computer studies your habits and counters your favourite move." },
  };

  // Achievement badges. test(stats, event) decides when a badge unlocks.
  // "event" carries one-off facts about a match that just finished.
  const ACHIEVEMENTS = [
    { id: "first-win", icon: "🥇", name: "First Blood",      description: "Win your first round",        test: (s) => s.wins >= 1 },
    { id: "streak-3",  icon: "🔥", name: "Hot Streak",       description: "Win 3 rounds in a row",       test: (s) => s.bestStreak >= 3 },
    { id: "streak-5",  icon: "⚡", name: "Unstoppable",      description: "Win 5 rounds in a row",       test: (s) => s.bestStreak >= 5 },
    { id: "wins-10",   icon: "🎯", name: "Sharpshooter",     description: "Win 10 rounds in total",      test: (s) => s.wins >= 10 },
    { id: "wins-50",   icon: "👑", name: "Champion",         description: "Win 50 rounds in total",      test: (s) => s.wins >= 50 },
    { id: "rounds-25", icon: "🎮", name: "Regular",          description: "Play 25 rounds",              test: (s) => s.rounds >= 25 },
    { id: "match-win", icon: "🏆", name: "Match Winner",     description: "Win a best-of-5 match",       test: (s) => s.matchWins >= 1 },
    { id: "flawless",  icon: "💎", name: "Flawless Victory", description: "Win a match 5-0",             test: (s, e) => Boolean(e.flawless) },
    { id: "hard-hero", icon: "🧠", name: "Hard Mode Hero",   description: "Win a match on Hard",         test: (s, e) => Boolean(e.hardWin) },
  ];

  /* ---------------------------------------------------------
     2. Saved data (localStorage)
     --------------------------------------------------------- */
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const toCount = (value) => (Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
  const cleanName = (value) => String(value).replace(/\s+/g, " ").trim().slice(0, NAME_MAX_LENGTH) || DEFAULT_NAME;
  const byPoints = (a, b) => b.points - a.points || b.date - a.date;

  /** The shape of everything we save */
  function createDefaultData() {
    return {
      prefs: { theme: "dark", muted: false, difficulty: "medium", playerName: DEFAULT_NAME },
      stats: {
        rounds: 0, wins: 0, losses: 0, draws: 0,
        matches: 0, matchWins: 0,
        currentStreak: 0, bestStreak: 0,
        moveCounts: { rock: 0, paper: 0, scissors: 0 },
      },
      achievements: {},   // badge id -> time it was unlocked
      leaderboard: [],    // best matches, highest points first
      history: [],        // last rounds, newest first
    };
  }

  /** Reads saved data and validates every field, so bad or old data can never break the game */
  function loadData() {
    const data = createDefaultData();
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return data; // storage blocked or corrupted JSON: start fresh
    }
    if (!saved || typeof saved !== "object") return data;

    const prefs = saved.prefs || {};
    if (prefs.theme === "light" || prefs.theme === "dark") data.prefs.theme = prefs.theme;
    if (typeof prefs.muted === "boolean") data.prefs.muted = prefs.muted;
    if (has(DIFFICULTIES, prefs.difficulty)) data.prefs.difficulty = prefs.difficulty;
    if (typeof prefs.playerName === "string") data.prefs.playerName = cleanName(prefs.playerName);

    const stats = saved.stats || {};
    Object.keys(data.stats).forEach((key) => {
      if (key !== "moveCounts") data.stats[key] = toCount(stats[key]);
    });
    CHOICE_KEYS.forEach((key) => {
      data.stats.moveCounts[key] = toCount((stats.moveCounts || {})[key]);
    });

    if (saved.achievements && typeof saved.achievements === "object") {
      ACHIEVEMENTS.forEach((badge) => {
        if (Number.isFinite(saved.achievements[badge.id])) data.achievements[badge.id] = saved.achievements[badge.id];
      });
    }

    if (Array.isArray(saved.leaderboard)) {
      data.leaderboard = saved.leaderboard
        .filter((entry) => entry && typeof entry.name === "string" && has(DIFFICULTIES, entry.difficulty))
        .map((entry) => ({
          name: cleanName(entry.name),
          points: toCount(entry.points),
          wins: toCount(entry.wins),
          losses: toCount(entry.losses),
          draws: toCount(entry.draws),
          difficulty: entry.difficulty,
          date: toCount(entry.date),
        }))
        .sort(byPoints)
        .slice(0, LEADERBOARD_LIMIT);
    }

    if (Array.isArray(saved.history)) {
      data.history = saved.history
        .filter((entry) => entry && has(CHOICES, entry.player) && has(CHOICES, entry.computer)
          && ["win", "lose", "draw"].includes(entry.outcome) && has(DIFFICULTIES, entry.difficulty))
        .map((entry) => ({
          player: entry.player,
          computer: entry.computer,
          outcome: entry.outcome,
          difficulty: entry.difficulty,
          time: toCount(entry.time),
        }))
        .slice(0, HISTORY_LIMIT);
    }

    return data;
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      /* Storage may be full or blocked (private mode). The game keeps working without saving. */
    }
  }

  const data = loadData();
  document.documentElement.dataset.theme = data.prefs.theme; // apply the saved theme immediately

  /* ---------------------------------------------------------
     3. Session state & DOM references
     --------------------------------------------------------- */
  // State of the match that is currently being played (not saved)
  const state = {
    playerScore: 0,
    computerScore: 0,
    draws: 0,
    roundsPlayed: 0,
    matchResults: [],   // "win" | "lose" | "draw" for each finished round (round dots)
    isBusy: false,      // true while a round is being played (countdown etc.)
    matchOver: false,   // true after round 5 - blocks further moves
    sessionId: 0,       // increases on reset so old async rounds can be cancelled
    lastSummary: null,  // points / rank of the match that just ended
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    welcomeScreen: $("welcomeScreen"),
    gameScreen: $("gameScreen"),
    startBtn: $("startBtn"),
    brandBtn: $("brandBtn"),
    muteBtn: $("muteBtn"),
    themeBtn: $("themeBtn"),
    resetBtn: $("resetBtn"),
    menuBtn: $("menuBtn"),
    playerChip: $("playerChip"),
    nameInput: $("playerNameInput"),
    difficultyButtons: document.querySelectorAll(".diff-btn"),
    difficultyNotes: document.querySelectorAll(".diff-desc"),
    roundLabel: $("roundLabel"),
    tracker: $("roundTracker"),
    streakPill: $("streakPill"),
    statNodes: document.querySelectorAll("[data-stat]"),
    winRateBar: $("winRateBar"),
    playerScore: $("playerScore"),
    computerScore: $("computerScore"),
    drawScore: $("drawScore"),
    playerCard: $("playerCard"),
    computerCard: $("computerCard"),
    playerChoice: $("playerChoice"),
    computerChoice: $("computerChoice"),
    playerChoiceName: $("playerChoiceName"),
    computerChoiceName: $("computerChoiceName"),
    vsBadge: $("vsBadge"),
    resultBox: $("resultBox"),
    resultTitle: $("resultTitle"),
    resultDetail: $("resultDetail"),
    choiceButtons: document.querySelectorAll(".choice-btn"),
    tabButtons: document.querySelectorAll(".tab-btn"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    badgeGrid: $("badgeGrid"),
    badgeCount: $("badgeCount"),
    leaderboardList: $("leaderboardList"),
    historyList: $("historyList"),
    clearHistoryBtn: $("clearHistoryBtn"),
    resetDataBtn: $("resetDataBtn"),
    toastStack: $("toastStack"),
    modal: $("resultModal"),
    modalEmoji: $("modalEmoji"),
    modalTitle: $("modalTitle"),
    modalText: $("modalText"),
    modalScore: $("modalScore"),
    modalPoints: $("modalPoints"),
    playAgainBtn: $("playAgainBtn"),
    modalMenuBtn: $("modalMenuBtn"),
  };

  /* ---------------------------------------------------------
     4. Helpers
     --------------------------------------------------------- */
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const randomItem = (list) => list[Math.floor(Math.random() * list.length)];

  /** Creates an element. Text is always set with textContent, so saved data can never inject HTML */
  function h(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  /** Restart a CSS animation class on an element */
  function retriggerClass(element, className) {
    element.classList.remove(className);
    void element.offsetWidth; // force reflow so the animation restarts
    element.classList.add(className);
  }

  const formatTime = (timestamp) => new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const formatDate = (timestamp) => new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" });

  function showScreen(screen) {
    els.welcomeScreen.classList.add("hidden");
    els.gameScreen.classList.add("hidden");
    screen.classList.remove("hidden");

    const inGame = screen === els.gameScreen;
    els.playerChip.classList.toggle("hidden", !inGame);
    els.playerChip.textContent = `👤 ${data.prefs.playerName}`;
  }

  function setChoicesEnabled(enabled) {
    els.choiceButtons.forEach((button) => { button.disabled = !enabled; });
  }

  /* ---------------------------------------------------------
     5. Sound effects (generated with the Web Audio API,
        so no audio files are needed)
     --------------------------------------------------------- */
  let audioCtx = null;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playTone(frequency, duration = 0.12, type = "sine", volume = 0.15, delaySeconds = 0) {
    if (data.prefs.muted) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const startTime = ctx.currentTime + delaySeconds;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);

    // Quick fade in / out so the sound does not "click"
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
  }

  const sounds = {
    click: () => playTone(520, 0.09, "triangle", 0.18),
    tick:  () => playTone(330, 0.08, "square", 0.07),
    win:   () => [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.18, "triangle", 0.18, i * 0.1)),
    lose:  () => [392, 330, 262].forEach((f, i) => playTone(f, 0.24, "sawtooth", 0.09, i * 0.14)),
    draw:  () => { playTone(440, 0.14, "sine", 0.15); playTone(440, 0.14, "sine", 0.15, 0.2); },
    badge: () => [784, 988, 1175, 1568].forEach((f, i) => playTone(f, 0.16, "sine", 0.16, i * 0.08)),
    fanfare: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, 0.22, "triangle", 0.18, i * 0.12)),
  };

  /* ---------------------------------------------------------
     6. Confetti effect (canvas particles) for win celebrations
     --------------------------------------------------------- */
  const confetti = (() => {
    const canvas = $("confettiCanvas");
    const ctx = canvas.getContext("2d");
    const colors = ["#8b5cf6", "#3b82f6", "#22d3ee", "#f472b6", "#fbbf24", "#34d399"];
    let particles = [];
    let animationId = null;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    function burst(count = 80) {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: canvas.width / 2,
          y: canvas.height * 0.4,
          vx: (Math.random() - 0.5) * 16,
          vy: Math.random() * -14 - 4,
          size: Math.random() * 8 + 5,
          color: randomItem(colors),
          rotation: Math.random() * 360,
          spin: (Math.random() - 0.5) * 14,
          life: 1,
        });
      }
      if (!animationId) animationId = requestAnimationFrame(tick);
    }

    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.vy += 0.35;          // gravity
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.99;          // air drag
        p.rotation += p.spin;
        p.life -= 0.008;

        ctx.save();
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });

      // Remove faded or off-screen particles
      particles = particles.filter((p) => p.life > 0 && p.y < canvas.height + 40);

      if (particles.length > 0) {
        animationId = requestAnimationFrame(tick);
      } else {
        animationId = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    return { burst };
  })();

  /* ---------------------------------------------------------
     7. Toast notifications (achievement unlocked)
     --------------------------------------------------------- */
  function showToast(icon, title, message) {
    const body = h("div", "toast-body");
    body.append(h("strong", "", title), h("span", "", message));

    const toast = h("div", "toast");
    toast.append(h("span", "toast-icon", icon), body);
    els.toastStack.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("leaving");
      setTimeout(() => toast.remove(), 400);
    }, TOAST_DURATION_MS);
  }

  /* ---------------------------------------------------------
     8. Computer AI (difficulty levels)
     --------------------------------------------------------- */

  /** The move that beats the given move */
  const counterTo = (move) => CHOICE_KEYS.find((key) => CHOICES[key].beats === move);

  /**
   * Picks the computer's move.
   *  - Easy:   35% of the time it throws a move that LOSES to yours, otherwise random.
   *  - Medium: completely random.
   *  - Hard:   60% of the time it counters your most-played move (from your saved
   *            move history, never your current move), otherwise random.
   */
  function getComputerChoice(playerKey) {
    const difficulty = data.prefs.difficulty;

    if (difficulty === "easy" && Math.random() < EASY_HANDICAP_CHANCE) {
      return CHOICES[playerKey].beats;
    }

    if (difficulty === "hard" && Math.random() < HARD_PREDICT_CHANCE) {
      const counts = data.stats.moveCounts;
      const mostPlayed = Math.max(...CHOICE_KEYS.map((key) => counts[key]));
      if (mostPlayed > 0) {
        const favourites = CHOICE_KEYS.filter((key) => counts[key] === mostPlayed);
        return counterTo(randomItem(favourites));
      }
    }

    return randomItem(CHOICE_KEYS);
  }

  /** Returns "win", "lose" or "draw" from the PLAYER's point of view */
  function getOutcome(playerKey, computerKey) {
    if (playerKey === computerKey) return "draw";
    return CHOICES[playerKey].beats === computerKey ? "win" : "lose";
  }

  /* ---------------------------------------------------------
     9. Rendering
     --------------------------------------------------------- */
  function setScore(element, value) {
    if (element.textContent !== String(value)) {
      element.textContent = value;
      retriggerClass(element, "bump");
    }
  }

  function updateScoreboard() {
    setScore(els.playerScore, state.playerScore);
    setScore(els.computerScore, state.computerScore);
    setScore(els.drawScore, state.draws);
  }

  function updateRoundLabel() {
    els.roundLabel.textContent = state.matchOver
      ? "Match complete"
      : `Round ${Math.min(state.roundsPlayed + 1, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`;
  }

  function buildTracker() {
    els.tracker.replaceChildren(...Array.from({ length: TOTAL_ROUNDS }, () => h("span", "dot")));
  }

  function updateTracker() {
    Array.from(els.tracker.children).forEach((dot, index) => {
      dot.className = "dot";
      const result = state.matchResults[index];
      if (result) {
        dot.classList.add(result);
      } else if (index === state.matchResults.length && !state.matchOver) {
        dot.classList.add("current");
      }
    });
  }

  /** Updates every number that comes from the saved stats (welcome screen, streak pills, hub) */
  function renderStats(animate = true) {
    const stats = data.stats;
    const winRate = stats.rounds > 0 ? Math.round((stats.wins / stats.rounds) * 100) : 0;
    const values = {
      games: stats.rounds,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      winRate: `${winRate}%`,
      bestStreak: stats.bestStreak,
      currentStreak: stats.currentStreak,
      matches: stats.matches,
      matchWins: stats.matchWins,
      badges: `${Object.keys(data.achievements).length}/${ACHIEVEMENTS.length}`,
    };

    els.statNodes.forEach((node) => {
      const text = String(values[node.dataset.stat]);
      if (node.textContent !== text) {
        node.textContent = text;
        if (animate) retriggerClass(node, "bump");
      }
    });

    els.winRateBar.style.width = `${winRate}%`;
    els.streakPill.classList.toggle("hot", stats.currentStreak >= 3);
  }

  function renderBadges() {
    const unlockedCount = Object.keys(data.achievements).length;
    els.badgeCount.textContent = `${unlockedCount} / ${ACHIEVEMENTS.length} unlocked`;

    els.badgeGrid.replaceChildren(...ACHIEVEMENTS.map((badge) => {
      const unlocked = has(data.achievements, badge.id);
      const card = h("div", unlocked ? "badge unlocked" : "badge");
      card.title = badge.description;
      card.append(
        h("span", "badge-icon", badge.icon),
        h("span", "badge-name", badge.name),
        h("span", "badge-desc", badge.description),
        h("span", "badge-state", unlocked ? "Unlocked" : "🔒 Locked"),
      );
      return card;
    }));
  }

  function renderLeaderboard(highlightDate = null) {
    if (data.leaderboard.length === 0) {
      els.leaderboardList.replaceChildren(h("li", "empty", "No matches yet. Finish a best-of-5 to get on the board!"));
      return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    els.leaderboardList.replaceChildren(...data.leaderboard.map((entry, index) => {
      const item = h("li", entry.date === highlightDate ? "lb-item new" : "lb-item");

      const info = h("div", "lb-info");
      info.append(
        h("div", "lb-name", entry.name),
        h("div", "lb-sub", `${DIFFICULTIES[entry.difficulty].label} · ${entry.wins}W ${entry.losses}L ${entry.draws}D · ${formatDate(entry.date)}`),
      );

      item.append(h("span", "lb-rank", medals[index] || `#${index + 1}`), info, h("span", "lb-points", `${entry.points} pts`));
      return item;
    }));
  }

  function renderHistory() {
    if (data.history.length === 0) {
      els.historyList.replaceChildren(h("li", "empty", "No rounds played yet."));
      return;
    }

    const labels = { win: "WIN", lose: "LOSS", draw: "DRAW" };
    els.historyList.replaceChildren(...data.history.map((entry) => {
      const item = h("li", `h-item ${entry.outcome}`);
      item.append(
        h("span", "h-badge", labels[entry.outcome]),
        h("span", "h-moves", `${CHOICES[entry.player].emoji} vs ${CHOICES[entry.computer].emoji}`),
        h("span", "h-meta", `${DIFFICULTIES[entry.difficulty].label} · ${formatTime(entry.time)}`),
      );
      return item;
    }));
  }

  /** Redraws all saved-data views at once */
  function renderAll(highlightDate = null, animate = true) {
    renderStats(animate);
    renderBadges();
    renderLeaderboard(highlightDate);
    renderHistory();
  }

  /** Highlights the active difficulty. It is locked while a match is in progress. */
  function renderDifficulty() {
    const current = data.prefs.difficulty;
    const locked = state.isBusy || (state.roundsPlayed > 0 && !state.matchOver);

    els.difficultyButtons.forEach((button) => {
      const active = button.dataset.difficulty === current;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = locked;
    });

    const note = DIFFICULTIES[current].description + (locked ? " Locked until the match ends or is reset." : "");
    els.difficultyNotes.forEach((element) => { element.textContent = note; });
  }

  function renderTheme() {
    const isDark = data.prefs.theme === "dark";
    document.documentElement.dataset.theme = data.prefs.theme;
    els.themeBtn.textContent = isDark ? "☀️" : "🌙";
    els.themeBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
  }

  function renderMute() {
    const muted = data.prefs.muted;
    els.muteBtn.textContent = muted ? "🔇" : "🔊";
    els.muteBtn.setAttribute("aria-pressed", String(muted));
    els.muteBtn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
  }

  function selectTab(name) {
    els.tabButtons.forEach((button) => {
      const active = button.dataset.tab === name;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    els.tabPanels.forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === name));
  }

  /* --- Arena helpers --- */
  function clearFighterStates() {
    ["playerCard", "computerCard"].forEach((key) => {
      els[key].classList.remove("winner", "loser", "draw");
    });
    ["playerChoice", "computerChoice"].forEach((key) => {
      els[key].classList.remove("shaking", "reveal");
    });
  }

  function setResultMessage(type, title, detail) {
    els.resultBox.classList.remove("win", "lose", "draw");
    if (type) {
      void els.resultBox.offsetWidth; // restart animation
      els.resultBox.classList.add(type);
    }
    els.resultTitle.textContent = title;
    els.resultDetail.textContent = detail;
  }

  function showCountdownNumber(text) {
    els.vsBadge.textContent = text;
    els.vsBadge.classList.remove("counting");
    void els.vsBadge.offsetWidth;
    els.vsBadge.classList.add("counting");
  }

  function resetVsBadge() {
    els.vsBadge.textContent = "VS";
    els.vsBadge.classList.remove("counting");
  }

  /** Put the arena back to its starting look */
  function resetArena() {
    clearFighterStates();
    els.playerChoice.textContent = "❔";
    els.computerChoice.textContent = "❔";
    els.playerChoiceName.textContent = "Waiting…";
    els.computerChoiceName.textContent = "Waiting…";
    resetVsBadge();
  }

  /* ---------------------------------------------------------
     10. Achievements
     --------------------------------------------------------- */

  /** Unlocks every badge whose condition is now true. Returns the newly unlocked ones. */
  function checkAchievements(event = {}) {
    const unlocked = ACHIEVEMENTS.filter((badge) => !has(data.achievements, badge.id) && badge.test(data.stats, event));

    unlocked.forEach((badge) => {
      data.achievements[badge.id] = Date.now();
      showToast(badge.icon, "Achievement unlocked!", badge.name);
    });
    if (unlocked.length > 0) sounds.badge();

    return unlocked;
  }

  /* ---------------------------------------------------------
     11. Game flow
     --------------------------------------------------------- */

  /** Plays one full round: countdown -> reveal -> result */
  async function playRound(playerKey) {
    // Guard: ignore clicks during a round or after the match has ended
    if (state.isBusy || state.matchOver) return;

    state.isBusy = true;
    const currentSession = state.sessionId;
    setChoicesEnabled(false);
    renderDifficulty();
    sounds.click();

    // Show the player's pick immediately, computer's pick is hidden
    clearFighterStates();
    els.playerChoice.textContent = CHOICES[playerKey].emoji;
    els.playerChoiceName.textContent = CHOICES[playerKey].label;
    els.computerChoice.textContent = "❔";
    els.computerChoiceName.textContent = "Thinking…";
    els.computerChoice.classList.add("shaking");
    setResultMessage(null, "Get ready…", "The computer is choosing its move!");

    // Countdown 3 - 2 - 1
    for (const step of COUNTDOWN_STEPS) {
      showCountdownNumber(step);
      sounds.tick();
      await delay(COUNTDOWN_STEP_MS);
      if (currentSession !== state.sessionId) return; // game was reset meanwhile
    }

    // Reveal the computer's move
    const computerKey = getComputerChoice(playerKey);
    resetVsBadge();
    els.computerChoice.classList.remove("shaking");
    els.computerChoice.textContent = CHOICES[computerKey].emoji;
    els.computerChoiceName.textContent = CHOICES[computerKey].label;
    els.computerChoice.classList.add("reveal");

    // Work out the result, update the match and the saved stats
    finishRound(getOutcome(playerKey, computerKey), playerKey, computerKey);

    // After round 5 the match ends; otherwise unlock the buttons
    if (state.roundsPlayed >= TOTAL_ROUNDS) {
      state.matchOver = true;
      completeMatch();               // saved immediately, even if the player resets during the pause
      updateRoundLabel();
      updateTracker();
      await delay(FINAL_RESULT_DELAY_MS); // let the player see the last round first
      if (currentSession !== state.sessionId) return;
      showFinalResult();
    } else {
      state.isBusy = false;
      setChoicesEnabled(true);
      renderDifficulty();
    }
  }

  /** Updates the match, the saved stats, the history and the messages after a round */
  function finishRound(outcome, playerKey, computerKey) {
    const player = CHOICES[playerKey];
    const computer = CHOICES[computerKey];
    const stats = data.stats;

    // --- match state ---
    state.roundsPlayed += 1;
    state.matchResults.push(outcome);

    // --- lifetime stats (a draw does not break a streak) ---
    stats.rounds += 1;
    stats.moveCounts[playerKey] += 1;
    if (outcome === "win") {
      stats.wins += 1;
      stats.currentStreak += 1;
      stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
    } else if (outcome === "lose") {
      stats.losses += 1;
      stats.currentStreak = 0;
    } else {
      stats.draws += 1;
    }

    // --- history: newest first, keep only the last 10 rounds ---
    data.history.unshift({ player: playerKey, computer: computerKey, outcome, difficulty: data.prefs.difficulty, time: Date.now() });
    data.history.length = Math.min(data.history.length, HISTORY_LIMIT);

    // --- messages, colours and sounds ---
    if (outcome === "win") {
      state.playerScore += 1;
      els.playerCard.classList.add("winner");
      els.computerCard.classList.add("loser");
      const streakNote = stats.currentStreak >= 2 ? ` · 🔥 ${stats.currentStreak} win streak` : "";
      setResultMessage("win", "🎉 You Win!", `${player.label} ${player.verb} ${computer.label}${streakNote}`);
      sounds.win();
      confetti.burst(90);
    } else if (outcome === "lose") {
      state.computerScore += 1;
      els.computerCard.classList.add("winner");
      els.playerCard.classList.add("loser");
      setResultMessage("lose", "💀 You Lose!", `${computer.label} ${computer.verb} ${player.label}`);
      sounds.lose();
    } else {
      state.draws += 1;
      els.playerCard.classList.add("draw");
      els.computerCard.classList.add("draw");
      setResultMessage("draw", "🤝 It's a Draw!", `Both chose ${player.label}`);
      sounds.draw();
    }

    checkAchievements();
    saveData();
    updateScoreboard();
    updateRoundLabel();
    updateTracker();
    renderAll();
  }

  /** Runs once when round 5 is finished: match stats, leaderboard entry, match badges */
  function completeMatch() {
    const { playerScore, computerScore, draws } = state;
    const difficulty = data.prefs.difficulty;
    const result = playerScore > computerScore ? "win" : computerScore > playerScore ? "loss" : "tie";

    // Points: 10 per round win, 3 per draw, 25 bonus for winning the match, scaled by difficulty
    const rawPoints = playerScore * 10 + draws * 3 + (result === "win" ? 25 : 0);
    const points = Math.round(rawPoints * DIFFICULTIES[difficulty].multiplier);

    data.stats.matches += 1;
    if (result === "win") data.stats.matchWins += 1;

    let entry = null;
    if (points > 0) {
      entry = { name: data.prefs.playerName, points, wins: playerScore, losses: computerScore, draws, difficulty, date: Date.now() };
      data.leaderboard.push(entry);
      data.leaderboard.sort(byPoints);
      data.leaderboard.length = Math.min(data.leaderboard.length, LEADERBOARD_LIMIT);
    }

    checkAchievements({
      flawless: result === "win" && playerScore === TOTAL_ROUNDS,
      hardWin: result === "win" && difficulty === "hard",
    });

    state.lastSummary = { result, points, rank: entry ? data.leaderboard.indexOf(entry) + 1 : 0 };
    saveData();
    renderAll(entry ? entry.date : null);
  }

  /** Shows the final winner announcement after round 5 */
  function showFinalResult() {
    const { playerScore, computerScore, draws } = state;
    const summary = state.lastSummary;

    if (summary.result === "win") {
      els.modalEmoji.textContent = "🏆";
      els.modalTitle.textContent = "You Won the Match!";
      els.modalText.textContent = "Incredible! You outplayed the computer.";
      confetti.burst(220);
      setTimeout(() => confetti.burst(160), 450);
    } else if (summary.result === "loss") {
      els.modalEmoji.textContent = "🤖";
      els.modalTitle.textContent = "Computer Wins!";
      els.modalText.textContent = "So close! Try again and take your revenge.";
    } else {
      els.modalEmoji.textContent = "🤝";
      els.modalTitle.textContent = "It's a Tie!";
      els.modalText.textContent = "A perfectly balanced match.";
    }

    els.modalScore.textContent = `You ${playerScore} - ${computerScore} Computer`;
    els.modalText.textContent += draws > 0 ? ` (${draws} draw${draws > 1 ? "s" : ""})` : "";

    if (summary.points === 0) {
      els.modalPoints.textContent = "No points earned this time.";
    } else {
      const rankText = summary.rank > 0 ? `Leaderboard rank #${summary.rank}` : "Outside the top 10";
      els.modalPoints.textContent = `+${summary.points} pts · ${rankText}`;
    }

    els.modal.classList.remove("hidden");
    sounds.fanfare();
    els.playAgainBtn.focus();
  }

  /** Resets the current match (saved stats, badges and streaks are kept) */
  function resetGame() {
    state.sessionId += 1;           // cancels any round that is still running
    state.playerScore = 0;
    state.computerScore = 0;
    state.draws = 0;
    state.roundsPlayed = 0;
    state.matchResults = [];
    state.isBusy = false;
    state.matchOver = false;
    state.lastSummary = null;

    els.modal.classList.add("hidden");
    resetArena();
    setResultMessage(null, "Choose your move!", "Pick Rock, Paper or Scissors to start round 1.");
    els.playerScore.textContent = "0";
    els.computerScore.textContent = "0";
    els.drawScore.textContent = "0";
    buildTracker();
    updateTracker();
    updateRoundLabel();
    setChoicesEnabled(true);
    renderDifficulty();
  }

  function goToMainMenu() {
    resetGame();
    showScreen(els.welcomeScreen);
  }

  /* ---------------------------------------------------------
     12. Preferences (theme, sound, difficulty, name)
     --------------------------------------------------------- */
  function toggleTheme() {
    data.prefs.theme = data.prefs.theme === "dark" ? "light" : "dark";
    renderTheme();
    saveData();
    sounds.click();
  }

  function toggleMute() {
    data.prefs.muted = !data.prefs.muted;
    renderMute();
    saveData();
    sounds.click(); // plays only when sound has just been turned on
  }

  function setDifficulty(level) {
    if (!has(DIFFICULTIES, level) || level === data.prefs.difficulty) return;
    data.prefs.difficulty = level;
    saveData();
    renderDifficulty();
    sounds.click();
  }

  /** Saves the name typed on the welcome screen (empty name becomes "Player") */
  function commitName() {
    data.prefs.playerName = cleanName(els.nameInput.value);
    els.nameInput.value = data.prefs.playerName;
    els.playerChip.textContent = `👤 ${data.prefs.playerName}`;
    saveData();
  }

  function clearHistory() {
    data.history = [];
    saveData();
    renderHistory();
  }

  function resetAllData() {
    if (!window.confirm("Reset all stats, badges, leaderboard and history? This cannot be undone.")) return;
    const fresh = createDefaultData();
    data.stats = fresh.stats;
    data.achievements = fresh.achievements;
    data.leaderboard = fresh.leaderboard;
    data.history = fresh.history;
    saveData();
    resetGame();
    renderAll(null, false);
  }

  /* ---------------------------------------------------------
     13. Event listeners
     --------------------------------------------------------- */
  els.startBtn.addEventListener("click", () => {
    commitName();
    sounds.click();
    resetGame();
    showScreen(els.gameScreen);
  });

  els.choiceButtons.forEach((button) => {
    button.addEventListener("click", () => playRound(button.dataset.choice));
  });

  els.difficultyButtons.forEach((button) => {
    button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
  });

  els.tabButtons.forEach((button) => {
    button.addEventListener("click", () => { sounds.click(); selectTab(button.dataset.tab); });
  });

  els.nameInput.addEventListener("change", commitName);
  els.nameInput.addEventListener("keydown", (event) => { if (event.key === "Enter") els.startBtn.click(); });

  els.resetBtn.addEventListener("click", () => { sounds.click(); resetGame(); });
  els.menuBtn.addEventListener("click", () => { sounds.click(); goToMainMenu(); });
  els.brandBtn.addEventListener("click", () => { sounds.click(); goToMainMenu(); });
  els.playAgainBtn.addEventListener("click", () => { sounds.click(); resetGame(); });
  els.modalMenuBtn.addEventListener("click", () => { sounds.click(); goToMainMenu(); });
  els.muteBtn.addEventListener("click", toggleMute);
  els.themeBtn.addEventListener("click", toggleTheme);
  els.clearHistoryBtn.addEventListener("click", () => { sounds.click(); clearHistory(); });
  els.resetDataBtn.addEventListener("click", resetAllData);

  // Keyboard shortcuts: R / P / S while the game screen is visible
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.matches("input, textarea")) return;
    const choice = KEY_MAP[event.key.toLowerCase()];
    const gameVisible = !els.gameScreen.classList.contains("hidden");
    const modalOpen = !els.modal.classList.contains("hidden");
    if (choice && gameVisible && !modalOpen) playRound(choice);
  });

  /* ---------------------------------------------------------
     14. Start-up: draw everything from the saved data
     --------------------------------------------------------- */
  els.nameInput.value = data.prefs.playerName;
  renderTheme();
  renderMute();
  renderDifficulty();
  buildTracker();
  updateTracker();
  renderAll(null, false);
})();
