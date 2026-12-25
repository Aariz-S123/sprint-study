// Local calendar dates keep streaks and review intervals stable across DST.
const byId = id => document.getElementById(id);
let busy = false;
let timer = null;
const intervals = [1, 3, 7, 14];
const study = JSON.parse(localStorage.getItem('study-v1') || 'null') ||
    { goal: 5, days: {}, stats: {}, recent: [], mistakes: [] };

function day(offset = 0, date = new Date()) {
    const d = new Date(date);
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

function streak(days, now = new Date()) {
    let count = 0;
    let offset = days[day(0, now)] ? 0 : -1;
    while (days[day(offset--, now)]) count++;
    return count;
}

function saveStudy() {
    try {
        localStorage.setItem('study-v1', JSON.stringify(study));
    } catch {
        byId('warning').textContent = 'Storage full. New progress may be lost on reload. Remove old notebook entries to make room.';
    }
}

function adaptive(topic) {
    const recent = study.stats[topic]?.last || [];
    if (recent.length < 3) return 'Medium';
    const rate = recent.filter(Boolean).length / recent.length;
    return rate >= 0.8 ? 'Hard' : rate < 0.5 ? 'Easy' : 'Medium';
}

function pickTopic(section) {
    const weight = t => {
        const s = study.stats[t];
        return s ? (s.right + 1) / (s.total + 2) : 0;
    };
    return [...topics[section]].sort((a, b) => weight(a) - weight(b))[0];
}

function recordAttempt(q, choice) {
    const right = q.letter === choice;
    const date = day();
    study.days[date] = (study.days[date] || 0) + 1;
    const stat = study.stats[q.topic] ||= {right: 0, total: 0, last: []};
    stat.total++;
    if (right) stat.right++;
    stat.last = [...stat.last, right].slice(-5);
    study.recent.unshift({date, topic: q.topic, right});
    study.recent.length = Math.min(study.recent.length, 5);
    let item = study.mistakes.find(m => m.question === q.question);
    if (!right) {
        if (!item) {
            const {question, letter, explanation, section, topic, difficulty} = q;
            item = {question, letter, explanation, section, topic, difficulty};
            study.mistakes.unshift(item);
        }
        Object.assign(item, {choice, date, stage: 0, due: date});
    } else if (item && item.due <= date) {
        item.due = day(intervals[item.stage]);
        item.stage = Math.min(item.stage + 1, intervals.length - 1);
    }
    if (timer) {
        timer.answered++;
        if (right) timer.right++;
    }
    saveStudy();
}

function add(parent, tag, text, action) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (action) el.onclick = action;
    parent.appendChild(el);
    return el;
}

function dueItems() {
    return study.mistakes.filter(m => m.due <= day()).sort((a,b) => a.due.localeCompare(b.due));
}

function drawDashboard() {
    const total = JSON.parse(localStorage.getItem('satScore') || '{"total":0}');
    const today = study.days[day()] || 0;
    const due = dueItems().length;
    const set = (id, value) => { byId(id).textContent = value; };
    set('headline', today >= study.goal ? 'Daily goal reached.' : today ? 'Keep going.' : 'Start with one question.');
    set('recommend', due ? 'Revisit a missed question while it’s fresh.' : 'Practice with a free sample or generate a custom SAT question.');
    set('start', due ? 'Review next mistake →' : 'Practice now →');
    set('today', today + ' / ' + study.goal);
    byId('ring').style.setProperty('--progress', Math.min(100, today / study.goal * 100) + '%');
    byId('goal').value = study.goal;
    set('accuracy', total.total ? Math.round(total.right / total.total * 100) + '%' : '—');
    set('total', total.total + ' attempts');
    const days = streak(study.days);
    set('streak', days + (days === 1 ? ' day' : ' days'));
    set('due', due);
    const stats = Object.entries(study.stats).sort(([,a],[,b]) => a.right/a.total - b.right/b.total);
    set('analytics', stats.length ? '' : 'Answer a question to see your strongest and weakest topics.');
    for (const [topic, stat] of stats) {
        const percent = Math.round(stat.right / stat.total * 100);
        const row = add(byId('analytics'), 'button', topic + ' · ' + stat.right + '/' + stat.total + ' · ' + percent + '%',
            () => chooseTopic(topic));
        row.className = 'topic';
        const bar = add(row, 'progress', percent + '%');
        bar.max = 100;
        bar.value = percent;
        bar.setAttribute('aria-label', topic);
    }
    set('recent', study.recent.length ? '' : 'Your last five attempts will appear here.');
    for (const r of study.recent) {
        const row = add(byId('recent'), 'p', r.topic);
        add(row, 'small', r.date + (r.right ? ' · Correct' : ' · Missed')).className = r.right ? 'good' : 'bad';
    }
    if (byId('notebook').classList.contains('active')) drawNotebook();
}

function drawNotebook() {
    const list = byId('mistakes');
    list.textContent = study.mistakes.length ? '' : 'No missed questions yet. They’ll appear here automatically.';
    for (const m of [...study.mistakes].sort((a,b) => a.due.localeCompare(b.due))) {
        const card = add(list, 'article', '');
        add(card, 'small', m.topic + (m.due <= day() ? ' · Due now' : ' · Next review ' + m.due));
        add(card, 'p', splitChoices(m.question).stem);
        const details = add(card, 'details', '');
        add(details, 'summary', 'Last mistake · ' + m.date);
        add(details, 'p', m.question).className = 'question-text';
        add(details, 'p', 'You chose ' + m.choice + '. Correct answer: ' + m.letter + '. ' + m.explanation);
        add(card, 'button', 'Retry', () => present(m, 'Review'));
        add(card, 'button', 'Remove', () => {
            if (!confirm('Remove this question from your notebook? Your scores will stay.')) return;
            study.mistakes = study.mistakes.filter(x => x !== m);
            saveStudy();
            drawDashboard();
        }).className = 'link-btn';
        renderMath(card);
    }
}

function changeGoal() {
    study.goal = Number(byId('goal').value);
    saveStudy();
    drawDashboard();
}

function chooseTopic(topic) {
    if (!available()) return;
    byId('section-select').value = Object.keys(topics).find(section => topics[section].includes(topic));
    updateTopics();
    byId('topic-select').value = topic;
    byId('difficulty-select').value = 'Adaptive';
    switchTab('sat-practice');
}

function available() {
    if (!timer && !busy) return true;
    switchTab('sat-practice');
    return false;
}

function recommendPractice() {
    const next = dueItems()[0];
    if (next) present(next, 'Review');
    else sample();
}

// Ordered by the four topics in each section. No provider is used for these.
const samples = {
    Math: [
        ['If 3x + 7 = 25, what is x?', ['4','6','8','18'], 'B', 'Subtract 7 to get 3x = 18. Divide both sides by 3.'],
        ['Which expression equals x² − 9 for every x?', ['(x − 3)²','(x + 3)²','(x − 9)(x + 1)','(x − 3)(x + 3)'], 'D', 'The difference of squares factors as (x − 3)(x + 3). The middle terms cancel.'],
        ['A shop reduces a $60 bag by 15%. What is its new price?', ['$9','$45','$51','$54'], 'C', 'The discount is 0.15 × 60 = 9 dollars. Subtract 9 from 60.'],
        ['A right triangle has legs of length 5 and 12. What is the length of its hypotenuse?', ['13','17','25','60'], 'A', 'The Pythagorean theorem gives 5² + 12² = 169. Its positive square root is 13.']
    ],
    'Reading and Writing': [
        ['After a library extended its hours, evening visits doubled while morning visits stayed constant. Which claim is best supported?',
            ['Morning visits fell.','Evening visits increased.','All visitors prefer evenings.','The library hired more staff.'], 'B', 'Only the rise in evening visits is directly supported. No preference or staffing data is given.'],
        ['The editor asked Lia to trim her essay before publication. As used here, what does “trim” most nearly mean?',
            ['Decorate','Translate','Shorten','Praise'], 'C', 'In the context of editing an essay, trimming means cutting unnecessary words.'],
        ['The first design was cheap to build. _____, it required costly repairs. Which transition best fits?',
            ['However','Similarly','For example','Therefore'], 'A', 'Cheap construction contrasts with expensive maintenance. “However” signals this contrast.'],
        ['Which choice completes the sentence in standard English? The collection of rare maps _____ on display today.',
            ['are','were','have been','is'], 'D', 'The singular subject “collection” requires “is.” The phrase “of rare maps” does not change the subject.']
    ]
};

function builtIn(section, topic) {
    const [stem, options, letter, explanation] = samples[section][topics[section].indexOf(topic)];
    const question = [stem, ...options.map((value,i) => 'ABCD'[i] + ') ' + value)].join('\n');
    return {section, topic, question, letter, explanation, difficulty: 'Sample'};
}

function sample() {
    if (!available()) return;
    const section = byId('section-select').value;
    const topic = byId('topic-select').value;
    present(builtIn(section, topic === ANY_TOPIC ? pickTopic(section) : topic), 'Sample');
}

function present(q, mode) {
    if (mode !== 'Timed' && !available()) return;
    switchTab('sat-practice');
    selectedLetter = null;
    currentQuestion = {...q, mode, answered: false};
    byId('sat-status').textContent = mode + ' · ' + q.section + ' · ' + q.topic;
    showQuestion(currentQuestion);
    byId('sat-status').scrollIntoView({block: 'center'});
}

function afterAnswer(box) {
    if (timer) {
        const label = timer.answered === timer.set.length ? 'See results' : 'Next question →';
        add(box, 'button', label, () => {
            if (!timer || timeExpired()) return;
            if (timer.answered === timer.set.length) finishTimer();
            else present(timer.set[timer.answered], 'Timed');
        });
    } else if (currentQuestion.mode === 'Review') {
        const next = dueItems().find(m => m.question !== currentQuestion.question);
        add(box, 'button', next ? 'Next review →' : 'Back to notebook', () =>
            next ? present(next, 'Review') : switchTab('notebook'));
    } else if (currentQuestion.mode === 'Sample') {
        add(box, 'button', 'Next sample →', () => {
            const {section, topic} = currentQuestion;
            const group = topics[section];
            present(builtIn(section, group[(group.indexOf(topic) + 1) % group.length]), 'Sample');
        });
    }
}

function startTimer() {
    if (!available()) return;
    const section = byId('section-select').value;
    const set = topics[section].map(topic => builtIn(section, topic));
    timer = {set, right: 0, answered: 0, end: Date.now() + (section === 'Math' ? 6 : 5) * 60000};
    byId('setup').hidden = true;
    byId('timerBar').hidden = false;
    timer.handle = setInterval(tick, 250);
    present(set[0], 'Timed');
    tick();
}

function timeExpired() {
    if (!timer || Date.now() < timer.end) return false;
    finishTimer();
    return true;
}

function tick() {
    if (!timer || timeExpired()) return;
    const left = Math.ceil((timer.end - Date.now()) / 1000);
    byId('clock').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2,'0') +
        ' left · ' + timer.answered + '/' + timer.set.length + ' answered';
}

function finishTimer() {
    if (!timer) return;
    clearInterval(timer.handle);
    byId('timerBar').hidden = true;
    byId('setup').hidden = false;
    byId('question-display').textContent = '';
    byId('sat-status').textContent = 'Set complete · ' + timer.right + '/' + timer.set.length +
        ' correct · ' + (timer.set.length - timer.answered) + ' unanswered';
    timer = currentQuestion = selectedLetter = null;
    drawDashboard();
}

function searchNotes(value) {
    let hits = 0;
    for (const card of document.querySelectorAll('.card')) {
        card.hidden = !card.textContent.toLowerCase().includes(value.trim().toLowerCase());
        if (!card.hidden) hits++;
    }
    byId('empty').hidden = !!hits;
}

function applyTheme(dark) {
    document.documentElement.classList.toggle('dark', dark);
    byId('theme').textContent = dark ? 'Light mode' : 'Dark mode';
}

function toggleTheme() {
    const dark = !document.documentElement.classList.contains('dark');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
    applyTheme(dark);
}

function initStudy() {
    applyTheme((localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
    drawDashboard();
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { tick(); drawDashboard(); }
    });
    document.addEventListener('keydown', e => {
        if (!byId('sat-practice').classList.contains('active') || !currentQuestion || currentQuestion.answered ||
            e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,select,textarea,summary')) return;
        if (/^[a-d]$/i.test(e.key)) {
            selectAnswer(e.key.toUpperCase());
            byId('check-btn')?.focus();
        } else if (e.key === 'Enter' && selectedLetter && !e.target.closest('button')) {
            e.preventDefault();
            checkAnswer(false);
        }
    });
}
