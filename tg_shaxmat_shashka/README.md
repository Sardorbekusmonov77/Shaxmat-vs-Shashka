# ♟⚪⚫ Telegram Shaxmat va Rus Shashkasi (Mini App + Bot)

Zamonaviy Neon/Dark dizayndagi Shaxmat va Rus Shashkasi o'yini. Do'stlar bilan Telegram orqali real vaqtda (Socket.IO) ulanib o'ynash, onlayn raqib topish va Sun'iy Intellekt (AI) bilan o'ynash imkoniyatlariga ega.

## 📂 Loyiha tuzilmasi
- `.env` — Telegram bot tokeni va veb-ilova manzili (HTTPS) joylanadigan fayl.
- `bot.py` — Telegram bot menyulari, tugmalari va do'stni taklif qilish tizimi.
- `main.py` — FastAPI veb-serveri va Socket.IO multiplayer serveri.
- `database.py` — SQLite ma'lumotlar bazasi (ELO reyting va statistika).
- `templates/index.html` — O'zbek tilidagi zamonaviy o'yin interfeysi.
- `static/css/style.css` — Dark Slate & Cyan Neon dizayn uslubi.
- `static/js/checkers_engine.js` — Rus shashkasi qoidalari va AI dvigateli.
- `static/js/app.js` — Shaxmat, Shashka, taymer va real-vaqt multiplayer boshqaruvi.

## 🚀 Ishga tushirish ketma-ketligi

### 1. Kutubxonalarni o'rnatish
```bash
pip install -r requirements.txt
```

### 2. `.env` faylini sozlash
`.env` faylini ochib quyidagilarni kiriting:
```env
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
WEBAPP_URL=https://sizning-domeningiz.uz
PORT=8000
```
*(Eslatma: Telegram Mini App ishlashi uchun `WEBAPP_URL` albatta **HTTPS** bo'lishi shart. Kompyuterda test qilish uchun `ngrok http 8000` dasturidan foydalanib, berilgan `https://....ngrok-free.app` manzilini `WEBAPP_URL` ga yozishingiz mumkin).*

### 3. Loyihani ishga tushirish
```bash
python main.py
```
Server ishga tushgach, Telegram botingizga kirib `/start` bosing!
