package com.mahjong.dto;

/**
 * クライアント → サーバーのアクションDTO。
 */
public record ActionDto(
        String type,       // DISCARD / CALL / RIICHI / TSUMO_WIN / RON_WIN / SKIP
        String tileId,     // 打牌対象の牌ID（DISCARD時）
        String callType,   // CHI / PON / KAN（CALL時）
        boolean isTsumogiri
) {}
