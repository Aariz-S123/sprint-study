// ---------------------------------------------------------------
// SAT practice: runs entirely in the visitor's browser with their
// own API key (session only by default). Math is written in LaTeX by
// the AI and rendered with KaTeX.
// ---------------------------------------------------------------
const topics = {
    'Reading and Writing': ['Information and Ideas', 'Craft and Structure',
                            'Expression of Ideas', 'Standard English Conventions'],
    'Math': ['Algebra', 'Advanced Math', 'Problem-Solving and Data Analysis',
             'Geometry and Trigonometry']
};
const ANY_TOPIC = 'Any topic';

const PROVIDERS = {
    groq:       { name: 'Groq (free, fastest)', base: 'https://api.groq.com/openai/v1',
                  model: 'llama-3.3-70b-versatile', prefixes: ['gsk_'] },
    gemini:     { name: 'Google Gemini (free)', base: 'https://generativelanguage.googleapis.com/v1beta/openai',
                  model: 'gemini-3.1-flash-lite', prefixes: ['AIza', 'AQ.'] },
    openrouter: { name: 'OpenRouter (some free models)', base: 'https://openrouter.ai/api/v1',
                  model: 'google/gemma-4-31b-it:free', prefixes: ['sk-or-'] },
    anthropic:  { name: 'Anthropic Claude', base: 'https://api.anthropic.com/v1',
                  model: 'claude-haiku-5-5', prefixes: ['sk-ant-'],
                  headers: { 'anthropic-version': '2023-06-01',
                             'anthropic-dangerous-direct-browser-access': 'true' } },
    mistral:    { name: 'Mistral (free tier)', base: 'https://api.mistral.ai/v1',
                  model: 'mistral-small-latest', prefixes: [] },
    openai:     { name: 'OpenAI', base: 'https://api.openai.com/v1',
                  model: 'gpt-4.1-mini', prefixes: ['sk-proj-', 'sk-'] }
};

const KATEX_OPTIONS = {
    delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
    ],
    throwOnError: false
};

let currentQuestion = null;
let selectedLetter = null;
let examplesByTopic = null;   // optional sat_examples.json next to this page

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(tab => tab.classList.remove('active'));
    document.getElementById(tabName).classList.add('active');
    document.querySelector('[data-tab="' + tabName + '"]').classList.add('active');
    drawDashboard();
}

function updateTopics() {
    const section = document.getElementById('section-select').value;
    const topicSelect = document.getElementById('topic-select');
    topicSelect.innerHTML = '';
    [ANY_TOPIC, ...topics[section]].forEach(t => {
        const option = document.createElement('option');
        option.value = t;
        option.textContent = t;
        topicSelect.appendChild(option);
    });
}

// ---------------- key handling ----------------
function detectProvider(key) {
    let best = null, bestLen = -1;
    for (const [id, p] of Object.entries(PROVIDERS)) {
        for (const pre of p.prefixes) {
            if (key.startsWith(pre) && pre.length > bestLen) { best = id; bestLen = pre.length; }
        }
    }
    return best;
}

let keyRevision = 0;

function clearKeys() {
    for (const store of [localStorage, sessionStorage]) {
        for (const name of ['satKey', 'satProvider', 'satModel', 'satRemember']) {
            store.removeItem(name);
        }
    }
}

function getSettings() {
    const store = sessionStorage.getItem('satKey') ? sessionStorage : localStorage;
    const key = store.getItem('satKey');
    const provider = store.getItem('satProvider');
    if (!key || !PROVIDERS[provider]) return null;
    return { key, provider, store, model: store.getItem('satModel') || PROVIDERS[provider].model };
}

function setKeyStatus(text, ok) {
    const el = document.getElementById('key-status');
    el.textContent = text;
    el.className = ok ? "good" : "bad";
}

function refreshKeyPanel() {
    const s = getSettings();
    document.getElementById('remember-key').checked = s?.store === localStorage;
    const summary = document.getElementById('key-summary');
    if (s) {
        summary.textContent = `AI key connected: ${PROVIDERS[s.provider].name} (click to change)`;
        document.getElementById('key-panel').open = false;
    } else {
        summary.textContent = 'Connect an AI key for custom questions';
        document.getElementById('key-panel').open = false;
    }
}

function headersFor(provider, key) {
    return Object.assign({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
                         PROVIDERS[provider].headers || {});
}

async function listModels(s) {
    const r = await fetch(PROVIDERS[s.provider].base + '/models', { headers: headersFor(s.provider, s.key) });
    if (!r.ok) { const e = new Error('models ' + r.status); e.status = r.status; throw e; }
    const data = await r.json();
    return (data.data || data.models || []).map(m => String(m.id || m.name || '').replace(/^models\//, ''));
}

async function saveKey() {
    const key = document.getElementById('key-input').value.trim().replace(/^["']|["']$/g, '');
    let provider = document.getElementById('provider-select').value;
    if (key.length < 20 || /\s/.test(key)) {
        setKeyStatus("That doesn't look like a full key. Copy it again.", false);
        return;
    }
    if (provider === 'auto') provider = detectProvider(key);
    if (!provider) {
        setKeyStatus("Couldn't tell which provider this key is from. Pick it in the Provider list.", false);
        return;
    }
    const revision = ++keyRevision;
    const remember = document.getElementById('remember-key').checked;
    setKeyStatus('Checking the key...', true);
    try {
        await listModels({ key, provider });
    } catch (e) {
        if (revision !== keyRevision) return;
        if (e.status === 400 || e.status === 401 || e.status === 403) {
            setKeyStatus('The provider rejected that key. Make sure you copied all of it.', false);
            return;
        }
        // Some providers don't allow listing models from a browser; the key may still work.
    }
    if (revision !== keyRevision) return;
    clearKeys();
    const store = remember ? localStorage : sessionStorage;
    if (remember) store.setItem('satRemember', 'yes');
    store.setItem('satProvider', provider);
    store.setItem('satKey', key);
    document.getElementById('key-input').value = '';
    setKeyStatus('Saved! You can generate questions now.', true);
    refreshKeyPanel();
}

function forgetKey() {
    ++keyRevision;
    clearKeys();
    document.getElementById('remember-key').checked = false;
    document.getElementById('key-input').value = '';
    setKeyStatus('Key removed from this browser.', true);
    refreshKeyPanel();
}

// ---------------- prompt ----------------
function recentQuestions(section) {
    const h = JSON.parse(localStorage.getItem('satHistory') || '[]');
    return h.filter(x => x.section === section).slice(-8).map(x => x.start);
}

function rememberQuestion(section, text) {
    const h = JSON.parse(localStorage.getItem('satHistory') || '[]');
    h.push({ section, start: text.replace(/\s+/g, ' ').slice(0, 200) });
    localStorage.setItem('satHistory', JSON.stringify(h.slice(-40)));
}

function buildPrompt(section, topic, difficulty) {
    const lines = [`You are an expert SAT test writer. Write ONE new, original SAT-style multiple-choice question for the "${section}" section.`];
    lines.push(topic === ANY_TOPIC ? `Pick any topic from: ${topics[section].join(', ')}.` : `Topic: "${topic}".`);
    lines.push(`Difficulty: ${difficulty}. Easy = straightforward, few traps. Medium = plausible distractors, some reasoning. Hard = subtle distinctions, close answer choices, deeper reasoning.`);

    const examples = examplesFor(section, topic);
    if (examples.length) {
        lines.push('\nHere are example problems in this category. Match their style, format, length and difficulty, but use a completely NEW passage, numbers and answer choices. Never copy or lightly reword an example.');
        examples.forEach((ex, i) => lines.push(`\n--- Example ${i + 1} ---\n${ex}`));
        lines.push('--- End of examples ---');
    }
    const recent = recentQuestions(section);
    if (recent.length) {
        lines.push('\nThe student has already seen questions starting like this, so write something clearly different:\n' + recent.map(q => '- ' + q).join('\n'));
    }
    lines.push(`
Rules: exactly 4 answer choices A-D, one correct. Any people and studies in a passage should be invented, not presented as real research.
Math formatting: write ALL math (variables, expressions, equations, fractions, exponents, roots, units with numbers) in LaTeX. Use \\( ... \\) for inline math and \\[ ... \\] for equations on their own line. Never use single $ signs for math; write money as plain text like 25 dollars or $25 without LaTeX. No markdown symbols like ** or #.

Use EXACTLY this layout, including the marker lines:
QUESTION:
<passage if needed, then the question>
A) <choice>
B) <choice>
C) <choice>
D) <choice>
ANSWER: <single letter>
EXPLANATION:
<step-by-step: why the right answer is right and why each other choice is wrong>`);
    return lines.join('\n');
}

function examplesFor(section, topic) {
    if (!examplesByTopic || !examplesByTopic[section]) return [];
    const bySection = examplesByTopic[section];
    let pool = topic === ANY_TOPIC ? Object.values(bySection).flat() : (bySection[topic] || []);
    pool = pool.slice().sort(() => Math.random() - 0.5);
    const picked = [];
    let total = 0;
    for (const ex of pool) {
        if (picked.length >= 4 || total + ex.length > 6000) break;
        picked.push(ex);
        total += ex.length;
    }
    return picked;
}

// ---------------- calling the AI ----------------
function rankModels(provider, current, models) {
    const text = models.filter(m => m && !/image|tts|audio|vision|embed|whisper|guard|live|veo|imagen|aqa|robotics|computer|omni|moderation|transcribe|realtime|dall-e|search|ocr|rerank/i.test(m));
    if (provider === 'gemini') {
        const nums = m => (m.match(/\d+/g) || []).slice(0, 2).map(Number);
        const flash = text.filter(m => m.includes('flash'));
        const wantLite = current.includes('lite');
        return flash.sort((a, b) => {
            const la = a.includes('lite') === wantLite, lb = b.includes('lite') === wantLite;
            if (la !== lb) return la ? -1 : 1;
            const na = nums(a), nb = nums(b);
            for (let i = 0; i < 2; i++) if ((na[i] || 0) !== (nb[i] || 0)) return (nb[i] || 0) - (na[i] || 0);
            return (a.includes('preview') ? 1 : 0) - (b.includes('preview') ? 1 : 0);
        });
    }
    if (provider === 'openrouter') return text.filter(m => m.endsWith(':free')).concat(text.filter(m => !m.endsWith(':free')));
    return text;
}

async function send(s, model, prompt) {
    const body = { model, messages: [{ role: 'user', content: prompt }],
                   max_tokens: 4000, temperature: 0.8, stream: true };
    if (s.provider === 'gemini') body.reasoning_effort = 'low';
    for (let i = 0; i < 4; i++) {
        let r;
        try {
            r = await fetch(PROVIDERS[s.provider].base + '/chat/completions',
                            { method: 'POST', headers: headersFor(s.provider, s.key), body: JSON.stringify(body) });
        } catch (e) {
            return { error: "Couldn't reach the AI service. Check your internet connection." };
        }
        if (r.status === 400 || r.status === 422) {
            const t = (await r.clone().text()).toLowerCase();
            if ('reasoning_effort' in body && t.includes('reasoning')) { delete body.reasoning_effort; continue; }
            if ('max_tokens' in body && t.includes('max_completion_tokens')) { body.max_completion_tokens = body.max_tokens; delete body.max_tokens; continue; }
            if ('temperature' in body && t.includes('temperature')) { delete body.temperature; continue; }
        }
        return { response: r };
    }
    return { error: 'The AI service rejected the request.' };
}

async function readStream(r, onText) {
    let full = '';
    const type = r.headers.get('Content-Type') || '';
    if (!type.includes('event-stream')) {
        const data = await r.json();
        if (data.choices[0].finish_reason === 'length') throw new Error('Response cut off. Please generate again.');
        full = data.choices[0].message.content || '';
        onText(full);
        return full;
    }
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finished = false;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (payload === '[DONE]') return full;
            const choice = JSON.parse(payload).choices?.[0];
            if (choice?.finish_reason === 'stop') finished = true;
            if (choice?.finish_reason === 'length') throw new Error('Response cut off. Please generate again.');
            const piece = choice?.delta?.content || '';
            if (piece) { full += piece; onText(full); }
        }
    }
    if (finished || buffer.trim() === 'data: [DONE]') return full;
    throw new Error('Stream interrupted. Please generate again.');
}

async function askAI(s, prompt, onText, onStatus) {
    const busy = [429, 500, 502, 503, 504, 529];
    let { response: r, error } = await send(s, s.model, prompt);
    if (error) throw new Error(error);

    if (r.status === 404 || busy.includes(r.status)) {
        let backups = [];
        try { backups = rankModels(s.provider, s.model, await listModels(s)).filter(m => m !== s.model).slice(0, 4); }
        catch (e) { /* no model list available */ }
        for (const m of backups) {
            onStatus(`${s.model} is busy or unavailable, trying ${m}...`);
            const b = await send(s, m, prompt);
            if (b.response && b.response.ok) {
                if (r.status === 404 && getSettings()?.key === s.key) s.store.setItem('satModel', m);   // old model retired
                return readStream(b.response, onText);
            }
        }
    }
    if (r.status === 401 || r.status === 403) throw new Error('Your API key was rejected. Open the key panel above and paste it again.');
    if (r.status === 429) throw new Error("You've hit this provider's usage limit. Wait a few minutes and try again.");
    if (busy.includes(r.status)) throw new Error('The AI service is overloaded right now. Wait a minute and try again.');
    if (!r.ok) throw new Error(`AI error ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return readStream(r, onText);
}

// ---------------- parsing and display ----------------
const ANSWER_RE = /\n[ \t*#]*(?:correct\s+)?answer[ \t*]*:/i;

function splitAnswer(text) {
    const t = '\n' + text;
    const m = t.match(ANSWER_RE);
    if (!m) return { question: text.trim(), letter: null, explanation: '' };
    let question = t.slice(0, m.index).trim().replace(/^\**question\**\s*:\s*/i, '');
    const rest = t.slice(m.index + m[0].length);
    const letterMatch = rest.match(/^[\s*(]*([A-D])\b/);
    const parts = rest.split(/explanation[ \t*]*:/i);
    const explanation = (parts.length > 1 ? parts.slice(1).join('') : rest).replace(/\*\*/g, '').trim();
    return { question: question.replace(/\*\*/g, ''), letter: letterMatch ? letterMatch[1] : null, explanation };
}

function splitChoices(question) {
    const lines = question.split('\n');
    const choices = {};
    const stem = [];
    let last = null;
    for (const line of lines) {
        const m = line.match(/^\s*\(?([A-D])[).]\s*(.*)$/);
        if (m && m[1] in choices) throw new Error('Repeated choice. Please generate again.');
        if (m) { choices[m[1]] = m[2]; last = m[1]; }
        else if (last && line.trim()) { choices[last] += ' ' + line.trim(); }
        else if (!last) { stem.push(line); }
    }
    return { stem: stem.join('\n').trim(), choices };
}

function validateQuestion(text) {
    const parsed = splitAnswer(text);
    const { stem, choices } = splitChoices(parsed.question);
    const values = Array.from('ABCD', letter => choices[letter]?.trim());
    if (!stem || !values.every(Boolean) || new Set(values).size !== 4 ||
        !parsed.letter || !parsed.explanation ||
        !/^\s*(?:correct\s+)?answer\s*:\s*\(?[A-D]\)?[.]?\s*explanation\s*:/im.test(text.replace(/\*\*/g, '')) ||
        text.split(ANSWER_RE).length !== 2) {
        throw new Error('Incomplete or ambiguous question. Please generate again.');
    }
    return parsed;
}

function tidyMath(text) {
    // Display equations get their own spacing, so drop the blank lines around them.
    return text.replace(/\s*\n\s*\\\[/g, '\\[').replace(/\\\]\s*\n\s*/g, '\\]');
}

function renderMath(el) {
    if (window.renderMathInElement) renderMathInElement(el, KATEX_OPTIONS);
}

function showQuestion(parsed) {
    const display = document.getElementById('question-display');
    const { stem, choices } = splitChoices(parsed.question);
    display.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'question-container';
    const q = document.createElement('div');
    q.className = 'question-text';
    q.textContent = tidyMath(stem);
    box.appendChild(q);
    for (const letter of 'ABCD') {
        if (!(letter in choices)) continue;
        const opt = document.createElement('button');
        opt.className = 'answer-option';
        opt.dataset.letter = letter;
        opt.textContent = `${letter}) ${choices[letter]}`;
        opt.onclick = () => selectAnswer(letter);
        box.appendChild(opt);
    }
    const btn = document.createElement('button');
    btn.className = 'check-answer-btn';
    btn.id = 'check-btn';
    btn.textContent = 'Check answer';
    btn.disabled = true;
    btn.onclick = () => checkAnswer(false);
    box.appendChild(btn);
    const reveal = document.createElement('button');
    reveal.className = 'link-btn';
    reveal.textContent = 'Show answer';
    reveal.onclick = () => checkAnswer(true);
    if (!timer) box.appendChild(reveal);
    display.appendChild(box);
    renderMath(box);
}

function selectAnswer(letter) {
    if (!currentQuestion || currentQuestion.answered || timeExpired()) return;
    selectedLetter = letter;
    document.querySelectorAll('.answer-option').forEach(o =>
        o.classList.toggle('selected', o.dataset.letter === letter));
    document.getElementById('check-btn').disabled = false;
}

function checkAnswer(reveal) {
    if (!currentQuestion || currentQuestion.answered || timeExpired()) return;
    currentQuestion.answered = true;
    const correct = currentQuestion.letter;
    document.querySelectorAll('.answer-option').forEach(o => {
        o.classList.remove('selected');
        if (o.dataset.letter === correct) o.classList.add('correct');
        else if (o.dataset.letter === selectedLetter) o.classList.add('incorrect');
    });
    const box = document.querySelector('.question-container');
    const exp = document.createElement('div');
    exp.className = 'explanation';
    const head = document.createElement('strong');
    if (reveal === true || !selectedLetter) {
        head.textContent = `Answer: ${correct || '(see explanation)'}`;
    } else {
        const right = selectedLetter === correct;
        head.textContent = right ? `Correct! The answer is ${correct}.` : `Not quite. You picked ${selectedLetter}; the answer is ${correct}.`;
        head.className = right ? 'good' : 'bad';
        const score = JSON.parse(localStorage.getItem('satScore') || '{"right":0,"total":0}');
        score.total += 1;
        if (right) score.right += 1;
        localStorage.setItem('satScore', JSON.stringify(score));
        showScore();
        recordAttempt(currentQuestion, selectedLetter);
    }
    const body = document.createElement('div');
    body.className = 'explanation-text';
    body.textContent = tidyMath(currentQuestion.explanation || '(no explanation given)');
    exp.appendChild(head);
    exp.appendChild(body);
    box.appendChild(exp);
    renderMath(exp);
    afterAnswer(box);
    document.getElementById('check-btn').disabled = true;
}

function showScore() {
    const s = JSON.parse(localStorage.getItem('satScore') || '{"right":0,"total":0}');
    document.getElementById('score').textContent = s.total ? `Score: ${s.right}/${s.total}` : '';
}

async function generateQuestion() {
    if (timer || busy) return;
    const s = getSettings();
    const status = document.getElementById('sat-status');
    if (!s) {
        document.getElementById('key-panel').open = true;
        setKeyStatus('Paste an API key first (free from Groq or Gemini).', false);
        document.getElementById('key-panel').scrollIntoView({ behavior: 'smooth' });
        return;
    }
    const section = document.getElementById('section-select').value;
    const requested = document.getElementById('topic-select').value;
    const topic = requested === ANY_TOPIC ? pickTopic(section) : requested;
    const level = document.getElementById('difficulty-select').value;
    const difficulty = level === 'Adaptive' ? adaptive(topic) : level;
    const btn = document.getElementById('generate-btn');
    const display = document.getElementById('question-display');

    btn.disabled = true;
    busy = true;
    currentQuestion = null;
    selectedLetter = null;
    status.textContent = `Writing a ${difficulty.toLowerCase()} ${section} question...`;
    display.innerHTML = '<div class="question-container"><div class="question-text streaming" id="stream-box"></div></div>';
    const started = Date.now();

    try {
        const full = await askAI(s, buildPrompt(section, topic, difficulty), text => {
            // Show the question as it's written, but keep the answer hidden.
            const box = document.getElementById('stream-box');
            if (box) box.textContent = splitAnswer(text).question;
        }, msg => { status.textContent = msg; });
        const parsed = validateQuestion(full);
        if (section === 'Math') {
            status.textContent = 'Double-checking the answer...';
            const result = await askAI(s, 'Solve independently. End with FINAL: A, B, C, D or NONE on its own line.\n' + parsed.question,
                () => {}, msg => { status.textContent = msg; });
            if (result.trim().match(/(?:^|\n)FINAL:\s*([A-D])$/i)?.[1].toUpperCase() !== parsed.letter) {
                throw new Error('Could not confirm the math answer. Please generate again.');
            }
        }
        currentQuestion = { ...parsed, section, topic, difficulty };
        rememberQuestion(section, parsed.question);
        showQuestion(parsed);
        status.textContent = `${topic} · ${difficulty} · Done in ${Math.round((Date.now() - started) / 1000)} seconds.`;
    } catch (e) {
        display.innerHTML = '';
        status.textContent = e.message;
    } finally {
        busy = false;
        btn.disabled = false;
    }
}

// ---------------- start-up ----------------
function migrateKey() {
    // Older versions persisted keys without an explicit choice.
    if (localStorage.getItem('satRemember') !== 'yes' && localStorage.getItem('satKey')) {
        const copy = !sessionStorage.getItem('satKey');
        for (const name of ['satKey', 'satProvider', 'satModel']) {
            const value = localStorage.getItem(name);
            if (copy && value) sessionStorage.setItem(name, value);
            localStorage.removeItem(name);
        }
    }
}

(function init() {
    migrateKey();
    initStudy();
    const sel = document.getElementById('provider-select');
    sel.innerHTML = '<option value="auto">Auto-detect from my key</option>' +
        Object.entries(PROVIDERS).map(([id, p]) => `<option value="${id}">${p.name}</option>`).join('');
    updateTopics();
    refreshKeyPanel();
    showScore();
    fetch('sat_examples.json').then(r => r.ok ? r.json() : null)
        .then(data => { examplesByTopic = data; }).catch(() => {});
})();
