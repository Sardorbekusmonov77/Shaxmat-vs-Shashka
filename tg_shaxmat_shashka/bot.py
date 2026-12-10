import os
import uuid
import urllib.parse
from dotenv import load_dotenv
from aiogram import Bot, Dispatcher, types, F
from aiogram.filters import CommandStart, CommandObject
from aiogram.types import (
    InlineKeyboardMarkup,
    InlineKeyboardButton,
    WebAppInfo,
    ReplyKeyboardMarkup,
    KeyboardButton
)
from database import init_db, register_user, get_user_stats, get_top_players

load_dotenv()

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://example.com").rstrip("/")

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()

def get_main_reply_keyboard() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(text="♟ Shaxmat o'ynash"),
                KeyboardButton(text="⚪⚫ Shashka o'ynash")
            ],
            [
                KeyboardButton(text="🤝 Do'stni taklif qilish"),
                KeyboardButton(text="📊 Mening reytingim")
            ],
            [
                KeyboardButton(text="🏆 Top o'yinchilar"),
                KeyboardButton(text="📖 Qoidalar")
            ]
        ],
        resize_keyboard=True
    )

def build_game_url(game: str, mode: str, room_id: str, user: types.User, time_min: int = 5) -> str:
    params = {
        "game": game,
        "mode": mode,
        "room": room_id,
        "uid": str(user.id),
        "name": user.full_name or "O'yinchi",
        "time": str(time_min)
    }
    return f"{WEBAPP_URL}/game?{urllib.parse.urlencode(params)}"

@dp.message(CommandStart())
async def cmd_start(message: types.Message, command: CommandObject):
    user = message.from_user
    register_user(user.id, user.username, user.full_name)

    # Agar do'stning taklif havolasi orqali kirgan bo'lsa: /start join_chess_ROOM123_5
    args = command.args
    if args and args.startswith("join_"):
        parts = args.split("_")
        if len(parts) >= 3:
            game_type = parts[1]  # chess yoki checkers
            room_id = parts[2]
            time_min = int(parts[3]) if len(parts) >= 4 and parts[3].isdigit() else 5
            game_name = "Shaxmat" if game_type == "chess" else "Rus Shashkasi"
            game_url = build_game_url(game_type, "friend", room_id, user, time_min)

            kb = InlineKeyboardMarkup(inline_keyboard=[
                [InlineKeyboardButton(
                    text=f"🎮 {game_name} stoliga qo'shilish",
                    web_app=WebAppInfo(url=game_url)
                )]
            ])
            await message.answer(
                f"👋 Salom, <b>{user.full_name}</b>!\n\n"
                f"Do'stingiz sizni <b>{game_name}</b> ({time_min} daqiqa) o'yiniga taklif qildi!\n"
                f"Quyidagi tugmani bosib o'yinga kiring:",
                reply_markup=kb,
                parse_mode="HTML"
            )
            return

    await message.answer(
        f"👋 Assalomu alaykum, <b>{user.full_name}</b>!\n\n"
        f"Zamonaviy <b>Shaxmat va Rus Shashkasi</b> o'yin platformasiga xush kelibsiz!\n"
        f"Do'stlaringiz bilan jonli o'ynang yoki Sun'iy Intellektga qarshi kuch sinashing.\n\n"
        f"👇 Quyidagi menyudan kerakli bo'limni tanlang:",
        reply_markup=get_main_reply_keyboard(),
        parse_mode="HTML"
    )

@dp.message(F.text == "♟ Shaxmat o'ynash")
async def menu_chess(message: types.Message):
    user = message.from_user
    register_user(user.id, user.username, user.full_name)
    room_bot = f"bot_{uuid.uuid4().hex[:8]}"
    room_online = "online_lobby"

    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(
            text="🤖 Kompyuter (AI) bilan o'ynash",
            web_app=WebAppInfo(url=build_game_url("chess", "ai", room_bot, user, 10))
        )],
        [InlineKeyboardButton(
            text="🌐 Onlayn raqib bilan o'ynash",
            web_app=WebAppInfo(url=build_game_url("chess", "online", room_online, user, 5))
        )],
        [InlineKeyboardButton(
            text="👥 Do'st bilan o'ynash (Havola yaratish)",
            callback_data="invite_select_chess"
        )]
    ])
    await message.answer(
        "♟ <b>Shaxmat o'yini</b>\nQaysi rejimda o'ynashni xohlaysiz?",
        reply_markup=kb,
        parse_mode="HTML"
    )

@dp.message(F.text == "⚪⚫ Shashka o'ynash")
async def menu_checkers(message: types.Message):
    user = message.from_user
    register_user(user.id, user.username, user.full_name)
    room_bot = f"bot_{uuid.uuid4().hex[:8]}"
    room_online = "online_lobby"

    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(
            text="🤖 Kompyuter (AI) bilan o'ynash",
            web_app=WebAppInfo(url=build_game_url("checkers", "ai", room_bot, user, 10))
        )],
        [InlineKeyboardButton(
            text="🌐 Onlayn raqib bilan o'ynash",
            web_app=WebAppInfo(url=build_game_url("checkers", "online", room_online, user, 5))
        )],
        [InlineKeyboardButton(
            text="👥 Do'st bilan o'ynash (Havola yaratish)",
            callback_data="invite_select_checkers"
        )]
    ])
    await message.answer(
        "⚪⚫ <b>Rus Shashkasi (8x8)</b>\nQaysi rejimda o'ynashni xohlaysiz?",
        reply_markup=kb,
        parse_mode="HTML"
    )

@dp.message(F.text == "🤝 Do'stni taklif qilish")
async def menu_invite_friend(message: types.Message):
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="♟ Shaxmatga taklif", callback_data="invite_select_chess"),
            InlineKeyboardButton(text="⚪⚫ Shashkaga taklif", callback_data="invite_select_checkers")
        ]
    ])
    await message.answer(
        "🤝 <b>Do'st bilan o'ynash</b>\nAvval o'yin turini tanlang:",
        reply_markup=kb,
        parse_mode="HTML"
    )

@dp.callback_query(F.data.startswith("invite_select_"))
async def select_invite_time(callback: types.CallbackQuery):
    game_type = callback.data.replace("invite_select_", "")
    game_label = "Shaxmat" if game_type == "chess" else "Shashka"
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [
            InlineKeyboardButton(text="⚡ 3 daqiqa (Blits)", callback_data=f"create_room_{game_type}_3"),
            InlineKeyboardButton(text="⏱ 5 daqiqa", callback_data=f"create_room_{game_type}_5")
        ],
        [
            InlineKeyboardButton(text="🕰 10 daqiqa (Rapid)", callback_data=f"create_room_{game_type}_10"),
            InlineKeyboardButton(text="♾ Vaqtsiz", callback_data=f"create_room_{game_type}_0")
        ]
    ])
    await callback.message.edit_text(
        f"⏳ <b>{game_label}</b> uchun vaqt nazoratini tanlang:",
        reply_markup=kb,
        parse_mode="HTML"
    )
    await callback.answer()

@dp.callback_query(F.data.startswith("create_room_"))
async def create_friend_room(callback: types.CallbackQuery):
    _, _, game_type, time_str = callback.data.split("_")
    time_min = int(time_str)
    room_id = uuid.uuid4().hex[:8].upper()
    bot_info = await bot.get_me()
    invite_link = f"https://t.me/{bot_info.username}?start=join_{game_type}_{room_id}_{time_min}"

    game_name = "Shaxmat" if game_type == "chess" else "Rus Shashkasi"
    time_text = f"{time_min} daqiqa" if time_min > 0 else "Vaqtsiz"
    share_text = urllib.parse.quote(
        f"Salom! Meni {game_name} ({time_text}) o'yinida yuta olasanmi? Qani, sinab ko'ramiz! 👇"
    )
    share_url = f"https://t.me/share/url?url={urllib.parse.quote(invite_link)}&text={share_text}"

    my_game_url = build_game_url(game_type, "friend", room_id, callback.from_user, time_min)

    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="📤 Do'stga yuborish (Telegram)", url=share_url)],
        [InlineKeyboardButton(text="🎮 O'yin xonasiga kirish", web_app=WebAppInfo(url=my_game_url))]
    ])

    await callback.message.edit_text(
        f"✅ <b>O'yin xonasi yaratildi!</b>\n\n"
        f"🎲 O'yin: <b>{game_name}</b>\n"
        f"⏳ Vaqt: <b>{time_text}</b>\n"
        f"🔑 Xona kodi: <code>{room_id}</code>\n\n"
        f"1️⃣ <b>Do'stga yuborish</b> tugmasini bosib do'stingizni tanlang.\n"
        f"2️⃣ O'zingiz <b>O'yin xonasiga kirish</b> tugmasini bosib kuting.",
        reply_markup=kb,
        parse_mode="HTML"
    )
    await callback.answer()

@dp.message(F.text == "📊 Mening reytingim")
async def show_my_stats(message: types.Message):
    user = message.from_user
    register_user(user.id, user.username, user.full_name)
    stats = get_user_stats(user.id)
    if not stats:
        await message.answer("Ma'lumot topilmadi.")
        return

    await message.answer(
        f"📊 <b>Sizning statistikangiz</b>\n\n"
        f"👤 O'yinchi: <b>{stats['full_name']}</b>\n"
        f"♟ Shaxmat reytingi: <b>{stats['chess_rating']} ELO</b>\n"
        f"⚪⚫ Shashka reytingi: <b>{stats['checkers_rating']} ELO</b>\n\n"
        f"🏆 G'alabalar: <b>{stats['wins']}</b>\n"
        f"❌ Mag'lubiyatlar: <b>{stats['losses']}</b>\n"
        f"🤝 Duranglar: <b>{stats['draws']}</b>",
        parse_mode="HTML"
    )

@dp.message(F.text == "🏆 Top o'yinchilar")
async def show_leaderboard(message: types.Message):
    chess_top = get_top_players("chess", 5)
    checkers_top = get_top_players("checkers", 5)

    text = "🏆 <b>ENG KUCHLI O'YINCHILAR</b>\n\n"
    text += "♟ <b>Shaxmat bo'yicha Top-5:</b>\n"
    for idx, (name, rating, wins) in enumerate(chess_top, 1):
        text += f"{idx}. {name} — <b>{rating}</b> ({wins} g'alaba)\n"

    text += "\n⚪⚫ <b>Shashka bo'yicha Top-5:</b>\n"
    for idx, (name, rating, wins) in enumerate(checkers_top, 1):
        text += f"{idx}. {name} — <b>{rating}</b> ({wins} g'alaba)\n"

    await message.answer(text, parse_mode="HTML")

@dp.message(F.text == "📖 Qoidalar")
async def show_rules(message: types.Message):
    await message.answer(
        "📖 <b>O'yin qoidalari va imkoniyatlar:</b>\n\n"
        "♟ <b>Shaxmat:</b> Xalqaro FIDE qoidalari asosida (Rokirovka, o'tishda urish, piyodani farzinga aylantirish, shoh va mot).\n\n"
        "⚪⚫ <b>Rus Shashkasi:</b> 8x8 taxta. Oddiy tosh oldinga diagonal yuradi, oldinga va orqaga urishi mumkin. Oxirgi qatorga yetgan tosh <b>Damka</b> bo'ladi va diagonal bo'ylab istalgan katakka yuradi.\n\n"
        "🤝 <b>Do'stlar bilan o'ynash:</b> 'Do'stni taklif qilish' tugmasi orqali maxsus havola oling va do'stingizga yuboring.",
        parse_mode="HTML"
    )
