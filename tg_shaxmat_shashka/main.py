import os
import asyncio
import socketio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from dotenv import load_dotenv

from database import init_db, update_match_result
from bot import bot, dp

load_dotenv()

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")

# Xonalar va onlayn navbat xotirasi
rooms = {}
online_queue = {"chess": None, "checkers": None}

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    polling_task = asyncio.create_task(dp.start_polling(bot))
    yield
    polling_task.cancel()
    await bot.session.close()

app = FastAPI(lifespan=lifespan)
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/game", response_class=HTMLResponse)
async def game_page(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

# Socket.IO Real-time Multiplayer hodisalari
@sio.event
async def connect(sid, environ):
    print(f"Foydalanuvchi ulandi: {sid}")

@sio.event
async def join_game(sid, data):
    room_id = data.get("room")
    game_type = data.get("game", "chess")
    mode = data.get("mode", "friend")
    user_id = data.get("uid")
    user_name = data.get("name", "O'yinchi")

    # Onlayn tasodifiy raqib qidirish rejimi
    if mode == "online":
        waiting = online_queue.get(game_type)
        if waiting and waiting["sid"] != sid:
            room_id = waiting["room_id"]
            online_queue[game_type] = None
        else:
            room_id = f"onl_{sid[:6]}"
            online_queue[game_type] = {"sid": sid, "room_id": room_id}

    if room_id not in rooms:
        rooms[room_id] = {
            "game": game_type,
            "players": [],
            "moves": []
        }

    room = rooms[room_id]
    # O'yinchini xonaga qo'shish (maksimum 2 kishi)
    existing = [p for p in room["players"] if p["sid"] == sid]
    if not existing and len(room["players"]) < 2:
        color = "white" if len(room["players"]) == 0 else "black"
        room["players"].append({
            "sid": sid,
            "uid": user_id,
            "name": user_name,
            "color": color
        })

    await sio.enter_room(sid, room_id)

    if len(room["players"]) == 1:
        await sio.emit("waiting_opponent", {
            "room": room_id,
            "color": "white",
            "message": "Raqib ulanishi kutilmoqda..."
        }, to=sid)
    elif len(room["players"]) == 2:
        p1, p2 = room["players"][0], room["players"][1]
        await sio.emit("game_started", {
            "room": room_id,
            "white": p1,
            "black": p2,
            "moves": room["moves"]
        }, room=room_id)

@sio.event
async def make_move(sid, data):
    room_id = data.get("room")
    if room_id in rooms:
        rooms[room_id]["moves"].append(data)
        await sio.emit("opponent_moved", data, room=room_id, skip_sid=sid)

@sio.event
async def send_reaction(sid, data):
    room_id = data.get("room")
    if room_id in rooms:
        await sio.emit("receive_reaction", data, room=room_id, skip_sid=sid)

@sio.event
async def game_over(sid, data):
    room_id = data.get("room")
    winner_uid = data.get("winner_uid")
    loser_uid = data.get("loser_uid")
    game_type = data.get("game", "chess")
    is_draw = data.get("is_draw", False)

    if winner_uid or loser_uid:
        try:
            update_match_result(
                int(winner_uid) if winner_uid else 0,
                int(loser_uid) if loser_uid else 0,
                game_type,
                is_draw
            )
        except Exception as e:
            print("Reyting yangilashda xato:", e)

    if room_id in rooms:
        await sio.emit("match_finished", data, room=room_id)

@sio.event
async def disconnect(sid):
    for g in ["chess", "checkers"]:
        if online_queue[g] and online_queue[g]["sid"] == sid:
            online_queue[g] = None

    for room_id, room in list(rooms.items()):
        for p in room["players"]:
            if p["sid"] == sid:
                await sio.emit("opponent_left", {"name": p["name"]}, room=room_id)
                rooms.pop(room_id, None)
                break

socket_app = socketio.ASGIApp(sio, other_asgi_app=app)

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:socket_app", host="0.0.0.0", port=port, reload=False)
