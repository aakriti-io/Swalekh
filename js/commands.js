// Understanding what the student said.
// Commands start with the wake word "Swalekh". Everything else is dictation and is written word for word.
// Recognition can return Hindi in Devanagari, Hinglish in Roman script, or English, so every pattern covers all three.
(function () {
  // Ways the recogniser may hear "Swalekh". Rare word on purpose: students never say it inside an answer.
  const WAKE = /^\s*(?:(?:hey|hi|ok|okay|are|arre|acha|achha|हे|ओके|अरे|अच्छा)[\s,]+)?(swalekh|swa\s*lekh|svalekh|sva\s*lekh|swalek|swaleck|swallekh|swale kh|swalik|swaleek|swalak|swaalek|swalekha|svalik|sualekh|swa\s*lik|swa\s*leak|swale|स्वलेख|स्व\s*लेख|सवलेख|स्वालेख|स्वलेक|स्वलेखा|शवलेख|स्वलेश|स्वालिक|स्वलिक|सवालिक|स्वलीक|स्वालेक|स्वलेख़)(?=[\s,।.!:-]|$)[\s,।.!:-]*/i;

  const NUMBER_WORDS = [
    [1, ["1", "१", "one", "first", "1st", "ek", "pehla", "pehli", "pehle", "pahla", "pahli", "pahle", "pehela", "एक", "पहला", "पहली", "पहले"]],
    [2, ["2", "२", "two", "second", "2nd", "do", "doosra", "doosri", "doosre", "dusra", "dusri", "dusre", "doosare", "दो", "दूसरा", "दूसरी", "दूसरे", "दुसरे", "दुसरा"]],
    [3, ["3", "३", "three", "third", "3rd", "teen", "tin", "teesra", "teesri", "teesre", "tisra", "tisri", "tisre", "तीन", "तीसरा", "तीसरी", "तीसरे", "तिसरे"]],
    [4, ["4", "४", "four", "fourth", "4th", "char", "chaar", "chautha", "chauthi", "chauthe", "chautho", "chotha", "chothe", "chothi", "choutha", "chouthe", "चार", "चौथा", "चौथी", "चौथे", "चोथे", "चोथा"]],
    [5, ["5", "५", "five", "fifth", "5th", "paanch", "panch", "paanchva", "panchva", "paanchve", "panchve", "पांच", "पाँच", "पांचवा", "पांचवें", "पांचवे", "पांचवीं", "पाँचवाँ", "पाँचवें"]],
    [6, ["6", "६", "six", "sixth", "6th", "chhe", "chhah", "chhatha", "chhathe", "छह", "छः", "छठा", "छठी", "छठे"]]
  ];
  // "question for" / "question to": the recogniser writes the number as a sound-alike word right after "question".
  const AFTER_QUESTION = { for: 4, fore: 4, to: 2, too: 2, tu: 2, free: 3, tree: 3, won: 1, van: 1, फोर: 4, टू: 2, थ्री: 3, वन: 1 };

  function normalize(text) {
    return (text || "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[।,.!?;:"()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Speech recognition often mangles English instruction words, especially in Hindi mode, where it writes them in
  // Devanagari ("रिमूव द लाइन आफ्टर ऑक्सीजन") or splits them ("and do" for "undo"). Commands are understood from
  // this canonical form; dictation is never changed by it.
  const CANON = [
    [/(^|\s)(and|an|un|on|end|en)\s+(do|due|doo)(?=\s|$)/g, "$1undo"],
    [/(^|\s)(undue|undoo|andu|undu)(?=\s|$)/g, "$1undo"],
    [/(^|\s)(अनडू|अन डू|अंडू|अण्डू|अन्डू|एंड डू|अनदो|अंडो)(?=\s|$)/g, "$1undo"],
    [/(^|\s)गो टू(?=\s|$)/g, "$1go to"],
    [/(^|\s)(रिमूव|रिमूव़|रिमूफ|रीमूव)(?=\s|$)/g, "$1remove"],
    [/(^|\s)(डिलीट|डिलिट)(?=\s|$)/g, "$1delete"],
    [/(^|\s)(आफ्टर|ऑफ्टर)(?=\s|$)/g, "$1after"],
    [/(^|\s)(बिफोर|बिफ़ोर)(?=\s|$)/g, "$1before"],
    [/(^|\s)(आंसर|आन्सर|आंसर्स|ऑन्सर)(?=\s|$)/g, "$1answer"],
    [/(^|\s)(क्वेश्चन|क्वेशचन|क्वेश्चन्स|क्वेस्चन)(?=\s|$)/g, "$1question"],
    [/(^|\s)(नेक्स्ट|नेक्स)(?=\s|$)/g, "$1next"],
    [/(^|\s)(होल|हॉल)(?=\s|$)/g, "$1whole"],
    [/(^|\s)(ऑल|आल)(?=\s|$)/g, "$1all"],
    [/(^|\s)(क्लियर|क्लीयर)(?=\s|$)/g, "$1clear"],
    [/(^|\s)(इरेज़|इरेज|इरेस)(?=\s|$)/g, "$1erase"],
    [/(^|\s)(एवरीथिंग|एवरीथिंक)(?=\s|$)/g, "$1everything"],
    [/(^|\s)(एंटायर|एनटायर)(?=\s|$)/g, "$1entire"],
    [/(^|\s)(रिप्लेस)(?=\s|$)/g, "$1replace"],
    [/(^|\s)(विद)(?=\s|$)/g, "$1with"],
    [/(^|\s)(रीड)(?=\s|$)/g, "$1read"],
    [/(^|\s)(रिपीट)(?=\s|$)/g, "$1repeat"],
    [/(^|\s)(स्किप)(?=\s|$)/g, "$1skip"],
    [/(^|\s)(लास्ट)(?=\s|$)/g, "$1last"],
    [/(^|\s)(प्रीवियस|प्रिवियस)(?=\s|$)/g, "$1previous"],
    [/(^|\s)(स्टार्ट)(?=\s|$)/g, "$1start"],
    [/(^|\s)(अगेन)(?=\s|$)/g, "$1again"],
    [/(^|\s)(वर्ड)(?=\s|$)/g, "$1word"],
    [/(^|\s)(रिव्यू|रिव्यु)(?=\s|$)/g, "$1review"],
    [/(^|\s)(सबमिट)(?=\s|$)/g, "$1submit"],
    [/(^|\s)(हेल्प)(?=\s|$)/g, "$1help"],
    [/(^|\s)(टाइम|टाईम)(?=\s|$)/g, "$1time"],
    [/(^|\s)(सेटिंग|सेटिंग्स|सैटिंग|सैटिंग्स)(?=\s|$)/g, "$1settings"],
    [/(^|\s)(वॉइस|वाइस|वोइस)(?=\s|$)/g, "$1voice"],
    [/(^|\s)(पर|पे|per|pe|pay)(?=\s|$)/g, "$1par"],
    [/(^|\s)(लाईन)(?=\s|$)/g, "$1लाइन"],
    [/(^|\s)द(?=\s|$)/g, "$1the"]
  ];
  function canonicalize(text) {
    let t = " " + normalize(text) + " ";
    for (const [re, to] of CANON) t = t.replace(re, to);
    return t.replace(/\s+/g, " ").trim();
  }

  // Words "Swalekh" is often misheard as. Some are real words ("Malik", "सुलेख"), so they only count as the
  // wake word when what follows is a command Swalekh understands.
  const WEAK = "(?:malik|malek|maalik|salik|salek|saalik|walek|walekh|valekh|swalak|savalek|savlek|sawalek|sawlekh|salekh|sulekh|swallow|swala|swalay|shwalekh|swaleg|swa leg|मालिक|सालिक|सलेख|सुलेख|वालेख|सवालेक|सवलेक|स्वला|स्वालक|श्वलेख)";
  const WEAK_START = new RegExp("^\\s*" + WEAK + "(?=[\\s,।.!:-]|$)[\\s,।.!:-]*", "i");
  const WEAK_INSIDE = new RegExp("(\\s)" + WEAK + "(?=[\\s,।.!:-]|$)[\\s,।.!:-]*", "i");
  const isKnown = cmd => cmd && cmd.type !== "unknown" && cmd.type !== "empty";

  // "Malik and do the whole answer" → the rest, if it is a command; otherwise null (it was dictation).
  function stripWeakWake(text) {
    const m = (text || "").match(WEAK_START);
    if (!m) return null;
    const rest = text.slice(m[0].length).trim();
    if (!rest || normalize(rest).split(" ").length > 12) return null;
    return isKnown(parseCommand(rest)) ? rest : null;
  }

  // "Undo all the answer", "poora uttar mitao", "start again": cut the whole answer, as a human scribe would.
  const CLEAR_VERB = /(^|\s)(undo|delete|clear|erase|remove|cut|wipe|scratch|cancel|mitao|mita|hatao|hata|kaato|kaat|kato|kat|saaf|मिटाओ|मिटा|हटाओ|हटा|काटो|काट|काटिए|साफ़|साफ|मिटाइए|हटाइए)(\s|$)/;
  const WHOLE = /(^|\s)(whole|all|entire|full|complete|everything|poora|pura|poori|puri|saara|sara|saari|sari|पूरा|पूरी|पूरे|सारा|सारी|सारे|sab|सब)(\s|$)/;
  const ANSWER_NOUN = /(^|\s)(answer|uttar|उत्तर|jawab|जवाब|everything|kuch|कुछ|likha|लिखा|text)(\s|$)/;
  const RESTART = /(start (again|over|afresh|from scratch|from the beginning)|from scratch|phir se likhte|phir se likhenge|फिर से लिखते|फिर से लिखेंगे|naye sire se|नए सिरे से|नये सिरे से|shuru se likh|शुरू से लिख|dobara likhte|दोबारा लिखते|दोबारा लिखेंगे)/;
  function isClearAnswer(t) {
    if (/(^|\s)(after|before|ke baad|के बाद|se pehle|से पहले|ki jagah|की जगह|instead|with)(\s|$)/.test(t)) return false;
    if (RESTART.test(t)) return true;
    if (!CLEAR_VERB.test(t) || !WHOLE.test(t)) return false;
    return ANSWER_NOUN.test(t) || t.split(" ").length <= 3;
  }

  // Returns the text after the wake word, or null if it does not start with the wake word.
  function stripWake(text) {
    const m = (text || "").match(WAKE);
    return m ? text.slice(m[0].length).trim() : null;
  }

  function findNumber(text) {
    const devanagariDigits = "०१२३४५६७८९";
    const digitMatch = text.match(/[0-9०-९]+/);
    if (digitMatch) {
      const ascii = digitMatch[0].replace(/[०-९]/g, d => String(devanagariDigits.indexOf(d)));
      return parseInt(ascii, 10);
    }
    const words = normalize(text).split(" ");
    for (const [value, forms] of NUMBER_WORDS) {
      if (words.some(w => forms.includes(w))) return value;
    }
    for (let i = 0; i + 1 < words.length; i++) {
      if (/^(question|prashn|prashna|प्रश्न|सवाल|q|number|नंबर)$/.test(words[i]) && AFTER_QUESTION[words[i + 1]]) return AFTER_QUESTION[words[i + 1]];
    }
    return null;
  }

  const has = (t, re) => re.test(t);
  const MOTION = /(^|\s)(go|move|jump|take me|open|chalo|chaliye|chalein|chalte|chal|jao|jaiye|jaye|le chalo|kholo|चलो|चलिए|चलें|चलते|जाओ|जाइए|जाएँ|ले चलो|खोलो)(?=\s|$)/;

  // Parse a command (text already has the wake word removed).
  function parseCommand(raw) {
    const t = canonicalize(raw);
    if (!t) return { type: "empty" };
    const lr = langRequest(raw);
    if (lr) return lr;

    if (has(t, /(settings|setting|सेटिंग|awaaz ki setting|voice setting|आवाज़ की सेटिंग|आवाज की सेटिंग|awaaz ke options)/)) return { type: "settings" };

    if (has(t, /(abhyas chhodo|abhyaas chhodo|अभ्यास छोड़ो|अभ्यास छोडो|skip practice|skip the practice)/)) return { type: "skipPractice" };

    if (has(t, /(awaaz badlo|awaz badlo|आवाज़ बदलो|आवाज बदलो|दूसरी आवाज़|दूसरी आवाज|change voice|change the voice|voice change|another voice)/)) {
      return { type: "changeVoice" };
    }

    if (has(t, /(bada karo|bada likho|bade akshar|बड़ा करो|बड़ा लिखो|बड़े अक्षर|make it bigger|bigger text|large text|zoom in|text bigger|make the text bigger)/)) return { type: "bigText" };
    if (has(t, /(chhota karo|chota karo|छोटा करो|normal size|smaller text|make it smaller|zoom out|text smaller|make the text smaller)/)) return { type: "normalText" };
    if (has(t, /(thoda sunao|थोड़ा सुनाओ|थोड़ा सा सुनाओ|aakhri shabd sunao|आखिरी शब्द सुनाओ|short readback|read a little)/)) return { type: "readbackShort" };
    if (has(t, /(line mat sunao|लाइन मत सुनाओ|mat sunao|मत सुनाओ|stop reading lines|don't read back|dont read back)/)) return { type: "readbackOff" };
    if (has(t, /(har line sunao|har line padho|हर लाइन सुनाओ|हर लाइन पढ़ो|read each line|read every line|read back each line)/)) return { type: "readbackOn" };

    if (has(t, /(review|रिव्यू|rivyu|sab padh|sab sunao|सब पढ़|सब सुनाओ|सारे उत्तर|saare uttar|sare uttar|सभी उत्तर|sabhi uttar|all answers|read everything)/)) {
      return { type: "review" };
    }

    // Change a line: "doosri line badlo: ...", "दूसरी लाइन बदलो ...", "change the second line to ..."
    let m = raw.match(/change\s+(?:the\s+)?(\S+)\s+(?:line|sentence)\s+to\s+(.+)/i)
      || raw.match(/(\S+)\s+(?:line|लाइन|लाईन|पंक्ति|वाक्य|vakya|vaakya)\s+(?:को\s+)?(?:badlo|badal\s*do|बदलो|बदल\s*दो|बदलिए)[\s:,।-]*(.*)/i);
    if (m) {
      return { type: "changeLine", line: findNumber(m[1]), newText: (m[2] || "").trim() };
    }
    if (has(t, /(line|लाइन|लाईन|पंक्ति|वाक्य|sentence)/) && has(t, /(badlo|badal|बदलो|बदल|change)/)) {
      return { type: "changeLine", line: findNumber(t.replace(/badal do|बदल दो/g, " ")), newText: "" };
    }

    // Edits by words, for a student who heard her answer but cannot see line numbers.
    // "After"/"before" edits come first, so "remove everything after oxygen" is not mistaken for clearing it all.
    const edit = parseWordEdit(raw) || parseWordEdit(t);
    if (edit && (edit.type === "deleteAfter" || edit.type === "deleteBefore" || edit.type === "replacePhrase")) return edit;

    if (isClearAnswer(t)) return { type: "clearAnswer" };

    if (has(t, /(undo|wapas lao|vapas lao|wapas karo|vapas karo|वापस लाओ|वापस करो|वापस कर दो|पहले जैसा|take (that|it) back)/)) return { type: "undo" };

    if (edit) return edit;

    if (has(t, /(hatao|हटाओ|हटा दो|mitao|मिटाओ|delete|remove|डिलीट|nikalo|निकालो)/)) return { type: "deleteLast" };

    if (has(t, /(madad|मदद|help|हेल्प|commands|कमांड|kya bol sakt|क्या बोल सकत|what can i say|kya kya bol)/)) return { type: "help" };

    if (has(t, /(submit|सबमिट|jama karo|जमा करो|जमा कर दो)/)) return { type: "submit" };

    if (has(t, /(phir se bolo|phir se boliye|फिर से बोलो|फिर से बोलिए|दोहराओ|dohrao|repeat that|say again|say that again)/)) {
      return { type: "repeat" };
    }

    if (has(t, /(kahan hoon|kahaan hoon|kahan hun|कहाँ हूँ|कहां हूं|कहाँ हूं|कहां हूँ|status|स्टेटस|स्थिति|sthiti|where am i)/)) {
      return { type: "status" };
    }

    if (has(t, /(dheere|dhire|धीरे|slower|slow)/)) return { type: "slower" };
    if (has(t, /(tez|tej|तेज़|तेज|faster|fast|jaldi bolo|जल्दी बोलो)/)) return { type: "faster" };

    const mentionsQuestion = has(t, /(prashn|prashna|प्रश्न|सवाल|sawal|savaal|question)/);
    if (has(t, /(padh|पढ़|पढ|read|sunao|सुनाओ|सुनाइए)/) || (mentionsQuestion && has(t, /(dobara|दोबारा|repeat)/))) {
      if (mentionsQuestion && has(t, /(uttar|उत्तर|answer|jawab|जवाब)/)) {
        return { type: "readAnswer", question: findNumber(t) };
      }
      if (mentionsQuestion) return { type: "readQuestion" };
      return { type: "readAnswer" };
    }

    if (has(t, /(baaki|baki|बाकी|बाक़ी|remaining|left|khali|खाली)/) && has(t, /(prashn|प्रश्न|सवाल|sawal|question)/)) {
      return { type: "remaining" };
    }

    if (has(t, /(samay|समय|time|टाइम|waqt|वक्त|वक़्त)/)) return { type: "time" };

    if (has(t, /(prashn|prashna|प्रश्न|सवाल|sawal|question)/) && has(t, /(last|aakhri|akhri|आखिरी|आख़िरी|antim|अंतिम|final)/)) {
      return { type: "goto", question: -1 };
    }

    if (has(t, /(skip|स्किप|baad mein|bad mein|बाद में|chhod do|chhodo|छोड़ दो|छोड़ो|छोड़िए|come back|later)/)) return { type: "skip" };

    if (has(t, /(agla|agle|अगला|अगले|next|नेक्स्ट|aage|आगे)/)) return { type: "next" };
    if (has(t, /(pichla|pichle|पिछला|पिछले|previous|back|peeche|पीछे)/)) return { type: "previous" };

    if (has(t, /(prashn|prashna|प्रश्न|सवाल|sawal|question|क्वेश्चन)/)) {
      const n = findNumber(t);
      if (n) return { type: "goto", question: n };
    }

    // "Prashn par chalo" without a number: a scribe would simply ask which one.
    if (mentionsQuestion && has(t, MOTION)) return { type: "gotoAsk" };

    if (has(t, /(ruko|रुको|रोको|ruk jao|pause|पॉज़|पॉज)/)) return { type: "pause" };
    if (has(t, /(shuru|शुरू|resume|chalu|चालू|continue)/)) return { type: "resume" };

    return { type: "unknown", raw };
  }

  const DEL = "(?:hatao|hata do|hatado|हटाओ|हटा दो|हटाइए|mitao|mita do|मिटाओ|मिटा दो|nikalo|nikal do|निकालो|निकाल दो|delete|remove|डिलीट)";
  const PART = "(?:wali|wala|wale|vali|vala|वाली|वाला|वाले|ka|ki|का|की|के)?\\s*(?:line|lines|लाइन|hissa|हिस्सा|part|text|words?|shabd|शब्द|sab|सब|sab kuch|सब कुछ|vakya|vaakya|वाक्य|sentence)?";
  const GENERIC = /^(aakhri|akhri|आखिरी|आख़िरी|last|pichla|पिछला|previous)?\s*(line|लाइन|vakya|vaakya|वाक्य|sentence|word|शब्द)?$/i;

  function cleanPhrase(p) {
    return (p || "").replace(/^[\s"'“”‘’]+|[\s"'“”‘’,।.]+$/g, "")
      .replace(/^(the word|the words|the phrase|word|words|shabd|शब्द)\s+/i, "")
      .replace(/\s+(wala|wali|wale|वाला|वाली|वाले)\s*(hissa|हिस्सा|part|line|लाइन|shabd|शब्द)?$/i, "")
      .replace(/\s+(ko|को)$/i, "").trim();
  }

  function parseWordEdit(raw) {
    const r = (raw || "").trim().replace(/[।.!?]+$/, "");
    let m;
    // Replace: "photo synthesis ki jagah photosynthesis likho", "replace X with Y"
    m = r.match(/^(.+?)\s+(?:ki jagah|ke jagah|की जगह|के बजाय|ke bajaye|instead of)\s+(.+?)\s+(?:likho|lekho|लिखो|likh do|लिख दो|karo|कर दो|daalo|डालो)$/i)
      || r.match(/^(?:replace|change)\s+["“']?(.+?)["”']?\s+(?:with|to|into)\s+(.+)$/i);
    if (m && !/^(the )?(first|second|third|fourth|\d+)(st|nd|rd|th)? (line|sentence)$/i.test(m[1])) {
      return { type: "replacePhrase", from: cleanPhrase(m[1]), to: cleanPhrase(m[2]) };
    }
    // After a word: "oxygen ke baad wali line hatao", "remove everything after oxygen"
    m = r.match(new RegExp("^(.+?)\\s+(?:ke baad|ke bad|के बाद|after)\\s*" + PART + "\\s*" + DEL + "$", "i"));
    if (m) return { type: "deleteAfter", anchor: cleanPhrase(m[1]) };
    m = r.match(/^(?:remove|delete|erase|cut)\s+(?:the\s+)?(?:everything|all|rest|line|lines|लाइन|words?|text|part|bit|sentence|whatever|what'?s written|what is written)?\s*(?:that comes?\s+|which comes?\s+|written\s+)?after\s+(?:the word\s+)?(.+)$/i);
    if (m) return { type: "deleteAfter", anchor: cleanPhrase(m[1]) };
    // Before a word: "oxygen se pehle wala hissa hatao", "remove everything before oxygen"
    m = r.match(new RegExp("^(.+?)\\s+(?:se pehle|se pahle|से पहले|before)\\s*" + PART + "\\s*" + DEL + "$", "i"));
    if (m) return { type: "deleteBefore", anchor: cleanPhrase(m[1]) };
    m = r.match(/^(?:remove|delete|erase|cut)\s+(?:the\s+)?(?:everything|all|line|lines|लाइन|words?|text|part|bit|sentence|whatever)?\s*(?:that comes?\s+|which comes?\s+|written\s+)?before\s+(?:the word\s+)?(.+)$/i);
    if (m) return { type: "deleteBefore", anchor: cleanPhrase(m[1]) };
    // A phrase: "'ek mera uttar padhakar sunao' hatao", "remove the word banana"
    m = r.match(new RegExp("^(.+?)\\s+" + DEL + "$", "i")) || r.match(/^(?:remove|delete)\s+(.+)$/i);
    if (m) {
      const phrase = cleanPhrase(m[1]);
      if (/^(ise|isko|isse|इसे|इसको|इससे|ye|yeh|यह|ये|this|that|it|wo|woh|वो|वह)$/i.test(phrase)) return null;
      if (phrase && !GENERIC.test(phrase) && !/(aakhri|आखिरी|last) (line|लाइन|vakya|वाक्य|sentence)/i.test(phrase)) {
        return { type: "deletePhrase", phrase };
      }
    }
    return null;
  }

  // Find a phrase in the answer, forgiving case, punctuation and spacing ("photo synthesis" = "photosynthesis").
  function findPhrase(text, phrase, which) {
    const words = normalize(phrase).split(" ").filter(Boolean);
    if (!words.length) return null;
    const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let pattern;
    if (words.length === 1 && words[0].length <= 18) {
      pattern = Array.from(words[0]).map(esc).join("\\s?");
    } else {
      pattern = words.map(esc).join("[\\s,।.-]*");
    }
    const re = new RegExp(pattern, "gi");
    let hits = [];
    let m;
    while ((m = re.exec(text)) !== null) {
      hits.push({ start: m.index, end: m.index + m[0].length });
      if (m[0].length === 0) re.lastIndex++;
    }
    if (!hits.length) hits = findSoundAlike(text, words);
    if (!hits.length) return null;
    const hit = which === "first" ? hits[0] : hits[hits.length - 1];
    hit.count = hits.length;
    return hit;
  }

  // Sound-alike matching: the answer may say "oxygen" while the command was heard as "ऑक्सीजन", or
  // "chlorophyll" as "क्लोरोफिल". Both are reduced to a consonant skeleton ("ksjn", "klrfl") and compared.
  const DEVA_SOUND = { "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "k", "छ": "k", "ज": "j", "झ": "j", "ञ": "n",
    "ट": "t", "ठ": "t", "ड": "d", "ढ": "d", "ण": "n", "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n", "प": "p", "फ": "f",
    "ब": "b", "भ": "b", "म": "m", "र": "r", "ल": "l", "व": "v", "श": "s", "ष": "s", "स": "s", "ं": "n", "ँ": "n" };
  function skeleton(word) {
    const w = (word || "").toLowerCase().replace(/\u093c/g, "");
    let out = "";
    if (/[ऀ-ॿ]/.test(w)) {
      for (const ch of w) out += DEVA_SOUND[ch] || "";
    } else {
      out = w.replace(/ph/g, "f").replace(/x/g, "ks").replace(/q/g, "k").replace(/ck/g, "k")
        .replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/w/g, "v").replace(/z/g, "j")
        .replace(/g(?=[eiy])/g, "j").replace(/h/g, "").replace(/[aeiouy]/g, "").replace(/[^a-z]/g, "");
    }
    return out.replace(/(.)\1+/g, "$1");
  }
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[a.length][b.length];
  }
  function findSoundAlike(text, words) {
    const target = words.map(skeleton).join("");
    if (target.length < 3) return [];
    const tokens = [];
    const re = /[^\s,।.!?;:"()]+/g;
    let m;
    while ((m = re.exec(text)) !== null) tokens.push({ start: m.index, end: m.index + m[0].length, sk: skeleton(m[0]) });
    const exact = [], near = [];
    for (let i = 0; i < tokens.length; i++) {
      for (let n = 1; n <= words.length + 1 && i + n <= tokens.length; n++) {
        const sk = tokens.slice(i, i + n).map(x => x.sk).join("");
        if (!sk) continue;
        const hit = { start: tokens[i].start, end: tokens[i + n - 1].end };
        if (sk === target) { exact.push(hit); break; }
        if (target.length >= 5 && distance(sk, target) <= 1) { near.push(hit); break; }
      }
    }
    return exact.length ? exact : near;
  }

  const BOUNDARY = /[.।?!\n]/;

  function tidy(t) {
    return t.replace(/ {2,}/g, " ").replace(/\s+([,.।?!])/g, "$1").replace(/^[\s,]+/, "").trim();
  }

  function deleteAfter(text, anchor) {
    const hit = findPhrase(text, anchor, "last");
    if (!hit) return { ok: false };
    let end = hit.end;
    while (end < text.length && !BOUNDARY.test(text[end])) end++;
    const removed = text.slice(hit.end, end).trim();
    if (!removed) return { ok: false, nothing: true };
    return { ok: true, removed, text: tidy(text.slice(0, hit.end) + text.slice(end)), count: hit.count, at: hit.start };
  }

  function deleteBefore(text, anchor) {
    const hit = findPhrase(text, anchor, "first");
    if (!hit) return { ok: false };
    let start = hit.start;
    while (start > 0 && !BOUNDARY.test(text[start - 1])) start--;
    const removed = text.slice(start, hit.start).trim();
    if (!removed) return { ok: false, nothing: true };
    const kept = text.slice(hit.start);
    const fixed = kept.charAt(0).toUpperCase() === kept.charAt(0) ? kept : kept;
    return { ok: true, removed, text: tidy(text.slice(0, start) + (start ? " " : "") + fixed), count: hit.count, at: start };
  }

  function deletePhrase(text, phrase) {
    const hit = findPhrase(text, phrase, "last");
    if (!hit) return { ok: false };
    const removed = text.slice(hit.start, hit.end);
    return { ok: true, removed, text: tidy(text.slice(0, hit.start) + " " + text.slice(hit.end)), count: hit.count, at: Math.max(0, hit.start - 1) };
  }

  function replacePhrase(text, from, to) {
    const hit = findPhrase(text, from, "last");
    if (!hit) return { ok: false };
    const removed = text.slice(hit.start, hit.end);
    return { ok: true, removed, text: tidy(text.slice(0, hit.start) + to + text.slice(hit.end)), count: hit.count, at: hit.start };
  }

  // The last few words of the sentence an edit touched, so she can hear how it now ends.
  function endingAround(text, index) {
    let end = Math.min(index, text.length);
    while (end < text.length && !BOUNDARY.test(text[end])) end++;
    let start = end;
    while (start > 0 && !BOUNDARY.test(text[start - 1])) start--;
    const words = text.slice(start, end).trim().split(/\s+/).filter(Boolean);
    return words.slice(-6).join(" ");
  }

  // Short sentences that are clearly instructions, even if the wake word was missed.
  // Only whole, short sentences match, so ordinary answers are never mistaken for commands.
  const BARE = [
    ["goto-last", /(go|jump|move|take me|chalo|chaliye|jao|चलो|चलिए|जाओ).*(last|aakhri|आखिरी|antim|अंतिम) (question|prashn|प्रश्न|सवाल)|(last|aakhri|आखिरी|antim|अंतिम) (question|prashn|प्रश्न|सवाल).*(go|chalo|chaliye|jao|चलो|चलिए|जाओ|पर|par)/],
    ["goto", /(go|jump|move|take me|chalo|chaliye|jao|चलो|चलिए|जाओ|पर जाओ|par jao).*(question|prashn|प्रश्न|सवाल)|(question|prashn|प्रश्न|सवाल) (number )?\S+ (par|पर) (jao|chalo|chaliye|जाओ|चलो|चलिए)/],
    ["skip", /^(let'?s |lets |please )?(skip|स्किप)( (this|it|this one|this question|for now|it for now))*$|(come back to (this|it) later)|((isko|ise|isse|इसको|इसे|ye|yeh|यह) .*(baad mein|bad mein|बाद में|chhod|छोड़))|(baad mein karte|बाद में करते|baad mein karenge|बाद में करेंगे)|(skip (this|the|it) ?(question)?)/],
    ["next", /^(let'?s |lets |ok |okay |theek hai |ठीक है )?(go to |move to |go on to |on to |chalo |chaliye |चलो |चलिए )?(the )?(next|agla|agle|अगला|अगले)( question| prashn| प्रश्न| सवाल| one| par| पर| chalo| chaliye| चलो| चलिए)*$|^(next|agla|अगला) (question|prashn|प्रश्न|सवाल)( please| par chalo| पर चलो)?$|^(aage|आगे) (chalo|chaliye|badho|चलो|चलिए|बढ़ो)$/],
    ["previous", /^(let'?s |lets )?(go )?(back|to the previous|previous|pichla|pichhla|पिछला|पिछले)( question| prashn| प्रश्न| सवाल| one| par| पर)*( chalo| चलो)?$|^(go back|peeche chalo|पीछे चलो|पीछे जाओ)$/],
    ["review", /^(review|रिव्यू|read (all|everything)( back)?|sab (padh|sunao)|सब (पढ़|सुनाओ)|सारे उत्तर सुनाओ)( please)?$/],
    ["readAnswer", /^(read (it|that|my answer|what i wrote) back|read back|padh ke sunao|padhkar sunao|पढ़ के सुनाओ|पढ़कर सुनाओ|maine kya likha|मैंने क्या लिखा|what have i written)( please)?$/],
    ["undo", /^(please )?(undo|undo that|undo it|undo this|undo the last( one| line| change| sentence)?|undo karo|undo kar do|undo please|take (that|it) back|wapas karo|vapas karo|वापस करो|वापस कर दो)( please)?$/],
    ["status", /^(where am i|main kahan hoon|मैं कहाँ हूँ|मैं कहां हूं)\??$/],
    ["time", /^(how much time (is )?left|kitna samay bacha hai|कितना समय बचा है|time left)\??$/],
    ["help", /^(help|madad|मदद|commands|कमांड|kya (kya )?bol sakt\S*( hoon| hun| hu)?|क्या (क्या )?बोल सकत\S*( हूँ| हूं)?|what can i say|what do i say)( please)?\??$/],
    ["bigText", /^(please )?(make it bigger|make the text bigger|bigger text|large text|zoom in|text bigger|bada karo|bada likho|bade akshar|बड़ा करो|बड़ा लिखो)( please)?$/],
    ["normalText", /^(please )?(make it smaller|make the text smaller|smaller text|normal size|zoom out|chhota karo|chota karo|छोटा करो)( please)?$/],
    ["changeVoice", /^(please )?(change|switch) (the |your )?voice( please)?$|^(another|different|other) voice( please)?$/],
    ["settings", /^(settings|voice settings|awaaz ki settings|आवाज़ की settings|आवाज की settings|awaaz badalni hai)( please)?$/],
    ["goto", /^(question|prashn|prashna|प्रश्न|सवाल)( number| नंबर)? \S+$/]
  ];

  const READ_LOOSE = /(padh|padha|parh|pad|पढ़|पढ)\S*\s*(ke|kar|kr|kar ke|कर|के|करके)?\s*(sunao|suna do|sunaiye|sunado|सुनाओ|सुना दो|सुनाइए)|^(mera )?(uttar|answer|jawab|उत्तर|जवाब) (sunao|सुनाओ)$/;
  const EDIT_END = new RegExp(DEL + "$", "i");

  // "Go to question four and replace the second line": two instructions in one breath, like talking to a person.
  // Split only if both halves are instructions on their own, so "oxygen and carbon dioxide" is never split.
  function splitCompound(text) {
    const re = /\s+(?:and then|and also|and|then|after that|aur phir|aur fir|aur|phir|fir|उसके बाद|और फिर|और|फिर)\s+/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      const a = text.slice(0, m.index).trim();
      const b = text.slice(m.index + m[0].length).trim();
      if (!a || !b) continue;
      const ca = detectBareCommand(a) || (stripWake(a) !== null ? parseCommand(stripWake(a)) : null);
      const cb = detectBareCommand(b);
      if (ca && cb && ca.type !== "unknown" && ca.type !== "empty") return [{ cmd: ca, text: a }, { cmd: cb, text: b }];
    }
    return null;
  }

  // Short words a misheard wake word or a polite start turns into; only these may be dropped before a command.
  const FILLER = /^(ek|ik|hey|hi|ok|okay|swa|sva|so|haan|ha|ji|jee|acha|achha|accha|are|arre|please|toh|ab|now|um|uh|एक|हे|जी|अरे|स्व|ओके|अच्छा|तो|अब|हाँ|हां)$/;
  // "Explain in English", "read it in Hindi", "इंग्लिश में बताओ": read the question again in that language.
  function langRequest(text) {
    const t = normalize(text);
    const words = t.split(" ").filter(Boolean);
    if (!words.length || words.length > 7) return null;
    const en = /(^|\s)(english|इंग्लिश|अंग्रेजी|अंग्रेज़ी|angrezi|angreji)(\s|$)/.test(t);
    const hi = /(^|\s)(hindi|हिंदी|हिन्दी)(\s|$)/.test(t);
    if (en === hi) return null;
    if (!/(^|\s)(in|mein|me|main|में|मे|इन|explain|read|say|repeat|bolo|batao|padho|sunao|एक्सप्लेन|रीड|बोलो|बताओ|पढ़ो|सुनाओ|samjhao|समझाओ|translate|ट्रांसलेट)(\s|$)/.test(t)) return null;
    // Every word must belong to the request, so an answer that mentions "English" is never mistaken for it.
    const OK = /^(in|mein|me|main|में|मे|इन|explain|read|say|repeat|speak|bolo|batao|padho|sunao|samjhao|एक्सप्लेन|रीड|बोलो|बताओ|पढ़ो|सुनाओ|समझाओ|बोलिए|बताइए|पढ़िए|सुनाइए|समझाइए|the|question|it|this|that|please|again|can|you|prashn|प्रश्न|सवाल|sawal|क्वेश्चन|ye|yeh|यह|ये|ise|isko|इसे|इसको|dobara|दोबारा|phir|फिर|se|से|plz|प्लीज|प्लीज़|karo|करो|kijiye|कीजिए|translate|ट्रांसलेट|दिस|क्वेश्चन|क्वेश्चंस|क्वेश्चन्स|इट|द|दी|अगेन|कैन|यू|दैट|देट|मी|मुझे|स्पीक|से|बोलिए|बताइए|पढ़िए|सुनाइए|समझाइए|सेम|english|इंग्लिश|अंग्रेजी|अंग्रेज़ी|angrezi|angreji|hindi|हिंदी|हिन्दी)$/;
    if (!words.every(w => OK.test(w))) return null;
    return { type: "readIn", lang: en ? "en" : "hi" };
  }

  function detectBareCommand(text) {
    const lr = langRequest(text);
    if (lr) return lr;
    const direct = detectBareOnce(text);
    if (direct) return direct;
    // The wake word is sometimes heard as a short word ("Ek", "Hey", "Swa"): try again without it.
    const words = normalize(text).split(" ");
    if (words.length >= 2 && FILLER.test(words[0])) return detectBareOnce(words.slice(1).join(" "), text.trim().split(/\s+/).slice(1).join(" "));
    return null;
  }

  function detectBareOnce(text, rawText) {
    const t = canonicalize(text);
    const raw = rawText || text;
    if (!t) return null;
    const count = t.split(" ").length;
    if (count <= 10 && isClearAnswer(t)) return { type: "clearAnswer", bare: true };
    // "Replace the second line", "change line 3": rewrite one line.
    if (count <= 7 && /^(please )?(change|replace|rewrite|correct|fix|redo|badlo|बदलो)\b.*\b(line|लाइन)\b/.test(t) || count <= 6 && /\b(line|लाइन)\b.*\b(badlo|बदलो|change karo|dobara likho|दोबारा लिखो)$/.test(t)) {
      const n = findNumber(t.replace(/\b(line|लाइन)\b/, ""));
      if (n) return { type: "changeLine", line: n, newText: "", bare: true };
    }
    // Word edits ("oxygen ke baad wali line hatao", "photo synthesis ki jagah photosynthesis likho")
    if (count <= 14 && (EDIT_END.test(t) || /^(remove|delete|replace) /.test(t) || /(ki jagah|की जगह|instead of).+(likho|लिखो|likh do|लिख दो)$/.test(t))) {
      const edit = parseWordEdit(raw) || parseWordEdit(t);
      if (edit) return Object.assign(edit, { bare: true });
      if (/^(aakhri|akhri|आखिरी|last) (line|लाइन|vakya|vaakya|वाक्य|sentence) (hatao|हटाओ|mitao|मिटाओ|delete|remove)$|^(remove|delete) (the )?last (line|sentence)$/.test(t)) {
        return { type: "deleteLast", bare: true };
      }
    }
    if (count <= 7 && READ_LOOSE.test(t)) {
      if (/(prashn|प्रश्न|सवाल|question)/.test(t)) {
        if (/(uttar|उत्तर|answer|jawab|जवाब)/.test(t)) return { type: "readAnswer", question: findNumber(t), bare: true };
        return { type: "readQuestion", bare: true };
      }
      return { type: "readAnswer", bare: true };
    }
    if (count > 9) return null;
    if (/^(submit|submit karo|submit kar do|jama karo|जमा करो|jama kar do|जमा कर दो|i am done|im done|ho gaya|हो गया)( please)?$/.test(t)) return { type: "submit", bare: true };
    for (const [type, re] of BARE) {
      if (!re.test(t)) continue;
      if (type === "goto-last") return { type: "goto", question: -1, bare: true };
      if (type === "goto") {
        const n = findNumber(t.replace(/\b(go|to|the)\b/g, " "));
        if (n) return { type: "goto", question: n, bare: true };
        continue;
      }
      return { type, bare: true };
    }
    // Anything else short that is phrased as a request to the scribe ("chauthe prashn par chalo",
    // "kitna time bacha hai", "thoda dheere bolo"): understood as long as it names something Swalekh can do.
    if (CUE.test(t)) {
      const cmd = parseCommand(raw);
      if (!BARE_OK.has(cmd.type)) return null;
      // "Read more about it…" or "Plants remove carbon dioxide…" are answers, not requests.
      if ((cmd.type === "readAnswer" || cmd.type === "readQuestion") && /(^|\s)read(\s|$)/.test(t)
        && !/(back|answer|my|written|wrote|question|uttar|sunao|padh|again)(\s|$)|read (it|that|this)$/.test(t)) return null;
      if (cmd.type === "deleteLast" && !/(line|lines|sentence|vakya|vaakya|लाइन|वाक्य|last|aakhri|akhri|आखिरी|word|shabd|शब्द|isko|ise|इसे|इसको|ye|yeh|यह|ये|this|that|it)(\s|$)/.test(t)) return null;
      return Object.assign(cmd, { bare: true });
    }
    return null;
  }

  const CUE = /(^|\s)(go|move|jump|take me|read|tell|repeat|say|skip|undo|submit|review|help|stop|pause|resume|open|show|clear|delete|remove|erase|speak|lets|please|can you|could you|where|how much|chalo|chaliye|chalein|chalte|chal|jao|jaiye|jaye|le chalo|kholo|sunao|sunaiye|suna do|sunaao|padho|padhiye|padh do|padhkar|padh ke|batao|bataiye|bata do|bolo|boliye|karo|kariye|kar do|kijiye|hatao|hataiye|hata do|mitao|mita do|badlo|badal do|ruko|rukiye|dikhao|chhodo|chhod do|kitna|kitni|kahan|kaunsa|kaun sa|चलो|चलिए|चलें|चलते|जाओ|जाइए|ले चलो|खोलो|सुनाओ|सुनाइए|सुना दो|पढ़ो|पढ़िए|पढ़ दो|पढ़कर|पढ़ के|बताओ|बताइए|बता दो|बोलो|बोलिए|करो|करिए|कर दो|कीजिए|हटाओ|हटाइए|हटा दो|मिटाओ|मिटा दो|बदलो|बदल दो|रुको|रुकिए|दिखाओ|छोड़ो|छोड़ दो|कितना|कितनी|कहाँ|कहां|कौन सा|कौनसा)(?=\s|$)/;
  const BARE_OK = new Set(["bigText", "normalText", "settings", "skipPractice", "changeVoice", "readbackOn", "readbackOff", "readbackShort", "review", "changeLine",
    "clearAnswer", "undo", "deleteAfter", "deleteBefore", "deletePhrase", "replacePhrase", "deleteLast", "help", "submit", "repeat", "status",
    "slower", "faster", "readAnswer", "readQuestion", "remaining", "time", "goto", "gotoAsk", "skip", "next", "previous", "pause", "resume"]);

  // "…using sunlight into oxygen Swalekh mera uttar padh ke sunao": dictation first, then the command.
  const WAKE_INSIDE = /(\s)(swalekh|swalik|swaleek|svalekh|sualekh|स्वलेख|स्वालिक|स्वलिक|सवलेख|सवालिक|स्वालेख)(?=[\s,।.!:-]|$)[\s,।.!:-]*/i;
  function splitAtWake(text) {
    for (const re of [WAKE_INSIDE, WEAK_INSIDE]) {
      const m = (text || "").match(re);
      if (!m || m.index === 0) continue;
      const before = text.slice(0, m.index).trim();
      const after = text.slice(m.index + m[0].length).trim();
      if (!before) continue;
      if (re === WEAK_INSIDE && (normalize(after).split(" ").length > 12 || !isKnown(parseCommand(after)))) continue;
      return { before, after };
    }
    return null;
  }

  // A short sentence ending like an instruction ("…sunao", "…hatao") that was not understood: ask before writing it.
  const META = /(^|\s)(answer|uttar|उत्तर|line|लाइन|sentence|vakya|वाक्य|question|prashn|प्रश्न|word|shabd|शब्द|swalekh|स्वलेख)(\s|$)/;
  const EDIT_VERB = /(^|\s)(undo|remove|delete|erase|clear|cut|hatao|हटाओ|mitao|मिटाओ|kaato|काटो|badlo|बदलो|sunao|सुनाओ|padho|पढ़ो|skip|repeat|replace|नेक्स्ट|next|go to|jao|जाओ|chalo|चलो)(\s|$)/;
  function looksLikeCommand(text) {
    const t = canonicalize(text);
    const n = t.split(" ").length;
    if (n <= 8 && /(hatao|हटाओ|mitao|मिटाओ|sunao|सुनाओ|padho|पढ़ो|badlo|बदलो|jao|जाओ|chalo|चलो|nikalo|निकालो|undo)$/.test(t)) return true;
    if (n <= 12 && /^(please )?change (the )?(\S+ )?(line|sentence|word|answer)/.test(t)) return true;
    return n <= 12 && META.test(t) && EDIT_VERB.test(t);
  }

  function isYes(text) {
    if (/(^|\s)(not|no|nope|nahi|nahin|नहीं|नही|नो|नोप|wrong|galat|गलत|रॉन्ग)(\s|$)/i.test(normalize(text))) return false; // "that's not right"
    return /(^|\s)(haan|han|ha|haa|हाँ|हां|हा|हाँजी|हांजी|yes|yeah|sahi|सही|ठीक|theek|bilkul|बिल्कुल|ok|okay|sure|yep|yup|correct|right|that is right|go ahead|यस|येस|यप|ओके|ओकै|करेक्ट|श्योर|राइट)(\s|$)/i.test(normalize(text));
  }

  function isNo(text) {
    return /(^|\s)(nahi|nahin|nai|नहीं|नही|no|nope|wrong|not|galat|गलत|ग़लत|नो|नोप|ना|रॉन्ग)(\s|$)/i.test(normalize(text));
  }

  function isSubmitConfirm(text) {
    const t = normalize(text);
    return isYes(t) && /(submit|सबमिट|jama|जमा)/.test(t);
  }

  function parseLanguageChoice(text) {
    const t = normalize(text);
    if (/(dono|दोनों|दोनो|both|mixed|mix|मिक्स)/.test(t)) return "mixed";
    if (/(english|इंग्लिश|अंग्रेजी|अंग्रेज़ी|angrezi)/.test(t)) return "en";
    if (/(hindi|हिंदी|हिन्दी)/.test(t)) return "hi";
    return null;
  }

  function parseNameRoll(text) {
    const raw = (text || "").trim();
    const digits = raw.replace(/[०-९]/g, d => String("०१२३४५६७८९".indexOf(d)));
    const rollMatch = digits.match(/\d[\d\s]*\d|\d/g);
    const roll = rollMatch ? rollMatch[rollMatch.length - 1].replace(/\s/g, "") : "";
    let name = digits
      .replace(/\d[\d\s]*/g, " ")
      .replace(/(roll\s*number|roll\s*no|रोल\s*नंबर|रोल\s*नम्बर|मेरा\s*नाम|mera\s*naam|my\s*name\s*is|मेरा|नाम|naam|hai|है|and|और|aur)/gi, " ")
      .replace(/[,।.]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { name, roll };
  }

  const DIGIT_WORDS = {
    zero: 0, shunya: 0, sunya: 0, "शून्य": 0, "जीरो": 0, "ज़ीरो": 0, sifar: 0, oh: 0,
    one: 1, ek: 1, "एक": 1, two: 2, do: 2, "दो": 2, three: 3, teen: 3, "तीन": 3,
    four: 4, char: 4, chaar: 4, "चार": 4, five: 5, paanch: 5, panch: 5, "पांच": 5, "पाँच": 5,
    six: 6, chhe: 6, chhah: 6, "छह": 6, "छः": 6, "छे": 6, seven: 7, saat: 7, "सात": 7,
    eight: 8, aath: 8, "आठ": 8, nine: 9, nau: 9, "नौ": 9
  };

  // Roll number from digits ("4521", "४५२१") or digit words ("four five two one", "चार पांच दो एक").
  function parseRoll(text) {
    const converted = (text || "").replace(/[०-९]/g, d => String("०१२३४५६७८९".indexOf(d)));
    const digitRuns = converted.match(/\d[\d\s-]*/g);
    if (digitRuns) return digitRuns.join("").replace(/[\s-]/g, "");
    const out = normalize(converted).split(" ")
      .filter(w => w in DIGIT_WORDS)
      .map(w => DIGIT_WORDS[w]);
    return out.length ? out.join("") : "";
  }

  function parseName(text) {
    const cleaned = (text || "")
      .replace(/(mera\s*naam|my\s*name\s*is|i\s*am|मेरा\s*नाम|मैं|नाम|naam|hai|है|हूँ|हूं|hoon)/gi, " ")
      .replace(/[,।.!?]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return cleaned.replace(/\b([a-z])/g, c => c.toUpperCase());
  }

  // Spoken punctuation becomes real punctuation. Nothing else in the dictation is changed.
  function applyPunctuation(text) {
    return applyMaths((text || "")
      .replace(/\s*(new paragraph|naya paragraph|नया पैराग्राफ|नया पेराग्राफ|नई पंक्ति)\s*/gi, "\n\n")
      .replace(/\s*(full stop|फुल स्टॉप|फुलस्टॉप|फुल स्टोप)\s*/gi, ". ")
      .replace(/\s*(poorn viraam|purn viram|poorn viram|पूर्ण विराम|पूर्णविराम)\s*/gi, "। ")
      .replace(/\s*(question mark|प्रश्नवाचक चिह्न|प्रश्नवाचक)\s*/gi, "? ")
      .replace(/\s*(comma|कॉमा|कोमा|अल्पविराम|अल्प विराम)\s*/gi, ", ")
      .replace(/ +\n/g, "\n")
      .replace(/\n +/g, "\n")
      .replace(/ {2,}/g, " ")
      .trim());
  }

  // ---------- maths and science by voice ----------
  // "x squared plus two x equals five" → "x² + 2x = 5"; "H two O" → "H₂O"; "hundred degree celsius" → "100 °C".
  // Only spoken maths is changed: words like "plus" turn into symbols only between numbers or single-letter variables.
  const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000 };
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "-": "⁻" };
  const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉" };
  const sup = n => String(n).split("").map(c => SUP[c] || c).join("");
  const sub = n => String(n).split("").map(c => SUB[c] || c).join("");
  const MATH_WORD = /\b(plus|minus|times|multiplied|divided|equals?|squared?|cubed?|power|root)\b|प्लस|माइनस|बराबर|इक्वल|स्क्वायर|(?:^|\s)[+=](?=\s)/i;
  const ELEMENTS = new Set("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Fe Cu Zn Ag Au Hg Pb I Br Mn Cr Ni Sn Ba Co".split(" "));
  // Common Class 10 formulas, so "h2o", "H 2 O" and "H two O" all become H₂O.
  const FORMULAS = ["C6H12O6", "C2H5OH", "H2SO4", "NaHCO3", "CaCO3", "CuSO4", "ZnSO4", "Fe2O3", "Al2O3", "HNO3", "NaOH", "KOH",
    "NaCl", "HCl", "CH4", "NH3", "H2O", "CO2", "SO2", "NO2", "MgO", "CaO", "ZnO", "O2", "H2", "N2", "O3", "Cl2"];
  const FORMULA_RES = FORMULAS.map(f => {
    const parts = f.match(/[A-Z][a-z]?|\d+/g);
    const pattern = parts.map(p => /\d/.test(p)
      ? "(?:" + p + (Object.keys(NUMW).find(w => NUMW[w] === Number(p)) ? "|" + Object.keys(NUMW).find(w => NUMW[w] === Number(p)) : "") + ")"
      : p.toLowerCase()).join("\\s?");
    return [new RegExp("(^|[\\s(,])" + pattern + "(?=$|[\\s.,;:)?!।])", "gi"), f.replace(/\d+/g, sub)];
  });

  // In Hindi + English mode, English maths words arrive in Hindi script ("एक्स स्क्वायर + 2 एक इस इक्वल टू 5").
  const DEV_MATH = /(स्क्वायर|स्क्वेयर|क्यूब|इक्वल|प्लस|माइनस|डिवाइडेड|मल्टीप्लाइड|(?:^|\s)एक्स(?=\s|$)|सीओ|सी ओ|एच|गिव|[+=])/;
  const DEV_WORDS = [
    // Formulas from the photosynthesis and respiration equations, as Chrome writes them in Hindi script.
    [/सी\s?(?:6|सिक्स)\s?एच\s?(?:12|ट्वेल्व|ट्वेल्व़)\s?ओ\s?(?:6|सिक्स)/g, "C6H12O6"],
    [/सी\s?ओ\s?(?:2|टू)/g, "CO2"], [/एच\s?(?:2|टू)\s?ओ/g, "H2O"], [/(^|\s)ओ\s?(?:2|टू)(?=[\s।.]|$)/g, "$1O2"],
    [/गिव्स|गिव्ज़|गिव्ज/g, "gives"], [/यील्ड्स/g, "yields"], [/ग्लूकोज़|ग्लूकोज/g, "glucose"],
    [/(?:इज़|इज|इस|ईज़|ईज)\s+इक्वल\s+टू/g, "is equal to"], [/इक्वल्स|इक्वल\s+टू|इक्वल/g, "equals"],
    [/(?:स्क्वायर|स्क्वेयर)\s+रूट(?:\s+ऑफ)?/g, "square root of"], [/अंडर\s+रूट/g, "square root of"],
    [/स्क्वायर्ड|स्क्वेयर्ड/g, "squared"], [/स्क्वायर|स्क्वेयर/g, "square"], [/क्यूब्ड/g, "cubed"], [/क्यूब/g, "cube"],
    [/प्लस/g, "plus"], [/माइनस/g, "minus"], [/डिवाइडेड\s+बाय/g, "divided by"], [/मल्टीप्लाइड\s+बाय/g, "multiplied by"], [/टाइम्स/g, "times"],
    [/(^|\s)एक्स(?=[\s।.,²+=]|$)/g, "$1x"], [/(^|\s)वाई(?=[\s।.,²+=]|$)/g, "$1y"], [/(^|\s)(?:ज़ेड|जेड)(?=[\s।.,²+=]|$)/g, "$1z"],
    [/(^|\s)(?:ज़ीरो|जीरो)(?=\s|$)/g, "$10"], [/(^|\s)वन(?=\s|$)/g, "$11"], [/(^|\s)टू(?=\s|$)/g, "$12"], [/(^|\s)थ्री(?=\s|$)/g, "$13"],
    [/(^|\s)(?:फोर|फ़ोर)(?=\s|$)/g, "$14"], [/(^|\s)(?:फाइव|फ़ाइव)(?=\s|$)/g, "$15"], [/(^|\s)सिक्स(?=\s|$)/g, "$16"], [/(^|\s)सेवन(?=\s|$)/g, "$17"],
    [/(^|\s)नाइन(?=\s|$)/g, "$19"], [/(^|\s)टेन(?=\s|$)/g, "$110"],
    [/(\d)\s*एक(?=[\s।.²+=]|$)/g, "$1x"], [/(^|\s)एक(?=\s+(?:square|squared|cube|cubed|plus|minus|equals|is equal)\b)/g, "$1x"]
  ];
  function devanagariMaths(t) {
    if (!/[ऀ-ॿ]/.test(t) || !DEV_MATH.test(t)) return t;
    const probe = t.replace(/[+=]/g, "");
    if (!/(स्क्वायर|स्क्वेयर|क्यूब|इक्वल|प्लस|माइनस|डिवाइडेड|मल्टीप्लाइड|(?:^|\s)एक्स(?=\s|$)|सीओ|सी ओ|एच\s?(?:2|टू))/.test(probe) && !/\d\s*[+=]/.test(t)) return t;
    for (const [re, en] of DEV_WORDS) t = t.replace(re, en);
    return t;
  }

  function applyMaths(text) {
    let t = text || "";
    if (!t) return t;
    t = devanagariMaths(t);
    // Chemical formulas.
    for (const [re, formula] of FORMULA_RES) t = t.replace(re, (m, pre) => pre + formula);
    // Other formulas the recogniser already wrote in proper case ("Al2O3", "K2Cr2O7").
    t = t.replace(/\b(?:[A-Z][a-z]?\d*){2,}\b/g, m => {
      if (!/\d/.test(m)) return m;
      const parts = m.match(/[A-Z][a-z]?\d*/g) || [];
      return parts.every(p => ELEMENTS.has(p.replace(/\d+/g, ""))) ? m.replace(/\d+/g, sub) : m;
    });
    // Units.
    t = t.replace(/(\d+(?:\.\d+)?|\b(?:[a-z]+))\s*(?:degrees?|डिग्री)\s*(?:celsius|centigrade|सेल्सियस)\b/gi, (m, n) => (NUMW[n.toLowerCase()] != null ? NUMW[n.toLowerCase()] : n) + " °C")
      .replace(/(\d+(?:\.\d+)?)\s*(?:per ?cent|प्रतिशत|परसेंट)/gi, "$1%");
    if (!MATH_WORD.test(t)) return t;

    // Sentences with maths in them: number words become digits ("two x" → "2x" comes later).
    t = t.split(/(?<=[.?!।])\s+/).map(sentence => {
      if (!MATH_WORD.test(sentence)) return sentence;
      let x = sentence.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/gi,
        w => String(NUMW[w.toLowerCase()]));
      // Powers and roots.
      x = x.replace(/\b(?:square root of|under root|root of|अंडर रूट)\s+(\S+)/gi, "√$1")
        .replace(/(\S+?)\s+(?:to the power(?: of)?|raised to(?: the power(?: of)?)?|power)\s+(-?\d+)/gi, (m, b, n) => b + sup(n))
        .replace(/(\b[a-z]|\d|\))\s*(?:squared|ka square|का स्क्वायर)\b/gi, "$1²")
        .replace(/(\b[b-hj-z]|\d|\))\s*(?:square|स्क्वायर)\b(?!\s+root)/gi, "$1²")
        .replace(/(\b[a-z]|\d|\))\s*cubed\b/gi, "$1³")
        .replace(/(\b[b-hj-z]|\d|\))\s*cube\b(?!\s+root)/gi, "$1³");
      // "6 CO₂" → "6CO₂" (a coefficient before a formula).
      x = x.replace(/\b(\d+)\s+([A-Z][a-z]?[₀-₉]+(?:[A-Z][a-z]?[₀-₉]*)*|[A-Z][a-z]?[₀-₉]*[A-Z][a-z]?[₀-₉]*)/g, "$1$2");
      // "2 x" → "2x" (a coefficient spoken before a variable).
      x = x.replace(/\b(\d+)\s+([a-z])(?=[²³⁴\s.,;:)?!]|$)(?![a-z])/g, (m, n, v) => (v === "a" || v === "i") ? m : n + v);
      // Operators, only between operands.
      const OPD = "(?:\\d*(?:[A-Z][a-z]?[₀-₉]*)*[A-Z][a-z]?[₀-₉]+(?:[A-Z][a-z]?[₀-₉]*)*|\\d+(?:\\.\\d+)?[a-z]?[²³⁰¹⁴-⁹]*|\\b[a-hj-z]\\b[²³⁰¹⁴-⁹]*|√\\S+|\\))";
      const ops = [
        ["(?:plus|प्लस)", "+"], ["(?:minus|माइनस)", "−"], ["(?:times|multiplied by|into|गुणा)", "×"],
        ["(?:divided by|भाग)", "÷"], ["(?:is equal to|is equals to|equal to|equals|इक्वल टू|बराबर)", "="],
        ["(?:gives|yields|produces|forms|bante hain|बनाते हैं)", "→"]
      ];
      // Variables are lower case in maths: the recogniser capitalises the first word ("X² + 2x").
      x = x.replace(/(^|[\s(])([A-HJ-Z])(?=[²³⁰¹⁴-⁹]|\s+(?:plus|minus|times|multiplied|divided|equals|is equal|\+|−|×|÷|=))/g, (m, pre, v) => pre + v.toLowerCase());
      for (let pass = 0; pass < 3; pass++) {
        for (const [word, sym] of ops) {
          x = x.replace(new RegExp("(" + OPD + ")\\s+" + word + "\\s+(?=" + OPD + ")", "gi"), "$1 " + sym + " ");
        }
      }
      return x;
    }).join(" ");
    return t;
  }

  // Words that change the meaning or the marks if misheard: numbers and negations ("is" vs "isn't").
  function riskyWords(text) {
    const t = text || "";
    const numbers = (t.match(/[−-]?\d+(?:\.\d+)?(?:[²³⁰¹⁴-⁹]+)?/g) || []).slice(0, 4);
    const neg = t.match(/\b(not|never|no|isn'?t|aren'?t|doesn'?t|don'?t|didn'?t|wasn'?t|weren'?t|cannot|can'?t|won'?t|nahi|nahin)\b|नहीं|(?:^|\s)(?:न|मत)(?=\s|$)/gi) || [];
    return { numbers, negations: [...new Set(neg.map(w => w.trim().toLowerCase()))].slice(0, 2) };
  }

  // For reading aloud: symbols back into words, so "x² + 2x = 5" is heard as "x squared plus 2 x equals 5".
  function speakMaths(text) {
    const t = text || "";
    if (!/[²³⁰¹⁴-⁹₀-₉√×÷−+=°%→]/.test(t)) return t;
    const fromSub = s => s.split("").map(c => { const i = "₀₁₂₃₄₅₆₇₈₉".indexOf(c); return i >= 0 ? String(i) : c; }).join("");
    const fromSup = s => s.split("").map(c => { const i = "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c); return i >= 0 ? String(i) : (c === "⁻" ? "minus " : c); }).join("");
    return t
      .replace(/(\d)([A-Z])/g, "$1 $2")
      .replace(/(?:[A-Z][a-z]?[₀-₉]*){1,}/g, m => /[₀-₉]/.test(m) ? m.match(/[A-Z][a-z]?|[₀-₉]+/g).map(p => /[₀-₉]/.test(p) ? fromSub(p) : p).join(" ") : m)
      .replace(/\s*→\s*/g, " gives ")
      .replace(/²/g, " squared").replace(/³/g, " cubed")
      .replace(/[⁻⁰¹⁴-⁹]+/g, m => " to the power " + fromSup(m))
      .replace(/√/g, "square root of ")
      .replace(/\s*×\s*/g, " times ").replace(/\s*÷\s*/g, " divided by ")
      .replace(/\s*−\s*/g, " minus ").replace(/(\S)\s*\+\s*/g, "$1 plus ").replace(/\s*=\s*/g, " equals ")
      .replace(/\s*°C/g, " degrees Celsius").replace(/%/g, " percent")
      .replace(/\b(\d+)([a-z])\b/g, "$1 $2")
      .replace(/ {2,}/g, " ").trim();
  }

  // Split an answer into sentence tokens, keeping paragraph breaks as separate tokens.
  function tokenize(text) {
    return (text || "").match(/(?:[^.।?!\n]|\.(?=\d))+[.।?!]*\s*|\n+/g) || [];
  }

  function sentences(text) {
    return tokenize(text).filter(tok => !/^\n+$/.test(tok)).map(s => s.trim()).filter(Boolean);
  }

  function replaceSentence(text, index, newText) {
    const tokens = tokenize(text);
    let count = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (/^\n+$/.test(tokens[i]) || !tokens[i].trim()) continue;
      count++;
      if (count === index) {
        const old = tokens[i];
        const endPunct = (old.trim().match(/[.।?!]+$/) || [""])[0];
        let replacement = newText.trim();
        if (endPunct && !/[.।?!]$/.test(replacement)) replacement += endPunct;
        const trailing = old.match(/\s*$/)[0];
        tokens[i] = replacement + (trailing || " ");
        return { ok: true, text: tokens.join("").trim() };
      }
    }
    return { ok: false, text };
  }

  function deleteLastSentence(text) {
    const tokens = tokenize(text);
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (/^\n+$/.test(tokens[i]) || !tokens[i].trim()) continue;
      const removed = tokens[i].trim();
      tokens.splice(i, 1);
      return { ok: true, removed, text: tokens.join("").trim() };
    }
    return { ok: false, removed: "", text };
  }

  window.SwalekhCommands = {
    stripWake, stripWeakWake, canonicalize, parseCommand, applyMaths, langRequest, devanagariMaths, speakMaths, splitCompound, riskyWords, detectBareCommand, splitAtWake, looksLikeCommand, deleteAfter, deleteBefore, deletePhrase, replacePhrase, endingAround, isYes, isNo, isSubmitConfirm, parseLanguageChoice, parseNameRoll,
    parseRoll, parseName, applyPunctuation, tokenize, sentences, replaceSentence, deleteLastSentence, findNumber, normalize
  };
})();
