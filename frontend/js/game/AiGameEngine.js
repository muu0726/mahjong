/**
 * AiGameEngine.js — クライアント側でAI対戦を完結させるゲームエンジン。
 * バックエンドなしで配牌・ツモ・打牌・AI自動打牌を処理。
 */
class AiGameEngine {

    static ALL_KINDS = [
        'MAN_1', 'MAN_2', 'MAN_3', 'MAN_4', 'MAN_5', 'MAN_6', 'MAN_7', 'MAN_8', 'MAN_9',
        'PIN_1', 'PIN_2', 'PIN_3', 'PIN_4', 'PIN_5', 'PIN_6', 'PIN_7', 'PIN_8', 'PIN_9',
        'SOU_1', 'SOU_2', 'SOU_3', 'SOU_4', 'SOU_5', 'SOU_6', 'SOU_7', 'SOU_8', 'SOU_9',
        'TON', 'NAN', 'SHA', 'PEI', 'HAKU', 'HATSU', 'CHUN'
    ];

    static WINDS_JA = ['東', '南', '西', '北'];

    constructor(playerCount = 4, maxRound = 4, aiLevel = 'normal') {
        this.playerCount = playerCount;
        this.maxRound = maxRound;
        this.aiLevel = aiLevel; // 'beginner' | 'normal' | 'advanced'
        this.board = null;
        this.wall = [];
        this.deadWall = [];
        this.doraIndicators = [];
        this.players = [];
        this.currentTurn = 0;
        this.roundWind = '東';
        this.roundNumber = 1;
        this.honba = 0;
        this.riichiSticks = 0;
        this.turnCount = 0;
        this.gameOver = false;
        this.gameOverHandled = false;
        this.waitingForDiscard = false;
        this.currentTsumo = null;
        this.actionPanel = null;
        this.pendingInterrupt = null;
        this.isRiichiDeclaring = false;
        this.validDiscards = null;
        this.windsOrder = [...AiGameEngine.WINDS_JA];

        // 対局ログ記録
        this.gameLog = {
            version: 1,
            startedAt: new Date().toISOString(),
            config: { playerCount, maxRound, aiLevel },
            players: [],
            rounds: []
        };
        this._currentRoundLog = null;
    }

    /** ゲーム初期化 */
    init(board, actionPanel = null) {
        this.board = board;
        this.actionPanel = actionPanel;
        this._buildWall();
        this._initPlayers();
        this._dealInitial();
        // ログ: プレイヤー情報記録
        this.gameLog.players = this.players.map((p, i) => ({
            id: `player-${i}`,
            name: p.name,
            seat: p.wind,
            isAi: p.isAi
        }));
        this._initRoundLog();
        // ログ: 配牌
        this.players.forEach((p, i) => {
            this._logAction('DEAL', i, { tiles: p.hand.map(t => t.kind) });
        });
        this._updateUI();
        // 東家(seat 0 = プレイヤー)がツモ開始
        this._doTsumo(0);
    }

    /** 牌山を構築してシャッフル */
    _buildWall() {
        this.wall = [];
        const kinds = this.playerCount === 3
            ? AiGameEngine.ALL_KINDS.filter(k => {
                // 三麻: MAN_2～MAN_8を除外
                if (k.startsWith('MAN_')) {
                    const n = parseInt(k.split('_')[1]);
                    return n === 1 || n === 9;
                }
                return true;
            })
            : AiGameEngine.ALL_KINDS;

        // 各牌4枚ずつ
        let id = 0;
        kinds.forEach(kind => {
            for (let i = 0; i < 4; i++) {
                this.wall.push({ kind, id: id++, isRed: (i === 0 && kind.endsWith('_5')) });
            }
        });

        // シャッフル (Fisher-Yates)
        for (let i = this.wall.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.wall[i], this.wall[j]] = [this.wall[j], this.wall[i]];
        }

        // 王牌(14枚)を分離
        this.deadWall = this.wall.splice(0, 14);
        this.doraIndicators = [this.deadWall[0].kind];
    }

    /** プレイヤー初期化 */
    _initPlayers() {
        this.players = [];
        const winds = AiGameEngine.WINDS_JA.slice(0, this.playerCount);
        const names = this.playerCount === 3
            ? ['あなた', 'AI-1', 'AI-2']
            : ['あなた', 'AI-1', 'AI-2', 'AI-3'];

        for (let i = 0; i < this.playerCount; i++) {
            this.players.push({
                name: names[i],
                wind: winds[i],
                score: 25000,
                hand: [],
                discards: [],
                isAi: i > 0,
                melds: [],
                isRiichi: false,
                ippatsu: false
            });
        }
    }

    /** 配牌 */
    _dealInitial() {
        // 4枚×3回+1枚 = 13枚を各プレイヤーに
        for (let round = 0; round < 3; round++) {
            for (let p = 0; p < this.playerCount; p++) {
                for (let i = 0; i < 4; i++) {
                    this.players[p].hand.push(this.wall.pop());
                }
            }
        }
        for (let p = 0; p < this.playerCount; p++) {
            this.players[p].hand.push(this.wall.pop());
        }
        // 手牌ソート
        this.players.forEach(p => this._sortHand(p));
    }

    /** 手牌をソート */
    _sortHand(player) {
        const kindOrder = {};
        AiGameEngine.ALL_KINDS.forEach((k, i) => kindOrder[k] = i);
        player.hand.sort((a, b) => (kindOrder[a.kind] || 0) - (kindOrder[b.kind] || 0));
    }

    /** 和了判定（簡略版: 4面子1雀頭 + 七対子） */
    static isAgari(handTiles, meldCount = 0) {
        const counts = {};
        handTiles.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });

        // 七対子 (副露なしのみ)
        if (meldCount === 0 && Object.values(counts).filter(c => c === 2).length === 7) return true;

        const checkNormal = (cnts, melds) => {
            const sum = Object.values(cnts).reduce((a, b) => a + b, 0);
            if (sum === 0 && melds === 4) return true; // 14枚上がり形

            for (let k in cnts) {
                if (cnts[k] >= 3) { // 刻子
                    cnts[k] -= 3;
                    if (checkNormal(cnts, melds + 1)) return true;
                    cnts[k] += 3;
                }
                if (cnts[k] >= 1 && k.includes('_')) { // 順子
                    const parts = k.split('_');
                    const suit = parts[0];
                    const n = parseInt(parts[1]);
                    const k2 = `${suit}_${n + 1}`;
                    const k3 = `${suit}_${n + 2}`;
                    if (cnts[k2] >= 1 && cnts[k3] >= 1) {
                        cnts[k]--; cnts[k2]--; cnts[k3]--;
                        if (checkNormal(cnts, melds + 1)) return true;
                        cnts[k]++; cnts[k2]++; cnts[k3]++;
                    }
                }
            }
            return false;
        };

        // 雀頭を抜いてから面子チェック
        for (let k in counts) {
            if (counts[k] >= 2) {
                counts[k] -= 2;
                if (checkNormal(counts, meldCount)) return true;
                counts[k] += 2;
            }
        }
        return false;
    }

    // ── 対局ログ関連 ──
    _initRoundLog() {
        this._currentRoundLog = {
            round: this.roundNumber,
            wind: this.roundWind,
            honba: this.honba,
            actions: []
        };
        this.gameLog.rounds.push(this._currentRoundLog);
    }

    _logAction(type, seat, data = {}) {
        if (!this._currentRoundLog) return;
        this._currentRoundLog.actions.push({
            type,
            playerId: `player-${seat}`,
            data
        });
    }

    /** ツモ処理 */
    _doTsumo(seat) {
        if (this.wall.length <= 0 || this.gameOver) {
            this._handleDraw();
            return;
        }

        this.currentTurn = seat;
        const tile = this.wall.pop();
        const player = this.players[seat];

        // ログ: ツモ
        this._logAction('DRAW', seat, { tile: tile.kind });

        if (player.isAi) {
            // AI: ツモ牌を保持してアクションチェック（ツモ和了・リーチ・暗槓）
            this.currentTsumo = tile;
            player.hand.push(tile);
            this._sortHand(player);
            this._updateUI();

            // ツモ和了・リーチ・暗槓のチェック
            const hasAction = this._checkSelfActions(player, tile);
            if (!hasAction) {
                // アクションなし→通常打牌
                setTimeout(() => {
                    this._aiDiscard(seat);
                }, 1000 + Math.random() * 500);
            }
        } else {
            // プレイヤー: ツモ牌を分離した状態で入力を待つ
            this.currentTsumo = tile;
            this.waitingForDiscard = true;

            // リーチ後はツモ切りのみ可能
            if (player.isRiichi) {
                this.validDiscards = [tile.id]; // ツモ牌のみ有効
            }

            if (this.board && !player.isRiichi) {
                this.board.showYourTurn();
            }

            this._updateUI(); // _updateUI 内部で _renderMyHand が呼ばれ currentTsumo が描画される
            this._checkSelfActions(player, this.currentTsumo);
        }
    }

    /** プレイヤーの打牌（クリックで呼ばれる） */
    playerDiscard(tileId) {
        if (!this.waitingForDiscard || this.gameOver) return;
        this.waitingForDiscard = false;

        const player = this.players[0];
        const isRiichiDiscard = this.isRiichiDeclaring;
        this.isRiichiDeclaring = false; // リーチ宣言フラグリセット
        this.validDiscards = null; // 打牌制限リセット

        // ツモ牌がある場合は手牌に合流させる
        if (this.currentTsumo) {
            player.hand.push(this.currentTsumo);
            this.currentTsumo = null;
            this._sortHand(player);
        }

        const idx = player.hand.findIndex(t => t.id == tileId);
        if (idx === -1) {
            this.waitingForDiscard = true; // おかしい場合は復旧
            return;
        }

        const discarded = player.hand.splice(idx, 1)[0];
        this._sortHand(player); // 打牌後にもソートを確定

        player.discards.push({
            tile: discarded.kind,
            isTsumogiri: false,
            isRiichiDeclare: isRiichiDiscard
        });
        // ログ: 打牌
        this._logAction('DISCARD', 0, { tile: discarded.kind, tsumogiri: false, riichi: isRiichiDiscard });

        this.turnCount++;

        // 一発フラグをリセット（打牌したら一発は消える）
        this.players.forEach(p => { if (p.ippatsu) p.ippatsu = false; });

        if (window.soundManager) window.soundManager.playDiscardSound();

        this._updateUI();

        // 次のプレイヤーへの移行前に、鳴き・和了チェック
        const nextSeat = (this.currentTurn + 1) % this.playerCount;
        if (this._checkInterruptActions(discarded, this.currentTurn)) {
            this.pendingInterrupt = { nextSeat };
        } else {
            setTimeout(() => this._doTsumo(nextSeat), 200);
        }
    }

    /** AIの打牌ロジック */
    _aiDiscard(seat) {
        if (this.gameOver) return;
        const player = this.players[seat];

        this.currentTsumo = null; // AIのツモ牌参照をクリア（他家の鳴き時に混入するのを防ぐ）

        let discardIdx = this._aiChooseDiscard(player);
        const discarded = player.hand.splice(discardIdx, 1)[0];
        player.discards.push({ tile: discarded.kind, isTsumogiri: false, isRiichiDeclare: false });
        // ログ: 打牌
        this._logAction('DISCARD', seat, { tile: discarded.kind, tsumogiri: false, riichi: false });

        this.turnCount++;

        // 一発フラグをリセット（打牌したら一発は消える）
        this.players.forEach(p => { if (p.ippatsu) p.ippatsu = false; });

        if (window.soundManager) window.soundManager.playDiscardSound();

        this._updateUI();

        // 次のプレイヤーへの移行前に、鳴き・和了チェック
        const nextSeat = (seat + 1) % this.playerCount;
        if (this._checkInterruptActions(discarded, seat)) {
            this.pendingInterrupt = { nextSeat };
        } else {
            setTimeout(() => this._doTsumo(nextSeat), 200);
        }
    }

    /** AI打牌選択ロジック（勝ちに行く思考 ＋ 防御） */
    _aiChooseDiscard(player) {
        const hand = player.hand;

        // --- 防御ロジック（ベタオリ判定） ---
        // 他家にリーチ者がいるか確認
        const riichiPlayers = this.players.filter(p => p !== player && p.isRiichi);
        // レベル別: beginnerは一切降りない、normalはリーチ者がいる時だけ、advancedはテンパイしてない他家の副露にも警戒(今回はリーチのみとするが降りる閾値を下げるなど)
        const shouldDefend = this.aiLevel !== 'beginner' && riichiPlayers.length > 0 && !player.isRiichi && !this._isTenpai(player);

        if (shouldDefend) {
            // 全リーチ者の捨て牌（現物）を集める
            const safeTiles = new Set();
            riichiPlayers.forEach(rp => {
                rp.discards.forEach(d => safeTiles.add(d.tile));
            });

            // 手牌の中で完全安全牌（現物）を探す
            let safeIdxs = [];
            for (let i = 0; i < hand.length; i++) {
                if (safeTiles.has(hand[i].kind)) {
                    safeIdxs.push(i);
                }
            }
            // 現物があればそれを切る（複数ある場合は孤立価値が低いもの）
            if (safeIdxs.length > 0) {
                safeIdxs.sort((a, b) => this._getTileIsolationValue(hand[a].kind) - this._getTileIsolationValue(hand[b].kind));
                return safeIdxs[0];
            }

            // 現物がない場合は、被害が少なそうな字牌や端牌を優先して切る
            let semiSafeIdxs = [];
            let lowestValue = 999;
            for (let i = 0; i < hand.length; i++) {
                const val = this._getTileIsolationValue(hand[i].kind);
                if (val < lowestValue) {
                    lowestValue = val;
                    semiSafeIdxs = [i];
                } else if (val === lowestValue) {
                    semiSafeIdxs.push(i);
                }
            }
            if (semiSafeIdxs.length > 0) {
                return semiSafeIdxs[Math.floor(Math.random() * semiSafeIdxs.length)];
            }
        }

        // --- 攻撃（通常）ロジック ---
        let bestScore = -1;
        let bestDiscards = [];

        // どの牌を捨てたときの残りの手牌の評価値が最も高くなるかを計算
        for (let i = 0; i < hand.length; i++) {
            // i番目の牌を抜いた13枚をシミュレーション
            const remaining = hand.filter((_, idx) => idx !== i);
            const score = this._calculateHandScore(remaining);

            if (score > bestScore) {
                bestScore = score;
                bestDiscards = [i];
            } else if (score === bestScore) {
                bestDiscards.push(i);
            }
        }

        // 同点の選択肢がある場合は、より不要そうな牌（字牌や端牌）を優先して捨てる
        if (bestDiscards.length > 1) {
            bestDiscards.sort((a, b) => {
                const tileA = hand[a].kind;
                const tileB = hand[b].kind;
                const valA = this._getTileIsolationValue(tileA);
                const valB = this._getTileIsolationValue(tileB);
                return valA - valB; // 価値が低い(小さい)方を先頭へ
            });
        }

        // beginnerレベルの場合は、たまに(20%)ランダムな牌を切る（ミスプレイの演出）
        if (this.aiLevel === 'beginner' && Math.random() < 0.2) {
            return Math.floor(Math.random() * hand.length);
        }

        return bestDiscards[0];
    }

    /** 手牌の期待値（和了への近さ）を評価するヒューリスティック関数 */
    _calculateHandScore(tiles) {
        const counts = {};
        tiles.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });

        // バックトラック無しの簡易的な面子・塔子抜き出しだが、順序違いの2パターンを試して良い方を採用
        const score1 = this._evaluateExtractionOrder(counts, true); // 刻子優先
        const score2 = this._evaluateExtractionOrder(counts, false); // 順子優先

        return Math.max(score1, score2);
    }

    _evaluateExtractionOrder(countsMap, koutsuFirst) {
        let score = 0;
        let tempCounts = { ...countsMap };

        const extractKoutsu = () => {
            for (let k in tempCounts) {
                if (tempCounts[k] >= 3) {
                    score += 1000;
                    tempCounts[k] -= 3;
                }
            }
        };

        const extractShuntsu = () => {
            for (let k in tempCounts) {
                if (tempCounts[k] > 0 && k.includes('_')) {
                    const [suit, numStr] = k.split('_');
                    const n = parseInt(numStr);
                    const n1 = `${suit}_${n + 1}`;
                    const n2 = `${suit}_${n + 2}`;
                    while (tempCounts[k] > 0 && tempCounts[n1] > 0 && tempCounts[n2] > 0) {
                        score += 1000;
                        tempCounts[k]--; tempCounts[n1]--; tempCounts[n2]--;
                    }
                }
            }
        };

        if (koutsuFirst) { extractKoutsu(); extractShuntsu(); }
        else { extractShuntsu(); extractKoutsu(); }

        // 3. 対子 (200pt) - 雀頭候補、または七対子
        for (let k in tempCounts) {
            if (tempCounts[k] >= 2) {
                score += 200;
                tempCounts[k] -= 2;
            }
        }
        // 4. 両面・ペンチャン (100pt), カンチャン (80pt)
        for (let k in tempCounts) {
            if (tempCounts[k] > 0 && k.includes('_')) {
                const [suit, numStr] = k.split('_');
                const n = parseInt(numStr);
                const n1 = `${suit}_${n + 1}`;
                const n2 = `${suit}_${n + 2}`;
                if (tempCounts[n1] > 0) {
                    score += 100; // 両面 or ペンチャン
                    tempCounts[k]--; tempCounts[n1]--;
                } else if (tempCounts[n2] > 0) {
                    score += 80; // カンチャン
                    tempCounts[k]--; tempCounts[n2]--;
                }
            }
        }
        // 5. 孤立牌の評価
        for (let k in tempCounts) {
            if (tempCounts[k] > 0) {
                if (k.includes('_')) {
                    const n = parseInt(k.split('_')[1]);
                    // 中張牌は他とくっつきやすいので価値が高い
                    if (n >= 3 && n <= 7) score += 20;
                    else score += 5; // 1,2,8,9
                } else {
                    // 字牌は孤立していると価値が低い
                    score += 0;
                }
            }
        }
        return score;
    }

    _getTileIsolationValue(kind) {
        if (!kind.includes('_')) return 0;
        const n = parseInt(kind.split('_')[1]);
        if (n === 1 || n === 9) return 10;
        if (n === 2 || n === 8) return 20;
        return 30;
    }

    // ═══ 役判定・点数計算 ═══

    /** 役を評価して [{name, han}] を返す */
    _evaluateYaku(handTiles, melds, winTile, isTsumo, seatWind, roundWind, doraIndicators, extra = {}) {
        const yaku = [];
        const isMenzen = melds.every(m => m.type === 'ANKAN' || m.type === 'KITA');
        const counts = {};
        handTiles.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });

        const allKinds = handTiles.map(t => t.kind);
        // 副露牌も含めた全牌種を取得
        const allTileKinds = [...allKinds];
        melds.forEach(m => { if (m.tiles) m.tiles.forEach(k => allTileKinds.push(k)); });

        const isAllSimples = allTileKinds.every(k => {
            if (!k.includes('_')) return false;
            const n = parseInt(k.split('_')[1]);
            return n >= 2 && n <= 8;
        });

        // ── ヘルパー: 么九牌判定 ──
        const isTerminalOrHonor = (k) => {
            if (!k.includes('_')) return true; // 字牌
            const n = parseInt(k.split('_')[1]);
            return n === 1 || n === 9;
        };
        const isTerminal = (k) => {
            if (!k.includes('_')) return false;
            const n = parseInt(k.split('_')[1]);
            return n === 1 || n === 9;
        };

        // ── 国士無双判定 ──
        if (isMenzen && melds.filter(m => m.type !== 'KITA').length === 0) {
            const kokushiKinds = [
                'MAN_1','MAN_9','PIN_1','PIN_9','SOU_1','SOU_9',
                'TON','NAN','SHA','PEI','HAKU','HATSU','CHUN'
            ];
            const hasAll = kokushiKinds.every(k => (counts[k] || 0) >= 1);
            const hasPair = kokushiKinds.some(k => (counts[k] || 0) >= 2);
            if (hasAll && hasPair && allKinds.length === 14) {
                yaku.push({ name: '国士無双', han: 13 });
                return yaku; // 役満は他の役と複合しない
            }
        }

        // 七対子
        if (isMenzen && melds.filter(m => m.type !== 'KITA').length === 0 &&
            Object.values(counts).filter(c => c === 2).length === 7) {
            yaku.push({ name: '七対子', han: 2 });
        }

        // タンヤオ
        if (isAllSimples) yaku.push({ name: 'タンヤオ', han: 1 });

        // 役牌チェック
        const windMap = { '東': 'TON', '南': 'NAN', '西': 'SHA', '北': 'PEI' };
        const yakuhaiKinds = ['HAKU', 'HATSU', 'CHUN'];
        let sangenpaiCount = 0; // 三元牌の刻子/槓子数 (小三元用)
        let sangenpaiPair = false;
        yakuhaiKinds.forEach(k => {
            const c = (counts[k] || 0);
            const hasMeld = melds.some(m => (m.type === 'PON' || m.type === 'KAN') && m.tiles && m.tiles[0] === k);
            if (c >= 3 || hasMeld) {
                sangenpaiCount++;
                if (!yaku.find(y => y.name === this._kindToName(k))) {
                    yaku.push({ name: this._kindToName(k), han: 1 });
                }
            } else if (c === 2) {
                sangenpaiPair = true;
            }
        });

        // ── 小三元 ──
        if (sangenpaiCount === 2 && sangenpaiPair) {
            yaku.push({ name: '小三元', han: 2 });
        }

        // 副露の役牌
        melds.forEach(m => {
            if ((m.type === 'PON' || m.type === 'KAN') && m.tiles && m.tiles.length > 0) {
                const mk = m.tiles[0];
                if (mk === windMap[seatWind] && !yaku.find(y => y.name === '自風牌')) {
                    yaku.push({ name: '自風牌', han: 1 });
                }
                if (mk === windMap[roundWind] && mk !== windMap[seatWind] && !yaku.find(y => y.name === '場風牌')) {
                    yaku.push({ name: '場風牌', han: 1 });
                }
            }
        });
        // 自風（手牌）
        const myWindKind = windMap[seatWind];
        if (myWindKind && (counts[myWindKind] || 0) >= 3 && !yaku.find(y => y.name === '自風牌'))
            yaku.push({ name: '自風牌', han: 1 });
        // 場風（手牌）
        const roundWindKind = windMap[roundWind];
        if (roundWindKind && roundWindKind !== myWindKind && (counts[roundWindKind] || 0) >= 3 && !yaku.find(y => y.name === '場風牌'))
            yaku.push({ name: '場風牌', han: 1 });

        // 門前ツモ
        if (isMenzen && isTsumo) yaku.push({ name: '門前清自摸和', han: 1 });

        // 一発
        if (extra.ippatsu) yaku.push({ name: '一発', han: 1 });

        // 嶺上開花
        if (extra.rinshan && isTsumo) yaku.push({ name: '嶺上開花', han: 1 });

        // 海底摸月 / 河底撈魚
        if (extra.haitei && isTsumo) yaku.push({ name: '海底摸月', han: 1 });
        if (extra.houtei && !isTsumo) yaku.push({ name: '河底撈魚', han: 1 });

        // 一盃口・二盃口
        if (isMenzen && melds.filter(m => m.type !== 'KITA').length === 0) {
            let pairShuntsu = 0;
            const tempCnts = { ...counts };
            for (let k in tempCnts) {
                if (k.includes('_')) {
                    const [suit, numStr] = k.split('_');
                    const n = parseInt(numStr);
                    const k2 = `${suit}_${n + 1}`, k3 = `${suit}_${n + 2}`;
                    while ((tempCnts[k] || 0) >= 2 && (tempCnts[k2] || 0) >= 2 && (tempCnts[k3] || 0) >= 2) {
                        pairShuntsu++;
                        tempCnts[k] -= 2; tempCnts[k2] -= 2; tempCnts[k3] -= 2;
                    }
                }
            }
            if (pairShuntsu >= 2) yaku.push({ name: '二盃口', han: 3 });
            else if (pairShuntsu === 1) yaku.push({ name: '一盃口', han: 1 });
        }

        // 混一色・清一色
        const suits = new Set();
        let hasJihai = false;
        allTileKinds.forEach(k => {
            if (k.includes('_')) suits.add(k.split('_')[0]);
            else hasJihai = true;
        });
        if (suits.size === 1 && !hasJihai) {
            yaku.push({ name: '清一色', han: isMenzen ? 6 : 5 });
        } else if (suits.size === 1 && hasJihai) {
            yaku.push({ name: '混一色', han: isMenzen ? 3 : 2 });
        }

        // 対々和 + 三暗刻
        {
            const nonKitaMelds = melds.filter(m => m.type !== 'KITA');
            let koutsuCount = nonKitaMelds.filter(m => m.type === 'PON' || m.type === 'KAN' || m.type === 'ANKAN').length;
            let ankoCount = nonKitaMelds.filter(m => m.type === 'ANKAN').length;
            const tempCnts2 = { ...counts };
            for (let k in tempCnts2) {
                if (tempCnts2[k] >= 3) {
                    koutsuCount++;
                    ankoCount++; // 手牌中の刻子は暗刻
                    tempCnts2[k] -= 3;
                }
            }
            if (koutsuCount === 4) yaku.push({ name: '対々和', han: 2 });
            if (ankoCount >= 3) yaku.push({ name: '三暗刻', han: 2 });
        }

        // ── 三色同順 ──
        {
            const allShuntsu = [];
            // 副露の順子
            melds.filter(m => m.type === 'CHI').forEach(m => {
                if (m.tiles && m.tiles.length >= 3) {
                    const sorted = [...m.tiles].sort();
                    const [suit, numStr] = sorted[0].split('_');
                    allShuntsu.push({ suit, start: parseInt(numStr) });
                }
            });
            // 手牌中の順子を抽出
            const tc = { ...counts };
            for (let k in tc) {
                if (tc[k] > 0 && k.includes('_')) {
                    const [suit, numStr] = k.split('_');
                    const n = parseInt(numStr);
                    const k2 = `${suit}_${n+1}`, k3 = `${suit}_${n+2}`;
                    while ((tc[k] || 0) >= 1 && (tc[k2] || 0) >= 1 && (tc[k3] || 0) >= 1) {
                        allShuntsu.push({ suit, start: n });
                        tc[k]--; tc[k2]--; tc[k3]--;
                    }
                }
            }
            // 3つの異なる色で同じ数字始まりの順子があるか
            for (let n = 1; n <= 7; n++) {
                const hasMAN = allShuntsu.some(s => s.suit === 'MAN' && s.start === n);
                const hasPIN = allShuntsu.some(s => s.suit === 'PIN' && s.start === n);
                const hasSOU = allShuntsu.some(s => s.suit === 'SOU' && s.start === n);
                if (hasMAN && hasPIN && hasSOU) {
                    yaku.push({ name: '三色同順', han: isMenzen ? 2 : 1 });
                    break;
                }
            }
        }

        // ── 一気通貫 ──
        {
            for (const suit of ['MAN', 'PIN', 'SOU']) {
                // 副露+手牌から順子を集める
                const allSeqs = [];
                melds.filter(m => m.type === 'CHI').forEach(m => {
                    if (m.tiles && m.tiles[0] && m.tiles[0].startsWith(suit)) {
                        const sorted = [...m.tiles].sort();
                        allSeqs.push(parseInt(sorted[0].split('_')[1]));
                    }
                });
                const tc2 = { ...counts };
                for (let n = 1; n <= 7; n++) {
                    const k1 = `${suit}_${n}`, k2 = `${suit}_${n+1}`, k3 = `${suit}_${n+2}`;
                    while ((tc2[k1]||0) >= 1 && (tc2[k2]||0) >= 1 && (tc2[k3]||0) >= 1) {
                        allSeqs.push(n);
                        tc2[k1]--; tc2[k2]--; tc2[k3]--;
                    }
                }
                if (allSeqs.includes(1) && allSeqs.includes(4) && allSeqs.includes(7)) {
                    yaku.push({ name: '一気通貫', han: isMenzen ? 2 : 1 });
                    break;
                }
            }
        }

        // ── チャンタ / 純チャン / 混老頭 ──
        // 面子分解して各グループに么九牌が含まれるかを正確に判定する
        {
            const groups = this._decomposeIntoGroups(counts, melds);
            if (groups) {
                // 各グループ（面子＋雀頭）に1枚以上の么九牌を含むか
                const allGroupsHaveTermOrHonor = groups.every(g =>
                    g.some(k => isTerminalOrHonor(k))
                );
                // 各グループが老頭牌(1,9)のみか（字牌のみのグループも許容）
                const allGroupsOnlyTermOrHonor = groups.every(g =>
                    g.every(k => isTerminalOrHonor(k))
                );
                // 数牌の順子を含むか（123, 789 等）
                const hasShuntsuGroup = groups.some(g =>
                    g.length === 3 && g[0].includes('_') && g[0].split('_')[0] === g[1].split('_')[0]
                    && parseInt(g[1].split('_')[1]) === parseInt(g[0].split('_')[1]) + 1
                );

                if (allGroupsHaveTermOrHonor && !isAllSimples) {
                    if (allGroupsOnlyTermOrHonor && !hasShuntsuGroup) {
                        // 全グループが么九牌のみ（刻子/対子のみ）→ 混老頭 or 純チャン候補
                        if (!hasJihai && allTileKinds.every(k => isTerminal(k))) {
                            // 数牌の1,9のみ → 清老頭（役満）は割愛、混老頭とする
                            yaku.push({ name: '混老頭', han: 2 });
                        } else if (hasJihai) {
                            yaku.push({ name: '混老頭', han: 2 });
                        }
                    } else if (!hasJihai) {
                        // 字牌なし + 各面子に1/9を含む → 純チャン
                        yaku.push({ name: '純チャン', han: isMenzen ? 3 : 2 });
                    } else {
                        // 字牌あり + 各面子に么九牌を含む → チャンタ
                        yaku.push({ name: 'チャンタ', han: isMenzen ? 2 : 1 });
                    }
                }
            }
        }

        // ドラ
        let doraCnt = 0;
        const doraMap = {
            'MAN_1': 'MAN_2', 'MAN_2': 'MAN_3', 'MAN_3': 'MAN_4', 'MAN_4': 'MAN_5', 'MAN_5': 'MAN_6',
            'MAN_6': 'MAN_7', 'MAN_7': 'MAN_8', 'MAN_8': 'MAN_9', 'MAN_9': 'MAN_1',
            'PIN_1': 'PIN_2', 'PIN_2': 'PIN_3', 'PIN_3': 'PIN_4', 'PIN_4': 'PIN_5', 'PIN_5': 'PIN_6',
            'PIN_6': 'PIN_7', 'PIN_7': 'PIN_8', 'PIN_8': 'PIN_9', 'PIN_9': 'PIN_1',
            'SOU_1': 'SOU_2', 'SOU_2': 'SOU_3', 'SOU_3': 'SOU_4', 'SOU_4': 'SOU_5', 'SOU_5': 'SOU_6',
            'SOU_6': 'SOU_7', 'SOU_7': 'SOU_8', 'SOU_8': 'SOU_9', 'SOU_9': 'SOU_1',
            'TON': 'NAN', 'NAN': 'SHA', 'SHA': 'PEI', 'PEI': 'TON',
            'HAKU': 'HATSU', 'HATSU': 'CHUN', 'CHUN': 'HAKU'
        };
        doraIndicators.forEach(indicator => {
            const doraKind = doraMap[indicator];
            if (doraKind) doraCnt += (counts[doraKind] || 0);
        });
        handTiles.forEach(t => { if (t.isRed) doraCnt++; });
        if (doraCnt > 0) yaku.push({ name: 'ドラ', han: doraCnt });

        // 平和: 門前 + 4面子すべてが順子 + 雀頭が役牌でない + 両面待ち
        if (isMenzen && melds.filter(m => m.type !== 'KITA').length === 0) {
            const yakuhaiSet = new Set(['HAKU', 'HATSU', 'CHUN', windMap[seatWind], windMap[roundWind]]);
            const groups = this._decomposeIntoGroups(counts, []);
            if (groups) {
                // 雀頭を特定（2枚のグループ）
                const jantai = groups.find(g => g.length === 2);
                // 面子（3枚のグループ）を取得
                const mentsuGroups = groups.filter(g => g.length === 3);

                // 条件1: 4面子すべてが順子（数牌の連番）
                const allShuntsu = mentsuGroups.length === 4 && mentsuGroups.every(g => {
                    if (!g[0].includes('_')) return false;
                    const s = g[0].split('_')[0];
                    const nums = g.map(k => parseInt(k.split('_')[1])).sort((a, b) => a - b);
                    return g.every(k => k.startsWith(s + '_'))
                        && nums[1] === nums[0] + 1 && nums[2] === nums[0] + 2;
                });

                // 条件2: 雀頭が役牌でない
                const jantaiNotYakuhai = jantai && !yakuhaiSet.has(jantai[0]);

                // 条件3: 両面待ち判定（和了牌が順子の端で、ペンチャンでない）
                let isRyanmen = false;
                if (winTile) {
                    const wk = winTile.kind || winTile;
                    for (const g of mentsuGroups) {
                        if (!g.includes(wk)) continue;
                        if (!wk.includes('_')) continue;
                        const s = wk.split('_')[0];
                        const nums = g.map(k => parseInt(k.split('_')[1])).sort((a, b) => a - b);
                        const wn = parseInt(wk.split('_')[1]);
                        // 和了牌が順子の最小 or 最大で、かつペンチャンでない
                        if (wn === nums[0] && nums[2] !== 9) { isRyanmen = true; break; }
                        if (wn === nums[2] && nums[0] !== 1) { isRyanmen = true; break; }
                    }
                }

                if (allShuntsu && jantaiNotYakuhai && isRyanmen) {
                    yaku.push({ name: '平和', han: 1 });
                }
            }
        }

        // ドラのみでは和了不可（空配列を返す）
        const realYaku = yaku.filter(y => y.name !== 'ドラ');
        if (realYaku.length === 0) return [];

        return yaku;
    }

    _kindToName(k) {
        const m = { 'HAKU': '白', 'HATSU': '發', 'CHUN': '中', 'TON': '東', 'NAN': '南', 'SHA': '西', 'PEI': '北' };
        return m[k] || k;
    }

    /**
     * 手牌を面子（刻子/順子）+ 雀頭に分解し、各グループの牌リストを返す。
     * チャンタ/平和などの面子単位判定に使用。
     * @param {Object} counts 手牌の種類別カウント {kind: count}
     * @param {Array} melds 副露配列
     * @returns {Array<Array<string>>|null} グループ配列 or null（分解不能）
     */
    _decomposeIntoGroups(counts, melds) {
        const nonKitaMelds = (melds || []).filter(m => m.type !== 'KITA');
        const meldCount = nonKitaMelds.length;

        // 副露グループを先に追加
        const meldGroups = nonKitaMelds.map(m => m.tiles ? [...m.tiles] : []);

        // 再帰で面子を抜き出す
        const extract = (cnts, groupsSoFar, needed) => {
            if (needed === 0) {
                // 残りが0枚ならOK
                const totalLeft = Object.values(cnts).reduce((a, b) => a + b, 0);
                return totalLeft === 0 ? groupsSoFar : null;
            }

            // 最初に見つかった牌種を使う（アルファベット順ソートで決定的に）
            const keys = Object.keys(cnts).sort();
            for (const k of keys) {
                if (cnts[k] <= 0) continue;

                // 刻子
                if (cnts[k] >= 3) {
                    cnts[k] -= 3;
                    const result = extract(cnts, [...groupsSoFar, [k, k, k]], needed - 1);
                    if (result) return result;
                    cnts[k] += 3;
                }

                // 順子
                if (k.includes('_')) {
                    const [suit, numStr] = k.split('_');
                    const n = parseInt(numStr);
                    const k2 = `${suit}_${n + 1}`;
                    const k3 = `${suit}_${n + 2}`;
                    if ((cnts[k] || 0) >= 1 && (cnts[k2] || 0) >= 1 && (cnts[k3] || 0) >= 1) {
                        cnts[k]--; cnts[k2]--; cnts[k3]--;
                        const result = extract(cnts, [...groupsSoFar, [k, k2, k3]], needed - 1);
                        if (result) return result;
                        cnts[k]++; cnts[k2]++; cnts[k3]++;
                    }
                }

                break; // 最初の非ゼロ牌種のみ試行（効率化）
            }
            return null;
        };

        // 雀頭を抜いてから4-meldCount面子を分解
        const needed = 4 - meldCount;
        for (const k of Object.keys(counts).sort()) {
            if (counts[k] >= 2) {
                const cnts = { ...counts };
                cnts[k] -= 2;
                // ゼロエントリを除去
                Object.keys(cnts).forEach(key => { if (cnts[key] <= 0) delete cnts[key]; });
                const result = extract(cnts, [...meldGroups, [k, k]], needed);
                if (result) return result;
            }
        }
        return null;
    }

    /** 符計算 */
    _calculateFu(handTiles, melds, winTile, isTsumo, isMenzen, seatWind, roundWind, yakuList) {
        // 七対子は固定25符
        if (yakuList.some(y => y.name === '七対子')) return 25;
        // 国士無双は符計算なし
        if (yakuList.some(y => y.name === '国士無双')) return 30;

        let fu = 20; // 副底

        // ツモ/ロンの符
        if (isMenzen && !isTsumo) fu += 10; // 門前ロン
        if (isTsumo && !yakuList.some(y => y.name === '平和')) fu += 2; // ツモ符（平和ツモ除く）

        // 面子の符（副露分）
        const windMap = { '東': 'TON', '南': 'NAN', '西': 'SHA', '北': 'PEI' };
        const isYakuhai = (k) => ['HAKU','HATSU','CHUN',windMap[seatWind],windMap[roundWind]].includes(k);
        const isYaochu = (k) => {
            if (!k.includes('_')) return true;
            const n = parseInt(k.split('_')[1]);
            return n === 1 || n === 9;
        };

        melds.forEach(m => {
            if (m.type === 'PON') {
                fu += isYaochu(m.tiles[0]) ? 4 : 2; // 明刻
            } else if (m.type === 'KAN') {
                fu += isYaochu(m.tiles[0]) ? 16 : 8; // 明槓
            } else if (m.type === 'ANKAN') {
                fu += isYaochu(m.tiles[0]) ? 32 : 16; // 暗槓
            }
        });

        // 手牌中の刻子の符
        const counts = {};
        handTiles.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });
        for (let k in counts) {
            if (counts[k] >= 3) {
                fu += isYaochu(k) ? 8 : 4; // 暗刻
            }
        }

        // 雀頭の符
        for (let k in counts) {
            if (counts[k] === 2) {
                if (isYakuhai(k)) fu += 2;
                break;
            }
        }

        // 平和ツモは20符固定
        if (yakuList.some(y => y.name === '平和') && isTsumo) return 20;

        // 10の位に切り上げ
        return Math.ceil(fu / 10) * 10;
    }

    /** 翻数・符から点数を計算 */
    _calculateScore(han, isDealer, isTsumo, fu = 30) {
        let base;
        if (han >= 13) base = 8000;      // 役満
        else if (han >= 11) base = 6000; // 三倍満
        else if (han >= 8) base = 4000;  // 倍満
        else if (han >= 6) base = 3000;  // 跳満
        else if (han >= 5 || (han === 4 && fu >= 30) || (han === 3 && fu >= 60)) base = 2000; // 満貫
        else base = fu * Math.pow(2, han + 2);

        // 満貫以上はbaseが上限で固定される
        if (base > 2000) base = Math.min(base, 8000);

        if (isDealer) {
            if (isTsumo) return { total: base * 6, each: base * 2 };
            return { total: base * 6, each: 0 };
        } else {
            if (isTsumo) return { total: base * 4, dealerPay: base * 2, childPay: base };
            return { total: base * 4, each: 0 };
        }
    }

    /** 待ち牌を取得する */
    getWaitingTiles(player) {
        if (!player) return [];
        const hand = player.hand;
        const waiting = [];
        for (const kind of AiGameEngine.ALL_KINDS) {
            const testTile = { kind, id: -1, isRed: false };
            if (AiGameEngine.isAgari([...hand, testTile], player.melds.length)) {
                // 残り枚数をカウント
                let remaining = 4;
                // 手牌にある分
                this.players.forEach(p => {
                    p.hand.forEach(t => { if (t.kind === kind) remaining--; });
                });
                // 捨て牌にある分
                this.players.forEach(p => {
                    p.discards.forEach(d => { if (d.tile === kind) remaining--; });
                });
                // 副露にある分
                this.players.forEach(p => {
                    p.melds.forEach(m => {
                        if (m.tiles) m.tiles.forEach(t => { if (t === kind) remaining--; });
                    });
                });
                if (remaining > 0) {
                    waiting.push({ kind, remaining });
                }
            }
        }
        return waiting;
    }

    /** テンパイ判定 — 何か1枚追加で和了できるか */
    _isTenpai(player) {
        const hand = player.hand;
        for (const kind of AiGameEngine.ALL_KINDS) {
            const testTile = { kind, id: -1, isRed: false };
            if (AiGameEngine.isAgari([...hand, testTile], player.melds.length)) return true;
        }
        return false;
    }

    /** テンパイ判定 (手牌配列から直接判定) */
    _isTenpaiCheck(tiles) {
        for (const kind of AiGameEngine.ALL_KINDS) {
            const testTile = { kind, id: -1, isRed: false };
            if (AiGameEngine.isAgari([...tiles, testTile], 0)) return true;
        }
        return false;
    }

    /** フリテン判定 — 待ち牌が自分の河にあるか */
    _isFuriten(player) {
        const discardedKinds = new Set(player.discards.map(d => d.tile));
        for (const kind of AiGameEngine.ALL_KINDS) {
            const testTile = { kind, id: -1, isRed: false };
            if (AiGameEngine.isAgari([...player.hand, testTile], player.melds.length)) {
                if (discardedKinds.has(kind)) return true;
            }
        }
        return false;
    }

    /** リーチ可能判定 */
    _canRiichi(player) {
        if (player.isRiichi) return false;
        if (player.score < 1000) return false;
        const isMenzen = (player.melds || []).every(m => m.type === 'ANKAN' || m.type === 'KITA');
        if (!isMenzen) return false;
        return this._isTenpai(player);
    }

    /** 流局・終局処理（テンパイ判定あり） */
    _handleDraw() {
        if (this.gameOver && this.gameOverHandled) return;
        this.gameOver = true;
        this.gameOverHandled = true;

        // ログ: 流局
        this._logAction('DRAW_ROUND', 0, { type: 'Ryuukyoku' });

        // テンパイ判定
        const tenpaiPlayers = [];
        const notenPlayers = [];
        this.players.forEach((p, i) => {
            if (this._isTenpai(p)) tenpaiPlayers.push(i);
            else notenPlayers.push(i);
        });

        // テンパイ者とノーテン者の間で3000点移動
        if (tenpaiPlayers.length > 0 && tenpaiPlayers.length < this.playerCount) {
            const totalPay = 3000;
            const payPerNoten = Math.floor(totalPay / notenPlayers.length);
            const gainPerTenpai = Math.floor(totalPay / tenpaiPlayers.length);
            notenPlayers.forEach(i => this.players[i].score -= payPerNoten);
            tenpaiPlayers.forEach(i => this.players[i].score += gainPerTenpai);
        }

        // 親がテンパイなら連荘
        const dealerIdx = this.players.findIndex(p => p.wind === '東');
        const isRenchan = tenpaiPlayers.includes(dealerIdx);

        const tenpaiNames = tenpaiPlayers.map(i => this.players[i].name).join(', ');
        const resultMsg = tenpaiPlayers.length === 0 ? '全員ノーテン'
            : tenpaiPlayers.length === this.playerCount ? '全員テンパイ'
                : `テンパイ: ${tenpaiNames}`;

        if (this.board) {
            const rankings = this.players.map(s => ({ name: s.wind, han: s.name + ' (' + s.score + ')' }));
            this.board.showResult('流局', rankings, 0, resultMsg);

            // 流局時、他家の手牌を開示する
            this.players.forEach((p, i) => {
                if (i !== 0) { // 自家以外
                    const seatMap = this._getSeatIndex(i);
                    this.board.revealOtherHandFaceUp(seatMap, p.hand);
                }
            });

            const btn = document.getElementById('btn-next-round');
            if (btn) {
                const isOrasuEnd = this.isOrasu() && !isRenchan;
                const isGameEnd = this.players.some(p => p.score < 0) || isOrasuEnd || this._checkGameEnd();

                if (isGameEnd) {
                    btn.textContent = '最終結果へ';
                    btn.onclick = () => this._showFinalResult();
                } else {
                    btn.textContent = '次の局へ';
                    btn.onclick = () => {
                        this.board.hideResult();
                        this._startNextRound(isRenchan);
                    };
                }
            }
        }
    }

    /** 半荘終了・最終リザルト表示 */
    _showFinalResult() {
        const sorted = [...this.players].map((p, i) => ({ ...p, originalIdx: i })).sort((a, b) => b.score - a.score);
        const myRank = sorted.findIndex(p => p.originalIdx === 0) + 1; // 1〜4位

        let resultMsg = '対局完了（ゲーム終了）\n';
        try {
            if (typeof ProfileManager !== 'undefined') {
                const res = ProfileManager.applyMatchResult(myRank, this.players[0].score);
                resultMsg = `最終順位: ${myRank}位 / 獲得Pt: ${res.ptChange > 0 ? '+' : ''}${res.ptChange} / 獲得コイン: +${res.coinReward} 💰`;

                if (res.newRank.id !== res.oldRank.id) {
                    resultMsg += `\n✨ ${res.oldRank.name} ➡️ ${res.newRank.name} ✨`;
                }
            }
        } catch (e) {
            console.error("ProfileManager Error", e);
        }

        const rankings = sorted.map((s, i) => ({ name: `${i + 1}位`, han: s.name + ' (' + s.score + ')' }));
        this.board.showResult('最終結果', rankings, this.players[0].score, resultMsg);

        // ログ: 保存
        this.gameLog.endAt = new Date().toISOString();
        localStorage.setItem('mahjong_replay_log', JSON.stringify(this.gameLog));
        console.log('[AiGameEngine] Saved game log to localStorage');

        const btn = document.getElementById('btn-next-round');
        if (btn) {
            btn.textContent = 'ロビーへ戻る';
            btn.onclick = () => { window.location.href = 'index.html'; };
        }
    }

    /** オーラス（最終局）かどうか判定 */
    isOrasu() {
        let currentTotalRound = 0;
        if (this.roundWind === '東') currentTotalRound = this.roundNumber;
        else if (this.roundWind === '南') currentTotalRound = 4 + this.roundNumber;
        else currentTotalRound = 8 + this.roundNumber; // 西風

        if (this.playerCount === 3) {
            currentTotalRound = (this.roundWind === '東' ? 0 : 3) + this.roundNumber;
            const targetMax = this.maxRound === 4 ? 3 : 6;
            return currentTotalRound === targetMax;
        }

        return currentTotalRound === this.maxRound;
    }

    /** 終局判定 */
    _checkGameEnd() {
        // ハコ割れチェック
        if (this.players.some(p => p.score < 0)) return true;

        // 設定局数到達チェック（東風戦なら東4つ、半荘なら南4つ終わったか）
        // maxRoundが4なら東風戦。roundWindが'南'になったら終わり
        // maxRoundが8なら半荘戦。roundWindが'西'になったら終わり
        let currentTotalRound = 0;
        if (this.roundWind === '東') currentTotalRound = this.roundNumber;
        else if (this.roundWind === '南') currentTotalRound = 4 + this.roundNumber;
        else currentTotalRound = 8 + this.roundNumber; // 西風

        if (this.playerCount === 3) {
            // 三麻の特例対応：東3局または南3局で終わりとする
            currentTotalRound = (this.roundWind === '東' ? 0 : 3) + this.roundNumber;
            const targetMax = this.maxRound === 4 ? 3 : 6;
            return currentTotalRound > targetMax;
        }

        return currentTotalRound > this.maxRound;
    }

    /** 次の局へ移行する */
    _startNextRound(isRenchan) {
        if (isRenchan) {
            this.honba++;
        } else {
            this.roundNumber++;
            this.honba = 0;
            if (this.playerCount === 3 && this.roundNumber > 3) {
                this.roundNumber = 1;
                this.roundWind = this.roundWind === '東' ? '南' : '西';
            } else if (this.playerCount === 4 && this.roundNumber > 4) {
                this.roundNumber = 1;
                this.roundWind = this.roundWind === '東' ? '南' : '西';
            }
            // 親の移動 (インスタンスコピーを使って風を回転させる)
            this.windsOrder.unshift(this.windsOrder.pop());
            this.players.forEach((p, i) => p.wind = this.windsOrder[i % this.playerCount]);
        }

        this.gameOver = false;
        this.gameOverHandled = false;
        this.waitingForDiscard = false;
        this.currentTsumo = null;
        this.turnCount = 0;

        // 手牌と河・副露をリセット
        this.players.forEach(p => {
            p.hand = [];
            p.discards = [];
            p.melds = [];
            p.isRiichi = false;
            p.ippatsu = false;
        });

        // 山づくりと配牌から再開
        this._buildWall();
        
        // ログ: 新局開始
        this._initRoundLog();

        this._dealInitial();

        // ログ: 配牌
        this.players.forEach((p, i) => {
            this._logAction('DEAL', i, { tiles: p.hand.map(t => t.kind) });
        });

        this._updateUI();

        // 親（起家）からツモ開始
        const eastSeat = this.players.findIndex(p => p.wind === '東') || 0;
        this._doTsumo(eastSeat);
    }

    /** 自家の手牌描画 */
    _renderMyHand(player) {
        if (!this.board) return;
        const tiles = player.hand.map(t => ({ kind: t.kind, id: t.id, isRed: t.isRed }));

        // 自分のターンの時のみツモ牌を描画する（AIのツモ牌が誤って表示されるのを防ぐ）
        const isMyTurn = this.currentTurn === 0;
        const tsumo = (isMyTurn && this.currentTsumo) ? { kind: this.currentTsumo.kind, id: this.currentTsumo.id, isRed: this.currentTsumo.isRed } : null;

        this.board.renderMyHand(tiles, tsumo, this.validDiscards);
    }

    /** UI全体更新 */
    _updateUI() {
        if (!this.board) return;

        // ヘッダー
        let roundName = this.roundWind + this.roundNumber + '局';
        if (this.isOrasu()) roundName += ' (オーラス)';

        this.board.updateHeader(
            roundName,
            this.honba,
            this.riichiSticks,
            this.wall.length,
            this.doraIndicators
        );

        // プレイヤー情報
        this.players.forEach((p, i) => {
            const seatMap = this._getSeatIndex(i);
            this.board.updatePlayerInfo(seatMap, {
                name: p.name,
                wind: p.wind,
                score: p.score,
                isActive: i === this.currentTurn,
                isRiichi: p.isRiichi
            });
        });

        // ターンインジケーター（アクティブターンの視覚的ハイライト）の更新
        this._updateTurnIndicator();

        // 自家の手牌
        this._renderMyHand(this.players[0]);

        // 待ち牌表示
        this._renderMachiDisplay();

        // 他家の手牌（裏向き）
        for (let i = 1; i < this.playerCount; i++) {
            const seatMap = this._getSeatIndex(i);
            this.board.renderOtherHand(seatMap, this.players[i].hand.length);
        }

        // 全プレイヤーの河と副露
        this.players.forEach((p, i) => {
            const seatMap = this._getSeatIndex(i);
            this.board.renderDiscards(seatMap, p.discards);
            this.board.renderMelds(seatMap, p.melds);
        });
    }

    /** 手番ハイライトの更新 */
    _updateTurnIndicator() {
        if (!this.board) return;
        this.players.forEach((p, i) => {
            const seatMap = this._getSeatIndex(i);
            const infoEl = document.getElementById(`player-info-${seatMap}`);
            if (infoEl) {
                if (i === this.currentTurn) {
                    infoEl.classList.add('active-turn');
                } else {
                    infoEl.classList.remove('active-turn');
                }
            }
        });
    }

    /** 待ち牌表示の更新 */
    _renderMachiDisplay() {
        if (!this.board) return;
        const myPlayer = this.players[0];
        let waitingTiles = [];
        if (this._isTenpai(myPlayer)) {
            waitingTiles = this.getWaitingTiles(myPlayer);
        }
        this.board.renderMachi(waitingTiles);
    }

    // ── アクション関連の追加メソッド ──

    /** プレイヤー・AI(ツモ番)のアクションチェック */
    _checkSelfActions(player, tsumoTile) {
        // Bug-1修正: AI側はツモ牌が既にhandにpushされているので、handをそのまま使う
        // プレイヤー側はツモ牌が別管理なので[...hand, tsumoTile]で結合する
        const allHand = player.isAi ? [...player.hand] : [...player.hand, tsumoTile];
        const canAgari = AiGameEngine.isAgari(allHand, player.melds.length);

        // Bug-2修正: 和了形でも役がなければツモ/ロン不可
        let canTsumo = false;
        if (canAgari) {
            const testYaku = this._evaluateYaku(allHand, player.melds, tsumoTile, true,
                player.wind, this.roundWind, this.doraIndicators, {});
            // ドラのみ・赤ドラのみでは和了不可
            const hasRealYaku = testYaku.some(y => y.name !== 'ドラ');
            canTsumo = hasRealYaku;
        }

        const peiCount = allHand.filter(t => t.kind === 'PEI').length;
        const counts = {};
        allHand.forEach(t => { counts[t.kind] = (counts[t.kind] || 0) + 1; });

        let canKanKind = null;
        for (let kind in counts) {
            if (counts[kind] === 4) canKanKind = kind;
        }

        // --- AIの場合 ---
        if (player.isAi) {
            if (canTsumo) {
                setTimeout(() => this._callWin('ツモ', this.currentTurn), 500);
                return true;
            }
            // AIリーチ
            const riichiProb = this.aiLevel === 'beginner' ? 0.3 : this.aiLevel === 'advanced' ? 0.8 : 0.6;
            if (this._canRiichi(player) && Math.random() < riichiProb) {
                setTimeout(() => this._callRiichi(this.currentTurn), 500);
                return true;
            }
            if (this.playerCount === 3 && peiCount >= 1) {
                setTimeout(() => this._callKita(player), 500);
                return true;
            }
            if (canKanKind && Math.random() < 0.2) {
                setTimeout(() => this._callAnkan(canKanKind, player), 500);
                return true;
            }
            return false;
        }

        // --- プレイヤーの場合 ---
        if (!this.actionPanel) return false;

        const chkAutoAgari = document.getElementById('chk-auto-agari');
        if (canTsumo && chkAutoAgari && chkAutoAgari.checked) {
            setTimeout(() => this._callWin('ツモ', 0), 100);
            return true;
        }

        const actions = [];
        const callbacks = {};

        if (canTsumo) {
            actions.push('tsumo');
            callbacks.tsumo = () => this._callWin('ツモ', 0);
        }
        if (this._canRiichi(player)) {
            actions.push('riichi');
            callbacks.riichi = () => this._callRiichi(0);
        }
        if (canKanKind) {
            actions.push('kan');
            callbacks.kan = () => this._callAnkan(canKanKind, player);
        }
        if (this.playerCount === 3 && peiCount >= 1) {
            actions.push('kita');
            callbacks.kita = () => this._callKita(player);
        }

        if (actions.length > 0) {
            actions.push('skip');
            callbacks.skip = () => { };
            this.actionPanel.setCallbacks(callbacks);
            this.actionPanel.show(actions);
            return true;
        }
        return false;
    }

    /** AIが鳴くべきかどうか（役無しによる詰みを防止する判定） */
    _aiShouldCall(player, callTiles) {
        const kind = callTiles[0];
        const isYakuhaiKind = (k) => {
            const windMap = { '東': 'TON', '南': 'NAN', '西': 'SHA', '北': 'PEI' };
            const isDragon = ['HAKU', 'HATSU', 'CHUN'].includes(k);
            const isRoundWind = k === windMap[this.roundWind];
            const isSeatWind = k === windMap[player.wind];
            return isDragon || isRoundWind || isSeatWind;
        };

        // 1. 鳴き自体が役牌ならOK
        if (callTiles[0] === callTiles[1] && isYakuhaiKind(kind)) return true;

        // 2. 既に役牌を鳴いているならOK
        const hasYakuhaiMeld = player.melds.some(m => {
            if (m.type === 'PON' || m.type === 'KAN' || m.type === 'ANKAN') {
                return m.tiles && m.tiles.length > 0 && isYakuhaiKind(m.tiles[0]);
            }
            return false;
        });
        if (hasYakuhaiMeld) return true;

        // 3. タンヤオの可能性があるならOK
        const isTerminalOrHonor = (k) => {
            if (!k.includes('_')) return true;
            const n = parseInt(k.split('_')[1]);
            return n === 1 || n === 9;
        };
        const callIsSimple = callTiles.every(k => !isTerminalOrHonor(k));
        const existingMeldsAreSimple = player.melds.every(m => m.tiles && m.tiles.every(k => !isTerminalOrHonor(k)));

        if (callIsSimple && existingMeldsAreSimple) return true;

        // 役が確定しないなら鳴かない
        return false;
    }

    /** 他家打牌時の割り込み（ポン・カン・ロン・チー）チェック（全プレイヤー対象） */
    _checkInterruptActions(discardedTile, fromSeat) {
        // --- 1. ロン判定（フリテンチェック付き + 役チェック付き） ---
        for (let i = 1; i < this.playerCount; i++) {
            const seat = (fromSeat + i) % this.playerCount;
            const p = this.players[seat];
            if (AiGameEngine.isAgari([...p.hand, discardedTile], p.melds.length)) {
                // フリテンチェック
                if (this._isFuriten(p)) continue;

                // Bug-2修正: 役チェック — ドラのみでは和了不可
                const testYaku = this._evaluateYaku([...p.hand, discardedTile], p.melds, discardedTile, false,
                    p.wind, this.roundWind, this.doraIndicators, {});
                const hasRealYaku = testYaku.some(y => y.name !== 'ドラ');
                if (!hasRealYaku) continue;

                if (p.isAi) {
                    setTimeout(() => this._callWin('ロン', seat, discardedTile, fromSeat), 500);
                    return true;
                } else if (this.actionPanel) {
                    this._showPlayerInterruptActions('ron', seat, discardedTile, fromSeat, p);
                    return true;
                }
            }
        }

        // --- 2. ポン・カン判定 ---
        for (let i = 1; i < this.playerCount; i++) {
            const seat = (fromSeat + i) % this.playerCount;
            const p = this.players[seat];
            if (p.isRiichi) continue; // リーチ中は鳴き不可
            const count = p.hand.filter(t => t.kind === discardedTile.kind).length;

            if (p.isAi) {
                if (count >= 2 && this._aiShouldCall(p, [discardedTile.kind, discardedTile.kind, discardedTile.kind])) {
                    if (count >= 3 && Math.random() < 0.2) {
                        setTimeout(() => this._callDaiminkan(discardedTile, fromSeat, p), 500);
                        return true;
                    } else if (Math.random() < 0.3) {
                        setTimeout(() => this._callPon(discardedTile, fromSeat, p), 500);
                        return true;
                    }
                }
            } else if (this.actionPanel) {
                const actions = [];
                if (count >= 2) actions.push('pon');
                if (count >= 3) actions.push('kan');
                if (actions.length > 0) {
                    this._showPlayerInterruptActions(actions, seat, discardedTile, fromSeat, p);
                    return true;
                }
            }
        }

        // --- 3. チー判定（下家=fromSeatの次の席のみ） ---
        const chiSeat = (fromSeat + 1) % this.playerCount;
        const chiPlayer = this.players[chiSeat];
        if (!chiPlayer.isRiichi) {
            const chiCombos = this._findChiCombos(chiPlayer, discardedTile.kind);
            if (chiCombos.length > 0) {
                if (chiPlayer.isAi) {
                    // 有効なチーの組み合わせ（タンヤオ等が成立するもの）を探す
                    const validCombos = chiCombos.filter(combo => this._aiShouldCall(chiPlayer, [discardedTile.kind, combo[0], combo[1]]));
                    if (validCombos.length > 0 && Math.random() < 0.25) {
                        const combo = validCombos[0];
                        setTimeout(() => this._callChi(discardedTile, fromSeat, chiPlayer, combo), 500);
                        return true;
                    }
                } else if (this.actionPanel) {
                    const actions = ['chi'];
                    this._showPlayerInterruptActions(actions, chiSeat, discardedTile, fromSeat, chiPlayer, chiCombos);
                    return true;
                }
            }
        }

        return false;
    }



    _callWin(type, seat, winTile = null, fromSeat = null) {
        if (window.soundManager) window.soundManager.speak(type);
        this.gameOver = true;
        // ログ: 和了
        this._logAction('WIN', seat, { type, winTile: winTile ? winTile.kind : null, fromSeat });

        const player = this.players[seat];
        const isTsumo = (type === 'ツモ');
        const isDealer = (player.wind === '東');

        // 手牌にツモ牌を合流
        const allHand = [...player.hand];
        if (winTile) allHand.push(winTile);
        else if (this.currentTsumo) allHand.push(this.currentTsumo);

        // 追加役コンテキスト
        const extra = {
            ippatsu: player.ippatsu || false,
            rinshan: this._isRinshanWin || false,
            haitei: isTsumo && this.wall.length === 0,
            houtei: !isTsumo && this.wall.length === 0
        };
        this._isRinshanWin = false;

        // 役判定
        const isMenzen = (player.melds || []).every(m => m.type === 'ANKAN' || m.type === 'KITA');
        const yakuList = this._evaluateYaku(allHand, player.melds, winTile, isTsumo,
            player.wind, this.roundWind, this.doraIndicators, extra);
        const totalHan = yakuList.reduce((s, y) => s + y.han, 0);

        // 符計算
        const fu = this._calculateFu(allHand, player.melds, winTile, isTsumo, isMenzen,
            player.wind, this.roundWind, yakuList);

        // 点数計算
        const scoreInfo = this._calculateScore(totalHan, isDealer, isTsumo, fu);
        // 100点単位に切り上げ
        const score = Math.ceil(scoreInfo.total / 100) * 100;

        const transfers = [];
        transfers.push({ seat: this._getSeatIndex(seat), amount: score + this.riichiSticks * 1000 });

        player.score += score;
        if (fromSeat !== null) {
            this.players[fromSeat].score -= score;
            transfers.push({ seat: this._getSeatIndex(fromSeat), amount: -score });
        } else {
            // Bug-7修正: ツモ和了時の点数分配を親/子で正しく分ける
            this.players.forEach((p, i) => {
                if (i !== seat) {
                    let pay;
                    if (isDealer) {
                        // 親ツモ: 子全員が同額 (each)
                        pay = Math.ceil(scoreInfo.each / 100) * 100;
                    } else {
                        // 子ツモ: 親は dealerPay, 他の子は childPay
                        const otherIsDealer = (this.players[i].wind === '東');
                        pay = Math.ceil((otherIsDealer ? scoreInfo.dealerPay : scoreInfo.childPay) / 100) * 100;
                    }
                    p.score -= pay;
                    transfers.push({ seat: this._getSeatIndex(i), amount: -pay });
                }
            });
        }

        // 供託リーチ棒を和了者が獲得
        player.score += this.riichiSticks * 1000;
        this.riichiSticks = 0;

        if (this.board) {
            this.board.showActionEffect(type);
        }
        this._updateUI();

        if (this.board) {
            const seatMap = this._getSeatIndex(seat);
            const winTileObj = winTile || this.currentTsumo;
            this.board.revealWinnerHand(seatMap, player.hand, winTileObj, isTsumo);

            // 和了したプレイヤー以外の他家の手牌も開示する
            this.players.forEach((p, i) => {
                if (i !== seat) {
                    const otherSeatMap = this._getSeatIndex(i);
                    // 自家の場合はすでに表向きだが、他家（裏向き）の牌をここで表向きにする
                    if (i !== 0) {
                        this.board.revealOtherHandFaceUp(otherSeatMap, p.hand);
                    }
                }
            });
        }

        // エフェクト後に点数移動を再生し、その後にリザルト画面を表示する
        this._cachedYakuList = yakuList;
        this._cachedScore = score;

        setTimeout(() => {
            // 1. 点数移動エフェクト (ポップアップ)
            if (this.board) this.board.showScoreTransfer(transfers);

            // 2. 点数移動が完了する頃(約2.5秒後)にリザルト画面を表示
            setTimeout(() => {
                this._showResult(type, player.name, score, yakuList, fu);
            }, 2500);

        }, 1200); // ロン/ツモのエフェクト(約1秒)を待つ
    }

    _showResult(title, winnerName, winScore, yakuList = [], fu = 30) {
        let resultMsg = `${winnerName}の和了`;

        if (this.board) {
            this.board.showResult(title, yakuList, winScore, resultMsg, fu);
            const btn = document.getElementById('btn-next-round');
            if (btn) {
                const winnerSeat = this.players.findIndex(p => p.name === winnerName);
                const isRenchan = winnerSeat !== -1 && this.players[winnerSeat].wind === '東';

                const isOrasuEnd = this.isOrasu() && !isRenchan;
                const isGameEnd = this.players.some(p => p.score < 0) || isOrasuEnd || this._checkGameEnd();

                if (isGameEnd) {
                    btn.textContent = '最終結果へ';
                    btn.onclick = () => this._showFinalResult();
                } else {
                    btn.textContent = '次の局へ';
                    btn.onclick = () => {
                        this.board.hideResult();
                        this._startNextRound(isRenchan);
                    };
                }
            }
        }
    }

    _callKita(player) {
        if (this.board) this.board.showActionEffect('北抜き');
        // remove one PEI from hand or tsumo
        if (this.currentTsumo && this.currentTsumo.kind === 'PEI') {
            this.currentTsumo = null;
        } else {
            const idx = player.hand.findIndex(t => t.kind === 'PEI');
            player.hand.splice(idx, 1);
        }
        player.melds.push({ type: 'KITA', tiles: ['PEI'] });
        // ログ: 北抜き
        this._logAction('MELD', this.players.indexOf(player), { type: 'KITA', tiles: ['PEI'] });

        this._updateUI();
        setTimeout(() => {
            if (this.wall.length > 0) {
                this.currentTsumo = this.wall.pop();
                this._updateUI();
                this._checkSelfActions(player, this.currentTsumo);
            }
        }, 1500); // エフェクトを見せるため少し待つ
    }

    _callPon(tile, fromSeat, player) {
        this.pendingInterrupt = null;
        this.currentTsumo = null; // 鳴き時はツモ牌がないためクリア
        if (window.soundManager) window.soundManager.speak("ポン");
        if (this.board) this.board.showActionEffect('ポン');

        // Bug-5修正: 鳴き時に全プレイヤーの一発フラグをリセット
        this.players.forEach(p => { if (p.ippatsu) p.ippatsu = false; });

        // remove 2 tiles from hand
        for (let i = 0; i < 2; i++) {
            const idx = player.hand.findIndex(t => t.kind === tile.kind);
            player.hand.splice(idx, 1);
        }
        player.melds.push({ type: 'PON', tiles: [tile.kind, tile.kind, tile.kind] });

        // remove tile from fromSeat discards
        this.players[fromSeat].discards.pop();

        const playerIdx = this.players.indexOf(player);
        // ログ: ポン
        this._logAction('MELD', playerIdx, { type: 'PON', tiles: [tile.kind, tile.kind, tile.kind] });

        this.currentTurn = playerIdx;
        this.waitingForDiscard = !player.isAi;
        this._updateUI();

        if (player.isAi) {
            setTimeout(() => this._aiDiscard(playerIdx), 1000);
        }
    }

    _callDaiminkan(tile, fromSeat, player) {
        this.pendingInterrupt = null;
        this.currentTsumo = null; // 鳴き時はツモ牌がないためクリア
        if (window.soundManager) window.soundManager.speak("カン");
        if (this.board) this.board.showActionEffect('カン');

        // Bug-5修正: 鳴き時に全プレイヤーの一発フラグをリセット
        this.players.forEach(p => { if (p.ippatsu) p.ippatsu = false; });

        // remove 3 tiles from hand
        for (let i = 0; i < 3; i++) {
            const idx = player.hand.findIndex(t => t.kind === tile.kind);
            player.hand.splice(idx, 1);
        }
        player.melds.push({ type: 'KAN', tiles: [tile.kind, tile.kind, tile.kind, tile.kind] });

        this.players[fromSeat].discards.pop();
        this._updateUI();

        const playerIdx = this.players.indexOf(player);
        // ログ: 大明槓
        this._logAction('MELD', playerIdx, { type: 'KAN', tiles: [tile.kind, tile.kind, tile.kind, tile.kind] });

        // draw rinshan
        setTimeout(() => {
            this.currentTurn = playerIdx;
            if (this.wall.length > 0) {
                this._isRinshanWin = true; // 嶺上開花フラグ
                this.currentTsumo = this.wall.pop();
                this._updateUI();
                const hasAction = this._checkSelfActions(player, this.currentTsumo);
                this.waitingForDiscard = !player.isAi;

                if (player.isAi && !hasAction) {
                    setTimeout(() => this._aiDiscard(playerIdx), 1000);
                }
            }
        }, 1500);
    }

    _callAnkan(kind, player) {
        if (window.soundManager) window.soundManager.speak("カン");
        if (this.board) this.board.showActionEffect('カン');
        let countRemoved = 0;
        if (this.currentTsumo && this.currentTsumo.kind === kind) {
            this.currentTsumo = null;
            countRemoved++;
        }
        while (countRemoved < 4) {
            const idx = player.hand.findIndex(t => t.kind === kind);
            if (idx !== -1) { player.hand.splice(idx, 1); countRemoved++; }
            else break;
        }

        player.melds.push({ type: 'ANKAN', tiles: [kind, kind, kind, kind] });
        this._updateUI();

        const playerIdx = this.players.indexOf(player);
        // ログ: 暗槓
        this._logAction('MELD', playerIdx, { type: 'ANKAN', tiles: [kind, kind, kind, kind] });

        setTimeout(() => {
            if (this.wall.length > 0) {
                this.currentTurn = playerIdx;
                this._isRinshanWin = true; // 嶺上開花フラグ
                this.currentTsumo = this.wall.pop();
                this._updateUI();
                const hasAction = this._checkSelfActions(player, this.currentTsumo);
                this.waitingForDiscard = !player.isAi;

                if (player.isAi && !hasAction) {
                    setTimeout(() => this._aiDiscard(playerIdx), 1000);
                }
            }
        }, 1500);
    }

    /** リーチ宣言 */
    _callRiichi(seat) {
        const player = this.players[seat];
        player.isRiichi = true;
        player.ippatsu = true;
        player.score -= 1000;
        this.riichiSticks++;

        if (this.board) this.board.showActionEffect('リーチ');
        if (window.soundManager) window.soundManager.speak("リーチ");
        this._updateUI();

        // ログ: リーチ
        this._logAction('RIICHI', seat, { score: player.score });

        // リーチ宣言後はツモ切り→打牌を自動実行
        if (player.isAi) {
            setTimeout(() => {
                // Bug-6修正: AIリーチ後はテンパイ維持できる牌を選んで切る
                if (this.currentTsumo) {
                    player.hand.push(this.currentTsumo);
                    this.currentTsumo = null;
                }
                // テンパイを維持できる牌を探す
                let discardIdx = player.hand.length - 1;
                for (let i = 0; i < player.hand.length; i++) {
                    const remaining = player.hand.filter((_, idx) => idx !== i);
                    if (this._isTenpaiCheck(remaining)) {
                        discardIdx = i;
                        break;
                    }
                }
                const discarded = player.hand.splice(discardIdx, 1)[0];
                player.discards.push({ tile: discarded.kind, isTsumogiri: true, isRiichiDeclare: true });
                this.turnCount++;
                this._updateUI();
                const nextSeat = (seat + 1) % this.playerCount;
                setTimeout(() => this._doTsumo(nextSeat), 200);
            }, 1000);
        } else {
            // プレイヤーはリーチ宣言牌を選択打牌
            this.isRiichiDeclaring = true;

            // テンパイを維持できる牌のみを有効にする
            const allHand = [...player.hand];
            if (this.currentTsumo) allHand.push(this.currentTsumo);
            const validIds = [];
            for (const tile of allHand) {
                const remaining = allHand.filter(t => t.id !== tile.id);
                // この牌を捨てた後もテンパイか？
                if (this._isTenpaiCheck(remaining)) {
                    validIds.push(tile.id);
                }
            }
            this.validDiscards = validIds.length > 0 ? validIds : null;
            this.waitingForDiscard = true;
            this._renderMyHand(player);
        }
    }

    /** チー可能な組み合わせを検索 */
    _findChiCombos(player, discardKind) {
        if (!discardKind.includes('_')) return []; // 字牌はチー不可
        const [suit, numStr] = discardKind.split('_');
        const n = parseInt(numStr);
        const combos = [];
        const handKinds = player.hand.map(t => t.kind);

        // パターン1: n-2, n-1, [n] (ペンチャン/両面左)
        const k1 = `${suit}_${n - 2}`, k2 = `${suit}_${n - 1}`;
        if (n >= 3 && handKinds.includes(k1) && handKinds.includes(k2))
            combos.push([k1, k2, discardKind]);

        // パターン2: n-1, [n], n+1 (カンチャン/両面)
        const k3 = `${suit}_${n - 1}`, k4 = `${suit}_${n + 1}`;
        if (n >= 2 && n <= 8 && handKinds.includes(k3) && handKinds.includes(k4))
            combos.push([k3, discardKind, k4]);

        // パターン3: [n], n+1, n+2 (ペンチャン/両面右)
        const k5 = `${suit}_${n + 1}`, k6 = `${suit}_${n + 2}`;
        if (n <= 7 && handKinds.includes(k5) && handKinds.includes(k6))
            combos.push([discardKind, k5, k6]);

        return combos;
    }

    /** チー実行 */
    _callChi(tile, fromSeat, player, combo) {
        this.pendingInterrupt = null;
        this.currentTsumo = null; // 鳴き時はツモ牌がないためクリア
        if (window.soundManager) window.soundManager.speak("チー");
        if (this.board) this.board.showActionEffect('チー');

        // Bug-5修正: 鳴き時に全プレイヤーの一発フラグをリセット
        this.players.forEach(p => { if (p.ippatsu) p.ippatsu = false; });

        // combo から捨て牌を除いた2枚を手牌から除去
        const toRemove = combo.filter(k => k !== tile.kind);
        toRemove.forEach(kind => {
            const idx = player.hand.findIndex(t => t.kind === kind);
            if (idx !== -1) player.hand.splice(idx, 1);
        });
        player.melds.push({ type: 'CHI', tiles: combo });
        this.players[fromSeat].discards.pop();

        const playerIdx = this.players.indexOf(player);
        // ログ: チー
        this._logAction('MELD', playerIdx, { type: 'CHI', tiles: combo });

        this.currentTurn = playerIdx;
        this.waitingForDiscard = !player.isAi;
        this._updateUI();

        if (player.isAi) {
            setTimeout(() => this._aiDiscard(playerIdx), 1000);
        }
    }

    /** プレイヤー用アクション表示（チー対応） */
    _showPlayerInterruptActions(actionsToPush, mySeat, discardedTile, fromSeat, player, chiCombos = []) {
        let actions = Array.isArray(actionsToPush) ? actionsToPush : [actionsToPush];
        const callbacks = {};

        const chkNoNaki = document.getElementById('chk-no-naki');
        const chkAutoAgari = document.getElementById('chk-auto-agari');
        const noNaki = chkNoNaki ? chkNoNaki.checked : false;
        const autoAgari = chkAutoAgari ? chkAutoAgari.checked : false;

        if (actions.includes('ron') && autoAgari) {
            setTimeout(() => this._callWin('ロン', mySeat, discardedTile, fromSeat), 100);
            return;
        }

        if (noNaki) {
            if (actions.includes('ron')) {
                actions = ['ron'];
            } else {
                const nextSeat = (fromSeat + 1) % this.playerCount;
                this.pendingInterrupt = null;
                setTimeout(() => this._doTsumo(nextSeat), 200);
                return;
            }
        }

        if (actions.includes('ron')) callbacks.ron = () => this._callWin('ロン', mySeat, discardedTile, fromSeat);
        if (actions.includes('pon')) callbacks.pon = () => this._callPon(discardedTile, fromSeat, player);
        if (actions.includes('kan')) callbacks.kan = () => this._callDaiminkan(discardedTile, fromSeat, player);
        if (actions.includes('chi')) {
            callbacks.chi = () => {
                const combo = chiCombos[0]; // 簡易: 最初の組み合わせを使う
                this._callChi(discardedTile, fromSeat, player, combo);
            };
        }

        actions.push('skip');
        callbacks.skip = () => {
            const nextSeat = (fromSeat + 1) % this.playerCount;
            this.pendingInterrupt = null;
            setTimeout(() => this._doTsumo(nextSeat), 200);
        };

        this.actionPanel.setCallbacks(callbacks);
        this.actionPanel.show(actions);
    }

    /** プレイヤーIndex→画面座席位置 */
    _getSeatIndex(playerIdx) {
        if (this.playerCount === 3) {
            return [0, 1, 2][playerIdx];
        }
        return playerIdx;
    }
}

window.AiGameEngine = AiGameEngine;
