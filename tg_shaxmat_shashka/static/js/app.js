const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
    tg.ready();
    tg.expand();
}

const urlParams = new URLSearchParams(window.location.search);
let currentGame = urlParams.get('game') || 'chess'; // 'chess' | 'checkers'
const gameMode = urlParams.get('mode') || 'ai';     // 'ai' | 'friend' | 'online'
const roomId = urlParams.get('room') || 'local_room';
const myUid = urlParams.get('uid') || String(Math.floor(Math.random() * 100000));
const myName = urlParams.get('name') || "Siz";
const initialMinutes = parseInt(urlParams.get('time') || '5', 10);

let myColor = 'white';
let opponentUid = null;
let isGameOver = false;
let selectedSquare = null;
let lastMoveSquares = [];
let pendingPromotion = null;

// Taymerlar (soniyalarda)
let whiteTime = initialMinutes > 0 ? initialMinutes * 60 : 0;
let blackTime = initialMinutes > 0 ? initialMinutes * 60 : 0;
let timerInterval = null;

// O'yin motorlari
const chess = new Chess();
const checkers = new RussianCheckersEngine();

// Socket.IO ulanishi (Do'st va Onlayn rejimlar uchun)
const socket = io();

const PIECE_ICONS = {
    wP: '♙', wR: '♖', wN: '♘', wB: '♗', wQ: '♕', wK: '♔',
    bP: '♟', bR: '♜', bN: '♞', bB: '♝', bQ: '♛', bK: '♚'
};

function initApp() {
    document.getElementById('selfName').textContent = myName;
    updateGameButtons();

    if (gameMode === 'ai') {
        document.getElementById('modeBadge').textContent = '🤖 AI Rejim';
        document.getElementById('oppName').textContent = 'Sun\'iy Intellekt';
        document.getElementById('oppStatus').textContent = 'Tayyor';
        startTimers();
    } else {
        document.getElementById('modeBadge').textContent = gameMode === 'friend' ? '👥 Do\'st bilan' : '🌐 Onlayn';
        document.getElementById('btnNewLocal').classList.add('hidden');
        showModal('⏳', 'Raqib kutilmoqda...', 'Do\'stingiz havolani ochishi bilan o\'yin avtomatik boshlanadi.');
        socket.emit('join_game', {
            room: roomId,
            game: currentGame,
            mode: gameMode,
            uid: myUid,
            name: myName
        });
    }
    renderBoard();
    updateTimerDisplay();
}

function updateGameButtons() {
    document.getElementById('btnSelectChess').classList.toggle('active', currentGame === 'chess');
    document.getElementById('btnSelectCheckers').classList.toggle('active', currentGame === 'checkers');
}

function switchGame(type) {
    if (gameMode !== 'ai') {
        showToast("⚠️ Do'st bilan o'yinda o'yin turini bot menyusidan tanlang");
        return;
    }
    currentGame = type;
    updateGameButtons();
    restartLocalGame();
}

function restartLocalGame() {
    chess.reset();
    checkers.reset();
    selectedSquare = null;
    lastMoveSquares = [];
    isGameOver = false;
    myColor = 'white';
    whiteTime = initialMinutes > 0 ? initialMinutes * 60 : 0;
    blackTime = initialMinutes > 0 ? initialMinutes * 60 : 0;
    hideModal();
    renderBoard();
    updateTurnUI();
    startTimers();
}

// Socket.IO Hodisalari
socket.on('waiting_opponent', (data) => {
    myColor = data.color;
    renderBoard();
});

socket.on('game_started', (data) => {
    hideModal();
    isGameOver = false;
    if (data.white.uid === myUid) {
        myColor = 'white';
        opponentUid = data.black.uid;
        document.getElementById('oppName').textContent = data.black.name;
    } else {
        myColor = 'black';
        opponentUid = data.white.uid;
        document.getElementById('oppName').textContent = data.white.name;
    }
    document.getElementById('oppStatus').textContent = 'Onlayn 🟢';
    renderBoard();
    updateTurnUI();
    startTimers();
});

socket.on('opponent_moved', (data) => {
    if (currentGame === 'chess') {
        chess.move(data.move);
        lastMoveSquares = [data.move.from, data.move.to];
    } else {
        checkers.makeMove(data.from[0], data.from[1], data.to[0], data.to[1]);
        lastMoveSquares = [`${data.from[0]},${data.from[1]}`, `${data.to[0]},${data.to[1]}`];
    }
    renderBoard();
    updateTurnUI();
    checkEndConditions();
});

socket.on('receive_reaction', (data) => {
    showToast(`Raqib: ${data.emoji}`);
});

socket.on('opponent_left', (data) => {
    if (!isGameOver) {
        isGameOver = true;
        clearInterval(timerInterval);
        showModal('🏆', 'Siz g\'olib bo\'ldingiz!', `${data.name} o'yinni tark etdi.`);
    }
});

// Taxtani chizish
function renderBoard() {
    const boardEl = document.getElementById('board');
    boardEl.innerHTML = '';

    const rows = myColor === 'white' ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const cols = myColor === 'white' ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];

    let validTargets = [];
    if (selectedSquare && !isGameOver) {
        if (currentGame === 'chess') {
            const moves = chess.moves({ square: selectedSquare, verbose: true });
            validTargets = moves.map(m => ({ sq: m.to, isCapture: Boolean(m.captured) }));
        } else {
            const [sr, sc] = selectedSquare;
            const moves = checkers.getAllValidMoves(myColor).filter(m => m.from[0] === sr && m.from[1] === sc);
            validTargets = moves.map(m => ({ sq: `${m.to[0]},${m.to[1]}`, isCapture: Boolean(m.captured) }));
        }
    }

    for (const r of rows) {
        for (const c of cols) {
            const sqEl = document.createElement('div');
            const isLight = (r + c) % 2 === 0;
            sqEl.className = `square ${isLight ? 'light' : 'dark'}`;

            const sqId = currentGame === 'chess'
                ? String.fromCharCode(97 + c) + (8 - r)
                : `${r},${c}`;

            if (lastMoveSquares.includes(sqId)) sqEl.classList.add('last-move');

            if (currentGame === 'chess' && selectedSquare === sqId) sqEl.classList.add('selected');
            if (currentGame === 'checkers' && selectedSquare && selectedSquare[0] === r && selectedSquare[1] === c) {
                sqEl.classList.add('selected');
            }

            // Dona qo'yish
            if (currentGame === 'chess') {
                const piece = chess.get(sqId);
                if (piece) {
                    const pEl = document.createElement('div');
                    const key = piece.color + piece.type.toUpperCase();
                    pEl.className = `chess-piece ${piece.color === 'w' ? 'white' : 'black'}`;
                    pEl.textContent = PIECE_ICONS[key];
                    sqEl.appendChild(pEl);

                    if (piece.type === 'k' && chess.in_check() && piece.color === chess.turn()) {
                        sqEl.classList.add('in-check');
                    }
                }
            } else {
                const piece = checkers.board[r][c];
                if (piece) {
                    const pEl = document.createElement('div');
                    pEl.className = `checker-piece ${piece.color} ${piece.isKing ? 'king' : ''}`;
                    sqEl.appendChild(pEl);
                }
            }

            // Yurish nuqtasi yoki urish halqasi
            const target = validTargets.find(t => t.sq === sqId);
            if (target) {
                const hint = document.createElement('div');
                hint.className = target.isCapture ? 'hint-capture' : 'hint-dot';
                sqEl.appendChild(hint);
            }

            sqEl.onclick = () => handleSquareClick(r, c, sqId);
            boardEl.appendChild(sqEl);
        }
    }
}

function handleSquareClick(r, c, sqId) {
    if (isGameOver) return;
    const currentTurnColor = currentGame === 'chess'
        ? (chess.turn() === 'w' ? 'white' : 'black')
        : checkers.turn;

    if (currentTurnColor !== myColor) return;

    if (currentGame === 'chess') {
        handleChessClick(sqId);
    } else {
        handleCheckersClick(r, c);
    }
}

function handleChessClick(sqId) {
    const myTurnCode = myColor === 'white' ? 'w' : 'b';
    const piece = chess.get(sqId);

    if (selectedSquare) {
        const moves = chess.moves({ square: selectedSquare, verbose: true });
        const chosen = moves.find(m => m.to === sqId);

        if (chosen) {
            if (chosen.promotion) {
                pendingPromotion = { from: selectedSquare, to: sqId };
                document.getElementById('promoModal').classList.remove('hidden');
                return;
            }
            executeChessMove({ from: selectedSquare, to: sqId });
            return;
        }
    }

    if (piece && piece.color === myTurnCode) {
        selectedSquare = sqId;
    } else {
        selectedSquare = null;
    }
    renderBoard();
}

function selectPromotion(pieceChar) {
    document.getElementById('promoModal').classList.add('hidden');
    if (pendingPromotion) {
        executeChessMove({ from: pendingPromotion.from, to: pendingPromotion.to, promotion: pieceChar });
        pendingPromotion = null;
    }
}

function executeChessMove(moveObj) {
    const res = chess.move(moveObj);
    if (!res) return;

    selectedSquare = null;
    lastMoveSquares = [res.from, res.to];
    renderBoard();
    updateTurnUI();

    if (gameMode !== 'ai') {
        socket.emit('make_move', { room: roomId, move: res });
    }

    if (!checkEndConditions() && gameMode === 'ai') {
        setTimeout(makeChessAIMove, 450);
    }
}

function makeChessAIMove() {
    if (isGameOver) return;
    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) return;

    // Oddiy taktik baholash: urish va markazni egallash
    const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    moves.sort((a, b) => {
        const scoreA = (a.captured ? values[a.captured] * 10 : 0) + Math.random();
        const scoreB = (b.captured ? values[b.captured] * 10 : 0) + Math.random();
        return scoreB - scoreA;
    });

    const chosen = moves[0];
    const res = chess.move(chosen);
    lastMoveSquares = [res.from, res.to];
    renderBoard();
    updateTurnUI();
    checkEndConditions();
}

// Shashka bosish mantig'i
function handleCheckersClick(r, c) {
    const piece = checkers.board[r][c];

    if (selectedSquare) {
        const [sr, sc] = selectedSquare;
        const result = checkers.makeMove(sr, sc, r, c);
        if (result.valid) {
            lastMoveSquares = [`${sr},${sc}`, `${r},${c}`];
            selectedSquare = result.continueTurn ? [r, c] : null;
            renderBoard();
            updateTurnUI();

            if (gameMode !== 'ai') {
                socket.emit('make_move', { room: roomId, from: [sr, sc], to: [r, c] });
            }

            if (!checkEndConditions() && !result.continueTurn && gameMode === 'ai') {
                setTimeout(makeCheckersAIMove, 450);
            }
            return;
        }
    }

    if (piece && piece.color === myColor) {
        if (checkers.mustContinueFrom && (checkers.mustContinueFrom[0] !== r || checkers.mustContinueFrom[1] !== c)) {
            showToast("⚠️ Urishni davom ettirishingiz shart!");
            return;
        }
        selectedSquare = [r, c];
    } else {
        selectedSquare = null;
    }
    renderBoard();
}

function makeCheckersAIMove() {
    if (isGameOver) return;
    const aiMove = checkers.getBestAIMove();
    if (!aiMove) {
        checkEndConditions();
        return;
    }
    const res = checkers.makeMove(aiMove.from[0], aiMove.from[1], aiMove.to[0], aiMove.to[1]);
    lastMoveSquares = [`${aiMove.from[0]},${aiMove.from[1]}`, `${aiMove.to[0]},${aiMove.to[1]}`];
    renderBoard();
    updateTurnUI();

    if (res.continueTurn) {
        setTimeout(makeCheckersAIMove, 450);
    } else {
        checkEndConditions();
    }
}

function updateTurnUI() {
    const turnColor = currentGame === 'chess'
        ? (chess.turn() === 'w' ? 'white' : 'black')
        : checkers.turn;

    const isMyTurn = turnColor === myColor;
    document.getElementById('selfCard').classList.toggle('active-turn', isMyTurn);
    document.getElementById('opponentCard').classList.toggle('active-turn', !isMyTurn);
    document.getElementById('turnIndicator').textContent = isMyTurn ? 'Sizning yurishingiz' : 'Raqib o\'ylamoqda...';
}

function checkEndConditions() {
    if (currentGame === 'chess') {
        if (chess.in_checkmate()) {
            const winnerColor = chess.turn() === 'w' ? 'black' : 'white';
            finishMatch(winnerColor === myColor, false, 'Shoh va Mot!');
            return true;
        }
        if (chess.in_draw() || chess.in_stalemate()) {
            finishMatch(false, true, 'O\'yin durang bilan yakunlandi.');
            return true;
        }
    } else {
        const winner = checkers.checkWinner();
        if (winner) {
            finishMatch(winner === myColor, false, 'Barcha yurishlar tugadi!');
            return true;
        }
    }
    return false;
}

function finishMatch(didIWin, isDraw, reason) {
    isGameOver = true;
    clearInterval(timerInterval);

    if (isDraw) {
        showModal('🤝', 'Durang!', reason, true);
    } else if (didIWin) {
        showModal('🏆', 'Tabriklaymiz, G\'alaba!', reason, true);
    } else {
        showModal('😔', 'Mag\'lubiyat', reason, true);
    }

    if (gameMode !== 'ai') {
        socket.emit('game_over', {
            room: roomId,
            game: currentGame,
            winner_uid: didIWin ? myUid : opponentUid,
            loser_uid: didIWin ? opponentUid : myUid,
            is_draw: isDraw
        });
    }
}

function resignGame() {
    if (isGameOver) return;
    finishMatch(false, false, 'Siz taslim bo\'ldingiz.');
}

// Taymer boshqaruvi
function startTimers() {
    clearInterval(timerInterval);
    if (initialMinutes <= 0) {
        document.getElementById('selfTimer').textContent = '♾';
        document.getElementById('oppTimer').textContent = '♾';
        return;
    }

    timerInterval = setInterval(() => {
        if (isGameOver) return;
        const turnColor = currentGame === 'chess'
            ? (chess.turn() === 'w' ? 'white' : 'black')
            : checkers.turn;

        if (turnColor === 'white') {
            whiteTime = Math.max(0, whiteTime - 1);
            if (whiteTime === 0) finishMatch(myColor === 'black', false, 'Oqlarning vaqti tugadi!');
        } else {
            blackTime = Math.max(0, blackTime - 1);
            if (blackTime === 0) finishMatch(myColor === 'white', false, 'Qoralarning vaqti tugadi!');
        }
        updateTimerDisplay();
    }, 1000);
}

function formatSec(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
}

function updateTimerDisplay() {
    if (initialMinutes <= 0) return;
    const mySec = myColor === 'white' ? whiteTime : blackTime;
    const oppSec = myColor === 'white' ? blackTime : whiteTime;
    document.getElementById('selfTimer').textContent = formatSec(mySec);
    document.getElementById('oppTimer').textContent = formatSec(oppSec);
}

function sendReaction(emoji) {
    showToast(`Siz: ${emoji}`);
    if (gameMode !== 'ai') {
        socket.emit('send_reaction', { room: roomId, emoji });
    }
}

function showToast(text) {
    const toast = document.getElementById('reactionToast');
    toast.textContent = text;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2000);
}

function showModal(icon, title, desc, showBtn = false) {
    document.getElementById('modalIcon').textContent = icon;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalDesc').textContent = desc;
    document.getElementById('modalActionBtn').classList.toggle('hidden', !showBtn || gameMode !== 'ai');
    document.getElementById('overlayModal').classList.remove('hidden');
}

function hideModal() {
    document.getElementById('overlayModal').classList.add('hidden');
}

initApp();
