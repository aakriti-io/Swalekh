# Swalekh — Apne swar mein likho

**A voice scribe for students who cannot write their own exam.**

Students who are blind, have cerebral palsy, or cannot use both arms take Indian board exams through a human scribe, and the rules say the scribe must study in a lower class than the student. Scribes cancel, write slowly, or misunderstand, and the student's marks depend on them.

Swalekh replaces the human scribe with one that only writes what it hears. It reads each question aloud, the student answers by speaking in Hindi, English or both, and Swalekh writes the answer word for word. The student can hear the answer back and edit it by voice. Every answer's original audio is kept so an invigilator can check it.

Built for the Scaler × Wispr Flow "Build for Bharat" hackathon · Theme: **Inclusive education**.

**Start here:** [Landing page](https://aakriti-io.github.io/Swalekh/home.html) · [Live exam](https://aakriti-io.github.io/Swalekh/) · [Meet Kavya, our persona](https://aakriti-io.github.io/Swalekh/story.html) · [Invigilator view](https://aakriti-io.github.io/Swalekh/invigilator.html) · [Teachers: set a paper](https://aakriti-io.github.io/Swalekh/paper-setup.html)

## At a glance

**Who it's for:** Kavya, 15, blind since birth, writing her Class 10 boards in a government Hindi-medium school. She is a persona built from documented student experiences and calls with two schools for the blind in Bengaluru (13 Dec 2026). One school still depends on volunteer scribes and has availability and cost problems "most of the time". The other already lets students write exams on laptops, so the laptop is already accepted in the exam hall.

**Problems it solves**

| Problem with a human scribe | What Swalekh does |
|---|---|
| A scribe has to be found, and may cancel or arrive late | Always available on any school laptop with Chrome |
| The scribe's speed decides her marks | She speaks at her own pace; extra time is added automatically |
| She can't check what was written | Every line is read back; she edits by voice ("remove the line after oxygen") |
| Numbers and "not" get misheard, and change the meaning | A risky-word check: "I heard the numbers 100 and 37, and the word not" |
| The scribe may not write her language | Hindi, English and Hinglish, for answers and commands |
| No proof of what she actually said | Her own recording sits behind every line in the invigilator view |
| The internet or speech service fails | Her answer is saved as audio for the examiner, so nothing is lost |

**What makes it different**
- **Talk like you would to a scribe:** no wake word needed. "Chauthe prashn par chalo", "read my answer", "kitna time bacha hai?" Commands are never written into the answer.
- **Maths and chemistry by voice:** "x square plus 2x equals 5" becomes x² + 2x = 5; "6 CO2 plus 6 H2O gives C6H12O6" becomes 6CO₂ + 6H₂O → C₆H₁₂O₆.
- **Eyes-closed mode (press E):** the screen goes dark so anyone can use Swalekh exactly as Kavya does.
- **Low-vision mode:** "make it bigger" gives large, high-contrast text.
- **Designed for ears first:** rising and falling tones for listening and done, a spoken summary on submit, words that appear like ink, a live voice ring that shows who is talking, and support for reduced motion.
- **No AI answers. Only hers.** Swalekh never suggests, completes or improves an answer. Chrome's speech service only turns sound into text; everything else (command detection, mishearing fixes, voice editing, maths, the exam engine, voice proof) is our own code.

---

## Run it

You need Docker and Google Chrome.

```bash
git clone <this-repo-url>
cd <repo-folder>
docker compose up
```

Open **http://localhost:3000** in Google Chrome and allow the microphone when asked.

- No API keys or `.env` file are needed. Speech recognition and speech output use the browser's built-in Web Speech API.
- Use `http://localhost` (not a network IP address): browsers only allow the microphone on localhost or HTTPS.
- Chrome's speech recognition needs an internet connection (see "What it depends on").

**Short demo timer:** open http://localhost:3000/?demo=1 for a 4-minute exam, so the time warnings and auto-submit can be seen quickly.

**Invigilator view:** open http://localhost:3000/invigilator.html in a second tab. It updates live and cannot edit answers.

**No microphone?** Open "Test without a microphone" at the bottom of the page and type what the student would say. Every flow works the same way.

---

## How a student uses it

Hold **Space** (or the big button) and speak. Release to finish.

A rising tone means Swalekh is listening; a falling tone means it stopped. A soft click means words were written.

1. **Language:** Swalekh asks: "Aap Hindi, English, ya dono mein likhengi?" The student says "Dono".
2. **Name:** "Riya Sharma".
3. **Roll number:** digit by digit, as digits or words ("4 5 2 1", "chaar paanch do ek", "four five two one").
4. **Confirm:** Swalekh reads both back and the student says "Haan". (The invigilator can also type name and roll number.)
5. **Optional one-minute practice (clock not running):** Swalekh guides the student through the four things she needs most: speak a sentence, "Swalekh, padh ke sunao", "Swalekh, undo", and "Swalekh, main kahan hoon". She can skip it with "Swalekh, abhyas chhodo".
6. **Exam starts:** Swalekh announces the number of questions and the time (60 minutes + 20 minutes compensatory time), then reads Question 1.
7. **Dictation:** anything the student says is written exactly as spoken. Spoken punctuation is converted: "full stop", "comma", "poorn viraam", "naya paragraph", "question mark".
8. **Commands:** any sentence starting with **"Swalekh"** is a command and is never written into the answer.
9. **Review:** on the last question, and before submitting, Swalekh offers "Swalekh, review": it reads every question and answer aloud and says which are empty. A review panel shows the same for the invigilator.
10. **Submit:** "Swalekh, submit". Swalekh lists empty questions and only submits when the student says "Haan, submit karo". A printable answer sheet is produced.

### Voice commands

| Say | Does |
|---|---|
| Swalekh, main kahan hoon? / where am I / status | Question number, lines written, time left, and which questions are still empty |
| Swalekh, padh ke sunao / read my answer | Reads the answer back, line by line |
| Swalekh, prashn dobara padho / read the question | Reads the question again |
| Swalekh, aakhri vaakya hatao / delete | Removes the last sentence and says what was removed |
| Swalekh, oxygen ke baad wali line hatao / remove everything after oxygen | Deletes what comes after a word she heard in the read-back (to the end of that sentence), then says what was removed and how the sentence now ends |
| Swalekh, oxygen se pehle wala hissa hatao / remove everything before oxygen | Deletes from the start of that sentence up to the word |
| Swalekh, "…" hatao / remove the word … | Deletes a word or phrase |
| Swalekh, X ki jagah Y likho / replace X with Y | Replaces words (spacing and case are forgiven: "photo synthesis" finds "photosynthesis") |
| Swalekh, doosri line badlo: … / change the second line to … | Replaces line 2 (if the new text is missing, Swalekh asks for it) |
| Swalekh, undo / wapas lao | Reverses the last change |
| Swalekh, poora uttar mitao / undo all the answer / start again | Crosses out the whole answer so she can begin again; "undo" brings it back |
| Swalekh, agla prashn / next / aage · pichla prashn / previous | Moves between questions |
| Swalekh, prashn 2 ka uttar sunao | Hears another answer without moving |
| Swalekh, review / sab sunao | Reads every question and answer, then says which are empty |
| Swalekh, prashn 3 par jao / go to question 3 · aakhri prashn | Jumps to a question, or the last one |
| Swalekh, isko baad mein karte hain / skip | Leaves this question for later and goes to the next one still to do |
| Swalekh, kitna samay bacha hai / time | Says the time left |
| Swalekh, kaun se prashn baaki hain | Lists unanswered questions |
| Swalekh, ruko / shuru karo | Pauses / resumes writing |
| Swalekh, phir se bolo / repeat that | Repeats the last thing Swalekh said |
| Swalekh, dheere bolo / tez bolo | Slower / faster speech |
| Swalekh, awaaz badlo | Switches to another voice installed on the computer |
| Swalekh, har line sunao / thoda sunao / mat sunao | After writing: read the whole new line, the last few words (default), or nothing |
| Swalekh, madad / help | Lists the commands |
| Swalekh, submit | Starts the submit confirmation |

Commands also work in Devanagari as recognised by the browser (e.g. "स्वलेख, पढ़ के सुनाओ"), and common mis-hearings of the wake word ("Swalik", "स्वालिक") are accepted.

**When the recogniser mishears:** speech recognition often turns "Swalekh, undo the whole answer" into "Malik and do the whole answer", or writes English instruction words in Devanagari ("रिमूव द लाइन आफ्टर ऑक्सीजन"). Swalekh handles this in layers so instructions do not end up in the answer:

1. Commands are read from a cleaned-up form of what was heard: "and do" becomes "undo", "रिमूव/आफ्टर/आंसर" become "remove/after/answer". The dictation itself is never changed.
2. Common mishearings of the wake word ("Malik", "Salik", "सुलेख"…) count as the wake word only when a real command follows, so "Malik said the plant needs water" is still written.
3. Word edits find words by sound as well as spelling, so "ऑक्सीजन" finds "oxygen" and "क्लोरोफिल" finds "chlorophyll".
4. A sentence that sounds like an instruction but is not understood is never written silently. Swalekh reads it back and asks "should I write this?"
5. Anything said while C is held is never written.
6. After every piece of dictation, Swalekh says the last few words it wrote, so the student always knows what went on the page.

**Built for the finale:**
- **Meet Kavya (`story.html`):** the persona behind every decision, a composite built from documented experiences of blind students, with a journey map of exam day "today, with a scribe" versus "with Swalekh".
- **Her voice behind every line:** in the invigilator view, click any line of an answer and hear the student saying it.
- **Risky words confirmed:** after each sentence Swalekh confirms numbers and negations ("Check: I heard the numbers 100 and 37, and the word not"), the errors that change marks and that a blind student can't catch by scanning.
- **Two instructions at once:** "go to question four and replace the second line", "agle prashn par chalo aur mera uttar sunao".
- **Teachers set the paper (`paper-setup.html`):** type or speak the questions, add the other language, hear them as the student will, and set the time. Extra time (20 minutes per hour) is added automatically.
- **Writing you can see:** words appear like ink as she speaks, rings ripple while Swalekh listens, and questions slide in the direction she moved. Each has a matching sound cue for the student.
- **Each spoken answer becomes its own sentence** with a full stop, as a scribe would write it, and at submit she hears a summary: questions answered, lines written and time to spare.

**Maths and science by voice:** spoken maths becomes symbols: "x squared plus two x plus one equals zero" is written as `x² + 2x + 1 = 0`, "H two O" as `H₂O`, "C6H12O6" as `C₆H₁₂O₆`, "hundred degree celsius" as `100 °C`, and "square root of 16" as `√16`. Words only become symbols between numbers or single-letter variables, so "water into glucose" and "a plus point" stay as they are. When the answer is read back, the symbols are spoken as words ("x squared plus 2 x…").

**Fallback when speech recognition fails:** the microphone recording works offline but the speech-to-text service does not. If recognition fails (no internet, service down, or an unsupported browser) while the student is answering, Swalekh keeps her words as an **audio answer** inside the answer (`[Audio answer 1: saved for the examiner]`) and tells her plainly that nothing is lost. The invigilator view shows a player for each audio answer under its question. Keyboard keys keep working for moving and time (N, P, T), and when recognition comes back Swalekh says so and starts writing again.

**Speaks the student's language:** at the start Swalekh greets the student in Hindi and English and asks which language she will answer in. Everything after that follows her choice. In **English** every reply, prompt, tip, time warning and the practice round is in English, and questions are read from the English version of the paper. In **Hindi** it all comes in Hindi, with Hindi questions. With **both**, replies are in Hindi with English terms and each question is read as printed. Commands are understood in English, Hindi and Hinglish whichever she picks ("go to question four", "chauthe prashn par chalo", "चौथे प्रश्न पर चलो"). Like a board paper, `js/paper.js` holds each question in both languages.

**Talk to it like a human scribe, no wake word needed:** the student does not have to say "Swalekh" first. A short sentence phrased as a request to the scribe is understood: "chauthe prashn par chalo", "question for", "kitna time bacha hai", "thoda dheere bolo", "mera uttar sunao", "undo", "submit". If she says "prashn par chalo" without a number, Swalekh asks "kis prashn par?", as a person would. Ordinary answers are always written, including short or awkward ones like "Next, the plant absorbs water", "Respiration is slow and needs time" and "Plants remove carbon dioxide from the air". When an answer like that would look like an edit, Swalekh checks whether those words are actually in the answer, and asks before writing if not. "Swalekh" still works, and anything said after it is never written.

**Nothing depends on seeing the screen:** H speaks the help and O speaks the voice settings. Saying "madad" or "settings" does the same. The settings are a short spoken conversation: "dheere", "tez", "doosri awaaz", "poori line sunao", "bas". The panels also open on screen for a sighted helper, but they never trap the keyboard: Space closes them and starts listening.

**Commands never end up in the answer by accident:** besides the wake word, Swalekh also understands edits and read-back said without it ("oxygen ke baad wali line hatao", "mera uttar padh ke sunao"), ignores one mis-heard first word ("Ek mera uttar padhkar sunao"), splits a sentence that has the wake word in the middle (the first part is written, the rest is run as a command), and asks before writing a short sentence that ends like an instruction ("…hatao", "…sunao") but was not understood.

**Skipping like a real exam:** moving on from an empty question marks it "Skipped · come back" (dashed red in the question list). Swalekh keeps track: "where am I", review and submit all say which questions were left for later, and on the last question Swalekh asks "Prashn 2 baad ke liye rakha hai. Kya prashn 2 par chalein?"

**Keyboard (the three-button headset in the full product):** Space = hold to talk · S = where am I · R = read back · Q = read question · N / P = next / previous · T = time left · U = undo · V = review · L = repeat last · [ / ] = slower / faster · H = hear all commands · O = hear voice settings · hold C = speak a command without saying "Swalekh" · Esc = stop speaking.

### Built for a student who cannot see the screen

- **Learn before the clock starts:** the optional practice round teaches writing, reading back, undo, clearing the whole answer and "where am I" in about a minute. It ends by teaching the C key for commands that must never be written.
- **Replies like a human scribe:** polite, short confirmations ("जी, लिख लिया", "जी, लाइन 2 बदल दी", "माफ़ कीजिए, कुछ सुनाई नहीं दिया"), worded so they never assume the student's gender.
- **Help is one command away:** "Swalekh, madad" speaks the commands; H also opens a grouped commands panel for the invigilator. One-time spoken tips appear the first time they are useful (for example, how to undo after the first line).
- **Voice settings:** Hindi voice, English voice, speed, read-each-line-back and tips, from the Voice button or by voice.
- **Always oriented:** every question change announces "Prashn 2, 4 mein se", the marks, the question, how many lines are already written, and the time left. "Swalekh, main kahan hoon" or S gives the full picture at any moment.
- **Time without looking:** spoken time at 60, 45, 30 and 15 minutes left, then a three-pip warning sound with the time at 5 and 1 minute, and a final notice that the answer will be submitted automatically. Announcements wait until she stops speaking.
- **Sound for every action:** listening start and stop, words saved, errors and warnings each have their own tone.
- **Her pace:** speech speed can be changed by voice or with [ and ], and the last message can be repeated.
- **Line numbers mean something:** the answer is shown as a ruled answer booklet with one sentence per numbered line, so "change line 2" matches what a sighted invigilator sees.
- **Never stuck:** if nothing is heard, Swalekh says whether the microphone seems silent or the speech was not understood. After a reload or power cut, a resume screen brings her back to the same question with the time left.

### When things go wrong

- **Unsure recognition:** if the recogniser's confidence is low, Swalekh does not guess. It asks "Kya aapne … kaha?" and waits for "haan", "nahi", or the corrected words.
- **Unknown command:** "Yeh command samajh nahi aayi. Kya ise uttar mein likhun?"
- **Noise:** audio is captured only while Space is held, so noise between answers is ignored. If nothing is understood, nothing is written and Swalekh asks the student to repeat.
- **Mixed languages:** Hindi and English in one sentence is written as recognised. Nothing is translated or rephrased.
- **Microphone lost:** Swalekh says so aloud, shows it in the invigilator view, and keeps all text.
- **Safety:** answers autosave on this computer every 10 seconds and after every change. After a reload, a "Your answers are safe" screen resumes the exam on the same question (press Enter or Space).
- **Time:** spoken time marks and warnings (only between sentences), and auto-submit at zero.

---

## What it depends on

| Dependency | Used for | Risk | Plan |
|---|---|---|---|
| Web Speech API — SpeechRecognition (Chrome) | Speech to text, `hi-IN` and `en-IN` | In Chrome it uses an online speech service: needs internet, and availability or behaviour can change | Replace with an on-device Indian-language speech model running on the exam laptop, so it works fully offline |
| Web Speech API — SpeechSynthesis | Reading questions and confirmations aloud | Hindi voice quality varies by computer | Bundle a fixed Hindi and English voice in the full product |
| MediaRecorder + IndexedDB | Saving each answer's audio locally | Storage limits on old machines | Export audio with the answer sheet at submit |

No paid APIs, no accounts, no data leaves the computer apart from the browser's own speech-recognition service.

---

## Project structure

```
index.html         Student screen
invigilator.html   Read-only invigilator view with audio log
css/style.css      Large, high-contrast layout and print styles
js/paper.js        Demo question paper (Class 10 Science, Hindi + English)
js/speech.js       Push-to-talk recognition, audio recording, text-to-speech
js/commands.js     Wake word, command parsing, punctuation, line editing
js/store.js        localStorage (exam state) and IndexedDB (audio)
js/app.js          Exam flow: setup, dictation, commands, timer, submit
Dockerfile         nginx serving the static files
docker-compose.yml Starts the app on port 3000
```

## Limitations of this prototype

- Maths, equations and diagrams are not supported yet; the first version covers text answers.
- Browser recognition may write English words inside a Hindi sentence in Devanagari, for example "फोटोसिंथेसिस".
- Speech recognition currently needs internet (see dependencies).
- One demo paper is built in. The full product would load the board's paper.
