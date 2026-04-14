package com.mahjong.model;

import java.util.Objects;

/**
 * 物理的な1枚の牌を表すイミュータブルクラス。
 * 同じ TileKind でも id が異なれば別の牌（136枚中の個体識別）。
 */
public final class Tile implements Comparable<Tile> {

    private final TileKind kind;
    private final int id;           // 0-135: 物理的な個体ID
    private final boolean redDora;  // 赤ドラフラグ

    public Tile(TileKind kind, int id, boolean redDora) {
        this.kind = Objects.requireNonNull(kind);
        this.id = id;
        this.redDora = redDora;
    }

    public Tile(TileKind kind, int id) {
        this(kind, id, false);
    }

    public TileKind getKind() {
        return kind;
    }

    public int getId() {
        return id;
    }

    public boolean isRedDora() {
        return redDora;
    }

    public TileType getType() {
        return kind.getType();
    }

    public int getNumber() {
        return kind.getNumber();
    }

    /**
     * 理牌用ソート順: MAN → PIN → SOU → JIHAI, 同スート内はnumber順。
     */
    @Override
    public int compareTo(Tile other) {
        int typeCmp = this.kind.getType().compareTo(other.kind.getType());
        if (typeCmp != 0) return typeCmp;
        int numCmp = Integer.compare(this.kind.getNumber(), other.kind.getNumber());
        if (numCmp != 0) return numCmp;
        return Integer.compare(this.id, other.id);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Tile t)) return false;
        return id == t.id && kind == t.kind;
    }

    @Override
    public int hashCode() {
        return Objects.hash(kind, id);
    }

    @Override
    public String toString() {
        String s = kind.name();
        if (redDora) s += "(赤)";
        return s;
    }
}
