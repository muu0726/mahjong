package com.mahjong.model;

/**
 * 風を表すEnum。場風・自風に使用。
 */
public enum Wind {
    EAST("東"),
    SOUTH("南"),
    WEST("西"),
    NORTH("北");

    private final String kanji;

    Wind(String kanji) {
        this.kanji = kanji;
    }

    public String getKanji() {
        return kanji;
    }

    /**
     * 次の風を返す（ターン順/局の進行用）。
     */
    public Wind next() {
        Wind[] values = values();
        return values[(ordinal() + 1) % values.length];
    }

    /**
     * この風に対応する字牌のTileKindを返す。
     */
    public TileKind toTileKind() {
        return switch (this) {
            case EAST -> TileKind.TON;
            case SOUTH -> TileKind.NAN;
            case WEST -> TileKind.SHA;
            case NORTH -> TileKind.PEI;
        };
    }
}
