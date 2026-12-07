export const stages = [
  {
    id: 'coffee',
    label: 'Первая улика',
    title: 'Гринч украл подарок',
    description: 'Под ёлкой осталась записка. Разгадай ребус, найди карточку и введи спрятанное на ней слово.',
    prompt: 'Какое слово спрятано на карточке?',
    placeholder: 'Слово из четырёх букв',
    hint: 'Прочитай первые буквы четырёх строк сверху вниз.',
    answers: ['СЛЕД'],
  },
  {
    id: 'tag',
    label: 'Бирка',
    title: 'Бирка со сгибами',
    description: 'Гринч оставил номер на бирке и загнул оба края. Нажми на каждую половинку, чтобы её развернуть.',
    prompt: 'Какой номер получился?',
    placeholder: 'Четыре цифры',
    hint: 'Прочитай цифры слева направо, как если бы бирка лежала на столе.',
    answers: ['5835'],
    numeric: true,
  },
  {
    id: 'masha',
    label: 'Маша',
    title: 'Квитанция от Маши',
    description: 'На сайте остались отметки времени. Цифры с квитанции знает бабушка Маша.',
    prompt: 'Запиши цифры от самой ранней отметки к самой поздней.',
    placeholder: 'Три цифры',
    hint: 'Сначала сравни часы, потом минуты.',
    answers: ['724'],
    numeric: true,
  },
  {
    id: 'mom',
    label: 'Мама',
    title: 'Мамина выписка',
    description: 'В выписке четыре слова. Мама помнит, какую букву взять из каждого.',
    prompt: 'Какое слово получилось?',
    placeholder: 'Слово из четырёх букв',
    hint: 'Используй номера, которые назвала мама. Считай буквы слева направо и читай по порядку строк.',
    answers: ['СВЕТ'],
  },
  {
    id: 'witnesses',
    label: 'Свидетели',
    title: 'Показания двух свидетелей',
    description: 'Папа хранит журнал коробок. У друга и сестры по одной примете с передачи.',
    prompt: 'Какой код указан в этой строке?',
    placeholder: 'Четыре цифры',
    hint: 'У двух строк совпадает форма печати. Сравни количество вырезов на бирке.',
    answers: ['4268'],
    numeric: true,
  },
  {
    id: 'trail',
    label: 'След',
    title: 'Два слова вперемешку',
    description: 'Гринч вплёл одно слово в другое. Буквы каждого слова остались в исходном порядке.',
    prompt: 'Какое слово останется, если убрать буквы слова «СЛЕД»?',
    placeholder: 'Слово из четырёх букв',
    hint: 'Буквы слова «СЛЕД» идут через одну, начиная с первой.',
    answers: ['КЛЮЧ'],
  },
  {
    id: 'tanya',
    label: 'Таня',
    title: 'Разорванная запись',
    description: 'Нашлись обрывки записки Гринча. Последний остался у бабушки Тани.',
    prompt: 'Какое слово дают средние буквы собранной цепочки?',
    placeholder: 'Слово из четырёх букв',
    hint: 'Справа на первой полоске снежинка. У следующей полоски снежинка должна быть слева.',
    answers: ['СНЕГ'],
  },
  {
    id: 'artem',
    label: 'Утренний пароль',
    title: 'Утренний пароль',
    description: 'Гринч подслушал кое-что знакомое и оставил последнее сообщение.',
    prompt: 'Кто приходит по утрам к Артёму?',
    placeholder: 'Одно слово',
    hint: 'Вспомни, что Артём слышит по утрам.',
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
  { code: '1763', seal: 'Круглая', notches: 2 },
  { code: '6327', seal: 'Треугольная', notches: 1 },
  { code: '4268', seal: 'Круглая', notches: 1 },
  { code: '8514', seal: 'Квадратная', notches: 0 },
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

