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

function feedbackDialog() {
    const read = name => require('node:fs').readFileSync(__dirname + '/../' + name, 'utf8');
    const html = read('index.html');
    const href = html.match(/id="feedback-link"[^>]*href="([^"]+)"/)[1];
    assert.match(href, /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/);
    assert.doesNotMatch(html, /<iframe[^>]*\ssrc=/);
    const fields = {
        feedback: {
            showModal() { this.open = true; },
            close() { this.open = false; },
            addEventListener() {}
        },
        'feedback-frame': {hasAttribute(name) { return name in this; }},
        'feedback-link': {href},
        'feedback-open': {},
        'feedback-close': {}
    };
    vm.runInNewContext(read('feedback.js'), {URL, document: {getElementById: id => fields[id]}});
    return fields;
}

test('feedback opens the same public responder form as the fallback, only on demand', () => {
    const fields = feedbackDialog();
    const frame = fields['feedback-frame'];
    assert.equal(frame.src, undefined);
    fields['feedback-open'].onclick();
    assert.equal(fields.feedback.open, true);
    assert.equal(frame.src, fields['feedback-link'].href + '?embedded=true');
});

test('reopening feedback does not reload the embedded form', () => {
    const fields = feedbackDialog();
    fields['feedback-open'].onclick();
    fields['feedback-close'].onclick();
    assert.equal(fields.feedback.open, false);
    // Any assignment to src, even the same URL, reloads the frame.
    Object.defineProperty(fields["feedback-frame"], "src", {set() { assert.fail("frame reloaded"); }});
    fields['feedback-open'].onclick();
    assert.equal(fields.feedback.open, true);
});

const bank = require('../questions.js');

test('both test routes yield 98 distinct, scorable questions with ten typed answers', () => {
    for (const hard of [false,true]) {
        for (let seed = 0; seed < 100; seed++) {
            const modules = [0,1,2,3].map(i => bank.moduleQuestions(i,hard,seed));
            assert.deepEqual(modules.map(m=>m.length),[27,27,22,22]);
            assert.deepEqual(modules.map(m=>m.filter(q=>!q.choices).length),[0,0,5,5]);
            const questions = modules.flat();
            assert.equal(new Set(questions.map(q=>q.prompt)).size,98);
            for (const q of questions) {
                assert.ok(q.why && q.topic && q.prompt);
                assert.ok(bank.correct(q,q.key), q.prompt);
                assert.ok(!bank.correct(q,''));
                if (q.choices) {
                    assert.equal(new Set(q.choices).size,4,q.prompt);
                    assert.equal(q.choices.filter(x=>bank.correct(q,x)).length,1);
                }
            }
        }
    }
});

test('typed answers accept equivalent numbers and reject malformed responses', () => {
    const q = {key:'-2',choices:null};
    for (const answer of ['-2','−2.0','-6/3']) assert.ok(bank.correct(q,answer));
    for (const answer of ['','-2/0','2','-2+0','-2x']) assert.ok(!bank.correct(q,answer));
});

test('matched players get identical choices and the second module can change routes', () => {
    for (const i of [1,3]) {
        const standard = bank.moduleQuestions(i,false,12345);
        assert.deepEqual(standard,bank.moduleQuestions(i,false,12345));
        const hard = bank.moduleQuestions(i,true,12345);
        assert.notDeepEqual(standard.map(q=>q.prompt),hard.map(q=>q.prompt));
    }
});
