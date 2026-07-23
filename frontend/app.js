/* ===== AgriScan — Shared Logic =====
   Catatan: data cuaca, kesehatan lahan, dan jadwal pemupukan di bawah ini
   adalah data CONTOH (statis) karena belum ada backend untuk fitur tersebut.
   Riwayat aktivitas TERSIMPAN NYATA di localStorage browser, berasal dari
   hasil scan asli lewat API model ML.
*/

const API_BASE_URL = "http://127.0.0.1:8000";
const HISTORY_KEY = "agriscan_history";

// ---------- Riwayat (nyata, dari hasil scan) ----------
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function addHistoryEntry(entry) {
  const history = getHistory();
  history.unshift({ ...entry, id: Date.now(), timestamp: new Date().toISOString() });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
}

function deleteHistoryEntry(id) {
  const history = getHistory().filter(item => item.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function clearAllHistory() {
  localStorage.removeItem(HISTORY_KEY);
}

function formatRelativeTime(isoString) {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  return `${days} hari lalu`;
}

function renderActivityList(containerEl, limit = 5, showDeleteButtons = false) {
  const history = getHistory().slice(0, limit);
  if (history.length === 0) {
    containerEl.innerHTML = `
      <div class="empty-state">
        <div class="icon">🍃</div>
        Belum ada riwayat pemeriksaan. Mulai scan daun untuk melihat hasilnya di sini.
      </div>`;
    return;
  }

  containerEl.innerHTML = history.map(item => {
    const isHealthy = item.disease.toLowerCase() === "healthy";
    const plantLabel = item.plant === "rice" ? "Padi" : "Jagung";
    return `
      <div class="activity-row">
        <div class="activity-thumb" style="display:flex;align-items:center;justify-content:center;font-size:20px;">
          ${item.plant === "rice" ? "🌾" : "🌽"}
        </div>
        <div class="activity-main">
          <div class="activity-title">${item.disease.replace(/_/g, " ")}</div>
          <div class="activity-sub">${plantLabel} · ${formatRelativeTime(item.timestamp)} · keyakinan ${item.confidence}%</div>
        </div>
        <div class="status-chip ${isHealthy ? "healthy" : "detected"}">
          ${isHealthy ? "Sehat" : "Terdeteksi"}
        </div>
        ${showDeleteButtons ? `
          <button class="delete-btn" onclick="deleteHistoryEntry(${item.id})" aria-label="Hapus">🗑️</button>` : ""}
      </div>`;
  }).join("");
}

// ---------- Jadwal Pemupukan (contoh/statis) ----------
const SCHEDULE_DATA = [
  { icon: "🧪", title: "Pupuk Urea — Padi IR64", sub: "Petak Sawah A2", time: "Besok, 08:00", status: "due" },
  { icon: "🌿", title: "Pupuk NPK — Jagung Hibrida", sub: "Petak Ladang B1", time: "3 hari lagi", status: "scheduled" },
  { icon: "🧪", title: "Pupuk Kalium — Padi IR64", sub: "Petak Sawah A2", time: "Minggu depan", status: "scheduled" },
];

function renderSchedule(containerEl) {
  containerEl.innerHTML = SCHEDULE_DATA.map(item => `
    <div class="schedule-card ${item.status === "due" ? "upcoming" : ""}">
      <div class="cal-icon">${item.icon}</div>
      <div class="sc-main">
        <div class="sc-title">${item.title}</div>
        <div class="sc-sub">${item.sub}</div>
      </div>
      <div class="sc-time ${item.status}">${item.time}</div>
    </div>
  `).join("");
}

// ---------- Widget cuaca & kesehatan lahan (contoh/statis) ----------
const WEATHER_DEMO = { temp: 29, desc: "Cerah berawan", humidity: 68, wind: 9 };
const LAND_HEALTH_DEMO = { score: 82, label: "Kondisi lahan baik", desc: "2 dari 3 petak dalam kondisi sehat berdasarkan pemeriksaan terakhir." };

function renderWeatherWidget(containerEl) {
  containerEl.innerHTML = `
    <div class="card-label">Cuaca Hari Ini</div>
    <div class="weather-row">
      <div class="weather-main">
        <div class="weather-icon">⛅</div>
        <div>
          <div class="weather-temp">${WEATHER_DEMO.temp}°C</div>
          <div class="weather-desc">${WEATHER_DEMO.desc}</div>
        </div>
      </div>
      <div class="weather-detail">
        Kelembapan ${WEATHER_DEMO.humidity}%<br>
        Angin ${WEATHER_DEMO.wind} km/j
      </div>
    </div>`;
}

function renderLandHealthWidget(containerEl) {
  const circumference = 2 * Math.PI * 36;
  const offset = circumference - (LAND_HEALTH_DEMO.score / 100) * circumference;
  containerEl.innerHTML = `
    <div class="card-label">Kesehatan Lahan</div>
    <div class="gauge-ring-wrap">
      <div class="gauge-ring">
        <svg width="88" height="88" viewBox="0 0 88 88">
          <circle class="ring-bg" cx="44" cy="44" r="36"></circle>
          <circle class="ring-fill" cx="44" cy="44" r="36"
            stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="ring-num">${LAND_HEALTH_DEMO.score}</div>
      </div>
      <div class="gauge-text">
        <div class="headline">${LAND_HEALTH_DEMO.label}</div>
        <div class="desc">${LAND_HEALTH_DEMO.desc}</div>
      </div>
    </div>`;
}

// ---------- Notifikasi (bell dot) ----------
function hasActiveNotification() {
  return SCHEDULE_DATA.some(item => item.status === "due");
}

function initBell() {
  const bellDot = document.getElementById("bellDot");
  if (bellDot) bellDot.style.display = hasActiveNotification() ? "block" : "none";
}

// ---------- Reminder banner (dashboard) ----------
function renderReminderBanner(containerEl) {
  const due = SCHEDULE_DATA.find(item => item.status === "due");
  if (!due) { containerEl.style.display = "none"; return; }
  containerEl.style.display = "flex";
  containerEl.innerHTML = `
    <div class="icon">🔔</div>
    <div class="text">
      <strong>Pengingat jadwal pemupukan:</strong> ${due.title} dijadwalkan ${due.time.toLowerCase()} di ${due.sub}.
    </div>`;
}

function handleDeleteEntry(id) {
  if (!confirm("Hapus riwayat pemeriksaan ini?")) return;
  deleteHistoryEntry(id);
  renderActivityList(document.getElementById("activityList"), 50, true);
}

function handleClearAllHistory() {
  if (getHistory().length === 0) return;
  if (!confirm("Hapus semua riwayat pemeriksaan? Tindakan ini tidak bisa dibatalkan.")) return;
  clearAllHistory();
  renderActivityList(document.getElementById("activityList"), 50, true);
}

document.addEventListener("DOMContentLoaded", initBell);