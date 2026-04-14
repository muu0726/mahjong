/**
 * ProfileManager
 * プレイヤーの段位、レーティング、コイン、戦績、所持アイテムなどを
 * localStorage で永続化し、管理するクラス。
 */
class ProfileManager {
    static STORAGE_KEY = 'mahjong_profile_data';

    // 段位の定義
    static RANKS = [
        { id: 'novice1', name: '初心1', reqPt: 0 },
        { id: 'novice2', name: '初心2', reqPt: 100 },
        { id: 'novice3', name: '初心3', reqPt: 250 },
        { id: 'expert1', name: '雀士1', reqPt: 500 },
        { id: 'expert2', name: '雀士2', reqPt: 800 },
        { id: 'expert3', name: '雀士3', reqPt: 1200 },
        { id: 'master1', name: '雀傑1', reqPt: 1800 },
        { id: 'master2', name: '雀傑2', reqPt: 2500 },
        { id: 'master3', name: '雀傑3', reqPt: 3500 },
        { id: 'legend', name: '雀豪', reqPt: 5000 },
        { id: 'saint', name: '雀聖', reqPt: 8000 },
        { id: 'god', name: '魂天', reqPt: 12000 }
    ];

    static getDefaultData() {
        return {
            name: "ゲスト",
            rating: 1500,
            rankPt: 0,
            coins: 1000,          // 初期支給コイン
            playCount: 0,
            firstPlaceCount: 0,
            fourthPlaceCount: 0,
            // カスタマイズ・ガチャのインベントリ
            inventory: {
                avatars: ['default_avatar'],
                mats: ['green'],    // 'green', 'blue', 'red', 'black'
                tiles: ['normal']   // 'normal', 'black'
            },
            // 現在の装備
            equipped: {
                avatar: 'default_avatar',
                mat: 'green',
                tile: 'normal'
            },
            // 役などの統計データ
            stats: {
                winCount: 0,      // 和了回数
                dealInCount: 0,   // 放銃回数
                callCount: 0,     // 副露回数
                riichiCount: 0,   // 立直回数
                totalRounds: 0    // 消化局数
            }
        };
    }

    static load() {
        const data = localStorage.getItem(this.STORAGE_KEY);
        if (data) {
            try {
                return { ...this.getDefaultData(), ...JSON.parse(data) };
            } catch (e) {
                console.error('Failed to parse profile data', e);
                return this.getDefaultData();
            }
        }
        return this.getDefaultData();
    }

    static save(data) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    }

    /**
     * 現在の段位情報を取得する
     */
    static getCurrentRankInfo(rankPt) {
        let current = this.RANKS[0];
        let next = this.RANKS[1];

        for (let i = 0; i < this.RANKS.length; i++) {
            if (rankPt >= this.RANKS[i].reqPt) {
                current = this.RANKS[i];
                next = this.RANKS[i + 1] || null;
            } else {
                break;
            }
        }
        return { current, next };
    }

    /**
     * 試合結果を反映する
     * @param {number} placement 順位 (1〜4)
     * @param {number} finalScore 最終持ち点
     */
    static applyMatchResult(placement, finalScore) {
        const data = this.load();

        data.playCount++;

        // 順位に応じたポイントとコインの変動
        let ptChange = 0;
        let coinReward = 0;

        switch (placement) {
            case 1:
                ptChange = 50;
                coinReward = 300;
                data.firstPlaceCount++;
                break;
            case 2:
                ptChange = 10;
                coinReward = 100;
                break;
            case 3:
                ptChange = -20;
                coinReward = 30;
                break;
            case 4:
                ptChange = -50;
                coinReward = 10;
                data.fourthPlaceCount++;
                break;
        }

        data.rankPt = Math.max(0, data.rankPt + ptChange);
        data.coins += coinReward;

        // レーティング (Elo簡易計算風)
        const expectedWin = 0.25;
        const actualWin = placement === 1 ? 1 : (placement === 2 ? 0.6 : (placement === 3 ? 0.3 : 0));
        data.rating = Math.max(0, Math.floor(data.rating + 32 * (actualWin - expectedWin)));

        this.save(data);

        return {
            oldPt: data.rankPt - ptChange,
            newPt: data.rankPt,
            ptChange,
            coinReward,
            oldRank: this.getCurrentRankInfo(data.rankPt - ptChange).current,
            newRank: this.getCurrentRankInfo(data.rankPt).current
        };
    }

    /**
     * 局の結果を統計に反映する
     */
    static applyRoundStats({ isWin, isDealIn, isCall, isRiichi }) {
        const data = this.load();
        data.stats.totalRounds++;
        if (isWin) data.stats.winCount++;
        if (isDealIn) data.stats.dealInCount++;
        if (isCall) data.stats.callCount++;
        if (isRiichi) data.stats.riichiCount++;
        this.save(data);
    }

    /**
     * ガチャを引いてインベントリに追加する
     * @param {number} cost 消費コイン
     * @param {Object} item 獲得アイテム { type: 'mats', id: 'blue' }
     * @returns {boolean} 成功したかどうか
     */
    static gacha(cost, item) {
        const data = this.load();
        if (data.coins < cost) return false;

        data.coins -= cost;
        if (!data.inventory[item.type]) {
            data.inventory[item.type] = [];
        }
        if (!data.inventory[item.type].includes(item.id)) {
            data.inventory[item.type].push(item.id);
        }
        this.save(data);
        return true;
    }

    /**
     * アイテムを装備する
     */
    static equip(type, id) {
        const data = this.load();
        if (data.inventory[type] && data.inventory[type].includes(id)) {
            // type maps: 'mats' -> 'mat', 'tiles' -> 'tile', 'avatars' -> 'avatar'
            const equipKey = type.slice(0, -1);
            data.equipped[equipKey] = id;
            this.save(data);
            return true;
        }
        return false;
    }
}
