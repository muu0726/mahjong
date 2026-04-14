/**
 * ChatManager — 対局中チャット & スタンプ機能。
 * WebSocket経由でメッセージを送受信。
 */
class ChatManager {
    constructor(wsClient) {
        this.ws = wsClient;
        this.container = null;
        this.stamps = [
            { id: 'pon', emoji: '🔴', label: 'ポン！' },
            { id: 'chi', emoji: '🔵', label: 'チー！' },
            { id: 'kan', emoji: '🟡', label: 'カン！' },
            { id: 'riichi', emoji: '⚡', label: 'リーチ！' },
            { id: 'tsumo', emoji: '🎉', label: 'ツモ！' },
            { id: 'ron', emoji: '💥', label: 'ロン！' },
            { id: 'good', emoji: '👍', label: 'ナイス' },
            { id: 'think', emoji: '🤔', label: 'うーん' },
            { id: 'sorry', emoji: '🙏', label: 'すみません' },
            { id: 'bye', emoji: '👋', label: 'お疲れ様' },
            { id: 'wow', emoji: '😲', label: 'すごい！' },
            { id: 'cry', emoji: '😭', label: '…' },
        ];
    }

    /**
     * チャットUIを生成して指定の親要素に追加。
     */
    createUI(parentElement) {
        this.container = document.createElement('div');
        this.container.className = 'chat-panel';
        this.container.innerHTML = `
            <div class="chat-header">
                <span>💬 チャット</span>
                <button class="chat-toggle" id="chat-toggle">−</button>
            </div>
            <div class="chat-body" id="chat-body">
                <div class="chat-messages" id="chat-messages"></div>
                <div class="chat-stamps" id="chat-stamps"></div>
                <div class="chat-input-row">
                    <input type="text" class="chat-input" id="chat-input" placeholder="メッセージ..." maxlength="100">
                    <button class="chat-send" id="chat-send">送信</button>
                </div>
            </div>
        `;
        parentElement.appendChild(this.container);

        // スタンプボタン生成
        const stampContainer = this.container.querySelector('#chat-stamps');
        this.stamps.forEach(stamp => {
            const btn = document.createElement('button');
            btn.className = 'stamp-btn';
            btn.textContent = stamp.emoji;
            btn.title = stamp.label;
            btn.addEventListener('click', () => this.sendStamp(stamp));
            stampContainer.appendChild(btn);
        });

        // イベント
        this.container.querySelector('#chat-send').addEventListener('click', () => this.sendMessage());
        this.container.querySelector('#chat-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
        this.container.querySelector('#chat-toggle').addEventListener('click', () => {
            const body = this.container.querySelector('#chat-body');
            const btn = this.container.querySelector('#chat-toggle');
            body.style.display = body.style.display === 'none' ? '' : 'none';
            btn.textContent = body.style.display === 'none' ? '+' : '−';
        });

        this._addStyles();
    }

    sendMessage() {
        const input = this.container.querySelector('#chat-input');
        const text = input.value.trim();
        if (!text) return;
        this._appendMessage('あなた', text);
        if (this.ws) {
            this.ws.send('/app/chat', { type: 'TEXT', content: text });
        }
        input.value = '';
    }

    sendStamp(stamp) {
        this._appendMessage('あなた', stamp.emoji + ' ' + stamp.label, true);
        if (this.ws) {
            this.ws.send('/app/chat', { type: 'STAMP', stampId: stamp.id });
        }
    }

    receiveMessage(playerName, content, isStamp) {
        this._appendMessage(playerName, content, isStamp);
    }

    _appendMessage(name, content, isStamp = false) {
        const messages = this.container.querySelector('#chat-messages');
        const msg = document.createElement('div');
        msg.className = 'chat-msg' + (isStamp ? ' chat-stamp-msg' : '');
        msg.innerHTML = `<span class="chat-name">${name}</span> ${content}`;
        messages.appendChild(msg);
        messages.scrollTop = messages.scrollHeight;

        // 最大50メッセージ保持
        while (messages.children.length > 50) messages.removeChild(messages.firstChild);
    }

    _addStyles() {
        if (document.getElementById('chat-styles')) return;
        const style = document.createElement('style');
        style.id = 'chat-styles';
        style.textContent = `
            .chat-panel { position: fixed; bottom: 16px; right: 16px; width: 300px; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px; overflow: hidden; z-index: 1000; box-shadow: 0 8px 32px rgba(0,0,0,0.4); }
            .chat-header { display: flex; justify-content: space-between; align-items: center; padding: 0.6rem 1rem; background: var(--bg-primary); border-bottom: 1px solid var(--border-color); color: var(--text-primary); font-size: 0.85rem; font-weight: 700; }
            .chat-toggle { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 1rem; }
            .chat-body { max-height: 350px; display: flex; flex-direction: column; }
            .chat-messages { flex: 1; overflow-y: auto; padding: 0.5rem; max-height: 180px; min-height: 80px; }
            .chat-msg { font-size: 0.8rem; color: var(--text-secondary); padding: 0.2rem 0; }
            .chat-name { color: var(--accent-primary); font-weight: 600; }
            .chat-stamp-msg { font-size: 1.1rem; }
            .chat-stamps { display: flex; flex-wrap: wrap; gap: 2px; padding: 0.3rem; border-top: 1px solid rgba(255,255,255,0.05); }
            .stamp-btn { background: rgba(255,255,255,0.05); border: 1px solid transparent; border-radius: 6px; font-size: 1.1rem; padding: 0.2rem 0.4rem; cursor: pointer; transition: all 150ms; }
            .stamp-btn:hover { background: rgba(99,102,241,0.2); border-color: var(--accent-primary); transform: scale(1.1); }
            .chat-input-row { display: flex; gap: 4px; padding: 0.4rem; border-top: 1px solid rgba(255,255,255,0.05); }
            .chat-input { flex: 1; background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 0.3rem 0.5rem; color: var(--text-primary); font-size: 0.8rem; }
            .chat-send { background: var(--accent-primary); border: none; border-radius: 6px; color: #fff; padding: 0.3rem 0.6rem; font-size: 0.75rem; cursor: pointer; }
        `;
        document.head.appendChild(style);
    }
}

window.ChatManager = ChatManager;
