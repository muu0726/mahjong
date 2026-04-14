package com.mahjong.engine;

import com.mahjong.model.*;

import java.util.*;

/**
 * 役判定クラス。
 * アガリ形の手牌から成立している役のリストを返す。
 */
public class YakuEvaluator {

    /**
     * アガリ形の手牌から成立している役のリストを返す。
     *
     * @param hand     手牌
     * @param winTile  アガリ牌
     * @param isTsumo  ツモアガリかどうか
     * @param roundWind 場風
     * @param seatWind  自風
     * @param context  追加コンテキスト（リーチ・一発・海底・嶺上 etc.）
     * @return 成立している役のリスト
     */
    public List<Yaku> evaluate(Hand hand, TileKind winTile, boolean isTsumo,
                                Wind roundWind, Wind seatWind, WinContext context) {
        List<Yaku> yakuList = new ArrayList<>();
        List<TileKind> closedKinds = hand.getClosedKinds();
        boolean isConcealed = hand.isConcealed();

        // メンツ分解を取得
        List<MentsuDecomposition> decompositions = decompose(closedKinds);

        // ── 役満判定（先に判定、役満があれば通常役は無視） ──
        List<Yaku> yakumanList = evaluateYakuman(hand, closedKinds, winTile,
                isTsumo, isConcealed, context);
        if (!yakumanList.isEmpty()) {
            return yakumanList;
        }

        // ── 特殊形 ──
        // 七対子
        if (isChiitoitsu(closedKinds)) {
            yakuList.add(Yaku.CHIITOITSU);
        }

        // ── メンツ分解による判定 ──
        if (!decompositions.isEmpty()) {
            MentsuDecomposition best = decompositions.get(0);

            // 平和
            if (isConcealed && isPinfu(best, winTile, roundWind, seatWind)) {
                yakuList.add(Yaku.PINFU);
            }

            // 断么九
            if (isTanyao(closedKinds, hand.getMelds())) {
                yakuList.add(Yaku.TANYAO);
            }

            // 一盃口
            if (isConcealed && isIipeiko(best)) {
                yakuList.add(Yaku.IIPEIKO);
            }

            // 二盃口
            if (isConcealed && isRyanpeiko(best)) {
                yakuList.remove(Yaku.IIPEIKO); // 二盃口は一盃口を含む
                yakuList.add(Yaku.RYANPEIKO);
            }

            // 役牌
            evaluateYakuhai(yakuList, best, hand.getMelds(), roundWind, seatWind);

            // 対々和
            if (isToitoi(best, hand.getMelds())) {
                yakuList.add(Yaku.TOITOI);
            }

            // 三暗刻
            if (isSanankou(best, hand.getMelds(), isTsumo)) {
                yakuList.add(Yaku.SANANKOU);
            }

            // 混全帯么九
            if (isChanta(best, hand.getMelds())) {
                yakuList.add(Yaku.CHANTA);
            }

            // 純全帯么九
            if (isJunchan(best, hand.getMelds())) {
                yakuList.remove(Yaku.CHANTA);
                yakuList.add(Yaku.JUNCHAN);
            }

            // 一気通貫
            if (isIttsu(best, hand.getMelds())) {
                yakuList.add(Yaku.ITTSU);
            }

            // 三色同順
            if (isSanshokuDoujun(best, hand.getMelds())) {
                yakuList.add(Yaku.SANSHOKU_DOUJUN);
            }

            // 三色同刻
            if (isSanshokuDoukou(best, hand.getMelds())) {
                yakuList.add(Yaku.SANSHOKU_DOUKOU);
            }

            // 混老頭
            if (isHonroutou(closedKinds, hand.getMelds())) {
                yakuList.add(Yaku.HONROUTOU);
            }

            // 小三元
            if (isShousangen(best, hand.getMelds())) {
                yakuList.add(Yaku.SHOUSANGEN);
            }

            // 三槓子
            if (isSankantsu(hand.getMelds())) {
                yakuList.add(Yaku.SANKANTSU);
            }
        }

        // ── 染め系 ──
        if (isHonitsu(closedKinds, hand.getMelds())) {
            yakuList.add(Yaku.HONITSU);
        }
        if (isChinitsu(closedKinds, hand.getMelds())) {
            yakuList.remove(Yaku.HONITSU);
            yakuList.add(Yaku.CHINITSU);
        }

        // ── 状況役 ──
        if (isConcealed && isTsumo) {
            yakuList.add(Yaku.MENZEN_TSUMO);
        }
        if (context.isRiichi()) {
            yakuList.add(Yaku.RIICHI);
        }
        if (context.isDoubleRiichi()) {
            yakuList.remove(Yaku.RIICHI);
            yakuList.add(Yaku.DOUBLE_RIICHI);
        }
        if (context.isIppatsu()) {
            yakuList.add(Yaku.IPPATSU);
        }
        if (context.isRinshan()) {
            yakuList.add(Yaku.RINSHAN);
        }
        if (context.isChankan()) {
            yakuList.add(Yaku.CHANKAN);
        }
        if (context.isHaitei() && isTsumo) {
            yakuList.add(Yaku.HAITEI);
        }
        if (context.isHoutei() && !isTsumo) {
            yakuList.add(Yaku.HOUTEI);
        }

        return yakuList;
    }

    // ── 役満判定 ──

    private List<Yaku> evaluateYakuman(Hand hand, List<TileKind> closedKinds,
                                        TileKind winTile, boolean isTsumo,
                                        boolean isConcealed, WinContext context) {
        List<Yaku> yakuman = new ArrayList<>();

        // 国士無双
        if (isConcealed && isKokushi(closedKinds)) {
            yakuman.add(Yaku.KOKUSHI);
        }

        // 四暗刻 (門前 + ツモ + 4刻子全て暗刻)
        if (isConcealed && isTsumo) {
            List<MentsuDecomposition> decomps = decompose(closedKinds);
            for (MentsuDecomposition d : decomps) {
                long koutsuCount = d.mentsuList.stream()
                        .filter(m -> m.type == MentsuType.KOUTSU)
                        .count();
                if (koutsuCount == 4) {
                    yakuman.add(Yaku.SUUANKOU);
                    break;
                }
            }
        }

        // 大三元
        if (isDaisangen(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.DAISANGEN);
        }

        // 字一色
        if (isTsuuiisou(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.TSUUIISOU);
        }

        // 清老頭
        if (isChinroutou(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.CHINROUTOU);
        }

        // 緑一色
        if (isRyuuiisou(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.RYUUIISOU);
        }

        // 四槓子
        if (isSuukantsu(hand.getMelds())) {
            yakuman.add(Yaku.SUUKANTSU);
        }

        // 小四喜 / 大四喜
        if (isDaisuushii(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.DAISUUSHII);
        } else if (isShousuushii(closedKinds, hand.getMelds())) {
            yakuman.add(Yaku.SHOUSUUSHII);
        }

        // 九蓮宝燈
        if (isConcealed && isChuuren(closedKinds)) {
            yakuman.add(Yaku.CHUUREN);
        }

        // 天和 / 地和
        if (context.isTenhou()) yakuman.add(Yaku.TENHOU);
        if (context.isChiihou()) yakuman.add(Yaku.CHIIHOU);

        return yakuman;
    }

    // ── メンツ分解 ──

    /**
     * 門前牌をメンツ(刻子/順子)と雀頭に分解する。
     * 複数の分解候補を返す。
     */
    List<MentsuDecomposition> decompose(List<TileKind> kinds) {
        int[] counts = ShantenCalculator.toCountArray(kinds);
        List<MentsuDecomposition> results = new ArrayList<>();

        // 雀頭候補を試す
        for (int i = 0; i < 34; i++) {
            if (counts[i] >= 2) {
                counts[i] -= 2;
                TileKind jantai = ShantenCalculator.indexToKind(i);
                List<Mentsu> mentsuList = new ArrayList<>();
                if (tryExtractAll(counts, 0, mentsuList)) {
                    results.add(new MentsuDecomposition(jantai, new ArrayList<>(mentsuList)));
                }
                counts[i] += 2;
            }
        }

        return results;
    }

    /**
     * 再帰的に全てのメンツを抽出する。
     */
    private boolean tryExtractAll(int[] counts, int startIdx, List<Mentsu> result) {
        // 全て0なら成功
        boolean allZero = true;
        for (int i = startIdx; i < 34; i++) {
            if (counts[i] > 0) {
                allZero = false;
                startIdx = i;
                break;
            }
        }
        if (allZero) return true;

        int i = startIdx;

        // 刻子を試す
        if (counts[i] >= 3) {
            counts[i] -= 3;
            result.add(new Mentsu(MentsuType.KOUTSU, ShantenCalculator.indexToKind(i)));
            if (tryExtractAll(counts, i, result)) return true;
            result.remove(result.size() - 1);
            counts[i] += 3;
        }

        // 順子を試す（数牌のみ、i が数牌範囲内で +1, +2 も同スート内）
        if (i < 27) { // 数牌のみ
            int posInSuit = i % 9;
            if (posInSuit <= 6 && counts[i] >= 1 && counts[i + 1] >= 1 && counts[i + 2] >= 1) {
                counts[i]--;
                counts[i + 1]--;
                counts[i + 2]--;
                result.add(new Mentsu(MentsuType.SHUNTSU, ShantenCalculator.indexToKind(i)));
                if (tryExtractAll(counts, i, result)) return true;
                result.remove(result.size() - 1);
                counts[i]++;
                counts[i + 1]++;
                counts[i + 2]++;
            }
        }

        return false;
    }

    // ── 個別役判定メソッド ──

    private boolean isPinfu(MentsuDecomposition d, TileKind winTile,
                            Wind roundWind, Wind seatWind) {
        // 全メンツが順子 + 雀頭が役牌でない + 両面待ち
        if (d.mentsuList.stream().anyMatch(m -> m.type != MentsuType.SHUNTSU)) return false;
        if (d.jantai.isDragon()) return false;
        if (d.jantai == roundWind.toTileKind()) return false;
        if (d.jantai == seatWind.toTileKind()) return false;
        // 両面待ちの判定
        boolean hasRyanmenWait = false;
        for (Mentsu m : d.mentsuList) {
            if (m.type == MentsuType.SHUNTSU && m.startKind.getType() == winTile.getType()) {
                int startNum = m.startKind.getNumber();
                int winNum = winTile.getNumber();
                if (winNum == startNum && startNum < 7) {
                    hasRyanmenWait = true;
                } else if (winNum == startNum + 2 && startNum > 1) {
                    hasRyanmenWait = true;
                }
            }
        }
        return hasRyanmenWait;
    }

    private boolean isTanyao(List<TileKind> closedKinds, List<Meld> melds) {
        for (TileKind k : closedKinds) {
            if (k.isTerminalOrHonor()) return false;
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (t.getKind().isTerminalOrHonor()) return false;
            }
        }
        return true;
    }

    private boolean isIipeiko(MentsuDecomposition d) {
        Map<TileKind, Integer> shuntsuCount = new HashMap<>();
        for (Mentsu m : d.mentsuList) {
            if (m.type == MentsuType.SHUNTSU) {
                shuntsuCount.merge(m.startKind, 1, Integer::sum);
            }
        }
        return shuntsuCount.values().stream().anyMatch(c -> c >= 2);
    }

    private boolean isRyanpeiko(MentsuDecomposition d) {
        Map<TileKind, Integer> shuntsuCount = new HashMap<>();
        for (Mentsu m : d.mentsuList) {
            if (m.type == MentsuType.SHUNTSU) {
                shuntsuCount.merge(m.startKind, 1, Integer::sum);
            }
        }
        long pairs = shuntsuCount.values().stream().filter(c -> c >= 2).count();
        return pairs >= 2;
    }

    private void evaluateYakuhai(List<Yaku> yakuList, MentsuDecomposition d,
                                  List<Meld> melds, Wind roundWind, Wind seatWind) {
        List<TileKind> koutsuKinds = new ArrayList<>();
        for (Mentsu m : d.mentsuList) {
            if (m.type == MentsuType.KOUTSU) koutsuKinds.add(m.startKind);
        }
        for (Meld m : melds) {
            if (m.getType() == MeldType.PON || m.getType().isKan()) {
                koutsuKinds.add(m.getKind());
            }
        }

        for (TileKind k : koutsuKinds) {
            if (k == TileKind.HAKU) yakuList.add(Yaku.YAKUHAI_HAKU);
            if (k == TileKind.HATSU) yakuList.add(Yaku.YAKUHAI_HATSU);
            if (k == TileKind.CHUN) yakuList.add(Yaku.YAKUHAI_CHUN);
            if (k == roundWind.toTileKind()) yakuList.add(Yaku.YAKUHAI_BAKAZE);
            if (k == seatWind.toTileKind()) yakuList.add(Yaku.YAKUHAI_JIKAZE);
        }
    }

    private boolean isToitoi(MentsuDecomposition d, List<Meld> melds) {
        boolean allKoutsu = d.mentsuList.stream()
                .allMatch(m -> m.type == MentsuType.KOUTSU);
        boolean meldsOk = melds.stream()
                .allMatch(m -> m.getType() == MeldType.PON || m.getType().isKan());
        return allKoutsu && meldsOk;
    }

    private boolean isSanankou(MentsuDecomposition d, List<Meld> melds, boolean isTsumo) {
        long ankouCount = d.mentsuList.stream()
                .filter(m -> m.type == MentsuType.KOUTSU)
                .count();
        long closedKanCount = melds.stream()
                .filter(m -> m.getType() == MeldType.CLOSED_KAN)
                .count();
        return (ankouCount + closedKanCount) >= 3;
    }

    private boolean isChanta(MentsuDecomposition d, List<Meld> melds) {
        // 全メンツ+雀頭に么九牌を含む
        if (!d.jantai.isTerminalOrHonor()) return false;
        for (Mentsu m : d.mentsuList) {
            if (!mentsuContainsTerminalOrHonor(m)) return false;
        }
        for (Meld m : melds) {
            if (m.getTiles().stream().noneMatch(t -> t.getKind().isTerminalOrHonor())) return false;
        }
        return true;
    }

    private boolean isJunchan(MentsuDecomposition d, List<Meld> melds) {
        // 全メンツ+雀頭に老頭牌（数牌の1,9）を含む、字牌を含まない
        if (!d.jantai.isTerminal()) return false;
        for (Mentsu m : d.mentsuList) {
            if (!mentsuContainsTerminal(m)) return false;
        }
        for (Meld m : melds) {
            if (m.getTiles().stream().noneMatch(t -> t.getKind().isTerminal())) return false;
        }
        return true;
    }

    private boolean isIttsu(MentsuDecomposition d, List<Meld> melds) {
        // 同一スートで123, 456, 789の順子
        for (TileType type : new TileType[]{TileType.MAN, TileType.PIN, TileType.SOU}) {
            Set<Integer> startNumbers = new HashSet<>();
            for (Mentsu m : d.mentsuList) {
                if (m.type == MentsuType.SHUNTSU && m.startKind.getType() == type) {
                    startNumbers.add(m.startKind.getNumber());
                }
            }
            for (Meld m : melds) {
                if (m.getType() == MeldType.CHI) {
                    TileKind lowest = m.getTiles().stream()
                            .min(Comparator.comparingInt(t -> t.getKind().getNumber()))
                            .map(Tile::getKind).orElse(null);
                    if (lowest != null && lowest.getType() == type) {
                        startNumbers.add(lowest.getNumber());
                    }
                }
            }
            if (startNumbers.contains(1) && startNumbers.contains(4) && startNumbers.contains(7)) {
                return true;
            }
        }
        return false;
    }

    private boolean isSanshokuDoujun(MentsuDecomposition d, List<Meld> melds) {
        // 3色で同じ数字から始まる順子
        for (int start = 1; start <= 7; start++) {
            Set<TileType> types = new HashSet<>();
            for (Mentsu m : d.mentsuList) {
                if (m.type == MentsuType.SHUNTSU && m.startKind.getNumber() == start) {
                    types.add(m.startKind.getType());
                }
            }
            for (Meld m : melds) {
                if (m.getType() == MeldType.CHI) {
                    TileKind lowest = m.getTiles().stream()
                            .min(Comparator.comparingInt(t -> t.getKind().getNumber()))
                            .map(Tile::getKind).orElse(null);
                    if (lowest != null && lowest.getNumber() == start) {
                        types.add(lowest.getType());
                    }
                }
            }
            if (types.size() >= 3) return true;
        }
        return false;
    }

    private boolean isSanshokuDoukou(MentsuDecomposition d, List<Meld> melds) {
        for (int num = 1; num <= 9; num++) {
            Set<TileType> types = new HashSet<>();
            for (Mentsu m : d.mentsuList) {
                if (m.type == MentsuType.KOUTSU && m.startKind.isNumeric()
                        && m.startKind.getNumber() == num) {
                    types.add(m.startKind.getType());
                }
            }
            for (Meld m : melds) {
                if ((m.getType() == MeldType.PON || m.getType().isKan())
                        && m.getKind().isNumeric() && m.getKind().getNumber() == num) {
                    types.add(m.getKind().getType());
                }
            }
            if (types.size() >= 3) return true;
        }
        return false;
    }

    private boolean isHonroutou(List<TileKind> closedKinds, List<Meld> melds) {
        for (TileKind k : closedKinds) {
            if (!k.isTerminalOrHonor()) return false;
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (!t.getKind().isTerminalOrHonor()) return false;
            }
        }
        return true;
    }

    private boolean isShousangen(MentsuDecomposition d, List<Meld> melds) {
        List<TileKind> dragons = List.of(TileKind.HAKU, TileKind.HATSU, TileKind.CHUN);
        int dragonKoutsu = 0;
        boolean dragonJantai = dragons.contains(d.jantai);

        for (Mentsu m : d.mentsuList) {
            if (m.type == MentsuType.KOUTSU && dragons.contains(m.startKind)) dragonKoutsu++;
        }
        for (Meld m : melds) {
            if ((m.getType() == MeldType.PON || m.getType().isKan())
                    && dragons.contains(m.getKind())) dragonKoutsu++;
        }
        return dragonKoutsu == 2 && dragonJantai;
    }

    private boolean isSankantsu(List<Meld> melds) {
        return melds.stream().filter(m -> m.getType().isKan()).count() >= 3;
    }

    private boolean isHonitsu(List<TileKind> closedKinds, List<Meld> melds) {
        Set<TileType> numericTypes = new HashSet<>();
        boolean hasJihai = false;
        for (TileKind k : closedKinds) {
            if (k.isJihai()) hasJihai = true;
            else numericTypes.add(k.getType());
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (t.getKind().isJihai()) hasJihai = true;
                else numericTypes.add(t.getType());
            }
        }
        return numericTypes.size() == 1 && hasJihai;
    }

    private boolean isChinitsu(List<TileKind> closedKinds, List<Meld> melds) {
        Set<TileType> types = new HashSet<>();
        for (TileKind k : closedKinds) {
            if (k.isJihai()) return false;
            types.add(k.getType());
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (t.getKind().isJihai()) return false;
                types.add(t.getType());
            }
        }
        return types.size() == 1;
    }

    private boolean isChiitoitsu(List<TileKind> closedKinds) {
        if (closedKinds.size() != 14) return false;
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        int pairs = 0;
        for (int c : counts) {
            if (c == 2) pairs++;
            else if (c != 0) return false;
        }
        return pairs == 7;
    }

    // ── 役満個別判定 ──

    private boolean isKokushi(List<TileKind> closedKinds) {
        if (closedKinds.size() != 14) return false;
        TileKind[] required = {
                TileKind.MAN_1, TileKind.MAN_9, TileKind.PIN_1, TileKind.PIN_9,
                TileKind.SOU_1, TileKind.SOU_9, TileKind.TON, TileKind.NAN,
                TileKind.SHA, TileKind.PEI, TileKind.HAKU, TileKind.HATSU, TileKind.CHUN
        };
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        boolean hasPair = false;
        for (TileKind k : required) {
            int idx = ShantenCalculator.kindToIndex(k);
            if (counts[idx] == 0) return false;
            if (counts[idx] == 2) hasPair = true;
        }
        return hasPair;
    }

    private boolean isDaisangen(List<TileKind> closedKinds, List<Meld> melds) {
        List<TileKind> dragons = List.of(TileKind.HAKU, TileKind.HATSU, TileKind.CHUN);
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        int dragonSets = 0;
        for (TileKind d : dragons) {
            int idx = ShantenCalculator.kindToIndex(d);
            if (counts[idx] >= 3) dragonSets++;
        }
        for (Meld m : melds) {
            if ((m.getType() == MeldType.PON || m.getType().isKan())
                    && dragons.contains(m.getKind())) dragonSets++;
        }
        return dragonSets >= 3;
    }

    private boolean isTsuuiisou(List<TileKind> closedKinds, List<Meld> melds) {
        for (TileKind k : closedKinds) {
            if (!k.isJihai()) return false;
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (!t.getKind().isJihai()) return false;
            }
        }
        return true;
    }

    private boolean isChinroutou(List<TileKind> closedKinds, List<Meld> melds) {
        for (TileKind k : closedKinds) {
            if (!k.isTerminal()) return false;
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (!t.getKind().isTerminal()) return false;
            }
        }
        return true;
    }

    private boolean isRyuuiisou(List<TileKind> closedKinds, List<Meld> melds) {
        Set<TileKind> greenTiles = Set.of(
                TileKind.SOU_2, TileKind.SOU_3, TileKind.SOU_4,
                TileKind.SOU_6, TileKind.SOU_8, TileKind.HATSU
        );
        for (TileKind k : closedKinds) {
            if (!greenTiles.contains(k)) return false;
        }
        for (Meld m : melds) {
            for (Tile t : m.getTiles()) {
                if (!greenTiles.contains(t.getKind())) return false;
            }
        }
        return true;
    }

    private boolean isSuukantsu(List<Meld> melds) {
        return melds.stream().filter(m -> m.getType().isKan()).count() >= 4;
    }

    private boolean isShousuushii(List<TileKind> closedKinds, List<Meld> melds) {
        List<TileKind> winds = List.of(TileKind.TON, TileKind.NAN, TileKind.SHA, TileKind.PEI);
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        int windSets = 0;
        int windPairs = 0;
        for (TileKind w : winds) {
            int idx = ShantenCalculator.kindToIndex(w);
            if (counts[idx] >= 3) windSets++;
            else if (counts[idx] >= 2) windPairs++;
        }
        for (Meld m : melds) {
            if ((m.getType() == MeldType.PON || m.getType().isKan())
                    && winds.contains(m.getKind())) windSets++;
        }
        return windSets == 3 && windPairs >= 1;
    }

    private boolean isDaisuushii(List<TileKind> closedKinds, List<Meld> melds) {
        List<TileKind> winds = List.of(TileKind.TON, TileKind.NAN, TileKind.SHA, TileKind.PEI);
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        int windSets = 0;
        for (TileKind w : winds) {
            int idx = ShantenCalculator.kindToIndex(w);
            if (counts[idx] >= 3) windSets++;
        }
        for (Meld m : melds) {
            if ((m.getType() == MeldType.PON || m.getType().isKan())
                    && winds.contains(m.getKind())) windSets++;
        }
        return windSets >= 4;
    }

    private boolean isChuuren(List<TileKind> closedKinds) {
        if (closedKinds.size() != 14) return false;
        int[] counts = ShantenCalculator.toCountArray(closedKinds);
        // 全て同じスートかチェック
        TileType suit = null;
        for (TileKind k : closedKinds) {
            if (k.isJihai()) return false;
            if (suit == null) suit = k.getType();
            else if (k.getType() != suit) return false;
        }
        // 1112345678999 + 任意の1枚
        int base;
        if (suit == TileType.MAN) base = 0;
        else if (suit == TileType.PIN) base = 9;
        else base = 18;

        int[] required = {3, 1, 1, 1, 1, 1, 1, 1, 3}; // 1〜9の最低枚数
        int extra = 0;
        for (int i = 0; i < 9; i++) {
            int diff = counts[base + i] - required[i];
            if (diff < 0) return false;
            extra += diff;
        }
        return extra == 1;
    }

    // ── ヘルパー ──

    private boolean mentsuContainsTerminalOrHonor(Mentsu m) {
        if (m.type == MentsuType.KOUTSU) {
            return m.startKind.isTerminalOrHonor();
        } else {
            // 順子: 始まりが1 or 始まりが7（=7,8,9で9を含む）
            return m.startKind.getNumber() == 1 || m.startKind.getNumber() == 7;
        }
    }

    private boolean mentsuContainsTerminal(Mentsu m) {
        if (m.type == MentsuType.KOUTSU) {
            return m.startKind.isTerminal();
        } else {
            return m.startKind.getNumber() == 1 || m.startKind.getNumber() == 7;
        }
    }

    // ── 内部データクラス ──

    enum MentsuType { SHUNTSU, KOUTSU }

    record Mentsu(MentsuType type, TileKind startKind) {}

    record MentsuDecomposition(TileKind jantai, List<Mentsu> mentsuList) {}

    /**
     * アガリ時の追加コンテキスト。
     */
    public record WinContext(
            boolean isRiichi,
            boolean isDoubleRiichi,
            boolean isIppatsu,
            boolean isRinshan,
            boolean isChankan,
            boolean isHaitei,
            boolean isHoutei,
            boolean isTenhou,
            boolean isChiihou
    ) {
        public static WinContext none() {
            return new WinContext(false, false, false, false, false, false, false, false, false);
        }
    }
}
