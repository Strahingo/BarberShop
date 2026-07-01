// ============================================================
// Velja Barber — booking logic
// Povezuje se na Google Apps Script web app (vidi Code.gs)
// ============================================================

const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwrhHFCvITnr5I2UOsNX7s0fdZH2_NCSNGtwGjgjDAifIk4YNvxhsBZlPCZkwTl-h8CKw/exec';

const OPEN_HOUR = 10;
const CLOSE_HOUR = 20;
const SLOT_MINUTES = 30;
const WORK_DAYS = [1, 2, 3, 4, 5, 6]; // ponedeljak-subota, nedelja zatvoreno

const DAY_NAMES = ['Ned', 'Pon', 'Uto', 'Sre', 'Cet', 'Pet', 'Sub'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun',
  'Jul', 'Avg', 'Sep', 'Okt', 'Nov', 'Dec'
];

const state = {
  weekStart: getMonday(new Date()),
  selectedDate: null,
  selectedTime: null,
  busySlots: new Set()
};

const els = {
  weekLabel: document.getElementById('weekLabel'),
  dayTabs: document.getElementById('dayTabs'),
  selectedDayLabel: document.getElementById('selectedDayLabel'),
  slotGrid: document.getElementById('slotGrid'),
  selectedSlotText: document.getElementById('selectedSlotText'),
  bookingForm: document.getElementById('bookingForm'),
  confirmBooking: document.getElementById('confirmBooking'),
  bookingMessage: document.getElementById('bookingMessage'),
  previousWeek: document.getElementById('previousWeek'),
  nextWeek: document.getElementById('nextWeek')
};

init();

async function init() {
  els.previousWeek.addEventListener('click', function () {
    changeWeek(-7);
  });
  els.nextWeek.addEventListener('click', function () {
    changeWeek(7);
  });
  els.bookingForm.addEventListener('submit', handleSubmit);

  await loadWeek();
  selectDate(getInitialSelectableDate());
}

function getInitialSelectableDate() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (WORK_DAYS.includes(today.getDay())) return today;
  // ako je nedelja (zatvoreno), skoci na ponedeljak
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  return next;
}

async function changeWeek(deltaDays) {
  state.weekStart.setDate(state.weekStart.getDate() + deltaDays);
  await loadWeek();
  const firstWorkDay = WORK_DAYS.includes(state.weekStart.getDay())
    ? new Date(state.weekStart)
    : addDays(state.weekStart, 1);
  selectDate(firstWorkDay);
}

async function loadWeek() {
  renderWeekLabel();
  await fetchBusySlots();
  renderDayTabs();
}

function renderWeekLabel() {
  const end = addDays(state.weekStart, 6);
  els.weekLabel.textContent =
    formatShort(state.weekStart) + ' \u2013 ' + formatShort(end);
}

function formatShort(date) {
  return date.getDate() + ' ' + MONTH_NAMES[date.getMonth()];
}

async function fetchBusySlots() {
  state.busySlots = new Set();
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.indexOf('PASTE_') === 0) {
    console.warn('APPS_SCRIPT_URL nije podesen u app.js');
    return;
  }
  try {
    const iso = toISODate(state.weekStart);
    const res = await fetch(APPS_SCRIPT_URL + '?start=' + iso);
    const data = await res.json();
    if (data.success) {
      data.busy.forEach(function (key) {
        state.busySlots.add(key);
      });
    }
  } catch (err) {
    console.error('Ne mogu da ucitam termine:', err);
  }
}

function renderDayTabs() {
  els.dayTabs.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const date = addDays(state.weekStart, i);
    const isWorkDay = WORK_DAYS.includes(date.getDay());

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = DAY_NAMES[date.getDay()] + ' ' + date.getDate();
    btn.setAttribute('role', 'tab');
    btn.disabled = !isWorkDay;
    btn.setAttribute('aria-selected', String(sameDay(date, state.selectedDate)));

    if (isWorkDay) {
      btn.addEventListener('click', function () {
        selectDate(date);
      });
    }

    els.dayTabs.appendChild(btn);
  }
}

function selectDate(date) {
  state.selectedDate = date;
  state.selectedTime = null;
  updateSelectedSlotText();
  renderDayTabs();
  renderSlotGrid();
}

function renderSlotGrid() {
  const date = state.selectedDate;
  els.selectedDayLabel.textContent =
    DAY_NAMES[date.getDay()] + ', ' + formatShort(date);
  els.slotGrid.innerHTML = '';

  const now = new Date();
  let hour = OPEN_HOUR;
  let minute = 0;

  while (hour < CLOSE_HOUR) {
    const slotDate = new Date(date);
    slotDate.setHours(hour, minute, 0, 0);

    const timeLabel = pad(hour) + ':' + pad(minute);
    const key = toISODate(date) + ' ' + timeLabel;
    const isPast = slotDate.getTime() < now.getTime();
    const isTaken = state.busySlots.has(key);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = timeLabel;
    btn.setAttribute('role', 'option');

    if (isPast || isTaken) {
      btn.disabled = true;
      btn.classList.add('is-taken');
    } else {
      btn.addEventListener('click', function () {
        selectTime(timeLabel, btn);
      });
    }

    if (state.selectedTime === timeLabel) {
      btn.classList.add('is-selected');
      btn.setAttribute('aria-selected', 'true');
    }

    els.slotGrid.appendChild(btn);

    minute += SLOT_MINUTES;
    if (minute >= 60) {
      minute = 0;
      hour += 1;
    }
  }
}

function selectTime(timeLabel, btnEl) {
  state.selectedTime = timeLabel;
  Array.from(els.slotGrid.children).forEach(function (btn) {
    btn.classList.remove('is-selected');
    btn.removeAttribute('aria-selected');
  });
  btnEl.classList.add('is-selected');
  btnEl.setAttribute('aria-selected', 'true');
  updateSelectedSlotText();
}

function updateSelectedSlotText() {
  if (state.selectedDate && state.selectedTime) {
    els.selectedSlotText.textContent =
      DAY_NAMES[state.selectedDate.getDay()] + ' ' +
      formatShort(state.selectedDate) + ' \u2014 ' + state.selectedTime;
    setSubmitEnabled(true);
  } else {
    els.selectedSlotText.textContent = 'Nije izabran';
    setSubmitEnabled(false);
  }
}

function setSubmitEnabled(enabled) {
  els.confirmBooking.disabled = !enabled;
  els.confirmBooking.classList.toggle('disabled', !enabled);
}

async function handleSubmit(event) {
  event.preventDefault();
  if (!state.selectedDate || !state.selectedTime) return;

  const payload = {
    date: toISODate(state.selectedDate),
    time: state.selectedTime,
    name: document.getElementById('customerName').value.trim(),
    phone: document.getElementById('customerPhone').value.trim(),
    email: document.getElementById('customerEmail').value.trim()
  };

  setSubmitEnabled(false);
  els.bookingMessage.textContent = 'Zakazivanje u toku...';

  try {
    const res = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // izbegava CORS preflight
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.success) {
      els.bookingMessage.textContent = 'Termin je zakazan. Vidimo se!';
      state.busySlots.add(payload.date + ' ' + payload.time);
      state.selectedTime = null;
      els.bookingForm.reset();
      renderSlotGrid();
      updateSelectedSlotText();
    } else {
      els.bookingMessage.textContent = data.message || 'Termin je zauzet, izaberi drugi.';
      await fetchBusySlots();
      renderSlotGrid();
      setSubmitEnabled(true);
    }
  } catch (err) {
    console.error(err);
    els.bookingMessage.textContent = 'Greska pri zakazivanju. Pokusaj ponovo.';
    setSubmitEnabled(true);
  }
}

// ---------- helpers ----------

function getMonday(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // nedelja -> nazad na prethodni ponedeljak
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function sameDay(a, b) {
  if (!a || !b) return false;
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function toISODate(date) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function pad(n) {
  return String(n).padStart(2, '0');
}