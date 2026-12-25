const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(__dirname + '/../index.html', 'utf8');
const source = html.split('<script>')[1].split('</script>')[0];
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
