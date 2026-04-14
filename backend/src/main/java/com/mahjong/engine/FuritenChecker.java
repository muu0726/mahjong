package com.mahjong.engine;

import com.mahjong.model.*;

import java.util.List;

/**
 * フリテン判定クラス。
 * 自分の待ち牌が自分の捨て牌にある場合、ロンアガリができない。
 */
public class FuritenChecker {

    private final ShantenCalculator shantenCalc = new ShantenCalculator();

    /**
     * フリテンかどうかを判定する。
     * @param player 判定対象のプレイヤー
     * @return true = フリテン（ロン不可）
     */
    public boolean isFuriten(Player player) {
        if (player.isTemporaryFuriten() || player.isRiichiFuriten()) {
            return true;
        }

        List<TileKind> waits = getWaitingTiles(player);
        if (waits.isEmpty()) return false;

        // 待ち牌のいずれかが自分の河にあればフリテン
        for (TileKind wait : waits) {
            if (player.hasDiscarded(wait)) {
                return true;
            }
        }
        return false;
    }

    /**
     * テンパイ時の待ち牌を列挙する。
     * @param player プレイヤー
     * @return 待ち牌のリスト（テンパイでなければ空）
     */
    public List<TileKind> getWaitingTiles(Player player) {
        List<TileKind> closedKinds = player.getHand().getClosedKinds();
        int meldCount = player.getHand().getMelds().size();

        // 現在の向聴数を確認（テンパイ=0でなければ待ちなし）
        int shanten = shantenCalc.calculate(closedKinds, meldCount);
        if (shanten != 0) {
            return List.of();
        }

        // 全34種の牌を1枚ずつ加えて、アガリ(-1)になるものが待ち牌
        java.util.List<TileKind> waits = new java.util.ArrayList<>();
        for (TileKind kind : TileKind.values()) {
            java.util.List<TileKind> test = new java.util.ArrayList<>(closedKinds);
            test.add(kind);
            if (shantenCalc.calculate(test, meldCount) == -1) {
                waits.add(kind);
            }
        }
        return waits;
    }
}
