/**
 * MessageProtocol — P2P/WebSocket メッセージの型定義とパース。
 * WebRTC DataChannel と WebSocket フォールバックの差異を吸収する。
 */
class MessageProtocol {
    // ── メッセージタイプ定数 ──
    static TYPE = {
        // ゲームアクション
        DISCARD: 'DISCARD',
        DRAW: 'DRAW',
        CALL: 'CALL',
        RIICHI: 'RIICHI',
        TSUMO_WIN: 'TSUMO_WIN',
        RON_WIN: 'RON_WIN',
        SKIP: 'SKIP',

        // 状態同期
        STATE_SYNC: 'STATE_SYNC',
        DEAL: 'DEAL',

        // ルーム管理
        ROOM_CREATE: 'ROOM_CREATE',
        ROOM_JOIN: 'ROOM_JOIN',
        PLAYER_JOINED: 'PLAYER_JOINED',
        GAME_STARTING: 'GAME_STARTING',
    };

    /**
     * 打牌メッセージを作成。
     */
    static createDiscard(playerId, tile, isRiichi, isTsumogiri) {
        return {
            type: this.TYPE.DISCARD,
            seq: Date.now(),
            payload: { playerId, tile, isRiichi, isTsumogiri }
        };
    }

    /**
     * 鳴きメッセージを作成。
     */
    static createCall(playerId, callType, tiles) {
        return {
            type: this.TYPE.CALL,
            seq: Date.now(),
            payload: { playerId, callType, tiles }
        };
    }

    /**
     * ツモアガリメッセージを作成。
     */
    static createTsumoWin(playerId, yakuList, score) {
        return {
            type: this.TYPE.TSUMO_WIN,
            seq: Date.now(),
            payload: { playerId, yakuList, score }
        };
    }

    /**
     * ロンアガリメッセージを作成。
     */
    static createRonWin(playerId, targetPlayerId, yakuList, score) {
        return {
            type: this.TYPE.RON_WIN,
            seq: Date.now(),
            payload: { playerId, targetPlayerId, yakuList, score }
        };
    }

    /**
     * 状態同期メッセージを作成。
     */
    static createStateSync(gameState) {
        return {
            type: this.TYPE.STATE_SYNC,
            seq: Date.now(),
            payload: gameState
        };
    }
}

window.MessageProtocol = MessageProtocol;
