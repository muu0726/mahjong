package com.mahjong.model;

/**
 * 牌の種別（スート）を表すEnum。
 * 萬子(MAN)、筒子(PIN)、索子(SOU)は数牌、字牌(JIHAI)は風牌・三元牌。
 */
public enum TileType {
    MAN,    // 萬子
    PIN,    // 筒子
    SOU,    // 索子
    JIHAI;  // 字牌（風牌 + 三元牌）

    /**
     * 数牌かどうかを返す。
     */
    public boolean isNumeric() {
        return this != JIHAI;
    }
}
