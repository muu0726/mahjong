/**
 * TileRenderer — OSネイティブの絵文字（Unicode）を用いて
 * 完全に標準的な見た目の麻雀牌DOM要素を生成するユーティリティ。
 * (一般的な麻雀ゲームと同様の表現をエミュレート)
 */
class TileRenderer {

    static MAP = {
        'MAN_1': '🀇', 'MAN_2': '🀈', 'MAN_3': '🀉', 'MAN_4': '🀊', 'MAN_5': '🀋', 'MAN_6': '🀌', 'MAN_7': '🀍', 'MAN_8': '🀎', 'MAN_9': '🀏',
        'SOU_1': '🀐', 'SOU_2': '🀑', 'SOU_3': '🀒', 'SOU_4': '🀓', 'SOU_5': '🀔', 'SOU_6': '🀕', 'SOU_7': '🀖', 'SOU_8': '🀗', 'SOU_9': '🀘',
        'PIN_1': '🀙', 'PIN_2': '🀚', 'PIN_3': '🀛', 'PIN_4': '🀜', 'PIN_5': '🀝', 'PIN_6': '🀞', 'PIN_7': '🀟', 'PIN_8': '🀠', 'PIN_9': '🀡',
        'TON': '🀀', 'NAN': '🀁', 'SHA': '🀂', 'PEI': '🀃',
        'HAKU': '🀆', 'HATSU': '🀅', 'CHUN': '🀄\uFE0E' // フルカラー絵文字化回避のための異体字セレクタ
    };

    /**
     * 表向きの牌を作成する
     */
    static createFaceTile(tileKind, options = {}) {
        const el = document.createElement('div');
        el.className = 'tile tile-face tile-emoji';

        let char = this.MAP[tileKind] || '🀫';
        el.textContent = char;

        // 文字色をつけるためのクラス付与
        if (tileKind.startsWith('MAN_')) el.classList.add('tile-man');
        else if (tileKind.startsWith('PIN_')) el.classList.add('tile-pin');
        else if (tileKind.startsWith('SOU_')) el.classList.add('tile-sou');
        else el.classList.add('tile-ji');

        if (options.isRed) {
            el.dataset.red = "true";
        }

        if (typeof ProfileManager !== 'undefined') {
            const data = ProfileManager.load();
            if (data.equipped && data.equipped.tile) {
                el.classList.add(`tile-skin-${data.equipped.tile}`);
            }
        }

        el.dataset.kind = tileKind;
        if (options.id !== undefined) el.dataset.id = options.id;

        if (options.animation) el.classList.add(options.animation);
        if (options.delay) el.style.animationDelay = options.delay + 'ms';

        if (options.onClick) {
            el.addEventListener('click', () => options.onClick(tileKind, el));
            el.style.cursor = 'pointer';
        }

        // ツモ牌の場合のクラス付与
        if (options.isTsumo) {
            el.classList.add('tsumo-tile');
        }

        return el;
    }

    /**
     * 裏向きの牌を作成する。
     */
    static createBackTile() {
        const el = document.createElement('div');
        el.className = 'tile tile-back tile-emoji';
        el.textContent = '🀫'; // Unicode 牌の裏面

        if (typeof ProfileManager !== 'undefined') {
            const data = ProfileManager.load();
            if (data.equipped && data.equipped.tile) {
                el.classList.add(`tile-skin-${data.equipped.tile}`);
            }
        }
        return el;
    }

    /**
     * 捨て牌を作成する。
     */
    static createDiscardTile(tileKind, options = {}) {
        const el = TileRenderer.createFaceTile(tileKind, {
            animation: 'tile-discard',
            ...options
        });
        if (options.isTsumogiri) el.style.opacity = '0.7';
        if (options.isRiichiDeclare) {
            el.classList.remove('tile-emoji'); // Rotate filter conflict avoidance
            el.classList.add('tile-sideways');
            el.classList.add('tile-emoji');
        }
        return el;
    }
}
window.TileRenderer = TileRenderer;
