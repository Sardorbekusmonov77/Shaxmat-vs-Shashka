class RussianCheckersEngine {
    constructor() {
        this.reset();
    }

    reset() {
        // 8x8 taxta: null yoki { color: 'white'|'black', isKing: boolean }
        this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
        this.turn = 'white';
        this.mustContinueFrom = null; // Ketma-ket urish (multi-jump) holati

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if ((r + c) % 2 === 1) {
                    if (r < 3) this.board[r][c] = { color: 'black', isKing: false };
                    else if (r > 4) this.board[r][c] = { color: 'white', isKing: false };
                }
            }
        }
    }

    inBounds(r, c) {
        return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    getCapturesForPiece(r, c, boardState = this.board) {
        const piece = boardState[r][c];
        if (!piece) return [];
        const captures = [];
        const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

        if (!piece.isKing) {
            // Oddiy tosh: 4 tomonga sakrab uradi
            for (const [dr, dc] of dirs) {
                const mr = r + dr, mc = c + dc;
                const lr = r + 2 * dr, lc = c + 2 * dc;
                if (this.inBounds(lr, lc)) {
                    const mid = boardState[mr][mc];
                    if (mid && mid.color !== piece.color && !boardState[lr][lc]) {
                        captures.push({ from: [r, c], to: [lr, lc], captured: [mr, mc] });
                    }
                }
            }
        } else {
            // Damka: uzoq diagonal bo'ylab uradi
            for (const [dr, dc] of dirs) {
                let step = 1;
                let enemyPos = null;
                while (this.inBounds(r + step * dr, c + step * dc)) {
                    const cr = r + step * dr;
                    const cc = c + step * dc;
                    const cell = boardState[cr][cc];
                    if (!cell) {
                        if (enemyPos) {
                            captures.push({ from: [r, c], to: [cr, cc], captured: enemyPos });
                        }
                    } else if (cell.color === piece.color) {
                        break;
                    } else {
                        if (enemyPos) break; // Ketma-ket 2 ta tosh ustidan sakrab bo'lmaydi
                        enemyPos = [cr, cc];
                    }
                    step++;
                }
            }
        }
        return captures;
    }

    getSimpleMovesForPiece(r, c, boardState = this.board) {
        const piece = boardState[r][c];
        if (!piece) return [];
        const moves = [];

        if (!piece.isKing) {
            const forward = piece.color === 'white' ? -1 : 1;
            for (const dc of [-1, 1]) {
                const nr = r + forward, nc = c + dc;
                if (this.inBounds(nr, nc) && !boardState[nr][nc]) {
                    moves.push({ from: [r, c], to: [nr, nc], captured: null });
                }
            }
        } else {
            const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
            for (const [dr, dc] of dirs) {
                let step = 1;
                while (this.inBounds(r + step * dr, c + step * dc)) {
                    const nr = r + step * dr, nc = c + step * dc;
                    if (!boardState[nr][nc]) {
                        moves.push({ from: [r, c], to: [nr, nc], captured: null });
                    } else {
                        break;
                    }
                    step++;
                }
            }
        }
        return moves;
    }

    getAllValidMoves(color = this.turn) {
        if (this.mustContinueFrom) {
            const [r, c] = this.mustContinueFrom;
            return this.getCapturesForPiece(r, c);
        }

        let allCaptures = [];
        let allSimple = [];

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === color) {
                    allCaptures.push(...this.getCapturesForPiece(r, c));
                    allSimple.push(...this.getSimpleMovesForPiece(r, c));
                }
            }
        }
        // Rus shashkasida urish majburiy
        return allCaptures.length > 0 ? allCaptures : allSimple;
    }

    makeMove(fromR, fromC, toR, toC) {
        const validMoves = this.getAllValidMoves(this.turn);
        const move = validMoves.find(
            m => m.from[0] === fromR && m.from[1] === fromC && m.to[0] === toR && m.to[1] === toC
        );
        if (!move) return { valid: false };

        const piece = this.board[fromR][fromC];
        this.board[fromR][fromC] = null;
        this.board[toR][toC] = piece;

        if (move.captured) {
            const [cr, cc] = move.captured;
            this.board[cr][cc] = null;
        }

        // Damkaga aylanish tekshiruvi
        if (piece.color === 'white' && toR === 0) piece.isKing = true;
        if (piece.color === 'black' && toR === 7) piece.isKing = true;

        // Agar urgan bo'lsa, yana urish imkoniyati bormi?
        if (move.captured) {
            const nextCaptures = this.getCapturesForPiece(toR, toC);
            if (nextCaptures.length > 0) {
                this.mustContinueFrom = [toR, toC];
                return { valid: true, continueTurn: true, move };
            }
        }

        this.mustContinueFrom = null;
        this.turn = this.turn === 'white' ? 'black' : 'white';
        return { valid: true, continueTurn: false, move };
    }

    checkWinner() {
        const moves = this.getAllValidMoves(this.turn);
        if (moves.length === 0) {
            return this.turn === 'white' ? 'black' : 'white';
        }
        return null;
    }

    getBestAIMove() {
        const moves = this.getAllValidMoves('black');
        if (moves.length === 0) return null;
        // Urish yurishlarini va damka bo'lishni afzal ko'radi
        moves.sort((a, b) => {
            const scoreA = (a.captured ? 10 : 0) + (a.to[0] === 7 ? 5 : 0) + Math.random() * 2;
            const scoreB = (b.captured ? 10 : 0) + (b.to[0] === 7 ? 5 : 0) + Math.random() * 2;
            return scoreB - scoreA;
        });
        return moves[0];
    }
}
