/**
 * GameBoard — 対局画面のDOM操作を管理。
 * プレイヤー情報・手牌・河・副露の描画を担当。
 */
class GameBoard {
    constructor() {
        this.selectedTile = null;
        this.onTileClick = null;   // 牌クリック時のコールバック
        this._initYakuModal();
    }

    _initYakuModal() {
        const btnOpen = document.getElementById('btn-show-yaku');
        const btnClose = document.getElementById('btn-close-yaku');
        const modal = document.getElementById('yaku-modal');
        const iframe = document.getElementById('yaku-iframe');

        if (btnOpen && modal) {
            btnOpen.addEventListener('click', (e) => {
                e.preventDefault();
                if (iframe && !iframe.src) {
                    iframe.src = 'yaku.html';
                }
                modal.classList.add('active');
            });
        }
        if (btnClose && modal) {
            btnClose.addEventListener('click', () => modal.classList.remove('active'));
        }
    }

    /**
     * プレイヤー情報を更新する。
     * @param {number} seat 座席 (0=自家, 1=右, 2=対面, 3=左)
     * @param {Object} info { name, wind, score, isActive, isRiichi }
     */
    updatePlayerInfo(seat, info) {
        const nameEl = document.getElementById(`name-${seat}`);
        const windEl = document.getElementById(`wind-${seat}`);
        const scoreEl = document.getElementById(`score-${seat}`);
        const infoEl = document.getElementById(`player-info-${seat}`);

        if (nameEl) nameEl.textContent = info.name;
        if (windEl) windEl.textContent = info.wind;
        if (scoreEl) scoreEl.textContent = info.score.toLocaleString();
        if (infoEl) {
            infoEl.classList.toggle('active', !!info.isActive);
            // バッジの位置をJS側で強制設定 (CSSキャッシュ問題のフォールバック)
            if (seat === 1) { // 右家 → 画面右側中央
                infoEl.style.cssText = 'position:fixed; right:20px; top:50%; transform:translateY(-50%); z-index:15; min-width:auto;';
            } else if (seat === 3) { // 左家 → 画面左側中央
                infoEl.style.cssText = 'position:fixed; left:20px; top:50%; transform:translateY(-50%); z-index:15; min-width:auto;';
            }
        }
        const handEl = document.getElementById(`hand-${seat}`);
        if (handEl) {
            handEl.classList.toggle('interactive-hand', !!info.isActive);
        }

        // リーチ棒の表示/非表示
        const stickEl = document.getElementById(`riichi-stick-${seat}`);
        if (stickEl) {
            stickEl.style.display = info.isRiichi ? 'block' : 'none';
        }
    }

    /**
     * 自家の手牌を描画する。
     * @param {Array} tiles 手牌の配列
     * @param {Object|null} tsumo ツモ牌
     * @param {Array|null} validDiscards 打牌可能な牌IDリスト (null=全て可)
     */
    renderMyHand(tiles, tsumo = null, validDiscards = null) {
        const container = document.getElementById('hand-0');
        if (!container) return;
        container.innerHTML = '';

        tiles.forEach((tile, i) => {
            const el = TileRenderer.createFaceTile(tile.kind, {
                id: tile.id,
                isRed: tile.isRed
            });
            // 有効牌制限がある場合、無効な牌を暗くする
            if (validDiscards && !validDiscards.includes(tile.id)) {
                el.classList.add('tile-disabled');
            }
            this._attachInteraction(el, tile);
            container.appendChild(el);
        });

        // ツモ牌（右に間隔を空けて表示）
        if (tsumo) {
            const tsumoEl = TileRenderer.createFaceTile(tsumo.kind, {
                id: tsumo.id,
                isRed: tsumo.isRed
            });
            tsumoEl.classList.add('tsumo-tile');
            tsumoEl.style.animation = 'tsumoDrop 0.2s ease-out forwards';
            // 有効牌制限がある場合、ツモ牌も制限対象
            if (validDiscards && !validDiscards.includes(tsumo.id)) {
                tsumoEl.classList.add('tile-disabled');
            }
            this._attachInteraction(tsumoEl, tsumo);
            container.appendChild(tsumoEl);
        }
    }

    /**
     * 他家の手牌を描画（裏向き）。
     * @param {number} seat 座席 (1, 2, 3)
     * @param {number} count 手牌枚数
     */
    renderOtherHand(seat, count) {
        const container = document.getElementById(`hand-${seat}`);
        if (!container) return;
        container.innerHTML = '';

        for (let i = 0; i < count; i++) {
            container.appendChild(TileRenderer.createBackTile());
        }
    }

    /**
     * 和了したプレイヤーの手牌を公開（表向き）してアニメーションを再生する。
     * @param {number} seat 座席 (0〜3)
     * @param {Array} tiles 手牌配列
     * @param {Object} winTile 和了牌
     * @param {boolean} isTsumo ツモ和了か
     */
    revealWinnerHand(seat, tiles, winTile, isTsumo) {
        const container = document.getElementById(`hand-${seat}`);
        if (!container) return;
        container.innerHTML = '';

        // 既存の手牌（または裏向き牌）をすべて書き換えて公開情報にする
        tiles.forEach((tile, i) => {
            const el = TileRenderer.createFaceTile(tile.kind, { id: tile.id, isRed: tile.isRed });
            el.classList.add('win-reveal-animation');
            el.style.animationDelay = `${i * 30}ms`; // 少しずつディレイをかけて展開
            container.appendChild(el);
        });

        // 和了牌は少し離して（マージンを空けて）特別扱い
        if (winTile) {
            const el = TileRenderer.createFaceTile(winTile.kind, { id: winTile.id, isRed: winTile.isRed });
            el.classList.add('win-reveal-animation');
            el.style.animationDelay = `${tiles.length * 30 + 200}ms`; // 一番最後に光る
            if (seat === 0 || seat === 2) {
                el.style.marginLeft = '12px'; // 水平方向
            } else {
                el.style.marginTop = '12px';  // 垂直方向
            }
            container.appendChild(el);
        }
    }

    /**
     * 和了者以外の他家の手牌を表向きに開示する。
     * @param {number} seat 座席 (0〜3)
     * @param {Array} tiles 手牌配列
     */
    revealOtherHandFaceUp(seat, tiles) {
        if (seat === 0) return; // 自分の手牌は既に表向き
        const container = document.getElementById(`hand-${seat}`);
        if (!container) return;
        container.innerHTML = '';

        tiles.forEach((tile, i) => {
            const el = TileRenderer.createFaceTile(tile.kind, { id: tile.id, isRed: tile.isRed });
            el.classList.add('win-reveal-animation');
            el.style.animationDelay = `${i * 20}ms`; // 少しずつ展開
            container.appendChild(el);
        });
    }

    /**
     * 河（捨て牌）を描画する。
     * 差分更新により、再描画のたびにアニメーションがリセットされるのを防ぐ。
     */
    renderDiscards(seat, discards) {
        const container = document.getElementById(`discards-${seat}`);
        if (!container) return;

        // もし捨て牌が減っている（鳴きなどで奪われた場合）や0になった場合はリセット
        if (container.children.length > discards.length) {
            container.innerHTML = '';
        }

        discards.forEach((d, i) => {
            if (i < container.children.length) {
                // 既に描画済みの牌はアニメーションを外す
                const existing = container.children[i];
                existing.classList.remove('tile-discard');
                return;
            }

            // 新規追加牌のみ描画して追加
            const el = TileRenderer.createDiscardTile(d.tile, {
                isTsumogiri: d.isTsumogiri,
                isRiichiDeclare: d.isRiichiDeclare
            });
            container.appendChild(el);
        });
    }

    /**
     * 副露を描画する。
     * @param {number} seat 座席
     * @param {Array} melds [{ type, tiles: [tileKind] }]
     */
    renderMelds(seat, melds) {
        const container = document.getElementById(`melds-${seat}`);
        if (!container) return;
        container.innerHTML = '';

        melds.forEach(meld => {
            const group = document.createElement('div');
            group.className = 'meld-group';
            meld.tiles.forEach((tileKind, idx) => {
                const el = TileRenderer.createFaceTile(tileKind);
                if ((meld.type === 'PON' || meld.type === 'CHI' || meld.type === 'DAIMINKAN') && idx === 0) {
                    el.classList.add('tile-sideways');
                } else if (meld.type === 'ANKAN' && (idx === 0 || idx === 3)) {
                    el.classList.remove('tile-face');
                    el.className = 'tile tile-back';
                    el.innerHTML = '';
                }
                group.appendChild(el);
            });
            container.appendChild(group);
        });
    }

    /**
     * 待ち牌を表示する
     */
    renderMachi(waitingTiles) {
        let container = document.getElementById('machi-display');
        if (!container) return;
        container.innerHTML = '';

        if (!waitingTiles || waitingTiles.length === 0) {
            container.style.display = 'none';
            return;
        }

        container.style.display = 'flex';

        waitingTiles.forEach(wt => {
            const item = document.createElement('div');
            item.className = 'machi-item';

            const el = TileRenderer.createFaceTile(wt.kind);
            // 縮小サイズでの表示（CSSのクラスでもよいがここで直接指定）
            el.style.width = '24px';
            el.style.height = '32px';
            el.style.fontSize = '20px';

            const remain = document.createElement('span');
            remain.className = 'machi-remain';
            remain.textContent = `残${wt.remaining}`;
            if (wt.remaining === 0) remain.style.color = '#ef4444'; // 赤色（山越し・枯れ）

            item.appendChild(el);
            item.appendChild(remain);
            container.appendChild(item);
        });
    }

    /**
     * ヘッダー情報を更新する。
     */
    updateHeader(roundLabel, honba, riichiSticks, wallRemaining, doraIndicators) {
        const roundEl = document.getElementById('round-label');
        const honbaEl = document.getElementById('honba-label');
        const riichiEl = document.getElementById('riichi-sticks');
        const wallEl = document.getElementById('wall-remaining');
        const doraEl = document.getElementById('dora-tiles');

        if (roundEl) roundEl.textContent = roundLabel;
        if (honbaEl) honbaEl.textContent = `${honba}本場`;
        if (riichiEl) riichiEl.textContent = `供託: ${riichiSticks}`;
        if (wallEl) wallEl.textContent = wallRemaining;

        if (doraEl) {
            doraEl.innerHTML = '';
            doraIndicators.forEach(kind => {
                const el = TileRenderer.createFaceTile(kind);
                el.style.width = '28px';
                el.style.height = '36px';
                el.style.fontSize = '22px';
                doraEl.appendChild(el);
            });
        }
    }

    /**
     * 結果画面を表示する。
     */
    showResult(title, yakuList, score, label, fu = 30) {
        const overlay = document.getElementById('result-modal'); // FIXED ID
        const titleEl = document.getElementById('result-title');
        const listEl = document.getElementById('result-yaku-list');
        const scoreEl = document.getElementById('result-score');
        const labelEl = document.getElementById('result-label');

        if (titleEl) titleEl.textContent = title;
        if (scoreEl) {
            scoreEl.innerHTML = `<div style="font-size:1.1rem; color:var(--text-muted); margin-bottom:4px; font-weight:normal;">${fu}符</div>${score.toLocaleString()}点`;
            // 点数は役全体が出たあとにフェードインさせる
            scoreEl.className = 'result-score anim-obj';
            scoreEl.style.animationDelay = `${yakuList.length * 0.4 + 0.2}s`;
        }
        if (labelEl) labelEl.textContent = label;

        if (listEl) {
            listEl.innerHTML = '';
            yakuList.forEach((yaku, idx) => {
                const li = document.createElement('li');
                li.className = 'result-yaku-item anim-obj'; // アニメーションクラス付与
                li.style.animationDelay = `${idx * 0.4}s`; // 0.4秒ずつ遅延させる
                li.innerHTML = `<span>${yaku.name}</span><span>${yaku.han}翻</span>`;
                listEl.appendChild(li);
            });
        }

        if (overlay) overlay.classList.add('active');
    }

    /**
     * 「あなたの番です」バナーを表示する。
     */
    showYourTurn() {
        const banner = document.getElementById('your-turn-banner');
        if (!banner) return;

        // アニメーションをリセットして再再生
        banner.classList.remove('active');
        void banner.offsetWidth; // リフロー強制
        banner.classList.add('active');
    }

    /**
     * 和了時の点数移動をポップアップアニメーションで表示する。
     * @param {Array} transfers [{seat: 0, amount: 8000}, {seat: 1, amount: -8000}] のような配列
     */
    showScoreTransfer(transfers) {
        transfers.forEach(transfer => {
            const { seat, amount } = transfer;
            if (amount === 0) return;

            const infoEl = document.getElementById(`player-info-${seat}`);
            if (!infoEl) return;

            const popEl = document.createElement('div');
            popEl.className = 'score-transfer ' + (amount > 0 ? 'plus' : 'minus');
            popEl.textContent = (amount > 0 ? '+' : '') + amount.toLocaleString();

            // player-info の基準位置周辺に配置
            popEl.style.left = '50%';
            popEl.style.top = '0';
            popEl.style.transform = 'translate(-50%, -100%)';

            infoEl.appendChild(popEl);

            // アニメーション完了後に要素を削除
            setTimeout(() => {
                if (popEl.parentNode) popEl.remove();
            }, 2600);
        });
    }

    /**
     * 結果画面を非表示にする。
     */
    hideResult() {
        const overlay = document.getElementById('result-modal'); // FIXED ID
        if (overlay) overlay.classList.remove('active');
    }

    /**
     * アクション時（ロン、ポン等）のカットインエフェクトを表示する。
     * @param {string} actionName "ロン", "ポン", "ツモ", "カン" など
     */
    showActionEffect(actionName) {
        let effectEl = document.getElementById('action-effect-layer');
        if (!effectEl) {
            effectEl = document.createElement('div');
            effectEl.id = 'action-effect-layer';
            effectEl.style.position = 'fixed';
            effectEl.style.top = '40%';
            effectEl.style.left = '50%';
            effectEl.style.transform = 'translate(-50%, -50%) scale(0.5)';
            effectEl.style.zIndex = '9999';
            effectEl.style.pointerEvents = 'none';
            effectEl.style.fontSize = '6rem';
            effectEl.style.fontWeight = '900';
            effectEl.style.color = '#fff';
            effectEl.style.textShadow = '0 0 20px #f59e0b, 0 0 40px #d97706, 0 4px 10px rgba(0,0,0,0.8)';
            effectEl.style.opacity = '0';
            document.body.appendChild(effectEl);
        }

        effectEl.textContent = actionName;

        // CSS Transitionを一度切って初期状態に戻す
        effectEl.style.transition = 'none';
        effectEl.style.opacity = '0';
        effectEl.style.transform = 'translate(-50%, -50%) scale(0.8)';

        // 強制リフロー（変更を適用）
        void effectEl.offsetHeight;

        // アニメーション開始（じゃんたま風の飛び出しエフェクト）
        effectEl.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        effectEl.style.opacity = '1';
        effectEl.style.transform = 'translate(-50%, -50%) scale(1.2)';

        // 1.5秒後に消える
        setTimeout(() => {
            effectEl.style.opacity = '0';
            effectEl.style.transform = 'translate(-50%, -50%) scale(2.0)';
        }, 1500);
    }

    // ── 内部メソッド ──

    _attachInteraction(el, tile) {
        // パソコン向け (1回クリックで選択、もう1回で打牌)
        el.addEventListener('click', (e) => {
            e.preventDefault();
            this._handleTileClick(tile, el);
        });

        // Hover時の同一牌ハイライト機能 (PC向け)
        el.addEventListener('mouseenter', () => {
            const kind = el.dataset.kind;
            if (!kind) return;

            const allFaceTiles = document.querySelectorAll('.tile-face');
            allFaceTiles.forEach(t => {
                // 自分自身はハイライトしない（CSSのHoverで浮くため）
                if (t === el) return;

                if (t.dataset.kind === kind) {
                    t.classList.add('highlight-same');
                } else {
                    t.classList.add('highlight-dim');
                }
            });
        });

        el.addEventListener('mouseleave', () => {
            const allFaceTiles = document.querySelectorAll('.tile-face');
            allFaceTiles.forEach(t => {
                t.classList.remove('highlight-same', 'highlight-dim');
            });
        });

        // スマホ向け (上にスワイプ・ドラッグで打牌)
        let startY = 0;
        let isDragging = false;

        el.addEventListener('touchstart', (e) => {
            // 自ターン(interactive-hand)でない場合は何もしない
            if (!el.parentElement.classList.contains('interactive-hand')) return;
            if (e.touches.length > 0) {
                startY = e.touches[0].clientY;
                isDragging = true;
                el.style.transition = 'none'; // ドラッグ追従のためアニメ切る
                el.style.zIndex = '100';
            }
        }, { passive: true });

        el.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const currentY = e.touches[0].clientY;
            const diffY = currentY - startY;

            // 上方向へのドラッグのみビジュアルに反映
            if (diffY < 0) {
                el.style.transform = `translateY(${diffY}px)`;
                e.preventDefault(); // 画面スクロール防止
            }
        }, { passive: false });

        el.addEventListener('touchend', (e) => {
            if (!isDragging) return;
            isDragging = false;
            el.style.transition = ''; // CSSのデフォルトtransitionに戻す
            el.style.zIndex = '';

            const currentY = e.changedTouches[0].clientY;
            const diffY = currentY - startY;

            // 約40px以上上にスワイプ・ドラッグしたら即打牌
            if (diffY < -40) {
                if (this.onTileClick) {
                    this.onTileClick(tile, 'discard');
                }
                this.selectedTile = null;
                el.classList.remove('selected');
            } else {
                // 元の位置に戻して、タップとして処理（PCと同じ挙動）
                el.style.transform = '';
                // わずかな移動（タップ判定）の場合だけクリック扱いにする
                if (Math.abs(diffY) < 10) {
                    this._handleTileClick(tile, el);
                }
            }
        });
    }

    _handleTileClick(tile, el) {
        // 自分のターンでない場合は無視
        if (!el.parentElement || !el.parentElement.classList.contains('interactive-hand')) return;
        // 打牌不可の牌は無視
        if (el.classList.contains('tile-disabled')) return;

        if (this.selectedTile && this.selectedTile.element === el) {
            // すでに選択されている牌をクリックした場合は打牌（確定）
            el.classList.remove('selected');
            this.selectedTile = null;
            if (this.onTileClick) {
                this.onTileClick(tile, 'discard');
            }
        } else {
            // 新たな牌を選択
            if (this.selectedTile && this.selectedTile.element) {
                this.selectedTile.element.classList.remove('selected');
            }
            el.classList.add('selected');
            this.selectedTile = { tile, element: el };
        }
    }
}

window.GameBoard = GameBoard;
