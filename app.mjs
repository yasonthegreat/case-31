import {
  assembledMessage, checkAnswer, journal, parseProgress, receipt,
  serializeProgress, stages, strips, tiles, wordRows,
} from './quest.mjs?v=8';
import { giftLocation } from './gift.mjs?v=2';
import { contacts } from './contacts.mjs';
import { createRouteEvidence } from './route.mjs?v=10';
import { createCertificateEvidence, hasCertificateAccess } from './certificate.mjs?v=3';

const storageKey = 'case-31-progress';
const cluesKey = 'case-31-restored-evidence';
const locks = {
  coffee: { label: 'Ответ на ребус', answer: 'КОФЕ', action: 'Дальше' },
  witnesses: { label: 'Пароль журнала', answer: 'АРХИВ', action: 'Открыть журнал' },
  tanya: { label: 'Метка обрывка', answer: 'Г', action: 'Восстановить' },
};
const cameraClue = 'tag-camera';
const audioClue = 'tag-audio';
const lightClue = 'journal-light';
const routeClue = 'sister-route';
const certificateClue = 'certificate-opened';
const revealClue = 'certificate-revealed';
const sceneClues = {
  tag: [cameraClue, audioClue],
  witnesses: [lightClue, routeClue, certificateClue, revealClue],
};
const lockedAnswers = new Set([...Object.keys(locks), 'tag', 'artem', 'gift']);
const evidenceIds = new Set([...lockedAnswers, ...Object.values(sceneClues).flat()]);
const framePositions = {
  coffee: '50% 34%',
  mom: '50% 46%',
  trail: '50% 30%',
  gift: '50% 42%',
};
const main = document.getElementById('case');
const saveState = document.getElementById('save-state');
let canSave = true;
let step = savedStep();
let restored = savedEvidence();

function savedStep() {
  try {
    return parseProgress(localStorage.getItem(storageKey));
  } catch {
    canSave = false;
    return 0;
  }
}

function savedEvidence() {
  try {
    const saved = JSON.parse(localStorage.getItem(cluesKey));
    return new Set(Array.isArray(saved) ? saved.filter(id => evidenceIds.has(id)) : []);
  } catch {
    return new Set();
  }
}

function rememberEvidence(id) {
  restored = new Set([...savedEvidence(), ...restored, id]);
  try {
    localStorage.setItem(cluesKey, JSON.stringify([...restored]));
  } catch {
    canSave = false;
  }
}

function canAnswer(id) {
  if (id === 'witnesses' && (!restored.has(routeClue) || (hasCertificateAccess && !restored.has(revealClue)))) {
    return false;
  }
  return !lockedAnswers.has(id) || restored.has(id);
}

function node(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function button(text, className) {
  const control = node('button', className, text);
  control.type = 'button';
  return control;
}

function evidence(title = '') {
  const panel = node('section', 'evidence');
  if (title) panel.append(node('h2', 'evidence-title', title));
  return panel;
}

function table(headers, rows) {
  const grid = node('table', 'clue-table');
  const headingRow = grid.createTHead().insertRow();
  for (const label of headers) {
    const heading = node('th', '', label);
    heading.scope = 'col';
    headingRow.append(heading);
  }

  const body = grid.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = String(value);
  }
  return grid;
}

function receiptTable(complete = false) {
  return table(['Время', 'Запись'], receipt.map(entry => [entry.time, complete ? entry.digit : '—']));
}

function revealTicket() {
  const section = node('div', 'ticket-grid');
  for (const [label, digits] of [['Левая половинка', '58'], ['Правая половинка', '35']]) {
    const control = button(label, 'ticket');
    control.setAttribute('aria-pressed', 'false');
    control.addEventListener('click', () => {
      control.textContent = digits;
      control.setAttribute('aria-label', label + ' — ' + digits);
      control.setAttribute('aria-pressed', 'true');
    });
    section.append(control);
  }
  return section;
}

function cameraScene(mirrored, onUnavailable) {
  const scene = node('span', 'camera-scene');
  scene.classList.toggle('camera-scene--mirrored', mirrored);
  scene.setAttribute('role', 'img');
  scene.setAttribute('aria-label', mirrored
    ? 'Слева ёлка, в центре Гринч с коробкой, справа белая дверь с чёрной ручкой.'
    : 'Слева белая дверь с чёрной ручкой, в центре Гринч с коробкой, справа ёлка.');

  const room = node('img', 'camera-room');
  room.src = './art/evidence/room-camera.jpg';
  room.alt = '';
  room.width = 1200;
  room.height = 1600;
  room.decoding = 'async';
  room.loading = 'lazy';

  const doorway = node('span', 'camera-doorway');
  const grinch = node('img', 'camera-grinch');
  grinch.src = './art/evidence/grinch-walking.png';
  grinch.alt = '';
  grinch.width = 620;
  grinch.height = 930;
  grinch.decoding = 'async';
  grinch.loading = 'lazy';
  doorway.append(grinch);

  function showFallback() {
    if (scene.isConnected) onUnavailable(scene);
  }
  room.addEventListener('error', showFallback);
  grinch.addEventListener('error', showFallback);
  scene.append(room, doorway);
  return scene;
}

function cameraComparison() {
  const section = node('section');
  const grid = node('div', 'camera-comparison');
  const feedback = node('p', 'camera-feedback');
  feedback.setAttribute('role', 'status');

  for (const [label, mirrored] of [['Кадр А', false], ['Кадр Б', true]]) {
    const choice = button('', 'camera-choice');
    const scene = cameraScene(mirrored, failed => {
      const description = node('span', 'camera-choice-label', failed.getAttribute('aria-label'));
      description.setAttribute('aria-hidden', 'true');
      failed.replaceWith(description);
    });
    choice.setAttribute('aria-label', label + '. ' + scene.getAttribute('aria-label'));
    choice.append(node('span', 'camera-choice-label', label), scene);
    choice.addEventListener('click', () => {
      if (!mirrored) {
        feedback.textContent = 'Подделка пока не найдена.';
        return;
      }
      rememberEvidence(cameraClue);
      render(true);
    });
    grid.append(choice);
  }

  section.append(grid, feedback);
  return section;
}

function cameraEvidence() {
  const figure = node('figure', 'camera-evidence');
  const frame = node('div', 'camera-frame');
  frame.id = 'camera-recording';
  const header = node('div', 'camera-header');
  const time = node('time', '', '06:12:09');
  time.dateTime = time.textContent;
  header.append(node('span', '', 'Камера у ёлки'), time);
  const zoom = button('Увеличить кадр', 'primary camera-zoom');
  zoom.setAttribute('aria-controls', frame.id);
  zoom.setAttribute('aria-expanded', 'false');
  const marker = button('', 'camera-marker');
  marker.setAttribute('aria-label', 'Осмотреть бирку на коробке');
  const caption = node('figcaption', '', 'Реконструкция по фото квартиры');
  frame.append(cameraScene(false, () => {
    marker.className = 'primary camera-zoom';
    marker.textContent = 'Осмотреть бирку';
    zoom.replaceWith(marker);
    caption.remove();
    frame.replaceWith(node('p', 'camera-feedback', 'Кадр не загрузился. Бирку можно осмотреть отдельно.'));
  }));

  zoom.addEventListener('click', () => {
    const closeup = frame.classList.toggle('camera-closeup');
    zoom.setAttribute('aria-expanded', String(closeup));
    zoom.textContent = closeup ? 'Вернуться к целому кадру' : 'Увеличить кадр';
    if (closeup) {
      frame.append(marker);
      marker.focus();
    } else {
      marker.remove();
    }
  });
  marker.addEventListener('click', () => {
    rememberEvidence('tag');
    render(true);
  });
  figure.append(header, frame, caption, zoom);
  return figure;
}

function cameraAudio() {
  const panel = evidence();
  panel.classList.add('audio-evidence');
  const recording = node('audio', 'audio-player');
  recording.controls = true;
  recording.preload = 'none';
  recording.src = './art/evidence/camera-audio.wav';
  recording.setAttribute('aria-label', 'Звуковая запись с камеры');
  const transcript = node('details', 'audio-transcript');
  transcript.append(
    node('summary', '', 'Расшифровка записи'),
    node('p', '', 'Металлический звон. Сухой щелчок защёлки. Несколько шагов, затихающих вдали.'),
  );
  recording.addEventListener('error', () => {
    transcript.open = true;
  });

  const board = node('div', 'sound-order');
  const reset = button('Сбросить порядок', 'strip-reset');
  const submit = button('Сверить запись', 'primary');
  const actions = node('div', 'sound-actions');
  actions.append(submit, reset);
  const feedback = node('p', 'answer-feedback');
  feedback.setAttribute('role', 'status');

  const events = [['steps', 'Шаги'], ['latch', 'Щелчок ручки'], ['keys', 'Звон ключей']];
  const order = [];
  const controls = new Map();

  function updateOrder() {
    for (const [id, { choice, position }] of controls) {
      const index = order.indexOf(id);
      choice.setAttribute('aria-pressed', String(index >= 0));
      position.textContent = index >= 0 ? String(index + 1) : '';
    }
    submit.disabled = order.length !== events.length;
    reset.hidden = order.length === 0;
    feedback.textContent = '';
  }

  for (const [id, label] of events) {
    const choice = button('', 'sound-choice');
    const position = node('span', 'sound-position');
    choice.append(node('span', 'sound-choice-title', label), position);
    controls.set(id, { choice, position });
    choice.addEventListener('click', () => {
      const index = order.indexOf(id);
      if (index < 0) order.push(id);
      else order.splice(index, 1);
      updateOrder();
    });
    board.append(choice);
  }

  reset.addEventListener('click', () => {
    order.length = 0;
    updateOrder();
    board.firstElementChild.focus();
  });
  submit.addEventListener('click', () => {
    if (order.join(' ') !== 'keys latch steps') {
      feedback.textContent = 'Последовательность не совпала.';
      return;
    }
    rememberEvidence(audioClue);
    render(true);
  });
  updateOrder();
  panel.append(recording, transcript, board, actions, feedback);
  return panel;
}

function flashlightEvidence() {
  const frame = node('div', 'flashlight-frame');
  frame.tabIndex = 0;
  frame.setAttribute('role', 'group');
  frame.setAttribute('aria-label', 'Снимок прихожей. Перемещай луч по кадру пальцем или клавишами со стрелками.');
  const image = node('img', 'flashlight-image');
  image.src = './art/evidence/room-camera.jpg';
  image.alt = 'Прихожая рядом с ёлкой';
  image.width = 1200;
  image.height = 1600;
  image.loading = 'lazy';
  image.draggable = false;
  const shade = node('div', 'flashlight-shade');
  const note = button('Журнал у папы', 'flashlight-note');
  note.hidden = true;
  frame.append(image, shade, note);
  image.addEventListener('error', () => {
    const fallback = evidence();
    note.hidden = false;
    note.className = 'primary';
    fallback.append(node('p', 'role-action', 'Снимок не загрузился. Записка хранится отдельно.'), note);
    frame.replaceWith(fallback);
  });

  // Match the beam origin and paper note coordinates in styles.css.
  const position = { x: 24, y: 28 };
  function moveBeam(x, y) {
    position.x = Math.max(0, Math.min(100, x));
    position.y = Math.max(0, Math.min(100, y));
    frame.style.setProperty('--beam-x', position.x + '%');
    frame.style.setProperty('--beam-y', position.y + '%');
    if (Math.hypot(position.x - 72, position.y - 69) <= 13) note.hidden = false;
  }

  function pointBeam(event) {
    const bounds = frame.getBoundingClientRect();
    moveBeam((event.clientX - bounds.left) / bounds.width * 100, (event.clientY - bounds.top) / bounds.height * 100);
  }

  frame.addEventListener('pointerdown', event => {
    if (event.target === note) return;
    frame.setPointerCapture(event.pointerId);
    pointBeam(event);
  });
  frame.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || frame.hasPointerCapture(event.pointerId)) pointBeam(event);
  });
  const offsets = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
  frame.addEventListener('keydown', event => {
    if (event.target !== frame || !Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const [x, y] = offsets[event.key];
    moveBeam(position.x + x, position.y + y);
  });
  function openJournal() {
    if (restored.has(lightClue)) return;
    rememberEvidence(lightClue);
    render(true);
  }

  let noteTouch = null;
  note.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary) {
      noteTouch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  note.addEventListener('pointercancel', event => {
    if (noteTouch?.id === event.pointerId) noteTouch = null;
  });
  note.addEventListener('pointerup', event => {
    if (!noteTouch || noteTouch.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - noteTouch.x, event.clientY - noteTouch.y);
    noteTouch = null;
    if (distance <= 10) {
      // Let the native click run first. Some touch sequences omit it after a drag.
      window.setTimeout(() => {
        if (note.isConnected) openJournal();
      }, 80);
    }
  });
  note.addEventListener('click', openJournal);
  return frame;
}

function conversation(id, name, instruction = 'Позвони или поговори при встрече.') {
  const panel = evidence(name);
  panel.append(node('p', 'role-action', instruction));
  const phone = typeof contacts[id] === 'string' ? contacts[id].replace(/[\s()-]/g, '') : '';
  if (/^\+?\d{7,15}$/.test(phone)) {
    const call = node('a', 'call-link', 'Позвонить');
    call.href = 'tel:' + phone;
    panel.append(call);
  }
  return panel;
}

function unlockForm(id) {
  const lock = locks[id];
  const form = node('form', 'answer-form unlock-form');
  const label = node('label', '', lock.label);
  label.htmlFor = 'unlock-answer';
  const input = node('input', 'answer-input');
  input.id = 'unlock-answer';
  input.name = 'unlock-answer';
  input.maxLength = 24;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'characters');
  input.setAttribute('enterkeyhint', 'go');
  input.setAttribute('aria-describedby', 'unlock-feedback');
  const submit = node('button', 'primary', lock.action);
  submit.type = 'submit';
  const controls = node('div', 'answer-controls');
  controls.append(input, submit);
  const feedback = node('p', 'answer-feedback');
  feedback.id = 'unlock-feedback';
  feedback.setAttribute('role', 'status');
  form.append(label, controls, feedback);

  input.addEventListener('input', () => {
    feedback.textContent = '';
    input.removeAttribute('aria-invalid');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!checkAnswer({ answers: [lock.answer] }, input.value)) {
      feedback.textContent = 'Ответ не принят.';
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    rememberEvidence(id);
    render(id === 'coffee');
    const clue = document.querySelector('.new-evidence');
    if (clue) {
      clue.tabIndex = -1;
      clue.focus();
    }
  });
  return form;
}

function steppingStones() {
  const board = node('div', 'tiles');
  board.setAttribute('aria-label', 'Буквы на плитках');
  tiles.forEach((letter, index) => {
    const control = button(letter, 'tile');
    control.setAttribute('aria-label', 'Плитка ' + (index + 1) + ', ' + letter);
    control.setAttribute('aria-pressed', 'false');
    control.addEventListener('click', () => {
      control.setAttribute('aria-pressed', String(control.getAttribute('aria-pressed') !== 'true'));
    });
    board.append(control);
  });
  return board;
}

function paperStrips() {
  const section = evidence();
  const board = node('div', 'strips');
  const output = node('p', 'strip-output');
  output.setAttribute('role', 'status');
  const reset = button('Начать сборку заново', 'strip-reset');
  reset.hidden = true;

  const controls = new Map();
  let selected = [];

  function update() {
    for (const [id, control] of controls) {
      control.setAttribute('aria-pressed', String(selected.includes(id)));
    }
    const unselected = [...controls.keys()].filter(id => !selected.includes(id));
    board.append(...[...selected, ...unselected].map(id => controls.get(id)));
    reset.hidden = selected.length === 0;
    const message = assembledMessage(selected);
    if (message) {
      output.textContent = 'Запись восстановлена.';
    } else if (selected.length === strips.length) {
      output.textContent = 'Запись пока не сходится.';
    } else {
      output.textContent = '';
    }
  }

  for (const strip of strips) {
    const control = button('', 'strip');
    control.append(node('span', '', strip.left), node('strong', '', strip.middle), node('span', '', strip.right));
    control.setAttribute('aria-label', [strip.left, strip.middle, strip.right].join(', '));
    controls.set(strip.id, control);
    control.addEventListener('click', () => {
      const index = selected.indexOf(strip.id);
      if (index === -1) selected.push(strip.id);
      else selected.splice(index, 1);
      update();
      control.focus({ preventScroll: true });
    });
    board.append(control);
  }

  reset.addEventListener('click', () => {
    selected = [];
    update();
    controls.values().next().value.focus();
  });
  update();
  section.append(board, output, reset);
  return section;
}

function grinchInterrogation() {
  const panel = evidence();
  panel.classList.add('interrogation');
  const questionText = 'Когда ты передал коробку?';
  const ask = button(questionText, 'primary interrogation-ask');
  const reply = node('blockquote', 'story-quote interrogation-reply', 'В 17:05. Даже запись в журнале есть. Не веришь — проверь.');
  reply.hidden = true;
  const present = button('Предъявить улики', 'primary interrogation-present');
  present.hidden = true;

  const proof = node('div', 'interrogation-proof');
  proof.hidden = true;
  const instruction = node('p', 'interrogation-prompt', 'Выбери две улики, которые опровергают эту версию.');
  const board = node('div', 'interrogation-evidence');
  const submit = button('Подтвердить', 'primary interrogation-submit');
  submit.disabled = true;
  const feedback = node('p', 'answer-feedback');
  feedback.setAttribute('role', 'status');

  const exhibits = [
    ['camera', 'Кадр с камеры', '06:12. Гринч уходит с коробкой.'],
    ['friend', 'Показания свидетельницы', 'Коробку передали после отметки с двойкой.'],
    ['receipt', 'Квитанция Тани', receipt.map(({ time, digit }) => time + ' — ' + digit).join(', ')],
  ];
  const selected = new Set();
  for (const [id, label, detail] of exhibits) {
    const card = button('', 'interrogation-card');
    card.setAttribute('aria-pressed', 'false');
    card.append(node('span', 'interrogation-card-title', label), node('span', 'interrogation-card-detail', detail));
    card.addEventListener('click', () => {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      card.setAttribute('aria-pressed', String(selected.has(id)));
      submit.disabled = selected.size !== 2;
      feedback.textContent = '';
    });
    board.append(card);
  }

  ask.addEventListener('click', () => {
    ask.replaceWith(node('p', 'interrogation-question', questionText));
    reply.hidden = false;
    present.hidden = false;
    present.focus();
  });
  present.addEventListener('click', () => {
    present.hidden = true;
    proof.hidden = false;
    board.firstElementChild.focus();
  });
  submit.addEventListener('click', () => {
    if (selected.size !== 2 || !selected.has('friend') || !selected.has('receipt')) {
      feedback.textContent = '«И что это доказывает?» — Гринч';
      return;
    }
    rememberEvidence('artem');
    render(true);
  });

  proof.append(instruction, board, submit, feedback);
  panel.append(ask, reply, present, proof);
  return panel;
}

function renderEvidence(id, container) {
  switch (id) {
    case 'coffee':
      if (!restored.has(id)) container.append(unlockForm(id));
      break;
    case 'tag':
      if (restored.has('tag')) {
        container.append(revealTicket());
      } else if (!restored.has(cameraClue)) {
        container.append(cameraComparison());
      } else if (!restored.has(audioClue)) {
        container.append(cameraAudio());
      } else {
        container.append(cameraEvidence());
      }
      break;
    case 'masha': {
      const panel = evidence('Квитанция');
      panel.append(receiptTable());
      container.append(
        conversation('masha', 'Бабушка Таня'),
        panel,
      );
      break;
    }
    case 'mom': {
      const panel = evidence('Выписка');
      panel.append(table(['Слово', 'Отметка'], wordRows.map(entry => [entry.word, '—'])));
      container.append(
        conversation('mom', 'Мама'),
        panel,
      );
      break;
    }
    case 'witnesses': {
      if (!restored.has(id)) {
        if (!restored.has(lightClue)) {
          container.append(flashlightEvidence());
          break;
        }
        container.append(
          conversation('dad', 'Папа'),
          unlockForm(id),
        );
        break;
      }
      const panel = evidence('Папин журнал');
      panel.classList.add('new-evidence');
      const log = table(['Код', 'Время', 'Печать', 'Вырезы'], journal.map(entry => [
        entry.code, entry.time, entry.seal, entry.notches,
      ]));
      log.classList.add('journal-table');
      panel.append(log);
      const receiptCopy = node('details', 'photo-file receipt-copy');
      receiptCopy.append(node('summary', '', 'Квитанция Тани'), receiptTable(true));
      container.append(
        panel,
        receiptCopy,
        conversation('friend', 'Снимок печати', 'Терпеть не могу её имя. В переводе с латыни оно означает то, что я тебе уж точно не отдам, — победу. Спроси у неё о печати и времени передачи.'),
      );
      const routeFound = restored.has(routeClue);
      if (!routeFound) {
        container.append(conversation('sister', 'Схема проходов', 'Надежду я тебе оставил. Любовь, так уж и быть, тоже. А третья из этой троицы утащила мою схему проходов. Звони ей.'));
      }
      const route = createRouteEvidence(routeFound, () => {
        rememberEvidence(routeClue);
        render();
        document.querySelector('.sister-route-evidence')?.focus();
      });
      route.classList.add('sister-route-evidence');
      route.tabIndex = -1;
      container.append(route);
      if (routeFound && hasCertificateAccess) {
        container.append(createCertificateEvidence({
          opened: restored.has(certificateClue),
          revealed: restored.has(revealClue),
          onOpen() {
            rememberEvidence(certificateClue);
            render();
            document.querySelector('.certificate-heading')?.focus();
          },
          onReveal() {
            rememberEvidence(revealClue);
            render();
            const form = document.querySelector('#answer')?.form;
            if (form) {
              form.tabIndex = -1;
              form.focus();
            }
          },
        }));
      }
      break;
    }
    case 'trail':
      container.append(steppingStones());
      break;
    case 'tanya': {
      if (!restored.has(id)) {
        container.append(
          conversation('tanya', 'Бабушка Наташа'),
          unlockForm(id),
        );
        break;
      }
      const note = node('blockquote', 'story-quote');
      note.classList.add('new-evidence');
      note.textContent = 'Я порвал запись и перемешал обрывки. Всё бы ничего, если бы у некоторых слов не осталось двойников. А самое интересное, как назло, осталось между ними.';
      container.append(note, paperStrips());
      break;
    }
    case 'artem':
      if (!restored.has(id)) container.append(grinchInterrogation());
      break;
  }
}

function coordinatesOf(location) {
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) return '';
  if (Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180) return '';
  return location.latitude + ', ' + location.longitude;
}

function sealedEnvelope() {
  const panel = node('section', 'sealed-envelope');
  const seal = button('', 'envelope-seal');
  const paper = node('span', 'envelope-paper');
  paper.setAttribute('aria-hidden', 'true');
  seal.append(paper, node('span', 'envelope-seal-strip', 'Сорвать пломбу'));
  const tearDistance = 64;
  let startX = null;
  let dragged = false;
  let opening = false;

  function openEnvelope() {
    if (opening) return;
    opening = true;
    seal.style.setProperty('--tear', '1');
    seal.classList.add('is-opening');
    seal.disabled = true;
    rememberEvidence('gift');
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240;
    window.setTimeout(() => render(true), duration);
  }

  seal.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    startX = event.clientX;
    dragged = false;
    seal.setPointerCapture(event.pointerId);
  });
  seal.addEventListener('pointermove', event => {
    if (startX === null || !event.isPrimary) return;
    const distance = event.clientX - startX;
    dragged ||= Math.abs(distance) > 8;
    seal.style.setProperty('--tear', String(Math.max(0, Math.min(1, distance / tearDistance))));
  });
  seal.addEventListener('pointerup', event => {
    if (startX === null || !event.isPrimary) return;
    const distance = event.clientX - startX;
    dragged ||= Math.abs(distance) > 8;
    startX = null;
    if (distance >= tearDistance) openEnvelope();
    else seal.style.removeProperty('--tear');
  });
  seal.addEventListener('pointercancel', () => {
    startX = null;
    dragged = true;
    seal.style.removeProperty('--tear');
  });
  seal.addEventListener('click', event => {
    if (!dragged || event.detail === 0) openEnvelope();
  });

  panel.append(seal);
  return panel;
}

function renderGift(container) {
  const panel = evidence();
  panel.classList.add('final-evidence');
  const coordinates = coordinatesOf(giftLocation);
  if (!coordinates) {
    panel.append(node('p', '', 'Место подарка появится здесь перед началом квеста.'));
    container.append(panel);
    return;
  }

  if (giftLocation.photo) {
    const { latitude, longitude, photo, radius, zoom } = giftLocation;
    const link = node('a', 'search-photo');
    link.href = 'https://yandex.ru/maps/?ll=' + longitude + ',' + latitude + '&z=' + zoom + '&l=sat';
    link.setAttribute('aria-label', 'Зона поиска, радиус ' + radius + ' м. Открыть в Яндекс Картах');
    const image = node('img');
    image.alt = 'Открыть место поиска в Яндекс Картах';
    image.width = 600;
    image.height = 450;
    const ring = node('span', 'search-ring');
    const metersPerPixel = 40075016.686 * Math.cos(latitude * Math.PI / 180) / (256 * 2 ** zoom);
    ring.style.width = (200 * radius / metersPerPixel / image.width) + '%';
    image.addEventListener('error', () => { link.textContent = 'Открыть в Яндекс Картах'; });
    image.src = photo;
    link.append(image, ring);
    panel.append(link);
    container.append(panel);
    return;
  }
  panel.append(node('p', 'coordinates', coordinates));
  if (typeof giftLocation.directions === 'string' && giftLocation.directions.trim()) {
    panel.append(node('p', '', giftLocation.directions.trim()));
  }
  const actions = node('div', 'final-actions');
  const map = node('a', 'primary', 'Открыть на карте');
  const url = new URL('https://www.openstreetmap.org/');
  url.searchParams.set('mlat', giftLocation.latitude);
  url.searchParams.set('mlon', giftLocation.longitude);
  url.hash = 'map=18/' + giftLocation.latitude + '/' + giftLocation.longitude;
  map.href = url.toString();
  actions.append(map);
  panel.append(actions);
  container.append(panel);
}

function answerForm(stage) {
  const form = node('form', 'answer-form');
  const label = node('label', '', stage.prompt);
  label.htmlFor = 'answer';
  const input = node('input', 'answer-input');
  input.id = 'answer';
  input.name = 'answer';
  input.inputMode = stage.numeric ? 'numeric' : 'text';
  input.maxLength = 32;
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.setAttribute('autocapitalize', 'characters');
  input.setAttribute('enterkeyhint', 'go');
  input.setAttribute('aria-describedby', 'feedback');

  const submit = node('button', 'primary', 'Дальше');
  submit.type = 'submit';
  const controls = node('div', 'answer-controls');
  controls.append(input, submit);

  const feedback = node('p', 'answer-feedback');
  feedback.id = 'feedback';
  feedback.setAttribute('role', 'status');

  input.addEventListener('input', () => {
    if (!feedback.textContent) return;
    feedback.textContent = '';
    input.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!checkAnswer(stage, input.value)) {
      feedback.textContent = input.value.trim()
        ? 'Ответ не принят.'
        : 'Введи ответ, чтобы продолжить.';
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    advance();
  });

  form.append(label, controls, feedback);
  return form;
}

function advance() {
  step = Math.min(stages.length - 1, Math.max(step + 1, savedStep()));
  try {
    localStorage.setItem(storageKey, serializeProgress(step));
  } catch {
    canSave = false;
  }
  render(true);
}

function render(focusHeading = false) {
  const stage = stages[step];
  const complete = stage.id === 'gift';

  const masthead = node('figure', 'masthead');
  const art = node('img');
  art.src = './art/film/' + stage.id + '.jpg';
  art.style.objectPosition = framePositions[stage.id] || 'center';
  art.alt = '';
  art.decoding = 'async';
  masthead.append(art);

  const content = node('div', 'case-content');
  let titleText = stage.title;
  let description = stage.description;
  const awaitingRiddle = stage.id === 'coffee' && !restored.has('coffee');
  const awaitingInterrogation = stage.id === 'artem' && !restored.has('artem');
  const sealedGift = complete && !restored.has('gift');
  if (awaitingRiddle) {
    titleText = 'Подмена';
    description = '«Ну как тебе мой подарок? Ладно, посмотрим, что у тебя получилось в последней строчке записки». — Гринч';
  } else if (stage.id === 'tag' && !restored.has('tag')) {
    if (!restored.has(cameraClue)) {
      titleText = 'Кадры с камеры';
      description = 'Гринч подменил один снимок из архива. Отметь подделку.';
    } else if (!restored.has(audioClue)) {
      titleText = 'Звуковая запись';
      description = 'Камера сохранила дорожку. Восстанови порядок звуков.';
    } else {
      titleText = 'Последний кадр';
      description = 'Камера сохранила этот снимок в конце записи.';
    }
  } else if (stage.id === 'witnesses' && !restored.has(stage.id) && !restored.has(lightClue)) {
    titleText = 'Улика на просвет';
    description = 'На тёмном снимке из прихожей осталась пометка.';
  } else if (awaitingInterrogation) {
    titleText = 'Допрос Гринча';
    description = 'Гринч согласился ответить на один вопрос.';
  } else if (stage.id === 'artem') {
    description = '«Ладно, в 17:05 передали другую коробку. У меня остался один вопрос к тебе». — Гринч';
  } else if (sealedGift) {
    titleText = 'Запечатанный конверт';
    description = 'Гринч оставил место тайника под пломбой.';
  }
  const title = node('h1', 'stage-heading', titleText);
  title.id = 'stage-title';
  title.tabIndex = -1;
  content.append(title, node('p', 'stage-description', description));

  if (sealedGift) {
    content.append(sealedEnvelope());
  } else if (complete) {
    renderGift(content);
  } else {
    const evidenceArea = node('div', 'stage-evidence');
    renderEvidence(stage.id, evidenceArea);
    content.append(evidenceArea);
    if (canAnswer(stage.id)) {
      content.append(answerForm(stage));
    }
  }

  if (complete && !sealedGift && giftLocation?.photo) {
    content.classList.add('photo-only');
    main.replaceChildren(content);
  } else {
    main.replaceChildren(masthead, content);
  }
  main.setAttribute('aria-busy', 'false');
  main.setAttribute('aria-labelledby', title.id);
  document.title = (awaitingRiddle || awaitingInterrogation || sealedGift ? titleText : stage.label) + ' — Дело № 31';
  const hasProgress = step > 0 || restored.has('coffee');
  saveState.textContent = canSave
    ? (hasProgress ? 'Прогресс сохранён' : '')
    : 'Несохранённый прогресс сбросится при обновлении страницы.';
  if (focusHeading) {
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
  }
}

window.addEventListener('storage', event => {
  if (event.key === cluesKey) {
    const current = stages[step].id;
    const awaitingAnswer = !canAnswer(current);
    const previous = restored;
    restored = new Set([...restored, ...savedEvidence()]);
    const relevant = [current, ...(sceneClues[current] ?? [])];
    if (awaitingAnswer && relevant.some(id => !previous.has(id) && restored.has(id))) {
      render();
    }
    return;
  }
  if (event.key !== storageKey) return;
  const recovered = parseProgress(event.newValue);
  if (recovered > step) {
    step = recovered;
    render(true);
  }
});

render();
