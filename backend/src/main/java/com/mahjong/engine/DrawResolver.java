package com.mahjong.engine;

import com.mahjong.model.*;
import java.util.*;

/**
 * 流局（ドローゲーム）判定エンジン。
 * 九種九牌、四風連打、四家リーチ、四槓散了、三家和、荒牌平局を判定。
 */
public class DrawResolver {

    /** 流局の種類 */
    public enum DrawType {
        KYUUSHU_KYUUHAI("九種九牌"),
        SUUFON_RENDA("四風連打"),
        SUUCHA_RIICHI("四家リーチ"),
        SUUKAISAN("四槓散了"),
        SANCHAHOU("三家和"),
        KOUHAI_HEIKYOKU("荒牌平局");

        private final String label;
        DrawType(String label) { this.label = label; }
        public String getLabel() { return label; }
    }

    /**
     * 九種九牌判定: 配牌時に1,9,字牌が9種類以上あれば流局宣言可能。
     * 第一ツモ時のみ有効。
     */
    public static boolean canDeclareKyuushuKyuuhai(Player player, boolean firstDraw) {
        if (!firstDraw) return false;
        Hand hand = player.getHand();
        if (!hand.getMelds().isEmpty()) return false;

        Set<TileKind> terminalHonorKinds = new HashSet<>();
        List<Tile> allTiles = new ArrayList<>(hand.getClosedTiles());
        if (hand.getTsumoTile() != null) allTiles.add(hand.getTsumoTile());

        for (Tile tile : allTiles) {
            TileKind kind = tile.getKind();
            if (kind.isTerminal() || kind.isHonor()) {
                terminalHonorKinds.add(kind);
            }
        }
        return terminalHonorKinds.size() >= 9;
    }

    /**
     * 四風連打判定: 第一巡目に4人全員が同じ風牌を捨てた場合に流局。
     */
    public static boolean isSuufonRenda(GameState state) {
        List<Player> players = state.getPlayers();
        if (players.size() != 4) return false;

        // 各プレイヤーの最初の捨て牌を確認
        TileKind firstDiscardKind = null;
        for (Player player : players) {
            List<Player.DiscardEntry> discards = player.getDiscards();
            if (discards.isEmpty()) return false;  // まだ捨てていない
            if (discards.size() > 1) return false; // 2巡目以降

            TileKind kind = discards.get(0).tile().getKind();
            if (!kind.isWind()) return false;

            if (firstDiscardKind == null) {
                firstDiscardKind = kind;
            } else if (firstDiscardKind != kind) {
                return false;
            }
        }
        return true;
    }

    /**
     * 四家リーチ判定: 4人全員がリーチをかけた場合に流局。
     */
    public static boolean isSuuchaRiichi(GameState state) {
        return state.getPlayers().stream().allMatch(Player::isRiichi);
    }

    /**
     * 四槓散了判定: 2人以上のプレイヤーが合計4つの槓を宣言した場合に流局。
     * 1人で4つの場合は四槓子なので流局しない。
     */
    public static boolean isSuukaisan(GameState state) {
        if (state.getKanCount() < 4) return false;

        int playersWithKan = 0;
        for (Player player : state.getPlayers()) {
            boolean hasKan = player.getHand().getMelds().stream()
                    .anyMatch(m -> m.getType().isKan());
            if (hasKan) playersWithKan++;
        }
        return playersWithKan >= 2;
    }

    /**
     * 荒牌平局（ノーテン罰符）: 山が尽きた時のテンパイ・ノーテン判定。
     * @return テンパイしているプレイヤーIDリスト
     */
    public static List<String> getTenpaiPlayers(GameState state, ShantenCalculator calculator) {
        List<String> tenpaiPlayers = new ArrayList<>();
        for (Player player : state.getPlayers()) {
            int shanten = calculator.calculate(player.getHand().getClosedKinds(), player.getHand().getMelds().size());
            if (shanten <= 0) {
                tenpaiPlayers.add(player.getId());
            }
        }
        return tenpaiPlayers;
    }

    /**
     * ノーテン罰符を計算して適用する。
     * テンパイ者とノーテン者の間で3000点を分け合う。
     */
    public static Map<String, Integer> calculateNotenPenalty(List<Player> players, List<String> tenpaiPlayerIds) {
        Map<String, Integer> payments = new HashMap<>();
        int tenpaiCount = tenpaiPlayerIds.size();
        int notenCount = players.size() - tenpaiCount;

        if (tenpaiCount == 0 || tenpaiCount == players.size()) {
            // 全員テンパイ or 全員ノーテン → 罰符なし
            return payments;
        }

        int totalPenalty = 3000;
        int payPerNoten = totalPenalty / notenCount;
        int receivePerTenpai = totalPenalty / tenpaiCount;

        for (Player player : players) {
            if (tenpaiPlayerIds.contains(player.getId())) {
                payments.put(player.getId(), receivePerTenpai);
            } else {
                payments.put(player.getId(), -payPerNoten);
            }
        }
        return payments;
    }

    /**
     * 連荘判定: 親がテンパイ or 和了した場合は連荘。
     */
    public static boolean shouldRenchan(GameState state, String winnerId, List<String> tenpaiPlayerIds) {
        Player dealer = state.getDealer();
        if (dealer == null) return false;

        // 親が和了した場合
        if (winnerId != null && winnerId.equals(dealer.getId())) {
            return true;
        }

        // 流局時に親がテンパイの場合
        if (winnerId == null && tenpaiPlayerIds.contains(dealer.getId())) {
            return true;
        }

        return false;
    }
}
