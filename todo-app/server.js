const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'todos.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize data file
function readTodos() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ todos: [] }, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeTodos(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// GET all todos
app.get('/api/todos', (req, res) => {
  const data = readTodos();
  res.json(data.todos);
});

// POST create todo
app.post('/api/todos', (req, res) => {
  const { title, priority = 'medium', dueDate = null } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }
  const data = readTodos();
  const todo = {
    id: crypto.randomUUID(),
    title: title.trim(),
    completed: false,
    priority,
    dueDate,
    createdAt: new Date().toISOString(),
  };
  data.todos.push(todo);
  writeTodos(data);
  res.status(201).json(todo);
});

// PATCH update todo
app.patch('/api/todos/:id', (req, res) => {
  const data = readTodos();
  const idx = data.todos.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data.todos[idx] = { ...data.todos[idx], ...req.body };
  writeTodos(data);
  res.json(data.todos[idx]);
});

// DELETE todo
app.delete('/api/todos/:id', (req, res) => {
  const data = readTodos();
  const idx = data.todos.findIndex(t => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data.todos.splice(idx, 1);
  writeTodos(data);
  res.status(204).send();
});

// DELETE all completed
app.delete('/api/todos', (req, res) => {
  const data = readTodos();
  data.todos = data.todos.filter(t => !t.completed);
  writeTodos(data);
  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Todo app running at http://localhost:${PORT}`);
});
