package com.mahjong.model;

/**
 * 副露（鳴き）の種類を表すEnum。
 */
public enum MeldType {
    CHI,          // チー（順子）
    PON,          // ポン（刻子）
    OPEN_KAN,     // 大明槓
    CLOSED_KAN,   // 暗槓
    ADDED_KAN,    // 加槓（ポンに1枚追加）
    KITA;         // 北抜きドラ（三麻専用）

    // エイリアス定数
    public static final MeldType DAIMINKAN = OPEN_KAN;
    public static final MeldType ANKAN = CLOSED_KAN;
    public static final MeldType SHOUMINKAN = ADDED_KAN;

    /**
     * 門前崩れになる鳴きかどうか。暗槓と北抜きは門前扱い。
     */
    public boolean breaksConcealed() {
        return this != CLOSED_KAN && this != KITA;
    }

    /**
     * 槓かどうか。
     */
    public boolean isKan() {
        return this == OPEN_KAN || this == CLOSED_KAN || this == ADDED_KAN;
    }
}
