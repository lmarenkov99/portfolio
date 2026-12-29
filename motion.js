if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const root = document.documentElement;
  const all = selector => [...document.querySelectorAll(selector)];
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  root.classList.add('motion');

  const pointer = { x: 0, y: 0, mx: 0, my: 0, cx: 0, cy: 0, tx: 0, ty: 0 };
  let scenes = [];
  let hero, stage, cursor, count;
  let heroShift = 0;
  let frame = 0;

  const runCount = el => {
    const total = Number(el.textContent);
    const start = performance.now();
    const step = now => {
      const t = clamp((now - start) / 1500);
      el.textContent = Math.round(total * (1 - (1 - t) ** 4));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    seen.unobserve(entry.target);
    if (entry.target === count) runCount(count); else entry.target.classList.add('in');
  }), { rootMargin: '0px 0px -8% 0px' });

  // Заголовки делятся на слова, каждое выезжает снизу.
  const split = title => {
    const words = title.textContent.split(' ');
    title.textContent = '';
    title.dataset.split = '';
    words.forEach((text, n) => {
      const word = document.createElement('span');
      const inner = document.createElement('i');
      word.className = 'word';
      inner.style.setProperty('--n', n);
      inner.textContent = text;
      word.append(inner);
      title.append(word, ' ');
    });
  };

  // Вызывается при загрузке и после смены языка: блоки на странице уже другие.
  const collect = () => {
    seen.disconnect();
    hero = document.querySelector('.hero');
    stage = document.querySelector('.stage');
    cursor = document.querySelector('.cursor');
    count = document.getElementById('count');
    scenes = all('.pair, .strip, .watch, .card').map(el => ({ el, p: null }));
    const titles = all('main h1, main h2, footer h2');
    titles.forEach(split);
    all('main .text li').forEach(li => li.style.setProperty('--n', [...li.parentNode.children].indexOf(li)));
    [...titles, ...all('main .icon, main .text ul'), count].forEach(el => seen.observe(el));
    wake();
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  // Прокрутка: у каждого блока --p растёт от 0 до 1, пока он поднимается по экрану.
  // Измеряется неподвижный родитель, поэтому сдвиги не влияют на расчёт.
  function tick() {
    frame = 0;
    let moving = false;
    const ease = (from, to, speed) => {
      if (Math.abs(to - from) < .0015) return to;
      moving = true;
      return from + (to - from) * speed;
    };
    const height = innerHeight;
    const targets = scenes.map(({ el }) => {
      const box = el.getBoundingClientRect();
      const end = Math.min(box.height * .55, height * .6);
      return { goal: clamp((height - box.top) / Math.max(end, 1)), near: box.top < height * 1.3 && box.bottom > -height * .3 };
    });
    const shift = clamp(-hero.getBoundingClientRect().top / hero.offsetHeight);
    scenes.forEach((scene, i) => {
      const { goal, near } = targets[i];
      const next = scene.p === null || !near ? goal : ease(scene.p, goal, .13);
      if (next !== scene.p) scene.el.style.setProperty('--p', next.toFixed(4));
      scene.p = next;
    });
    heroShift = ease(heroShift, shift, .13);
    pointer.mx = ease(pointer.mx, pointer.tx, .08);
    pointer.my = ease(pointer.my, pointer.ty, .08);
    stage.style.setProperty('--sy', heroShift.toFixed(4));
    stage.style.setProperty('--mx', pointer.mx.toFixed(4));
    stage.style.setProperty('--my', pointer.my.toFixed(4));
    pointer.cx = ease(pointer.cx, pointer.x, .22);
    pointer.cy = ease(pointer.cy, pointer.y, .22);
    cursor.style.translate = `${pointer.cx}px ${pointer.cy}px`;
    if (moving) wake();
  }
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', wake);
  addEventListener('load', wake);
  addEventListener('swap', collect);
  collect();

  if (fine) {
    let card = null;
    const leave = () => {
      if (card) ['--tx', '--ty'].forEach(name => card.style.setProperty(name, 0));
      card = null;
      cursor.classList.remove('on');
    };
    addEventListener('sheet', leave);
    document.documentElement.addEventListener('pointerleave', leave);
    addEventListener('pointermove', event => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const inHero = event.target.closest?.('.hero');
      pointer.tx = inHero ? event.clientX / innerWidth * 2 - 1 : 0;
      pointer.ty = inHero ? event.clientY / innerHeight * 2 - 1 : 0;
      const over = event.target.closest?.('.card.open') || null;
      if (over !== card) {
        leave();
        card = over;
        if (over) { pointer.cx = pointer.x; pointer.cy = pointer.y; }
      }
      if (card) {
        const box = card.getBoundingClientRect();
        card.style.setProperty('--tx', ((event.clientX - box.left) / box.width * 2 - 1).toFixed(3));
        card.style.setProperty('--ty', ((event.clientY - box.top) / box.height * 2 - 1).toFixed(3));
        // Над ссылкой на сайт остаётся обычный курсор.
        cursor.classList.toggle('on', !event.target.closest('.go'));
      }
      wake();
    });
  }
}
