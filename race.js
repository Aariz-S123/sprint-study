// Sprint Circuit. Only anonymous pairing and progress signals cross the relay.
const Race = (() => {
    const {page,id,button} = UI;
    const target = 5;
    let game = null;
    const car = color => `<svg aria-hidden="true" class="car" viewBox="0 0 60 40">
    <path fill="#07101c" d="M10 1h12v38H10zM41 2h11v36H41z"/>
    <path fill="${color}" d="M4 7h31l17 4 6 5v8l-6 5-17 4H4z"/>
    <path fill="#234055" d="M17 11h17l8 5v8l-8 5H17l4-9z"/>
    <path stroke="white" stroke-width="3" d="M44 20h13M4 20h12M52 12l4 4M52 28l4-4"/>
    <path fill="${color}" d="M2 3h5v34H2z"/></svg>`;

    function close() {
        const g=game;
        game=null;
        if (!g) return;
        clearInterval(g.tick);
        if (g.client) g.client.end(true);
    }
    function menu() {
        close();
        page(`<div class="banner"><small>SPRINT CIRCUIT</small><h1>First to five.</h1>
        <p>Every correct answer moves your car forward. Miss one and wait three seconds. After two minutes, the higher score wins.</p></div>
        <article><h2>Choose your race</h2>
        <label for="course">Course</label><select id="course">
        <option value="both">Both sections</option><option value="math">Math</option>
        <option value="reading">Reading and Writing</option></select>
        <label for="pace">Bot speed</label><select id="pace"><option value="17">Cruise</option>
        <option value="11" selected>Sport</option><option value="6">Turbo</option></select>
        <button id="bot">Race a bot →</button><hr>
        <h2>Race another student · Beta</h2>
        <p>Match with a stranger on the same course. No account, names or chat. The public EMQX test relay receives your connection, random match IDs, course, timing and progress. Anyone can observe or spoof these signals. No answers or keys are sent. Use for casual play only.</p>
        <button class="quiet" id="online">Find online opponent</button></article>`);
        id('bot').onclick=()=>start(false);
        id('online').onclick=()=>start(true);
    }

    function start(online) {
        const g=game={online,course:id('course').value,pace:Number(id('pace').value),
            me:crypto.getRandomValues(new Uint32Array(3)).join('-'), points:0, rival:0,
            i:0, history:[], wait:Date.now(), next:0, lastSent:0, lastSeen:0};
        if (online) {
            page(`<article><h2>Finding an opponent…</h2><p id="waiting" role="status">Connecting to the relay.</p>
            <button id="cancelRace">Cancel</button></article>`);
            id('cancelRace').onclick=menu;
            connect(g);
        } else launch(g,Math.floor(Math.random()*4294967296),Date.now()+3000);
        g.tick=setInterval(()=>update(g),100);
    }

    function track(label,color) {
        return `<div class="row"><strong>${label}</strong><strong>0 / 5</strong></div><div class="road">${car(color)}</div>`;
    }
    function launch(g,seed,startTime) {
        if (g.start || game!==g) return;
        g.start=startTime;
        g.lastSeen=Date.now();
        g.botAt=g.start+g.pace*1000;
        const rng=Bank.random(seed);
        const pool=i=>Bank.shuffle([i,i+1].flatMap(j=>Bank.moduleQuestions(j,false,seed))
            .filter(q=>q.choices),rng);
        const words=pool(0), math=pool(2);
        g.deck=g.course==='math'?math:g.course==='reading'?words:
            math.flatMap((q,i)=>[q,words[i]]);
        page(`<div class="row"><h2>Sprint Circuit</h2><strong id="clock" role="timer"></strong>
        <button class="quiet" id="leave">Leave</button></div>
        <div id="track">${track('You','#cafa73')}${track(g.online?'Opponent':'Bot','#ffaf67')}</div>
        <article><strong id="raceNote" role="status">Get ready…</strong><div id="raceQuestion"></div></article>`);
        id('leave').onclick=()=>{ send(g,'leave'); menu(); };
        update(g);
    }

    function move(g) {
        const cars=document.querySelectorAll('.car');
        const counters=document.querySelectorAll('#track .row strong:last-child');
        [g.points,g.rival].forEach((n,i)=>{
            cars[i].style.left=n/target*100+'%';
            counters[i].textContent=n+' / '+target;
        });
    }
    function question(g) {
        const q=g.deck[g.i%g.deck.length];
        const box=id('raceQuestion');
        box.replaceChildren();
        id('raceNote').textContent=q.topic;
        const stem=document.createElement('p');
        stem.className='question-text';
        stem.textContent=q.prompt;
        box.append(stem);
        q.choices.forEach((answer,i)=>button(box,'ABCD'[i]+'.  '+answer,()=>{
            const now=Date.now();
            if (game!==g || g.done || now<g.next || now>=g.start+120000 || g.finished) return;
            const right=answer===q.key;
            g.history.push({q,answer});
            g.i++;
            if (right) g.points++;
            g.next=now+(right?600:3000);
            g.showing=false;
            box.replaceChildren();
            id('raceNote').textContent=right?'Correct! +1':'Missed · '+q.key+' was correct. 3-second penalty.';
            move(g);
            if (g.points===target) g.finished=now-g.start;
            send(g,'score');
            update(g);
        },'answer-option'));
        g.showing=true;
    }
    function update(g) {
        if (game!==g) return;
        const now=Date.now();
        if (!g.start) {
            if (now-g.wait>45000) return stop(g,'No match found. Try again or choose a bot.');
            if (!g.ready || now-g.lastSent<1000) return;
            if (g.peer && now-g.offerTime>6000) g.peer=null;
            send(g,g.peer?(g.me<g.peer?'offer':'accept'):'seek');
            return;
        }
        const elapsed=now-g.start;
        if (g.online) {
            if (now-g.lastSeen>12000) return stop(g,'Opponent disconnected. Race cancelled.');
            if (now-g.lastSent>1200) send(g,'score');
        }
        if (elapsed<0) {
            id('clock').textContent='Start in '+Math.ceil(-elapsed/1000);
            return;
        }
        if (!g.online) {
            g.rival=Math.min(target,Math.floor(elapsed/(1000*g.pace)));
            if (g.rival===target) g.theirFinish=g.pace*1000*target;
            move(g);
        }
        const remaining=120000-elapsed;
        if (g.finished || g.theirFinish || remaining<=0) {
            if (!g.done) {
                g.done=now;
                id('raceQuestion').replaceChildren();
                id('raceNote').textContent='Checking finish times…';
                if (g.online) send(g,'score');
            }
            if (g.online && now-g.done<1500) return;
            const gap=g.points===target && g.rival===target ? g.theirFinish-g.finished : g.points-g.rival;
            return stop(g,gap===0?'Dead heat':gap>0?'You won!':'Opponent won');
        }
        id('clock').textContent=UI.time(Math.ceil(remaining/1000));
        if (!g.showing && now>=g.next) question(g);
    }
    function stop(g,title) {
        if (game!==g) return;
        close();
        page(`<div class="banner"><small>SPRINT CIRCUIT</small><h1></h1>
        <p id="finish"></p><button id="again">Choose another race</button></div><section id="recap"></section>`);
        document.querySelector('h1').textContent=title;
        id('finish').textContent=g.start?'You '+g.points+' · '+(g.online?'Opponent ':'Bot ')+g.rival+
            ' · '+g.history.length+' attempts':'No race started.';
        id('again').onclick=menu;
        for (const {q,answer} of g.history) {
            const d=document.createElement('details');
            const s=document.createElement('summary');
            s.textContent=(q.key===answer?'Correct':'Missed')+' · '+q.prompt;
            d.append(s,document.createTextNode('You chose '+answer+'. Answer: '+q.key+'. '+q.why));
            id('recap').append(d);
        }
    }

    // Public, non-retained MQTT signals. A lower ID offers and a higher ID accepts.
    function send(g,type) {
        if (!g.client?.connected || !g.ready) return;
        g.lastSent=Date.now();
        const message={from:g.me,to:type==='seek'?null:g.peer,type};
        if (type==='go') Object.assign(message,{seed:g.seed,start:g.start});
        if (type==='score') Object.assign(message,{points:g.points,finish:g.finished||0});
        g.client.publish(g.channel,JSON.stringify(message));
    }
    function receive(g,bytes) {
        if (game!==g || bytes.length>350) return;
        let m;
        try {m=JSON.parse(bytes.toString());} catch {return;}
        if (!m || typeof m.from!=='string' || !/^\d{1,10}-\d{1,10}-\d{1,10}$/.test(m.from) || m.from===g.me) return;
        const now=Date.now();
        if (!g.peer && !g.start) {
            const propose=m.type==='seek' && g.me<m.from;
            const accept=m.type==='offer' && m.to===g.me && g.me>m.from;
            if (!propose && !accept) return;
            g.peer=m.from;
            g.offerTime=now;
            send(g,propose?'offer':'accept');
            return;
        }
        if (m.from!==g.peer || m.to!==g.me) return;
        if (m.type==='accept' && g.me<g.peer) {
            if (!g.start) {
                g.seed=crypto.getRandomValues(new Uint32Array(1))[0];
                launch(g,g.seed,now+4500);
            }
            send(g,'go');
        }
        if (m.type==='go' && !g.start && g.me>g.peer && Number.isInteger(m.seed) &&
            Number.isSafeInteger(m.start) && Math.abs(m.start-now)<10000) launch(g,m.seed,m.start);
        if (!g.start) return;
        if (m.type==='leave' && !g.done) return stop(g,'Opponent left the race.');
        if (m.type!=='score' || !Number.isInteger(m.points) || m.points<g.rival || m.points>target) return;
        if (m.points===target) {
            if (!Number.isInteger(m.finish) || m.finish<=0 || m.finish>120000 || m.finish>now-g.start+2000) return;
            g.theirFinish=m.finish;
        }
        g.lastSeen=now;
        g.rival=m.points;
        move(g);
        update(g);
    }
    function connect(g) {
        const fail=()=>stop(g,'Online relay unavailable. Retry or race a bot.');
        function join() {
            if (game!==g) return;
            g.channel='sprint-study/aariz-s123/circuit/v1/'+g.course;
            const c=g.client=window.mqtt.connect('wss://broker.emqx.io:8084/mqtt',{
                reconnectPeriod:0,connectTimeout:10000,clean:true,clientId:'ss'+g.me.replaceAll('-','').slice(0,20)
            });
            c.on('error',fail);
            c.on('close',fail);
            c.on('message',(topic,bytes,packet)=>{
                if (topic===g.channel && !packet.retain) receive(g,bytes);
            });
            c.on('connect',()=>c.subscribe(g.channel,(error,granted)=>{
                if (game!==g) return;
                if (error || granted?.[0]?.qos===128) return fail();
                g.ready=true;
                id('waiting').textContent='Waiting for another player on this course. Search ends after 45 seconds.';
                send(g,'seek');
            }));
        }
        if (window.mqtt) return join();
        const script=document.createElement('script');
        script.src='https://cdn.jsdelivr.net/npm/mqtt@5.10.4/dist/mqtt.min.js';
        script.integrity='sha384-Bi12oAdYr14AFkifhhBlMiJVpDvueq9uEXPV1B+vtGzvngGIdSIi/k4kDG+YDnyY';
        script.crossOrigin='anonymous';
        script.onload=join;
        script.onerror=fail;
        document.head.append(script);
    }
    return {menu};
})();
