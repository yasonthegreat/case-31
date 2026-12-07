import {
  assembledMessage, checkAnswer, journal, parseProgress, receipt,
  serializeProgress, stages, strips, tiles, wordRows,
} from './quest.mjs';
import { giftLocation } from './gift.mjs';
import { contacts } from './contacts.mjs';

const storageKey = 'case-31-progress';
const cluesKey = 'case-31-restored-evidence';
const locks = {
  witnesses: { label: 'Какой пароль сказал папа?', answer: 'АРХИВ', action: 'Открыть журнал' },
  tanya: { label: 'Какая буква в середине последнего обрывка?', answer: 'Г', action: 'Восстановить' },
};
const cameraClue = 'tag-camera';
const evidenceIds = new Set([...Object.keys(locks), cameraClue, 'tag']);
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
  return !(id === 'tag' || Object.hasOwn(locks, id)) || restored.has(id);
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

function cameraScene(mirrored = false) {
  const scene = node('span', 'camera-scene');
  scene.classList.toggle('camera-scene--mirrored', mirrored);
  scene.setAttribute('role', 'img');
  scene.setAttribute('aria-label', mirrored
    ? 'Гринч несёт коробку. Ручка двери видна справа в кадре.'
    : 'Гринч несёт коробку. Ручка двери видна слева в кадре.');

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
    const side = mirrored ? 'справа' : 'слева';
    choice.setAttribute('aria-label', label + '. Ручка двери ' + side + ' в кадре.');
    choice.append(node('span', 'camera-choice-label', label), cameraScene(mirrored));
    choice.addEventListener('click', () => {
      if (!mirrored) {
        feedback.textContent = 'Сверь, с какой стороны проёма ручка у вашей двери.';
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

function cameraEvidence(findingTag = false) {
  const figure = node('figure', 'camera-evidence');
  const frame = node('div', 'camera-frame');
  const header = node('div', 'camera-header');
  const time = node('time', '', '06:12:09');
  time.dateTime = time.textContent;
  header.append(node('span', '', 'Камера у ёлки'), time);
  frame.append(cameraScene());
  figure.append(header, frame, node('figcaption', '', 'Реконструкция по фото квартиры'));

  if (findingTag) {
    frame.id = 'camera-recording';
    const zoom = button('Приблизить коробку', 'primary camera-zoom');
    zoom.setAttribute('aria-controls', frame.id);
    zoom.setAttribute('aria-expanded', 'false');
    const marker = button('', 'camera-marker');
    marker.setAttribute('aria-label', 'Осмотреть бирку на коробке');

    zoom.addEventListener('click', () => {
      const closeup = frame.classList.toggle('camera-closeup');
      zoom.setAttribute('aria-expanded', String(closeup));
      zoom.textContent = closeup ? 'Вернуться к целому кадру' : 'Приблизить коробку';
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
    figure.append(zoom);
    return figure;
  }

  const details = node('details', 'photo-file');
  details.append(node('summary', '', 'Кадр с камеры'), figure);
  return details;
}

function treeEvidence() {
  const details = node('details', 'photo-file');
  const photo = node('img', 'evidence-photo');
  photo.src = './art/evidence/tree-apartment.jpg';
  photo.alt = 'Ёлка с красными лентами, серебристыми шарами и мишурой';
  photo.width = 900;
  photo.height = 1200;
  photo.loading = 'lazy';
  details.append(node('summary', '', 'Фото ёлки'), photo);
  return details;
}

function boxEvidence() {
  const details = node('details', 'photo-file');
  const photo = node('img', 'evidence-photo');
  photo.src = './art/evidence/gilev-box.png';
  photo.alt = 'Крафтовая коробка с красной атласной лентой и большим бантом';
  photo.width = 800;
  photo.height = 800;
  photo.loading = 'lazy';
  details.append(node('summary', '', 'Посмотреть фото коробки'), photo);
  return details;
}

function conversation(id, name, topics, instruction = 'Позвони или поговори при встрече. Расспроси своими словами.') {
  const panel = evidence(name);
  panel.classList.add('role-card');
  panel.append(node('p', 'role-action', instruction));
  const phone = typeof contacts[id] === 'string' ? contacts[id].replace(/[\s()-]/g, '') : '';
  if (/^\+?\d{7,15}$/.test(phone)) {
    const call = node('a', 'call-link', 'Позвонить');
    call.href = 'tel:' + phone;
    panel.append(call);
  }
  const guide = node('details', 'role-guide');
  const leads = node('ul');
  for (const topic of topics) leads.append(node('li', '', topic));
  guide.append(node('summary', '', 'О чём спросить'), leads);
  panel.append(guide);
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
  input.placeholder = id === 'tanya' ? 'Одна буква' : 'Пароль из разговора';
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
      feedback.textContent = 'Проверь, что тебе сказали, и попробуй ещё раз.';
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    rememberEvidence(id);
    render();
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
  const output = node('p', 'strip-output', 'Клади полоски в нужном порядке.');
  output.setAttribute('role', 'status');
  const reset = button('Начать сборку заново', 'hint-toggle');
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
      output.textContent = 'Цепочка собралась. Буквы идут так: ' + [...message].join(' · ');
    } else if (selected.length === strips.length) {
      output.textContent = 'Где-то стык потерялся. Сними последнюю полоску или начни заново.';
    } else if (selected.length) {
      output.textContent = selected.map(id => strips.find(strip => strip.id === id).middle).join(' · ');
    } else {
      output.textContent = 'Клади полоски в нужном порядке.';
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

function renderEvidence(id, container) {
  switch (id) {
    case 'tag':
      if (restored.has('tag')) {
        container.append(revealTicket(), cameraEvidence(), treeEvidence(), boxEvidence());
      } else {
        container.append(restored.has(cameraClue) ? cameraEvidence(true) : cameraComparison());
      }
      break;
    case 'masha': {
      const panel = evidence('Квитанция');
      panel.append(table(['Время', 'Цифра'], receipt.map(entry => [entry.time, '—'])));
      container.append(
        conversation('masha', 'Бабушка Маша', [
          'Как у неё оказалась квитанция.',
          'Что было записано рядом со временем.',
          'Какая цифра стоит возле каждой отметки в таблице.',
        ]),
        panel,
      );
      break;
    }
    case 'mom': {
      const panel = evidence('Выписка');
      panel.append(table(['Слово', 'Номер буквы'], wordRows.map(entry => [entry.word, '—'])));
      container.append(
        conversation('mom', 'Мама', [
          'Откуда взялась выписка.',
          'Что означают пометки на полях.',
          'Какой номер буквы отмечен для каждого слова.',
        ]),
        panel,
      );
      break;
    }
    case 'witnesses': {
      if (!restored.has(id)) {
        container.append(
          conversation('dad', 'Папа', [
            'Зачем он вёл журнал коробок.',
            'По каким приметам различать записи.',
            'Как открыть журнал.',
          ]),
          unlockForm(id),
        );
        break;
      }
      const panel = evidence('Папин журнал');
      panel.classList.add('new-evidence');
      panel.append(table(['Код', 'Печать', 'Вырезы'], journal.map(entry => [entry.code, entry.seal, entry.notches])));
      container.append(
        panel,
        conversation('friend', 'Друг', [
          'Как он заметил коробку.',
          'Какую часть коробки успел разглядеть.',
          'Какой формы была печать.',
        ], 'Позвони или напиши. Расспроси своими словами.'),
        conversation('sister', 'Сестра', [
          'Как ей удалось рассмотреть бирку.',
          'Чем бирка отличалась от обычной.',
          'Сколько вырезов было на краю.',
        ], 'Позвони или напиши. Расспроси своими словами.'),
      );
      break;
    }
    case 'trail':
      container.append(steppingStones());
      break;
    case 'tanya': {
      if (!restored.has(id)) {
        container.append(
          conversation('tanya', 'Бабушка Таня', [
            'Где она нашла обрывок.',
            'Как она поняла, что он последний.',
            'Какая буква стояла посередине.',
          ]),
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
  }
}

function coordinatesOf(location) {
  if (!location || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) return '';
  if (Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180) return '';
  return location.latitude + ', ' + location.longitude;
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
  input.placeholder = stage.placeholder;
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

  const hint = button('Подсказка', 'hint-toggle');
  hint.setAttribute('aria-expanded', 'false');
  hint.setAttribute('aria-controls', 'hint');
  const hintText = node('p', 'hint-text', stage.hint);
  hintText.id = 'hint';
  hintText.hidden = true;
  hint.addEventListener('click', () => {
    hintText.hidden = !hintText.hidden;
    hint.setAttribute('aria-expanded', String(!hintText.hidden));
  });

  input.addEventListener('input', () => {
    if (!feedback.textContent) return;
    feedback.textContent = '';
    input.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!checkAnswer(stage, input.value)) {
      feedback.textContent = input.value.trim()
        ? 'Ответ не совпал. Проверь улику или открой подсказку.'
        : 'Введи ответ, чтобы продолжить.';
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    advance();
  });

  form.append(label, controls, feedback, hint, hintText);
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
  if (stage.id === 'tag' && !restored.has('tag')) {
    if (restored.has(cameraClue)) {
      titleText = 'Кадр с камеры';
      description = 'Подделка найдена. Приблизь коробку на настоящем кадре и осмотри ленту.';
    } else {
      titleText = 'Кадры с камеры';
      description = 'Гринч подменил один снимок. Посмотри, с какой стороны ручка у вашей двери, и нажми на поддельный кадр.';
    }
  }
  const title = node('h1', 'stage-heading', titleText);
  title.id = 'stage-title';
  title.tabIndex = -1;
  content.append(title, node('p', 'stage-description', description));

  if (complete) {
    renderGift(content);
  } else {
    const evidenceArea = node('div', 'stage-evidence');
    renderEvidence(stage.id, evidenceArea);
    content.append(evidenceArea);
    if (canAnswer(stage.id)) {
      content.append(answerForm(stage));
    }
  }

  main.replaceChildren(masthead, content);
  main.setAttribute('aria-busy', 'false');
  main.setAttribute('aria-labelledby', title.id);
  document.title = stage.label + ' — Дело № 31';
  saveState.textContent = canSave
    ? (step ? 'Прогресс сохранён' : '')
    : 'Сохраняется до закрытия вкладки';
  if (focusHeading) {
    window.scrollTo(0, 0);
    title.focus({ preventScroll: true });
  }
}

window.addEventListener('storage', event => {
  if (event.key === cluesKey) {
    const current = stages[step].id;
    const awaitingAnswer = !canAnswer(current);
    const comparing = current === 'tag' && !restored.has(cameraClue);
    restored = new Set([...restored, ...savedEvidence()]);
    if (awaitingAnswer && (canAnswer(current) || (comparing && restored.has(cameraClue)))) {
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

