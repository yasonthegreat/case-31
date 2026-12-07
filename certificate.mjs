const accessStorageKey = 'case-31-certificate-access';
const revealStorageKey = 'case-31-certificate-reveal-start';
const revealDelay = 14_000;
const keyFormat = /^[A-Za-z0-9_-]{43}$/;
const accessKey = readAccessKey();
let certificateRequest;

export const hasCertificateAccess = Boolean(accessKey && globalThis.crypto?.subtle);

function readAccessKey() {
  // Fragments stay on the phone and are never sent with the HTTP request.
  const received = /^#gift=([A-Za-z0-9_-]{43})$/.exec(location.hash)?.[1];
  if (received) {
    try {
      localStorage.setItem(accessStorageKey, received);
      history.replaceState(history.state, '', location.pathname + location.search);
    } catch {
      // Keep the fragment when storage is blocked so reopening the link works.
    }
    return received;
  }
  try {
    const stored = localStorage.getItem(accessStorageKey);
    return stored && keyFormat.test(stored) ? stored : '';
  } catch {
    return '';
  }
}

function bytesFromBase64(text) {
  return Uint8Array.from(atob(text), character => character.charCodeAt(0));
}

async function fetchCertificate() {
  const keyBytes = bytesFromBase64(accessKey.replaceAll('-', '+').replaceAll('_', '/') + '=');
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
  const response = await fetch(new URL('./certificate.enc?v=2', import.meta.url));
  if (!response.ok) throw new Error('Certificate download failed');
  const encrypted = new Uint8Array(await response.arrayBuffer());
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: encrypted.subarray(0, 12) },
    key,
    encrypted.subarray(12),
  );
  const { pdf, ...certificate } = JSON.parse(new TextDecoder().decode(decrypted));
  const pdfUrl = URL.createObjectURL(new Blob([bytesFromBase64(pdf)], { type: 'application/pdf' }));
  return { ...certificate, pdfUrl };
}

function loadCertificate() {
  certificateRequest ??= fetchCertificate().catch(error => {
    certificateRequest = undefined;
    throw error;
  });
  return certificateRequest;
}

function element(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

function action(text, listener, className = 'primary') {
  const button = element('button', className, text);
  button.type = 'button';
  button.addEventListener('click', listener);
  return button;
}

function certificateCard(certificate, heading, actions) {
  const card = element('div', 'certificate-card');
  const details = element('dl', 'certificate-details');
  for (const [label, value] of [
    ['Сертификат №:', certificate.number],
    ['Проверочный код:', certificate.code],
    ['Действителен до:', certificate.validUntil],
  ]) {
    const row = element('div');
    row.append(element('dt', '', label), element('dd', '', value));
    details.append(row);
  }
  const steps = element('ol', 'certificate-steps');
  for (const step of certificate.steps) steps.append(element('li', '', step));

  const hero = element('div', 'certificate-hero');
  const heroCopy = element('div', 'certificate-hero-copy');
  heroCopy.append(
    heading,
    element('p', 'certificate-greeting', certificate.greeting),
    element('p', 'certificate-name', certificate.title),
  );
  hero.append(heroCopy);
  const receipt = element('div', 'certificate-receipt');
  receipt.append(
    element('p', 'certificate-amount', certificate.amount),
    details,
    actions,
    steps,
  );
  card.append(hero, receipt);
  return card;
}

function timeToReveal() {
  const now = Date.now();
  try {
    const started = Number(localStorage.getItem(revealStorageKey));
    if (started > 0 && started <= now) return Math.max(0, revealDelay - (now - started));
    localStorage.setItem(revealStorageKey, String(now));
  } catch {
    // The delay still works while the page stays open.
  }
  return revealDelay;
}

function scheduleReveal(panel, onReveal) {
  const dialog = element('dialog', 'gift-reveal');
  dialog.setAttribute('aria-labelledby', 'gift-reveal-title');
  const image = element('img', 'gift-reveal-image');
  image.src = './art/film/coffee.jpg';
  image.alt = '';
  const title = element('h2', 'gift-reveal-heading', 'Купилась?');
  title.id = 'gift-reveal-title';
  title.tabIndex = -1;
  title.setAttribute('autofocus', '');
  const copy = element('p', 'gift-reveal-copy', 'Ахаха, это не основной подарок. Следуй по координатам из финального конверта и забери главный.');
  const next = action('Продолжить расследование', () => dialog.close());
  const content = element('div', 'gift-reveal-content');
  content.append(image, title, copy, next);
  dialog.append(content);
  dialog.addEventListener('close', onReveal, { once: true });

  function showWhenVisible() {
    if (!panel.isConnected) return;
    if (document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', showWhenVisible, { once: true });
      return;
    }
    panel.append(dialog);
    dialog.showModal();
  }

  window.setTimeout(showWhenVisible, timeToReveal());
}

export function createCertificateEvidence({ opened, revealed, onOpen, onReveal }) {
  const panel = element('section', 'evidence certificate');
  const heading = element('h2', 'certificate-heading', 'Подарок');
  heading.tabIndex = -1;
  panel.append(heading);

  if (!opened) {
    panel.append(action('Получить подарок', onOpen));
    return panel;
  }

  const body = element('div');
  panel.append(body);

  async function showCertificate() {
    const status = element('p', 'certificate-status', 'Открываем сертификат…');
    status.setAttribute('role', 'status');
    body.replaceChildren(status);
    try {
      const certificate = await loadCertificate();
      if (!panel.isConnected) return;
      const actions = element('div', 'certificate-actions');
      const download = element('a', 'primary', 'Скачать сертификат (PDF)');
      download.href = certificate.pdfUrl;
      download.download = 'Подарочный сертификат.pdf';
      actions.append(download);
      heading.textContent = revealed ? 'Предподарок' : 'Твой подарок!';
      const restoreHeadingFocus = document.activeElement === heading;
      body.replaceChildren(certificateCard(certificate, heading, actions));
      panel.classList.remove('evidence');
      if (restoreHeadingFocus) heading.focus({ preventScroll: true });
      if (!revealed) scheduleReveal(panel, onReveal);
    } catch {
      if (!panel.isConnected) return;
      status.textContent = 'Сертификат пока не открылся.';
      const actions = element('div', 'certificate-actions');
      actions.append(action('Повторить', showCertificate));
      if (!revealed) actions.append(action('Продолжить расследование', onReveal, 'strip-reset'));
      body.append(actions);
    }
  }

  showCertificate();
  return panel;
}
