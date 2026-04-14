package com.mahjong.engine;

import com.mahjong.model.*;
import java.util.*;

/**
 * 鳴き（チー/ポン/大明槓）の判定と食い替え禁止チェック。
 */
public class CallResolver {

    /**
     * チー可能かチェック。直前のプレイヤー(上家)の捨て牌に対してのみ。
     * 三麻ではチー不可。
     */
    public static List<List<Tile>> getChiCandidates(Player player, Tile discardedTile, boolean isThreePlayer) {
        if (isThreePlayer) return Collections.emptyList();

        List<List<Tile>> candidates = new ArrayList<>();
        TileKind kind = discardedTile.getKind();
        if (!kind.getType().isNumeric()) return candidates;

        List<Tile> closed = player.getHand().getClosedTiles();
        int num = kind.getNumber();
        TileType type = kind.getType();

        // パターン1: discard=低, +1, +2 (例: 1+2+3)
        if (num <= 7) {
            Tile t1 = findTileByKindNum(closed, type, num + 1);
            Tile t2 = findTileByKindNum(closed, type, num + 2);
            if (t1 != null && t2 != null) {
                candidates.add(Arrays.asList(t1, t2));
            }
        }
        // パターン2: -1, discard=中, +1 (例: 1+2+3)
        if (num >= 2 && num <= 8) {
            Tile t1 = findTileByKindNum(closed, type, num - 1);
            Tile t2 = findTileByKindNum(closed, type, num + 1);
            if (t1 != null && t2 != null) {
                candidates.add(Arrays.asList(t1, t2));
            }
        }
        // パターン3: -2, -1, discard=高 (例: 1+2+3)
        if (num >= 3) {
            Tile t1 = findTileByKindNum(closed, type, num - 2);
            Tile t2 = findTileByKindNum(closed, type, num - 1);
            if (t1 != null && t2 != null) {
                candidates.add(Arrays.asList(t1, t2));
            }
        }
        return candidates;
    }

    /**
     * ポン可能かチェック。
     */
    public static List<Tile> getPonCandidate(Player player, Tile discardedTile) {
        List<Tile> closed = player.getHand().getClosedTiles();
        TileKind kind = discardedTile.getKind();
        List<Tile> matching = new ArrayList<>();
        for (Tile t : closed) {
            if (t.getKind() == kind) matching.add(t);
        }
        return matching.size() >= 2 ? matching.subList(0, 2) : Collections.emptyList();
    }

    /**
     * 大明槓可能かチェック（手の中に3枚ある）。
     */
    public static List<Tile> getDaiminkanCandidate(Player player, Tile discardedTile) {
        List<Tile> closed = player.getHand().getClosedTiles();
        TileKind kind = discardedTile.getKind();
        List<Tile> matching = new ArrayList<>();
        for (Tile t : closed) {
            if (t.getKind() == kind) matching.add(t);
        }
        return matching.size() >= 3 ? matching.subList(0, 3) : Collections.emptyList();
    }

    /**
     * 暗槓可能かチェック（手牌に4枚ある）。リーチ中は待ち牌が変わらない場合のみ可。
     */
    public static List<TileKind> getAnkanCandidates(Player player) {
        List<TileKind> candidates = new ArrayList<>();
        Map<TileKind, Integer> counts = new HashMap<>();
        List<Tile> allTiles = new ArrayList<>(player.getHand().getClosedTiles());
        if (player.getHand().getTsumoTile() != null) {
            allTiles.add(player.getHand().getTsumoTile());
        }

        for (Tile t : allTiles) {
            counts.merge(t.getKind(), 1, (a, b) -> a + b);
        }
        for (Map.Entry<TileKind, Integer> e : counts.entrySet()) {
            if (e.getValue() >= 4) candidates.add(e.getKey());
        }
        return candidates;
    }

    /**
     * 加槓（ショウミンカン）可能かチェック（ポンした牌の4枚目を引いた）。
     */
    public static List<Meld> getKakanCandidates(Player player) {
        List<Meld> candidates = new ArrayList<>();
        Tile tsumo = player.getHand().getTsumoTile();
        if (tsumo == null) return candidates;

        for (Meld meld : player.getHand().getMelds()) {
            if (meld.getType() == MeldType.PON && meld.getTiles().get(0).getKind() == tsumo.getKind()) {
                candidates.add(meld);
            }
        }
        return candidates;
    }

    /**
     * 食い替え禁止チェック。
     * 鳴いた後に、鳴きに使った牌と同じ種類の牌を捨てられない。
     * @param lastCallTiles 鳴きに使用した牌
     * @param discardTile   捨てようとしている牌
     * @return true=食い替えに該当（捨てられない）
     */
    public static boolean isSwapCalling(List<Tile> lastCallTiles, Tile discardTile, Meld meld) {
        if (lastCallTiles == null || lastCallTiles.isEmpty()) return false;

        TileKind discardKind = discardTile.getKind();

        // チーの場合: 同じ牌を捨てるのは禁止 + スジ食い替えも禁止
        if (meld.getType() == MeldType.CHI) {
            // 完全同種禁止
            for (Tile t : lastCallTiles) {
                if (t.getKind() == discardKind) return true;
            }
            // スジ食い替え (例: 4-5で6を鳴いた後に3を捨てるのは禁止)
            // → 鳴いた牌のスジ先を禁止
            Tile calledFrom = lastCallTiles.get(lastCallTiles.size() - 1); // 鳴き元
            TileKind calledKind = calledFrom.getKind();
            if (calledKind.getType().isNumeric() && discardKind.getType() == calledKind.getType()) {
                int calledNum = calledKind.getNumber();
                int discardNum = discardKind.getNumber();
                // 端牌のスジチェック
                if (calledNum <= 3 && discardNum == calledNum + 3) return true;
                if (calledNum >= 7 && discardNum == calledNum - 3) return true;
            }
        }
        return false;
    }

    /**
     * 一発消し判定: 鳴きが発生した時にリーチ中のプレイヤーの一発を消す。
     */
    public static void cancelIppatsu(List<Player> players) {
        for (Player p : players) {
            if (p.isIppatsu()) {
                p.setIppatsu(false);
            }
        }
    }

    // ヘルパー: 指定の種類と番号の牌を手牌から探す
    private static Tile findTileByKindNum(List<Tile> tiles, TileType type, int num) {
        for (Tile t : tiles) {
            TileKind k = t.getKind();
            if (k.getType() == type && k.getNumber() == num) return t;
        }
        return null;
    }
}
