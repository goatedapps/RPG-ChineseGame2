import { art, winchRig } from './story.js?v=winch-crank';
import { mountCratePuzzle } from './crates.js';

function element(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function key(text, activate, cls = 'rescue-key') {
  const control = element('button', cls, text);
  control.type = 'button';
  control.onclick = activate;
  return control;
}

export function rescueActivity(task, play, complete, progress) {
  const root = element('article', 'rescue-activity');
  const heading = element('h2', '', task.title);
  heading.id = 'panel-title';
  heading.tabIndex = -1;
  const hint = element('p', 'rescue-activity-prompt');
  const visual = element('div', 'rescue-activity-stage');
  const readout = element('p', 'rescue-activity-status');
  readout.setAttribute('role', 'status');
  root.append(heading, hint, visual, readout);
  let dispose = () => {};

  if (task.id === 'crew') {
    hint.textContent = '把三张姓名牌交给管钥匙、带工具和打信号的人。';
    const names = ['李小雨', '吴大山', '陈小树'];
    const jobs = ['钥匙', '工具', '信号'];
    const list = element('div', 'rescue-choice-grid');
    const roster = element('div', 'rescue-roster');
    let active;
    let matches = 0;
    const chips = names.map((name) => key(name, () => {
      active = name;
      for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.textContent === name));
      readout.textContent = '已拿起「' + name + '」的牌子。';
    }));
    const roles = jobs.map((job, index) => key(job, () => {
      if (!active) { readout.textContent = '先拿一张姓名牌。'; return; }
      const expected = ['陈小树','李小雨','吴大山'][index];
      if (active !== expected) { play('wrong'); readout.textContent = '再看看名单。'; return; }
      const chip = chips.find((item) => item.textContent === active);
      chip.disabled = true;
      chip.setAttribute('aria-pressed', 'false');
      roles[index].textContent = job + ' · ' + active;
      roles[index].disabled = true;
      active = undefined;
      play('ding');
      if (++matches === jobs.length) complete();
      else readout.textContent = '配对了！再找下一位。';
    }));
    const note = element('details', 'market-review');
    note.append(element('summary', '', '回看名单'), element('p', '', task.clue));
    list.append(...chips);
    roster.append(...roles);
    visual.append(list, roster, note);
  } else if (task.id === 'rope') {
    root.classList.add('workshop-puzzle');
    hint.textContent = '把画着胖熊的两个箱子拖到右边。';
    dispose = mountCratePuzzle(visual, readout, play, complete);
  } else if (task.id === 'tower') {
    hint.textContent = '转动望远镜的黄铜旋钮，对准水上的剧场。';
    const view = element('div', 'telescope-view');
    view.style.backgroundImage = 'url(' + art('cover') + ')';
    const dial = key('转动调焦旋钮', () => adjust(1), 'rescue-key brass-wheel');
    dial.setAttribute('aria-label', '转动调焦旋钮');
    let focus = 0;
    function adjust(amount) {
      focus = Math.min(4, Math.max(0, focus + amount));
      view.style.setProperty('--lens-blur', (4 - focus) * 2 + 'px');
      dial.style.setProperty('--turn', focus * 44 + 'deg');
      play('lever');
      if (focus !== 4 || dial.disabled) return;
      dial.disabled = true;
      play('ding');
      const reveal = key('看清了！', () => complete());
      visual.append(reveal);
      reveal.focus();
    }
    dial.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      adjust(event.key === 'ArrowRight' ? 1 : -1);
    });
    visual.append(view, dial);
  } else if (task.id === 'flag') {
    hint.textContent = '红旗指向哪边？把绳子送到那边。';
    const stage = element('div', 'rescue-throw');
    const img = element('img', 'rescue-boat');
    img.src = art('barge');
    img.alt = '水上剧场';
    const pennant = element('img', 'rescue-pennant');
    pennant.src = art('flag');
    pennant.alt = '红旗指向舞台左边';
    stage.append(img, pennant);
    const hatches = element('div', 'rescue-choice-grid');
    ['舞台左边', '舞台中间', '舞台右边'].forEach((text, i) => hatches.append(key(text, () => {
      if (i) { play('wrong'); readout.textContent = '看红旗指向哪边。'; return; }
      play('relay');
      complete();
    })));
    visual.append(stage, hatches);
  } else {
    hint.textContent = '先退到线后。等发条虎用力时转动绞盘。';
    const winch = element('div', 'rescue-winch');
    winch.style.setProperty('--winch-axle-x', winchRig.axleX * 100 + '%');
    winch.style.setProperty('--winch-axle-y', winchRig.axleY * 100 + '%');
    winch.style.setProperty('--winch-diameter', winchRig.diameter * 100 + '%');
    winch.style.setProperty('--winch-projection', winchRig.projection);
    const image = element('img', 'rescue-winch-image');
    image.src = art('winch-frame');
    image.alt = '';
    const crank = element('img', 'rescue-winch-crank');
    crank.src = art('winch-crank');
    crank.alt = '';
    const position = key('往后退两步', () => {
      position.hidden = true;
      wheel.disabled = false;
      wheel.focus();
      readout.textContent = '绞盘亮起时，转动它。';
      started = performance.now();
      frame = requestAnimationFrame(tick);
    });
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const travel = { strokes: 0 };
    let started;
    let frame;
    let tween;
    let pulling = false;
    let strokes = 0;
    function showCrank() {
      crank.style.transform = 'rotate(' + travel.strokes * winchRig.turnsPerStroke + 'turn)';
      progress(travel.strokes / winchRig.strokes);
    }
    function finishStroke() {
      pulling = false;
      tween = undefined;
      wheel.removeAttribute('aria-busy');
      started = performance.now();
      readout.textContent = '剧场正在向河湾靠过来。' + strokes + ' / ' + winchRig.strokes;
      if (strokes === winchRig.strokes) {
        play('finish');
        complete();
      }
    }
    const wheel = key('', () => {
      if (pulling || strokes === winchRig.strokes) return;
      if (!quiet.matches && !wheel.classList.contains('golden')) {
        play('wrong');
        readout.textContent = '等绞盘亮起来，再转一次。';
        return;
      }
      ++strokes;
      pulling = true;
      wheel.classList.remove('golden');
      wheel.setAttribute('aria-busy', 'true');
      play('lever');
      if (quiet.matches || !window.gsap) {
        travel.strokes = strokes;
        showCrank();
        finishStroke();
      } else {
        tween = window.gsap.to(travel, {
          strokes, duration: .72, ease: 'power2.inOut', onUpdate: showCrank, onComplete: finishStroke,
        });
      }
    }, 'rescue-winch-control');
    wheel.setAttribute('aria-label', '转动绞盘');
    wheel.disabled = true;
    wheel.append(crank);
    function tick(now) {
      const beat = ((now - started) / 1700) % 1;
      wheel.classList.toggle('golden', !pulling && (quiet.matches || (beat >= .36 && beat <= .72)));
      frame = requestAnimationFrame(tick);
    }
    dispose = () => {
      cancelAnimationFrame(frame);
      tween?.kill();
    };
    winch.append(image, wheel);
    visual.append(winch, position);
  }
  return { root, heading, dispose };
}
