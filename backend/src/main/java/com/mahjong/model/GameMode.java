package com.mahjong.model;

/**
 * ゲームモード。四麻・三麻・東風戦・半荘戦等の設定。
 */
public class GameMode {

    public enum PlayerCount {
        FOUR_PLAYER(4, "四人打ち"),
        THREE_PLAYER(3, "三人打ち（三麻）");

        private final int count;
        private final String label;

        PlayerCount(int count, String label) {
            this.count = count;
            this.label = label;
        }

        public int getCount() { return count; }
        public String getLabel() { return label; }
    }

    public enum RoundType {
        TONPUU("東風戦", 1),     // 東場のみ
        HANCHAN("半荘戦", 2),    // 東場+南場
        ICHIKYOKU("一局戦", 0);  // 1局のみ

        private final String label;
        private final int rounds; // 0=1局, 1=東場, 2=東南

        RoundType(String label, int rounds) {
            this.label = label;
            this.rounds = rounds;
        }

        public String getLabel() { return label; }
        public int getRounds() { return rounds; }
    }

    // ルール設定
    private PlayerCount playerCount = PlayerCount.FOUR_PLAYER;
    private RoundType roundType = RoundType.HANCHAN;
    private int startScore = 25000;
    private int targetScore = 30000; // トップ必要点 (半荘終了時)
    private int redDoraCount = 3;    // 赤ドラ枚数 (0=なし, 3=各1枚, 4=5s2枚)
    private boolean kuitan = true;   // 食いタン
    private boolean atozuke = true;  // 後付け
    private boolean doubleRon = true; // ダブロン (false=頭ハネ)
    private boolean kuiSagari = true; // 食い下がり
    private boolean ippatsu = true;  // 一発あり
    private boolean uraDora = true;  // 裏ドラあり
    private boolean kanDora = true;  // 槓ドラあり

    // 三麻専用設定
    private boolean tsumozon = true;   // ツモ損 (三麻)
    private boolean kitaDora = true;   // 北抜きドラ (三麻)

    // ゲッター/セッター
    public PlayerCount getPlayerCount() { return playerCount; }
    public void setPlayerCount(PlayerCount playerCount) { this.playerCount = playerCount; }
    public RoundType getRoundType() { return roundType; }
    public void setRoundType(RoundType roundType) { this.roundType = roundType; }
    public int getStartScore() { return startScore; }
    public void setStartScore(int startScore) { this.startScore = startScore; }
    public int getTargetScore() { return targetScore; }
    public void setTargetScore(int targetScore) { this.targetScore = targetScore; }
    public int getRedDoraCount() { return redDoraCount; }
    public void setRedDoraCount(int redDoraCount) { this.redDoraCount = redDoraCount; }
    public boolean isKuitan() { return kuitan; }
    public void setKuitan(boolean kuitan) { this.kuitan = kuitan; }
    public boolean isAtozuke() { return atozuke; }
    public void setAtozuke(boolean atozuke) { this.atozuke = atozuke; }
    public boolean isDoubleRon() { return doubleRon; }
    public void setDoubleRon(boolean doubleRon) { this.doubleRon = doubleRon; }
    public boolean isKuiSagari() { return kuiSagari; }
    public void setKuiSagari(boolean kuiSagari) { this.kuiSagari = kuiSagari; }
    public boolean isIppatsu() { return ippatsu; }
    public void setIppatsu(boolean ippatsu) { this.ippatsu = ippatsu; }
    public boolean isUraDora() { return uraDora; }
    public void setUraDora(boolean uraDora) { this.uraDora = uraDora; }
    public boolean isKanDora() { return kanDora; }
    public void setKanDora(boolean kanDora) { this.kanDora = kanDora; }
    public boolean isTsumozon() { return tsumozon; }
    public void setTsumozon(boolean tsumozon) { this.tsumozon = tsumozon; }
    public boolean isKitaDora() { return kitaDora; }
    public void setKitaDora(boolean kitaDora) { this.kitaDora = kitaDora; }

    public boolean isThreePlayer() { return playerCount == PlayerCount.THREE_PLAYER; }
    public boolean isFourPlayer() { return playerCount == PlayerCount.FOUR_PLAYER; }
}
