package com.mahjong.websocket;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.Map;

/**
 * 観戦者向けコントローラー。
 * ゲーム状態を観戦者にブロードキャストする。
 */
@Controller
public class SpectatorController {

    private final SimpMessagingTemplate messagingTemplate;

    public SpectatorController(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * 観戦参加リクエスト。
     */
    @MessageMapping("/spectate/join")
    public void joinAsSpectator(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String spectatorId = (String) payload.get("spectatorId");

        // 観戦者にルームIDのトピックを購読させる
        // （クライアント側で /topic/spectate/{roomId} をsubscribe）
        Map<String, Object> response = Map.of(
                "type", "SPECTATE_JOINED",
                "roomId", roomId
        );
        messagingTemplate.convertAndSendToUser(spectatorId, "/queue/spectate", response);
    }

    /**
     * ホストからの状態更新を観戦者にブロードキャスト。
     */
    @MessageMapping("/spectate/update")
    public void broadcastGameState(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        messagingTemplate.convertAndSend("/topic/spectate/" + roomId, payload);
    }
}
