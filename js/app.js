// Swalekh — main exam flow, designed for a student who cannot see the screen.
// Hold Space and speak. Sentences starting with "Swalekh" are commands; everything else is written word for word.
// Swalekh replies the way a polite human scribe would, confirms every change by sound or speech,
// and the student can always ask where she is, how much time is left, and hear everything back.
(function () {
  const P = window.SWALEKH_PAPER;
  const C = window.SwalekhCommands;
  const S = window.SwalekhStore;
  const { Listener, Speaker, recognitionSupported } = window.SwalekhSpeech;

  const DEMO = new URLSearchParams(location.search).has("demo");
  const IN_PREVIEW = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  const FULL_MS = (P.baseMinutes + (P.baseMinutes / 60) * P.extraPerHour) * 60000;
  const DURATION_MS = DEMO ? 4 * 60000 : FULL_MS;
  const TIME_MARKS = DEMO ? [3, 2, 1, 0.5] : [60, 45, 30, 15, 5, 1]; // minutes left, spoken
  const WARN_FROM_MS = DEMO ? 60000 : 5 * 60000;
  const LOW_CONFIDENCE = 0.55;
  const RATES = [0.8, 0.9, 1, 1.15, 1.3, 1.5];
  const SETUP_ORDER = ["setup-lang", "setup-name", "setup-roll", "setup-confirm", "setup-practice"];
  const VOICE_PHASES = ["setup-lang", "setup-name", "setup-roll", "setup-confirm", "setup-practice", "practice", "exam"];

  // The practice round teaches the four things every student needs: write, hear, undo, orient.
  const PRACTICE_QUESTION = { id: "अभ्यास", marks: 0, lang: "hi-IN", text: "अभ्यास: कोई भी एक वाक्य बोलिए।", textHi: "अभ्यास: कोई भी एक वाक्य बोलिए।", textEn: "Practice: say any one sentence." };
  const PRACTICE_EXPECT = ["dictation", "readAnswer", "undo", "status"];
  const PRACTICE_OK = ["readAnswer", "readQuestion", "readIn", "undo", "deleteLast", "changeLine", "status", "help",
    "deleteAfter", "deleteBefore", "deletePhrase", "replacePhrase", "clearAnswer", "readbackShort", "bigText", "normalText",
    "repeat", "slower", "faster", "changeVoice", "readbackOn", "readbackOff", "time", "skipPractice", "empty"];
  const PRACTICE_SAY_HI = [
    "पहला: स्पेस दबाकर रखिए और कोई भी एक वाक्य बोलिए, जैसे: आज मौसम अच्छा है। फिर स्पेस छोड़ दीजिए।",
    "बहुत अच्छा, लिख लिया। मुझसे वैसे ही बात कीजिए जैसे किसी लेखक से करते हैं। दूसरा: अपना लिखा सुनने के लिए बोलिए: मेरा उत्तर पढ़ के सुनाओ।",
    "तीसरा: अब इसे हटाने के लिए बोलिए: अनडू। कोई भी गलती हो, यही बोलना है। पूरा उत्तर काटकर फिर से लिखना हो, तो बोलिए: पूरा उत्तर मिटाओ।",
    "चौथा: परीक्षा में कभी भी पूछिए: मैं कहाँ हूँ। अभी बोलकर देखिए।",
    "अभ्यास पूरा। जो कहना हो, सीधे कहिए, जैसे: अगले प्रश्न पर चलो, चौथे प्रश्न पर चलो, या कितना समय बचा है। अगर कभी कोई बात गलती से लिख जाए, तो बोलिए: अनडू। और जिस बात को बिल्कुल नहीं लिखवाना, उसे स्पेस की जगह C दबाकर बोलिए। क्या बोल सकते हैं, यह जानने के लिए पूछिए: मदद। परीक्षा शुरू करने के लिए हाँ बोलिए।"
  ];
  const PRACTICE_SAY_EN = [
    "First: hold Space and say any one sentence, like: The weather is nice today. Then let go of Space.",
    "Very good, I've written it. Talk to me just as you would to a human scribe. Second: to hear what you wrote, say: read my answer.",
    "Third: to take it back, say: undo. Whatever the mistake, that is all you need to say. To cross out the whole answer and start again, say: clear the whole answer.",
    "Fourth: during the exam you can ask any time: where am I? Try it now.",
    "Practice done. Just say what you need, like: next question, go to question four, or how much time is left? If something gets written by mistake, say: undo. Anything you never want written, say it while holding C instead of Space. To hear what you can say, ask: help. Say yes to start the exam."
  ];
  const practiceLine = i => L(PRACTICE_SAY_HI[i], PRACTICE_SAY_EN[i]);

  const listener = new Listener();
  const speaker = new Speaker();
  const $ = id => document.getElementById(id);

  let state = S.loadState();
  if (!state || state.version !== 3) state = freshState(); // older saved exams used a different shape
  // A teacher changed the paper since this exam was saved: start fresh instead of mixing answers.
  if (state.answers.length !== P.questions.length) state = freshState();
  if (!state.skipped) state.skipped = P.questions.map(() => false);
  // Read-back used to be on/off. Now a short echo is the default, so the student always knows what was written.
  if (typeof state.settings.readback !== "string") state.settings.readback = state.settings.readback ? "full" : "short";
  let pending = null;            // a question Swalekh is waiting for an answer to
  let talkMode = "auto";         // "auto" (wake word decides) or "command" (C key held)
  let queuedAnnouncement = null; // announcements wait until the student stops speaking
  let lastSpoken = [];           // for "repeat that"
  let peakLevel = 0;             // loudest mic level during the current hold
  let freshLine = null;          // highlight the line that was just written
  let freshStart = null;         // where the words just written begin, so they can appear like ink
  let shownQuestion = null;      // the question last drawn, to slide in a new one
  let reviewing = -1;            // question being read during review

  function freshState() {
    return {
      version: 3,
      phase: "welcome",
      mode: "mixed",
      student: { name: "", roll: "" },
      current: 0,
      answers: P.questions.map(() => ({ text: "", history: [] })),
      skipped: P.questions.map(() => false),   // left empty on purpose, to come back to
      practice: { text: "", history: [], step: 0 },
      practiceDone: false,
      startedAt: null,
      durationMs: DURATION_MS,
      announced: {},
      tipsShown: {},
      dictationPaused: false,
      rateIndex: 2,
      settings: { readback: "short", tips: true, voiceHi: null, voiceEn: null }, // readback: off | short | full
      micStatus: "unknown",
      listening: false,
      log: [],
      submittedAt: null
    };
  }

  // ---------- small helpers ----------
  const hi = text => ({ text, lang: "hi-IN" });
  const en = text => ({ text, lang: "en-IN" });
  // Swalekh replies in the student's language: English if she chose English, Hindi (with English terms) otherwise.
  const EN = () => state && state.mode === "en";
  const L = (hiText, enText) => (EN() ? en(enText) : hi(hiText));
  const pick = (hiText, enText) => (EN() ? enText : hiText);
  // Board papers are printed in both languages: read and show each question in the language the student chose.
  const qPart = q => state && state.mode === "en" && q.textEn ? { text: q.textEn, lang: "en-IN" }
    : state && state.mode === "hi" && q.textHi ? { text: q.textHi, lang: "hi-IN" }
    : { text: q.text, lang: q.lang };
  const lines = n => pick(`${n} ${n > 1 ? "लाइनें" : "लाइन"}`, `${n} ${n > 1 ? "lines" : "line"}`);
  const guessLang = text => (/[ऀ-ॿ]/.test(text) ? "hi-IN" : "en-IN");
  // Answer text read aloud: maths symbols are turned back into words ("x²" is heard as "x squared").
  const spoken = text => ({ text: C.speakMaths(text), lang: guessLang(text) });
  const recognitionLang = () => (state.mode === "en" ? "en-IN" : "hi-IN");
  const inPractice = () => state.phase === "practice";
  const answer = () => (inPractice() ? state.practice : state.answers[state.current]);
  const question = () => (inPractice() ? PRACTICE_QUESTION : P.questions[state.current]);
  const save = () => S.saveState(state);
  const openDialog = () => ["helpDialog", "settingsDialog"].find(id => !$(id).hidden);

  function applyVoiceSettings() {
    speaker.rate = RATES[state.rateIndex] || 1;
    speaker.preferred = { hi: state.settings.voiceHi, en: state.settings.voiceEn };
  }
  applyVoiceSettings();

  function say(parts) {
    const list = (Array.isArray(parts) ? parts : [parts]).filter(p => p && p.text);
    lastSpoken = list;
    $("status").textContent = list.map(p => p.text).join(" ");
    // While Swalekh speaks, the eyes-closed screen breathes softly, so people watching can follow along.
    document.body.classList.add("speaking");
    return speaker.say(list).then(done => {
      if (lastSpoken === list) document.body.classList.remove("speaking");
      return done;
    });
  }

  // ---------- eyes-closed mode ----------
  // The screen goes dark, so a judge, a teacher or a parent uses Swalekh exactly as Kavya does: by voice alone.
  function toggleCurtain(on) {
    const next = on === undefined ? !document.body.classList.contains("curtain") : on;
    document.body.classList.toggle("curtain", next);
    tone(next ? "start" : "stop");
    // Before a language is chosen (usually a visitor trying it), Swalekh explains in English.
    const Lc = (h, e) => (state.mode ? L(h, e) : en(e));
    say(next
      ? Lc("आँखें बंद मोड। अब स्क्रीन पूरी तरह अंधेरी है, जैसे काव्या के लिए। स्पेस दबाकर रखिए और मुझसे बात कीजिए। स्क्रीन वापस लाने के लिए E दबाइए।",
          "Eyes-closed mode. The screen is dark now, just as it is for Kavya. Hold Space and talk to me. Press E to open your eyes.")
      : Lc("स्क्रीन वापस आ गई।", "The screen is back."));
  }

  // ---------- low-vision mode ----------
  function setBigText(on) {
    state.settings.big = on;
    save(); render();
    return say(on
      ? L("जी, अब अक्षर बड़े हैं और रंग गहरे, कम देखने वालों के लिए। वापस करने के लिए बोलिए: छोटा करो।", "Okay, the text is bigger now, with high contrast for low vision. To go back, say: make it smaller.")
      : L("जी, अक्षर सामान्य आकार में।", "Okay, the text is back to normal size."));
  }

  function addLog(entry) {
    state.log.push(Object.assign({ t: Date.now(), q: inPractice() ? 0 : state.current + 1 }, entry));
    if (state.log.length > 500) state.log.shift();
  }

  // Short sounds so a blind student always knows what happened.
  function tone(kind) {
    const notes = {
      start: [[660, 0, .09], [880, .09, .11]],
      stop: [[880, 0, .09], [560, .09, .12]],
      saved: [[1320, 0, .06]],
      error: [[220, 0, .25]],
      warn: [[988, 0, .1], [988, .18, .1], [988, .36, .1]],
      done: [[523, 0, .12], [659, .12, .12], [784, .24, .2]]
    }[kind];
    if (!notes) return;
    try {
      const ctx = tone.ctx || (tone.ctx = new (window.AudioContext || window.webkitAudioContext)());
      if (ctx.state === "suspended") ctx.resume();
      notes.forEach(([freq, at, len]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + at;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + len + 0.02);
      });
    } catch (e) { /* sound is optional */ }
  }

  function remainingMs() {
    if (!state.startedAt) return state.durationMs;
    return Math.max(0, state.startedAt + state.durationMs - Date.now());
  }

  // Minutes and seconds, e.g. 79:58, so the clock stays short enough to read at a glance.
  function formatClock(ms) {
    const total = Math.ceil(ms / 1000);
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }

  function spokenTime(ms) {
    const plural = (n, one) => `${n} ${one}${n > 1 ? "s" : ""}`;
    if (ms < 60000) { const sec = Math.max(1, Math.ceil(ms / 1000)); return pick(`${sec} सेकंड`, plural(sec, "second")); }
    const mins = Math.ceil(ms / 60000);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (EN()) return h && m ? `${plural(h, "hour")} ${plural(m, "minute")}` : h ? plural(h, "hour") : plural(m, "minute");
    if (h && m) return `${h} घंटा ${m} मिनट`;
    if (h) return `${h} घंटा`;
    return `${m} मिनट`;
  }

  const unanswered = () => state.answers.map((a, i) => (a.text.trim() ? null : i + 1)).filter(Boolean);
  const isSkipped = i => state.skipped[i] && !state.answers[i].text.trim();

  // "Prashn 2 baad ke liye rakha hai. Prashn 4 abhi khaali hai." — like a scribe keeping track.
  function describeEmpty(excludeCurrent) {
    const empty = unanswered().filter(n => !(excludeCurrent && n === state.current + 1));
    if (!empty.length) return "";
    const skipped = empty.filter(n => isSkipped(n - 1));
    const fresh = empty.filter(n => !isSkipped(n - 1));
    const parts = [];
    const list = a => a.join(EN() ? " and " : ", ");
    if (skipped.length) parts.push(pick(`प्रश्न ${list(skipped)} बाद के लिए रखा है।`, `${skipped.length > 1 ? "Questions" : "Question"} ${list(skipped)} ${skipped.length > 1 ? "were" : "was"} kept for later.`));
    if (fresh.length) parts.push(pick(`प्रश्न ${list(fresh)} अभी खाली ${fresh.length > 1 ? "हैं" : "है"}।`, `${fresh.length > 1 ? "Questions" : "Question"} ${list(fresh)} ${fresh.length > 1 ? "are" : "is"} still empty.`));
    return parts.join(" ");
  }
  const lineCount = () => C.sentences(answer().text).length;

  function joinText(existing, chunk) {
    if (!existing) return chunk;
    if (/\n$/.test(existing) || /^\n/.test(chunk)) return existing + chunk;
    return existing + " " + chunk;
  }

  function pushHistory() {
    const a = answer();
    a.history.push(a.text);
    if (a.history.length > 50) a.history.shift();
  }

  // ---------- rendering ----------
  function render() {
    document.body.dataset.phase = state.phase;
    document.body.classList.toggle("big", !!state.settings.big);
    $("student").textContent = state.student.name ? `${state.student.name} · Roll ${state.student.roll}` : "";
    $("paperTitle").textContent = P.title + (DEMO ? " · demo timer" : "");
    $("pausedBadge").hidden = !state.dictationPaused;
    renderTimer();
    renderDots();
    renderStepper();
    renderPractice();
    renderQuestionList();
    renderCurrent();
    renderSheet();
    if (!$("reviewDialog").hidden) renderReview();
  }

  function renderTimer() {
    const ms = state.phase === "submitted" && state.submittedAt
      ? Math.max(0, state.startedAt + state.durationMs - state.submittedAt)
      : remainingMs();
    $("timer").textContent = state.phase === "submitted" ? "Done" : formatClock(ms);
    const ring = $("ringFill");
    const circumference = 2 * Math.PI * 52;
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference * (1 - ms / state.durationMs);
    document.querySelector(".clock").classList.toggle("warn", state.phase === "exam" && ms <= WARN_FROM_MS);
  }

  function renderDots() {
    const dots = $("progressDots");
    dots.innerHTML = "";
    if (state.phase !== "exam") return;
    P.questions.forEach((q, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.className = "dot" + (i === state.current ? " current" : "") + (state.answers[i].text.trim() ? " answered" : "") + (isSkipped(i) ? " skipped" : "");
      b.textContent = q.id;
      b.setAttribute("aria-label", `Question ${q.id}`);
      b.onclick = () => goTo(i);
      li.appendChild(b);
      dots.appendChild(li);
    });
  }

  function renderStepper() {
    const idx = SETUP_ORDER.indexOf(state.phase);
    document.querySelectorAll(".stepper li").forEach((li, i) => {
      li.classList.toggle("done", idx > i);
      li.classList.toggle("now", idx === i);
    });
    if (state.phase === "setup-confirm") {
      $("confirmText").textContent = `${state.student.name} · Roll ${state.student.roll}`;
    }
  }

  function renderPractice() {
    $("practiceBanner").hidden = !inPractice();
    document.querySelectorAll("#practiceSteps li").forEach((li, i) => {
      li.classList.toggle("done", state.practice.step > i);
      li.classList.toggle("now", state.practice.step === i);
    });
  }

  function renderQuestionList() {
    const list = $("questionList");
    list.innerHTML = "";
    P.questions.forEach((q, i) => {
      const lines = C.sentences(state.answers[i].text).length;
      const label = i === state.current ? "Writing now"
        : lines ? `${lines} line${lines > 1 ? "s" : ""}`
        : isSkipped(i) ? "Skipped · come back" : "Not started";
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.className = "q-item" + (i === state.current ? " current" : "") + (lines ? " answered" : "") + (isSkipped(i) ? " skipped" : "");
      btn.innerHTML = `<span class="q-num">${q.id}</span><span class="q-state"></span><span class="q-marks">${q.marks} marks</span>`;
      btn.querySelector(".q-state").textContent = label;
      btn.setAttribute("aria-label", `Question ${q.id}, ${label}`);
      btn.onclick = () => { if (state.phase === "exam") goTo(i); };
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function renderCurrent() {
    const q = question();
    $("qLabel").textContent = inPractice()
      ? "Practice question · not part of the exam"
      : `Question ${q.id} of ${P.questions.length} · ${q.marks} marks`;
    $("qText").textContent = qPart(q).text;
    $("qText").lang = qPart(q).lang.split("-")[0];
    const n = lineCount();
    $("lineCount").textContent = n ? `${n} line${n > 1 ? "s" : ""}` : "";
    // A new question slides in, so a sighted helper sees the move the student hears.
    const qKey = (inPractice() ? "p" : state.current);
    if (shownQuestion !== null && shownQuestion !== qKey) {
      const dir = typeof shownQuestion === "number" && typeof qKey === "number" && qKey < shownQuestion ? "slide-prev" : "slide-next";
      document.querySelectorAll(".question, .booklet").forEach(el => {
        el.classList.remove("slide-next", "slide-prev");
        void el.offsetWidth;
        el.classList.add(dir);
      });
    }
    shownQuestion = qKey;
    const box = $("answer");
    box.innerHTML = "";
    const text = answer().text;
    const tokens = C.tokenize(text);
    if (!tokens.some(t => t.trim())) {
      box.innerHTML = '<p class="placeholder">Hold Space and speak. Your words will appear here exactly as you say them.</p>';
      return;
    }
    let count = 0;
    let pos = 0;
    let inkIndex = 0;
    tokens.forEach(tok => {
      const at = text.indexOf(tok, pos);
      const start = at < 0 ? pos : at;
      pos = start + tok.length;
      if (/^\n+$/.test(tok)) { const gap = document.createElement("div"); gap.className = "gap"; box.appendChild(gap); return; }
      if (!tok.trim()) return;
      count++;
      const line = document.createElement("div");
      line.className = "line" + (freshLine === count ? " fresh" : "");
      line.lang = guessLang(tok).split("-")[0];
      const no = document.createElement("span");
      no.className = "line-no";
      no.textContent = count;
      line.appendChild(no);
      const shown = tok.trim();
      const shownStart = start + (tok.length - tok.trimStart().length);
      const cut = freshStart == null ? shown.length : Math.min(shown.length, Math.max(0, freshStart - shownStart));
      if (cut > 0) line.appendChild(document.createTextNode(shown.slice(0, cut)));
      // Words just spoken appear one by one, like ink from a pen.
      if (cut < shown.length) {
        shown.slice(cut).split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { line.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement("span");
          w.className = "ink";
          w.style.animationDelay = Math.min(inkIndex++ * 70, 2400) + "ms";
          w.textContent = part;
          line.appendChild(w);
        });
      }
      box.appendChild(line);
    });
    freshLine = null;
    freshStart = null;
  }

  function renderReview() {
    const list = $("reviewList");
    list.innerHTML = "";
    const left = unanswered();
    $("reviewKicker").textContent = left.length
      ? `${left.length} question${left.length > 1 ? "s" : ""} still empty`
      : "Every question has an answer";
    P.questions.forEach((q, i) => {
      const text = state.answers[i].text.trim();
      const li = document.createElement("li");
      li.className = (text ? "" : "empty") + (reviewing === i ? " reading" : "");
      li.innerHTML = '<span class="r-num"></span><span class="r-q"></span><span class="r-a"></span>';
      li.querySelector(".r-num").textContent = q.id;
      li.querySelector(".r-q").textContent = qPart(q).text;
      li.querySelector(".r-a").textContent = text || ((isSkipped(i) ? "Skipped for later" : "Empty") + " — say “Swalekh, prashn " + q.id + " par jao” to answer it");
      li.onclick = () => { closeReview(); goTo(i); };
      list.appendChild(li);
    });
  }

  function renderSheet() {
    if (state.phase !== "submitted") return;
    $("sheetName").textContent = state.student.name || "—";
    $("sheetRoll").textContent = state.student.roll || "—";
    $("sheetDate").textContent = new Date(state.submittedAt || Date.now()).toLocaleString("en-IN");
    $("sheetPaper").textContent = P.title;
    const body = $("sheetAnswers");
    body.innerHTML = "";
    P.questions.forEach((q, i) => {
      const sec = document.createElement("section");
      sec.className = "sheet-q";
      const h = document.createElement("h3");
      h.textContent = `Q${q.id}. ${qPart(q).text} (${q.marks} marks)`;
      const p = document.createElement("p");
      p.className = "sheet-answer";
      p.textContent = state.answers[i].text.trim() || "(Not answered)";
      sec.append(h, p);
      body.appendChild(sec);
    });
  }

  const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // Microphone level drawn as a ring of bars around the talk button.
  function drawLevel() {
    const canvas = $("level");
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    if (listener.active) {
      const level = listener.level();
      peakLevel = Math.max(peakLevel, level);
      const bars = 36;
      const t = performance.now() / 300;
      ctx.strokeStyle = talkMode === "command" ? "#2340d8" : "#e4572e";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2;
        const wobble = 0.55 + 0.45 * Math.sin(t + i * 0.9);
        const len = 4 + level * 14 * wobble;
        const r = 44;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a) * (r + len), cy + Math.sin(a) * (r + len));
        ctx.stroke();
      }
    } else if (document.body.classList.contains("speaking") && !reduceMotion) {
      // Swalekh is talking: a calm wave so everyone in the room can see whose turn it is.
      const bars = 36, t = performance.now() / 260;
      ctx.strokeStyle = "rgba(35, 64, 216, .55)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2;
        const len = 3 + 9 * (0.5 + 0.5 * Math.sin(t + i * 0.7)) * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 1.3));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
        ctx.lineTo(cx + Math.cos(a) * (44 + len), cy + Math.sin(a) * (44 + len));
        ctx.stroke();
      }
    }
    requestAnimationFrame(drawLevel);
  }

  // ---------- speaking to the student, like a human scribe ----------
  function announceQuestion(prefix) {
    const q = question();
    const n = lineCount();
    const parts = [];
    if (prefix) parts.push(spoken(prefix));
    parts.push(L(`प्रश्न ${q.id}, ${P.questions.length} में से। ${q.marks} अंक।`, `Question ${q.id} of ${P.questions.length}. ${q.marks} marks.`), qPart(q));
    if (n) parts.push(L(`इस उत्तर में पहले से ${n} लाइनें लिखी हैं।`, `${lines(n)} already written in this answer.`));
    parts.push(L(`${spokenTime(remainingMs())} बचे हैं।`, `${spokenTime(remainingMs())} left.`));
    return say(parts);
  }

  // "Explain in English" / "Hindi mein padho": the question again in the other language of the paper.
  function readQuestionIn(lang) {
    const q = question();
    const txt = lang === "en" ? (q.textEn || q.text) : (q.textHi || q.text);
    const pre = lang === "en" ? { text: `Question ${q.id}, in English.`, lang: "en-IN" } : { text: `प्रश्न ${q.id}, हिंदी में।`, lang: "hi-IN" };
    return say([pre, { text: txt, lang: guessLang(txt) }]);
  }

  function readQuestionOnly() {
    const q = question();
    if (inPractice()) return say([L("यह अभ्यास का प्रश्न है:", "This is the practice question:"), qPart(q)]);
    return say([L(`जी। प्रश्न ${q.id}, ${q.marks} अंक।`, `Question ${q.id}, ${q.marks} marks.`), qPart(q)]);
  }

  function answerParts(text) {
    const parts = [];
    C.sentences(text).forEach((s, i) => { parts.push(L(`लाइन ${i + 1}.`, `Line ${i + 1}.`)); parts.push(spoken(s)); });
    return parts;
  }

  function readAnswer(qNumber) {
    if (qNumber && !inPractice()) {
      const i = qNumber - 1;
      if (i < 0 || i >= P.questions.length) { tone("error"); return say(L(`प्रश्न ${qNumber} इस पेपर में नहीं है।`, `There is no question ${qNumber} in this paper.`)); }
      const text = state.answers[i].text;
      if (!text.trim()) return say(L(`प्रश्न ${qNumber} का उत्तर अभी खाली है।`, `The answer to question ${qNumber} is still empty.`));
      return say([L(`जी, सुनिए। प्रश्न ${qNumber} का उत्तर।`, `Okay, listen. Answer to question ${qNumber}.`), ...answerParts(text)]);
    }
    const n = lineCount();
    if (!n) return say(L(inPractice() ? "अभी कुछ नहीं लिखा है।" : `प्रश्न ${question().id} का उत्तर अभी खाली है।`, inPractice() ? "Nothing is written yet." : `The answer to question ${question().id} is still empty.`));
    return say([L(`जी, सुनिए। ${n} ${n > 1 ? "लाइनें" : "लाइन"}।`, `Okay, listen. ${lines(n)}.`), ...answerParts(answer().text)]);
  }

  function statusReport() {
    if (inPractice()) {
      return say(L("यह अभ्यास है। परीक्षा में यह कमांड बताएगी कि आप किस प्रश्न पर हैं, उत्तर में कितनी लाइनें हैं, कितना समय बचा है, और कौन से प्रश्न खाली हैं।", "This is practice. In the exam this tells you which question you're on, how many lines you've written, how much time is left, and which questions are empty."));
    }
    const others = describeEmpty(true);
    const n = lineCount();
    return say([
      L(`जी। आप प्रश्न ${state.current + 1} पर हैं, ${P.questions.length} में से।`, `You are on question ${state.current + 1} of ${P.questions.length}.`),
      L(n ? `इस उत्तर में ${n} लाइनें हैं।` : "इस प्रश्न का उत्तर अभी खाली है।", n ? `This answer has ${lines(n)}.` : "This answer is still empty."),
      L(`${spokenTime(remainingMs())} बचे हैं।`, `${spokenTime(remainingMs())} left.`),
      L(others || "बाकी सभी प्रश्नों के उत्तर लिखे गए हैं।", others || "All the other questions are answered."),
      L(state.dictationPaused ? "लिखना अभी रुका हुआ है।" : "", state.dictationPaused ? "Writing is paused." : "")
    ]);
  }

  function helpText() {
    if (EN()) return say([
      en("Talk to me just as you would to a human scribe. You don't need to say Swalekh."),
      en("To dictate, hold Space, speak, then let go. After writing I'll read back the last few words."),
      en("To listen: read my answer, or read the question again."),
      en("To fix mistakes: undo. Remove the last line. Remove the line after oxygen. Or clear the whole answer."),
      en("To move: next question, go to question four, or skip this one."),
      en("You can ask: where am I, how much time is left, which questions are left. At the end: review, then submit."),
      en("For maths and science, just say it: x squared plus two x equals five, or H two O. I write the symbols and read them back in words."),
      en("To change the speed or the voice, say: settings. For bigger, high-contrast text, say: make it bigger."),
      en("Anything you never want written, say it while holding C. To hear this again, say: help.")
    ]);
    return say([
      hi("जी। मुझसे वैसे ही बात कीजिए जैसे किसी लेखक से। स्वलेख बोलना ज़रूरी नहीं।"),
      hi("उत्तर लिखवाने के लिए स्पेस दबाकर रखिए, बोलिए, फिर छोड़िए। मैं लिखने के बाद आखिरी शब्द सुनाऊँगा।"),
      hi("सुनने के लिए: मेरा उत्तर सुनाओ, या प्रश्न दोबारा पढ़ो।"),
      hi("गलती हो तो: अनडू। आखिरी लाइन हटाओ। ऑक्सीजन के बाद वाली लाइन हटाओ। या पूरा उत्तर मिटाओ।"),
      hi("आगे पीछे जाने के लिए: अगले प्रश्न पर चलो, चौथे प्रश्न पर चलो, या इसे बाद में करेंगे।"),
      hi("पूछ सकते हैं: मैं कहाँ हूँ, कितना समय बचा है, कौन से प्रश्न बाकी हैं। आखिर में: सब सुनाओ, फिर सबमिट।"),
      hi("गणित और विज्ञान बोलकर लिखिए: x स्क्वायर प्लस 2x बराबर 5, या H two O। मैं इन्हें चिह्नों में लिखूँगा और पढ़ते समय शब्दों में सुनाऊँगा।"),
      hi("आवाज़ की गति या आवाज़ बदलनी हो तो बोलिए: सेटिंग्स। बड़े और गहरे अक्षरों के लिए बोलिए: बड़ा करो।"),
      hi("जिस बात को बिल्कुल नहीं लिखवाना, उसे C दबाकर बोलिए। यह मदद दोबारा सुनने के लिए: मदद।")
    ]);
  }

  // Voice settings by voice: a blind student never needs the settings screen.
  function settingsMenu() {
    pending = { type: "settings" };
    if (EN()) {
      const rb = { short: "the last few words", full: "the whole line", off: "nothing" }[state.settings.readback];
      return say(en(`Voice settings. The speed is ${["very slow", "slow", "normal", "a little fast", "fast", "very fast"][state.rateIndex]}, and after writing I read back ${rb}. `
        + "Say: slower, faster, another voice, read the whole line, read a little, or don't read back. When you're done, say: done."));
    }
    const rb = { short: "आखिरी कुछ शब्द", full: "पूरी लाइन", off: "कुछ नहीं" }[state.settings.readback];
    return say(hi(`जी, आवाज़ की सेटिंग। अभी गति ${["बहुत धीमी", "धीमी", "सामान्य", "थोड़ी तेज़", "तेज़", "बहुत तेज़"][state.rateIndex]} है, और लिखने के बाद ${rb} सुनाया जाता है। `
      + "बोलिए: धीरे, तेज़, दूसरी आवाज़, पूरी लाइन सुनाओ, थोड़ा सुनाओ, या मत सुनाओ। हो जाए तो बोलिए: बस।"));
  }

  // One reply inside the settings menu ("dheere", "tez", "awaaz badlo", "bas").
  function settingsReply(text) {
    const t = C.canonicalize(text);
    let cmd = null;
    if (/(^|\s)(bas|बस|ho gaya|हो गया|theek hai|ठीक है|done|nahi|नहीं|no|kuch nahi badalna|thats all|thats it|ok|okay)(\s|$)/.test(t) && !/(mat sunao|मत सुनाओ|kuch nahi sunao|read)/.test(t)) {
      return say(L("ठीक है। अब उत्तर बोलिए।", "Okay. Go ahead with your answer."));
    }
    if (/(dheere|dhire|धीरे|slow)/.test(t)) cmd = "slower";
    else if (/(tez|tej|तेज़|तेज|fast|jaldi|जल्दी)/.test(t)) cmd = "faster";
    else if (/(awaaz|awaz|आवाज़|आवाज|voice|doosri|dusri|दूसरी)/.test(t)) cmd = "changeVoice";
    else if (/(mat|मत|band|बंद|off|kuch nahi|dont|stop reading|no read)/.test(t)) cmd = "readbackOff";
    else if (/(poori|puri|पूरी|full|whole|every line|har line|हर लाइन)/.test(t)) cmd = "readbackOn";
    else if (/(thoda|थोड़ा|short|little|few|aakhri|आखिरी|last)/.test(t)) cmd = "readbackShort";
    if (!cmd) return null;
    return runCommand({ type: cmd }, text).then(done => {
      pending = { type: "settings" };
      return done;
    });
  }

  function changeRate(delta) {
    state.rateIndex = Math.max(0, Math.min(RATES.length - 1, state.rateIndex + delta));
    applyVoiceSettings();
    save();
    syncSettingsForm();
    const edge = (delta < 0 && state.rateIndex === 0) || (delta > 0 && state.rateIndex === RATES.length - 1);
    if (edge) return say(L(`यही सबसे ${delta < 0 ? "धीमी" : "तेज़"} गति है।`, `This is already the ${delta < 0 ? "slowest" : "fastest"} speed.`));
    return say(L(delta < 0 ? "जी, अब धीरे पढ़ा जाएगा।" : "जी, अब तेज़ पढ़ा जाएगा।", delta < 0 ? "Okay, I will read slower now." : "Okay, I will read faster now."));
  }

  function changeVoice() {
    const base = state.mode === "en" ? "en" : "hi";
    const voices = speaker.listVoices(base);
    if (voices.length < 2) {
      return say(L(base === "hi" ? "इस कंप्यूटर पर एक ही हिंदी आवाज़ है।" : "इस कंप्यूटर पर एक ही अंग्रेज़ी आवाज़ है।", base === "hi" ? "This computer has only one Hindi voice." : "This computer has only one English voice."));
    }
    const current = speaker.pickVoice(base === "hi" ? "hi-IN" : "en-IN");
    const idx = voices.findIndex(v => current && v.voiceURI === current.voiceURI);
    const next = voices[(idx + 1) % voices.length];
    state.settings[base === "hi" ? "voiceHi" : "voiceEn"] = next.voiceURI;
    applyVoiceSettings();
    save();
    syncSettingsForm();
    return say(base === "hi" ? hi("जी, यह नई आवाज़ है। ठीक लगे तो ऐसे ही रखिए।") : en("This is the new voice. If you like it, just carry on."));
  }

  function setReadback(mode) {
    state.settings.readback = mode;
    save();
    syncSettingsForm();
    return say(L({
      full: "जी, अब हर नई लाइन लिखने के बाद पूरी पढ़कर सुनाई जाएगी।",
      short: "जी, अब लिखने के बाद आखिरी कुछ शब्द सुनाए जाएँगे।",
      off: "जी, अब लिखने के बाद कुछ नहीं सुनाया जाएगा, सिर्फ़ एक छोटी सी आवाज़ आएगी। सुनने के लिए कभी भी बोलिए: पढ़ के सुनाओ।"
    }[mode], {
      full: "Okay, after writing I will read back the whole new line.",
      short: "Okay, after writing I will read back the last few words.",
      off: "Okay, after writing I will only play a soft tone. To hear your answer any time, say: read my answer."
    }[mode]));
  }

  // What she hears after each piece of dictation, so she always knows what went on the page.
  function echoParts(chunk) {
    const mode = state.settings.readback;
    if (mode === "off") return null;
    const words = chunk.replace(/\n+/g, " ").trim().split(/\s+/).filter(Boolean);
    if (mode === "full" || words.length <= 6) return [L("लिखा:", "Written:"), spoken(words.join(" "))];
    const parts = [L("लिखा, आखिर में:", "Written, ending with:"), spoken(words.slice(-5).join(" "))];
    // Numbers and "not" change marks if misheard, and she can't scan the page, so they are confirmed out loud.
    const risky = C.riskyWords(chunk);
    if (risky.numbers.length || risky.negations.length) {
      const nums = risky.numbers.join(pick(", ", " and "));
      const hiBits = [], enBits = [];
      if (risky.numbers.length) {
        hiBits.push(`${risky.numbers.length > 1 ? "संख्याएँ" : "संख्या"} ${nums}`);
        enBits.push(`${risky.numbers.length > 1 ? "the numbers" : "the number"} ${nums}`);
      }
      if (risky.negations.length) {
        hiBits.push(`शब्द ${risky.negations.join(", ")}`);
        enBits.push(`${risky.negations.length > 1 ? "the words" : "the word"} ${risky.negations.join(" and ")}`);
      }
      parts.push(L(`ध्यान दें, मैंने सुना: ${hiBits.join(", और ")}।`, `Check: I heard ${enBits.join(", and ")}.`));
    }
    return parts;
  }

  function announce(text, withTone) {
    if (listener.active) { queuedAnnouncement = { text, withTone }; return; }
    if (withTone) tone("warn");
    setTimeout(() => say(L(text, text)), withTone ? 500 : 0);
  }

  // One-time tips, only the first time they are useful.
  function maybeTip() {
    if (!state.settings.tips || state.phase !== "exam") return;
    const tips = state.tipsShown;
    if (!tips.firstLine && !state.practiceDone) {
      tips.firstLine = true; save();
      return say(L("सुझाव: सुनने के लिए बोलिए: मेरा उत्तर सुनाओ। गलती हो तो: अनडू। आगे जाने के लिए: अगले प्रश्न पर चलो। कोई प्रश्न बाद में करना हो तो: इसे बाद में करेंगे।", "Tip: to hear it, say: read my answer. For a mistake: undo. To move on: next question. To come back to a question later: skip this one."));
    }
    if (!tips.allAnswered && !unanswered().length) {
      tips.allAnswered = true; save();
      return say(L("सभी प्रश्नों के उत्तर लिख दिए गए हैं। सब एक बार सुनने के लिए बोलिए: रिव्यू। जमा करने के लिए: सबमिट।", "All questions are answered. To hear everything once, say: review. To hand in, say: submit."));
    }
  }

  // ---------- review: hear every question and answer before submitting ----------
  function openReview() {
    $("reviewDialog").hidden = false;
    renderReview();
  }

  function closeReview() {
    $("reviewDialog").hidden = true;
    reviewing = -1;
  }

  async function reviewAll() {
    openReview();
    const left = unanswered();
    const intro = await say(L(`जी, सभी ${P.questions.length} प्रश्न और उत्तर सुनिए। बीच में रोकने के लिए स्पेस दबाइए।`, `Okay, here are all ${P.questions.length} questions and answers. Press Space any time to stop.`));
    if (!intro) return false;
    for (let i = 0; i < P.questions.length; i++) {
      reviewing = i;
      renderReview();
      const q = P.questions[i];
      const text = state.answers[i].text;
      const parts = [L(`प्रश्न ${q.id}।`, `Question ${q.id}.`), qPart(q)];
      if (text.trim()) parts.push(L("उत्तर:", "Answer:"), ...C.sentences(text).map(spoken));
      else parts.push(L(isSkipped(i) ? "यह प्रश्न बाद के लिए रखा था, उत्तर खाली है।" : "उत्तर खाली है।", isSkipped(i) ? "You kept this one for later. The answer is empty." : "The answer is empty."));
      const ok = await say(parts);
      if (!ok) { reviewing = -1; renderReview(); return false; }
    }
    reviewing = -1;
    renderReview();
    return say(L((left.length ? `रिव्यू पूरा। ${describeEmpty(false)} ` : "रिव्यू पूरा। सभी प्रश्नों के उत्तर लिखे हैं। ")
      + "किसी प्रश्न पर जाने के लिए बोलिए: प्रश्न दो पर जाओ। जमा करने के लिए: सबमिट।",
      (left.length ? `That's everything. ${describeEmpty(false)} ` : "That's everything. All questions are answered. ")
      + "To go to a question, say: go to question two. To hand in the paper, say: submit."));
  }

  // ---------- exam actions ----------
  // Next unanswered question after "from", wrapping round; -1 if every other question has an answer.
  function nextEmptyAfter(from) {
    for (let k = 1; k < P.questions.length; k++) {
      const i = (from + k) % P.questions.length;
      if (!state.answers[i].text.trim()) return i;
    }
    return -1;
  }

  function goTo(index, how) {
    if (inPractice()) return say(L("यह कमांड परीक्षा में काम करेगी।", "That works during the exam."));
    if (index === -1 && how === "last") index = P.questions.length - 1;
    if (index < 0) { tone("error"); return say(L("यह पहला प्रश्न है।", "This is the first question.")); }
    if (index >= P.questions.length) {
      // At the end, a scribe reminds the student what was left for later.
      const back = nextEmptyAfter(state.current);
      if (back !== -1 && back !== state.current) {
        pending = { type: "gotoEmpty", index: back };
        return say(L(`यह आखिरी प्रश्न है। ${describeEmpty(true)} क्या प्रश्न ${back + 1} पर चलें? हाँ या नहीं बोलिए।`, `This is the last question. ${describeEmpty(true)} Shall we go to question ${back + 1}? Say yes or no.`));
      }
      tone("error");
      return say(L("यह आखिरी प्रश्न है। सभी उत्तर एक बार सुनने के लिए बोलिए: रिव्यू। जमा करने के लिए: सबमिट।", "This is the last question. To hear all answers once, say: review. To hand in, say: submit."));
    }
    if (index === state.current) return announceQuestion(pick("जी, आप इसी प्रश्न पर हैं।", "You are already on this question."));
    let prefix = pick("जी।", "");
    if (!answer().text.trim()) {
      state.skipped[state.current] = true;
      prefix = pick(`जी, प्रश्न ${state.current + 1} बाद के लिए रखा।`, `Okay, question ${state.current + 1} is kept for later.`);
    }
    state.current = index;
    pending = null;
    closeReview();
    save();
    render();
    if (isSkipped(index)) prefix += pick(" यह प्रश्न आपने बाद के लिए रखा था।", " You kept this one for later.");
    return announceQuestion(prefix);
  }

  // "Isko baad mein karte hain": leave this question empty and go to the next one still to do.
  function skipQuestion() {
    if (inPractice()) return say(L("यह कमांड परीक्षा में काम करेगी।", "That works during the exam."));
    const target = nextEmptyAfter(state.current);
    if (answer().text.trim()) {
      return target === -1 ? say(L("इस प्रश्न का उत्तर लिखा हुआ है, और बाकी सबके भी। जमा करने से पहले सुनने के लिए: रिव्यू।", "This question is answered, and so are all the others. To hear them before handing in, say: review. To hand in: submit."))
        : goTo(target);
    }
    if (target === -1) return say(L("बाकी सभी प्रश्नों के उत्तर लिखे हैं। अब यही प्रश्न बचा है।", "All the other questions are answered. Only this one is left."));
    return goTo(target);
  }

  // Each thing she says ends with a full stop, as a scribe would write it, so it becomes its own line.
  function endSentence(chunk) {
    const t = (chunk || "").trim();
    if (!t || /[.।?!:;,\]]$/.test(t) || t.split(/\s+/).length < 3) return t;
    return t + (/[\u0900-\u097F]/.test(t) && !/[a-z]{3}/i.test(t) ? "।" : ".");
  }

  function appendDictation(chunk, meta) {
    chunk = endSentence(chunk);
    if (!inPractice()) state.skipped[state.current] = false;
    pushHistory();
    answer().text = joinText(answer().text, chunk);
    freshStart = Math.max(0, answer().text.length - chunk.length);
    addLog(Object.assign({ type: "dictation", text: chunk }, meta));
    save();
    freshLine = lineCount();
    render();
    tone("saved");
  }

  async function writeDictation(chunk, meta, confirmAloud) {
    appendDictation(chunk, meta);
    let done = true;
    const echo = echoParts(chunk);
    if (echo) done = await say(confirmAloud ? [L("जी।", "Okay."), ...echo] : echo);
    else if (confirmAloud) done = await say(L("जी, लिख लिया।", "Okay, written."));
    if (inPractice()) return practiceAfter("dictation", done);
    if (done !== false) maybeTip();
  }

  function applyChangeLine(lineNo, newText) {
    const text = C.applyPunctuation(newText);
    const result = C.replaceSentence(answer().text, lineNo, text);
    if (!result.ok) {
      tone("error");
      return say(L(`माफ़ कीजिए, उत्तर में लाइन ${lineNo} नहीं है। उत्तर में ${lineCount()} लाइनें हैं।`, `Sorry, there is no line ${lineNo}. The answer has ${lines(lineCount())}.`));
    }
    pushHistory();
    answer().text = result.text;
    addLog({ type: "edit", text: `Line ${lineNo} changed to: ${text}` });
    save();
    freshLine = lineNo;
    render();
    return say([L(`जी, लाइन ${lineNo} बदल दी:`, `Okay, line ${lineNo} is now:`), spoken(text)]);
  }

  // Edits by words: "oxygen ke baad wali line hatao", "X ki jagah Y likho". Swalekh says exactly what changed.
  function wordEdit(cmd, rest, meta) {
    const text = answer().text;
    // Said without "Swalekh": if the words are not in the answer, it was probably dictation ("Remove the leaf and boil it").
    const askToWrite = () => {
      pending = { type: "confirmText", text: C.applyPunctuation(rest), meta };
      tone("error");
      return say([L("यह कमांड जैसा लगा, पर उत्तर में ये शब्द नहीं मिले। क्या इसे उत्तर में लिखूँ:", "That sounded like an instruction, but those words aren't in your answer. Shall I write this:"), spoken(rest), L("हाँ या नहीं बोलिए।", "Say yes or no.")]);
    };
    if (!text.trim()) { if (cmd.bare && rest) return askToWrite(); tone("error"); return say(L("उत्तर अभी खाली है।", "The answer is still empty.")); }
    let result;
    let quoted;
    if (cmd.type === "deleteAfter") { result = C.deleteAfter(text, cmd.anchor); quoted = cmd.anchor; }
    else if (cmd.type === "deleteBefore") { result = C.deleteBefore(text, cmd.anchor); quoted = cmd.anchor; }
    else if (cmd.type === "deletePhrase") { result = C.deletePhrase(text, cmd.phrase); quoted = cmd.phrase; }
    else { result = C.replacePhrase(text, cmd.from, C.applyPunctuation(cmd.to)); quoted = cmd.from; }
    if (!result.ok) {
      if (cmd.bare && rest && !result.nothing) return askToWrite();
      tone("error");
      if (result.nothing) {
        if (EN()) return say([en(cmd.type === "deleteAfter" ? "Nothing is written after" : "Nothing is written before"), spoken(quoted), en("so I didn't change anything.")]);
        return say([hi("जी,"), spoken(quoted), hi(cmd.type === "deleteAfter" ? "के बाद कुछ नहीं लिखा है।" : "से पहले कुछ नहीं लिखा है।")]);
      }
      return say([L("माफ़ कीजिए, उत्तर में", "Sorry, I couldn't find"), spoken(quoted), L("नहीं मिला। पूरा उत्तर सुनने के लिए बोलिए: पढ़ के सुनाओ।", "in your answer. To hear the whole answer, say: read my answer.")]);
    }
    pushHistory();
    answer().text = result.text;
    addLog({ type: "edit", text: `${cmd.type}: "${quoted}" → removed "${result.removed}"` });
    save();
    render();
    tone("saved");
    const parts = [];
    if (EN()) {
      if (cmd.type === "deleteAfter") parts.push(en("Okay, after"), spoken(quoted), en("I removed:"), spoken(result.removed));
      else if (cmd.type === "deleteBefore") parts.push(en("Okay, before"), spoken(quoted), en("I removed:"), spoken(result.removed));
      else if (cmd.type === "deletePhrase") parts.push(en("Okay, I removed:"), spoken(result.removed));
      else parts.push(en("Okay, I replaced"), spoken(result.removed), en("with"), spoken(cmd.to));
    }
    else if (cmd.type === "deleteAfter") parts.push(hi("जी,"), spoken(quoted), hi("के बाद यह हटा दिया:"), spoken(result.removed));
    else if (cmd.type === "deleteBefore") parts.push(hi("जी,"), spoken(quoted), hi("से पहले यह हटा दिया:"), spoken(result.removed));
    else if (cmd.type === "deletePhrase") parts.push(hi("जी, यह हटा दिया:"), spoken(result.removed));
    else parts.push(hi("जी,"), spoken(result.removed), hi("की जगह लिखा:"), spoken(cmd.to));
    if (result.count > 1) parts.push(L(`यह ${result.count} बार लिखा था, ${cmd.type === "deleteBefore" ? "पहली" : "आखिरी"} जगह बदली है।`, `It was written ${result.count} times; I changed the ${cmd.type === "deleteBefore" ? "first" : "last"} one.`));
    const ending = C.endingAround(result.text, Math.min(result.at || 0, result.text.length));
    if (ending) parts.push(L("अब वाक्य ऐसे है:", "The sentence now reads:"), spoken(ending));
    parts.push(L("वापस लाने के लिए: अनडू।", "To bring it back, say: undo."));
    return say(parts);
  }

  function runCommand(cmd, rest, meta) {
    addLog(Object.assign({ type: "command", text: rest || "(wake word only)", command: cmd.type }, meta));
    save();
    switch (cmd.type) {
      case "empty": return say(L("जी, कमांड बोलिए। मदद के लिए बोलिए: मदद।", "Yes? Say what you need, or say: help."));
      case "help": return helpText();
      case "settings": return settingsMenu();
      case "gotoAsk":
        if (inPractice()) return say(L("यह कमांड परीक्षा में काम करेगी।", "That works during the exam."));
        pending = { type: "whichQuestion" };
        return say(L(`जी, किस प्रश्न पर चलें? 1 से ${P.questions.length} तक कोई नंबर बोलिए।`, `Sure, which question? Say a number from 1 to ${P.questions.length}.`));
      case "status": return statusReport();
      case "repeat": return lastSpoken.length ? say(lastSpoken) : say(L("अभी दोहराने के लिए कुछ नहीं है।", "There's nothing to repeat yet."));
      case "slower": return changeRate(-1);
      case "faster": return changeRate(1);
      case "changeVoice": return changeVoice();
      case "readbackOn": return setReadback("full");
      case "readbackShort": return setReadback("short");
      case "bigText": return setBigText(true);
      case "normalText": return setBigText(false);
      case "readbackOff": return setReadback("off");
      case "readAnswer": return readAnswer(cmd.question);
      case "readQuestion": return readQuestionOnly();
      case "readIn": return readQuestionIn(cmd.lang);
      case "review": return reviewAll();
      case "next": return goTo(state.current + 1);
      case "previous": return goTo(state.current - 1);
      case "goto": return cmd.question === -1 ? goTo(-1, "last") : goTo(cmd.question - 1);
      case "time": return say(L(`जी, ${spokenTime(remainingMs())} बचे हैं।`, `${spokenTime(remainingMs())} left.`));
      case "remaining": {
        const d = describeEmpty(false);
        return say(L(d ? "जी। " + d : "सभी प्रश्नों के उत्तर लिखे गए हैं।", d || "All questions are answered."));
      }
      case "skip": return skipQuestion();
      case "deleteAfter":
      case "deleteBefore":
      case "deletePhrase":
      case "replacePhrase":
        return wordEdit(cmd, rest, meta);
      case "pause":
        state.dictationPaused = true; save(); render();
        return say(L("जी, लिखना रोक दिया। फिर से शुरू करने के लिए बोलिए: शुरू करो।", "Okay, I've stopped writing. To start again, say: resume."));
      case "resume":
        state.dictationPaused = false; save(); render();
        return say(L("जी, लिखना फिर से शुरू।", "Okay, writing again."));
      case "skipPractice":
        return say(L("परीक्षा चल रही है।", "The exam is in progress."));
      case "undo": {
        const a = answer();
        if (!a.history.length) { tone("error"); return say(L("वापस लेने के लिए कुछ नहीं है।", "There's nothing to take back.")); }
        a.text = a.history.pop();
        save(); render();
        const n = lineCount();
        return say(L(`जी, पिछला बदलाव हटा दिया। ${n ? `अब उत्तर में ${n} ${n > 1 ? "लाइनें हैं" : "लाइन है"}।` : "अब उत्तर खाली है।"}`, `Okay, I took back the last change. ${n ? `The answer now has ${lines(n)}.` : "The answer is now empty."}`));
      }
      case "clearAnswer": {
        // A human scribe crosses the whole answer out and starts again. Undo brings it back.
        const a = answer();
        if (!a.text.trim()) return say(L("जी, उत्तर पहले से खाली है। बोलना शुरू कीजिए।", "The answer is already empty. Go ahead and start."));
        pushHistory();
        const n = lineCount();
        a.text = "";
        addLog(Object.assign({ type: "edit", text: `Whole answer cleared (${n} lines)` }, meta));
        save(); render();
        tone("saved");
        const which = inPractice() ? "अभ्यास का उत्तर" : `प्रश्न ${state.current + 1} का उत्तर`;
        const whichEn = inPractice() ? "the practice answer" : `the answer to question ${state.current + 1}`;
        return say(L(`जी, पूरा उत्तर काट दिया, ${n} ${n > 1 ? "लाइनें" : "लाइन"}। अब ${which} खाली है। नए सिरे से बोलिए। गलती से कटा हो तो बोलिए: अनडू।`,
          `Okay, I crossed out the whole answer, ${lines(n)}. Now ${whichEn} is empty. Start again whenever you're ready. If that was a mistake, say: undo.`));
      }
      case "deleteLast": {
        const result = C.deleteLastSentence(answer().text);
        if (!result.ok) { tone("error"); return say(L("उत्तर में हटाने के लिए कुछ नहीं है।", "There's nothing in the answer to remove.")); }
        pushHistory();
        answer().text = result.text;
        save(); render();
        return say([L("जी, यह वाक्य हटा दिया:", "Okay, I removed this sentence:"), spoken(result.removed), L("वापस लाने के लिए बोलिए: अनडू।", "To bring it back, say: undo.")]);
      }
      case "changeLine":
        if (!cmd.line) return say(L("कौन सी लाइन? जैसे बोलिए: दूसरी लाइन बदलो।", "Which line? For example: change the second line."));
        if (!cmd.newText) {
          pending = { type: "lineText", line: cmd.line };
          return say(L(`जी, लाइन ${cmd.line} की जगह नई लाइन बोलिए।`, `Okay, say the new line ${cmd.line}.`));
        }
        return applyChangeLine(cmd.line, cmd.newText);
      case "submit": {
        const left = unanswered();
        pending = { type: "submit" };
        return say(L((left.length ? `जमा करने से पहले: ${describeEmpty(false)} ` : "सभी प्रश्नों के उत्तर लिखे गए हैं। ")
          + "सब एक बार सुनने के लिए बोलिए: रिव्यू। जमा करने के लिए बोलिए: हाँ, सबमिट करो। लिखना जारी रखने के लिए: नहीं।",
          (left.length ? `Before you hand in: ${describeEmpty(false)} ` : "All questions are answered. ")
          + "To hear everything once, say: review. To hand in, say: yes, submit. To keep writing, say: no."));
      }
      default: {
        const asText = C.applyPunctuation(rest || "");
        tone("error");
        if (!asText) return say(L("माफ़ कीजिए, यह कमांड समझ नहीं आई। मदद के लिए बोलिए: मदद।", "Sorry, I didn't understand that. Say: help."));
        // With C held, or after "Swalekh", she meant a command, so it is never offered for writing.
        if (meta && (meta.commandMode || meta.wake)) {
          return say([L("माफ़ कीजिए, यह कमांड समझ नहीं आई:", "Sorry, I didn't understand:"), spoken(rest), L("कुछ नहीं लिखा। फिर से बोलिए, या सारे कमांड के लिए: मदद।", "Nothing was written. Please say it again, or say: help.")]);
        }
        pending = { type: "confirmText", text: asText, meta };
        return say(L("माफ़ कीजिए, यह कमांड समझ नहीं आई। क्या इसे उत्तर में लिखूँ? हाँ या नहीं बोलिए।", "Sorry, I didn't understand that. Shall I write it in your answer? Say yes or no."));
      }
    }
  }

  // Runs a command from voice or keyboard, and moves the practice round along.
  async function perform(cmd, rest, meta) {
    meta = meta || { clipId: null, confidence: null };
    if (inPractice()) {
      if (cmd.type === "skipPractice" || cmd.type === "skip") return beginExam();
      if (!PRACTICE_OK.includes(cmd.type)) {
        const ok = await say(L("यह कमांड परीक्षा में काम करेगी।", "That works during the exam."));
        return ok ? say(practiceLine(Math.min(state.practice.step, 4))) : undefined;
      }
    }
    const done = await runCommand(cmd, rest, meta);
    if (inPractice()) return practiceAfter(cmd.type, done);
  }

  function practiceAfter(type, done) {
    const step = state.practice.step;
    const matches = type === PRACTICE_EXPECT[step] || (PRACTICE_EXPECT[step] === "undo" && (type === "clearAnswer" || type === "deleteLast"));
    if (step < 4 && matches) {
      state.practice.step++;
      save();
      render();
      tone("saved");
    } else if (type === "help" || type === "repeat") {
      return;
    }
    if (done === false) return; // the student started speaking: do not talk over her
    return say(practiceLine(state.practice.step));
  }

  function submitExam(auto) {
    if (state.phase === "submitted") return;
    closeReview();
    state.phase = "submitted";
    state.submittedAt = Date.now();
    pending = null;
    addLog({ type: "system", text: auto ? "Time over: auto-submitted" : "Submitted by candidate" });
    save();
    render();
    tone("done");
    // Like a scribe handing over the sheet: what was answered, how much was written, how much time was left.
    const answeredN = state.answers.filter(a => a.text.trim()).length;
    const linesN = state.answers.reduce((sum, a) => sum + C.sentences(a.text).length, 0);
    const spare = remainingMs();
    const spareHi = spare > 30000 ? `, और ${spokenTime(spare)} बचे थे` : "";
    const spareEn = spare > 30000 ? `, with ${spokenTime(spare)} to spare` : "";
    const summaryHi = `आपने ${P.questions.length} में से ${answeredN} प्रश्नों के उत्तर दिए, कुल ${linesN} ${linesN === 1 ? "लाइन" : "लाइनें"}${spareHi}।`;
    const summaryEn = `You answered ${answeredN} of ${P.questions.length} questions, ${linesN} ${linesN === 1 ? "line" : "lines"} in all${spareEn}.`;
    say(L(auto ? `समय समाप्त। आपका उत्तर अपने आप जमा कर दिया गया। ${summaryHi} आपके उत्तर सुरक्षित हैं।` : `आपकी परीक्षा जमा हो गई। ${summaryHi} आपके उत्तर सुरक्षित हैं। शुभकामनाएँ।`,
      auto ? `Time is up. Your answers have been handed in automatically. ${summaryEn} Your answers are safe.` : `Your exam has been handed in. ${summaryEn} Your answers are safe. All the best.`));
  }

  // ---------- setup flow ----------
  function setPhase(phase) {
    state.phase = phase;
    save();
    render();
  }

  function askLanguage() {
    setPhase("setup-lang");
    // The language is not chosen yet, so the greeting is in both.
    return say([hi("नमस्ते, मैं स्वलेख हूँ, आज आपका लेखक। उत्तर किस भाषा में होंगे: हिंदी, अंग्रेज़ी, या दोनों? जवाब देने के लिए स्पेस दबाकर रखिए, बोलिए, फिर छोड़िए।"),
      en("Hello, I am Swalekh, your scribe today. Will you answer in Hindi, English, or both? Hold Space, speak, then let go.")]);
  }

  function askName() { setPhase("setup-name"); return say(L("जी। अब अपना नाम बोलिए।", "Okay. Now please say your name.")); }
  function askRoll() { setPhase("setup-roll"); return say(L("धन्यवाद। अब अपना रोल नंबर बोलिए, एक एक अंक करके।", "Thank you. Now say your roll number, one digit at a time.")); }

  function askConfirm() {
    setPhase("setup-confirm");
    return say(L(`${state.student.name}, रोल नंबर ${state.student.roll.split("").join(" ")}। क्या यह सही है? हाँ या नहीं बोलिए।`, `${state.student.name}, roll number ${state.student.roll.split("").join(" ")}. Is that right? Say yes or no.`));
  }

  function askPractice() {
    setPhase("setup-practice");
    return say(L("परीक्षा से पहले एक मिनट का अभ्यास करना है? इसमें समय नहीं गिना जाएगा। हाँ या नहीं बोलिए।", "Would you like a one-minute practice before the exam? The clock won't run. Say yes or no."));
  }

  function setLanguage(mode) { state.mode = mode; tone("saved"); return askName(); }
  function setName(name) { state.student.name = name; tone("saved"); return askRoll(); }
  function setRoll(roll) { state.student.roll = roll; tone("saved"); return askConfirm(); }

  function startPractice() {
    state.practice = { text: "", history: [], step: 0 };
    setPhase("practice");
    tone("done");
    return say([L("ठीक है, छोटा सा अभ्यास करते हैं। अभ्यास छोड़ने के लिए कभी भी बोलिए: अभ्यास छोड़ो।", "Okay, a short practice. To skip it any time, say: skip practice."), practiceLine(0)]);
  }

  function beginExam() {
    if (state.phase === "practice") state.practiceDone = state.practice.step >= 4;
    state.practice = { text: "", history: [], step: 0 };
    state.phase = "exam";
    state.current = 0;
    state.startedAt = Date.now();
    state.announced = {};
    TIME_MARKS.forEach(m => { if (m * 60000 >= state.durationMs) state.announced[m] = true; });
    addLog({ type: "system", text: "Exam started" });
    save();
    render();
    tone("done");
    say([
      L(`परीक्षा शुरू होती है। ${P.questions.length} प्रश्न हैं। कुल समय ${spokenTime(state.durationMs)}${DEMO ? "" : ", जिसमें बीस मिनट अतिरिक्त समय है"}।`,
        `The exam begins. There are ${P.questions.length} questions. Total time ${spokenTime(state.durationMs)}${DEMO ? "" : ", including twenty minutes of extra time"}.`),
      L("जो भी कहना हो, सीधे कहिए, जैसे किसी लेखक से। कभी भी पूछ सकते हैं: मैं कहाँ हूँ, या कितना समय बचा है।", "Just say what you need, as you would to a scribe. You can ask any time: where am I, or how much time is left.")
    ]).then(done => { if (done) announceQuestion(); });
  }

  // ---------- what to do with each utterance ----------
  // ---------- fallback when speech recognition is not available ----------
  // The microphone recording works without the internet, the speech-to-text service does not. If recognition fails
  // while she is answering, her words are kept as an audio answer inside the answer itself, for the examiner to hear.
  let recognitionDown = false;

  function audioMarker(n) {
    return pick(`[ऑडियो उत्तर ${n}: परीक्षक के लिए सुरक्षित]`, `[Audio answer ${n}: saved for the examiner]`);
  }

  async function saveAudioAnswer(meta) {
    const a = answer();
    pushHistory();
    a.audio = a.audio || [];
    a.audio.push(meta.clipId);
    const n = a.audio.length;
    a.text = (a.text.trim() ? a.text.trim() + " " : "") + audioMarker(n) + ".";
    if (!inPractice()) state.skipped[state.current] = false;
    addLog(Object.assign({ type: "audio-answer", text: `Audio answer ${n} (speech recognition unavailable)` }, meta));
    save(); render();
    tone("saved");
    if (!recognitionDown) {
      recognitionDown = true;
      return say(L(
        `बोली को लिखने वाली सेवा अभी नहीं चल रही, इसलिए यह लिखा नहीं जा सका। पर कुछ खोया नहीं है: आपकी बात ऑडियो उत्तर ${n} के रूप में इसी उत्तर में सुरक्षित है, परीक्षक इसे सुनेंगे। बोलते रहिए, मैं सब सुरक्षित करता रहूँगा। प्रश्न बदलने के लिए N और P दबाइए, समय के लिए T। सेवा लौटते ही मैं फिर से लिखने लगूँगा।`,
        `The speech service isn't working right now, so I couldn't write that. But nothing is lost: I've saved what you said as audio answer ${n} in this answer, and the examiner will listen to it. Keep speaking and I'll keep saving. To move between questions press N and P, and T tells the time. As soon as the service is back, I'll start writing again.`));
    }
    return say(L(`ऑडियो उत्तर ${n} सुरक्षित।`, `Saved as audio answer ${n}.`));
  }

  async function handleUtterance(text, confidence, blob, error) {
    text = (text || "").trim();
    let clipId = null;
    if (blob) {
      clipId = "clip-" + Date.now();
      await S.saveClip(clipId, blob, { q: state.current + 1, text });
    }
    const meta = { clipId, confidence: confidence == null ? null : Math.round(confidence * 100) / 100 };
    $("heard").textContent = text;

    if (!text) {
      if (state.phase === "submitted") return;
      tone("error");
      if (error === "not-allowed" || error === "service-not-allowed" || state.micStatus === "denied") {
        return say(L("माफ़ कीजिए, माइक्रोफ़ोन की अनुमति नहीं है। कृपया निरीक्षक को बताइए।", "Sorry, the microphone isn't allowed. Please tell the invigilator."));
      }
      const serviceDown = error === "network" || error === "language-not-supported" || !listener.supported || navigator.onLine === false;
      const heardSomething = blob && (!listener.analyser || peakLevel >= 0.04);
      if (serviceDown && heardSomething && (state.phase === "exam" || state.phase === "practice")) return saveAudioAnswer(meta);
      if (serviceDown) return say(L("माफ़ कीजिए, बोली पहचानने की सेवा से जुड़ नहीं पा रहा। इंटरनेट जाँचिए।", "Sorry, I can't reach the speech service. Please check the internet."));
      if (listener.analyser && peakLevel < 0.04) return say(L("माफ़ कीजिए, माइक्रोफ़ोन से आवाज़ नहीं आ रही। माइक पास रखकर फिर से बोलिए।", "Sorry, no sound is coming from the microphone. Move it closer and try again."));
      return say(L("माफ़ कीजिए, कुछ सुनाई नहीं दिया। स्पेस दबाए रखिए, बोलिए, फिर छोड़िए।", "Sorry, I didn't hear anything. Hold Space, speak, then let go."));
    }

    if (recognitionDown) {
      recognitionDown = false;
      await say(L("सेवा फिर से चल रही है। अब मैं फिर से लिख रहा हूँ।", "The speech service is back. I'm writing your words again."));
    }

    switch (state.phase) {
      case "setup-lang": {
        const mode = C.parseLanguageChoice(text);
        return mode ? setLanguage(mode) : say([hi("जी, कृपया बोलिए: हिंदी, अंग्रेज़ी, या दोनों।"), en("Please say: Hindi, English, or both.")]);
      }
      case "setup-name": {
        const name = C.parseName(text);
        return name ? setName(name) : say(L("माफ़ कीजिए, नाम सुनाई नहीं दिया। फिर से अपना नाम बोलिए।", "Sorry, I didn't catch your name. Please say it again."));
      }
      case "setup-roll": {
        const roll = C.parseRoll(text);
        return roll ? setRoll(roll) : say(L("माफ़ कीजिए, रोल नंबर समझ नहीं आया। अंक एक एक करके बोलिए, जैसे: चार पांच दो एक।", "Sorry, I didn't get the roll number. Say the digits one at a time, like: four five two one."));
      }
      case "setup-confirm":
        if (C.isYes(text)) { tone("saved"); return askPractice(); }
        if (C.isNo(text)) return askName();
        return say(L("हाँ या नहीं बोलिए।", "Say yes or no."));
      case "setup-practice":
        if (C.isYes(text)) return startPractice();
        if (C.isNo(text)) return beginExam();
        return say(L("अभ्यास के लिए हाँ, सीधे परीक्षा के लिए नहीं बोलिए।", "Say yes for practice, or no to go straight to the exam."));
      case "submitted":
        return say(L("परीक्षा जमा हो चुकी है।", "The exam has already been handed in."));
      case "practice":
      case "exam":
        return handleWriting(text, meta);
      default:
        return;
    }
  }

  async function handleWriting(text, meta) {
    const commandMode = talkMode === "command";
    if (commandMode) meta = Object.assign({}, meta, { commandMode: true });
    let rest = commandMode ? text : C.stripWake(text);
    // "Swalekh" misheard as "Malik", "Salik", "सुलेख"…: treated as the wake word only if a real command follows.
    if (rest === null) rest = C.stripWeakWake(text);
    if (rest !== null && !commandMode) meta = Object.assign({}, meta, { wake: true });

    // Inside the spoken settings menu, short replies like "dheere" or "bas" adjust the voice.
    if (pending && pending.type === "settings" && C.normalize(text).split(" ").length <= 5) {
      pending = null;
      const handled = settingsReply(rest !== null ? rest : text);
      if (handled) return handled;
    }
    // "Kis prashn par?" — "chautha", "4", "prashn chaar".
    if (pending && pending.type === "whichQuestion" && C.normalize(text).split(" ").length <= 5) {
      pending = null;
      const n = C.findNumber(text);
      if (n) return goTo(n - 1);
    }

    // End of the practice round: waiting for "haan" to start the exam.
    if (inPractice() && state.practice.step >= 4 && rest === null) {
      if (C.isYes(text)) return beginExam();
      return say(L("जब तैयार हों, परीक्षा शुरू करने के लिए हाँ बोलिए।", "When you're ready, say yes to start the exam."));
    }

    // A yes/no answer to something Swalekh just asked comes first: "haan, submit karo" confirms, it is not a new request.
    if (pending && rest === null) {
      const p = pending;
      const short = C.normalize(text).split(" ").length <= 4;
      if (p.type === "lineText") { pending = null; return applyChangeLine(p.line, text); }
      if (p.type === "submit") {
        if (C.isSubmitConfirm(text)) { pending = null; return submitExam(false); }
        if (short && C.isNo(text)) { pending = null; return say(L("ठीक है, जमा नहीं किया। लिखना जारी रखिए।", "Okay, not handed in. Carry on writing.")); }
        if (short && C.isYes(text)) return say(L("जमा करने के लिए पूरा बोलिए: हाँ, सबमिट करो। नहीं करना हो तो: नहीं।", "To hand in, please say it in full: yes, submit. Otherwise say: no."));
      }
      if (p.type === "gotoEmpty" && short) {
        if (C.isYes(text)) { pending = null; return goTo(p.index); }
        if (C.isNo(text)) { pending = null; return say(L("ठीक है। सब सुनने के लिए बोलिए: सब सुनाओ। जमा करने के लिए: सबमिट।", "Okay. To hear everything, say: review. To hand in: submit.")); }
      }
      if (p.type === "confirmText" && C.normalize(text).split(" ").length <= 3) {
        if (C.isYes(text)) { pending = null; return writeDictation(p.text, p.meta || meta, true); }
        if (C.isNo(text)) { pending = null; return say(L("ठीक है, नहीं लिखा। फिर से बोलिए।", "Okay, I didn't write it. Please say it again.")); }
      }
    }

    // "…into oxygen Swalekh, mera uttar padh ke sunao": write the first part, then run the command.
    const split = rest === null ? C.splitAtWake(text) : null;
    if (split && !state.dictationPaused) {
      pending = null;
      await writeDictation(C.applyPunctuation(split.before), meta, false);
      return perform(C.parseCommand(split.after), split.after, meta);
    }

    // A short, clear instruction said without "Swalekh" ("let's go to the next question") is understood,
    // not written into the answer. Only whole short sentences count, so answers are never mistaken for commands.
    // Two instructions in one sentence: "go to question four and replace the second line".
    const compound = !state.dictationPaused ? C.splitCompound(rest !== null && !commandMode ? text : (rest || text)) : null;
    if (compound) {
      pending = null;
      await perform(compound[0].cmd, compound[0].text, meta);
      return perform(compound[1].cmd, compound[1].text, meta);
    }

    const bare = rest === null ? C.detectBareCommand(text) : null;
    if (bare) {
      pending = null;
      return perform(bare, text, meta);
    }

    // Answers to a question Swalekh asked. A new "Swalekh, ..." command simply replaces the question.
    if (pending) {
      const p = pending;
      pending = null;
      if (rest === null) {
        if (p.type === "submit") return say(L("ठीक है, जमा नहीं किया। लिखना जारी रखिए।", "Okay, not handed in. Carry on writing."));
        if (p.type === "confirmText") return writeDictation(C.applyPunctuation(text), meta, true); // a longer reply is the corrected words
      }
    }

    if (rest !== null) return perform(C.parseCommand(rest), rest, meta);

    // Sounds like an instruction but was not understood: ask instead of writing it silently.
    if (C.looksLikeCommand(text)) {
      pending = { type: "confirmText", text: C.applyPunctuation(text), meta };
      tone("error");
      return say([L("यह कमांड जैसा लगा पर समझ नहीं आया:", "That sounded like an instruction, but I didn't understand:"), spoken(text), L("क्या इसे उत्तर में लिखूँ? हाँ या नहीं बोलिए। सारे कमांड के लिए: मदद।", "Shall I write it in your answer? Say yes or no.")]);
    }

    if (state.dictationPaused) {
      addLog(Object.assign({ type: "ignored", text }, meta));
      save();
      tone("error");
      return say(L("लिखना रुका हुआ है। शुरू करने के लिए बोलिए: शुरू करो।", "Writing is paused. To start again, say: resume."));
    }

    const chunk = C.applyPunctuation(text);
    if (meta.confidence !== null && meta.confidence < LOW_CONFIDENCE) {
      pending = { type: "confirmText", text: chunk, meta };
      return say([L("माफ़ कीजिए, क्या आपने कहा:", "Sorry, did you say:"), spoken(chunk), L("हाँ या नहीं बोलिए।", "Say yes or no.")]);
    }
    return writeDictation(chunk, meta, false);
  }

  // ---------- push to talk ----------
  function startTalk(mode) {
    if (listener.active || !VOICE_PHASES.includes(state.phase)) return;
    talkMode = mode || "auto";
    speaker.cancel();
    peakLevel = 0;
    tone("start");
    listener.start(recognitionLang());
    state.listening = true;
    document.body.classList.add("listening");
    document.body.classList.toggle("command-mode", talkMode === "command");
    $("heard").textContent = "";
    $("status").textContent = talkMode === "command" ? "Listening for a command…" : "Listening…";
  }

  async function endTalk() {
    if (!listener.active) return;
    document.body.classList.remove("listening", "command-mode");
    tone("stop");
    $("status").textContent = "…";
    const result = await listener.stop();
    state.listening = false;
    save();
    await handleUtterance(result.text, result.confidence, result.blob, result.error);
    talkMode = "auto";
    if (queuedAnnouncement) {
      const a = queuedAnnouncement;
      queuedAnnouncement = null;
      setTimeout(() => announce(a.text, a.withTone), 1200);
    }
  }

  $("curtainBtn").addEventListener("click", e => { e.currentTarget.blur(); toggleCurtain(true); });
  $("curtainExit").addEventListener("click", () => toggleCurtain(false));

  if (/[?&]test=1/.test(location.search)) {
    window.__swalekhTest = {
      utter: (text, error, blob, peak) => { if (peak != null) peakLevel = peak; return handleUtterance(text, 0.9, blob || null, error || null); }
    };
  }

  listener.onInterim = text => { $("heard").textContent = text; };
  listener.onError = code => {
    if (code === "mic-denied" || code === "not-allowed" || code === "service-not-allowed") {
      state.micStatus = "denied"; save();
      $(IN_PREVIEW ? "previewBanner" : "micWarning").hidden = false;
    } else if (code === "mic-lost") {
      state.micStatus = "lost"; save();
      tone("error");
      say(L("माइक्रोफ़ोन बंद हो गया है। कृपया निरीक्षक को बताइए। आपके उत्तर सुरक्षित हैं।", "The microphone has stopped. Please tell the invigilator. Your answers are safe."));
    } else if (code === "network") {
      $("netWarning").hidden = false;
    }
  };

  const isTyping = e => ["INPUT", "TEXTAREA", "SELECT"].includes((e.target && e.target.tagName) || "");

  function toggleDialog(id, show) {
    ["helpDialog", "settingsDialog"].forEach(other => { if (other !== id) $(other).hidden = true; });
    $(id).hidden = show === undefined ? !$(id).hidden : !show;
    if (!$(id).hidden) {
      if (id === "settingsDialog") syncSettingsForm();
      const first = $(id).querySelector("[data-close]");
      if (first) first.focus();
    }
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.classList.contains("curtain") && !openDialog()) { toggleCurtain(false); return; }
    if (!isTyping(e) && !e.repeat && !listener.active && (e.key === "e" || e.key === "E") && !e.metaKey && !e.ctrlKey) { toggleCurtain(); return; }
    if (!isTyping(e) && !e.repeat && (e.key === "=" || e.key === "+")) { setBigText(!state.settings.big); return; }
    if (e.key === "Escape") {
      if (openDialog()) { $(openDialog()).hidden = true; return; }
      if (!$("reviewDialog").hidden) { closeReview(); speaker.cancel(); return; }
      speaker.cancel();
      return;
    }
    if (isTyping(e)) return;
    // A panel on screen must never trap a student who cannot see it: Space closes it and talks.
    if (openDialog()) {
      if (e.code !== "Space") return;
      $(openDialog()).hidden = true;
    }
    const waiting = state.phase === "welcome" || !$("resume").hidden;
    if (waiting && (e.key === "Enter" || e.code === "Space")) { e.preventDefault(); if (!e.repeat) resumeOrStart(); return; }
    if (e.code === "Space") { e.preventDefault(); if (!e.repeat) startTalk("auto"); return; }
    if (e.repeat || listener.active) return;
    const key = e.key.toLowerCase();
    if (key === "l") { if (lastSpoken.length) say(lastSpoken); return; }
    if (key === "[") { changeRate(-1); return; }
    if (key === "]") { changeRate(1); return; }
    if (key === "h") { toggleDialog("helpDialog", true); helpText(); return; }
    if (key === "o") { toggleDialog("settingsDialog", true); settingsMenu(); return; }
    if (state.phase !== "exam" && state.phase !== "practice") return;
    const keyCommands = { s: "status", r: "readAnswer", q: "readQuestion", u: "undo", n: "next", p: "previous", t: "time", v: "review" };
    if (key === "c") startTalk("command");
    else if (keyCommands[key]) perform({ type: keyCommands[key] }, `(key ${key.toUpperCase()})`);
  });

  document.addEventListener("keyup", e => {
    if (isTyping(e)) return;
    if (e.code === "Space" || (e.key && e.key.toLowerCase() === "c")) { e.preventDefault(); endTalk(); }
  });

  // Buttons should never keep the Space key: Space always means "talk".
  document.addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (btn && state.phase !== "welcome" && !btn.closest(".dialog")) btn.blur();
  });

  const talkBtn = $("talkBtn");
  talkBtn.addEventListener("pointerdown", e => { e.preventDefault(); startTalk("auto"); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => talkBtn.addEventListener(ev, () => endTalk()));

  // ---------- start and resume ----------
  async function resumeOrStart() {
    $("resume").hidden = true;
    const mic = IN_PREVIEW ? null : await listener.ensureMic();
    state.micStatus = mic ? "ok" : "denied";
    if (!mic) $(IN_PREVIEW ? "previewBanner" : "micWarning").hidden = false;
    save();
    render();
    if (state.phase === "exam" && state.startedAt) {
      tone("done");
      say(L("परीक्षा फिर से शुरू। आपके उत्तर सुरक्षित हैं।", "The exam continues. Your answers are safe.")).then(done => { if (done) announceQuestion(); });
    } else if (state.phase === "practice") {
      say(practiceLine(Math.min(state.practice.step, 4)));
    } else if (state.phase.startsWith("setup")) {
      ({ "setup-lang": askLanguage, "setup-name": askName, "setup-roll": askRoll,
        "setup-confirm": askConfirm, "setup-practice": askPractice })[state.phase]();
    } else {
      askLanguage();
    }
  }

  $("startBtn").onclick = resumeOrStart;
  $("resumeBtn").onclick = resumeOrStart;

  $("newExamBtn").onclick = async () => {
    await S.clearState();
    const keep = { rateIndex: state.rateIndex, settings: state.settings };
    state = Object.assign(freshState(), keep);
    pending = null;
    save();
    render();
    $("status").textContent = "New exam ready. Press Start.";
  };

  document.querySelectorAll("[data-lang-choice]").forEach(btn => { btn.onclick = () => setLanguage(btn.dataset.langChoice); });
  $("nameForm").onsubmit = e => { e.preventDefault(); const v = $("nameInput").value.trim(); if (v) setName(v); };
  $("rollForm").onsubmit = e => { e.preventDefault(); const v = C.parseRoll($("rollInput").value); if (v) setRoll(v); };
  $("confirmYes").onclick = () => askPractice();
  $("confirmNo").onclick = () => askName();
  $("practiceYes").onclick = () => startPractice();
  $("practiceNo").onclick = () => beginExam();
  $("skipPracticeBtn").onclick = () => beginExam();

  $("simForm").onsubmit = e => {
    e.preventDefault();
    const value = $("simInput").value;
    $("simInput").value = "";
    talkMode = $("simCommand").checked ? "command" : "auto";
    handleUtterance(value, null, null, null).then(() => { talkMode = "auto"; });
  };

  $("submitBtn").onclick = () => { if (state.phase === "exam") perform({ type: "submit" }, "submit (button)"); };
  $("reviewSubmitBtn").onclick = () => { closeReview(); if (state.phase === "exam") perform({ type: "submit" }, "submit (review)"); };
  $("printBtn").onclick = () => { try { window.print(); } catch (e) { /* print blocked in previews */ } };
  // The buttons are for a sighted helper, but they also speak, so the student hears what opened.
  $("helpBtn").onclick = () => { toggleDialog("helpDialog"); if (!$("helpDialog").hidden) helpText(); };
  $("settingsBtn").onclick = () => { toggleDialog("settingsDialog"); if (!$("settingsDialog").hidden && VOICE_PHASES.includes(state.phase)) settingsMenu(); };
  document.querySelectorAll("[data-close]").forEach(b => {
    b.onclick = () => {
      const d = b.closest(".dialog");
      if (d.id === "reviewDialog") { closeReview(); speaker.cancel(); } else d.hidden = true;
    };
  });
  document.querySelectorAll(".dialog").forEach(d => d.addEventListener("click", e => {
    if (e.target === d) { if (d.id === "reviewDialog") { closeReview(); speaker.cancel(); } else d.hidden = true; }
  }));

  // ---------- voice settings ----------
  function fillVoiceSelect(select, base, chosen) {
    const voices = speaker.listVoices(base);
    select.innerHTML = "";
    const auto = document.createElement("option");
    auto.value = "";
    auto.textContent = voices.length ? "Automatic (best available)" : "No voice found on this computer";
    select.appendChild(auto);
    voices.forEach(v => {
      const o = document.createElement("option");
      o.value = v.voiceURI;
      o.textContent = `${v.name} (${v.lang})`;
      select.appendChild(o);
    });
    select.value = chosen && voices.some(v => v.voiceURI === chosen) ? chosen : "";
  }

  function syncSettingsForm() {
    fillVoiceSelect($("voiceHi"), "hi", state.settings.voiceHi);
    fillVoiceSelect($("voiceEn"), "en", state.settings.voiceEn);
    $("rateInput").value = state.rateIndex;
    $("readbackInput").value = state.settings.readback;
    $("tipsInput").checked = !!state.settings.tips;
  }
  speaker.onVoices = () => { if (!$("settingsDialog").hidden) syncSettingsForm(); };

  $("voiceHi").onchange = e => { state.settings.voiceHi = e.target.value || null; applyVoiceSettings(); save(); say(hi("यह हिंदी आवाज़ है।")); };
  $("voiceEn").onchange = e => { state.settings.voiceEn = e.target.value || null; applyVoiceSettings(); save(); say({ text: "This is the English voice.", lang: "en-IN" }); };
  $("rateInput").oninput = e => { state.rateIndex = Number(e.target.value); applyVoiceSettings(); save(); };
  $("rateInput").onchange = () => say(L("यह नई गति है।", "This is the new speed."));
  $("readbackInput").onchange = e => setReadback(e.target.value);
  $("tipsInput").onchange = e => { state.settings.tips = e.target.checked; save(); };
  $("testVoiceBtn").onclick = () => say([hi("नमस्ते, मैं स्वलेख हूँ।"), { text: "Photosynthesis is how plants make food.", lang: "en-IN" }]);
  $("settingsForm").onsubmit = e => e.preventDefault();

  // ---------- clock: spoken time marks, warnings, auto-submit ----------
  setInterval(() => {
    renderTimer();
    if (state.phase !== "exam") return;
    const ms = remainingMs();
    for (const mark of TIME_MARKS) {
      if (!state.announced[mark] && ms <= mark * 60000) {
        TIME_MARKS.forEach(m => { if (m >= mark) state.announced[m] = true; });
        save();
        const urgent = mark * 60000 <= WARN_FROM_MS;
        const last = mark === TIME_MARKS[TIME_MARKS.length - 1];
        announce(pick(`${spokenTime(ms)} बचे हैं।${last ? " उसके बाद उत्तर अपने आप जमा हो जाएगा।" : ""}`, `${spokenTime(ms)} left.${last ? " After that your answers will be handed in automatically." : ""}`), urgent);
        break;
      }
    }
    if (ms <= 0) submitExam(true);
  }, 1000);

  setInterval(save, 10000); // safety net autosave

  // ---------- start ----------
  if (IN_PREVIEW) $("previewBanner").hidden = false;
  else if (!recognitionSupported) $("browserWarning").hidden = false;
  render();
  requestAnimationFrame(drawLevel);
  // After a reload mid-exam, the browser needs one key press before it may speak or listen again.
  if (VOICE_PHASES.includes(state.phase)) {
    $("resume").hidden = false;
    $("resumeText").textContent = state.phase === "exam"
      ? `Question ${state.current + 1} of ${P.questions.length} · ${formatClock(remainingMs())} left. Press Enter or Space to continue.`
      : "Setup was not finished. Press Enter or Space to continue.";
  }
  $("status").textContent = "Press Start, or Enter, to begin.";
})();
