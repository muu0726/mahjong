package com.mahjong.engine;

import com.mahjong.model.*;

import java.util.List;

/**
 * 点数計算クラス。
 * 翻数と符から基本点を算出し、親/子の支払い額を決定する。
 */
public class ScoreCalculator {

    /**
     * 点数計算結果。
     */
    public record ScoreResult(
            int han,
            int fu,
            int basePoints,
            int totalPoints,       // アガリ者の獲得点数
            String pointsLabel,    // "30符2翻" / "満貫" etc.
            boolean isYakuman
    ) {}

    /**
     * 点数を計算する。
     *
     * @param yakuList    成立している役
     * @param hand        手牌
     * @param winTile     アガリ牌
     * @param isTsumo     ツモアガリか
     * @param isDealer    親かどうか
     * @param roundWind   場風
     * @param seatWind    自風
     * @param doraCount   ドラ枚数（ドラ+裏ドラ+赤ドラ）
     * @return 点数計算結果
     */
    public ScoreResult calculate(List<Yaku> yakuList, Hand hand, TileKind winTile,
                                  boolean isTsumo, boolean isDealer,
                                  Wind roundWind, Wind seatWind, int doraCount) {
        // 役満判定
        boolean isYakuman = yakuList.stream().anyMatch(Yaku::isYakuman);
        if (isYakuman) {
            int yakumanCount = (int) yakuList.stream().filter(Yaku::isYakuman).count();
            int basePoints = 8000 * yakumanCount;
            int total = isDealer ? basePoints * 6 : basePoints * 4;
            String label = yakumanCount > 1 ? "ダブル役満" : "役満";
            return new ScoreResult(13 * yakumanCount, 0, basePoints, total, label, true);
        }

        // 翻数集計
        int han = 0;
        boolean isConcealed = hand.isConcealed();
        for (Yaku y : yakuList) {
            int h = y.getHan();
            // 鳴き翻下がり
            if (!isConcealed && !y.isConcealedOnly()) {
                if (y == Yaku.CHANTA || y == Yaku.ITTSU || y == Yaku.SANSHOKU_DOUJUN
                        || y == Yaku.HONITSU) {
                    h = Math.max(1, h - 1);
                } else if (y == Yaku.JUNCHAN || y == Yaku.CHINITSU) {
                    h = Math.max(1, h - 1);
                }
            }
            han += h;
        }
        han += doraCount;

        // 符計算
        int fu = calculateFu(hand, winTile, isTsumo, isDealer, roundWind, seatWind, yakuList);

        // 基本点計算
        int basePoints = calculateBasePoints(han, fu);

        // 支払い額
        int total;
        if (isTsumo) {
            if (isDealer) {
                // 親ツモ: 子3人から均等
                int each = roundUp100(basePoints * 2);
                total = each * 3;
            } else {
                // 子ツモ: 親から2倍、子2人から1倍
                int fromDealer = roundUp100(basePoints * 2);
                int fromChild = roundUp100(basePoints);
                total = fromDealer + fromChild * 2;
            }
        } else {
            // ロン
            if (isDealer) {
                total = roundUp100(basePoints * 6);
            } else {
                total = roundUp100(basePoints * 4);
            }
        }

        String label = getPointsLabel(han, fu);

        return new ScoreResult(han, fu, basePoints, total, label, false);
    }

    private int calculateFu(Hand hand, TileKind winTile, boolean isTsumo,
                             boolean isDealer, Wind roundWind, Wind seatWind,
                             List<Yaku> yakuList) {
        // 七対子は固定25符
        if (yakuList.contains(Yaku.CHIITOITSU)) return 25;

        // 平和ツモは固定20符
        if (yakuList.contains(Yaku.PINFU) && isTsumo) return 20;

        // 平和ロンは固定30符
        if (yakuList.contains(Yaku.PINFU) && !isTsumo) return 30;

        int fu = 20; // 副底

        // ツモ符
        if (isTsumo) fu += 2;

        // 門前ロン
        if (hand.isConcealed() && !isTsumo) fu += 10;

        // 面子分解から内部構成の符を計算
        YakuEvaluator evaluator = new YakuEvaluator();
        List<YakuEvaluator.MentsuDecomposition> decomps = evaluator.decompose(hand.getClosedKinds());

        int maxDecompFu = 0;
        if (!decomps.isEmpty()) {
            for (YakuEvaluator.MentsuDecomposition d : decomps) {
                int decompFu = FuCalculator.calculateDecompFu(d, winTile, roundWind, seatWind, isTsumo);
                if (decompFu > maxDecompFu) {
                    maxDecompFu = decompFu;
                }
            }
        }
        fu += maxDecompFu;

        // 副露のメンツ符
        for (Meld m : hand.getMelds()) {
            fu += meldFu(m);
        }

        // 10符単位に切り上げ
        fu = ((fu + 9) / 10) * 10;

        // 最低30符
        return Math.max(30, fu);
    }

    /**
     * 副露のメンツ符。
     */
    private int meldFu(Meld meld) {
        boolean isTerminalOrHonor = meld.getKind().isTerminalOrHonor();
        return switch (meld.getType()) {
            case PON -> isTerminalOrHonor ? 4 : 2;
            case OPEN_KAN -> isTerminalOrHonor ? 16 : 8;
            case CLOSED_KAN -> isTerminalOrHonor ? 32 : 16;
            case ADDED_KAN -> isTerminalOrHonor ? 16 : 8;
            case CHI, KITA -> 0;
        };
    }

    /**
     * 基本点を計算。
     */
    private int calculateBasePoints(int han, int fu) {
        if (han >= 13) return 8000;    // 数え役満
        if (han >= 11) return 6000;    // 三倍満
        if (han >= 8) return 4000;     // 倍満
        if (han >= 6) return 3000;     // 跳満
        if (han >= 5) return 2000;     // 満貫

        // 4翻以下は符×2^(翻+2)
        int base = fu * (1 << (han + 2));
        
        // 切り上げ満貫
        if (base == 1920) return 2000;

        return Math.min(base, 2000); // 満貫キャップ
    }

    /**
     * 100点単位に切り上げ。
     */
    private int roundUp100(int points) {
        return ((points + 99) / 100) * 100;
    }

    /**
     * 点数ラベル。
     */
    private String getPointsLabel(int han, int fu) {
        if (han >= 13) return "数え役満";
        if (han >= 11) return "三倍満";
        if (han >= 8) return "倍満";
        if (han >= 6) return "跳満";
        if (han >= 5) return "満貫";
        return fu + "符" + han + "翻";
    }
}
