/**
 * ReplayPlayer — 牌譜再生エンジン。
 * GameLog JSON を読み込み、1打ごとに状態を再現する。
 */
(function () {
    let gameLog = null;
    let currentRoundIndex = 0;
    let currentActionIndex = -1;
    let isPlaying = false;
    let playInterval = null;

    // プレイヤー状態
    let playerStates = {};

    // DOM要素
    const fileInput = document.getElementById('file-input');
    const btnSelectFile = document.getElementById('btn-select-file');
    const uploadArea = document.getElementById('replay-upload');
    const controlsEl = document.getElementById('replay-controls');
    const boardEl = document.getElementById('replay-board');

    const btnPrev = document.getElementById('btn-prev');
    const btnPlay = document.getElementById('btn-play');
    const btnNext = document.getElementById('btn-next');
    const progressFill = document.getElementById('progress-fill');
    const stepLabel = document.getElementById('step-label');

    // ── ファイル読み込み ──
    btnSelectFile.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                gameLog = JSON.parse(ev.target.result);
                initReplay();
            } catch (err) {
                alert('無効なJSONファイルです');
            }
        };
        reader.readAsText(file);
    });

    // ドラッグ&ドロップ
    uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.style.borderColor = 'var(--accent-primary)'; });
    uploadArea.addEventListener('dragleave', () => { uploadArea.style.borderColor = ''; });
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.style.borderColor = '';
        const file = e.dataTransfer.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    gameLog = JSON.parse(ev.target.result);
                    initReplay();
                } catch (err) {
                    alert('無効なJSONファイルです');
                }
            };
            reader.readAsText(file);
        }
    });

    // ── 初期化 ──
    function initReplay() {
        uploadArea.style.display = 'none';
        controlsEl.style.display = 'flex';
        boardEl.style.display = 'block';

        // プレイヤー情報を表示
        gameLog.players.forEach((p, i) => {
            const nameEl = document.getElementById(`rp-name-${i}`);
            const windEl = document.getElementById(`rp-wind-${i}`);
            if (nameEl) nameEl.textContent = p.name;
            if (windEl) windEl.textContent = p.seat || '';
        });

        // 最初の局にリセット
        currentRoundIndex = 0;
        currentActionIndex = -1;
        resetPlayerStates();
        updateUI();
    }

    function resetPlayerStates() {
        playerStates = {};
        gameLog.players.forEach((p, i) => {
            playerStates[i] = {
                hand: [],
                discards: [],
                score: gameLog.config?.startScore || 25000
            };
        });
    }

    // ── コントロール ──
    btnNext.addEventListener('click', stepForward);
    btnPrev.addEventListener('click', stepBackward);
    btnPlay.addEventListener('click', toggleAutoPlay);

    function stepForward() {
        const round = gameLog.rounds[currentRoundIndex];
        if (!round) return;

        if (currentActionIndex < round.actions.length - 1) {
            currentActionIndex++;
            applyAction(round.actions[currentActionIndex]);
            updateUI();
        } else if (currentRoundIndex < gameLog.rounds.length - 1) {
            // 次の局
            currentRoundIndex++;
            currentActionIndex = -1;
            resetPlayerStates();
            updateUI();
        }
    }

    function stepBackward() {
        if (currentActionIndex > -1) {
            // 最初から再適用
            const round = gameLog.rounds[currentRoundIndex];
            const targetIdx = currentActionIndex - 1;
            resetPlayerStates();
            currentActionIndex = -1;
            for (let i = 0; i <= targetIdx; i++) {
                currentActionIndex = i;
                applyAction(round.actions[i]);
            }
            updateUI();
        }
    }

    function toggleAutoPlay() {
        isPlaying = !isPlaying;
        btnPlay.textContent = isPlaying ? '⏸' : '▶';
        if (isPlaying) {
            playInterval = setInterval(() => {
                stepForward();
                const round = gameLog.rounds[currentRoundIndex];
                if (!round || currentActionIndex >= round.actions.length - 1) {
                    isPlaying = false;
                    btnPlay.textContent = '▶';
                    clearInterval(playInterval);
                }
            }, 800);
        } else {
            clearInterval(playInterval);
        }
    }

    // ── アクション適用 ──
    function applyAction(action) {
        const playerIdx = getPlayerIndex(action.playerId);
        if (playerIdx === -1) return;

        switch (action.type) {
            case 'DEAL':
                if (action.data?.tiles) {
                    playerStates[playerIdx].hand = [...(action.data.tiles)];
                }
                break;

            case 'DRAW':
                if (action.data?.tile) {
                    playerStates[playerIdx].hand.push(action.data.tile);
                }
                break;

            case 'DISCARD':
                if (action.data?.tile) {
                    const hand = playerStates[playerIdx].hand;
                    const idx = hand.indexOf(action.data.tile);
                    if (idx !== -1) hand.splice(idx, 1);
                    playerStates[playerIdx].discards.push({
                        tile: action.data.tile,
                        tsumogiri: action.data.tsumogiri || false
                    });
                }
                break;
        }
    }

    function getPlayerIndex(playerId) {
        return gameLog.players.findIndex(p => p.id === playerId);
    }

    // ── UI更新 ──
    function updateUI() {
        const round = gameLog.rounds[currentRoundIndex];
        if (!round) return;

        // ラウンド情報
        const roundLabel = document.getElementById('replay-round-label');
        const actionLabel = document.getElementById('replay-action-label');
        if (roundLabel) roundLabel.textContent = `${round.wind || ''}${round.number || ''}局 ${round.honba || 0}本場`;

        const currentAction = currentActionIndex >= 0 ? round.actions[currentActionIndex] : null;
        if (actionLabel && currentAction) {
            actionLabel.textContent = `${currentAction.type} (${currentAction.playerId?.substring(0, 8) || ''})`;
        }

        // プログレス
        const total = round.actions.length;
        const current = currentActionIndex + 1;
        if (progressFill) progressFill.style.width = total > 0 ? `${(current / total) * 100}%` : '0%';
        if (stepLabel) stepLabel.textContent = `${current} / ${total}`;

        // 各プレイヤーの手牌と河
        for (let i = 0; i < 4; i++) {
            const state = playerStates[i];
            if (!state) continue;

            const handEl = document.getElementById(`rp-hand-${i}`);
            const discardsEl = document.getElementById(`rp-discards-${i}`);
            const scoreEl = document.getElementById(`rp-score-${i}`);

            if (handEl) {
                handEl.innerHTML = '';
                state.hand.forEach(tileKind => {
                    handEl.appendChild(TileRenderer.createFaceTile(tileKind));
                });
            }

            if (discardsEl) {
                discardsEl.innerHTML = '';
                state.discards.forEach(d => {
                    discardsEl.appendChild(TileRenderer.createDiscardTile(d.tile, {
                        isTsumogiri: d.tsumogiri
                    }));
                });
            }

            if (scoreEl) scoreEl.textContent = state.score.toLocaleString();
        }
    }
})();
