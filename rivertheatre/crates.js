import { art } from './story.js';

const storage = { left: .68, right: .96, top: .18, bottom: .87 };
const slots = [[.82, .37], [.82, .62]];
const startingCrates = [
  { sprite: 'crate-bear', name: '胖熊箱', bear: true, x: .29, y: .36 },
  { sprite: 'crate-monkey', name: '瘦猴箱', x: .51, y: .30 },
  { sprite: 'crate-bear-worn', name: '另一只胖熊箱', bear: true, x: .47, y: .65 },
  { sprite: 'crate-shoes', name: '木鞋箱', x: .19, y: .71 },
];
const directions = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] };

function objectButton(sprite, label, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', label);
  const image = document.createElement('img');
  image.src = art(sprite);
  image.alt = '';
  image.draggable = false;
  button.append(image);
  return { button, image };
}

export function mountCratePuzzle(stage, readout, play, complete) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const board = document.createElement('div');
  board.className = 'workshop-board';
  const bay = document.createElement('div');
  bay.className = 'workshop-drop-bay';
  const bayLabel = document.createElement('span');
  bayLabel.textContent = '放箱处';
  bay.append(bayLabel);
  const rope = objectButton('rope', '拿起救援绳', 'workshop-rope take-rope');
  rope.button.hidden = true;
  rope.button.onclick = () => {
    play('pickup');
    complete();
  };
  board.append(bay, rope.button);
  stage.append(board);

  let held;
  let settling = false;
  let moved = 0;

  function anchor(crate, x, y) {
    crate.x = x;
    crate.y = y;
    crate.button.style.left = x * 100 + '%';
    crate.button.style.top = y * 100 + '%';
  }

  function move(crate, x, y, duration = 0, onComplete) {
    const transforms = { x: (x - crate.x) * board.clientWidth, y: (y - crate.y) * board.clientHeight };
    if (!gsap) {
      crate.button.style.transform = `translate(-50%, -50%) translate(${transforms.x}px, ${transforms.y}px)`;
      onComplete?.();
    } else if (!duration || motion.matches) {
      gsap.set(crate.button, { ...transforms, xPercent: -50, yPercent: -50 });
      onComplete?.();
    } else {
      gsap.to(crate.button, { ...transforms, xPercent: -50, yPercent: -50, duration, ease: 'power2.out', overwrite: true, onComplete });
    }
  }

  function inBay(x, y) {
    return x >= storage.left && x <= storage.right && y >= storage.top && y <= storage.bottom;
  }

  function carry(x, y) {
    held.x = Math.max(.1, Math.min(.9, x));
    held.y = Math.max(.12, Math.min(.88, y));
    const overBay = inBay(x, y);
    bay.classList.toggle('workshop-over', overBay);
    if (held.pointer == null && overBay && !held.overBay) readout.textContent = '到了放箱处。再按一次空格放下。';
    held.overBay = overBay;
    move(held.crate, held.x, held.y);
  }

  function lift(crate, pointer = null) {
    if (held || settling || crate.button.disabled) return false;
    held = { crate, pointer, x: crate.x, y: crate.y };
    crate.button.setAttribute('aria-pressed', 'true');
    if (!motion.matches) gsap?.to(crate.image, { scale: 1.07, rotation: -3, duration: .18, ease: 'power2.out', overwrite: true });
    return true;
  }

  function release(cancelled = false) {
    const { crate, overBay, pointer } = held;
    held = undefined;
    settling = true;
    bay.classList.remove('workshop-over');
    const dropped = !cancelled && overBay;
    const correct = dropped && crate.bear;
    const [endX, endY] = correct ? slots[moved] : [crate.x, crate.y];

    if (dropped && !correct) {
      play('bounce');
      readout.textContent = '这个箱子不挡路。找有胖熊图案的箱子。';
    } else if (pointer == null && !dropped) {
      readout.textContent = '把画着胖熊的两个箱子移到右边。';
    }

    gsap?.to(crate.image, {
      scale: correct ? .83 : 1, rotation: correct ? (moved === 0 ? -3 : 3) : 0,
      duration: motion.matches ? 0 : .24, ease: 'power2.out', overwrite: true,
    });
    move(crate, endX, endY, correct ? .23 : .3, () => {
      anchor(crate, endX, endY);
      move(crate, endX, endY);
      crate.button.setAttribute('aria-pressed', 'false');
      settling = false;
      if (!correct) return;
      crate.button.disabled = true;
      crate.button.classList.add('workshop-parked');
      play('seal');
      if (++moved === slots.length) {
        readout.textContent = '通道清开了！拿起救援绳。';
        rope.button.hidden = false;
        if (!motion.matches) gsap?.from(rope.image, { opacity: 0, y: 12, scale: .86, duration: .37, ease: 'back.out(1.7)' });
        if (pointer == null) rope.button.focus({ preventScroll: true });
      } else {
        readout.textContent = '还有一个画着胖熊的箱子。';
        if (pointer == null) crates.find((item) => !item.button.disabled).button.focus({ preventScroll: true });
      }
    });
  }

  function followPointer(event) {
    if (held?.pointer !== event.pointerId) return;
    const bounds = board.getBoundingClientRect();
    carry((event.clientX - bounds.left) / bounds.width + held.offsetX, (event.clientY - bounds.top) / bounds.height + held.offsetY);
  }

  const crates = startingCrates.map((placement) => {
    const crate = { ...placement, ...objectButton(placement.sprite, placement.name, 'workshop-crate') };
    const { button } = crate;
    anchor(crate, placement.x, placement.y);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !lift(crate, event.pointerId)) return;
      const bounds = board.getBoundingClientRect();
      held.offsetX = crate.x - (event.clientX - bounds.left) / bounds.width;
      held.offsetY = crate.y - (event.clientY - bounds.top) / bounds.height;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', followPointer);
    button.addEventListener('pointerup', (event) => {
      if (held?.pointer !== event.pointerId) return;
      followPointer(event);
      release();
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (event) => {
        if (held?.pointer === event.pointerId) release(true);
      });
    }
    button.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      if (held?.crate === crate && held.pointer == null) release();
      else if (lift(crate)) readout.textContent = '用方向键移箱子，再按空格放下。';
    });
    button.addEventListener('keydown', (event) => {
      if (held?.crate !== crate || held.pointer != null) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        release(true);
      } else if (Object.hasOwn(directions, event.key)) {
        event.preventDefault();
        const [dx, dy] = directions[event.key];
        carry(held.x + dx, held.y + dy);
      }
    });
    button.addEventListener('blur', () => {
      if (held?.crate === crate && held.pointer == null) release(true);
    });
    board.append(button);
    return crate;
  });

  return () => {
    held = undefined;
    gsap?.killTweensOf([...crates.flatMap(({ button, image }) => [button, image]), rope.image]);
  };
}
