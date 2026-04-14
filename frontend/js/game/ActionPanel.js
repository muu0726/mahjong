/**
 * ActionPanel — アクションボタンの表示/非表示制御。
 */
class ActionPanel {
    constructor() {
        this.panel = document.getElementById('action-panel');
        this.callbacks = {};
        this._bindButtons();
    }

    /**
     * アクションボタンのコールバックを設定する。
     * @param {Object} callbacks { tsumo, ron, riichi, pon, chi, kan, skip }
     */
    setCallbacks(callbacks) {
        this.callbacks = callbacks;
    }

    /**
     * 指定したアクションのボタンだけ表示する。
     * @param {Array<string>} actions 表示するアクション名の配列
     */
    show(actions) {
        if (!this.panel) return;

        const allBtns = ['tsumo', 'ron', 'riichi', 'pon', 'chi', 'kan', 'kita', 'skip'];
        allBtns.forEach(name => {
            const btn = document.getElementById(`btn-${name}`);
            if (btn) {
                btn.style.display = actions.includes(name) ? 'block' : 'none';
            }
        });

        this.panel.classList.add('visible');
    }

    /**
     * パネルを非表示にする。
     */
    hide() {
        if (this.panel) {
            this.panel.classList.remove('visible');
        }
    }

    // ── 内部メソッド ──

    _bindButtons() {
        const buttonNames = ['tsumo', 'ron', 'riichi', 'pon', 'chi', 'kan', 'kita', 'skip'];
        buttonNames.forEach(name => {
            const btn = document.getElementById(`btn-${name}`);
            if (btn) {
                btn.addEventListener('click', () => {
                    if (this.callbacks[name]) {
                        this.callbacks[name]();
                    }
                    this.hide();
                });
            }
        });
    }
}

window.ActionPanel = ActionPanel;
