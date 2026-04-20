'use strict';

// ── Storage helpers ──────────────────────────────────────────────
const storage = {
  get: key => JSON.parse(localStorage.getItem(key) || '[]'),
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
};

let events = storage.get('dps_events');
let venues = storage.get('dps_venues');
let confirmCallback = null;

// ── Utility ──────────────────────────────────────────────────────
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function saveEvents() { storage.set('dps_events', events); }
function saveVenues() { storage.set('dps_venues', venues); }

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 2500);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`;
}

function getMonthDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return {
    month: (d.getMonth()+1) + '月',
    day: d.getDate(),
    weekday: ['日','月','火','水','木','金','土'][d.getDay()],
  };
}

function isUpcoming(dateStr) {
  return new Date(dateStr + 'T00:00:00') >= new Date(new Date().toDateString());
}

// ── Tab navigation ───────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    const tab = document.getElementById('tab-' + btn.dataset.tab);
    tab.classList.add('active');
    if (btn.dataset.tab === 'calendar') renderCalendar();
  });
});

// ── Modal helpers ────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

document.querySelectorAll('[data-modal]').forEach(el => {
  el.addEventListener('click', () => closeModal(el.dataset.modal));
});

// Close on backdrop click
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', e => {
    if (e.target === modal) closeModal(modal.id);
  });
});

// ── Confirm modal ────────────────────────────────────────────────
function confirm(message, cb) {
  document.getElementById('confirm-message').textContent = message;
  confirmCallback = cb;
  openModal('modal-confirm');
}
document.getElementById('confirm-ok').addEventListener('click', () => {
  closeModal('modal-confirm');
  if (confirmCallback) confirmCallback();
});

// ── Filter ───────────────────────────────────────────────────────
let currentFilter = 'upcoming';
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderEvents();
  });
});

// ── Venue select helper ──────────────────────────────────────────
function populateVenueSelect(selectedId = '') {
  const sel = document.getElementById('event-venue');
  sel.innerHTML = '<option value="">-- 会場を選択 --</option>';
  venues.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = v.name;
    if (v.id === selectedId) opt.selected = true;
    sel.appendChild(opt);
  });
}

// ── Star rating ──────────────────────────────────────────────────
function initStars() {
  const stars = document.querySelectorAll('#venue-stars span');
  stars.forEach(s => {
    s.addEventListener('click', () => {
      const val = +s.dataset.val;
      document.getElementById('venue-rating').value = val;
      stars.forEach(x => x.classList.toggle('active', +x.dataset.val <= val));
    });
    s.addEventListener('mouseover', () => {
      stars.forEach(x => x.classList.toggle('active', +x.dataset.val <= +s.dataset.val));
    });
  });
  document.getElementById('venue-stars').addEventListener('mouseleave', () => {
    const val = +document.getElementById('venue-rating').value;
    document.querySelectorAll('#venue-stars span').forEach(x =>
      x.classList.toggle('active', +x.dataset.val <= val));
  });
}
initStars();

function setStars(val) {
  document.getElementById('venue-rating').value = val;
  document.querySelectorAll('#venue-stars span').forEach(x =>
    x.classList.toggle('active', +x.dataset.val <= val));
}

function starsHtml(rating) {
  return Array.from({length:5}, (_,i) =>
    `<span class="${i < rating ? '' : 'empty'}">★</span>`).join('');
}

// ── Render Events ────────────────────────────────────────────────
function renderEvents() {
  const list = document.getElementById('event-list');
  let filtered = events.filter(e => {
    if (currentFilter === 'upcoming') return isUpcoming(e.date);
    if (currentFilter === 'past') return !isUpcoming(e.date);
    return true;
  });
  filtered.sort((a,b) => a.date.localeCompare(b.date));

  if (filtered.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="icon">🍺</div><p>イベントがありません<br>「+ イベント追加」から作成してください</p></div>`;
    return;
  }

  list.innerHTML = filtered.map(ev => {
    const md = getMonthDay(ev.date);
    const venue = venues.find(v => v.id === ev.venueId);
    const upcoming = isUpcoming(ev.date);
    const members = ev.members ? ev.members.split(',').map(m => m.trim()).filter(Boolean) : [];
    return `
    <div class="card ${upcoming ? '' : 'past'}" data-id="${ev.id}">
      <div class="card-date">
        <div class="month">${md.month}</div>
        <div class="day">${md.day}</div>
        <div class="month">(${md.weekday})</div>
      </div>
      <div class="card-body">
        <div class="card-title">${escHtml(ev.name)}</div>
        <div class="card-meta">
          ${ev.time ? `<span>🕐 ${ev.time}</span>` : ''}
          ${venue ? `<span>📍 ${escHtml(venue.name)}</span>` : ''}
          ${ev.budget ? `<span>💰 ${Number(ev.budget).toLocaleString()}円/人</span>` : ''}
          <span>👥 ${members.length || 0}名</span>
        </div>
        ${members.length ? `<div class="card-members">${members.map(m=>`<span class="member-chip">${escHtml(m)}</span>`).join('')}</div>` : ''}
        ${ev.note ? `<div class="card-note">📝 ${escHtml(ev.note)}</div>` : ''}
      </div>
      <div class="card-actions">
        <button class="btn btn-secondary btn-sm" onclick="editEvent('${ev.id}')">編集</button>
        <button class="btn btn-danger btn-sm" onclick="deleteEvent('${ev.id}')">削除</button>
      </div>
    </div>`;
  }).join('');
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Render Venues ────────────────────────────────────────────────
function renderVenues() {
  const list = document.getElementById('venue-list');
  if (venues.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="icon">🏮</div><p>会場が登録されていません<br>「+ 会場追加」から登録してください</p></div>`;
    return;
  }
  list.innerHTML = venues.map(v => `
    <div class="card venue-card" data-id="${v.id}">
      <div class="card-body">
        <span class="venue-genre">${escHtml(v.genre || 'その他')}</span>
        <div class="card-title">${escHtml(v.name)}</div>
        <div class="card-meta">
          ${v.address ? `<span>📍 ${escHtml(v.address)}</span>` : ''}
          ${v.budget ? `<span>💰 ${Number(v.budget).toLocaleString()}円/人</span>` : ''}
        </div>
        <div class="stars">${starsHtml(+v.rating || 0)}</div>
        ${v.note ? `<div class="card-note">📝 ${escHtml(v.note)}</div>` : ''}
      </div>
      <div class="card-actions">
        <button class="btn btn-secondary btn-sm" onclick="editVenue('${v.id}')">編集</button>
        <button class="btn btn-danger btn-sm" onclick="deleteVenue('${v.id}')">削除</button>
      </div>
    </div>`).join('');
}

// ── Event CRUD ───────────────────────────────────────────────────
document.getElementById('btn-add-event').addEventListener('click', () => {
  document.getElementById('form-event').reset();
  document.getElementById('event-id').value = '';
  document.getElementById('modal-event-title').textContent = 'イベント追加';
  populateVenueSelect();
  openModal('modal-event');
});

window.editEvent = id => {
  const ev = events.find(e => e.id === id);
  if (!ev) return;
  document.getElementById('event-id').value = ev.id;
  document.getElementById('event-name').value = ev.name || '';
  document.getElementById('event-date').value = ev.date || '';
  document.getElementById('event-time').value = ev.time || '';
  document.getElementById('event-members').value = ev.members || '';
  document.getElementById('event-budget').value = ev.budget || '';
  document.getElementById('event-note').value = ev.note || '';
  populateVenueSelect(ev.venueId);
  document.getElementById('modal-event-title').textContent = 'イベント編集';
  openModal('modal-event');
};

window.deleteEvent = id => {
  confirm('このイベントを削除しますか？', () => {
    events = events.filter(e => e.id !== id);
    saveEvents();
    renderEvents();
    toast('イベントを削除しました');
  });
};

document.getElementById('form-event').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('event-id').value;
  const data = {
    id: id || uid(),
    name: document.getElementById('event-name').value.trim(),
    date: document.getElementById('event-date').value,
    time: document.getElementById('event-time').value,
    venueId: document.getElementById('event-venue').value,
    members: document.getElementById('event-members').value,
    budget: document.getElementById('event-budget').value,
    note: document.getElementById('event-note').value.trim(),
  };
  if (id) {
    events = events.map(ev => ev.id === id ? data : ev);
    toast('イベントを更新しました');
  } else {
    events.push(data);
    toast('イベントを追加しました');
  }
  saveEvents();
  closeModal('modal-event');
  renderEvents();
});

// ── Venue CRUD ───────────────────────────────────────────────────
document.getElementById('btn-add-venue').addEventListener('click', () => {
  document.getElementById('form-venue').reset();
  document.getElementById('venue-id').value = '';
  setStars(0);
  document.getElementById('modal-venue-title').textContent = '会場追加';
  openModal('modal-venue');
});

window.editVenue = id => {
  const v = venues.find(x => x.id === id);
  if (!v) return;
  document.getElementById('venue-id').value = v.id;
  document.getElementById('venue-name').value = v.name || '';
  document.getElementById('venue-address').value = v.address || '';
  document.getElementById('venue-genre').value = v.genre || '居酒屋';
  document.getElementById('venue-budget').value = v.budget || '';
  document.getElementById('venue-note').value = v.note || '';
  setStars(+v.rating || 0);
  document.getElementById('modal-venue-title').textContent = '会場編集';
  openModal('modal-venue');
};

window.deleteVenue = id => {
  confirm('この会場を削除しますか？', () => {
    venues = venues.filter(v => v.id !== id);
    saveVenues();
    events = events.map(ev => ev.venueId === id ? {...ev, venueId: ''} : ev);
    saveEvents();
    renderVenues();
    toast('会場を削除しました');
  });
};

document.getElementById('form-venue').addEventListener('submit', e => {
  e.preventDefault();
  const id = document.getElementById('venue-id').value;
  const data = {
    id: id || uid(),
    name: document.getElementById('venue-name').value.trim(),
    address: document.getElementById('venue-address').value.trim(),
    genre: document.getElementById('venue-genre').value,
    budget: document.getElementById('venue-budget').value,
    rating: document.getElementById('venue-rating').value,
    note: document.getElementById('venue-note').value.trim(),
  };
  if (id) {
    venues = venues.map(v => v.id === id ? data : v);
    toast('会場を更新しました');
  } else {
    venues.push(data);
    toast('会場を追加しました');
  }
  saveVenues();
  closeModal('modal-venue');
  renderVenues();
});

// ── Calendar ─────────────────────────────────────────────────────
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();

document.getElementById('cal-prev').addEventListener('click', () => {
  calMonth--;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  renderCalendar();
});
document.getElementById('cal-next').addEventListener('click', () => {
  calMonth++;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  renderCalendar();
});

function renderCalendar() {
  const label = document.getElementById('cal-month-label');
  label.textContent = `${calYear}年 ${calMonth+1}月`;

  const grid = document.getElementById('calendar-grid');
  const today = new Date();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth+1, 0).getDate();
  const daysInPrev = new Date(calYear, calMonth, 0).getDate();

  const eventMap = {};
  events.forEach(ev => {
    if (!ev.date) return;
    const d = new Date(ev.date + 'T00:00:00');
    if (d.getFullYear() === calYear && d.getMonth() === calMonth) {
      const day = d.getDate();
      if (!eventMap[day]) eventMap[day] = [];
      eventMap[day].push(ev);
    }
  });

  const weekdays = ['日','月','火','水','木','金','土'];
  let html = `<div class="cal-weekdays">${weekdays.map(d=>`<div class="cal-weekday">${d}</div>`).join('')}</div><div class="cal-days">`;

  let cells = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: daysInPrev - i, cur: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, cur: true });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: cells.length - daysInMonth - firstDay + 1, cur: false });
  }

  cells.forEach(cell => {
    const isToday = cell.cur && today.getFullYear() === calYear && today.getMonth() === calMonth && today.getDate() === cell.day;
    const evs = cell.cur ? (eventMap[cell.day] || []) : [];
    const cls = ['cal-day', !cell.cur ? 'other-month' : '', isToday ? 'today' : ''].join(' ');
    const dateStr = cell.cur ? `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(cell.day).padStart(2,'0')}` : '';
    html += `<div class="${cls}" ${dateStr ? `data-date="${dateStr}"` : ''}>
      <div class="cal-day-num">${cell.day}</div>
      ${evs.slice(0,2).map(ev=>`<div class="cal-event-dot">${escHtml(ev.name)}</div>`).join('')}
      ${evs.length > 2 ? `<div class="cal-event-dot">+${evs.length-2}</div>` : ''}
    </div>`;
  });

  html += '</div>';
  grid.innerHTML = html;

  grid.querySelectorAll('.cal-day[data-date]').forEach(el => {
    el.addEventListener('click', () => showDayEvents(el.dataset.date));
  });

  document.getElementById('cal-day-events').classList.add('hidden');
}

function showDayEvents(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const dayEvents = events.filter(ev => ev.date === dateStr);
  const panel = document.getElementById('cal-day-events');
  const label = `${d.getMonth()+1}月${d.getDate()}日 (${['日','月','火','水','木','金','土'][d.getDay()]})`;

  if (dayEvents.length === 0) {
    panel.innerHTML = `<h4>${label}</h4><p style="color:var(--text-muted);font-size:.9rem">この日のイベントはありません</p>`;
  } else {
    panel.innerHTML = `<h4>${label}</h4>` + dayEvents.map(ev => {
      const venue = venues.find(v => v.id === ev.venueId);
      return `<div class="card" style="margin-top:10px">
        <div class="card-body">
          <div class="card-title">${escHtml(ev.name)}</div>
          <div class="card-meta">
            ${ev.time ? `<span>🕐 ${ev.time}</span>` : ''}
            ${venue ? `<span>📍 ${escHtml(venue.name)}</span>` : ''}
          </div>
        </div>
        <div class="card-actions">
          <button class="btn btn-secondary btn-sm" onclick="editEvent('${ev.id}')">編集</button>
        </div>
      </div>`;
    }).join('');
  }
  panel.classList.remove('hidden');
}

// ── Init ─────────────────────────────────────────────────────────
renderEvents();
renderVenues();
