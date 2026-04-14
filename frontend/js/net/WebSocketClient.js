/**
 * WebSocketClient — STOMPプロトコルによるWebSocket接続管理。
 * SockJS + 簡易STOMPクライアントの実装。
 */
class WebSocketClient {
    constructor(serverUrl) {
        this.serverUrl = serverUrl;
        this.ws = null;
        this.subscriptions = new Map();
        this.connected = false;
        this.playerId = this._generateId();
        this.messageCounter = 0;
        this.onConnect = null;
        this.onDisconnect = null;
    }

    /**
     * WebSocket接続を確立する。
     */
    connect() {
        return new Promise((resolve, reject) => {
            // SockJS互換のHTTP fallback URLを構築
            const wsUrl = this.serverUrl.replace(/^http/, 'ws') + '/ws/websocket';
            this.ws = new WebSocket(wsUrl);

            this.ws.onopen = () => {
                // STOMPのCONNECTフレームを送信
                this._send('CONNECT', {
                    'accept-version': '1.2',
                    'heart-beat': '10000,10000',
                    'playerId': this.playerId
                });
            };

            this.ws.onmessage = (event) => {
                const frame = this._parseFrame(event.data);
                if (!frame) return;

                switch (frame.command) {
                    case 'CONNECTED':
                        this.connected = true;
                        console.log('[WS] Connected to STOMP server');
                        if (this.onConnect) this.onConnect();
                        resolve();
                        break;

                    case 'MESSAGE':
                        const dest = frame.headers['destination'];
                        const sub = frame.headers['subscription'];
                        const handler = this.subscriptions.get(sub);
                        if (handler) {
                            try {
                                const body = JSON.parse(frame.body);
                                handler(body);
                            } catch (e) {
                                handler(frame.body);
                            }
                        }
                        break;

                    case 'ERROR':
                        console.error('[WS] STOMP Error:', frame.body);
                        break;
                }
            };

            this.ws.onclose = () => {
                this.connected = false;
                console.log('[WS] Disconnected');
                if (this.onDisconnect) this.onDisconnect();
            };

            this.ws.onerror = (err) => {
                console.error('[WS] Error:', err);
                reject(err);
            };
        });
    }

    /**
     * STOMPのトピック/キューを購読する。
     * @param {string} destination 購読先 (例: /topic/room/ABC123)
     * @param {Function} handler メッセージハンドラ
     * @returns {string} subscription ID
     */
    subscribe(destination, handler) {
        const subId = 'sub-' + (this.messageCounter++);
        this.subscriptions.set(subId, handler);
        this._send('SUBSCRIBE', {
            id: subId,
            destination: destination
        });
        return subId;
    }

    /**
     * メッセージを送信する。
     * @param {string} destination 送信先 (例: /app/room/create)
     * @param {Object} body メッセージ本体
     */
    send(destination, body) {
        this._send('SEND', {
            destination: destination,
            'content-type': 'application/json'
        }, JSON.stringify(body));
    }

    /**
     * 購読を解除する。
     */
    unsubscribe(subId) {
        this._send('UNSUBSCRIBE', { id: subId });
        this.subscriptions.delete(subId);
    }

    /**
     * 接続を切断する。
     */
    disconnect() {
        if (this.ws) {
            this._send('DISCONNECT', {});
            this.ws.close();
        }
    }

    // ── 内部メソッド ──

    _send(command, headers, body = '') {
        let frame = command + '\n';
        for (const [key, value] of Object.entries(headers)) {
            frame += key + ':' + value + '\n';
        }
        frame += '\n' + body + '\0';
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(frame);
        }
    }

    _parseFrame(data) {
        if (data === '\n' || data === '\r\n') return null; // heartbeat

        // Remove trailing null byte
        const str = data.replace(/\0$/, '');

        // Split by the first double newline which separates headers and body
        const parts = str.split(/\n\n|\r\n\r\n/);
        const headerPart = parts[0];
        const bodyPart = parts.slice(1).join('\n\n');

        const headerLines = headerPart.split(/\n|\r\n/);
        const command = headerLines[0].trim();
        const headers = {};

        for (let i = 1; i < headerLines.length; i++) {
            const line = headerLines[i].trim();
            if (line === '') continue;
            const colonIdx = line.indexOf(':');
            if (colonIdx > 0) {
                const key = line.substring(0, colonIdx).trim();
                const val = line.substring(colonIdx + 1).trim();
                headers[key] = val;
            }
        }

        return { command, headers, body: bodyPart };
    }

    _generateId() {
        return 'player-' + Math.random().toString(36).substring(2, 10);
    }
}

// グローバルに公開
window.WebSocketClient = WebSocketClient;
