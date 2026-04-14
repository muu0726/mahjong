package com.mahjong.model;

import java.util.ArrayList;
import java.util.List;

/**
 * 1人のプレイヤーの状態を管理するクラス。
 * 手牌、捨て牌（河）、点数、自風などを保持。
 */
public class Player {

    private final String id;
    private final String name;
    private final boolean isAi;

    private Wind seatWind;              // 自風
    private int score;                  // 持ち点
    private Hand hand;                  // 手牌
    private final List<DiscardEntry> discards;  // 河（捨て牌）
    private boolean isRiichi;           // リーチ中フラグ
    private boolean isIppatsu;          // 一発フラグ（リーチ後1巡以内）
    private boolean isDoubleRiichi;     // ダブルリーチフラグ
    private boolean isTemporaryFuriten; // 同巡内フリテン
    private boolean isRiichiFuriten;    // リーチ後フリテン
    private String paoTargetId;         // パオ（責任払い）の対象プレイヤーID
    private boolean isDisconnected;     // 切断（自動代打ち）フラグ

    public Player(String id, String name, boolean isAi) {
        this.id = id;
        this.name = name;
        this.isAi = isAi;
        this.score = 25000;
        this.hand = new Hand();
        this.discards = new ArrayList<>();
        this.isRiichi = false;
        this.isIppatsu = false;
        this.isDoubleRiichi = false;
        this.isTemporaryFuriten = false;
        this.isRiichiFuriten = false;
        this.paoTargetId = null;
        this.isDisconnected = false;
    }

    // ── Getters ──

    public String getId() { return id; }
    public String getName() { return name; }
    public boolean isAi() { return isAi; }
    public Wind getSeatWind() { return seatWind; }
    public int getScore() { return score; }
    public Hand getHand() { return hand; }
    public List<DiscardEntry> getDiscards() { return discards; }
    public boolean isRiichi() { return isRiichi; }
    public boolean isIppatsu() { return isIppatsu; }
    public boolean isDoubleRiichi() { return isDoubleRiichi; }
    public boolean isTemporaryFuriten() { return isTemporaryFuriten; }
    public boolean isRiichiFuriten() { return isRiichiFuriten; }
    public String getPaoTargetId() { return paoTargetId; }
    public boolean isDisconnected() { return isDisconnected; }

    // ── Setters ──

    public void setSeatWind(Wind seatWind) { this.seatWind = seatWind; }
    public void setScore(int score) { this.score = score; }
    public void setHand(Hand hand) { this.hand = hand; }
    public void setIppatsu(boolean ippatsu) { this.isIppatsu = ippatsu; }
    public void setTemporaryFuriten(boolean temporaryFuriten) { this.isTemporaryFuriten = temporaryFuriten; }
    public void setRiichiFuriten(boolean riichiFuriten) { this.isRiichiFuriten = riichiFuriten; }
    public void setPaoTargetId(String paoTargetId) { this.paoTargetId = paoTargetId; }
    public void setDisconnected(boolean disconnected) { this.isDisconnected = disconnected; }

    // ── 点数操作 ──

    public void addScore(int amount) { this.score += amount; }
    public void subtractScore(int amount) { this.score -= amount; }

    // ── リーチ ──

    public void declareRiichi(boolean isDouble) {
        this.isRiichi = true;
        this.isIppatsu = true;
        this.isDoubleRiichi = isDouble;
    }

    public void consumeIppatsu() {
        this.isIppatsu = false;
    }

    // ── 河 ──

    /**
     * 捨て牌を河に追加する。
     */
    public void addDiscard(Tile tile, boolean isTsumogiri, boolean isRiichiDeclare) {
        discards.add(new DiscardEntry(tile, isTsumogiri, isRiichiDeclare));
    }

    /**
     * フリテン判定用：河に指定した牌種があるかチェック。
     */
    public boolean hasDiscarded(TileKind kind) {
        return discards.stream().anyMatch(d -> d.tile().getKind() == kind);
    }

    // ── 局間リセット ──

    /**
     * 新しい局の開始時にリセット。
     */
    public void resetForNewRound() {
        this.hand = new Hand();
        this.discards.clear();
        this.isRiichi = false;
        this.isIppatsu = false;
        this.isDoubleRiichi = false;
    }

    /**
     * 河の1エントリを表すレコード。
     */
    public record DiscardEntry(
            Tile tile,
            boolean isTsumogiri,
            boolean isRiichiDeclare
    ) {
        /**
         * 鳴かれたかフラグ（鳴かれた場合、表示上横向きにする）。
         * イミュータブルにするため、鳴かれた場合は別途管理。
         */
    }

    @Override
    public String toString() {
        return name + "(" + seatWind + ") " + score + "点";
    }
}
