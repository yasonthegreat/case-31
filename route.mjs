const rooms = ['Вход', 'Часы', 'Ёлка', 'Весы', 'Лента', 'Стол', 'Ящики', 'Лампа', 'Стеллаж'];
const start = 0;
const target = 8;
const routeStorageKey = 'case-31-sister-route';
const openPassages = new Set(['0:1', '1:2', '1:4', '3:4', '4:5', '3:6', '6:7', '7:8']);
const directions = { 1: 'right', 3: 'down', '-1': 'left', '-3': 'up' };

function element(tag, className, text = '') {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
}

function button(text, className) {
  const item = element('button', className, text);
  item.type = 'button';
  return item;
}

function areNeighbors(first, second) {
  const columns = Math.abs(first % 3 - second % 3);
  const rows = Math.abs(Math.floor(first / 3) - Math.floor(second / 3));
  return columns + rows === 1;
}

function savedPath() {
  try {
    const path = JSON.parse(localStorage.getItem(routeStorageKey));
    if (Array.isArray(path) && path[0] === start && path.length <= rooms.length &&
        new Set(path).size === path.length &&
        path.every((room, index) => Number.isInteger(room) && room >= 0 && room < rooms.length &&
          (index === 0 || areNeighbors(path[index - 1], room)))) {
      return path;
    }
  } catch {
    // A blocked or unavailable browser store leaves the route usable in this tab.
  }
  return [start];
}

function savePath(path) {
  try {
    if (path.length > 1) localStorage.setItem(routeStorageKey, JSON.stringify(path));
    else localStorage.removeItem(routeStorageKey);
  } catch {
    // Drawing and checking the route do not depend on storage.
  }
}

export function createRouteEvidence(solved, onSolved) {
  const panel = element('section', 'route-evidence evidence');
  if (solved) {
    panel.append(
      element('h2', 'evidence-title', 'Накладная'),
      element('p', 'route-clue', 'На бирке коробки один вырез.'),
    );
    return panel;
  }

  const title = element('h2', 'evidence-title', 'Маршрут коробки');
  const instruction = element(
    'p',
    'route-instruction',
    'Проведи коробку через соседние комнаты от входа до стеллажа. Какие проходы открыты, знает сестра.',
  );
  const board = element('div', 'route-map');
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', 'Схема сортировочной');
  const actions = element('div', 'route-actions');
  const submit = button('Проверить маршрут', 'primary route-submit');
  const reset = button('Сбросить маршрут', 'strip-reset route-reset');
  const feedback = element('p', 'answer-feedback route-feedback');
  feedback.setAttribute('role', 'status');
  const path = savedPath();
  const nodes = rooms.map((room, index) => {
    const cell = button('', 'route-node');
    cell.dataset.room = String(index);
    cell.append(element('span', 'route-name', room));
    if (index === start || index === target) {
      cell.dataset.endpoint = index === start ? 'start' : 'target';
      cell.append(element('span', 'route-endpoint', index === start ? 'Старт' : 'Цель'));
    }
    return cell;
  });

  function renderPath() {
    nodes.forEach((cell, room) => {
      const index = path.indexOf(room);
      cell.setAttribute('aria-pressed', String(index >= 0));
      if (index >= 0 && index < path.length - 1) {
        cell.dataset.next = directions[path[index + 1] - room];
      } else {
        delete cell.dataset.next;
      }
    });
    submit.disabled = path.at(-1) !== target;
    reset.disabled = path.length === 1;
    feedback.textContent = '';
  }

  function select(cell) {
    const room = Number(cell.dataset.room);
    const previous = path.at(-1);
    if (room === previous) return;
    const position = path.indexOf(room);
    if (position >= 0) {
      path.length = position + 1;
    } else if (areNeighbors(previous, room)) {
      path.push(room);
    } else {
      return;
    }
    savePath(path);
    renderPath();
  }

  function roomAt(node) {
    const cell = node?.closest('.route-node');
    return cell && board.contains(cell) ? cell : null;
  }

  let gesture = null;
  let suppressClick = false;
  board.addEventListener('pointerdown', event => {
    const cell = roomAt(event.target);
    if (!cell || event.button !== 0 || event.isPrimary === false) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, first: cell, last: cell, dragging: false };
  });

  function draw(event) {
    if (!gesture || gesture.id !== event.pointerId) return;
    if (!gesture.dragging) {
      if (event.pointerType === 'mouse' && event.buttons === 0) {
        gesture = null;
        return;
      }
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 7) return;
      gesture.dragging = true;
      suppressClick = true;
      board.setPointerCapture(event.pointerId);
      select(gesture.first);
    }
    const cell = roomAt(document.elementFromPoint(event.clientX, event.clientY));
    if (cell && cell !== gesture.last) {
      gesture.last = cell;
      select(cell);
    }
  }

  board.addEventListener('pointermove', draw);
  board.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.dragging) draw(event);
    gesture = null;
  });
  board.addEventListener('pointercancel', event => {
    if (gesture?.id === event.pointerId) gesture = null;
  });
  board.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) {
      suppressClick = false;
      return;
    }
    const cell = roomAt(event.target);
    if (cell) select(cell);
  });

  reset.addEventListener('click', () => {
    path.length = 1;
    savePath(path);
    renderPath();
    nodes[start].focus();
  });
  submit.addEventListener('click', () => {
    if (path.at(-1) !== target) return;
    const open = path.slice(1).every((room, index) => {
      const previous = path[index];
      return openPassages.has(Math.min(previous, room) + ':' + Math.max(previous, room));
    });
    if (!open) {
      feedback.textContent = 'По этому маршруту коробка не пройдёт.';
      return;
    }
    submit.disabled = true;
    savePath([]);
    onSolved();
  });

  board.append(...nodes);
  actions.append(submit, reset);
  panel.append(title, instruction, board, actions, feedback);
  renderPath();
  return panel;
}
