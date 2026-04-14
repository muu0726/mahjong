/**
 * WebRTCManager — P2P DataChannel 接続管理。
 * フルメッシュトポロジで4人のプレイヤー間にDataChannelを構築する。
 */
class WebRTCManager {
    constructor(wsClient) {
        this.wsClient = wsClient;
        this.connections = new Map(); // playerId → RTCPeerConnection
        this.channels = new Map();    // playerId → RTCDataChannel
        this.onMessage = null;        // 受信コールバック
        this.localPlayerId = wsClient.playerId;

        // ICE サーバー設定
        this.iceConfig = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };

        // シグナリングメッセージ受信を設定
        this._setupSignaling();
    }

    /**
     * 指定したプレイヤーにOffer を送信し、P2P接続を開始する。
     */
    async createOffer(targetPlayerId) {
        const pc = this._createConnection(targetPlayerId);
        const channel = pc.createDataChannel('game');
        this._setupChannel(channel, targetPlayerId);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        this.wsClient.send('/app/signal/offer', {
            type: 'SDP_OFFER',
            fromPlayerId: this.localPlayerId,
            targetPlayerId: targetPlayerId,
            sdp: offer.sdp
        });
    }

    /**
     * 全プレイヤーにP2Pデータを送信する。
     */
    broadcast(data) {
        const json = JSON.stringify(data);
        for (const [id, channel] of this.channels) {
            if (channel.readyState === 'open') {
                channel.send(json);
            }
        }
    }

    /**
     * 特定のプレイヤーにデータを送信する。
     */
    sendTo(targetPlayerId, data) {
        const channel = this.channels.get(targetPlayerId);
        if (channel && channel.readyState === 'open') {
            channel.send(JSON.stringify(data));
        }
    }

    /**
     * P2P接続が利用可能かどうか。
     */
    isConnected(targetPlayerId) {
        const channel = this.channels.get(targetPlayerId);
        return channel && channel.readyState === 'open';
    }

    /**
     * 全接続を閉じる。
     */
    closeAll() {
        for (const [id, pc] of this.connections) {
            pc.close();
        }
        this.connections.clear();
        this.channels.clear();
    }

    // ── 内部メソッド ──

    _setupSignaling() {
        // WebSocket経由でシグナリングメッセージを受信
        this.wsClient.subscribe(
            '/user/' + this.localPlayerId + '/queue/signal',
            (signal) => this._handleSignal(signal)
        );
    }

    async _handleSignal(signal) {
        switch (signal.type) {
            case 'SDP_OFFER': {
                const pc = this._createConnection(signal.fromPlayerId);

                pc.ondatachannel = (event) => {
                    this._setupChannel(event.channel, signal.fromPlayerId);
                };

                await pc.setRemoteDescription({
                    type: 'offer',
                    sdp: signal.sdp
                });

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                this.wsClient.send('/app/signal/answer', {
                    type: 'SDP_ANSWER',
                    fromPlayerId: this.localPlayerId,
                    targetPlayerId: signal.fromPlayerId,
                    sdp: answer.sdp
                });
                break;
            }

            case 'SDP_ANSWER': {
                const pc = this.connections.get(signal.fromPlayerId);
                if (pc) {
                    await pc.setRemoteDescription({
                        type: 'answer',
                        sdp: signal.sdp
                    });
                }
                break;
            }

            case 'ICE_CANDIDATE': {
                const pc = this.connections.get(signal.fromPlayerId);
                if (pc && signal.candidate) {
                    await pc.addIceCandidate({
                        candidate: signal.candidate,
                        sdpMid: signal.sdpMid,
                        sdpMLineIndex: signal.sdpMLineIndex
                    });
                }
                break;
            }
        }
    }

    _createConnection(targetPlayerId) {
        if (this.connections.has(targetPlayerId)) {
            return this.connections.get(targetPlayerId);
        }

        const pc = new RTCPeerConnection(this.iceConfig);

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                this.wsClient.send('/app/signal/ice', {
                    type: 'ICE_CANDIDATE',
                    fromPlayerId: this.localPlayerId,
                    targetPlayerId: targetPlayerId,
                    candidate: event.candidate.candidate,
                    sdpMid: event.candidate.sdpMid,
                    sdpMLineIndex: event.candidate.sdpMLineIndex
                });
            }
        };

        pc.onconnectionstatechange = () => {
            console.log(`[WebRTC] ${targetPlayerId}: ${pc.connectionState}`);
        };

        this.connections.set(targetPlayerId, pc);
        return pc;
    }

    _setupChannel(channel, targetPlayerId) {
        channel.onopen = () => {
            console.log(`[WebRTC] DataChannel open: ${targetPlayerId}`);
            this.channels.set(targetPlayerId, channel);
        };

        channel.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (this.onMessage) {
                    this.onMessage(targetPlayerId, data);
                }
            } catch (e) {
                console.error('[WebRTC] Invalid message:', e);
            }
        };

        channel.onclose = () => {
            console.log(`[WebRTC] DataChannel closed: ${targetPlayerId}`);
            this.channels.delete(targetPlayerId);
        };
    }
}

window.WebRTCManager = WebRTCManager;
