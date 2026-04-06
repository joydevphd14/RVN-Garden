let todos = [];
let filter = 'all';
let sort = 'createdAt-desc';

const list = document.getElementById('todo-list');
const emptyMsg = document.getElementById('empty-msg');
const stats = document.getElementById('stats');
const form = document.getElementById('add-form');
const titleInput = document.getElementById('title-input');
const priorityInput = document.getElementById('priority-input');
const dueInput = document.getElementById('due-input');
const sortSelect = document.getElementById('sort-select');
const clearBtn = document.getElementById('clear-btn');

// --- API helpers ---

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Request failed');
  }
  if (res.status === 204) return null;
  return res.json();
}

async function loadTodos() {
  todos = await api('GET', '/api/todos');
  render();
}

async function addTodo(title, priority, dueDate) {
  const todo = await api('POST', '/api/todos', { title, priority, dueDate: dueDate || null });
  todos.push(todo);
  render();
}

async function toggleTodo(id) {
  const todo = todos.find(t => t.id === id);
  const updated = await api('PATCH', `/api/todos/${id}`, { completed: !todo.completed });
  Object.assign(todo, updated);
  render();
}

async function updateTitle(id, title) {
  if (!title.trim()) return;
  const updated = await api('PATCH', `/api/todos/${id}`, { title: title.trim() });
  Object.assign(todos.find(t => t.id === id), updated);
  render();
}

async function deleteTodo(id) {
  await api('DELETE', `/api/todos/${id}`);
  todos = todos.filter(t => t.id !== id);
  render();
}

async function clearCompleted() {
  await api('DELETE', '/api/todos');
  todos = todos.filter(t => !t.completed);
  render();
}

// --- Render ---

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function sortedFiltered() {
  let items = todos.filter(t => {
    if (filter === 'active') return !t.completed;
    if (filter === 'completed') return t.completed;
    return true;
  });

  items.sort((a, b) => {
    if (sort === 'createdAt-asc') return new Date(a.createdAt) - new Date(b.createdAt);
    if (sort === 'createdAt-desc') return new Date(b.createdAt) - new Date(a.createdAt);
    if (sort === 'priority') return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (sort === 'dueDate') {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    }
    return 0;
  });
  return items;
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-');
  return `${m}/${d}/${y}`;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date(new Date().toDateString());
}

function render() {
  const items = sortedFiltered();
  const total = todos.length;
  const done = todos.filter(t => t.completed).length;
  stats.textContent = `${done} / ${total} completed`;

  clearBtn.disabled = done === 0;

  if (items.length === 0) {
    list.innerHTML = '';
    emptyMsg.hidden = false;
    return;
  }
  emptyMsg.hidden = true;

  list.innerHTML = '';
  items.forEach(todo => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (todo.completed ? ' completed' : '');
    li.dataset.priority = todo.priority;

    const dueFmt = formatDate(todo.dueDate);
    const overdue = !todo.completed && isOverdue(todo.dueDate);

    li.innerHTML = `
      <input type="checkbox" ${todo.completed ? 'checked' : ''} aria-label="Mark complete" />
      <div class="todo-body">
        <span class="todo-title" contenteditable="false" spellcheck="false">${escHtml(todo.title)}</span>
        <div class="todo-meta">
          <span class="priority-badge ${todo.priority}">${todo.priority}</span>
          ${dueFmt ? `<span class="due-date ${overdue ? 'overdue' : ''}">Due: ${dueFmt}${overdue ? ' !' : ''}</span>` : ''}
          <span>${new Date(todo.createdAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div class="todo-actions">
        <button class="icon-btn edit" title="Edit" aria-label="Edit task">&#9998;</button>
        <button class="icon-btn delete" title="Delete" aria-label="Delete task">&#128465;</button>
      </div>
    `;

    const cb = li.querySelector('input[type="checkbox"]');
    cb.addEventListener('change', () => toggleTodo(todo.id));

    const titleEl = li.querySelector('.todo-title');
    const editBtn = li.querySelector('.icon-btn.edit');

    editBtn.addEventListener('click', () => {
      const editing = titleEl.contentEditable === 'true';
      if (editing) {
        titleEl.contentEditable = 'false';
        editBtn.textContent = '✏️';
        editBtn.innerHTML = '&#9998;';
        updateTitle(todo.id, titleEl.textContent);
      } else {
        titleEl.contentEditable = 'true';
        titleEl.focus();
        // Move cursor to end
        const range = document.createRange();
        range.selectNodeContents(titleEl);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        editBtn.innerHTML = '&#10003;';
      }
    });

    titleEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); editBtn.click(); }
      if (e.key === 'Escape') {
        titleEl.contentEditable = 'false';
        titleEl.textContent = todo.title;
        editBtn.innerHTML = '&#9998;';
      }
    });

    li.querySelector('.icon-btn.delete').addEventListener('click', () => deleteTodo(todo.id));

    list.appendChild(li);
  });
}

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// --- Events ---

form.addEventListener('submit', async e => {
  e.preventDefault();
  const title = titleInput.value;
  const priority = priorityInput.value;
  const dueDate = dueInput.value || null;
  titleInput.value = '';
  dueInput.value = '';
  await addTodo(title, priority, dueDate);
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

sortSelect.addEventListener('change', () => {
  sort = sortSelect.value;
  render();
});

clearBtn.addEventListener('click', () => {
  if (confirm('Remove all completed tasks?')) clearCompleted();
});

// --- Init ---
loadTodos();
