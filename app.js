'use strict';

// ── 定数 ──────────────────────────────────────────────────────────
const AREAS = {
  north:  { label: '都心・北部', desc: '銀座・池袋・秋葉原', icon: '🏢', tabelogArea: '銀座・池袋・秋葉原' },
  east:   { label: '東部',       desc: '上野・浅草・錦糸町', icon: '🏯', tabelogArea: '上野・浅草・錦糸町' },
  west:   { label: '西部',       desc: '新宿・渋谷・中野',   icon: '🏙️', tabelogArea: '新宿・渋谷' },
  south:  { label: '南部',       desc: '六本木・品川・恵比寿', icon: '🗼', tabelogArea: '六本木・品川・恵比寿' },
};

const FOODS = {
  seafood:  { label: '海鮮居酒屋', emoji: '🐟', keyword: '海鮮居酒屋' },
  yakitori: { label: '焼き鳥',     emoji: '🍗', keyword: '焼き鳥' },
  local:    { label: '郷土料理',   emoji: '🍲', keyword: '郷土料理' },
  italian:  { label: 'イタリアン', emoji: '🍝', keyword: 'イタリアン' },
  korean:   { label: '韓国料理',   emoji: '🥩', keyword: '韓国料理' },
};

// 食べログ検索URL生成（エリア名・ジャンルキーワードで検索）
function tabelogUrl(areaLabel, foodKeyword) {
  const q = encodeURIComponent(`${areaLabel} ${foodKeyword}`);
  return `https://tabelog.com/rstLst/?vs=1&sa=${encodeURIComponent(areaLabel)}&sk=${encodeURIComponent(foodKeyword)}&lid=top_navi`;
}

// ── ストレージ ─────────────────────────────────────────────────────
const store = {
  get: () => JSON.parse(localStorage.getItem('dps_votes') || '[]'),
  set: v => localStorage.setItem('dps_votes', JSON.stringify(v)),
};
let votes = store.get();

// ── ユーティリティ ─────────────────────────────────────────────────
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2500);
}
function dateLabel(d) {
  const dt = new Date(d + 'T00:00:00');
  const wd = ['日','月','火','水','木','金','土'][dt.getDay()];
  return `${dt.getMonth()+1}/${dt.getDate()}(${wd})`;
}
function isPast(dateStr) {
  const today = new Date(); today.setHours(0,0,0,0);
  return new Date(dateStr + 'T00:00:00') < today;
}

// ── タブ切り替え ────────────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'result') renderResult();
    if (btn.dataset.tab === 'admin')  renderAdmin();
  });
});

// ── 確認ダイアログ ──────────────────────────────────────────────────
let confirmCb = null;
function confirm(msg, cb) {
  document.getElementById('confirm-msg').textContent = msg;
  confirmCb = cb;
  document.getElementById('modal-confirm').classList.remove('hidden');
}
document.getElementById('confirm-ok').addEventListener('click', () => {
  document.getElementById('modal-confirm').classList.add('hidden');
  if (confirmCb) confirmCb();
});
document.getElementById('confirm-cancel').addEventListener('click', () => {
  document.getElementById('modal-confirm').classList.add('hidden');
});
document.getElementById('modal-confirm').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
});

// ── 日程カレンダー ──────────────────────────────────────────────────
let dpYear = new Date().getFullYear();
let dpMonth = new Date().getMonth();
let selectedDates = new Set();

function renderDP() {
  const label = document.getElementById('dp-month-label');
  label.textContent = `${dpYear}年 ${dpMonth+1}月`;

  const today = new Date(); today.setHours(0,0,0,0);
  const firstDay = new Date(dpYear, dpMonth, 1).getDay();
  const daysInMonth = new Date(dpYear, dpMonth+1, 0).getDate();
  const daysInPrev = new Date(dpYear, dpMonth, 0).getDate();

  const wds = ['日','月','火','水','木','金','土'];
  let html = `<div class="dp-weekdays">${wds.map((w,i)=>`<div class="dp-weekday">${w}</div>`).join('')}</div><div class="dp-days">`;

  let cells = [];
  for (let i = firstDay-1; i >= 0; i--) cells.push({ day: daysInPrev-i, cur: false });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, cur: true });
  while (cells.length % 7) cells.push({ day: cells.length - daysInMonth - firstDay + 1, cur: false });

  cells.forEach((cell, idx) => {
    const wd = idx % 7;
    if (!cell.cur) { html += `<div class="dp-day other-month">${cell.day}</div>`; return; }
    const ds = `${dpYear}-${String(dpMonth+1).padStart(2,'0')}-${String(cell.day).padStart(2,'0')}`;
    const past = new Date(ds+'T00:00:00') < today;
    const isToday = new Date(ds+'T00:00:00').getTime() === today.getTime();
    const sel = selectedDates.has(ds);
    const cls = ['dp-day',
      past ? 'past' : '',
      isToday ? 'today' : '',
      sel ? 'selected' : '',
      wd === 0 ? 'sun' : wd === 6 ? 'sat' : '',
    ].filter(Boolean).join(' ');
    html += `<div class="${cls}" data-date="${ds}">${cell.day}</div>`;
  });

  html += '</div>';
  document.getElementById('dp-grid').innerHTML = html;

  document.querySelectorAll('#dp-grid .dp-day[data-date]').forEach(el => {
    el.addEventListener('click', () => {
      const d = el.dataset.date;
      if (el.classList.contains('past')) return;
      if (selectedDates.has(d)) selectedDates.delete(d);
      else selectedDates.add(d);
      renderDP();
      renderSelectedChips();
    });
  });
}

function renderSelectedChips() {
  const sorted = [...selectedDates].sort();
  document.getElementById('dp-selected').innerHTML = sorted.length
    ? sorted.map(d => `<span class="date-chip">${dateLabel(d)}</span>`).join('')
    : '<span style="color:var(--text-muted);font-size:.85rem">日付を選択してください</span>';
}

document.getElementById('dp-prev').addEventListener('click', () => {
  dpMonth--; if (dpMonth < 0) { dpMonth = 11; dpYear--; }
  renderDP();
});
document.getElementById('dp-next').addEventListener('click', () => {
  dpMonth++; if (dpMonth > 11) { dpMonth = 0; dpYear++; }
  renderDP();
});

// ── エリア選択 ──────────────────────────────────────────────────────
let selectedArea = null;
document.querySelectorAll('.area-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.area-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedArea = card.dataset.area;
  });
});

// ── ごはん選択 ──────────────────────────────────────────────────────
let selectedFood = null;
document.querySelectorAll('.food-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.food-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedFood = card.dataset.food;
  });
});

// ── フォーム送信 ────────────────────────────────────────────────────
document.getElementById('btn-submit').addEventListener('click', () => {
  const name = document.getElementById('input-name').value.trim();
  if (!name) { toast('⚠️ お名前を入力してください'); return; }
  if (selectedDates.size === 0) { toast('⚠️ 参加できる日を1日以上選んでください'); return; }
  if (!selectedArea) { toast('⚠️ 希望エリアを選択してください'); return; }
  if (!selectedFood) { toast('⚠️ 希望のごはんを選択してください'); return; }

  const vote = {
    id: uid(),
    name,
    dates: [...selectedDates].sort(),
    area: selectedArea,
    food: selectedFood,
    ts: Date.now(),
  };
  votes.push(vote);
  store.set(votes);

  // フォームリセット
  document.getElementById('input-name').value = '';
  selectedDates.clear();
  selectedArea = null;
  selectedFood = null;
  document.querySelectorAll('.area-card, .food-card').forEach(c => c.classList.remove('selected'));
  renderDP();
  renderSelectedChips();
  renderVoterList();
  toast(`✅ ${name} さんの回答を登録しました`);
});

// ── 登録者チップ ────────────────────────────────────────────────────
function renderVoterList() {
  document.getElementById('voter-count').textContent = votes.length;
  document.getElementById('voter-chips').innerHTML = votes.length
    ? votes.map(v => `<span class="voter-chip">👤 ${esc(v.name)}</span>`).join('')
    : '<span style="color:var(--text-muted);font-size:.85rem">まだ登録者がいません</span>';
}

// ── 集計結果 ────────────────────────────────────────────────────────
function tally(arr) {
  const map = {};
  arr.forEach(v => { map[v] = (map[v] || 0) + 1; });
  return Object.entries(map).sort((a,b) => b[1]-a[1]);
}

function renderResult() {
  if (votes.length === 0) {
    document.getElementById('result-empty').classList.remove('hidden');
    document.getElementById('result-content').classList.add('hidden');
    return;
  }
  document.getElementById('result-empty').classList.add('hidden');
  document.getElementById('result-content').classList.remove('hidden');

  // ── 日程集計 ────────────────────────────────────────────────────
  const dateCounts = tally(votes.flatMap(v => v.dates));
  const maxDateVotes = dateCounts[0]?.[1] || 1;
  document.getElementById('result-dates').innerHTML = dateCounts.slice(0, 10).map(([d, cnt], i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
    const cls = i === 0 ? 'top1' : i <= 2 ? 'top2' : '';
    return `<div class="date-result-chip ${cls}">
      <div class="date-medal">${medal}</div>
      <div class="date-result-chip-date">${dateLabel(d)}</div>
      <div class="date-result-chip-count">${cnt}票</div>
    </div>`;
  }).join('') || '<span style="color:var(--text-muted)">データなし</span>';

  // ── エリア集計 ───────────────────────────────────────────────────
  const areaCounts = tally(votes.map(v => v.area));
  const maxArea = areaCounts[0]?.[1] || 1;
  document.getElementById('result-areas').innerHTML = areaCounts.map(([id, cnt], i) => {
    const area = AREAS[id];
    const pct = Math.round(cnt / maxArea * 100);
    const isWin = i === 0;
    return `<div class="result-bar-row">
      <div class="result-bar-label">${area.icon} ${area.label}</div>
      <div class="result-bar-track">
        <div class="result-bar-fill ${isWin ? 'winner' : ''}" style="width:${pct}%">
          ${pct >= 15 ? `<span class="result-bar-num">${cnt}票</span>` : ''}
        </div>
      </div>
      ${pct < 15 ? `<span class="result-bar-num-outside">${cnt}票</span>` : ''}
    </div>`;
  }).join('');

  // ── ごはん集計 ──────────────────────────────────────────────────
  const foodCounts = tally(votes.map(v => v.food));
  const maxFood = foodCounts[0]?.[1] || 1;
  document.getElementById('result-foods').innerHTML = foodCounts.map(([id, cnt], i) => {
    const food = FOODS[id];
    const pct = Math.round(cnt / maxFood * 100);
    const isWin = i === 0;
    return `<div class="result-bar-row">
      <div class="result-bar-label">${food.emoji} ${food.label}</div>
      <div class="result-bar-track">
        <div class="result-bar-fill ${isWin ? 'winner' : ''}" style="width:${pct}%">
          ${pct >= 15 ? `<span class="result-bar-num">${cnt}票</span>` : ''}
        </div>
      </div>
      ${pct < 15 ? `<span class="result-bar-num-outside">${cnt}票</span>` : ''}
    </div>`;
  }).join('');

  // ── 食べログリンク ──────────────────────────────────────────────
  const winArea = areaCounts[0]?.[0];
  const winFood = foodCounts[0]?.[0];
  const winDate = dateCounts[0]?.[0];

  if (winArea && winFood) {
    const area = AREAS[winArea];
    const food = FOODS[winFood];

    document.getElementById('tabelog-winner').innerHTML = `
      <div class="tabelog-winner-item">
        <span class="tabelog-winner-badge">エリア</span>
        <span class="tabelog-winner-val">${area.icon} ${area.label}</span>
      </div>
      <span style="color:var(--border);font-size:1.2rem">＋</span>
      <div class="tabelog-winner-item">
        <span class="tabelog-winner-badge">ごはん</span>
        <span class="tabelog-winner-val">${food.emoji} ${food.label}</span>
      </div>
      ${winDate ? `<span style="color:var(--border);font-size:1.2rem">＋</span>
      <div class="tabelog-winner-item">
        <span class="tabelog-winner-badge">日程</span>
        <span class="tabelog-winner-val">📅 ${dateLabel(winDate)}</span>
      </div>` : ''}
    `;

    // 代表エリアごとに食べログリンク生成
    const areaSubAreas = area.tabelogArea.split('・');
    document.getElementById('tabelog-links').innerHTML = areaSubAreas.map(sub => {
      const url = tabelogUrl(sub, food.keyword);
      return `<a href="${url}" target="_blank" rel="noopener" class="tabelog-link-btn">
        <span class="tbl-logo">食べログ</span>
        ${food.emoji} ${food.label}（${sub}）で検索
      </a>`;
    }).join('');
  }
}

// ── 管理タブ ─────────────────────────────────────────────────────────
function renderAdmin() {
  const list = document.getElementById('admin-list');
  if (votes.length === 0) {
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">📋</div><p>登録データがありません</p></div>';
    return;
  }
  list.innerHTML = votes.map(v => {
    const area = AREAS[v.area];
    const food = FOODS[v.food];
    return `<div class="admin-item">
      <div class="admin-item-body">
        <div class="admin-item-name">👤 ${esc(v.name)}</div>
        <div class="admin-item-meta">
          <span class="admin-tag">${area.icon} ${area.label}</span>
          <span class="admin-tag">${food.emoji} ${food.label}</span>
          <span class="admin-tag">📅 ${v.dates.length}日選択</span>
          <span style="color:var(--text-muted)">${v.dates.map(dateLabel).join(' / ')}</span>
        </div>
      </div>
      <button class="btn btn-danger btn-sm" onclick="deleteVote('${v.id}')">削除</button>
    </div>`;
  }).join('');
}

window.deleteVote = id => {
  const v = votes.find(x => x.id === id);
  confirm(`${v?.name || ''} さんの回答を削除しますか？`, () => {
    votes = votes.filter(x => x.id !== id);
    store.set(votes);
    renderAdmin();
    renderVoterList();
    toast('削除しました');
  });
};

document.getElementById('btn-reset-all').addEventListener('click', () => {
  if (votes.length === 0) { toast('データがありません'); return; }
  confirm(`全${votes.length}件のデータを削除しますか？この操作は取り消せません。`, () => {
    votes = [];
    store.set(votes);
    renderAdmin();
    renderVoterList();
    toast('全データを削除しました');
  });
});

// ── 初期描画 ─────────────────────────────────────────────────────────
renderDP();
renderSelectedChips();
renderVoterList();
