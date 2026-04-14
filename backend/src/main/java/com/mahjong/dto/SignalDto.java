package com.mahjong.dto;

/**
 * WebRTCシグナリング用DTO。
 * SDP Offer/Answer と ICE Candidate の交換に使用。
 */
public record SignalDto(
        String type,           // SDP_OFFER / SDP_ANSWER / ICE_CANDIDATE
        String fromPlayerId,
        String targetPlayerId,
        String sdp,            // SDP文字列（SDP_OFFER / SDP_ANSWER 時）
        String candidate,      // ICE candidate 文字列
        String sdpMid,         // SDP media ID
        int sdpMLineIndex      // SDP media line index
) {}
