package com.mahjong.engine;

/**
 * 麻雀の全役を定義するEnum。
 * 各役の翻数と門前限定かどうかを持つ。
 */
public enum Yaku {
    // ── 1翻 ──
    RIICHI("立直", 1, true),
    IPPATSU("一発", 1, true),
    MENZEN_TSUMO("門前清自摸和", 1, true),
    TANYAO("断么九", 1, false),
    PINFU("平和", 1, true),
    IIPEIKO("一盃口", 1, true),
    YAKUHAI_HAKU("役牌 白", 1, false),
    YAKUHAI_HATSU("役牌 發", 1, false),
    YAKUHAI_CHUN("役牌 中", 1, false),
    YAKUHAI_BAKAZE("役牌 場風", 1, false),
    YAKUHAI_JIKAZE("役牌 自風", 1, false),
    RINSHAN("嶺上開花", 1, false),
    CHANKAN("槍槓", 1, false),
    HAITEI("海底摸月", 1, false),
    HOUTEI("河底撈魚", 1, false),

    // ── 2翻 ──
    DOUBLE_RIICHI("ダブル立直", 2, true),
    CHANTA("混全帯么九", 2, false),  // 鳴き1翻下がり
    ITTSU("一気通貫", 2, false),     // 鳴き1翻下がり
    SANSHOKU_DOUJUN("三色同順", 2, false), // 鳴き1翻下がり
    SANSHOKU_DOUKOU("三色同刻", 2, false),
    TOITOI("対々和", 2, false),
    SANANKOU("三暗刻", 2, false),
    HONROUTOU("混老頭", 2, false),
    SHOUSANGEN("小三元", 2, false),
    SANKANTSU("三槓子", 2, false),
    CHIITOITSU("七対子", 2, true),

    // ── 3翻 ──
    HONITSU("混一色", 3, false),     // 鳴き2翻
    JUNCHAN("純全帯么九", 3, false), // 鳴き2翻
    RYANPEIKO("二盃口", 3, true),

    // ── 6翻 ──
    CHINITSU("清一色", 6, false),    // 鳴き5翻

    // ── 役満 ──
    KOKUSHI("国士無双", 13, true),
    SUUANKOU("四暗刻", 13, true),
    DAISANGEN("大三元", 13, false),
    SHOUSUUSHII("小四喜", 13, false),
    DAISUUSHII("大四喜", 13, false),       // ダブル役満扱いも
    TSUUIISOU("字一色", 13, false),
    RYUUIISOU("緑一色", 13, false),
    CHINROUTOU("清老頭", 13, false),
    CHUUREN("九蓮宝燈", 13, true),
    SUUKANTSU("四槓子", 13, false),
    TENHOU("天和", 13, true),
    CHIIHOU("地和", 13, true);

    private final String japaneseName;
    private final int han;
    private final boolean concealedOnly;

    Yaku(String japaneseName, int han, boolean concealedOnly) {
        this.japaneseName = japaneseName;
        this.han = han;
        this.concealedOnly = concealedOnly;
    }

    public String getJapaneseName() { return japaneseName; }
    public int getHan() { return han; }
    public boolean isConcealedOnly() { return concealedOnly; }

    /**
     * 役満かどうか。
     */
    public boolean isYakuman() { return han >= 13; }
}
