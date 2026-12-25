const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = ["study.js","practice.js"].map(file => require("node:fs").readFileSync(__dirname + "/../" + file, "utf8")).join("\n");
new vm.Script(source);
const valid = 'QUESTION: Two plus two?\nA) 1\nB) 2\nC) 3\nD) 4\ncontinued\nANSWER: D\nEXPLANATION: Two pairs make four.';
function setup() {
    const storage = () => {
        const data = new Map();
        return {getItem: k => data.get(k), setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k)};
    };
    const nodes = {};
    const el = id => nodes[id] ||= {value: '', style: {}, dataset: {}, appendChild() {}};
    const ctx = vm.createContext({window: {}, sessionStorage: storage(), localStorage: storage(), TextDecoder,
        document: {getElementById: el, createElement: el, querySelector: el, querySelectorAll: () => []}});
    vm.runInContext(source.split('(function init()')[0], ctx);
    ctx.listModels = async () => [];
    el('provider-select').value = 'groq';
    el('key-input').value = 'gsk_fake_test_value_12345';
    return {ctx, el};
}

test('question format and multiline choices', () => {
    const {ctx} = setup();
    assert.equal(ctx.splitChoices(ctx.validateQuestion(valid).question).choices.D, '4 continued');
    for (const bad of [valid.split('ANSWER')[0], valid.replace('D)', 'A)'), valid.replace('B) 2','B)'),
        valid.replace(': D', ': D or A'), valid.replace('B) 2','B) 1'), valid.split('EXPLANATION')[0]]) {
        assert.throws(() => ctx.validateQuestion(bad));
    }
});

test('session default, opt-in, migration and removal', async () => {
    const {ctx:c, el} = setup();
    await c.saveKey();
    assert.equal(c.getSettings().store, c.sessionStorage);
    assert.ok(!c.localStorage.getItem('satKey'));
    el('remember-key').checked = true;
    el('key-input').value = c.getSettings().key;
    await c.saveKey();
    c.migrateKey();
    assert.equal(c.getSettings().store, c.localStorage);
    c.localStorage.removeItem('satRemember');
    c.migrateKey();
    assert.equal(c.getSettings().store, c.sessionStorage);
    assert.ok(!c.localStorage.getItem('satKey'));
    c.forgetKey();
    assert.equal(c.getSettings(), null);
});

test('forget during validation cancels pending save', async () => {
    const {ctx:c} = setup();
    const pending = c.saveKey();
    c.forgetKey();
    await pending;
    assert.equal(c.getSettings(), null);
});

test('math disagreement and incomplete results never enter history or score', async () => {
    const {ctx:c, el} = setup();
    await c.saveKey();
    el('section-select').value = 'Math';
    const replies = ['', valid, 'FINAL: A', valid, 'FINAL: D'];
    c.askAI = async () => replies.shift();
    for (let i = 0; i < 2; i++) {
        await c.generateQuestion();
        c.checkAnswer(false);
        assert.ok(!c.localStorage.getItem('satHistory'));
        assert.ok(!c.localStorage.getItem('satScore'));
    }
    await c.generateQuestion();
    assert.match(el('sat-status').textContent, /Done/);
    vm.runInContext("selectedLetter = 'D'", c);
    c.checkAnswer(false);
    c.checkAnswer(false);
    assert.deepEqual(JSON.parse(c.localStorage.getItem('satScore')), {right:1, total:1});
});

test('interrupted streams and token limits', async () => {
    const {ctx:c} = setup();
    const stream = data => new Response(data, {headers: {'Content-Type':'text/event-stream'}});
    await assert.rejects(c.readStream(stream('data: {"choices":[]}\n'), () => {}));
    await assert.rejects(c.readStream(stream('data: {"choices":[{"finish_reason":"length"}]}\n'), () => {}));
});

test('all eight sample questions have valid choices and answers', () => {
    const {ctx:c} = setup();
    const topics = vm.runInContext('topics', c);
    for (const [section, names] of Object.entries(topics)) {
        for (const topic of names) {
            const q = c.builtIn(section, topic);
            const parsed = c.validateQuestion(q.question + '\nANSWER: ' + q.letter + '\nEXPLANATION: ' + q.explanation);
            assert.equal(parsed.letter, q.letter);
        }
    }
});

test('streak uses local days across year boundaries and allows today to be unfinished', () => {
    const {ctx:c} = setup();
    const days = {'2026-12-30':2, '2026-12-31':3};
    assert.equal(c.streak(days, new Date(2027,0,1)), 2);
    assert.equal(c.streak(days, new Date(2027,0,2)), 0);
    days['2027-01-01'] = 1;
    assert.equal(c.streak(days, new Date(2027,0,1)), 3);
});

test('notebook deduplicates misses, schedules reviews and resets after a lapse', () => {
    const {ctx:c} = setup();
    const q = c.builtIn('Math','Algebra');
    c.recordAttempt(q,'A');
    c.recordAttempt(q,'C');
    assert.equal(c.dueItems().length,1);
    const entry = c.dueItems()[0];
    assert.equal(entry.choice,'C');
    c.recordAttempt(q,'B');
    assert.equal(entry.due,c.day(1));
    c.recordAttempt(q,'B');
    assert.equal(entry.stage,1);
    entry.due = c.day();
    c.recordAttempt(q,'B');
    assert.equal(entry.due,c.day(3));
    c.recordAttempt(q,'A');
    assert.equal(entry.stage,0);
    assert.equal(c.dueItems().length,1);
    const saved = JSON.parse(c.localStorage.getItem('study-v1'));
    assert.equal(saved.days[c.day()],6);
    assert.equal(saved.stats.Algebra.right,3);
    assert.equal(saved.recent.length,5);
});

test('adaptive levels use the latest five attempts per topic', () => {
    const {ctx:c} = setup();
    const q = c.builtIn('Math','Algebra');
    assert.equal(c.adaptive('Algebra'),'Medium');
    for (let i=0;i<3;i++) c.recordAttempt(q,'C');
    assert.equal(c.adaptive('Algebra'),'Easy');
    for (let i=0;i<5;i++) c.recordAttempt(q,'B');
    assert.equal(c.adaptive('Algebra'),'Hard');
    assert.equal(c.adaptive('Advanced Math'),'Medium');
    assert.notEqual(c.pickTopic('Math'),'Algebra');
});

test('late answers cannot be scored even before the next timer tick', () => {
    const {ctx:c,el} = setup();
    c.clearInterval = () => {};
    c.drawDashboard = () => {};
    vm.runInContext("timer={end:0,set:[1,2,3,4],right:1,answered:2};currentQuestion={letter:'A'};selectedLetter='A'", c);
    c.checkAnswer(false);
    assert.match(el('sat-status').textContent,/1\/4 correct · 2 unanswered/);
    assert.ok(!c.localStorage.getItem('satScore'));
});

function feedbackForm() {
    const fields = {};
    const get = id => fields[id] ||= {value: '', setCustomValidity(message) { this.error = message; }};
    const form = get('feedback-form');
    form.elements = {namedItem: get};
    form.reportValidity = () => !get('feedback-title').error && !get('feedback-body').error;
    get('feedback').addEventListener = () => {};
    get('feedback').showModal = () => {};
    get('feedback-type').value = 'Bug report';
    const document = {getElementById: get, querySelector: () => ({textContent: 'SAT practice'})};
    vm.runInNewContext(require('node:fs').readFileSync(__dirname + '/../feedback.js', 'utf8'), {document});
    get('feedback-open').onclick();
    return {get, form};
}

test('feedback rejects whitespace and formats both public issue types', () => {
    const {get, form} = feedbackForm();
    let prevented = false;
    const event = {preventDefault() { prevented = true; }};
    get('feedback-title').value = '   ';
    get('feedback-body').value = '  First line\nSecond line  ';
    form.onsubmit(event);
    assert.ok(prevented);
    get('feedback-title').value = ' Math & graphs? ';
    for (const kind of ['Bug report','Suggestion']) {
        prevented = false;
        get('feedback-type').value = kind;
        form.oninput();
        form.onsubmit(event);
        assert.equal(prevented,false);
        assert.equal(get('title').value, '[' + kind + '] Math & graphs?');
        assert.equal(get('body').value, 'Area: SAT practice\n\nFirst line\nSecond line');
    }
});

test('feedback provides manual instructions when clipboard access fails', async () => {
    const {get} = feedbackForm();
    get('feedback-title').value = 'New topic';
    get('feedback-body').value = 'Please add graphs.';
    await get('feedback-copy').onclick();
    assert.match(get('feedback-status').textContent, /copy .* manually/);
});
