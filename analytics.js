// Статистика посещений. Видна только в кабинете Umami, на сайте не показывается.
// Без cookie. Чтобы не считать свои визиты, откройте сайт с ?me в конце адреса
// (вернуть обратно: ?me=off).
{
  const { src, id, host, names } = document.currentScript.dataset;
  const title = JSON.parse(names);
  const me = new URLSearchParams(location.search).get('me');
  try {
    if (me === 'off') localStorage.removeItem('umami.disabled');
    else if (me !== null) localStorage.setItem('umami.disabled', '1');
  } catch {}

  // Внутри чужой страницы и на других адресах визиты не считаются.
  if (self === top && location.hostname === host) {
    const queue = [];
    let ready = false;
    const call = args => { try { umami.track(...args)?.catch?.(() => {}); } catch {} };
    const send = (...args) => { ready ? call(args) : queue.push(args); };
    let from = null;
    try { from = sessionStorage.getItem('from'); sessionStorage.removeItem('from'); } catch {}
    send(page => from ? { ...page, referrer: from } : page);

    addEventListener('load', () => {
      const script = document.createElement('script');
      script.src = src;
      script.dataset.websiteId = id;
      script.dataset.domains = host;
      script.dataset.autoTrack = 'false';
      script.onload = () => { ready = true; queue.splice(0).forEach(call); };
      document.head.append(script);
    });

    addEventListener('click', event => {
      const link = event.target.closest?.('a');
      if (!link) return;
      if (link.matches('.lang')) send(`Сменил язык: ${link.dataset.lang}`);
      else if (link.protocol === 'mailto:') send('Нажал на почту');
      else if (link.hostname === 't.me') send('Нажал на Telegram');
      else if (/^https:\/\/github\.com\/[^/]+\/?$/.test(link.href)) send('Нажал на GitHub');
      else if (link.hash === '#contact') send('Нажал «Обсудить проект» или «Контакты»');
      else if (link.target === '_blank') send(`Перешёл на сайт: ${(link.hostname + link.pathname).replace(/\/$/, '')}`);
    }, true);

    // Кейс открыт кнопкой, кнопкой «Назад» или по прямой ссылке.
    const sheet = () => {
      const open = document.querySelector('dialog.sheet[open]');
      if (open) send(`Открыл кейс: ${title[open.id] || open.id}`);
    };
    addEventListener('sheet', sheet);
    sheet();

    // Раздел засчитывается один раз, если был на экране хотя бы секунду.
    const seen = new Set(['top']);
    const sections = { web: 'Сайты', apps: 'Приложения', services: 'Услуги', about: 'Обо мне', contact: 'Контакты' };
    let observer;
    const watch = () => {
      observer?.disconnect();
      const timers = new Map();
      observer = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
        clearTimeout(timers.get(target));
        if (!isIntersecting || seen.has(target.id)) return;
        timers.set(target, setTimeout(() => {
          seen.add(target.id);
          send(`Дошёл до раздела: ${sections[target.id]}`);
        }, 1000));
      }), { rootMargin: '-45% 0px -45% 0px' });
      Object.keys(sections).forEach(key => {
        const el = document.getElementById(key);
        if (el) observer.observe(el);
      });
    };
    watch();
    addEventListener('swap', watch);

    // Время, пока вкладка была на экране. Отправляется, когда человек уходит или сворачивает её.
    let total = 0;
    let sent = 0;
    let since = document.visibilityState === 'visible' ? performance.now() : null;
    const pause = () => {
      if (since === null) return;
      total += performance.now() - since;
      since = null;
      const seconds = Math.round(total / 1000);
      if (seconds - sent < 1) return;
      sent = seconds;
      send('Ушёл с сайта', { 'секунд на сайте': seconds });
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') pause();
      else since ??= performance.now();
    });
    addEventListener('pagehide', pause);
    addEventListener('pageshow', () => { if (document.visibilityState === 'visible') since ??= performance.now(); });
  }
}
