const UI = {
    id: id => document.getElementById(id),
    page(html) {
        UI.id('app').innerHTML = html;
        window.scrollTo(0, 0);
    },
    button(parent, label, fn, style='quiet') {
        const b = document.createElement('button');
        b.className = style;
        b.textContent = label;
        b.onclick = fn;
        parent.appendChild(b);
        return b;
    },
    confirm(title, message, fn) {
        UI.id('confirmTitle').textContent = title;
        UI.id('message').textContent = message;
        UI.id('cancel').onclick = () => UI.id('confirm').close();
        UI.id('accept').onclick = () => { UI.id('confirm').close(); fn(); };
        UI.id('confirm').showModal();
    },
    time(seconds) {
        return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
    }
};

const Exam = (() => {
    const key = 'sprint-exam-v1';
    const {id, page, button} = UI;
    const names = ['Reading and Writing · 1', 'Reading and Writing · 2', 'Math · 1', 'Math · 2'];
    const lengths = [32,32,35,35];
    let state, interval;
    function save() {
        try { localStorage.setItem(key, JSON.stringify(state)); }
        catch { id('warning').textContent = 'Browser storage full. Stay on this page to keep your answers.'; }
    }
    function open() {
        state = JSON.parse(localStorage.getItem(key) || 'null');
        if (state) return render();
        page(`<section class="banner"><small>FULL PRACTICE TEST</small>
        <h1>Ready for test day?</h1><p>98 questions · 134 minutes of testing · 10-minute break</p>
        <button id="start">Begin first module →</button></section>
        <article><h2>Before you begin</h2>
        <p>Reading and Writing has two 32-minute modules of 27 questions. Math has two 35-minute modules of 22 questions with a basic calculator and formula sheet.</p>
        <p>Check answers and flag questions within each module. Submitting locks the module. Time keeps running if you leave, and your work saves in this browser. Use one tab. Start each new module when ready.</p>
        <p>Both second modules adjust to your first-module accuracy. This original practice set reshuffles on retakes. Your final estimate is unofficial and does not use College Board scaling.</p></article>`);
        id('start').onclick = () => {
            state = {seed: Math.floor(Math.random()*4294967296), modules:[], index:0};
            begin();
        };
    }
    const current = () => state.modules[state.index];
    function count(m) {
        return m.questions.filter((q,i) => Bank.correct(q,m.answers[i])).length;
    }
    function begin() {
        const i = state.index;
        const prev = state.modules[i-1];
        const harder = !!(i % 2 && count(prev) >= prev.questions.length * .67);
        const questions = Bank.moduleQuestions(i,harder,state.seed);
        state.modules.push({questions, answers:questions.map(()=>''), flags:[], harder});
        state.position = 0;
        state.phase = 'active';
        state.end = Date.now() + lengths[i]*60000;
        save();
        render();
    }
    function finish() {
        if (state.phase !== 'active') return;
        id('confirm').close();
        state.index++;
        state.phase = ['','ready','break','ready','done'][state.index];
        if (state.phase === 'break') state.end = Date.now() + 600000;
        save();
        render();
    }
    function tick() {
        const left = Math.ceil((state.end - Date.now()) / 1000);
        if (left <= 0) {
            if (state.phase === 'active') finish();
            else if (state.phase === 'break') {state.phase = 'ready'; save(); render();}
            return false;
        }
        id('clock').textContent = UI.time(left);
        id('clock').classList.toggle('urgent', left <= 120);
        return true;
    }
    function render() {
        clearInterval(interval);
        if (state.phase === 'done') return report();
        if (state.phase !== 'active') {
            const rest = state.phase === 'break';
            page(`<article><small>MODULE SUBMITTED</small><h1>${rest?'Take a break':'Next module'}</h1>
            ${rest?'<strong id="clock"></strong><p>You may skip the break. Math starts when you press Begin.</p>':''}
            <p>${names[state.index]} · ${lengths[state.index]} minutes</p><button id="begin">Begin module →</button></article>`);
            id('begin').onclick = begin;
            if (rest && tick()) interval = setInterval(tick,500);
            return;
        }
        page(`<div class="row"><h2>${names[state.index]}</h2><strong id="clock" role="timer"></strong></div>
        <div id="tools"></div><article>
        <div class="row"><strong id="number"></strong><button id="mark" class="quiet"></button></div>
        <p id="prompt" class="question-text"></p><div id="options"></div>
        <div class="row"><button class="quiet" id="prev">← Back</button><button class="link-btn" id="clear">Clear answer</button><button id="next">Next →</button></div>
        </article><div id="map"></div><small>Filled = answered · Gold line = flagged</small>
        <div class="row"><p id="remaining"></p><button id="submit">Submit module</button></div>
        <button id="restart" class="link-btn">Discard test</button>`);
        if (!tick()) return;
        interval = setInterval(tick,500);
        if (state.index >= 2) calculator();
        id('restart').onclick = reset;
        id('submit').onclick = () => UI.confirm('Lock this module?',id('remaining').textContent +
            '. You cannot return to these questions. Unanswered questions receive no credit.',finish);
        show(state.position);
    }
    function map() {
        const m = current();
        id('map').replaceChildren();
        m.questions.forEach((q,i) => {
            const b = button(id('map'), String(i+1), () => show(i), m.answers[i].trim() ? '' : 'quiet');
            b.classList.toggle('here',state.position===i);
            b.classList.toggle('flag',!!m.flags[i]);
            b.setAttribute('aria-label','Question '+(i+1)+(m.flags[i]?', flagged':'')+(m.answers[i].trim()?', answered':''));
        });
        id('remaining').textContent = m.answers.filter(a=>!a.trim()).length + ' unanswered · ' + m.flags.filter(Boolean).length + ' flagged';
    }
    function show(i) {
        if (!tick()) return;
        const m = current(), q = m.questions[i];
        state.position = i;
        save();
        id('number').textContent = 'Question '+(i+1)+' of '+m.questions.length;
        id('mark').textContent = m.flags[i] ? '★ Flagged' : '☆ Flag for review';
        id('mark').onclick = () => { m.flags[i] = !m.flags[i]; show(i); };
        id('prompt').textContent = q.prompt;
        const opts = id('options');
        opts.replaceChildren();
        function answer(value) {
            if (!tick()) return;
            m.answers[i] = value;
            save();
            map();
            [...opts.querySelectorAll('button')].forEach((b,j) => {
                b.classList.toggle('selected',q.choices[j]===value);
                b.setAttribute('aria-pressed',String(q.choices[j]===value));
            });
        }
        if (q.choices) {
            q.choices.forEach((choice,j) => {
                const b = button(opts,'ABCD'[j]+'.  '+choice,()=>answer(choice),'answer-option');
                b.classList.toggle('selected',choice===m.answers[i]);
                b.setAttribute('aria-pressed',String(choice===m.answers[i]));
            });
        } else {
            const input = document.createElement('input');
            input.placeholder = 'Number or fraction, e.g. −3 or 5/2';
            input.setAttribute('aria-label','Numeric response');
            input.maxLength = 20;
            input.value = m.answers[i];
            input.oninput = () => answer(input.value);
            opts.appendChild(input);
        }
        id('clear').onclick = () => {m.answers[i]=''; show(i);};
        id('prev').disabled = i===0;
        id('prev').onclick = () => show(i-1);
        const last = i === m.questions.length-1;
        id('next').textContent = last ? 'Review module' : 'Next →';
        id('next').onclick = () => last ? id('map').scrollIntoView({block:'center'}) : show(i+1);
        map();
        window.scrollTo(0,0);
    }
    function calculator() {
        id('tools').innerHTML = `<details><summary>Calculator</summary><output id="screen">0</output><div id="calc"></div></details>
        <details><summary>Math reference</summary><article>
        Circle: A = πr², C = 2πr · Rectangle: A = lw · Triangle: A = bh/2<br>
        Right triangle: a² + b² = c² · Special sides: 1 : 1 : √2 and 1 : √3 : 2<br>
        Cylinder: πr²h · Cone: πr²h/3 · Sphere: 4πr³/3 · Pyramid: Bh/3<br>
        Full circle: 360° = 2π radians · Triangle angle sum: 180°</article></details>`;
        let x='0', saved=0, op='', fresh=true;
        const ops={'+':(a,b)=>a+b,'−':(a,b)=>a-b,'×':(a,b)=>a*b,'÷':(a,b)=>a/b};
        for (const k of '7 8 9 ÷ 4 5 6 × 1 2 3 − 0 . = + C ± √ π'.split(' ')) {
            button(id('calc'),k,()=>{
                if (k==='C') {x='0'; op=''; fresh=true;}
                else if (/[0-9.]/.test(k)) {
                    if (fresh) x='0';
                    if (k==='.' && !x.includes('.')) x+='.';
                    if (k!=='.') x=(x==='0'?'':x)+k;
                    fresh=false;
                } else if (['±','√','π'].includes(k)) {
                    x=String(k==='±'?-Number(x):k==='√'?Math.sqrt(Number(x)):Math.PI);
                    fresh=false;
                } else {
                    if (op && !fresh) x=String(ops[op](saved,Number(x)));
                    saved=Number(x); op=k==='='?'':k; fresh=true;
                }
                if (!Number.isFinite(Number(x))) {x='Error';op='';fresh=true;}
                id('screen').textContent=x;
            });
        }
    }
    function reset() {
        UI.confirm('Start over?', 'This permanently clears the current test and its results on this device.',()=>{
            clearInterval(interval);
            localStorage.removeItem(key);
            open();
        });
    }
    function report() {
        const scores = state.modules.map(count);
        const rw=scores[0]+scores[1], math=scores[2]+scores[3];
        const scale=(n,total)=>200+10*Math.round(60*n/total);
        const a=scale(rw,54), b=scale(math,44);
        page(`<section class="banner"><small>UNOFFICIAL PRACTICE ESTIMATE</small>
        <h1>${a+b} / 1600</h1><p>${rw+math} of 98 correct · Reading and Writing ${a} (${rw}/54) · Math ${b} (${math}/44)</p>
        <p>Each section uses 200 + 600 × accuracy, rounded to 10. All items count equally. This is not a calibrated SAT score or a prediction.</p></section>
        <h2>Review your answers</h2><label><input type="checkbox" id="missed"> Missed and skipped only</label>
        <div id="report"></div><button id="reset">New test</button>`);
        state.modules.forEach((m,i)=>{
            const group=document.createElement('details');
            const label=document.createElement('summary');
            label.textContent=names[i]+' · '+scores[i]+'/'+m.questions.length+(i%2?(m.harder?' · Challenge':' · Standard'):'');
            group.append(label);
            m.questions.forEach((q,j)=>{
                const item=document.createElement('article'), right=Bank.correct(q,m.answers[j]);
                item.className=right?'right':'wrong';
                for (const line of [String(j+1)+'. '+q.topic+' · '+(right?'Correct':'Missed'),q.prompt,
                    'Your answer: '+(m.answers[j].trim()||'Skipped'),'Answer: '+q.key,q.why]) {
                    const p=document.createElement('p');
                    p.textContent=line;
                    item.append(p);
                }
                group.append(item);
            });
            id('report').append(group);
        });
        id('missed').onchange=()=>document.querySelectorAll('.right').forEach(el=>el.hidden=id('missed').checked);
        id('reset').onclick=reset;
    }
    return {open};
})();
