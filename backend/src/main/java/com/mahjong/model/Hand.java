package com.mahjong.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * 手牌を管理するクラス。
 * 門前牌、副露、ツモ牌を統合管理する。
 */
public class Hand {

    private final List<Tile> closed;    // 門前の牌（ソート済みで保持）
    private final List<Meld> melds;     // 副露リスト
    private Tile tsumo;                 // ツモったばかりの牌（打牌前のみ非null）

    public Hand() {
        this.closed = new ArrayList<>(14);
        this.melds = new ArrayList<>(4);
        this.tsumo = null;
    }

    // ── 配牌・ツモ ──

    /**
     * 配牌時に牌を追加する。
     */
    public void deal(Tile tile) {
        closed.add(tile);
        sort();
    }

    /**
     * ツモ牌をセットする。
     */
    public void tsumo(Tile tile) {
        this.tsumo = tile;
    }

    /**
     * ツモ牌を手牌に統合する（打牌選択前の内部処理）。
     */
    private void integrateTsumo() {
        if (tsumo != null) {
            closed.add(tsumo);
            tsumo = null;
            sort();
        }
    }

    // ── 打牌 ──

    /**
     * 指定した牌を打牌する。ツモ牌があれば先に統合してから選択。
     * @param tile 打牌する牌
     * @return 打牌した牌
     */
    public Tile discard(Tile tile) {
        integrateTsumo();
        if (!closed.remove(tile)) {
            throw new IllegalArgumentException("手牌に存在しない牌: " + tile);
        }
        return tile;
    }

    /**
     * ツモ切り（ツモった牌をそのまま捨てる）。
     * @return ツモ切りした牌
     */
    public Tile tsumogiri() {
        if (tsumo == null) {
            throw new IllegalStateException("ツモ牌がありません");
        }
        Tile discarded = tsumo;
        tsumo = null;
        return discarded;
    }

    // ── 副露 ──

    /**
     * 副露を追加し、対応する牌を門前から取り除く。
     * @param meld 追加する副露
     * @param fromHand 門前から出す牌のリスト
     */
    public void addMeld(Meld meld, List<Tile> fromHand) {
        for (Tile t : fromHand) {
            if (!closed.remove(t)) {
                throw new IllegalArgumentException("手牌に存在しない牌: " + t);
            }
        }
        melds.add(meld);
    }

    // ── 判定ヘルパー ──

    /**
     * 門前かどうか（副露が全て暗槓のみならtrue）。
     */
    public boolean isConcealed() {
        return melds.stream().noneMatch(m -> m.getType().breaksConcealed());
    }

    /**
     * 門前の牌のリスト（読み取り専用）。
     */
    public List<Tile> getClosed() {
        return Collections.unmodifiableList(closed);
    }

    /**
     * 副露のリスト（読み取り専用）。
     */
    public List<Meld> getMelds() {
        return Collections.unmodifiableList(melds);
    }

    /**
     * ツモ牌を返す。
     */
    public Tile getTsumo() {
        return tsumo;
    }

    /** getClosedTiles — getClosed()のエイリアス。 */
    public List<Tile> getClosedTiles() {
        return closed;  // 変更可能なリストを返す（エンジン内部用）
    }

    /** getTsumoTile — getTsumo()のエイリアス。 */
    public Tile getTsumoTile() {
        return tsumo;
    }

    /** setTsumoTile — ツモ牌を直接セット。 */
    public void setTsumoTile(Tile tile) {
        this.tsumo = tile;
    }

    /**
     * 門前の牌数。
     */
    public int closedCount() {
        return closed.size() + (tsumo != null ? 1 : 0);
    }

    /**
     * 全牌数（門前 + 副露）。
     */
    public int totalCount() {
        int meldCount = melds.stream()
                .mapToInt(m -> m.getTiles().size())
                .sum();
        return closedCount() + meldCount;
    }

    /**
     * 理牌（門前牌をソート）。
     */
    public void sort() {
        Collections.sort(closed);
    }

    /**
     * 門前の全牌をTileKindのリストとして返す（判定ロジック用）。
     * ツモ牌も含む。
     */
    public List<TileKind> getClosedKinds() {
        List<TileKind> kinds = new ArrayList<>();
        for (Tile t : closed) {
            kinds.add(t.getKind());
        }
        if (tsumo != null) {
            kinds.add(tsumo.getKind());
        }
        return kinds;
    }

    @Override
    public String toString() {
        StringBuilder sb = new StringBuilder();
        sb.append("門前: ").append(closed);
        if (tsumo != null) sb.append(" ツモ: ").append(tsumo);
        if (!melds.isEmpty()) sb.append(" 副露: ").append(melds);
        return sb.toString();
    }
}
