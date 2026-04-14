package com.mahjong.websocket;

import com.mahjong.dto.SignalDto;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

/**
 * WebRTCシグナリングコントローラー。
 * SDP Offer/Answer と ICE Candidate を対象プレイヤーに中継する。
 */
@Controller
public class SignalingController {

    private final SimpMessagingTemplate messagingTemplate;

    public SignalingController(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * SDP Offer を対象プレイヤーに転送。
     */
    @MessageMapping("/signal/offer")
    public void handleOffer(@Payload SignalDto signal) {
        messagingTemplate.convertAndSendToUser(
                signal.targetPlayerId(),
                "/queue/signal",
                signal
        );
    }

    /**
     * SDP Answer を対象プレイヤーに転送。
     */
    @MessageMapping("/signal/answer")
    public void handleAnswer(@Payload SignalDto signal) {
        messagingTemplate.convertAndSendToUser(
                signal.targetPlayerId(),
                "/queue/signal",
                signal
        );
    }

    /**
     * ICE Candidate を対象プレイヤーに転送。
     */
    @MessageMapping("/signal/ice")
    public void handleIceCandidate(@Payload SignalDto signal) {
        messagingTemplate.convertAndSendToUser(
                signal.targetPlayerId(),
                "/queue/signal",
                signal
        );
    }
}
