/**
 * ThemeManager — 卓/牌/UIテーマ切替。
 * CSS変数をランタイムで切り替えることでテーマを変更。
 */
class ThemeManager {
    constructor() {
        this.themes = {
            default: {
                name: '🌙 ダークモード（標準）',
                vars: {
                    '--bg-primary': '#0f0f23',
                    '--bg-secondary': '#1a1a3e',
                    '--text-primary': '#e2e8f0',
                    '--text-secondary': '#94a3b8',
                    '--accent-primary': '#6366f1',
                    '--accent-secondary': '#8b5cf6',
                    '--border-color': '#2a2a5e',
                    '--table-bg': 'radial-gradient(ellipse, #1a5c2a 0%, #0e3b1a 100%)',
                }
            },
            light: {
                name: '☀️ ライトモード',
                vars: {
                    '--bg-primary': '#f0f2f5',
                    '--bg-secondary': '#ffffff',
                    '--text-primary': '#1a202c',
                    '--text-secondary': '#4a5568',
                    '--accent-primary': '#4f46e5',
                    '--accent-secondary': '#7c3aed',
                    '--border-color': '#e2e8f0',
                    '--table-bg': 'radial-gradient(ellipse, #2d8c48 0%, #1a6b30 100%)',
                }
            },
            midnight: {
                name: '🌌 ミッドナイトブルー',
                vars: {
                    '--bg-primary': '#0a0a1a',
                    '--bg-secondary': '#111133',
                    '--text-primary': '#c7d2fe',
                    '--text-secondary': '#818cf8',
                    '--accent-primary': '#3730a3',
                    '--accent-secondary': '#4338ca',
                    '--border-color': '#1e1e4a',
                    '--table-bg': 'radial-gradient(ellipse, #0c1e4a 0%, #060e28 100%)',
                }
            },
            wooden: {
                name: '🪵 木目調',
                vars: {
                    '--bg-primary': '#2d1b0e',
                    '--bg-secondary': '#3d2b1a',
                    '--text-primary': '#f5e6d3',
                    '--text-secondary': '#c4a882',
                    '--accent-primary': '#b45309',
                    '--accent-secondary': '#d97706',
                    '--border-color': '#5c3a1e',
                    '--table-bg': 'radial-gradient(ellipse, #1a5c2a 0%, #0e3b1a 100%)',
                }
            },
            sakura: {
                name: '🌸 桜',
                vars: {
                    '--bg-primary': '#1a0a14',
                    '--bg-secondary': '#2d1525',
                    '--text-primary': '#fce7f3',
                    '--text-secondary': '#f9a8d4',
                    '--accent-primary': '#db2777',
                    '--accent-secondary': '#ec4899',
                    '--border-color': '#4c1d3a',
                    '--table-bg': 'radial-gradient(ellipse, #1a5c2a 0%, #0e3b1a 100%)',
                }
            },
        };
        this.current = localStorage.getItem('mahjong-theme') || 'default';
    }

    apply(themeId) {
        const theme = this.themes[themeId];
        if (!theme) return;
        this.current = themeId;
        localStorage.setItem('mahjong-theme', themeId);
        const root = document.documentElement;
        for (const [key, value] of Object.entries(theme.vars)) {
            root.style.setProperty(key, value);
        }
    }

    getCurrent() { return this.current; }
    getThemes() { return this.themes; }

    /** 初期化時に保存済みテーマを適用 */
    init() {
        this.apply(this.current);
    }
}

window.themeManager = new ThemeManager();
window.themeManager.init();
