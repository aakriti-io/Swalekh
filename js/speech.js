// Speech in and speech out.
// - Listener: push-to-talk speech recognition (browser Web Speech API) + audio recording.
// - Speaker: text-to-speech with Hindi and Indian English voices.
(function () {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ---------- Listener ----------
  class Listener {
    constructor() {
      this.supported = !!Recognition;
      this.recognition = null;
      this.stream = null;
      this.recorder = null;
      this.chunks = [];
      this.finalText = "";
      this.interimText = "";
      this.confidences = [];
      this.active = false;
      this.onInterim = () => {};
      this.onError = () => {};
    }

    // Ask for the microphone once and keep the stream open for the whole exam.
    async ensureMic() {
      if (this.stream) return this.stream;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        this.stream.getAudioTracks().forEach(track => {
          track.onended = () => { this.stream = null; this.analyser = null; this.onError("mic-lost"); };
        });
        // Live microphone level, so everyone can see that Swalekh is hearing the student.
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const source = ctx.createMediaStreamSource(this.stream);
          this.analyser = ctx.createAnalyser();
          this.analyser.fftSize = 512;
          source.connect(this.analyser);
          this.levelData = new Uint8Array(this.analyser.fftSize);
          this.audioCtx = ctx;
        } catch (e) {
          this.analyser = null;
        }
      } catch (e) {
        this.onError("mic-denied");
        this.stream = null;
      }
      return this.stream;
    }

    // Microphone loudness from 0 to 1.
    level() {
      if (!this.analyser) return 0;
      if (this.audioCtx && this.audioCtx.state === "suspended") this.audioCtx.resume();
      this.analyser.getByteTimeDomainData(this.levelData);
      let sum = 0;
      for (let i = 0; i < this.levelData.length; i++) {
        const v = (this.levelData[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / this.levelData.length) * 4);
    }

    start(lang) {
      if (this.active) return;
      this.active = true;
      this.finalText = "";
      this.interimText = "";
      this.confidences = [];
      this.chunks = [];
      this.lastError = null;

      // Record raw audio so the invigilator can check the written answer later.
      if (this.stream && window.MediaRecorder) {
        try {
          this.recorder = new MediaRecorder(this.stream);
          this.recorder.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
          this.recorder.start();
        } catch (e) {
          this.recorder = null;
        }
      }

      if (!this.supported) return;
      const rec = new Recognition();
      rec.lang = lang || "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = event => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const alt = result[0];
          if (result.isFinal) {
            this.finalText += (this.finalText ? " " : "") + alt.transcript.trim();
            if (typeof alt.confidence === "number" && alt.confidence > 0) this.confidences.push(alt.confidence);
          } else {
            interim += alt.transcript;
          }
        }
        this.interimText = interim.trim();
        this.onInterim((this.finalText + " " + this.interimText).trim());
      };
      rec.onerror = e => {
        if (e.error === "aborted") return;
        if (e.error === "no-speech") { this.lastError = "no-speech"; return; }
        this.lastError = e.error;
        this.onError(e.error);
      };
      this.recognition = rec;
      this._ended = new Promise(resolve => { rec.onend = resolve; });
      try { rec.start(); } catch (e) { /* already started */ }
    }

    // Stop listening. Resolves with { text, confidence, blob }.
    async stop() {
      if (!this.active) return { text: "", confidence: null, blob: null };
      this.active = false;

      const blobPromise = new Promise(resolve => {
        if (!this.recorder || this.recorder.state === "inactive") return resolve(null);
        this.recorder.onstop = () => {
          const type = (this.chunks[0] && this.chunks[0].type) || "audio/webm";
          resolve(this.chunks.length ? new Blob(this.chunks, { type }) : null);
        };
        try { this.recorder.stop(); } catch (e) { resolve(null); }
      });

      if (this.recognition) {
        // Give the recogniser a moment to deliver the last words before stopping.
        await new Promise(r => setTimeout(r, 350));
        try { this.recognition.stop(); } catch (e) { /* ignore */ }
        await Promise.race([this._ended, new Promise(r => setTimeout(r, 2500))]);
      }

      let text = this.finalText;
      let confidence = this.confidences.length
        ? this.confidences.reduce((a, b) => a + b, 0) / this.confidences.length
        : null;
      // If the recogniser never finalised, fall back to the last interim words, marked as unsure.
      if (!text && this.interimText) {
        text = this.interimText;
        confidence = 0.4;
      }
      const blob = await blobPromise;
      this.recognition = null;
      return { text: text.trim(), confidence, blob, error: this.lastError };
    }
  }

  // ---------- Speaker ----------
  class Speaker {
    constructor() {
      this.supported = "speechSynthesis" in window;
      this.voices = [];
      this.rate = 1;
      this.preferred = { hi: null, en: null };
      if (this.supported) {
        const load = () => { this.voices = window.speechSynthesis.getVoices(); if (this.onVoices) this.onVoices(); };
        load();
        window.speechSynthesis.onvoiceschanged = load;
      }
    }

    // Voices available on this computer for a language ("hi" or "en"), Indian voices first.
    listVoices(base) {
      const list = this.voices.filter(v => v.lang && v.lang.replace("_", "-").toLowerCase().startsWith(base));
      return list.sort((a, b) => Number(/-in$/i.test(b.lang.replace("_", "-"))) - Number(/-in$/i.test(a.lang.replace("_", "-"))));
    }

    pickVoice(lang) {
      const base = lang.split("-")[0];
      const preferred = this.preferred && this.preferred[base];
      if (preferred) {
        const chosen = this.voices.find(v => v.voiceURI === preferred);
        if (chosen) return chosen;
      }
      return this.voices.find(v => v.lang === lang)
        || this.voices.find(v => v.lang && v.lang.replace("_", "-").startsWith(base))
        || null;
    }

    cancel() {
      this.generation = (this.generation || 0) + 1;
      if (this.supported) window.speechSynthesis.cancel();
    }

    get speaking() {
      return this.supported && window.speechSynthesis.speaking;
    }

    // Speak one or more parts: [{ text, lang }]. Resolves true if it finished, false if interrupted.
    // Each new say() or cancel() stops whatever was still queued.
    say(parts) {
      if (!Array.isArray(parts)) parts = [parts];
      if (!this.supported) return Promise.resolve(true);
      this.cancel();
      const gen = this.generation;
      return parts.reduce((chain, part) => chain.then(() => new Promise(resolve => {
        if (gen !== this.generation || !part.text) return resolve();
        const u = new SpeechSynthesisUtterance(part.text);
        u.lang = part.lang || "hi-IN";
        const voice = this.pickVoice(u.lang);
        if (voice) u.voice = voice;
        u.rate = this.rate;
        u.onend = resolve;
        u.onerror = resolve;
        window.speechSynthesis.speak(u);
      })), Promise.resolve()).then(() => gen === this.generation);
    }
  }

  window.SwalekhSpeech = { Listener, Speaker, recognitionSupported: !!Recognition };
})();
