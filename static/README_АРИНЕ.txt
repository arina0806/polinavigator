ПолиНавигатор — файлы сайта (фронтенд) от Арсения
===================================================

ЧТО ВНУТРИ:
  index.html         — главная страница
  css/style.css      — стили
  js/app.js          — логика (карта, маршрут, QR-код)
  js/qrcode.min.js   — библиотека QR-кода
  img/floor1..4.svg  — оцифрованные планы этажей (4 файла)
  favicon.ico/.png   — значок вкладки

ЧТО СДЕЛАТЬ В РЕПОЗИТОРИИ:

1. Создай папку static/ в корне репозитория и положи туда ВСЁ содержимое
   этого архива. Должно получиться:
       static/index.html
       static/css/style.css
       static/js/app.js
       static/js/qrcode.min.js
       static/img/floor1.svg … floor4.svg
       static/favicon.ico, static/favicon.png

2. УБЕРИ свой маршрут GET / (тот, что сейчас отдаёт
   {"service":"ПолиНавигатор API"}). Его место займёт главная страница.
   Если он тебе нужен — перенеси его на другой путь, например /api/service.

3. В свой код (main.py / app.py) ПОСЛЕ всех маршрутов API добавь:

   from fastapi.staticfiles import StaticFiles
   app.mount("/", StaticFiles(directory="static", html=True), name="static")

   ВАЖНО: app.mount(...) должен стоять ПОСЛЕ всех @app.get/post —
   иначе API перестанет отвечать. html=True — чтобы на корне открывался
   index.html.

4. Закоммить → запушь в GitHub → Render задеплоит сам.

ЧТО ДОЛЖНО ПОЛУЧИТЬСЯ (проверь после деплоя):
  https://polinavigator.onrender.com/                → страница «ПолиНавигатор СВГУ»
  https://polinavigator.onrender.com/api/corp5/rooms  → JSON, API работает как раньше
  QR-код на странице уже ведёт на https://polinavigator.onrender.com

ФАЙЛЫ НЕ РЕДАКТИРУЙ — они финальные (Этапы 6Р + 7).
Вопросы — Арсению.
