package com.mahjong.dto;

import java.util.List;

/**
 * フロントエンド向けゲーム状態DTO。
 * 各プレイヤーには自分の手牌のみ見え、他家は伏せ表示。
 */
public record GameStateDto(
        String roundLabel,           // "東1局 0本場"
        int wallRemaining,           // 山の残り枚数
        List<String> doraIndicators, // ドラ表示牌
        List<PlayerDto> players,     // プレイヤー情報
        String currentTurnPlayerId,  // 現在のターン
        String phase                 // WAITING / PLAYING / ROUND_END / GAME_END
) {
    /**
     * プレイヤーDTO。
     */
    public record PlayerDto(
            String id,
            String name,
            String seatWind,
            int score,
            int handCount,            // 手牌枚数（他家向け）
            List<String> closedTiles, // 手牌（自分のみ、他家はnull）
            List<DiscardDto> discards,
            List<MeldDto> melds,
            boolean isRiichi
    ) {}

    public record DiscardDto(
            String tile,
            boolean isTsumogiri,
            boolean isRiichiDeclare
    ) {}

    public record MeldDto(
            String type,          // CHI / PON / OPEN_KAN / CLOSED_KAN / ADDED_KAN
            List<String> tiles
    ) {}
}
