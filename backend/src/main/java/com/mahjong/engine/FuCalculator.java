package com.mahjong.engine;

import com.mahjong.model.TileKind;
import com.mahjong.model.Wind;
import java.util.List;

/**
 * 符(Fu)計算の詳細ロジック。
 * 面子構成・待ちの形・ツモ/ロンに応じた符を正確に計算する。
 */
public class FuCalculator {

    /**
     * 特定の面子分解（MentsuDecomposition）に対する符を計算する。
     * 鳴き等のロン/ツモによる明刻・暗刻の違いや待ちの形（カンチャン等）を考慮し、
     * 最も高い符となる解釈を採用する。
     */
    public static int calculateDecompFu(YakuEvaluator.MentsuDecomposition d, TileKind winTile, Wind roundWind, Wind seatWind, boolean isTsumo) {
        int maxFu = 0;

        // 雀頭の符
        int jantaiBaseFu = 0;
        if (d.jantai() == seatWind.toTileKind()) jantaiBaseFu += 2;
        if (d.jantai() == roundWind.toTileKind()) jantaiBaseFu += 2;
        if (d.jantai().isDragon()) jantaiBaseFu += 2;

        // 1. 和了牌が雀頭を完成させた場合（単騎待ち）
        if (d.jantai() == winTile) {
            int fu = jantaiBaseFu + 2; // 単騎待ちは＋2符
            fu += sumMentsuFu(d.mentsuList(), null, isTsumo);
            maxFu = Math.max(maxFu, fu);
        }

        // 2. 和了牌が面子を完成させた場合
        for (int i = 0; i < d.mentsuList().size(); i++) {
            YakuEvaluator.Mentsu m = d.mentsuList().get(i);
            
            if (m.type() == YakuEvaluator.MentsuType.KOUTSU && m.startKind() == winTile) {
                // シャンポン待ち
                int fu = jantaiBaseFu; // シャンポン自体は0符
                fu += sumMentsuFu(d.mentsuList(), m, isTsumo);
                maxFu = Math.max(maxFu, fu);
            }
            
            if (m.type() == YakuEvaluator.MentsuType.SHUNTSU && m.startKind().getType() == winTile.getType()) {
                int s = m.startKind().getNumber();
                int w = winTile.getNumber();
                
                if (w >= s && w <= s + 2) {
                    int fu = jantaiBaseFu;
                    if (w == s + 1) {
                        fu += 2; // カンチャン待ち
                    } else if (w == s && s == 7) {
                        fu += 2; // ペンチャン待ち (789の7)
                    } else if (w == s + 2 && s == 1) {
                        fu += 2; // ペンチャン待ち (123の3)
                    } else {
                        fu += 0; // 両面待ち
                    }
                    fu += sumMentsuFu(d.mentsuList(), m, isTsumo);
                    maxFu = Math.max(maxFu, fu);
                }
            }
        }
        
        return maxFu;
    }

    private static int sumMentsuFu(List<YakuEvaluator.Mentsu> mentsuList, YakuEvaluator.Mentsu completedMentsu, boolean isTsumo) {
        int fu = 0;
        for (YakuEvaluator.Mentsu m : mentsuList) {
            if (m.type() == YakuEvaluator.MentsuType.KOUTSU) {
                boolean isTerminalOrHonor = m.startKind().isTerminalOrHonor();
                // 和了牌がこの刻子を完成させ、かつロン和了の場合、この刻子は「明刻」として扱う（点数半減）
                boolean isMinkou = (m == completedMentsu && !isTsumo);
                if (isMinkou) {
                    fu += isTerminalOrHonor ? 4 : 2;
                } else {
                    fu += isTerminalOrHonor ? 8 : 4;
                }
            }
        }
        return fu;
    }
}
