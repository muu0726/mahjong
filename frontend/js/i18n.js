/**
 * i18n — 多言語対応。日本語をデフォルトとし、英語/中国語に切替可能。
 */
class I18n {
    constructor() {
        this.locale = localStorage.getItem('mahjong-locale') || 'ja';
        this.translations = {
            ja: {
                // ロビー
                'lobby.title': '🀄 麻雀オンライン',
                'lobby.subtitle': '4人打ちリーチ麻雀 — フレンド対戦 & AI対戦',
                'lobby.createRoom': 'ルームを作成',
                'lobby.joinRoom': 'ルームに参加',
                'lobby.aiGame': 'AI対戦',
                'lobby.replay': '牌譜再生',
                'lobby.yaku': '役一覧',
                'lobby.settings': 'ルール設定',
                'lobby.roomList': '公開ルーム一覧',
                'lobby.noRooms': 'ルームが見つかりません。',
                // ゲーム
                'game.round': '局',
                'game.honba': '本場',
                'game.deposit': '供託',
                'game.dora': 'ドラ表示',
                'game.remaining': '残り',
                'game.you': 'あなた',
                'game.discard': '打牌',
                'game.riichi': 'リーチ',
                'game.tsumo': 'ツモ',
                'game.ron': 'ロン',
                'game.chi': 'チー',
                'game.pon': 'ポン',
                'game.kan': 'カン',
                'game.pass': 'パス',
                // 風
                'wind.east': '東',
                'wind.south': '南',
                'wind.west': '西',
                'wind.north': '北',
                // 共通
                'common.cancel': 'キャンセル',
                'common.create': '作成',
                'common.join': '参加',
                'common.save': '保存',
                'common.back': '戻る',
            },
            en: {
                'lobby.title': '🀄 Mahjong Online',
                'lobby.subtitle': '4-Player Riichi Mahjong — Friends & AI',
                'lobby.createRoom': 'Create Room',
                'lobby.joinRoom': 'Join Room',
                'lobby.aiGame': 'AI Game',
                'lobby.replay': 'Replay',
                'lobby.yaku': 'Yaku List',
                'lobby.settings': 'Settings',
                'lobby.roomList': 'Public Rooms',
                'lobby.noRooms': 'No rooms found.',
                'game.round': '',
                'game.honba': 'Honba',
                'game.deposit': 'Deposit',
                'game.dora': 'Dora',
                'game.remaining': 'Remaining',
                'game.you': 'You',
                'game.discard': 'Discard',
                'game.riichi': 'Riichi',
                'game.tsumo': 'Tsumo',
                'game.ron': 'Ron',
                'game.chi': 'Chi',
                'game.pon': 'Pon',
                'game.kan': 'Kan',
                'game.pass': 'Pass',
                'wind.east': 'E',
                'wind.south': 'S',
                'wind.west': 'W',
                'wind.north': 'N',
                'common.cancel': 'Cancel',
                'common.create': 'Create',
                'common.join': 'Join',
                'common.save': 'Save',
                'common.back': 'Back',
            },
            zh: {
                'lobby.title': '🀄 麻将在线',
                'lobby.subtitle': '四人立直麻将 — 好友对战 & AI对战',
                'lobby.createRoom': '创建房间',
                'lobby.joinRoom': '加入房间',
                'lobby.aiGame': 'AI 对战',
                'lobby.replay': '牌谱回放',
                'lobby.yaku': '役种一览',
                'lobby.settings': '规则设置',
                'lobby.roomList': '公开房间列表',
                'lobby.noRooms': '未找到房间。',
                'game.round': '局',
                'game.honba': '本场',
                'game.deposit': '供托',
                'game.dora': '宝牌',
                'game.remaining': '余牌',
                'game.you': '你',
                'game.discard': '打牌',
                'game.riichi': '立直',
                'game.tsumo': '自摸',
                'game.ron': '荣和',
                'game.chi': '吃',
                'game.pon': '碰',
                'game.kan': '杠',
                'game.pass': '跳过',
                'wind.east': '东',
                'wind.south': '南',
                'wind.west': '西',
                'wind.north': '北',
                'common.cancel': '取消',
                'common.create': '创建',
                'common.join': '加入',
                'common.save': '保存',
                'common.back': '返回',
            }
        };
    }

    setLocale(locale) {
        this.locale = locale;
        localStorage.setItem('mahjong-locale', locale);
    }

    t(key) {
        return this.translations[this.locale]?.[key]
            || this.translations['ja']?.[key]
            || key;
    }

    /** ページ内の [data-i18n] 属性を持つ要素を自動翻訳 */
    applyToDOM() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            el.textContent = this.t(key);
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            el.placeholder = this.t(el.dataset.i18nPlaceholder);
        });
    }

    getAvailableLocales() {
        return [
            { code: 'ja', label: '日本語' },
            { code: 'en', label: 'English' },
            { code: 'zh', label: '中文' },
        ];
    }
}

window.i18n = new I18n();
