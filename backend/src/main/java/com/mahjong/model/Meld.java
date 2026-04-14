package com.mahjong.model;

import java.util.List;
import java.util.Objects;

/**
 * 副露（鳴き）1組を表すクラス。
 * チー/ポン/カンの牌セットと、誰から鳴いたかの情報を持つ。
 */
public class Meld {

    private final MeldType type;
    private final List<Tile> tiles;
    private final String fromPlayerId;  // 鳴いた相手のプレイヤーID（暗槓の場合はnull）

    public Meld(MeldType type, List<Tile> tiles, String fromPlayerId) {
        this.type = Objects.requireNonNull(type);
        this.tiles = List.copyOf(tiles);  // イミュータブルコピー
        this.fromPlayerId = fromPlayerId;
    }

    public MeldType getType() {
        return type;
    }

    public List<Tile> getTiles() {
        return tiles;
    }

    public String getFromPlayerId() {
        return fromPlayerId;
    }

    /**
     * この副露の代表牌種を返す（役判定用）。
     */
    public TileKind getKind() {
        return tiles.get(0).getKind();
    }

    /**
     * 加槓に変換（ポン → 加槓）。追加の1枚を含む新しいMeldを返す。
     */
    public Meld promoteToAddedKan(Tile addedTile) {
        if (type != MeldType.PON) {
            throw new IllegalStateException("ポンでないMeldに加槓はできません");
        }
        List<Tile> newTiles = new java.util.ArrayList<>(tiles);
        newTiles.add(addedTile);
        return new Meld(MeldType.ADDED_KAN, newTiles, fromPlayerId);
    }

    @Override
    public String toString() {
        return type.name() + tiles;
    }
}
