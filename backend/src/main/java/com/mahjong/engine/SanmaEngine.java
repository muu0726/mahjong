package com.mahjong.engine;

import com.mahjong.model.*;
import com.mahjong.model.GameMode.PlayerCount;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 三麻（三人打ち）専用ルールエンジン。
 * 牌構成、北抜きドラ、ツモ損、チー不可等を処理。
 */
public class SanmaEngine {

    /** 三麻で使用しない牌 (二萬〜八萬を除去) */
    private static final Set<TileKind> EXCLUDED_TILES = EnumSet.of(
            TileKind.MAN_2, TileKind.MAN_3, TileKind.MAN_4,
            TileKind.MAN_5, TileKind.MAN_6, TileKind.MAN_7, TileKind.MAN_8
    );

    /**
     * 三麻用の108枚の牌を生成。
     * 一萬・九萬 + 筒子全部 + 索子全部 + 字牌全部 = 27種×4=108枚
     */
    public static List<Tile> createSanmaTiles(int redDoraCount) {
        List<Tile> tiles = new ArrayList<>();
        int id = 0;
        for (TileKind kind : TileKind.values()) {
            if (EXCLUDED_TILES.contains(kind)) continue;
            int count = 4;
            for (int i = 0; i < count; i++) {
                boolean isRed = false;
                // 赤ドラ: 5m, 5p, 5sの最初の1枚（三麻では5mは存在しないので5p,5sのみ）
                if (redDoraCount > 0) {
                    if ((kind == TileKind.PIN_5 && i == 0) ||
                        (kind == TileKind.SOU_5 && i == 0)) {
                        isRed = true;
                    }
                }
                tiles.add(new Tile(kind, id++, isRed));
            }
        }
        return tiles;
    }

    /**
     * 北抜きドラ処理。プレイヤーが北牌を抜いてドラとして扱う。
     * @return ドラカウント増加数
     */
    public static int processKitaDora(Player player) {
        Hand hand = player.getHand();
        List<Tile> closedTiles = new ArrayList<>(hand.getClosedTiles());
        Tile tsumo = hand.getTsumoTile();

        Tile kitaTile = null;
        // ツモ牌が北ならそれを抜く
        if (tsumo != null && tsumo.getKind() == TileKind.PEI) {
            kitaTile = tsumo;
            hand.setTsumoTile(null);
        } else {
            // 手牌から北を探す
            for (Tile t : closedTiles) {
                if (t.getKind() == TileKind.PEI) {
                    kitaTile = t;
                    break;
                }
            }
            if (kitaTile != null) {
                hand.getClosedTiles().remove(kitaTile);
            }
        }

        if (kitaTile != null) {
            // 北を副露エリアに置く（特殊な副露）
            Meld kitaMeld = new Meld(MeldType.KITA, Collections.singletonList(kitaTile), null);
            hand.getMelds().add(kitaMeld);
            return 1;
        }
        return 0;
    }

    /**
     * 三麻のツモ損計算。
     * 通常2人分のツモ払いが発生するが、不在の4人目分は免除。
     * @param basePoints 基本点
     * @param isDealer   親かどうか
     * @return [親の支払い, 子の支払い]
     */
    public static int[] calculateTsumozonPayment(int basePoints, boolean isDealer) {
        if (isDealer) {
            // 親ツモ: 子2人がそれぞれ basePoints×2 を支払う
            int childPay = basePoints * 2;
            return new int[]{ 0, childPay };
        } else {
            // 子ツモ: 親が basePoints×2、もう1人の子が basePoints を支払う
            // ツモ損: 不在の子の分は免除
            int dealerPay = basePoints * 2;
            int childPay = basePoints;
            return new int[]{ dealerPay, childPay };
        }
    }

    /**
     * 三麻の風回り。東→南→西（北を飛ばす）。
     */
    public static Wind nextWindSanma(Wind current) {
        switch (current) {
            case EAST: return Wind.SOUTH;
            case SOUTH: return Wind.WEST;
            case WEST: return Wind.EAST;
            default: return Wind.EAST;
        }
    }
}
