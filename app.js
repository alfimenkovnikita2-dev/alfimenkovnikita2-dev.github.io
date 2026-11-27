(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const config = window.SITE_CONFIG || {};
  const typeSelect = $('#siteType'), pageOutput = $('#pageCount'), totalOutput = $('#total');
  let pages = 1;

  function selectedExtras() {
    return $$('input[type="checkbox"]:checked', $('#calculator')).map(el => ({
      name: el.hasAttribute('value') ? el.value : (el.id === 'animation' ? 'Микроанимации и эффекты' : el.id === 'catalog' ? 'Каталог товаров' : el.parentElement.querySelector('span:not(.custom-check)')?.textContent?.trim() || 'Дополнительная опция'),
      cost: Number(el.dataset.cost || 0)
    }));
  }
  function calculate() {
    const base = Number(typeSelect.value);
    const extraPages = Math.max(0, pages - 1) * 700;
    const extras = selectedExtras();
    const total = base === 0 ? null : base + extraPages + extras.reduce((sum, item) => sum + item.cost, 0);
    totalOutput.textContent = total === null ? 'По договорённости' : total.toLocaleString('ru-RU') + ' ₽';
    $('#estimateNote').textContent = base === 0 ? 'Стоимость индивидуального проекта обсуждается отдельно.' : 'Включено: базовая цена, страницы и выбранные опции.';
    const typeName = typeSelect.options[typeSelect.selectedIndex].text.split(' — ')[0];
    const summary = `${typeName}; страниц: ${pages}; опции: ${extras.map(x=>x.name).join(', ') || 'нет'}; оценка: ${total === null ? 'по договорённости' : total.toLocaleString('ru-RU')+' ₽'}`;
    $('#calcSummary').value = summary;
    $('#discussProject').dataset.summary = summary;
    $('#discussProject').dataset.type = typeName;
  }
  $('#minus').addEventListener('click', () => { pages = Math.max(1, pages - 1); pageOutput.textContent = pages; calculate(); });
  $('#plus').addEventListener('click', () => { pages = Math.min(30, pages + 1); pageOutput.textContent = pages; calculate(); });
  typeSelect.addEventListener('change', calculate);
  $$('#calculator input[type="checkbox"]').forEach(el => el.addEventListener('change', calculate));
  // Focused project brief: no duplicated questions; calculator details are carried over automatically.
  const leadDialog = $('#leadDialog');
  const dialogForm = $('#dialogLeadForm');
  const originalForm = $('#leadForm');
  function syncDialogSummary() {
    const type = $('#discussProject').dataset.type || 'Лендинг';
    const summary = $('#discussProject').dataset.summary || '';
    const chosen = selectedExtras();
    const estimate = totalOutput.textContent;
    $('#dialogType').textContent = type;
    $('#dialogPages').textContent = String(pages);
    $('#dialogPrice').textContent = estimate;
    $('#dialogExtras').textContent = chosen.length ? `Добавлено: ${chosen.map(item => item.name).join(' · ')}` : 'Дополнительные опции не выбраны';
    dialogForm.querySelector('input[name="type"]').value = type;
    dialogForm.querySelector('input[name="calculator"]').value = summary;
  }
  function openLeadDialog() {
    syncDialogSummary();
    if (typeof leadDialog.showModal === 'function') leadDialog.showModal();
    else leadDialog.setAttribute('open', '');
    window.setTimeout(() => dialogForm.querySelector('input[name="name"]').focus(), 120);
  }
  $('#discussProject').addEventListener('click', openLeadDialog);
  $('#closeLeadDialog').addEventListener('click', () => leadDialog.close ? leadDialog.close() : leadDialog.removeAttribute('open'));
  leadDialog.addEventListener('click', e => { if (e.target === leadDialog) leadDialog.close ? leadDialog.close() : leadDialog.removeAttribute('open'); });
  calculate();

  // Contact links only become clickable when real destinations are configured.
  const tg = $('#telegramLink'), phone = $('#phoneLink');
  if (config.telegram) tg.href = `https://t.me/${config.telegram.replace(/^@/,'')}`;
  if (config.phone) { phone.href = `tel:${config.phone.replace(/[^+\d]/g,'')}`; }
  else { phone.addEventListener('click', e => { e.preventDefault(); alert('Добавьте полный номер телефона в config.js'); }); }
  if (config.telegram && config.phone) $('#contactConfigNote').textContent = 'Контактные ссылки настроены в config.js.';

  function buildLeadMessage(form) {
    const data = new FormData(form);
    const fields = [
      ['Имя', data.get('name')],
      ['Контакт для связи', data.get('contact')],
      ['Тип сайта', data.get('type')],
      ['Бюджет', data.get('budget')],
      ['Описание проекта', data.get('description')],
      ['Расчёт стоимости', data.get('calculator')]
    ];
    return 'Новая заявка с сайта NIKITA ALFIMENKOV\n\n' + fields
      .filter(([, value]) => String(value || '').trim())
      .map(([label, value]) => `${label}: ${String(value).trim()}`)
      .join('\n');
  }

  function handleLeadSubmit(form, e) {
    e.preventDefault();
    const status = form.querySelector('[role="status"]');
    if (!config.telegram) {
      status.textContent = 'Не указан Telegram username. Добавьте его в config.js.';
      status.style.color = '#9b4a32';
      return;
    }
    const message = buildLeadMessage(form);
    const username = String(config.telegram).replace(/^@/, '').trim();
    // Telegram documents both tg:// and HTTPS deep links with a prefilled draft.
    const encodedText = encodeURIComponent(message);
    const appUrl = `tg://resolve?domain=${encodeURIComponent(username)}&text=${encodedText}`;
    const webUrl = `https://t.me/${encodeURIComponent(username)}?text=${encodedText}`;
    status.textContent = 'Открываем Telegram с подготовленной заявкой. Проверьте текст и нажмите «Отправить». Если приложение не запустится, откроется веб-версия.';
    status.style.color = '#3e6c35';
    // Start copying in the original tap gesture, then try the native app first.
    copyTextToClipboard(message);
    let fallbackTimer = window.setTimeout(() => {
      if (!document.hidden) window.location.assign(webUrl);
    }, 1400);
    const clearFallback = () => {
      if (document.hidden) {
        window.clearTimeout(fallbackTimer);
        document.removeEventListener('visibilitychange', clearFallback);
      }
    };
    document.addEventListener('visibilitychange', clearFallback);
    window.location.href = appUrl;
  }

  function copyTextToClipboard(text) {
    // Called directly from the user's click/submit gesture; HTTPS enables Clipboard API.
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.setAttribute('aria-hidden', 'true');
    field.style.position = 'fixed';
    field.style.top = '0';
    field.style.left = '-9999px';
    field.style.width = '1px';
    field.style.height = '1px';
    field.style.fontSize = '16px';
    document.body.appendChild(field);
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {}
    field.remove();
    return copied;
  }

  function handleVkSubmit(form) {
    const status = form.querySelector('[role="status"]');
    const message = buildLeadMessage(form);
    const profileUrl = config.vkProfile || 'https://vk.ru/werkins_22';
    status.textContent = 'Копируем заявку и открываем профиль VK…';
    status.style.color = '#3e6c35';
    // Start clipboard access in the direct click gesture; then navigate in this same tab.
    copyTextToClipboard(message).then(copied => {
      status.textContent = copied
        ? 'Заявка скопирована. В VK откройте сообщения, вставьте текст и нажмите «Отправить».'
        : 'VK открыт. Автоматическое копирование не сработало — скопируйте текст заявки вручную.';
      status.style.color = copied ? '#3e6c35' : '#9b4a32';
      window.location.assign(profileUrl);
    });
  }

  const vkProfileLink = $('#vkLink');
  if (vkProfileLink && config.vkProfile) vkProfileLink.href = config.vkProfile;
  $$('.contact-form [data-send-vk]').forEach(button => {
    button.addEventListener('click', () => {
      const form = button.closest('form');
      if (form && form.reportValidity()) handleVkSubmit(form);
    });
  });

  [originalForm, dialogForm].filter(Boolean).forEach(form => {
    form.addEventListener('submit', e => handleLeadSubmit(form, e));
  });

  // Mobile navigation
  const menuButton = $('.menu-toggle'), nav = $('.nav');
  menuButton.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  $$('.nav a').forEach(link => link.addEventListener('click', () => { nav.classList.remove('open'); menuButton.setAttribute('aria-expanded','false'); }));

  // Subtle stagger on repeated cards and rows for a more polished reveal.
  $$('.reveal').forEach((el, index) => {
    el.style.setProperty('--reveal-delay', `${(index % 5) * 65}ms`);
    // Alternate directional entrances for a subtle cinematic, liquid-like reveal.
    if (!el.classList.contains('from-left') && !el.classList.contains('from-right')) {
      el.classList.add(index % 2 ? 'from-right' : 'from-left');
    }
  });

  // Thin reading-progress indicator.
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    progress.style.transform = `scaleX(${ratio})`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  // Reliable scroll reveals: use a low threshold so short mobile cards animate too.
  // Content always fails open if the observer is unavailable or the page is restored.
  try {
    const revealItems = $$('.reveal');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if ('IntersectionObserver' in window && !reduceMotion) {
      document.body.classList.add('reveal-ready');
      const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.01, rootMargin: '0px 0px 90px 0px' });
      revealItems.forEach(el => revealObserver.observe(el));
      // Never leave an element hidden if a mobile browser pauses observers.
      window.setTimeout(() => {
        revealItems.forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight + 120 && rect.bottom > -120) el.classList.add('visible');
        });
      }, 900);
      window.addEventListener('pageshow', () => revealItems.forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight + 80) el.classList.add('visible');
      }));
    } else revealItems.forEach(el => el.classList.add('visible'));
  } catch (error) {
    $$('.reveal').forEach(el => el.classList.add('visible'));
  }

  // Tactile feedback for touch and mouse: quick press-in, then a soft release.
  const interactiveItems = $$('a, button, .demo-item, .project-card, .price-row, .process-step');
  interactiveItems.forEach(el => {
    el.addEventListener('pointerdown', () => el.classList.add('is-pressed'), { passive: true });
    const release = () => el.classList.remove('is-pressed');
    el.addEventListener('pointerup', release, { passive: true });
    el.addEventListener('pointercancel', release, { passive: true });
    el.addEventListener('pointerleave', release, { passive: true });
  });
})();
