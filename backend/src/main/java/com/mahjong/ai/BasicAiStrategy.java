package com.mahjong.ai;

import com.mahjong.model.*;
import com.mahjong.engine.ShantenCalculator;

import java.util.*;

/**
 * 初級〜中級レベルのAI打牌戦略。
 * シャンテン数に基づく効率的な打牌と役牌の優先を行う。
 */
public class BasicAiStrategy {

    private final ShantenCalculator shantenCalc = new ShantenCalculator();

    /**
     * ツモ後にどの牌を打牌するか決定する。
     * @param player AIプレイヤー
     * @param gameState ゲーム状態
     * @return 打牌する牌
     */
    public Tile chooseTileToDiscard(Player player, GameState gameState) {
        Hand hand = player.getHand();
        List<Tile> candidates = new ArrayList<>(hand.getClosed());
        if (hand.getTsumo() != null) {
            candidates.add(hand.getTsumo());
        }

        int meldCount = hand.getMelds().size();
        int currentShanten = shantenCalc.calculate(
                candidates.stream().map(Tile::getKind).toList(), meldCount);

        // 各牌を捨てた場合のシャンテン数を計算し、最善を選ぶ
        Tile bestDiscard = null;
        int bestShanten = Integer.MAX_VALUE;
        double bestScore = Double.MAX_VALUE;

        for (Tile candidate : candidates) {
            List<TileKind> remaining = new ArrayList<>();
            boolean removed = false;
            for (Tile t : candidates) {
                if (!removed && t.equals(candidate)) {
                    removed = true;
                    continue;
                }
                remaining.add(t.getKind());
            }

            int shanten = shantenCalc.calculate(remaining, meldCount);
            double score = evaluateDiscard(candidate, remaining, gameState, player);

            // シャンテン数が小さい方が良い、同じなら評価スコアが小さい方が良い
            if (shanten < bestShanten || (shanten == bestShanten && score < bestScore)) {
                bestShanten = shanten;
                bestScore = score;
                bestDiscard = candidate;
            }
        }

        return bestDiscard != null ? bestDiscard : candidates.get(candidates.size() - 1);
    }

    /**
     * 打牌候補の評価スコア（低いほど打牌に適する）。
     */
    private double evaluateDiscard(Tile tile, List<TileKind> remaining,
                                    GameState gameState, Player player) {
        double score = 0;
        TileKind kind = tile.getKind();

        // 字牌で役牌になりうるものは残す（スコアを高くして打牌を避ける）
        if (kind == TileKind.HAKU || kind == TileKind.HATSU || kind == TileKind.CHUN) {
            long count = remaining.stream().filter(k -> k == kind).count();
            if (count >= 2) score -= 100; // 既に2枚あるなら役牌トイツ → 残す
            else score += 5; // 1枚なら打ちやすい
        }

        // 場風・自風の役牌
        if (kind == gameState.getRoundWind().toTileKind()
                || kind == player.getSeatWind().toTileKind()) {
            long count = remaining.stream().filter(k -> k == kind).count();
            if (count >= 2) score -= 80;
            else score += 3;
        }

        // 孤立牌（周辺に関連牌が少ない）は打ちやすい
        if (kind.isNumeric()) {
            int number = kind.getNumber();
            // 端牌（1,9）は受け入れが少ないので打ちやすい
            if (number == 1 || number == 9) score += 2;
            // 中央の牌は残す
            if (number >= 3 && number <= 7) score -= 3;
        }

        // 字牌の孤立牌は打ちやすい
        if (kind.isJihai() && kind != TileKind.HAKU && kind != TileKind.HATSU
                && kind != TileKind.CHUN
                && kind != gameState.getRoundWind().toTileKind()
                && kind != player.getSeatWind().toTileKind()) {
            score += 10;
        }

        // 赤ドラは残す
        if (tile.isRedDora()) {
            score -= 50;
        }

        return score;
    }

    /**
     * リーチするかどうかの判定。
     * テンパイ状態で門前ならリーチする。
     */
    public boolean shouldDeclareRiichi(Player player, GameState gameState) {
        if (!player.getHand().isConcealed()) return false;
        if (player.isRiichi()) return false;
        if (player.getScore() < 1000) return false;

        List<TileKind> closedKinds = player.getHand().getClosedKinds();
        int shanten = shantenCalc.calculate(closedKinds, player.getHand().getMelds().size());
        return shanten == 0;
    }

    /**
     * ポン・チーするかどうかの判定（簡易版）。
     * 基本的には役牌のポンのみ行う。
     */
    public boolean shouldPon(Player player, TileKind discardedKind, GameState gameState) {
        // 役牌のポンは積極的に行う
        if (discardedKind.isDragon()) return true;
        if (discardedKind == gameState.getRoundWind().toTileKind()) return true;
        if (discardedKind == player.getSeatWind().toTileKind()) return true;

        return false;
    }

    /**
     * ツモアガリするかどうか（常にtrue）。
     */
    public boolean shouldTsumo() {
        return true;
    }

    /**
     * ロンアガリするかどうか（常にtrue）。
     */
    public boolean shouldRon() {
        return true;
    }
}
