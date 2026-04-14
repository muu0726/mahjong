/**
 * NetworkGameEngine.js — WebSocket (STOMP) 経由でバックエンドと同期し、
 * ブラウザ間のオンライン対戦を実現するゲームエンジン。
 */
class NetworkGameEngine {
    constructor(roomId, playerId, playersInfo, wsClient) {
        this.roomId = roomId;
        this.playerId = playerId;
        this.playersInfo = playersInfo; // [{playerId, playerName, isAi}, ...]
        this.wsClient = wsClient;

        this.board = null;
        this.actionPanel = null;

        // クライアント側で持つ状態（サーバーから同期される）
        this.players = [];
        this.mySeatIndex = -1; // 自分のインデックス (0〜3)
        this.wallRemaining = 70;
        this.doraIndicators = [];
        this.roundWind = '東';
        this.roundNumber = 1;
        this.honba = 0;
        this.riichiSticks = 0;

        this.currentTurn = 0; // 現在手番の seat index
        this.currentTsumo = null;
        this.waitingForDiscard = false;
        this.gameOver = false;
        this.validDiscards = null;

        // イベントリスナーの登録
        this._setupNetworkListeners();
    }

    /** UI要素とのバインディングとゲーム開始準備 */
    init(board, actionPanel) {
        this.board = board;
        this.actionPanel = actionPanel;

        // プレイヤー枠の初期化 (AiGameEngineの形式に合わせる)
        this.players = [];
        for (let i = 0; i < this.playersInfo.length; i++) {
            this.players.push({
                id: this.playersInfo[i].playerId,
                name: this.playersInfo[i].playerName,
                wind: '東', // 後でサーバーから上書き
                score: 25000,
                hand: [], // 他家は伏せ牌として { kind: 'UNKNOWN' } を入れる
                discards: [],
                isAi: this.playersInfo[i].isAi,
                melds: [],
                isRiichi: false
            });
            if (this.playersInfo[i].playerId === this.playerId) {
                this.mySeatIndex = i;
            }
        }

        // サーバーへ準備完了通知
        this.wsClient.send('/app/game/ready', {
            roomId: this.roomId,
            playerId: this.playerId
        });

        console.log('[NetworkGameEngine] Sent game/ready');
        // ここで強制的にローディング画面などを出しても良い
    }

    _setupNetworkListeners() {
        // パブリックトピック (/topic/room/{roomId}) の購読は main.js 側で行っている可能性があるが、
        // ゲーム固有のハンドラとして再度登録するか、main.js からイベントを委譲してもらう。
        // ここでは wsClient が直接購読できる前提とする（重複トピック購読にならないよう注意）。
        
        // 既に main.js が /topic/room/ID を購読している場合、コールバックを登録する仕組みを作るのが普通だが、
        // 簡易的にここで STOMP の `wsClient.subscribe` を呼ぶ。
        this.wsClient.subscribe('/topic/room/' + this.roomId, (msg) => this._handlePublicMessage(msg));
        
        // プライベートトピック (/user/queue/game) の購読
        this.wsClient.subscribe('/user/queue/game', (msg) => this._handlePrivateMessage(msg));
    }

    // ── ネットワークイベント処理 ──

    _handlePublicMessage(msg) {
        switch (msg.type) {
            case 'ROUND_START':
                this._onRoundStart(msg);
                break;
            case 'DRAW':
                this._onDraw(msg);
                break;
            case 'DISCARD':
                this._onDiscard(msg);
                break;
            case 'CALL':
                this._onCall(msg);
                break;
            case 'RIICHI':
                this._onRiichi(msg);
                break;
            case 'WIN_TSUMO':
            case 'WIN_RON':
                this._onWin(msg);
                break;
            case 'ROUND_END':
                this._onRoundEnd(msg);
                break;
        }
    }

    _handlePrivateMessage(msg) {
        switch (msg.type) {
            case 'PRIVATE_HAND': // 自分の配牌
                this._onPrivateHand(msg.tiles);
                break;
            case 'PRIVATE_DRAW': // 自分のツモ
                this._onPrivateDraw(msg.tile, msg.tileId);
                break;
        }
    }

    // ── イベントハンドラ本体 ──

    _onRoundStart(data) {
        this.roundNumber = data.roundNumber || 1;
        this.honba = data.honba || 0;
        this.roundWind = data.roundWind ? this._translateWind(data.roundWind) : '東';
        this.doraIndicators = data.doraIndicators || [];

        // プレイヤー視点のインデックス入れ替え（自プレイヤーが0番になるように）は
        // GUI側(GameBoard)が吸収できるなら、配列自体はサーバーの並びでよい。
        // 今回はサーバーの並び(リスト順)で扱う。
        this.players.forEach(p => { p.hand = []; p.melds = []; p.discards = []; p.isRiichi = false; });

        data.players.forEach(sp => {
            const p = this._getPlayerById(sp.playerId);
            if (p) {
                p.wind = this._translateWind(sp.seatWind);
                p.score = sp.score;
                // 他プレイヤーの手牌サイズをセット (自分以外)
                if (p.id !== this.playerId) {
                    p.hand = new Array(sp.tileCount).fill({ kind: 'BACK' });
                }
            }
        });

        this._updateUI();
    }

    _onPrivateHand(tileKinds) {
        const me = this._getPlayerById(this.playerId);
        me.hand = tileKinds.map((k, i) => ({ kind: k, id: 'h' + i }));
        this._sortHand(me);
        this._updateUI();
    }

    _onDraw(data) {
        this.wallRemaining = data.wallCount;
        const p = this._getPlayerById(data.playerId);
        if (!p) return;

        this.currentTurn = this.players.indexOf(p);
        
        // 自分以外がツモった場合は、裏面の牌を1枚追加
        if (p.id !== this.playerId) {
            p.hand.push({ kind: 'BACK', id: 'draw-' + Date.now() });
            this._updateUI();
        }
    }

    _onPrivateDraw(tileKind, tileId) {
        const me = this._getPlayerById(this.playerId);
        const tile = { kind: tileKind, id: tileId || 't' + Date.now() };
        this.currentTsumo = tile;
        this.waitingForDiscard = true;
        
        if (window.soundManager) window.soundManager.playTsumoSound();
        
        // ツモったのでボタン等を表示
        this.actionPanel.hideAll();
        // （本来ならここでリーチ、ツモ、カンなどのアクション可否を判定するが、今回は全クリアまたは常時表示）
        // とりあえず捨てるのを待つ
        if (this.board) this.board.showYourTurn();
        this._updateUI();
    }

    _onDiscard(data) {
        const p = this._getPlayerById(data.playerId);
        if (!p) return;

        if (window.soundManager) window.soundManager.playDiscardSound();

        // 手牌からの削除処理
        if (p.id === this.playerId) {
            // 自分の場合：すでにクリックで消えているか、あるいはサーバー側から消す指示が来た
            // 自手番が終わり
            this.waitingForDiscard = false;
            this.currentTsumo = null;
        } else {
            // 他人の場合：手牌から1枚削る（見えない手牌の適当な1枚）
            p.hand.pop();
        }

        p.discards.push({
            tile: data.tile,
            isTsumogiri: data.tsumogiri,
            isRiichiDeclare: data.isRiichi // APIに合わせて適宜
        });

        this._updateUI();

        // 本当はこの後アクション（ポン・チー）があるかサーバーを待つが、
        // もし次の手番に進むならサーバーから DRAW イベントが来るか ROUND_END が来るはず。
    }

    _onCall(data) {
        // {playerId, discarderId, meldType, tiles}
        const claimer = this._getPlayerById(data.playerId);
        const discarder = this._getPlayerById(data.discarderId);

        // 捨て牌リストから該当の牌を消す処理 (最新を消すなど)
        if (discarder && discarder.discards.length > 0) {
            discarder.discards.pop();
        }

        // claimer の手牌を減らす処理
        const melkTiles = data.tiles.map((k, i) => ({ kind: k, id: 'm' + Date.now() + i }));
        if (claimer.id === this.playerId) {
            // 自分の場合: data.tilesに該当する牌を手牌から消す
            // (捨て牌分は既に消しているので、残りを消す)
        } else {
            // 他人の場合は適当な数を消す
            for (let i = 0; i < melkTiles.length - 1; i++) claimer.hand.pop();
        }

        claimer.melds.push({
            type: data.meldType, // PON, CHI 等
            tiles: data.tiles
        });

        if (window.soundManager) window.soundManager.playPonSound(); // 種類で出し分けるべき
        this._updateUI();
    }

    _onRiichi(data) {
        const p = this._getPlayerById(data.playerId);
        if (p) {
            p.isRiichi = true;
            p.score = data.score;
            this.riichiSticks++;
            if (window.soundManager) window.soundManager.playRiichiSound();
            this._updateUI();
        }
    }

    _onWin(data) {
        this.gameOver = true;
        this.actionPanel.hideAll();
        if (window.soundManager) {
            if (data.type === 'WIN_TSUMO') window.soundManager.playTsumoSound();
            else window.soundManager.playRonSound();
        }
        
        // 結果表示用データ作成
        const yakus = [{ name: 'ネットワーク和了', han: data.han }];
        
        setTimeout(() => {
            this.board.showResult({
                isTsumo: data.type === 'WIN_TSUMO',
                winnerIndex: this.players.findIndex(p => p.id === data.playerId),
                loserIndex: data.discarderId ? this.players.findIndex(p => p.id === data.discarderId) : -1,
                yaku: yakus,
                fu: data.fu || 30,
                score: data.transfers[data.playerId],
                label: data.label || '満貫'
            });
        }, 1000);
    }

    _onRoundEnd(data) {
        if (!this.gameOver) {
            this.gameOver = true;
            this.actionPanel.hideAll();
            alert('流局');
            // 次のラウンドへ行くためのボタン等を出すなど
        }
    }

    // ── ユーザーアクション呼び出し (GUIからの入力) ──

    playerDiscard(tileId) {
        if (!this.waitingForDiscard) return;
        this.waitingForDiscard = false;

        const me = this._getPlayerById(this.playerId);
        let idx = me.hand.findIndex(t => t.id === tileId);
        let tileKind = '';

        if (idx !== -1) {
            const discarded = me.hand.splice(idx, 1)[0];
            tileKind = discarded.kind;
            // ツモ牌がある場合は手牌に合流
            if (this.currentTsumo) {
                me.hand.push(this.currentTsumo);
                this.currentTsumo = null;
                this._sortHand(me);
            }
        } else if (this.currentTsumo && this.currentTsumo.id === tileId) {
            // ツモ切り
            tileKind = this.currentTsumo.kind;
            this.currentTsumo = null;
        } else {
            console.error('Invalid tileId:', tileId);
            this.waitingForDiscard = true;
            return;
        }

        // ローカルでの先行UI更新 (UX向上)
        this._updateUI();

        // サーバーへ送信
        this.wsClient.send('/app/game/discard', {
            roomId: this.roomId,
            playerId: this.playerId,
            tileKind: tileKind,
            tsumogiri: (this.currentTsumo == null) // ここは要判定
        });
    }

    // ── ヘルパーメソッド ──

    _getPlayerById(pid) {
        return this.players.find(p => p.id === pid);
    }

    _translateWind(serverWind) {
        const m = { 'EAST': '東', 'SOUTH': '南', 'WEST': '西', 'NORTH': '北', 'TON': '東', 'NAN': '南', 'SHA': '西', 'PEI': '北' };
        return m[serverWind] || serverWind;
    }

    _sortHand(player) {
        const kinds = ['MAN_', 'PIN_', 'SOU_', 'TON', 'NAN', 'SHA', 'PEI', 'HAKU', 'HATSU', 'CHUN'];
        // etc... AiGameEngine と共通化推奨。簡易実装としては省略。
        player.hand.sort((a, b) => a.kind.localeCompare(b.kind));
    }

    _updateUI() {
        if (!this.board) return;
        
        // 自視点を0番とするように配列を回転して渡す
        const rotatedPlayers = [];
        for (let i = 0; i < this.players.length; i++) {
            rotatedPlayers.push(this.players[(this.mySeatIndex + i) % this.players.length]);
        }
        
        this.board.render({
            engine: this, // currentTsumo, doraIndicators等を読まれる
            players: rotatedPlayers,
            roundWind: this.roundWind,
            roundNumber: this.roundNumber,
            honba: this.honba,
            riichiSticks: this.riichiSticks,
            doraIndicators: this.doraIndicators,
            wallRemaining: this.wallRemaining
        });
    }
}

// 外部に露出
window.NetworkGameEngine = NetworkGameEngine;
