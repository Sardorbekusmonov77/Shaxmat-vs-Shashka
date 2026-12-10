import sqlite3
from datetime import datetime

DB_NAME = "game_database.db"

def init_db():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY,
            username TEXT,
            full_name TEXT,
            chess_rating INTEGER DEFAULT 1000,
            checkers_rating INTEGER DEFAULT 1000,
            wins INTEGER DEFAULT 0,
            losses INTEGER DEFAULT 0,
            draws INTEGER DEFAULT 0,
            created_at TEXT
        )
    ''')
    conn.commit()
    conn.close()

def register_user(user_id: int, username: str, full_name: str):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM users WHERE user_id = ?", (user_id,))
    if not cursor.fetchone():
        cursor.execute(
            "INSERT INTO users (user_id, username, full_name, created_at) VALUES (?, ?, ?, ?)",
            (user_id, username or "", full_name or "O'yinchi", datetime.now().isoformat())
        )
    else:
        cursor.execute(
            "UPDATE users SET username = ?, full_name = ? WHERE user_id = ?",
            (username or "", full_name or "O'yinchi", user_id)
        )
    conn.commit()
    conn.close()

def get_user_stats(user_id: int):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute(
        "SELECT full_name, chess_rating, checkers_rating, wins, losses, draws FROM users WHERE user_id = ?",
        (user_id,)
    )
    row = cursor.fetchone()
    conn.close()
    if row:
        return {
            "full_name": row[0],
            "chess_rating": row[1],
            "checkers_rating": row[2],
            "wins": row[3],
            "losses": row[4],
            "draws": row[5]
        }
    return None

def update_match_result(winner_id: int, loser_id: int, game_type: str, is_draw: bool = False):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    col = "chess_rating" if game_type == "chess" else "checkers_rating"
    if is_draw:
        if winner_id:
            cursor.execute("UPDATE users SET draws = draws + 1 WHERE user_id = ?", (winner_id,))
        if loser_id:
            cursor.execute("UPDATE users SET draws = draws + 1 WHERE user_id = ?", (loser_id,))
    else:
        if winner_id:
            cursor.execute(f"UPDATE users SET {col} = {col} + 15, wins = wins + 1 WHERE user_id = ?", (winner_id,))
        if loser_id:
            cursor.execute(f"UPDATE users SET {col} = MAX(100, {col} - 12), losses = losses + 1 WHERE user_id = ?", (loser_id,))
    conn.commit()
    conn.close()

def get_top_players(game_type: str = "chess", limit: int = 10):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    col = "chess_rating" if game_type == "chess" else "checkers_rating"
    cursor.execute(f"SELECT full_name, {col}, wins FROM users ORDER BY {col} DESC LIMIT ?", (limit,))
    rows = cursor.fetchall()
    conn.close()
    return rows
