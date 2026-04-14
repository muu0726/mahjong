package com.mahjong.engine;

import com.mahjong.model.TileKind;
import com.mahjong.model.TileType;

import java.util.*;

/**
 * 向聴数（シャンテン数）を計算するクラス。
 * テンパイ = 0, アガリ = -1。
 *
 * 通常形（4メンツ1雀頭）、七対子、国士無双の3パターンを計算し、最小値を返す。
 */
public class ShantenCalculator {

    /**
     * 門前の牌種リストから向聴数を計算する。
     * @param kinds 門前の牌種リスト（副露を除く）
     * @param meldCount 既にある副露の数（0〜4）
     * @return 向聴数（-1 = アガリ, 0 = テンパイ, 1以上 = イーシャンテン以上）
     */
    public int calculate(List<TileKind> kinds, int meldCount) {
        int[] counts = toCountArray(kinds);

        int normal = calculateNormal(counts, meldCount);
        int result = normal;

        // 七対子・国士は門前のみ（副露なし）
        if (meldCount == 0) {
            result = Math.min(result, calculateChiitoitsu(counts));
            result = Math.min(result, calculateKokushi(counts));
        }

        return result;
    }

    /**
     * 通常形（4メンツ1雀頭）の向聴数。
     * 向聴数 = (4 - meldCount) * 2 - 2 * mentsu - taatsu - jantai
     */
    private int calculateNormal(int[] counts, int meldCount) {
        int targetMentsu = 4 - meldCount;
        int bestShanten = 8; // 最悪値

        // 雀頭候補を試す
        for (int i = 0; i < 34; i++) {
            if (counts[i] >= 2) {
                counts[i] -= 2;
                int mentsu = 0;
                int taatsu = 0;
                int[] work = counts.clone();
                extractMentsu(work, targetMentsu, 0, 0, new int[]{0, 0});
                mentsu = new int[]{0, 0}[0]; // reset needed
                // 再計算: メンツ+ターツを貪欲に抽出
                int[] result = greedyExtract(counts.clone(), targetMentsu);
                int s = (targetMentsu - result[0]) * 2 - result[1] - 1;
                bestShanten = Math.min(bestShanten, s);
                counts[i] += 2;
            }
        }

        // 雀頭なしのケース
        int[] result = greedyExtract(counts.clone(), targetMentsu);
        int s = (targetMentsu - result[0]) * 2 - result[1];
        bestShanten = Math.min(bestShanten, s);

        return bestShanten;
    }

    /**
     * 貪欲法でメンツとターツを抽出。
     * @return [mentsuCount, taatsuCount]
     */
    private int[] greedyExtract(int[] counts, int targetMentsu) {
        int mentsu = 0;
        int taatsu = 0;

        // 刻子を抽出
        for (int i = 0; i < 34; i++) {
            if (counts[i] >= 3 && mentsu < targetMentsu) {
                counts[i] -= 3;
                mentsu++;
            }
        }

        // 順子を抽出（数牌のみ）
        for (int type = 0; type < 3; type++) {
            int base = type * 9;
            for (int n = 0; n < 7; n++) {
                while (counts[base + n] > 0 && counts[base + n + 1] > 0
                        && counts[base + n + 2] > 0 && mentsu < targetMentsu) {
                    counts[base + n]--;
                    counts[base + n + 1]--;
                    counts[base + n + 2]--;
                    mentsu++;
                }
            }
        }

        // ターツ（対子・塔子）を抽出
        // 対子
        for (int i = 0; i < 34; i++) {
            if (counts[i] >= 2 && mentsu + taatsu < targetMentsu) {
                counts[i] -= 2;
                taatsu++;
            }
        }
        // 両面・辺張
        for (int type = 0; type < 3; type++) {
            int base = type * 9;
            for (int n = 0; n < 8; n++) {
                if (counts[base + n] > 0 && counts[base + n + 1] > 0
                        && mentsu + taatsu < targetMentsu) {
                    counts[base + n]--;
                    counts[base + n + 1]--;
                    taatsu++;
                }
            }
        }
        // 嵌張
        for (int type = 0; type < 3; type++) {
            int base = type * 9;
            for (int n = 0; n < 7; n++) {
                if (counts[base + n] > 0 && counts[base + n + 2] > 0
                        && mentsu + taatsu < targetMentsu) {
                    counts[base + n]--;
                    counts[base + n + 2]--;
                    taatsu++;
                }
            }
        }

        return new int[]{mentsu, taatsu};
    }

    // extractMentsu は greedyExtract に統合されたため未使用
    private void extractMentsu(int[] counts, int target, int m, int t, int[] best) {
        // placeholder
    }

    /**
     * 七対子の向聴数。
     * 向聴数 = 6 - 対子数
     */
    private int calculateChiitoitsu(int[] counts) {
        int pairs = 0;
        for (int i = 0; i < 34; i++) {
            if (counts[i] >= 2) pairs++;
        }
        return 6 - pairs;
    }

    /**
     * 国士無双の向聴数。
     * 向聴数 = 13 - 么九牌の種類数 - (么九牌に対子があれば1)
     */
    private int calculateKokushi(int[] counts) {
        // 么九牌のインデックス: 0,8, 9,17, 18,26, 27,28,29,30,31,32,33
        int[] terminalHonorIndices = {0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33};
        int types = 0;
        boolean hasPair = false;
        for (int idx : terminalHonorIndices) {
            if (counts[idx] >= 1) types++;
            if (counts[idx] >= 2) hasPair = true;
        }
        return 13 - types - (hasPair ? 1 : 0);
    }

    /**
     * TileKindのリストを34種のカウント配列に変換。
     * インデックス: MAN 0-8, PIN 9-17, SOU 18-26, JIHAI 27-33
     */
    static int[] toCountArray(List<TileKind> kinds) {
        int[] counts = new int[34];
        for (TileKind k : kinds) {
            counts[kindToIndex(k)]++;
        }
        return counts;
    }

    /**
     * TileKind をカウント配列のインデックスに変換。
     */
    static int kindToIndex(TileKind kind) {
        return switch (kind.getType()) {
            case MAN -> kind.getNumber() - 1;
            case PIN -> 9 + kind.getNumber() - 1;
            case SOU -> 18 + kind.getNumber() - 1;
            case JIHAI -> 27 + kind.getNumber() - 1;
        };
    }

    /**
     * カウント配列のインデックスを TileKind に変換。
     */
    static TileKind indexToKind(int index) {
        for (TileKind k : TileKind.values()) {
            if (kindToIndex(k) == index) return k;
        }
        throw new IllegalArgumentException("Invalid index: " + index);
    }
}
