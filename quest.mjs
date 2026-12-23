export const stages = [
  {
    id: 'coffee',
    label: 'Первая улика',
    title: 'Карточка за банкой',
    description: 'Ответ на ребус указывает, где искать карточку. На ней Гринч спрятал пароль.',
    prompt: 'Пароль с карточки',
    answers: ['СЛЕД'],
  },
  {
    id: 'tag',
    label: 'Бирка',
    title: 'Бирка со сгибами',
    description: 'На ленте коробки осталась бумажная бирка.',
    prompt: 'Номер бирки',
    answers: ['5835'],
    numeric: true,
  },
  {
    id: 'masha',
    label: 'Таня',
    title: 'Квитанция от Тани',
    description: 'Коробку забрали. У бабушки Тани осталась квитанция о передаче.',
    prompt: 'Номер передачи',
    answers: ['724'],
    numeric: true,
  },
  {
    id: 'mom',
    label: 'Мама',
    title: 'Мамина выписка',
    description: 'Через дом прошли две похожие коробки. Мама сохранила выписку о передаче.',
    prompt: 'Слово из выписки',
    answers: ['СВЕТ'],
  },
  {
    id: 'witnesses',
    label: 'Свидетели',
    title: 'Показания двух свидетелей',
    description: 'У папы остался журнал передач. На полях Гринч оставил две пометки.',
    prompt: 'Код из журнала',
    answers: ['4268'],
    numeric: true,
  },
  {
    id: 'trail',
    label: 'След',
    title: 'Строка на плитках',
    description: 'Гринч оставил на плитках строку. Одно слово в ней уже встречалось тебе сегодня.',
    prompt: 'Пароль Гринча',
    answers: ['КЛЮЧ'],
  },
  {
    id: 'tanya',
    label: 'Наташа',
    title: 'Разорванная запись',
    description: 'Гринч порвал записку. Последний обрывок остался у бабушки Наташи.',
    prompt: 'Слово из записки',
    answers: ['СНЕГ'],
  },
  {
    id: 'artem',
    label: 'Утренний пароль',
    title: 'Утренний пароль',
    description: 'Гринч подслушал кое-что знакомое и оставил последнее сообщение.',
    prompt: 'Кто приходит по утрам к Артёму?',
    answers: ['ВСТАВАЙ', 'ВСТАВАЙ!'],
  },
  {
    id: 'gift',
    label: 'Тайник',
    title: 'Координаты подарка',
    description: 'Последняя улика привела к тайнику Гринча.',
    answers: [],
  },
];

export const receipt = [
  { time: '18:40', digit: 4 },
  { time: '17:05', digit: 7 },
  { time: '18:10', digit: 2 },
];

export const wordRows = [
  { word: 'КАССА', index: 3 },
  { word: 'ДВЕРЬ', index: 2 },
  { word: 'СНЕГ', index: 3 },
  { word: 'БИЛЕТ', index: 5 },
];

export const journal = [
  { code: '1763', time: '17:05', seal: 'Круглая', notches: 1 },
  { code: '6327', time: '18:40', seal: 'Треугольная', notches: 1 },
  { code: '4268', time: '18:40', seal: 'Круглая', notches: 1 },
  { code: '8514', time: '18:40', seal: 'Круглая', notches: 2 },
];

export const tiles = ['С', 'К', 'Л', 'Л', 'Е', 'Ю', 'Д', 'Ч'];

export const strips = [
  { id: 'lamp', left: 'ФОНАРЬ', middle: 'Е', right: 'КЛЮЧ' },
  { id: 'start', left: 'НАЧАЛО', middle: 'С', right: 'СНЕЖИНКА' },
  { id: 'key', left: 'КЛЮЧ', middle: 'Г', right: 'КОНЕЦ' },
  { id: 'snowflake', left: 'СНЕЖИНКА', middle: 'Н', right: 'ФОНАРЬ' },
];

const progressVersion = 1;

function validStep(step) {
  return Number.isInteger(step) && step >= 0 && step < stages.length;
}

export function parseProgress(raw) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.version === progressVersion && validStep(saved.step)) {
      return saved.step;
    }
  } catch {
    return 0;
  }
  return 0;
}

export function serializeProgress(step) {
  return JSON.stringify({
    version: progressVersion,
    step: validStep(step) ? step : 0,
  });
}

export function checkAnswer(stage, input) {
  if (!stage || typeof input !== 'string') return false;

  const answer = input.trim().normalize('NFC').toUpperCase();
  if (stage.numeric) {
    return stage.answers.includes(answer.replace(/\p{Zs}/gu, ''));
  }

  return stage.answers.some(expected => {
    if (answer === expected) return true;
    return expected.includes('Ё') && answer.replaceAll('Ё', 'Е') === expected.replaceAll('Ё', 'Е');
  });
}

export function assembledMessage(selectedIds) {
  if (!Array.isArray(selectedIds) || selectedIds.length !== strips.length ||
      new Set(selectedIds).size !== strips.length) {
    return '';
  }

  let nextEdge = 'НАЧАЛО';
  let message = '';
  for (const id of selectedIds) {
    const strip = strips.find(candidate => candidate.id === id);
    if (!strip || strip.left !== nextEdge) return '';
    message += strip.middle;
    nextEdge = strip.right;
  }
  return nextEdge === 'КОНЕЦ' ? message : '';
}

