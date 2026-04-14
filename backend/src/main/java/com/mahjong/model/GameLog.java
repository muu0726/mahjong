package com.mahjong.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 対局ログ（牌譜）。
 * 対局全体のアクション履歴をJSON保存可能な形式で保持する。
 * 牌譜再生機能で1打ずつ再現できるようにシーケンス番号付き。
 */
public class GameLog {

    private String gameId;
    private Instant startedAt;
    private GameConfig config;
    private List<PlayerEntry> players;
    private List<RoundLog> rounds;

    public GameLog(String gameId) {
        this.gameId = gameId;
        this.startedAt = Instant.now();
        this.players = new ArrayList<>(4);
        this.rounds = new ArrayList<>();
    }

    // ── Getters / Setters ──

    public String getGameId() { return gameId; }
    public Instant getStartedAt() { return startedAt; }
    public GameConfig getConfig() { return config; }
    public void setConfig(GameConfig config) { this.config = config; }
    public List<PlayerEntry> getPlayers() { return players; }
    public List<RoundLog> getRounds() { return rounds; }

    /**
     * プレイヤー情報を追加。
     */
    public void addPlayer(Player player) {
        players.add(new PlayerEntry(player.getId(), player.getName(),
                player.getSeatWind(), player.isAi()));
    }

    /**
     * 新しい局のログを開始する。
     */
    public RoundLog startNewRoundLog(Wind wind, int number, int honba) {
        RoundLog roundLog = new RoundLog(wind, number, honba);
        rounds.add(roundLog);
        return roundLog;
    }

    /**
     * 最新局のログを返す。
     */
    public RoundLog currentRound() {
        if (rounds.isEmpty()) {
            throw new IllegalStateException("局ログがまだ開始されていません");
        }
        return rounds.get(rounds.size() - 1);
    }

    // ── 内部レコード / クラス ──

    /**
     * ゲーム設定。
     */
    public record GameConfig(
            String rules,       // "RIICHI_4P"
            int startScore,     // 25000
            int returnScore     // 30000
    ) {}

    /**
     * プレイヤーエントリ。
     */
    public record PlayerEntry(
            String id,
            String name,
            Wind seat,
            boolean isAi
    ) {}

    /**
     * 1局分のログ。
     */
    public static class RoundLog {
        private final Wind wind;
        private final int number;
        private final int honba;
        private final List<Action> actions;
        private List<TileKind> doraIndicators;
        private List<TileKind> uraDoraIndicators;
        private RoundResult result;
        private int sequenceCounter;

        public RoundLog(Wind wind, int number, int honba) {
            this.wind = wind;
            this.number = number;
            this.honba = honba;
            this.actions = new ArrayList<>();
            this.doraIndicators = new ArrayList<>();
            this.uraDoraIndicators = new ArrayList<>();
            this.sequenceCounter = 0;
        }

        /**
         * アクションを追加（自動的にシーケンス番号を付与）。
         */
        public void addAction(ActionType type, String playerId, Map<String, Object> data) {
            actions.add(new Action(sequenceCounter++, type, playerId, data));
        }

        public Wind getWind() { return wind; }
        public int getNumber() { return number; }
        public int getHonba() { return honba; }
        public List<Action> getActions() { return actions; }
        public List<TileKind> getDoraIndicators() { return doraIndicators; }
        public void setDoraIndicators(List<TileKind> dora) { this.doraIndicators = dora; }
        public List<TileKind> getUraDoraIndicators() { return uraDoraIndicators; }
        public void setUraDoraIndicators(List<TileKind> ura) { this.uraDoraIndicators = ura; }
        public RoundResult getResult() { return result; }
        public void setResult(RoundResult result) { this.result = result; }
    }

    /**
     * 1アクション。
     */
    public record Action(
            int seq,
            ActionType type,
            String playerId,
            Map<String, Object> data  // type別に異なるデータ
    ) {}

    /**
     * アクション種別。
     */
    public enum ActionType {
        DEAL,       // 配牌
        DRAW,       // ツモ
        DISCARD,    // 打牌
        CALL,       // 鳴き（チー/ポン/カン）
        RIICHI,     // リーチ宣言
        TSUMO,      // ツモアガリ
        RON,        // ロンアガリ
        DRAW_GAME   // 流局
    }

    /**
     * 局の結果。
     */
    public record RoundResult(
            String winnerId,                  // 流局時はnull
            Map<String, Integer> scoreChanges // プレイヤーID → 点数変動
    ) {}
}
