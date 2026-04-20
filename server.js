'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'responses.json');

const VALID_AREAS = ['north', 'east', 'south', 'west'];
const VALID_FOODS = ['seafood', 'yakitori', 'local', 'italian', 'korean'];

app.use(express.json());
app.use(express.static(__dirname, { index: 'index.html' }));

function readData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

app.get('/api/responses', (req, res) => {
  res.json(readData());
});

app.post('/api/response', (req, res) => {
  const { name, dates, area, food } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'お名前を入力してください' });
  }
  if (!Array.isArray(dates) || dates.length === 0) {
    return res.status(400).json({ error: '参加できる日を選択してください' });
  }
  if (!VALID_AREAS.includes(area)) {
    return res.status(400).json({ error: '希望エリアを選択してください' });
  }
  if (!VALID_FOODS.includes(food)) {
    return res.status(400).json({ error: '希望のごはんを選択してください' });
  }

  const validDates = dates.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 60);
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    name: name.trim().slice(0, 50),
    dates: validDates,
    area,
    food,
    ts: Date.now(),
  };

  const data = readData();
  data.push(entry);
  writeData(data);
  res.json({ success: true, entry });
});

app.delete('/api/response/:id', (req, res) => {
  const data = readData().filter(x => x.id !== req.params.id);
  writeData(data);
  res.json({ success: true });
});

app.delete('/api/responses', (req, res) => {
  writeData([]);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`飲み会スケジューラー起動中: http://localhost:${PORT}`);
});
