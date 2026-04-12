let userName = "";
let focusTime = 25;
let breakTime = 5;
let secondsLeft = 25 * 60;
let totalSeconds = 25 * 60;
let isRunning = false;
let isBreak = false;
let timerInterval = null;
let sessionsCompleted = 0;
let totalMinutesFocused = 0;
let tasks = [];
let currentQuoteIndex = 0;
let isDarkMode = true;

const quotes = [
  '"The secret of getting ahead is getting started."',
  '"Small progress is still progress."',
  '"Don\'t watch the clock. Do what it does — keep going."',
  '"The expert in anything was once a beginner."',
  '"You don\'t have to be great to start, but you must start to be great."',
  '"One session at a time. One task at a time."',
  '"Deep work is the superpower of the 21st century."',
  '"An investment in knowledge pays the best interest."',
  '"Focus on the step in front of you, not the whole staircase."',
  '"Success is the sum of small efforts, repeated every day."',
];

let audioCtx = null;
let masterGain = null;
let allMusicNodes = [];
let isMusicPlaying = false;
let selectedSound = "lofi";
let currentVolume = 50;

function getEl(id) {
  return document.getElementById(id);
}

function secondsToDisplay(secs) {
  let minutes = Math.floor(secs / 60);
  let seconds = secs % 60;
  return (
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0")
  );
}

function makeId() {
  return Date.now();
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tick() {
  secondsLeft--;
  getEl("timer-display").textContent = secondsToDisplay(secondsLeft);
  updateProgressBar();
  document.title = secondsToDisplay(secondsLeft) + " | FocusFlow";
  if (secondsLeft <= 0) {
    sessionFinished();
  }
}

function startTimer() {
  isRunning = true;
  timerInterval = setInterval(tick, 1000);
  getEl("play-btn").textContent = "⏸ Pause";
}

function pauseTimer() {
  isRunning = false;
  clearInterval(timerInterval);
  getEl("play-btn").textContent = "▶ Resume";
  saveData();
}

function toggleTimer() {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function resetTimer() {
  pauseTimer();
  secondsLeft = totalSeconds;
  getEl("timer-display").textContent = secondsToDisplay(secondsLeft);
  updateProgressBar();
  getEl("play-btn").textContent = "▶ Start";
  document.title = "FocusFlow – Study Timer";
}

function skipSession() {
  pauseTimer();
  sessionFinished();
}

function sessionFinished() {
  clearInterval(timerInterval);
  isRunning = false;
  playBeep();

  if (!isBreak) {
    sessionsCompleted++;
    totalMinutesFocused += focusTime;
    isBreak = true;
    secondsLeft = breakTime * 60;
    totalSeconds = breakTime * 60;
    getEl("session-label").textContent = "☕ Break Session";
    document.body.classList.add("break-mode");
  } else {
    isBreak = false;
    secondsLeft = focusTime * 60;
    totalSeconds = focusTime * 60;
    getEl("session-label").textContent = "🎯 Focus Session";
    document.body.classList.remove("break-mode");
  }

  getEl("timer-display").textContent = secondsToDisplay(secondsLeft);
  getEl("play-btn").textContent = "▶ Start";
  updateProgressBar();
  showNextQuote();
  updateStats();
  saveData();
}

function updateProgressBar() {
  let percentage = (secondsLeft / totalSeconds) * 100;
  getEl("progress-bar").style.width = percentage + "%";
}

function setMode(clickedButton, newFocusTime, newBreakTime) {
  resetTimer();
  focusTime = newFocusTime;
  breakTime = newBreakTime;
  isBreak = false;
  secondsLeft = focusTime * 60;
  totalSeconds = focusTime * 60;
  getEl("timer-display").textContent = secondsToDisplay(secondsLeft);
  getEl("session-label").textContent = "🎯 Focus Session";
  document.body.classList.remove("break-mode");
  document.querySelectorAll(".mode-btn").forEach(function (btn) {
    btn.classList.remove("active");
  });
  clickedButton.classList.add("active");
  saveData();
}

function addTask() {
  let input = getEl("task-input");
  let text = input.value.trim();
  if (text === "") return;
  tasks.push({ id: makeId(), text: text, done: false });
  input.value = "";
  renderTasks();
  saveData();
}

function toggleTask(taskId) {
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].id === taskId) {
      tasks[i].done = !tasks[i].done;
      break;
    }
  }
  renderTasks();
  updateStats();
  saveData();
}

function deleteTask(taskId) {
  tasks = tasks.filter(function (t) {
    return t.id !== taskId;
  });
  renderTasks();
  updateStats();
  saveData();
}

function renderTasks() {
  let list = getEl("task-list");
  list.innerHTML = "";
  let doneCount = tasks.filter(function (t) {
    return t.done;
  }).length;
  getEl("task-count").textContent = doneCount + " / " + tasks.length;

  if (tasks.length === 0) {
    getEl("no-tasks-msg").style.display = "block";
    return;
  }
  getEl("no-tasks-msg").style.display = "none";

  tasks.forEach(function (task) {
    let li = document.createElement("li");
    li.className = "task-item" + (task.done ? " done" : "");
    li.innerHTML =
      "<div class='task-checkbox " +
      (task.done ? "checked" : "") +
      "' onclick='toggleTask(" +
      task.id +
      ")'>" +
      (task.done ? "✓" : "") +
      "</div>" +
      "<span class='task-text'>" +
      escapeHtml(task.text) +
      "</span>" +
      "<button class='task-delete-btn' onclick='deleteTask(" +
      task.id +
      ")'>✕</button>";
    list.appendChild(li);
  });
}

function updateStats() {
  getEl("stat-sessions").textContent = sessionsCompleted;
  getEl("stat-minutes").textContent = totalMinutesFocused;
  getEl("stat-tasks").textContent = tasks.filter(function (t) {
    return t.done;
  }).length;
}

function showNextQuote() {
  let quoteEl = getEl("quote-text");
  quoteEl.style.opacity = "0";
  setTimeout(function () {
    currentQuoteIndex = (currentQuoteIndex + 1) % quotes.length;
    quoteEl.textContent = quotes[currentQuoteIndex];
    quoteEl.style.opacity = "1";
  }, 400);
}

function playBeep() {
  try {
    let ctx = getAudioContext();
    let notes = [523, 659, 784];
    notes.forEach(function (freq, index) {
      let osc = ctx.createOscillator();
      let gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      let start = ctx.currentTime + index * 0.35;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.3, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.2);
      osc.start(start);
      osc.stop(start + 1.3);
    });
  } catch (e) {}
}

function getAudioContext() {
  if (audioCtx === null) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

function selectSound(soundName) {
  selectedSound = soundName;
  document.querySelectorAll(".sound-btn").forEach(function (btn) {
    btn.classList.remove("selected");
  });
  getEl("btn-" + soundName).classList.add("selected");
  if (isMusicPlaying) {
    stopMusicNodes();
    startMusicNodes();
  }
}

function playMusic() {
  if (isMusicPlaying) return;
  isMusicPlaying = true;
  startMusicNodes();
  let status = getEl("music-status");
  status.textContent = "● Playing";
  status.className = "music-status-on";
}

function startMusicNodes() {
  let ctx = getAudioContext();
  masterGain = ctx.createGain();
  masterGain.gain.value = currentVolume / 100;
  masterGain.connect(ctx.destination);
  masterGain.gain.setValueAtTime(0, ctx.currentTime);
  masterGain.gain.linearRampToValueAtTime(
    currentVolume / 100,
    ctx.currentTime + 2,
  );
  allMusicNodes = [];

  if (selectedSound === "lofi") makeLofi(ctx);
  if (selectedSound === "rain") makeRain(ctx);
  if (selectedSound === "whitenoise") makeWhiteNoise(ctx);
  if (selectedSound === "forest") makeForest(ctx);
}

function stopMusic() {
  if (!isMusicPlaying) return;
  isMusicPlaying = false;
  stopMusicNodes();
  let status = getEl("music-status");
  status.textContent = "● Stopped";
  status.className = "music-status-off";
}

function stopMusicNodes() {
  if (masterGain === null) return;
  let ctx = getAudioContext();
  masterGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
  setTimeout(function () {
    allMusicNodes.forEach(function (node) {
      try {
        node.stop();
      } catch (e) {}
    });
    allMusicNodes = [];
    masterGain = null;
  }, 1600);
}

function changeVolume(value) {
  currentVolume = Number(value);
  if (masterGain !== null) {
    masterGain.gain.value = currentVolume / 100;
  }
}

function makeLofi(ctx) {
  let bufferSize = ctx.sampleRate * 4;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);
  let lastSample = 0;
  for (let i = 0; i < bufferSize; i++) {
    let r = Math.random() * 2 - 1;
    data[i] = (lastSample + 0.02 * r) / 1.02;
    lastSample = data[i];
    data[i] *= 3.5;
  }

  let noiseSource = ctx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;

  let noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 400;

  let noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.08;

  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);
  noiseSource.start();
  allMusicNodes.push(noiseSource);

  [110, 110.5].forEach(function (freq) {
    let osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    let filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 600;
    let gain = ctx.createGain();
    gain.gain.value = 0.06;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start();
    allMusicNodes.push(osc);
  });

  let melodyNotes = [261.6, 293.7, 329.6, 349.2, 392.0, 349.2, 329.6, 293.7];
  let noteDuration = 0.9;
  let noteGap = 0.05;

  function scheduleMelody(startTime) {
    melodyNotes.forEach(function (noteFreq, index) {
      let noteStart = startTime + index * (noteDuration + noteGap);
      let osc = ctx.createOscillator();
      let gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = noteFreq;
      gain.gain.setValueAtTime(0, noteStart);
      gain.gain.linearRampToValueAtTime(0.06, noteStart + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, noteStart + noteDuration);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(noteStart);
      osc.stop(noteStart + noteDuration);
    });
    let totalLength = melodyNotes.length * (noteDuration + noteGap);
    setTimeout(function () {
      if (isMusicPlaying && selectedSound === "lofi") {
        scheduleMelody(ctx.currentTime + 0.1);
      }
    }, totalLength * 1000);
  }
  scheduleMelody(ctx.currentTime + 0.5);
}

function makeRain(ctx) {
  let bufferSize = ctx.sampleRate * 3;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  let rainSource = ctx.createBufferSource();
  rainSource.buffer = noiseBuffer;
  rainSource.loop = true;

  let rainFilter = ctx.createBiquadFilter();
  rainFilter.type = "bandpass";
  rainFilter.frequency.value = 1200;
  rainFilter.Q.value = 0.3;

  let rainFilter2 = ctx.createBiquadFilter();
  rainFilter2.type = "lowpass";
  rainFilter2.frequency.value = 3000;

  let rainGain = ctx.createGain();
  rainGain.gain.value = 0.5;

  rainSource.connect(rainFilter);
  rainFilter.connect(rainFilter2);
  rainFilter2.connect(rainGain);
  rainGain.connect(masterGain);
  rainSource.start();
  allMusicNodes.push(rainSource);

  function addRainBurst() {
    if (!isMusicPlaying || selectedSound !== "rain") return;
    let nextBurst = 3000 + Math.random() * 5000;
    setTimeout(function () {
      if (!isMusicPlaying || selectedSound !== "rain") return;
      let now = ctx.currentTime;
      rainGain.gain.linearRampToValueAtTime(0.8, now + 0.3);
      rainGain.gain.linearRampToValueAtTime(0.5, now + 1.5);
      addRainBurst();
    }, nextBurst);
  }
  addRainBurst();

  let rumbleSource = ctx.createBufferSource();
  rumbleSource.buffer = noiseBuffer;
  rumbleSource.loop = true;

  let rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 100;

  let rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0.12;

  rumbleSource.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(masterGain);
  rumbleSource.start();
  allMusicNodes.push(rumbleSource);
}

function makeWhiteNoise(ctx) {
  let bufferSize = ctx.sampleRate * 2;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  let source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;

  let filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 6000;

  let gain = ctx.createGain();
  gain.gain.value = 0.4;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
  allMusicNodes.push(source);
}

function makeForest(ctx) {
  let bufferSize = ctx.sampleRate * 3;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);
  let lastSample = 0;
  for (let i = 0; i < bufferSize; i++) {
    let white = Math.random() * 2 - 1;
    let brown = (lastSample + 0.02 * white) / 1.02;
    lastSample = brown;
    data[i] = (white * 0.3 + brown * 0.7) * 2;
  }

  let windSource = ctx.createBufferSource();
  windSource.buffer = noiseBuffer;
  windSource.loop = true;

  let windFilter = ctx.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 700;
  windFilter.Q.value = 0.5;

  let windGain = ctx.createGain();
  windGain.gain.value = 0.18;

  windSource.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(masterGain);
  windSource.start();
  allMusicNodes.push(windSource);

  function windGust() {
    if (!isMusicPlaying || selectedSound !== "forest") return;
    let now = ctx.currentTime;
    let gustVol = 0.1 + Math.random() * 0.2;
    let gustLen = 2 + Math.random() * 4;
    windGain.gain.linearRampToValueAtTime(gustVol, now + gustLen / 2);
    windGain.gain.linearRampToValueAtTime(0.12, now + gustLen);
    setTimeout(windGust, gustLen * 1000);
  }
  windGust();

  function chirp() {
    if (!isMusicPlaying || selectedSound !== "forest") return;
    let nextChirp = 2000 + Math.random() * 5000;
    setTimeout(function () {
      if (!isMusicPlaying || selectedSound !== "forest") return;
      let chirpCount = Math.floor(Math.random() * 3) + 1;
      for (let i = 0; i < chirpCount; i++) {
        let osc = ctx.createOscillator();
        let gain = ctx.createGain();
        let startFreq = 2000 + Math.random() * 3000;
        let endFreq = startFreq + 500 + Math.random() * 500;
        osc.type = "sine";
        osc.frequency.setValueAtTime(startFreq, ctx.currentTime + i * 0.12);
        osc.frequency.linearRampToValueAtTime(
          endFreq,
          ctx.currentTime + i * 0.12 + 0.08,
        );
        let startTime = ctx.currentTime + i * 0.12;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.04, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.1);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(startTime);
        osc.stop(startTime + 0.15);
      }
      chirp();
    }, nextChirp);
  }
  chirp();
}

function toggleTheme() {
  isDarkMode = !isDarkMode;
  if (isDarkMode) {
    document.body.classList.add("dark-mode");
    document.body.classList.remove("light-mode");
    getEl("theme-btn").textContent = "🌙";
  } else {
    document.body.classList.add("light-mode");
    document.body.classList.remove("dark-mode");
    getEl("theme-btn").textContent = "☀️";
  }
  saveData();
}

function saveData() {
  let data = {
    userName,
    focusTime,
    breakTime,
    sessionsCompleted,
    totalMinutesFocused,
    tasks,
    currentQuoteIndex,
    isDarkMode,
    selectedSound,
    currentVolume,
  };
  localStorage.setItem("focusflow", JSON.stringify(data));
}

function loadData() {
  let saved = localStorage.getItem("focusflow");
  if (saved === null) return false;
  let data = JSON.parse(saved);
  userName = data.userName || "";
  focusTime = data.focusTime || 25;
  breakTime = data.breakTime || 5;
  sessionsCompleted = data.sessionsCompleted || 0;
  totalMinutesFocused = data.totalMinutesFocused || 0;
  tasks = data.tasks || [];
  currentQuoteIndex = data.currentQuoteIndex || 0;
  isDarkMode = data.isDarkMode !== undefined ? data.isDarkMode : true;
  selectedSound = data.selectedSound || "lofi";
  currentVolume = data.currentVolume || 50;
  return true;
}

function goToApp() {
  let nameInput = getEl("name-input").value.trim();
  userName = nameInput === "" ? "Scholar" : nameInput;
  showMainApp();
}

function showMainApp() {
  getEl("landing-page").style.display = "none";
  getEl("app-page").classList.remove("hidden");
  getEl("welcome-msg").textContent = "Welcome, " + userName + "! 👋";
  getEl("quote-text").textContent = quotes[currentQuoteIndex];
  secondsLeft = focusTime * 60;
  totalSeconds = focusTime * 60;
  getEl("timer-display").textContent = secondsToDisplay(secondsLeft);
  updateProgressBar();
  updateStats();
  renderTasks();
  getEl("btn-" + selectedSound).classList.add("selected");
  getEl("volume-slider").value = currentVolume;
  if (isDarkMode) {
    document.body.classList.add("dark-mode");
    document.body.classList.remove("light-mode");
    getEl("theme-btn").textContent = "🌙";
  } else {
    document.body.classList.add("light-mode");
    document.body.classList.remove("dark-mode");
    getEl("theme-btn").textContent = "☀️";
  }
  saveData();
}

function initApp() {
  let hasData = loadData();
  if (hasData && userName !== "") {
    showMainApp();
  }
}

getEl("task-input").addEventListener("keydown", function (e) {
  if (e.key === "Enter") addTask();
});

getEl("name-input").addEventListener("keydown", function (e) {
  if (e.key === "Enter") goToApp();
});

document.addEventListener("keydown", function (e) {
  if (getEl("app-page").classList.contains("hidden")) return;
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space") {
    e.preventDefault();
    toggleTimer();
  }
});

initApp();
