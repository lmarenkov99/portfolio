{
  const root = document.documentElement;
  const embedded = self !== top;
  const get = id => document.getElementById(id);
  const save = lang => { try { localStorage.setItem('lang', lang); } catch {} };

  // Окна с описанием проектов. Адрес вида #hyperx открывает нужное окно,
  // кнопка «Назад» в браузере его закрывает.
  const isCase = id => get(id)?.matches('dialog.sheet');
  let opened = null;
  let opener = null;
  const setHash = (id, replace) => {
    const address = id ? `#${id}` : location.pathname + location.search;
    try { history[replace ? 'replaceState' : 'pushState']({ sheet: Boolean(id) }, '', address); } catch {}
  };
  const open = id => {
    if (opened) close();
    const sheet = get(id);
    opened = sheet;
    sheet.showModal();
    sheet.scrollTop = 0;
    get(`${id}-title`).focus({ preventScroll: true });
    root.classList.add('locked');
    dispatchEvent(new Event('sheet'));
  };
  const close = () => {
    if (!opened) return;
    opened.close();
    opened = null;
    root.classList.remove('locked');
    opener?.focus({ preventScroll: true });
    opener = null;
  };
  // Закрытие кнопкой, клавишей Esc или нажатием на фон.
  const dismiss = () => {
    close();
    if (isCase(location.hash.slice(1))) setHash('', true);
  };

  const closeMenu = () => {
    document.querySelector('.head').classList.remove('shown');
    document.querySelector('.menu').setAttribute('aria-expanded', 'false');
  };

  // Язык меняется без перезагрузки, раздел на экране остаётся тем же.
  const swap = async link => {
    const lang = link.dataset.lang;
    const address = new URL(link.getAttribute('href'), location.href);
    const response = await fetch(address);
    if (!response.ok) throw new Error(response.status);
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    // Относительные адреса считаются от новой страницы.
    next.body.querySelectorAll('[src], [href], [srcset]').forEach(el => {
      for (const name of ['src', 'href']) {
        const value = el.getAttribute(name);
        if (value && !/^(#|[a-z]+:)/i.test(value)) el.setAttribute(name, new URL(value, address).href);
      }
      if (el.srcset) el.srcset = el.getAttribute('srcset').split(', ').map(part => {
        const [file, width] = part.split(' ');
        return `${new URL(file, address).href} ${width}`;
      }).join(', ');
    });
    const blocks = () => [...document.querySelectorAll('main > section, footer')];
    const index = Math.max(0, blocks().findLastIndex(el => el.getBoundingClientRect().top < innerHeight / 2));
    const shift = blocks()[index].getBoundingClientRect().top;
    next.querySelectorAll('body script').forEach(script => script.remove());
    document.body.replaceChildren(...next.body.childNodes);
    document.title = next.title;
    root.lang = lang;
    dispatchEvent(new Event('swap'));
    scrollTo({ top: scrollY + blocks()[index].getBoundingClientRect().top - shift, behavior: 'instant' });
    if (!embedded) {
      ['link[rel=canonical]', 'meta[name=description]'].forEach(selector => {
        document.head.querySelector(selector)?.replaceWith(next.head.querySelector(selector));
      });
      try { history.replaceState(null, '', address.pathname.replace(/index\.html$/, '') + location.hash); } catch {}
    }
    watch();
    document.querySelector('.lang').focus({ preventScroll: true });
  };

  addEventListener('click', event => {
    const target = event.target.closest('a, button, dialog');
    if (!target || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    if (target.matches('.lang')) {
      event.preventDefault();
      save(target.dataset.lang);
      swap(target).catch(() => { location.href = target.href; });
    } else if (target.matches('.menu')) {
      const shown = target.closest('.head').classList.toggle('shown');
      target.setAttribute('aria-expanded', shown);
    } else if (target.dataset.case) {
      event.preventDefault();
      open(target.dataset.case);
      opener = target;
      setHash(target.dataset.case);
    } else if (target.matches('[data-close]') || (target === opened && event.target === opened)) {
      dismiss();
    } else if (target.closest('nav')) closeMenu();
  });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && !opened && document.querySelector('.head.shown')) {
      closeMenu();
      document.querySelector('.menu').focus();
    }
  });
  addEventListener('cancel', event => {
    if (event.target === opened) { event.preventDefault(); dismiss(); }
  }, true);
  const follow = () => {
    const id = location.hash.slice(1);
    if (isCase(id)) { if (opened?.id !== id) open(id); } else close();
  };
  addEventListener('popstate', follow);
  addEventListener('hashchange', follow);

  // В меню отмечен раздел, который сейчас на экране.
  let spy = null;
  function watch() {
    spy?.disconnect();
    const links = [...document.querySelectorAll('nav a')];
    const owner = new Map();
    let current = null;
    document.querySelectorAll('main > section, footer').forEach(el => {
      if (links.some(link => link.hash === `#${el.id}`) || el.id === 'top') current = el.id;
      owner.set(el, current);
    });
    spy = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(link => {
        if (link.hash === `#${owner.get(entry.target)}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }), { rootMargin: '-45% 0px -54% 0px' });
    owner.forEach((_, el) => spy.observe(el));
  }
  watch();

  // Внутри чужой страницы адрес менять нельзя, поэтому русский текст подставляется на месте.
  if (root.classList.contains('wait') && embedded) {
    const show = () => root.classList.remove('wait');
    setTimeout(show, 3000);
    swap(document.querySelector('.lang')).then(show, show);
  }
  if (isCase(location.hash.slice(1))) open(location.hash.slice(1));
}
