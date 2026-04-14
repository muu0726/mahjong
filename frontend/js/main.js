/**
 * main.js — ロビー画面のエントリポイント。
 * ルーム作成/参加/AI対戦のモーダル操作とWebSocket通信を制御。
 */
(function () {
    const SERVER_URL = 'http://localhost:8080';
    let wsClient = null;

    // ── DOM要素 ──
    const btnCreate = document.getElementById('btn-create-room');
    const btnJoin = document.getElementById('btn-join-room');
    const btnAi = document.getElementById('btn-ai-game');
    const btnReplay = document.getElementById('btn-replay');

    const modalCreate = document.getElementById('modal-create');
    const modalJoin = document.getElementById('modal-join');

    // ── モーダル操作 ──
    function openModal(modal) {
        modal.classList.add('active');
    }
    function closeModal(modal) {
        modal.classList.remove('active');
    }

    btnCreate.addEventListener('click', () => openModal(modalCreate));
    btnJoin.addEventListener('click', () => openModal(modalJoin));
    btnReplay.addEventListener('click', () => {
        window.location.href = 'replay.html';
    });

    document.getElementById('modal-create-cancel').addEventListener('click', () => closeModal(modalCreate));
    document.getElementById('modal-join-cancel').addEventListener('click', () => closeModal(modalJoin));

    // モーダル外クリックで閉じる
    [modalCreate, modalJoin].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal);
        });
    });

    // ── WebSocket接続 ──
    async function ensureConnection() {
        if (wsClient && wsClient.connected) return;
        wsClient = new WebSocketClient(SERVER_URL);

        // ルーム関連メッセージの受信
        wsClient.onConnect = () => {
            wsClient.subscribe('/user/queue/room', handleRoomMessage);
        };

        try {
            await wsClient.connect();
            console.log('WebSocket接続完了, playerId:', wsClient.playerId);
        } catch (e) {
            console.error('WebSocket接続失敗:', e);
            alert('サーバーに接続できませんでした。バックエンドが起動しているか確認してください。');
        }
    }

    // ── ルーム作成 ──
    document.getElementById('modal-create-confirm').addEventListener('click', async () => {
        const playerName = document.getElementById('create-player-name').value.trim() || 'プレイヤー';
        const aiAutoFill = document.getElementById('create-ai-fill').checked;
        const allowSpectators = document.getElementById('create-allow-spectators').checked;
        const maxPlayers = parseInt(document.getElementById('create-player-count').value, 10);

        await ensureConnection();

        wsClient.send('/app/room/create', {
            playerId: wsClient.playerId,
            playerName: playerName,
            aiAutoFill: aiAutoFill,
            allowSpectators: allowSpectators,
            maxPlayers: maxPlayers
        });

        closeModal(modalCreate);
    });

    // ── ルーム参加 ──
    document.getElementById('modal-join-confirm').addEventListener('click', async () => {
        const playerName = document.getElementById('join-player-name').value.trim() || 'プレイヤー';
        const roomId = document.getElementById('join-room-id').value.trim().toUpperCase();

        if (!roomId) {
            alert('ルームIDを入力してください');
            return;
        }

        await ensureConnection();

        wsClient.send('/app/room/join', {
            playerId: wsClient.playerId,
            playerName: playerName,
            roomId: roomId
        });

        closeModal(modalJoin);
    });

    // ── AI対戦モーダル ──
    const modalAi = document.getElementById('modal-ai');
    btnAi.addEventListener('click', () => openModal(modalAi));
    document.getElementById('modal-ai-cancel').addEventListener('click', () => closeModal(modalAi));
    modalAi.addEventListener('click', (e) => {
        if (e.target === modalAi) closeModal(modalAi);
    });

    document.getElementById('ai-4').addEventListener('click', () => {
        window.location.href = 'game.html?mode=ai&players=4';
    });
    document.getElementById('ai-3').addEventListener('click', () => {
        window.location.href = 'game.html?mode=ai&players=3';
    });

    // ── メッセージハンドラ ──
    function handleRoomMessage(msg) {
        console.log('Room message:', msg);

        switch (msg.type) {
            case 'ROOM_CREATED':
            case 'PLAYER_JOINED':
                console.log('ルーム入室:', msg.roomId);
                // ルーム専用トピックを購読（まだ購読していなければ）
                const topicDest = '/topic/room/' + msg.roomId;
                if (!wsClient.subscriptions.has('sub-room-' + msg.roomId)) {
                    wsClient.subscriptions.set('sub-room-' + msg.roomId, true); // 重複購読防止フラグ
                    wsClient.subscribe(topicDest, handleRoomMessage);
                }
                
                // ホストで、かつ「作成」直後の場合は自動開始（今回の簡易実装）
                if (msg.type === 'ROOM_CREATED') {
                    wsClient.send('/app/room/start', {
                        roomId: msg.roomId
                    });
                }
                break;

            case 'GAME_STARTING':
                console.log('ゲーム開始:', msg.roomId);
                // 対局画面に遷移
                sessionStorage.setItem('roomId', msg.roomId);
                sessionStorage.setItem('playerId', wsClient.playerId);
                sessionStorage.setItem('players', JSON.stringify(msg.players));
                window.location.href = `game.html?mode=online&roomId=${msg.roomId}`;
                break;

            case 'JOIN_FAILED':
                alert(msg.reason || 'ルームに参加できませんでした');
                break;

            case 'ROOM_LIST':
                renderRoomList(msg.rooms);
                break;
        }
    }

    // ── ルーム一覧描画 ──
    function renderRoomList(rooms) {
        const container = document.getElementById('room-list');
        if (!container) return;

        if (!rooms || rooms.length === 0) {
            container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px;">ルームが見つかりません。新しいルームを作成してください。</p>';
            return;
        }

        container.innerHTML = '';
        rooms.forEach(room => {
            const item = document.createElement('div');
            item.className = 'room-item';
            item.innerHTML = `
                <div class="room-info">
                    <span class="room-id">${room.roomId}</span>
                    <span class="room-players">${room.playerCount} / ${room.maxPlayers} 人</span>
                </div>
                <button class="btn btn-primary" style="padding:8px 20px;font-size:0.85rem;">参加</button>
            `;
            item.querySelector('button').addEventListener('click', async () => {
                const playerName = prompt('プレイヤー名を入力:') || 'プレイヤー';
                await ensureConnection();
                wsClient.send('/app/room/join', {
                    playerId: wsClient.playerId,
                    playerName: playerName,
                    roomId: room.roomId
                });
            });
            container.appendChild(item);
        });
    }

    // ── 初期化: ルーム一覧を取得 ──
    (async function init() {
        // ページロード時にサーバー接続を試行（オプション）
        // 接続失敗しても問題ない（ルームアクション時に再接続する）
    })();
})();
