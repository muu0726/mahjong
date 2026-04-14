package com.mahjong.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * 牌山（136枚）を管理するクラス。
 * 生成 → シャッフル → 配牌/ツモの機能を持つ。
 * 王牌（嶺上牌・ドラ表示牌）も管理する。
 */
public class Wall {

    /** 王牌として確保する枚数 */
    private static final int DEAD_WALL_SIZE = 14;

    private final List<Tile> tiles;       // ツモ山（先頭からツモ）
    private final List<Tile> deadWall;    // 王牌（嶺上牌+ドラ表示牌）
    private int drawIndex;                // 次のツモ位置

    public Wall() {
        this(false);
    }

    public Wall(boolean isSanma) {
        this.tiles = new ArrayList<>(136);
        this.deadWall = new ArrayList<>(DEAD_WALL_SIZE);
        this.drawIndex = 0;
        buildAndShuffle(isSanma);
    }

    /**
     * 牌を生成しシャッフル。王牌を分離する。
     */
    private void buildAndShuffle(boolean isSanma) {
        List<Tile> allTiles;
        if (isSanma) {
            allTiles = com.mahjong.engine.SanmaEngine.createSanmaTiles(2); // 赤ドラ2枚(5p,5s)
            Collections.shuffle(allTiles);
        } else {
            allTiles = new ArrayList<>(136);
            int id = 0;
            for (TileKind kind : TileKind.values()) {
                for (int copy = 0; copy < 4; copy++) {
                    // 赤ドラ: 各スートの5の1枚目(copy==0)を赤ドラにする
                    boolean isRed = kind.isNumeric()
                            && kind.getNumber() == 5
                            && copy == 0;
                    allTiles.add(new Tile(kind, id++, isRed));
                }
            }
            Collections.shuffle(allTiles);
        }

        // 末尾14枚を王牌として分離
        for (int i = allTiles.size() - DEAD_WALL_SIZE; i < allTiles.size(); i++) {
            deadWall.add(allTiles.get(i));
        }
        for (int i = 0; i < allTiles.size() - DEAD_WALL_SIZE; i++) {
            tiles.add(allTiles.get(i));
        }
    }

    /**
     * 山から1枚ツモる。
     * @return ツモった牌
     * @throws IllegalStateException 山が尽きている場合
     */
    public Tile draw() {
        if (drawIndex >= tiles.size()) {
            throw new IllegalStateException("山に牌が残っていません");
        }
        return tiles.get(drawIndex++);
    }

    /**
     * 嶺上牌を1枚引く（カン時に使用）。
     * @return 嶺上牌
     * @throws IllegalStateException 嶺上牌が尽きている場合
     */
    public Tile drawFromDeadWall() {
        if (deadWall.isEmpty()) {
            throw new IllegalStateException("嶺上牌が残っていません");
        }
        // 嶺上牌は先頭から使用（最大4枚使用）
        return deadWall.remove(0);
    }

    /**
     * ドラ表示牌を返す。
     * 王牌の5枚目がドラ表示牌(index=4)。カンごとにindex 5,6,7が追加ドラ表示。
     * @param kanCount 行われたカンの回数（0-4）
     * @return ドラ表示牌のリスト
     */
    public List<Tile> getDoraIndicators(int kanCount) {
        List<Tile> indicators = new ArrayList<>();
        // 王牌の配置: index 0-3 が嶺上牌、index 4-8 がドラ表示牌、index 9-13 が裏ドラ表示牌
        for (int i = 0; i <= kanCount; i++) {
            int idx = 4 + i;
            if (idx < deadWall.size()) {
                indicators.add(deadWall.get(idx));
            }
        }
        return indicators;
    }

    /**
     * 裏ドラ表示牌を返す（リーチ者のアガリ時）。
     * @param kanCount 行われたカンの回数
     * @return 裏ドラ表示牌のリスト
     */
    public List<Tile> getUraDoraIndicators(int kanCount) {
        List<Tile> indicators = new ArrayList<>();
        for (int i = 0; i <= kanCount; i++) {
            int idx = 9 + i;
            if (idx < deadWall.size()) {
                indicators.add(deadWall.get(idx));
            }
        }
        return indicators;
    }

    /**
     * ツモ山の残り枚数。
     */
    public int remaining() {
        return tiles.size() - drawIndex;
    }

    /**
     * ツモ山が空かどうか（荒牌平局判定用）。
     */
    public boolean isEmpty() {
        return remaining() <= 0;
    }
}
