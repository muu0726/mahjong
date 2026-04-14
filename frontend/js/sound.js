/**
 * SoundManager — 麻雀効果音マネージャー。
 * Web Audio APIで合成音を生成（外部音声ファイル不要）。
 */
class SoundManager {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.volume = 0.5;
        this._init();
    }

    _init() {
        // AudioContext はユーザー操作後に初期化
        document.addEventListener('click', () => {
            if (!this.ctx) {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            }
        }, { once: true });
    }

    setEnabled(enabled) { this.enabled = enabled; }
    setVolume(vol) { this.volume = Math.max(0, Math.min(1, vol)); }

    /** 牌を切る音（カチッ） */
    playDiscard() {
        this._playClick(800, 0.05, 'square');
    }

    /** 牌をツモる音（軽いタップ） */
    playDraw() {
        this._playClick(1200, 0.03, 'sine');
    }

    /** ポン！ */
    playPon() {
        this._playVoice([400, 600], 0.15, 'sawtooth');
    }

    /** チー！ */
    playChi() {
        this._playVoice([500, 700], 0.12, 'triangle');
    }

    /** カン！ */
    playKan() {
        this._playVoice([300, 500, 700], 0.18, 'sawtooth');
    }

    /** リーチ！ */
    playRiichi() {
        this._playVoice([400, 500, 800], 0.2, 'triangle');
    }

    /** ロン！ */
    playRon() {
        this._playFanfare([440, 554, 659], 0.3);
    }

    /** ツモ！ */
    playTsumo() {
        this._playFanfare([523, 659, 784], 0.3);
    }

    /** 流局 */
    playDraw_game() {
        this._playTone(220, 0.5, 'sine', 0.4);
    }

    /** ボタンクリック */
    playClick() {
        this._playClick(1000, 0.02, 'sine');
    }

    /** 通知音 */
    playNotify() {
        this._playTone(880, 0.1, 'sine', 0.3);
        setTimeout(() => this._playTone(1100, 0.1, 'sine', 0.2), 100);
    }

    // ── 内部メソッド ──

    _playClick(freq, duration, type) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(this.volume * 0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    _playTone(freq, duration, type, vol) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        const v = (vol || 0.3) * this.volume;
        gain.gain.setValueAtTime(v, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    _playVoice(freqs, duration, type) {
        if (!this.enabled || !this.ctx) return;
        freqs.forEach((freq, i) => {
            setTimeout(() => this._playTone(freq, duration, type, 0.25), i * 50);
        });
    }

    _playFanfare(freqs, duration) {
        if (!this.enabled || !this.ctx) return;
        freqs.forEach((freq, i) => {
            setTimeout(() => this._playTone(freq, duration - i * 0.05, 'triangle', 0.35), i * 80);
        });
    }
}

window.SoundManager = SoundManager;
window.soundManager = new SoundManager();
