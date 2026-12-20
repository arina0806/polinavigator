/* ================= НАСТРОЙКИ ================= */
// true  = работаем из сохранённых ответов сервера (офлайн-режим)
// false = работаем с настоящего API Арины  ← Этап 5 ВЫПОЛНЕН, стоит false
const USE_MOCK = false;

// Адрес API и корпус — из КОНТРАКТА (проверены вживую)
const API_URL = "https://polinavigator.onrender.com";
// building читаем из URL: ?building=corp5 (так велит API.md Арины). Без параметра — corp5
const BUILDING = new URLSearchParams(window.location.search).get("building") || "corp5";

/* ============ МОК: НАСТОЯЩИЕ ответы сервера, формат 1-в-1 ============ */
// Остался как запасной вариант: переключи USE_MOCK = true и всё работает офлайн
const MOCK_ROUTES = {
  "5104": {
    "building": "5 корпус", "room_number": "5104",
    "route": [
      {"id": "entrance_main", "x": 724.23, "y": 623.31, "floor": 1, "type": "start"},
      {"id": "coridor_1f1", "x": 430.97, "y": 622.12, "floor": 1, "type": "junction"},
      {"id": "coridor_2f1", "x": 292.07, "y": 620.93, "floor": 1, "type": "junction"},
      {"id": "room_5104", "x": 289.69, "y": 651.8, "floor": 1, "type": "room"}
    ],
    "floors_visited": [1], "steps_count": 4
  },
  "sportzal": {
    "building": "5 корпус", "room_number": "sportzal",
    "route": [
      {"id": "entrance_main", "x": 724.23, "y": 623.31, "floor": 1, "type": "start"},
      {"id": "coridor_f1", "x": 799.02, "y": 620.93, "floor": 1, "type": "junction"},
      {"id": "stairs_1", "x": 794.27, "y": 648.24, "floor": 1, "type": "stairs"},
      {"id": "stairs_1_f2", "x": 830.52, "y": 698.29, "floor": 2, "type": "stairs"},
      {"id": "stairs_1_f3", "x": 722.77, "y": 604.5, "floor": 3, "type": "stairs"},
      {"id": "coridor_f3", "x": 721.76, "y": 576.2, "floor": 3, "type": "junction"},
      {"id": "coridor_6f3", "x": 790.5, "y": 577.21, "floor": 3, "type": "junction"},
      {"id": "coridor_7f3", "x": 1124.09, "y": 580.24, "floor": 3, "type": "junction"},
      {"id": "coridor_8f3", "x": 1191.82, "y": 577.21, "floor": 3, "type": "junction"},
      {"id": "coridor_9f3", "x": 1189.79, "y": 438.72, "floor": 3, "type": "junction"},
      {"id": "coridor_10f3", "x": 1185.75, "y": 400.3, "floor": 3, "type": "junction"},
      {"id": "room_sportzal", "x": 1156.43, "y": 399.29, "floor": 3, "type": "room"}
    ],
    "floors_visited": [1, 2, 3], "steps_count": 12
  }
};

/* ================= ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ================= */
function showError(text) {
  document.getElementById("error").textContent = text;
}

function showRouteInfo(data) {
  // Подсказки Арины НЕ показываем (по договорённости), «шагов» из API тоже
  // не показываем (там просто число узлов — непонятно людям), расстояние в
  // пикселях (API.md: «total_distance не показывать»).
  // Поэтому собираем понятную пошаговую инструкцию САМИ из узлов маршрута.
  const steps = buildSteps(data.route, data.room_number);
  const stepsHtml = steps.map(s => `<li>${s}</li>`).join("");
  // в заголовке — по-русски: sportzal → «Спортзал»
  const shown = data.room_number === "sportzal" ? "Спортзал" : data.room_number;
  document.getElementById("route-info").innerHTML =
    `<div class="info-line">Маршрут до <b>${shown}</b>: ` +
    `этажи ${data.floors_visited.join(" → ")}` +
    `<ol class="info-steps">${stepsHtml}</ol></div>`;
}

/* Инструкция из узлов маршрута: начало → повороты → лестницы → аудитория.
   Поворот считаем по векторам (y вниз, как на плане): cross > 0 → направо. */
function buildSteps(route, roomNumber) {
  const steps = [];
  const ORD = { 1: "первый", 2: "второй", 3: "третий", 4: "четвёртый" };
  let started = false;

  for (let i = 1; i < route.length; i++) {
    const p = route[i - 1], n = route[i];

    // Смена этажа = лестница
    if (n.floor !== p.floor) {
      const up = n.floor > p.floor;
      const ord = ORD[n.floor] || n.floor + "-й";
      steps.push(`${up ? "Поднимитесь" : "Спуститесь"} по лестнице на ${ord} этаж`);
      started = true;
      continue;
    }

    const dx = n.x - p.x, dy = n.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 45) continue;                     // дверь/короткий шаг — не поворот

    // Первый отрезок — направление от входа (входим «вглубь плана», y-вверх)
    if (!started) {
      started = true;
      if (Math.abs(dx) >= Math.abs(dy)) {
        steps.push(`От входа — ${dx < 0 ? "налево" : "направо"} по коридору`);
      } else if (dy < 0) {
        steps.push("От входа — прямо, вглубь корпуса");
      } else {
        steps.push("От входа");
      }
      continue;
    }

    // Поворот относительно предыдущего отрезка (если тот был на другом этаже — пропускаем)
    const pp = route[i - 2];
    if (!pp || pp.floor !== p.floor) continue;
    const vx = p.x - pp.x, vy = p.y - pp.y;
    const vlen = Math.hypot(vx, vy);
    if (vlen < 1) continue;
    const cross = vx * dy - vy * dx;             // >0 в системе «y вниз» = направо
    const dot = vx * dx + vy * dy;
    const ang = Math.atan2(Math.abs(cross), dot) * 180 / Math.PI;
    if (ang < 35) continue;                     // почти прямо — не пишем
    steps.push(cross > 0 ? "Поверните направо" : "Поверните налево");
  }

  // Финал: куда дойти
  const last = route[route.length - 1];
  if (last && last.type === "room") {
    steps.push(roomNumber === "sportzal"
      ? "Дойдите до спортзала"
      : `Дойдите до аудитории ${roomNumber}`);
  }
  if (!steps.length) steps.push("Следуйте по маршруту на плане");
  if (!steps[0].startsWith("От входа")) steps.unshift("От входа");
  return steps;
}

/* ================= ПОЛУЧЕНИЕ МАРШРУТА ================= */
async function tryFetch(room) {
  const resp = await fetch(`${API_URL}/api/${BUILDING}/route/${encodeURIComponent(room)}`);
  if (resp.status === 404) return null;          // серверу неизвестен номер
  if (!resp.ok) throw new Error("Сервер ответил ошибкой: " + resp.status);
  return await resp.json();
}

async function loadRoute(room) {
  // ⚠️ ФИКС: сервер принимает только латиницу. Пользователь может написать
  // «спортзал» кириллицей — переводим в латиницу до запроса.
  const RU2LAT = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',
    к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',
    ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  if (/[а-яё]/i.test(room)) {
    room = [...room].map(c => RU2LAT[c.toLowerCase()] ?? c).join('');   // «спортзал» → sportzal
  }
  if (USE_MOCK) {
    // мок тоже уважает регистр: 5105a не найдётся, 5105A — да (так же как сервер)
    return MOCK_ROUTES[room] || MOCK_ROUTES[room.toUpperCase()] || null;
  }
  // API чувствителен к регистру: 5105a → 404, а 5105A → 200.
  // Поэтому сначала пробуем как есть, потом — заглавными буквами.
  let data = await tryFetch(room);
  if (data === null && room !== room.toUpperCase()) {
    data = await tryFetch(room.toUpperCase());
  }
  return data;
}

/* ================= КАРТА И ЛИНИЯ МАРШРУТА (Этапы 6 + 6Р) ================= */
let routeData = [];      // весь маршрут: массив узлов [{x, y, floor, type}, ...]
let activeFloor = 1;     // какой этаж сейчас показываем

/* ---- Подписи на плане (генерируются digitize_plans.py вместе с SVG) ---- */
// ROOMS: [номер, x, y, этаж] — координаты в пикселях плана (= координаты API)
const ROOMS = [
  ["5101", 180.46, 474.9, 1], ["5104", 289.69, 651.8, 1], ["5105A", 430.97, 650.62, 1],
  ["5106", 1175.38, 648.24, 1], ["5107", 1304.79, 648.24, 1], ["5109", 1340.41, 540.2, 1],
  ["5201", 182.11, 426.86, 2], ["5202", 332.91, 453.54, 2], ["5204", 215.75, 707.57, 2],
  ["5206", 564.89, 702.93, 2], ["5208", 335.22, 385.1, 2], ["5209", 679.73, 554.46, 2],
  ["5211", 972.04, 401.34, 2], ["5219", 1393.1, 434.98, 2],
  ["5301", 168.82, 440.74, 3], ["5302", 55.6, 602.48, 3], ["5303", 259.79, 603.49, 3],
  ["5304", 468.03, 602.48, 3], ["5306", 787.47, 604.5, 3], ["5307", 1124.09, 605.51, 3],
  ["5308", 1189.79, 603.49, 3], ["5309", 1222.14, 439.73, 3],
  ["sportzal", 1156.43, 399.29, 3],
  ["5401", 1237.47, 327.72, 4], ["5408", 172.65, 537.58, 4]
];
// Вход в корпус (узел entrance_main) — рисуем ЗЕЛЁНЫМ на 1-м этаже ВСЕГДА,
// даже пока маршрут не построен
const ENTRANCE = [724.23, 623.31, 1];

/* ---- Список выбора аудитории (<select> вместо ввода) ----
   Заполняем из ROOMS: сгруппировано по этажам, sportzal → «Спортзал» */
(function fillRoomSelect() {
  const sel = document.getElementById("room-input");
  let curFloor = null, og = null;
  ROOMS.forEach(([num, , , fl]) => {
    if (fl !== curFloor) {
      curFloor = fl;
      og = document.createElement("optgroup");
      og.label = "Этаж " + fl;
      sel.appendChild(og);
    }
    const opt = document.createElement("option");
    opt.value = num;                                  // в API уходит id: 5105A, sportzal…
    opt.textContent = num === "sportzal" ? "Спортзал" : num;
    og.appendChild(opt);
  });
})();

const floorImg = document.getElementById("floor-img");
const routeSvg = document.getElementById("route-svg");

// Картинка загрузилась → подгоняем viewBox под ЕЁ размер (у каждого этажа он свой!)
// и рисуем линию. viewBox в пикселях картинки = координаты из API ложатся 1-в-1.
floorImg.addEventListener("load", () => {
  routeSvg.setAttribute("viewBox",
    `0 0 ${floorImg.naturalWidth} ${floorImg.naturalHeight}`);
  drawFloorLine();
});

// ⚠️ ФИКС БАГА «НЕТ ЛИНИИ И КРУЖКА» (найден 16.12 по скриншотам):
// если картинка уже в кэше браузера, событие load НЕ приходит —
// viewBox не ставился, координаты (до 1545×913) рисовались за краем
// маленького SVG и линия была не видна. Проверяем сразу при запуске:
if (floorImg.complete && floorImg.naturalWidth) {
  routeSvg.setAttribute("viewBox",
    `0 0 ${floorImg.naturalWidth} ${floorImg.naturalHeight}`);
  drawFloorLine();
}

// Если файл плана нет (не скачал / не положил) — говорим об этом прямо
floorImg.addEventListener("error", () => {
  showError(`Файл ${floorImg.getAttribute("src")} не найден. Скачай floor1..4.svg из арены и положи в папку img`);
});

function drawRoute(route) {
  routeData = route;
  const floors = [...new Set(route.map(n => n.floor))];   // уникальные этажи маршрута
  renderFloorButtons(floors);
  switchFloor(floors[0]);                                 // маршрут всегда начинается с 1-го
}

function renderFloorButtons(floors) {
  const box = document.getElementById("floor-buttons");
  box.innerHTML = "";
  floors.forEach(f => {
    const b = document.createElement("button");
    b.textContent = "Этаж " + f;
    b.dataset.floor = f;
    b.addEventListener("click", () => switchFloor(f));
    box.appendChild(b);
  });
}

function switchFloor(floor) {
  activeFloor = floor;
  // подсвечиваем активную кнопку
  document.querySelectorAll("#floor-buttons button").forEach(b =>
    b.classList.toggle("active", Number(b.dataset.floor) === floor)
  );
  const want = `img/floor${floor}.svg`;     // 6Р: оцифрованный SVG вместо JPG
  if (floorImg.getAttribute("src") !== want) {
    floorImg.src = want;      // когда догрузится — сработает load-обработчик и перерисует
  } else {
    drawFloorLine();          // картинка уже нужная — рисуем сразу
  }
}

function drawFloorLine() {
  const seg = routeData.filter(n => n.floor === activeFloor);

  /* ===== СЛОЙ 1 (снизу): линия маршрута и маркеры конца пути ===== */
  let routeHtml = "";
  if (seg.length) {
    if (seg.length >= 2) {
      const points = seg.map(n => `${n.x},${n.y}`).join(" ");
      // 6Р: два слоя — размытое свечение + яркий бегущий пунктир («как в кино»)
      routeHtml += `<polyline class="rt-glow" points="${points}"/>`;
      routeHtml += `<polyline class="rt-line" points="${points}"/>`;
    }
    // Маркер конца маршрута: аудитория — голубой, лестница — оранжевый
    const last = seg[seg.length - 1];
    const color = last.type === "room" ? "#4cc9f0" : "#ff9f43";
    routeHtml += `<circle cx="${last.x}" cy="${last.y}" r="18"
             fill="${color}" stroke="#fff" stroke-width="4"/>`;
  }

  /* ===== СЛОЙ 2: ВХОД (только 1-й этаж, всегда) ===== */
  let entrHtml = "";
  if (activeFloor === ENTRANCE[2]) {
    entrHtml += `<circle class="rm-entr" cx="${ENTRANCE[0]}" cy="${ENTRANCE[1]}" r="24"/>`;
    entrHtml += `<text class="rm-entr-t" x="${ENTRANCE[0]}" y="${ENTRANCE[1] - 50}">ВХОД</text>`;
  }

  /* ===== СЛОЙ 3 (сверху): подписи аудиторий =====
     Подписи рисуем ПОСЛЕДНИМИ — линия маршрута уходит ПОД них,
     а тёмный ореол (stroke) пробивает дырку в линии под текстом.
     Если две подписи не влезают рядом — вторую поднимаем на строку выше. */
  const placed = [];              // уже занятые прямоугольники {x0,x1,y0,y1}
  let labelHtml = "";
  ROOMS.forEach(([num, x, y, fl]) => {
    if (fl !== activeFloor) return;
    const label = num === "sportzal" ? "Спортзал" : num;   // sportzal → по-русски
    // ширина надписи ≈ сумма ширины знаков (цифра 28, заглавная 34, кириллица 31)
    const w = [...label].reduce((s, c) =>
      s + (/[0-9]/.test(c) ? 28 : /[A-Z]/.test(c) ? 34 : 31), 0);
    let ly = y - 44;              // базовая линия: на 44 выше точки аудитории
    let box = null;
    for (let i = 0; i < 3; i++) {
      box = { x0: x - w / 2, x1: x + w / 2, y0: ly - 38, y1: ly + 10 };
      const hits = placed.some(p =>
        box.x0 < p.x1 + 2 && box.x1 > p.x0 - 2 &&
        box.y0 < p.y1 + 4 && box.y1 > p.y0 - 4);
      if (!hits) break;
      ly -= 54;                   // не влезло — поднимаем на строку выше
    }
    placed.push(box);
    labelHtml += `<text class="rm-label" x="${x}" y="${ly}">${label}</text>`;
  });

  // порядок слоёв: линия → ВХОД → подписи (подписи всегда сверху)
  routeSvg.innerHTML = routeHtml + entrHtml + labelHtml;
}

/* ===== 6Р: кнопка «3D-вид» — наклон плана, как голографическая плита ===== */
document.getElementById("tilt-btn").addEventListener("click", function () {
  this.classList.toggle("active");
  document.getElementById("map-container").classList.toggle("tilt");
});

/* ============ ЭТАП 7: QR-КОД ============
   ОДИН QR на весь сайт. Ведёт на ГЛАВНУЮ страницу ПолиНавигатора:
   с любого устройства, через мобильный интернет — IP и одна Wi-Fi
   сеть НЕ нужны (сайт лежит в интернете, а не у тебя на компьютере).
   Адрес: сайт размещает Арина на polinavigator.onrender.com (тот же
   сервер, что и API — значит API и картинки будут в одном месте).
   Если страница уже открыта по http/https — QR берёт адрес автоматически,
   SITE_URL нужен для локального просмотра (файл открыт с компьютера). */
const SITE_URL = "https://polinavigator.onrender.com";

(function renderQR() {
  const box = document.getElementById("qr-box");
  if (!box || typeof QRCode === "undefined") return;      // библиотека не подключена

  // http/https → текущий адрес; file:// (локальный файл) → SITE_URL
  let url = SITE_URL;
  if (location.protocol === "http:" || location.protocol === "https:") {
    url = location.origin + location.pathname.replace(/index\.html$/, "");
  }

  new QRCode(box, {
    text: url,
    width: 220,
    height: 220,
    colorDark: "#0a1628",        /* тёмно-синий СВГУ — контраст для камеры телефона */
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H   /* максимальная устойчивость к грязи/печати */
  });

  const cap = document.createElement("div");
  cap.className = "qr-cap";
  cap.textContent = "Наведи камеру телефона — откроется ПолиНавигатор";
  box.appendChild(cap);

  const link = document.createElement("div");
  link.className = "qr-url";
  link.textContent = url;
  box.appendChild(link);
})();

/* ================= ГЛАВНАЯ ЛОГИКА ================= */
document.getElementById("route-btn").addEventListener("click", async () => {
  const errBox = document.getElementById("error");
  const infoBox = document.getElementById("route-info");
  const btn = document.getElementById("route-btn");
  errBox.textContent = "";
  infoBox.innerHTML = "";

  const room = document.getElementById("room-input").value.trim();
  if (!room) { showError("Сначала выберите аудиторию из списка 🙂"); return; }

  btn.disabled = true;
  btn.textContent = "Ищу маршрут…";      // сервер может «спать» до 60 секунд
  try {
    const data = await loadRoute(room);
    if (!data) {
      showError(USE_MOCK
        ? `В сохранённых данных нет «${room}» (есть: 5104 и sportzal). На Этапе 5 включи сервер — там все 25.`
        : `Аудитория «${room}» не найдена. Проверь номер и регистр (например: 5105A, sportzal).`);
      return;
    }
    drawRoute(data.route);        // data.route = массив узлов [{x, y, floor, type}, ...]
    showRouteInfo(data);
  } catch (e) {
    showError("Не получилось: " + e.message +
      " — если сервер Арины «спит», подожди до 60 секунд и повтори.");
    console.error(e);
  } finally {
    btn.disabled = false;
    btn.textContent = "Построить маршрут ➜";
  }
});
