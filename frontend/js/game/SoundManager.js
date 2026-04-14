/**
 * SoundManager.js — 麻雀ゲーム用サウンドマネージャー
 * 外部アセットを用いず、ブラウザの Web Audio API で打牌音を合成し、
 * Web Speech API で発声（ポン、チーなど）を行います。
 */
class SoundManager {
    constructor() {
        // AudioContextの初期化 (ユーザーの操作後に生成・再開するためnullで初期化)
        this.audioCtx = null;
        this.synth = window.speechSynthesis;
        this.initialized = false;
        this.isMuted = false;

        // 音声合成用の声のリストを読み込んでおく
        this.voice = null;
        if (this.synth) {
            this.synth.onvoiceschanged = () => {
                this._loadVoice();
            };
            this._loadVoice();
        }
    }

    /**
     * サウンドエンジンの初期化（ユーザー操作時に呼ぶ）
     */
    init() {
        if (this.initialized) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
            this.initialized = true;
            console.log("SoundManager: AudioContext initialized.");
        } catch (e) {
            console.warn("Web Audio API is not supported in this browser.", e);
        }
    }

    /**
     * 日本語の音声（できれば女性・Google系）を探す
     */
    _loadVoice() {
        const voices = this.synth.getVoices();
        // 日本語音声を探す
        const jpVoices = voices.filter(v => v.lang.includes('ja-JP'));
        if (jpVoices.length > 0) {
            // Google 日本語があれば優先
            const googleVoice = jpVoices.find(v => v.name.includes('Google'));
            this.voice = googleVoice || jpVoices[0];
        }
    }

    /**
     * 打牌音（パシッ）を合成して鳴らす
     * ノイズと短いアタックエンベロープを使用
     */
    playDiscardSound() {
        if (!this.audioCtx || this.isMuted) return;
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }

        const duration = 0.08;
        const now = this.audioCtx.currentTime;

        // ノイズバッファの作成
        const bufferSize = this.audioCtx.sampleRate * duration;
        const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1; // ホワイトノイズ
        }

        const noise = this.audioCtx.createBufferSource();
        noise.buffer = buffer;

        // フィルター（低音をカットしてパシッとした音に）
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1000;

        // エンベロープ（音量を急激に下げて短く切る）
        const gainNode = this.audioCtx.createGain();
        gainNode.gain.setValueAtTime(1, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.audioCtx.destination);

        noise.start(now);
        noise.stop(now + duration);
    }

    /**
     * 指定したテキストを合成音声で発声させる
     * @param {string} text - 発声するテキスト ("ポン", "チー", "リーチ" など)
     */
    speak(text) {
        if (!this.synth || this.isMuted) return;

        // 既存の音声をキャンセルしてすぐに喋らせる
        this.synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        if (this.voice) {
            utterance.voice = this.voice;
        }
        utterance.lang = 'ja-JP';
        utterance.rate = 1.3; // 少し早口で勢いをつける
        utterance.pitch = 1.2; // 少し高めで明るく

        this.synth.speak(utterance);
    }

    /**
     * ミュート状態を切り替える
     * @returns {boolean} 現在のミュート状態
     */
    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.isMuted && this.synth) {
            this.synth.cancel();
        }
        return this.isMuted;
    }
}

// グローバルインスタンスを作成
window.soundManager = new SoundManager();
