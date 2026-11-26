(() => {
  const MODES = new Set(['study', 'practice', 'homework', 'personal', 'moral']);
  const PROFILE_KEY = 'vipTutorProfileV1';
  const PROGRESS_KEY = 'vipTutorProgressV1';
  const HISTORY_KEY = 'vipTutorHistoryV1';
  const RESPONSE_LANGUAGES = new Set(['Hindi', 'English', 'Hinglish', 'Auto', 'Spanish', 'French', 'German', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Punjabi', 'Urdu', 'Nepali', 'Arabic', 'Portuguese', 'Japanese', 'Chinese', 'Russian', 'Italian', 'Korean', 'Dutch', 'Turkish', 'Thai', 'Indonesian', 'Filipino', 'Swahili', 'Sinhala', 'Hebrew', 'Greek', 'Polish', 'Ukrainian', 'Kannada', 'Malayalam', 'Odia', 'Assamese']);
  const params = new URLSearchParams(location.search);
  const requestedMode = MODES.has(params.get('mode')) ? params.get('mode') : '';
  const byId = (id) => document.getElementById(id);
  const safeRead = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
  const safeWrite = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const savedProfile = safeRead(PROFILE_KEY, {});
  const localProgress = safeRead(PROGRESS_KEY, { weak: [] });
  const storedClass = Number(savedProfile.classLevel);
  const hasSavedClass = Number.isInteger(storedClass) && storedClass >= 1 && storedClass <= 8;
  const profile = {
    classLevel: hasSavedClass ? storedClass : null,
    board: 'BSEB',
    subject: '',
    topic: '',
    language: RESPONSE_LANGUAGES.has(savedProfile.language) ? savedProfile.language : 'Hindi',
    weakTopics: Array.isArray(localProgress.weak) ? localProgress.weak.slice(-5).map((item) => redactLocalText(item?.topic)).filter(Boolean) : [],
  };
  let modeKey = requestedMode || (MODES.has(savedProfile.mode) ? savedProfile.mode : 'study');
  let historyState = safeRead(HISTORY_KEY, { chats: [], activeChatId: '' });
  let historyChats = Array.isArray(historyState.chats)
    ? historyState.chats.filter((chat) => chat && typeof chat.id === 'string' && Array.isArray(chat.entries) && Array.isArray(chat.messages))
    : [];
  let activeChatId = newTutorSessionId();
  let tutorSessionId = newTutorSessionId();
  let transcript = [];
  const messages = [];
  let attachedImage = '';
  let pendingClassChangeFrom = null;
  let pendingRequest = null;
  let busy = false;
  let historySaveFailed = false;
  let activeSpeechButton = null;
  let speechGeneration = 0;
  const messageBox = byId('chatMessages');
  const syncTutorViewport = () => {
    const height = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty('--tutor-viewport-height', `${Math.round(height)}px`);
  };
  syncTutorViewport();
  window.addEventListener('resize', syncTutorViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', syncTutorViewport, { passive: true });

  function syncMessageAlignment() {
    messageBox.classList.toggle('is-short', messageBox.scrollHeight <= messageBox.clientHeight + 1);
  }
  if ('ResizeObserver' in window) new ResizeObserver(syncMessageAlignment).observe(messageBox);

  function newTutorSessionId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
      const random = Math.random() * 16 | 0;
      return (char === 'x' ? random : (random & 3 | 8)).toString(16);
    });
  }

  function redactLocalText(value) {
    return String(value || '')
      .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[गोपनीय key हटाई गई]')
      .replace(/\b(api[_ -]?key|password|passcode|secret|token)\s*[:=]\s*[^\s,;]+/gi, '$1=[गोपनीय जानकारी हटाई गई]')
      .replace(/\b(password|passcode|secret|token)\s+(?:is\s+)?[^\s,;]+/gi, '$1 [गोपनीय जानकारी हटाई गई]')
      .replace(/(पासवर्ड|गुप्त शब्द)(?:\s+है)?\s*[:=]?\s*[^\s,;]+/gi, '$1 [गोपनीय जानकारी हटाई गई]')
      .replace(/(मेरा नाम|my name is)\s+[^\n,.!?;]+/gi, '$1 [नाम हटाया गया]')
      .replace(/(मेरा पता|my address is|my address)\s*[:=]?\s*[^\n,.!?;]+/gi, '$1 [पता हटाया गया]')
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[ईमेल हटाया गया]')
      .replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[मोबाइल नंबर हटाया गया]');
  }

  const romanHindiWords = { bilkul: 'बिल्कुल', beta: 'बेटा', hum: 'हम', hindi: 'हिंदी', mein: 'में', me: 'में', hi: 'ही', baat: 'बात', karenge: 'करेंगे', karte: 'करते', karo: 'करो', aur: 'और', milkar: 'मिलकर', jod: 'जोड़', hota: 'होता', hoti: 'होती', hai: 'है', hain: 'हैं', ho: 'हो', kya: 'क्या', kyunki: 'क्योंकि', kaise: 'कैसे', ka: 'का', ki: 'की', ke: 'के', ko: 'को', se: 'से', par: 'पर', yah: 'यह', yeh: 'यह', vah: 'वह', aap: 'आप', tum: 'तुम', main: 'मैं', mai: 'मैं', padhai: 'पढ़ाई', padho: 'पढ़ो', samjho: 'समझो', samajh: 'समझ', jawab: 'जवाब', uttar: 'उत्तर', prashn: 'प्रश्न', sawal: 'सवाल', udaharan: 'उदाहरण', ganana: 'गणना', antim: 'अंतिम', sahi: 'सही', galat: 'गलत', chhota: 'छोटा', chhoti: 'छोटी', bada: 'बड़ा', badi: 'बड़ी', asaan: 'आसान', saral: 'सरल', ek: 'एक', do: 'दो', teen: 'तीन', char: 'चार', paanch: 'पाँच', panch: 'पाँच', sankhya: 'संख्या', rakhein: 'रखें', dekho: 'देखो', pehle: 'पहले', phir: 'फिर', isliye: 'इसलिए', kijiye: 'कीजिए', dijiye: 'दीजिए', batao: 'बताओ', bataye: 'बताइए', poochho: 'पूछो', seekhenge: 'सीखेंगे', seekho: 'सीखो', namaste: 'नमस्ते', shabash: 'शाबाश', bahut: 'बहुत', achha: 'अच्छा', accha: 'अच्छा', milega: 'मिलेगा', hoga: 'होगा', nahi: 'नहीं', nahin: 'नहीं', plus: 'प्लस', guna: 'गुना', bhag: 'भाग', barabar: 'बराबर', jama: 'जमा', ghata: 'घटा', dobara: 'दोबारा', likho: 'लिखो', chalo: 'चलो', ab: 'अब', har: 'हर', kisi: 'किसी', kuch: 'कुछ', apna: 'अपना', apni: 'अपनी', apne: 'अपने', aaj: 'आज', padhte: 'पढ़ते', hoon: 'हूँ', hun: 'हूँ', chahiye: 'चाहिए', samjhaiye: 'समझाइए', batana: 'बताना', bataiye: 'बताइए', madad: 'मदद', seekhna: 'सीखना', seekh: 'सीख', khel: 'खेल', paani: 'पानी', ped: 'पेड़', phool: 'फूल', kitaab: 'किताब', kitab: 'किताब', doston: 'दोस्तों', dost: 'दोस्त', school: 'स्कूल', shikshak: 'शिक्षक', vidyarthi: 'विद्यार्थी', paribhasha: 'परिभाषा', arth: 'अर्थ', matlab: 'मतलब', kyunki: 'क्योंकि', kyun: 'क्यों', kitna: 'कितना', kitne: 'कितने', hota: 'होता', hoti: 'होती', banate: 'बनाते', banta: 'बनता', karna: 'करना', karke: 'करके', samay: 'समय', udaharan: 'उदाहरण' };
  const romanHindiSignals = new Set(['bilkul', 'beta', 'hum', 'hindi', 'mein', 'karenge', 'milkar', 'aur', 'hai', 'hain', 'aap', 'kya', 'samjho', 'jawab', 'sawal', 'padhai', 'batao', 'namaste', 'bahut', 'nahi', 'nahin', 'yeh', 'achha', 'aaj', 'padhte', 'chahiye', 'madad', 'kitna', 'kyun']);
  const romanEnglishKeep = new Set(['the', 'and', 'with', 'from', 'this', 'that', 'what', 'when', 'where', 'which', 'because', 'answer', 'example', 'calculate', 'math', 'maths', 'science', 'class', 'subject', 'formula', 'equation', 'number', 'numbers', 'step', 'steps', 'first', 'next', 'then', 'final', 'result', 'is', 'are', 'was', 'were', 'of', 'to', 'in', 'for', 'a', 'an', 'you', 'your', 'we', 'it', 'as', 'by', 'use', 'using', 'note', 'important', 'code', 'html', 'css', 'javascript', 'api', 'url', 'http', 'https', 'js', 'kg', 'cm', 'km']);
  function normalizeHindiResponse(value) {
    let text = String(value || '');
    if (!['Hindi', 'Auto'].includes(profile.language)) return text;
    const protectedParts = [];
    text = text.replace(/```[\s\S]*?```|`[^`]*`|https?:\/\/[^\s)]+/g, (part) => {
      const token = `\uE000${protectedParts.length}\uE001`;
      protectedParts.push(part);
      return token;
    });
    const words = [...text.matchAll(/[A-Za-z]+/g)].map((match) => match[0].toLowerCase());
    if (words.filter((word) => romanHindiSignals.has(word)).length >= 2) {
      text = text.replace(/\b[A-Za-z]+\b/g, (word) => romanEnglishKeep.has(word.toLowerCase()) || /^[A-Z]{2,}$/.test(word) ? word : (romanHindiWords[word.toLowerCase()] || word));
    }
    text = text.replace(/\b(?:final\s+answer|answer|uttar)\s*:/gi, 'उत्तर:')
      .replace(/\bcalculation\s*:/gi, 'गणना:');
    return text.replace(/\uE000(\d+)\uE001/g, (_, index) => protectedParts[Number(index)] || '');
  }

  function savePreferences() {
    const classLevel = Number.isInteger(profile.classLevel) ? profile.classLevel : null;
    return safeWrite(PROFILE_KEY, { classLevel, subject: profile.subject, language: profile.language, mode: modeKey });
  }

  function persistHistory() {
    if (!messages.length) {
      historyChats = historyChats.filter((chat) => chat.id !== activeChatId);
      return safeWrite(HISTORY_KEY, { activeChatId, chats: historyChats });
    }
    const current = {
      id: activeChatId,
      sessionId: tutorSessionId,
      classLevel: profile.classLevel,
      subject: profile.subject,
      mode: modeKey,
      updatedAt: Date.now(),
      messages: messages.map((message) => ({ role: message.role, content: redactLocalText(message.content) })),
      entries: transcript.map((message) => ({ role: message.role, content: redactLocalText(message.content) })),
    };
    historyChats = [current, ...historyChats.filter((chat) => chat.id !== activeChatId)];
    const saved = safeWrite(HISTORY_KEY, { activeChatId, chats: historyChats });
    if (!saved && !historySaveFailed) {
      historySaveFailed = true;
      byId('imageStatus').textContent = 'इस device की storage भर गई है; पुरानी chats हटाकर जगह बनाएँ।';
    }
    renderHistory();
    return saved;
  }

  function appendInlineFormatting(parent, text) {
    const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|\x60[^\x60]+\x60)/g;
    let offset = 0;
    for (const match of String(text).matchAll(pattern)) {
      if (match.index > offset) parent.appendChild(document.createTextNode(text.slice(offset, match.index)));
      const token = match[0];
      const isStrong = token.startsWith('**') || token.startsWith('__');
      const isCode = token.startsWith('\x60');
      const element = document.createElement(isStrong ? 'strong' : isCode ? 'code' : 'em');
      element.textContent = token.slice(isStrong || isCode ? 2 : 1, -(isStrong ? 2 : 1));
      parent.appendChild(element);
      offset = match.index + token.length;
    }
    if (offset < text.length) parent.appendChild(document.createTextNode(text.slice(offset)));
  }

  function renderFormattedAnswer(bubble, answer) {
    let activeList = null;
    const flushList = () => { activeList = null; };
    const lines = String(answer).replace(/\r/g, '').split('\n');
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const rawLine = lines[lineIndex];
      const line = rawLine.trim();
      if (!line) { flushList(); continue; }
      const heading = line.match(/^#{1,3}\s+(.+)$/);
      if (heading) {
        flushList();
        const node = document.createElement(heading[0].startsWith('### ') ? 'h4' : heading[0].startsWith('## ') ? 'h3' : 'h2');
        appendInlineFormatting(node, heading[1]);
        bubble.appendChild(node);
        continue;
      }
      const bullet = line.match(/^(?:[-*•]|\u2022)\s+(.+)$/);
      const numbered = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
      if (bullet || numbered) {
        const type = bullet ? 'ul' : 'ol';
        if (!activeList || activeList.tagName.toLowerCase() !== type) {
          activeList = document.createElement(type);
          bubble.appendChild(activeList);
        }
        const item = document.createElement('li');
        appendInlineFormatting(item, bullet ? bullet[1] : numbered[2]);
        activeList.appendChild(item);
        continue;
      }
      flushList();
      const paragraph = document.createElement('p');
      const plainLabel = line.replace(/^(?:\*\*|__)/, '');
      if (/^(?:मुख्य उत्तर|अंतिम उत्तर|उत्तर|Final answer|Answer)\s*:/i.test(plainLabel)) paragraph.className = 'answer-highlight answer-final';
      else if (/^(?:उदाहरण|मिसाल|Example)\s*:/i.test(plainLabel)) paragraph.className = 'answer-example';
      else if (/^[\d(].*[=+×÷-]/.test(line)) paragraph.className = 'answer-calculation';
      appendInlineFormatting(paragraph, line);
      const plainFinalLabel = line.replace(/\*\*|__/g, '').trim();
      if (paragraph.classList.contains('answer-final') && /^(?:मुख्य उत्तर|अंतिम उत्तर|उत्तर|Final answer|Answer)\s*:\s*$/i.test(plainFinalLabel) && lines[lineIndex + 1]?.trim()) {
        paragraph.appendChild(document.createTextNode(' '));
        appendInlineFormatting(paragraph, lines[++lineIndex].trim());
      }
      bubble.appendChild(paragraph);
    }
  }

  function syncLanguageControl() {
    const control = byId('responseLanguage');
    if (!control) return;
    control.value = ['Hindi', 'English', 'Hinglish', 'Auto'].includes(profile.language) ? profile.language : 'Auto';
  }

  function detectRequestedLanguage(text) {
    const value = String(text || '').trim();
    const asksForLanguage = /(?:\bin\s+[a-z-]+\b|(?:में|मे|me)\s*(?:बताओ|बताइए|बताएं|समझाओ|समझाइए|जवाब|batao|bataye|batayiye|samjhao|samjhaiye|jawab|answer|explain|reply|please))/i.test(value)
      || /(?:reply|answer|explain|respond|speak|tell me)\s+in\s+[a-z-]+/i.test(value);
    if (!asksForLanguage) return '';
    const choices = [
      ['Hinglish', /\bhinglish\b/i], ['English', /\benglish\b|अंग्रेज़ी|अंग्रेजी/i], ['Hindi', /\bhindi\b|हिंदी|हिन्दी/i],
      ['Spanish', /\bspanish\b|स्पेनिश/i], ['French', /\bfrench\b|फ्रेंच/i], ['German', /\bgerman\b|जर्मन/i],
      ['Bengali', /\bbengali\b|बंगाली|बांग्ला/i], ['Tamil', /\btamil\b|तमिल/i], ['Telugu', /\btelugu\b|तेलुगु/i],
      ['Marathi', /\bmarathi\b|मराठी/i], ['Gujarati', /\bgujarati\b|गुजराती/i], ['Punjabi', /\bpunjabi\b|पंजाबी/i],
      ['Urdu', /\burdu\b|उर्दू/i], ['Nepali', /\bnepali\b|नेपाली/i], ['Arabic', /\barabic\b|अरबी/i],
      ['Portuguese', /\bportuguese\b|पुर्तगाली/i], ['Japanese', /\bjapanese\b|जापानी/i], ['Chinese', /\bchinese\b|चीनी/i], ['Russian', /\brussian\b|रूसी/i], ['Italian', /\bitalian\b|इतालवी/i],
      ['Korean', /\bkorean\b|कोरियाई/i], ['Dutch', /\bdutch\b|डच/i], ['Turkish', /\bturkish\b|तुर्की/i], ['Thai', /\bthai\b|थाई/i],
      ['Indonesian', /\bindonesian\b/i], ['Filipino', /\bfilipino\b/i], ['Swahili', /\bswahili\b/i], ['Sinhala', /\bsinhala\b/i],
      ['Hebrew', /\bhebrew\b/i], ['Greek', /\bgreek\b/i], ['Polish', /\bpolish\b/i], ['Ukrainian', /\bukrainian\b/i],
      ['Kannada', /\bkannada\b|कन्नड़/i], ['Malayalam', /\bmalayalam\b|मलयालम/i], ['Odia', /\bodia\b|ओड़िया/i], ['Assamese', /\bassamese\b|असमिया/i],
    ];
    return choices.find(([, pattern]) => pattern.test(value))?.[0] || '';
  }

  function addAnswerActions(bubble, answer) {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'message-action copy-answer';
    copy.setAttribute('aria-label', 'इस जवाब को कॉपी करें');
    copy.title = 'जवाब कॉपी करें';
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"></path></svg>';
    const listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'message-action listen-answer';
    listen.setAttribute('aria-label', 'जवाब सुनें');
    listen.setAttribute('aria-pressed', 'false');
    listen.title = 'जवाब सुनें';
    listen.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Z"></path><path d="M17 9a5 5 0 0 1 0 6M19.5 6.5a9 9 0 0 1 0 11"></path></svg>';
    const feedback = document.createElement('span');
    feedback.className = 'message-action-feedback';
    feedback.setAttribute('role', 'status');
    copy.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(answer);
        else {
          const helper = document.createElement('textarea');
          helper.value = answer;
          helper.setAttribute('readonly', '');
          helper.className = 'clipboard-helper';
          document.body.appendChild(helper);
          helper.select();
          const copied = document.execCommand && document.execCommand('copy');
          helper.remove();
          if (!copied) throw new Error('clipboard unavailable');
        }
        feedback.textContent = 'कॉपी हो गया';
      } catch { feedback.textContent = 'कॉपी नहीं हो पाया'; }
      setTimeout(() => { feedback.textContent = ''; }, 2200);
    });
    listen.addEventListener('click', () => toggleAnswerSpeech(answer, listen, feedback));
    actions.append(copy, listen, feedback);
    bubble.appendChild(actions);
  }

  function waitForSpeechVoices(speech, timeoutMs = 1800) {
    const current = speech.getVoices();
    if (current.length) return Promise.resolve(current);
    return new Promise((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        clearInterval(poll); clearTimeout(timer);
        speech.removeEventListener?.('voiceschanged', check);
        resolve(speech.getVoices());
      };
      const check = () => { if (speech.getVoices().length) done(); };
      const poll = setInterval(check, 100); const timer = setTimeout(done, timeoutMs);
      speech.addEventListener?.('voiceschanged', check); check();
    });
  }

  function selectSpeechVoice(voices, language) {
    const available = voices.filter((voice) => String(voice.lang || '').toLowerCase().startsWith(language));
    if (!available.length) return { voice: null, femaleFound: false };
    const female = /female|woman|girl|kalpana|swara|heera|lekha|veena|aditi|priya|neerja|sangeeta|raveena|google hindi/i;
    const male = /male|man|boy|hemant|madhur|ravi|arjun|amit|rishi/i;
    const score = (voice) => {
      const name = String(voice.name || '') + ' ' + String(voice.voiceURI || '');
      return (female.test(name) ? 100 : 0) - (male.test(name) ? 100 : 0)
        + (String(voice.lang).toLowerCase() === language + '-in' ? 12 : 0)
        + (voice.localService ? 3 : 0) + (voice.default ? 1 : 0);
    };
    const femaleFound = available.some((voice) => female.test(String(voice.name || '') + ' ' + String(voice.voiceURI || '')) && !male.test(String(voice.name || '')));
    return { voice: [...available].sort((a, b) => score(b) - score(a))[0], femaleFound };
  }

  async function toggleAnswerSpeech(answer, button, feedback) {
    const speech = window.speechSynthesis;
    if (!speech || typeof window.SpeechSynthesisUtterance !== 'function') {
      feedback.textContent = '\u0907\u0938 browser \u092e\u0947\u0902 \u0906\u0935\u093e\u091c\u093c \u092a\u0922\u093c\u0928\u0947 \u0915\u0940 \u0938\u0941\u0935\u093f\u0927\u093e \u0909\u092a\u0932\u092c\u094d\u0927 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964';
      return;
    }
    if (activeSpeechButton === button && button.getAttribute('aria-pressed') === 'true') {
      speechGeneration += 1; speech.cancel();
      button.setAttribute('aria-pressed', 'false'); button.title = '\u091c\u0935\u093e\u092c \u0938\u0941\u0928\u0947\u0902';
      activeSpeechButton = null; feedback.textContent = '\u0906\u0935\u093e\u091c\u093c \u0930\u094b\u0915 \u0926\u0940'; return;
    }
    speech.cancel();
    if (activeSpeechButton) { activeSpeechButton.setAttribute('aria-pressed', 'false'); activeSpeechButton.title = '\u091c\u0935\u093e\u092c \u0938\u0941\u0928\u0947\u0902'; }
    activeSpeechButton = button;
    const requestId = ++speechGeneration;
    button.setAttribute('aria-pressed', 'true'); button.title = '\u0906\u0935\u093e\u091c\u093c \u0924\u0948\u092f\u093e\u0930 \u0939\u094b \u0930\u0939\u0940 \u0939\u0948'; feedback.textContent = '';
    const hasHindi = /[\u0900-\u097f]/.test(answer);
    const voicePrefixes = { English: 'en', Hindi: 'hi', Hinglish: hasHindi ? 'hi' : 'en', Auto: hasHindi ? 'hi' : 'en', Spanish: 'es', French: 'fr', German: 'de', Bengali: 'bn', Tamil: 'ta', Telugu: 'te', Marathi: 'mr', Gujarati: 'gu', Punjabi: 'pa', Urdu: 'ur', Nepali: 'ne', Arabic: 'ar', Portuguese: 'pt', Japanese: 'ja', Chinese: 'zh', Russian: 'ru', Italian: 'it', Korean: 'ko', Dutch: 'nl', Turkish: 'tr', Thai: 'th', Indonesian: 'id', Filipino: 'fil', Swahili: 'sw', Sinhala: 'si', Hebrew: 'he', Greek: 'el', Polish: 'pl', Ukrainian: 'uk', Kannada: 'kn', Malayalam: 'ml', Odia: 'or', Assamese: 'as' };
    const lang = ['Hindi', 'Hinglish', 'Auto'].includes(profile.language) ? (hasHindi ? 'hi' : 'en') : (voicePrefixes[profile.language] || (hasHindi ? 'hi' : 'en'));
    const voices = await waitForSpeechVoices(speech);
    if (requestId !== speechGeneration || activeSpeechButton !== button) return;
    const choice = selectSpeechVoice(voices, lang);
    if (!choice.voice) {
      button.setAttribute('aria-pressed', 'false'); button.title = '\u091c\u0935\u093e\u092c \u0938\u0941\u0928\u0947\u0902'; activeSpeechButton = null;
      feedback.textContent = lang === 'hi' ? '\u0907\u0938 browser \u092e\u0947\u0902 \u0939\u093f\u0902\u0926\u0940 \u0906\u0935\u093e\u091c\u093c \u0909\u092a\u0932\u092c\u094d\u0927 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964' : '\u0907\u0938 browser \u092e\u0947\u0902 \u091a\u0941\u0928\u0940 \u0917\u0908 \u092d\u093e\u0937\u093e \u0915\u0940 \u0906\u0935\u093e\u091c\u093c \u0909\u092a\u0932\u092c\u094d\u0927 \u0928\u0939\u0940\u0902 \u0939\u0948\u0964'; return;
    }
    const utterance = new window.SpeechSynthesisUtterance(answer); utterance.voice = choice.voice; utterance.lang = choice.voice.lang;
    utterance.onend = utterance.onerror = () => {
      if (requestId !== speechGeneration) return;
      button.setAttribute('aria-pressed', 'false'); button.title = '\u091c\u0935\u093e\u092c \u0938\u0941\u0928\u0947\u0902';
      if (activeSpeechButton === button) activeSpeechButton = null;
    };
    activeSpeechButton = button; button.title = '\u0906\u0935\u093e\u091c\u093c \u0930\u094b\u0915\u0947\u0902';
    if (lang === 'hi' && !choice.femaleFound) feedback.textContent = '\u092e\u0939\u093f\u0932\u093e \u0939\u093f\u0902\u0926\u0940 \u0906\u0935\u093e\u091c\u093c \u0928\u0939\u0940\u0902 \u092e\u093f\u0932\u0940; \u0909\u092a\u0932\u092c\u094d\u0927 \u0939\u093f\u0902\u0926\u0940 \u0906\u0935\u093e\u091c\u093c \u091a\u0941\u0928\u0940 \u0917\u0908\u0964';
    speech.speak(utterance);
  }

  function addMessage(role, content, className = '', persist = true, assistantActions = true) {
    if (role === 'user') messageBox.classList.remove('is-welcome');
    const bubble = document.createElement('div');
    bubble.className = 'message ' + role + (className ? ' ' + className : '');
    const text = role === 'assistant' && !className.includes('message-error') ? normalizeHindiResponse(content) : String(content);
    if (role === 'assistant' && !className.includes('message-error')) {
      renderFormattedAnswer(bubble, text);
      if (assistantActions) addAnswerActions(bubble, text);
    } else bubble.textContent = text;
    messageBox.appendChild(bubble);
    syncMessageAlignment();
    messageBox.scrollTop = messageBox.scrollHeight;
    if (persist && ['user', 'assistant', 'system'].includes(role)) {
      transcript.push({ role, content: text });
      persistHistory();
    }
    return bubble;
  }

  function welcome() {
    messageBox.replaceChildren();
    messageBox.classList.add('is-welcome');
    addMessage('assistant', 'नमस्ते! आप क्या सीखना चाहते हैं?', '', true, false);
  }

  function renderHistory() {
    const list = byId('historyList');
    list.replaceChildren();
    const sorted = [...historyChats].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
    byId('historyEmpty').hidden = sorted.length > 0;
    sorted.forEach((chat) => {
      const latestQuestion = [...chat.messages].reverse().find((item) => item.role === 'user')?.content || 'नई बातचीत';
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-item';
      button.setAttribute('aria-label', `पुरानी chat खोलें: ${latestQuestion.slice(0, 80)}`);
      const title = document.createElement('strong');
      title.textContent = chat.classLevel ? `कक्षा ${chat.classLevel}` : 'कक्षा पूछी गई';
      const detail = document.createElement('span');
      detail.textContent = latestQuestion.slice(0, 90);
      button.append(title, detail);
      button.addEventListener('click', () => loadChat(chat.id));
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function updateClassBadge() {
    const badge = byId('classIndicator');
    badge.hidden = !profile.classLevel;
    if (profile.classLevel) byId('classLabel').textContent = `कक्षा ${profile.classLevel}`;
  }

  function loadChat(chatId) {
    const chat = historyChats.find((item) => item.id === chatId);
    if (!chat) return;
    activeChatId = chat.id;
    tutorSessionId = typeof chat.sessionId === 'string' ? chat.sessionId : newTutorSessionId();
    modeKey = MODES.has(chat.mode) ? chat.mode : 'study';
    profile.classLevel = Number.isInteger(Number(chat.classLevel)) && Number(chat.classLevel) >= 1 && Number(chat.classLevel) <= 8 ? Number(chat.classLevel) : null;
    profile.subject = ['Hindi', 'English', 'Maths', 'Science', 'Social Science', 'GK'].includes(chat.subject) ? chat.subject : '';
    messages.splice(0, messages.length, ...chat.messages.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').map((item) => ({ role: item.role, content: item.content })));
    transcript = chat.entries.filter((item) => item && ['user', 'assistant', 'system'].includes(item.role) && typeof item.content === 'string').map((item) => ({ role: item.role, content: item.content }));
    pendingClassChangeFrom = null;
    pendingRequest = null;
    messageBox.classList.remove('is-welcome');
    messageBox.replaceChildren();
    transcript.forEach((item) => addMessage(item.role, item.content, '', false, item.role === 'assistant'));
    if (!transcript.length) welcome();
    updateClassBadge();
    savePreferences();
    persistHistory();
    closeSidebar();
  }

  function startNewChat() {
    activeChatId = newTutorSessionId();
    tutorSessionId = newTutorSessionId();
    messages.splice(0);
    transcript = [];
    profile.subject = '';
    pendingRequest = null;
    pendingClassChangeFrom = null;
    attachedImage = '';
    byId('homeworkImage').value = '';
    byId('imageStatus').textContent = '';
    welcome();
    savePreferences();
    persistHistory();
    byId('chatInput').focus();
  }

  function closeSidebar() {
    byId('tutorSidebar').classList.remove('is-open');
    byId('historyBtn').setAttribute('aria-expanded', 'false');
  }

  const hindiDigits = '०१२३४५६७८९';
  const classWords = { one: 1, first: 1, 'एक': 1, 'पहला': 1, 'पहली': 1, two: 2, second: 2, 'दो': 2, 'दूसरा': 2, three: 3, third: 3, 'तीन': 3, four: 4, fourth: 4, 'चार': 4, 'चौथा': 4, five: 5, fifth: 5, 'पाँच': 5, 'पांच': 5, six: 6, sixth: 6, 'छह': 6, 'छः': 6, seven: 7, seventh: 7, 'सात': 7, eight: 8, eighth: 8, 'आठ': 8 };
  function toGrade(token) {
    if (!token) return null;
    const normalized = String(token).toLocaleLowerCase('hi-IN').replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));
    const numeric = Number(normalized);
    const grade = Number.isInteger(numeric) ? numeric : classWords[normalized];
    return Number.isInteger(grade) && grade >= 1 && grade <= 8 ? grade : null;
  }
  function detectClass(text) {
    const value = String(text || '').trim().toLocaleLowerCase('hi-IN');
    const token = '(1[0-8]|[1-8]|[०-८]|one|first|एक|पहला|पहली|two|second|दो|दूसरा|three|third|तीन|four|fourth|चार|चौथा|five|fifth|पाँच|पांच|six|sixth|छह|छः|seven|seventh|सात|eight|eighth|आठ)';
    const patterns = [
      new RegExp('(?:कक्षा|क्लास|class|grade|standard)\\s*(?:number|no\\.?|में|का)?\\s*' + token + '(?:वीं|वां|वाँ|st|nd|rd|th)?(?![A-Za-z0-9])', 'giu'),
      new RegExp(token + '(?:वीं|वां|वाँ|st|nd|rd|th)?\\s*(?:की\\s*)?(?:कक्षा|क्लास|class|grade|standard)', 'giu'),
    ];
    const candidates = [];
    for (const pattern of patterns) {
      for (const match of value.matchAll(pattern)) candidates.push({ grade: toGrade(match[1]), index: match.index });
    }
    if (candidates.length) return candidates.sort((a, b) => b.index - a.index).find((item) => item.grade)?.grade || null;
    if (!profile.classLevel && /^(?:[1-8]|[०-८])(?:st|nd|rd|th)?$/i.test(value)) return toGrade(value.replace(/(?:st|nd|rd|th)$/i, ''));
    if (!profile.classLevel && Object.hasOwn(classWords, value)) return classWords[value];
    return null;
  }

  function detectSubject(text) {
    if (/[0-9०-९]\s*[+\-×÷*/=]/.test(text) || /[+\-×÷*/=]\s*[0-9०-९]/.test(text)) return 'Maths';
    const patterns = [
      ['English', /\benglish\b|अंग्रेजी|अंग्रेज़ी/i],
      ['Hindi', /\bhindi\b|हिंदी|हिन्दी/i],
      ['Maths', /\bmath(?:s|ematics)?\b|गणित|भिन्न|जोड़|घटाव|गुणा|भाग/i],
      ['Social Science', /\bsocial\s*(?:science|studies)\b|सामाजिक विज्ञान|इतिहास|भूगोल|नागरिक शास्त्र/i],
      ['Science', /\bscience\b|विज्ञान/i],
      ['GK', /\b(?:gk|general knowledge)\b|सामान्य ज्ञान/i],
    ];
    return patterns.find(([, pattern]) => pattern.test(text))?.[0] || '';
  }

  function updateClassFromMessage(text) {
    const nextClass = detectClass(text);
    if (!nextClass || nextClass === profile.classLevel) return;
    const previousClass = profile.classLevel;
    profile.classLevel = nextClass;
    pendingClassChangeFrom = previousClass || null;
    savePreferences();
    updateClassBadge();
  }

  function readProgress() {
    const raw = safeRead(PROGRESS_KEY, { topics: [], tests: [], weak: [] });
    return {
      topics: Array.isArray(raw.topics) ? raw.topics : [],
      tests: Array.isArray(raw.tests) ? raw.tests : [],
      weak: Array.isArray(raw.weak) ? raw.weak : [],
    };
  }
  function learningSubject() { return profile.subject || 'मिला-जुला विषय'; }
  function savePracticeResult(score) {
    const progress = readProgress();
    progress.tests.push({ score, subject: learningSubject(), classLevel: profile.classLevel, at: new Date().toISOString() });
    progress.tests = progress.tests.slice(-50);
    safeWrite(PROGRESS_KEY, progress);
  }

  function setBusy(value) {
    busy = value;
    byId('sendBtn').disabled = value;
    byId('chatInput').disabled = value;
  }

  async function requestTutor() {
    if (!pendingRequest || busy) return;
    setBusy(true);
    const typing = document.createElement('div');
    typing.className = 'typing';
    typing.textContent = 'सोच रहा हूँ';
    messageBox.appendChild(typing);
    messageBox.scrollTop = messageBox.scrollHeight;
    try {
      const response = await fetch('/api/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: modeKey,
          profile,
          sessionId: tutorSessionId,
          messages: pendingRequest.messages,
          imageData: pendingRequest.imageData || undefined,
          classChangedFrom: pendingRequest.classChangedFrom || undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));
      typing.remove();
      if (!response.ok) throw new Error(result.error || `AI सेवा से उत्तर नहीं आया (${response.status})`);
      const reply = normalizeHindiResponse(String(result.reply || 'उत्तर नहीं मिल पाया। फिर कोशिश करें।'));
      messages.push({ role: 'assistant', content: reply });
      if (messages.length > 20) messages.splice(0, messages.length - 20);
      addMessage('assistant', reply);
      if (modeKey === 'practice' && ['correct', 'incorrect'].includes(result.assessment)) {
        if (result.assessment === 'incorrect' && result.topic) {
          const progress = readProgress();
          progress.weak.push({ topic: redactLocalText(result.topic), subject: learningSubject(), at: new Date().toISOString() });
          progress.weak = progress.weak.slice(-50);
          safeWrite(PROGRESS_KEY, progress);
          profile.weakTopics = progress.weak.slice(-5).map((item) => redactLocalText(item.topic)).filter(Boolean);
        }
        if (result.testComplete && Number.isFinite(result.scorePercent)) {
          savePracticeResult(result.scorePercent);
          addMessage('system', `अभ्यास पूरा हुआ। कुल अंक: ${result.scorePercent}%`);
        }
      }
      pendingRequest = null;
      pendingClassChangeFrom = null;
      attachedImage = '';
      byId('homeworkImage').value = '';
      byId('imageStatus').textContent = '';
    } catch (error) {
      typing.remove();
      const isBackendConnectionError = error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(error.message || '');
      const errorMessage = isBackendConnectionError
        ? 'AI server से connection नहीं बना। जाँचें कि Node server चल रहा है, फिर Retry करें।'
        : error.message || 'जवाब नहीं मिल पाया। फिर कोशिश करें।';
      const bubble = addMessage('assistant', errorMessage, 'message-error', false, false);
      const retry = document.createElement('button');
      retry.className = 'retry-btn';
      retry.type = 'button';
      retry.textContent = 'फिर कोशिश करें';
      retry.addEventListener('click', () => { bubble.remove(); requestTutor(); });
      bubble.appendChild(retry);
    } finally {
      setBusy(false);
      byId('chatInput').focus();
    }
  }

  byId('chatForm').addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    const text = byId('chatInput').value.trim();
    if (!text) return;
    const requestedLanguage = detectRequestedLanguage(text);
    if (requestedLanguage && RESPONSE_LANGUAGES.has(requestedLanguage)) { profile.language = requestedLanguage; syncLanguageControl(); }
    updateClassFromMessage(text);
    const subject = detectSubject(text);
    if (subject) profile.subject = subject;
    savePreferences();
    messages.push({ role: 'user', content: text });
    addMessage('user', text + (attachedImage ? '\n📎 तस्वीर जोड़ी गई' : ''));
    byId('chatInput').value = '';
    pendingRequest = { messages: messages.slice(-12), imageData: attachedImage, classChangedFrom: pendingClassChangeFrom };
    requestTutor();
  });

  byId('newChat').addEventListener('click', () => {
    if (busy) return;
    persistHistory();
    startNewChat();
    closeSidebar();
  });
  byId('historyBtn').addEventListener('click', () => {
    const sidebar = byId('tutorSidebar');
    sidebar.classList.toggle('is-open');
    byId('historyBtn').setAttribute('aria-expanded', String(sidebar.classList.contains('is-open')));
  });
  byId('closeHistory').addEventListener('click', closeSidebar);
  byId('mainContent').addEventListener('click', (event) => {
    if (!event.target.closest('#historyBtn') && byId('tutorSidebar').classList.contains('is-open')) closeSidebar();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && byId('tutorSidebar').classList.contains('is-open')) {
      closeSidebar();
      byId('historyBtn').focus();
    }
  });
  byId('clearHistory').addEventListener('click', () => {
    if (!window.confirm('इस device की सभी पुरानी AI Tutor chats साफ़ करें?')) return;
    historyChats = [];
    messages.splice(0);
    transcript = [];
    pendingRequest = null;
    activeChatId = newTutorSessionId();
    tutorSessionId = newTutorSessionId();
    pendingClassChangeFrom = null;
    safeWrite(HISTORY_KEY, { activeChatId, chats: [] });
    welcome();
    renderHistory();
    closeSidebar();
  });

  byId('homeworkImage').addEventListener('change', () => {
    const file = byId('homeworkImage').files[0];
    attachedImage = '';
    if (!file) { byId('imageStatus').textContent = ''; return; }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1_000_000) {
      byId('imageStatus').textContent = 'PNG, JPG या WebP तस्वीर 1 MB से छोटी चुनें।';
      byId('homeworkImage').value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { attachedImage = String(reader.result); byId('imageStatus').textContent = `${file.name} जुड़ गई`; };
    reader.onerror = () => { byId('imageStatus').textContent = 'तस्वीर पढ़ी नहीं जा सकी।'; };
    reader.readAsDataURL(file);
  });

  byId('responseLanguage')?.addEventListener('change', () => {
    if (RESPONSE_LANGUAGES.has(byId('responseLanguage').value)) profile.language = byId('responseLanguage').value;
    savePreferences();
  });
  updateClassBadge();
  syncLanguageControl();
  welcome();
  renderHistory();
  savePreferences();
})();
