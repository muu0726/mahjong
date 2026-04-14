package com.mahjong.model;

/**
 * 麻雀の全34種の牌を表すEnum。
 * 各牌は TileType（種別）と number（数字/字牌識別子）を持つ。
 */
public enum TileKind {
    // 萬子 (1-9)
    MAN_1(TileType.MAN, 1),
    MAN_2(TileType.MAN, 2),
    MAN_3(TileType.MAN, 3),
    MAN_4(TileType.MAN, 4),
    MAN_5(TileType.MAN, 5),
    MAN_6(TileType.MAN, 6),
    MAN_7(TileType.MAN, 7),
    MAN_8(TileType.MAN, 8),
    MAN_9(TileType.MAN, 9),

    // 筒子 (1-9)
    PIN_1(TileType.PIN, 1),
    PIN_2(TileType.PIN, 2),
    PIN_3(TileType.PIN, 3),
    PIN_4(TileType.PIN, 4),
    PIN_5(TileType.PIN, 5),
    PIN_6(TileType.PIN, 6),
    PIN_7(TileType.PIN, 7),
    PIN_8(TileType.PIN, 8),
    PIN_9(TileType.PIN, 9),

    // 索子 (1-9)
    SOU_1(TileType.SOU, 1),
    SOU_2(TileType.SOU, 2),
    SOU_3(TileType.SOU, 3),
    SOU_4(TileType.SOU, 4),
    SOU_5(TileType.SOU, 5),
    SOU_6(TileType.SOU, 6),
    SOU_7(TileType.SOU, 7),
    SOU_8(TileType.SOU, 8),
    SOU_9(TileType.SOU, 9),

    // 字牌 — 風牌
    TON(TileType.JIHAI, 1),   // 東
    NAN(TileType.JIHAI, 2),   // 南
    SHA(TileType.JIHAI, 3),   // 西
    PEI(TileType.JIHAI, 4),   // 北

    // 字牌 — 三元牌
    HAKU(TileType.JIHAI, 5),  // 白
    HATSU(TileType.JIHAI, 6), // 發
    CHUN(TileType.JIHAI, 7);  // 中

    private final TileType type;
    private final int number;

    TileKind(TileType type, int number) {
        this.type = type;
        this.number = number;
    }

    public TileType getType() {
        return type;
    }

    public int getNumber() {
        return number;
    }

    /**
     * 数牌かどうか。
     */
    public boolean isNumeric() {
        return type.isNumeric();
    }

    /**
     * 字牌かどうか。
     */
    public boolean isJihai() {
        return type == TileType.JIHAI;
    }

    /** isHonor — isJihai()のエイリアス。字牌かどうか。 */
    public boolean isHonor() {
        return isJihai();
    }

    /**
     * 風牌（東南西北）かどうか。
     */
    public boolean isWind() {
        return type == TileType.JIHAI && number >= 1 && number <= 4;
    }

    /**
     * 三元牌（白發中）かどうか。
     */
    public boolean isDragon() {
        return type == TileType.JIHAI && number >= 5 && number <= 7;
    }

    /**
     * 么九牌（1, 9, 字牌）かどうか。
     */
    public boolean isTerminalOrHonor() {
        if (isJihai()) return true;
        return number == 1 || number == 9;
    }

    /**
     * 老頭牌（数牌の1,9のみ）かどうか。
     */
    public boolean isTerminal() {
        return isNumeric() && (number == 1 || number == 9);
    }

    /**
     * 中張牌（2-8の数牌）かどうか。
     */
    public boolean isSimple() {
        return isNumeric() && number >= 2 && number <= 8;
    }

    /**
     * この牌の次の牌を返す（順子判定用）。同じスートの number+1。
     * 存在しない場合は null。
     */
    public TileKind next() {
        if (!isNumeric() || number >= 9) return null;
        for (TileKind k : values()) {
            if (k.type == this.type && k.number == this.number + 1) {
                return k;
            }
        }
        return null;
    }
}
