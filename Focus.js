/* 

   HOW THIS FILE IS ORGANIZED:
   1.  Data / Variables
   2.  Helper functions
   3.  Timer functions
   4.  Task functions
   5.  UI update functions
   6.  Beep sound (session end)
   7.  MUSIC PLAYER  ← new big section
       7a. Setup (AudioContext)
       7b. selectSound()  — pick a sound type
       7c. playMusic()    — start playing
       7d. stopMusic()    — stop playing
       7e. changeVolume() — slider
       7f. Four sound generators:
            makeLofi()
            makeRain()
            makeWhiteNoise()
            makeForest()
   8.  Theme (dark / light)
   9.  Save & Load (localStorage)
   10. Start the app
   ================================== */

/* ====================================================
   1. DATA – All variables the app tracks
==================================================== */

let userName = "";
let focusTime = 60; // minutes
let breakTime = 10; // minutes
let secondsLeft = 60 * 60; // current countdown
let totalSeconds = 60 * 60; // full duration of current session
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

// ── Music player variables ──
let audioCtx = null; // the Web Audio engine
let masterGain = null; // controls overall volume
let allMusicNodes = []; // list of all running audio nodes (so we can stop them)
let isMusicPlaying = false; // is music currently on?
let selectedSound = "lofi"; // which sound is selected: "lofi", "rain", "whitenoise", "forest"
let currentVolume = 50; // volume 0–100

/* ====================================================
   2. HELPER FUNCTIONS
==================================================== */

// Shortcut: getEl("id") instead of document.getElementById("id")
function getEl(id) {
  return document.getElementById(id);
}

// Convert seconds to "MM:SS" string  →  90 → "01:30"
function secondsToDisplay(secs) {
  let minutes = Math.floor(secs / 60);
  let seconds = secs % 60;
  return (
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0")
  );
}

// Make a unique ID using current timestamp
function makeId() {
  return Date.now();
}

// Escape special HTML characters to keep user text safe
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ====================================================
   3. TIMER FUNCTIONS
==================================================== */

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

  playBeep(); // ring the bell

  if (!isBreak) {
    // Focus session done → switch to Break
    sessionsCompleted++;
    totalMinutesFocused += focusTime;
    isBreak = true;
    secondsLeft = breakTime * 60;
    totalSeconds = breakTime * 60;
    getEl("session-label").textContent = "☕ Break Session";
    document.body.classList.add("break-mode");
  } else {
    // Break done → switch back to Focus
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

/* ====================================================
   4. TASK FUNCTIONS
==================================================== */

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

/* ====================================================
   5. UI UPDATE FUNCTIONS
==================================================== */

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

/* ====================================================
   6. BEEP SOUND (plays when a session ends)
   Uses Web Audio API — no audio file needed.
==================================================== */

function playBeep() {
  try {
    let ctx = getAudioContext();
    let notes = [523, 659, 784]; // C5, E5, G5 — a cheerful chord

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
  } catch (e) {
    console.warn("Beep failed:", e);
  }
}

/* ====================================================
   7. MUSIC PLAYER
   We use the Web Audio API to GENERATE sounds in code.
   No mp3 files are needed — the browser makes the sounds!

   WHAT IS WEB AUDIO API?
   It's a built-in browser tool that lets JavaScript
   create and control sounds using "nodes" connected
   like a chain:
     [Sound Source] → [Filter] → [Volume] → [Speakers]
==================================================== */

/* ── 7a. SETUP ── */

/*
  Create the AudioContext (the audio engine).
  Browsers only allow this AFTER the user clicks something.
  So we create it "lazily" on first use.
*/
function getAudioContext() {
  if (audioCtx === null) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

/* ── 7b. SELECT A SOUND ── */

/*
  Called when user clicks one of the 4 sound buttons.
  Highlights the selected button and saves the choice.
  If music is already playing, switch to the new sound immediately.
*/
function selectSound(soundName) {
  // Save the choice
  selectedSound = soundName;

  // Remove "selected" highlight from ALL sound buttons
  document.querySelectorAll(".sound-btn").forEach(function (btn) {
    btn.classList.remove("selected");
  });

  // Add "selected" highlight to the button that was clicked
  getEl("btn-" + soundName).classList.add("selected");

  // If music is already playing, restart with the new sound
  if (isMusicPlaying) {
    stopMusicNodes(); // stop the old sound
    startMusicNodes(); // start the new sound
  }
}

/* ── 7c. PLAY MUSIC ── */

/*
  Called when the user clicks the green "▶ Play" button.
*/
function playMusic() {
  if (isMusicPlaying) return; // already playing, do nothing

  isMusicPlaying = true;
  startMusicNodes();

  // Update the status badge to green "Playing"
  let status = getEl("music-status");
  status.textContent = "● Playing";
  status.className = "music-status-on";
}

/*
  This actually creates the audio nodes and starts the sound.
  It calls the correct sound generator based on selectedSound.
*/
function startMusicNodes() {
  let ctx = getAudioContext();

  // Create a master volume control node
  // All sounds connect to this before going to the speakers
  masterGain = ctx.createGain();
  masterGain.gain.value = currentVolume / 100; // convert 0–100 to 0–1
  masterGain.connect(ctx.destination); // connect to speakers

  // Fade the volume in slowly (sounds better than sudden start)
  masterGain.gain.setValueAtTime(0, ctx.currentTime);
  masterGain.gain.linearRampToValueAtTime(
    currentVolume / 100,
    ctx.currentTime + 2,
  );

  // Clear old node list
  allMusicNodes = [];

  // Start the correct sound
  if (selectedSound === "lofi") {
    makeLofi(ctx);
  }
  if (selectedSound === "rain") {
    makeRain(ctx);
  }
  if (selectedSound === "whitenoise") {
    makeWhiteNoise(ctx);
  }
  if (selectedSound === "forest") {
    makeForest(ctx);
  }
}

/* ── 7d. STOP MUSIC ── */

/*
  Called when the user clicks the "■ Stop" button.
*/
function stopMusic() {
  if (!isMusicPlaying) return;

  isMusicPlaying = false;
  stopMusicNodes();

  // Update status badge
  let status = getEl("music-status");
  status.textContent = "● Stopped";
  status.className = "music-status-off";
}

/*
  Fades out the volume and then stops all audio nodes.
*/
function stopMusicNodes() {
  if (masterGain === null) return;

  let ctx = getAudioContext();

  // Fade volume to 0 over 1.5 seconds (sounds smoother than cutting off)
  masterGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);

  // After the fade, actually stop all the nodes
  setTimeout(function () {
    allMusicNodes.forEach(function (node) {
      try {
        node.stop();
      } catch (e) {} // some nodes don't have .stop()
    });
    allMusicNodes = [];
    masterGain = null;
  }, 1600);
}

/* ── 7e. VOLUME SLIDER ── */

/*
  Called every time the user moves the volume slider.
  "value" is a number from 0 to 100.
*/
function changeVolume(value) {
  currentVolume = Number(value); // save it

  // If music is playing, update the volume right now
  if (masterGain !== null) {
    masterGain.gain.value = currentVolume / 100; // convert to 0–1
  }
}

/* ── 7f. SOUND GENERATORS ──
   Each function creates a specific type of ambient sound.
   They all follow the same pattern:
     1. Create a noise source (oscillator or buffer)
     2. Run it through a filter to shape the sound
     3. Connect to masterGain (then to speakers)
     4. Save the source to allMusicNodes (so we can stop it later)
*/

/* ── SOUND 1: LOFI BEATS ──
   Creates a warm, low drone sound with two slightly
   detuned oscillators (like a cello or bass hum) plus
   a soft brown noise layer. This mimics lofi music.
*/
function makeLofi(ctx) {
  // ── Brown noise layer (soft background rumble) ──
  // Brown noise = random samples averaged with previous ones
  // Result: a smooth, low rumble (calmer than white noise)
  let bufferSize = ctx.sampleRate * 4; // 4 seconds of audio data
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0); // get the array to fill

  let lastSample = 0;
  for (let i = 0; i < bufferSize; i++) {
    let randomValue = Math.random() * 2 - 1; // random number: -1 to +1
    data[i] = (lastSample + 0.02 * randomValue) / 1.02; // blend with previous
    lastSample = data[i];
    data[i] *= 3.5; // make it louder
  }

  let noiseSource = ctx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true; // loop forever

  // Low-pass filter: only lets low frequencies through
  // This makes the noise sound warm/muffled instead of harsh
  let noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 400; // only let frequencies below 400Hz through

  let noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.08; // keep it quiet (it's a background layer)

  // Connect the chain: source → filter → gain → master
  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);
  noiseSource.start();
  allMusicNodes.push(noiseSource); // save so we can stop it later

  // ── Two drone oscillators (the "music" part) ──
  // Two oscillators tuned very slightly differently create
  // a natural-sounding "beat" as the waves interfere with each other
  let frequencies = [110, 110.5]; // A2 and slightly sharp A2

  frequencies.forEach(function (freq) {
    let osc = ctx.createOscillator();
    osc.type = "sawtooth"; // sawtooth sounds warm/rich (like a cello)
    osc.frequency.value = freq;

    // Filter to smooth out the harsh sawtooth edges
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

  // ── Simple repeating melody (the "lofi" feel) ──
  // We schedule a series of short notes at musical intervals
  // This creates a simple, calm, repeating pattern
  let melodyNotes = [
    261.6, // C4
    293.7, // D4
    329.6, // E4
    349.2, // F4
    392.0, // G4
    349.2, // F4
    329.6, // E4
    293.7, // D4
  ];

  let noteDuration = 0.9; // each note lasts 0.9 seconds
  let noteGap = 0.05; // tiny gap between notes

  // Schedule the melody to repeat
  function scheduleMelody(startTime) {
    melodyNotes.forEach(function (noteFreq, index) {
      let noteStart = startTime + index * (noteDuration + noteGap);

      let osc = ctx.createOscillator();
      let gain = ctx.createGain();

      osc.type = "sine"; // sine sounds soft and pure
      osc.frequency.value = noteFreq;

      // Envelope: fade in fast, fade out slowly
      gain.gain.setValueAtTime(0, noteStart);
      gain.gain.linearRampToValueAtTime(0.06, noteStart + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, noteStart + noteDuration);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(noteStart);
      osc.stop(noteStart + noteDuration);
    });

    // Schedule the melody to repeat after all notes have played
    let totalLength = melodyNotes.length * (noteDuration + noteGap);
    setTimeout(function () {
      if (isMusicPlaying && selectedSound === "lofi") {
        scheduleMelody(ctx.currentTime + 0.1);
      }
    }, totalLength * 1000);
  }

  scheduleMelody(ctx.currentTime + 0.5);
}

/* ── SOUND 2: RAIN ──
   Simulates the sound of rain by using filtered white noise.
   White noise = completely random signal (like TV static)
   Filtered through a band-pass filter → sounds like rain!
   We also add occasional "heavy rain" bursts.
*/
function makeRain(ctx) {
  // ── Main rain layer (constant soft rain) ──
  let bufferSize = ctx.sampleRate * 3;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);

  // White noise: fully random samples
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  let rainSource = ctx.createBufferSource();
  rainSource.buffer = noiseBuffer;
  rainSource.loop = true;

  // Band-pass filter: lets only a range of frequencies through
  // This makes it sound more like rain than static
  let rainFilter = ctx.createBiquadFilter();
  rainFilter.type = "bandpass";
  rainFilter.frequency.value = 1200; // centre frequency
  rainFilter.Q.value = 0.3; // Q controls how wide the band is

  // Second filter for more texture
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

  // ── Heavy rain bursts (occasional louder splashes) ──
  // Every few seconds, briefly increase the volume
  function addRainBurst() {
    if (!isMusicPlaying || selectedSound !== "rain") return;

    // Random time: next burst in 3 to 8 seconds
    let nextBurst = 3000 + Math.random() * 5000;

    setTimeout(function () {
      if (!isMusicPlaying || selectedSound !== "rain") return;

      // Ramp up volume quickly, then back down
      let now = ctx.currentTime;
      rainGain.gain.linearRampToValueAtTime(0.8, now + 0.3);
      rainGain.gain.linearRampToValueAtTime(0.5, now + 1.5);

      addRainBurst(); // schedule the next burst
    }, nextBurst);
  }

  addRainBurst(); // start the burst cycle

  // ── Low rumble (sounds like distant thunder / room resonance) ──
  let rumbleSource = ctx.createBufferSource();
  rumbleSource.buffer = noiseBuffer;
  rumbleSource.loop = true;

  let rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 100; // very low frequencies only

  let rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0.12;

  rumbleSource.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(masterGain);
  rumbleSource.start();
  allMusicNodes.push(rumbleSource);
}

/* ── SOUND 3: WHITE NOISE ──
   The simplest sound — pure random noise, slightly filtered.
   Many people find this the best for concentration because
   it masks all other distracting sounds.
*/
function makeWhiteNoise(ctx) {
  let bufferSize = ctx.sampleRate * 2; // 2 seconds, looped
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);

  // Fill with random values → pure white noise
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  let source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;

  // Gentle high-cut filter so it doesn't sound too harsh/sharp
  let filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 6000; // cut off very high frequencies

  let gain = ctx.createGain();
  gain.gain.value = 0.4;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
  allMusicNodes.push(source);
}

/* ── SOUND 4: FOREST ──
   Simulates a quiet forest by layering:
   - Soft wind (low filtered noise)
   - Bird chirps (short high-pitched tones at random intervals)
*/
function makeForest(ctx) {
  // ── Wind layer (soft, low rumble) ──
  let bufferSize = ctx.sampleRate * 3;
  let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  let data = noiseBuffer.getChannelData(0);

  // Pink-ish noise: blend of white noise and brown noise
  let lastSample = 0;
  for (let i = 0; i < bufferSize; i++) {
    let white = Math.random() * 2 - 1;
    let brown = (lastSample + 0.02 * white) / 1.02;
    lastSample = brown;
    data[i] = (white * 0.3 + brown * 0.7) * 2; // blend 30% white, 70% brown
  }

  let windSource = ctx.createBufferSource();
  windSource.buffer = noiseBuffer;
  windSource.loop = true;

  // Band-pass: keeps the wind-frequency range (not too low, not too high)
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

  // ── Wind gusts (volume rises and falls slowly) ──
  // This makes the wind feel natural and moving
  function windGust() {
    if (!isMusicPlaying || selectedSound !== "forest") return;

    let now = ctx.currentTime;
    let gustVol = 0.1 + Math.random() * 0.2; // random between 0.1 and 0.3
    let gustLen = 2 + Math.random() * 4; // random 2–6 seconds

    windGain.gain.linearRampToValueAtTime(gustVol, now + gustLen / 2);
    windGain.gain.linearRampToValueAtTime(0.12, now + gustLen);

    // Schedule next gust
    setTimeout(windGust, gustLen * 1000);
  }
  windGust();

  // ── Bird chirps ──
  // Short, high-pitched tones played at random intervals
  // Each chirp = a quick sine wave that goes up in pitch
  function chirp() {
    if (!isMusicPlaying || selectedSound !== "forest") return;

    // Random time until next chirp: 2 to 7 seconds
    let nextChirp = 2000 + Math.random() * 5000;

    setTimeout(function () {
      if (!isMusicPlaying || selectedSound !== "forest") return;

      // Make 1 to 3 quick chirp sounds in a row (like a real bird)
      let chirpCount = Math.floor(Math.random() * 3) + 1;

      for (let i = 0; i < chirpCount; i++) {
        let osc = ctx.createOscillator();
        let gain = ctx.createGain();

        // Random high frequency (bird-like: 2000–5000 Hz)
        let startFreq = 2000 + Math.random() * 3000;
        let endFreq = startFreq + 500 + Math.random() * 500;

        osc.type = "sine";
        osc.frequency.setValueAtTime(startFreq, ctx.currentTime + i * 0.12);
        osc.frequency.linearRampToValueAtTime(
          endFreq,
          ctx.currentTime + i * 0.12 + 0.08,
        );

        // Very short sound: fade in/out quickly
        let startTime = ctx.currentTime + i * 0.12;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.04, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.1);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(startTime);
        osc.stop(startTime + 0.15);
      }

      chirp(); // schedule the next set of chirps
    }, nextChirp);
  }

  chirp(); // start the chirp cycle
}

/* ====================================================
   8. THEME (Dark / Light mode)
==================================================== */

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

/* ====================================================
   9. SAVE & LOAD (localStorage)
==================================================== */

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

/* ====================================================
   10. START THE APP
==================================================== */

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

  // Restore the selected sound button highlight
  getEl("btn-" + selectedSound).classList.add("selected");

  // Restore volume slider position
  getEl("volume-slider").value = currentVolume;

  // Apply theme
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
  // If no saved data, the landing page stays visible
}

// ── Keyboard shortcuts ──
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

// ── Boot ──
initApp();
