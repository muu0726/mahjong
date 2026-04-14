package com.mahjong.websocket;

import com.mahjong.model.Player;
import com.mahjong.room.Room;
import com.mahjong.room.RoomManager;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.context.event.EventListener;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.stereotype.Controller;

import java.util.*;

/**
 * ルーム管理コントローラー。
 * ルームの作成・参加・退出をWebSocket経由で処理する。
 */
@Controller
public class RoomController {

    private final RoomManager roomManager;
    private final SimpMessagingTemplate messagingTemplate;

    public RoomController(RoomManager roomManager, SimpMessagingTemplate messagingTemplate) {
        this.roomManager = roomManager;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * ルーム作成。
     */
    @MessageMapping("/room/create")
    public void createRoom(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        String playerName = (String) payload.get("playerName");
        String playerId = (String) payload.get("playerId");

        boolean aiAutoFill = payload.containsKey("aiAutoFill")
                ? (Boolean) payload.get("aiAutoFill") : true;
        boolean allowSpectators = payload.containsKey("allowSpectators")
                ? (Boolean) payload.get("allowSpectators") : true;
        int maxPlayers = payload.containsKey("maxPlayers")
                ? ((Number) payload.get("maxPlayers")).intValue() : 4;

        Player host = new Player(playerId, playerName, false);
        Room.RoomConfig config = new Room.RoomConfig(maxPlayers, aiAutoFill, allowSpectators);
        Room room = roomManager.createRoom(host, config);

        if (headerAccessor.getSessionAttributes() != null) {
            headerAccessor.getSessionAttributes().put("playerId", playerId);
            headerAccessor.getSessionAttributes().put("roomId", room.getRoomId());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("type", "ROOM_CREATED");
        response.put("roomId", room.getRoomId());
        response.put("players", serializePlayers(room));

        messagingTemplate.convertAndSendToUser(playerId, "/queue/room", response);
    }

    /**
     * ルーム参加。
     */
    @MessageMapping("/room/join")
    public void joinRoom(@Payload Map<String, Object> payload, SimpMessageHeaderAccessor headerAccessor) {
        String roomId = (String) payload.get("roomId");
        String playerName = (String) payload.get("playerName");
        String playerId = (String) payload.get("playerId");

        Player player = new Player(playerId, playerName, false);
        boolean success = roomManager.joinRoom(roomId, player);

        if (success) {
            if (headerAccessor.getSessionAttributes() != null) {
                headerAccessor.getSessionAttributes().put("playerId", playerId);
                headerAccessor.getSessionAttributes().put("roomId", roomId);
            }
            Room room = roomManager.getRoom(roomId);
            Map<String, Object> response = new HashMap<>();
            response.put("type", "PLAYER_JOINED");
            response.put("roomId", roomId);
            response.put("players", serializePlayers(room));

            // ルーム全員に通知
            messagingTemplate.convertAndSend("/topic/room/" + roomId, response);

            // 全員揃ったらゲーム開始通知
            if (room.isFull()) {
                Map<String, Object> startMsg = new HashMap<>();
                startMsg.put("type", "GAME_STARTING");
                startMsg.put("roomId", roomId);
                startMsg.put("players", serializePlayers(room));
                messagingTemplate.convertAndSend("/topic/room/" + roomId, startMsg);
            }
        } else {
            Map<String, Object> error = new HashMap<>();
            error.put("type", "JOIN_FAILED");
            error.put("reason", "ルームに参加できませんでした");
            messagingTemplate.convertAndSendToUser(playerId, "/queue/room", error);
        }
    }

    /**
     * AI補充してゲーム開始。
     */
    @MessageMapping("/room/start")
    public void startWithAi(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        Room room = roomManager.getRoom(roomId);
        if (room == null) return;

        room.fillWithAi();
        room.setStatus(Room.RoomStatus.STARTING);

        Map<String, Object> response = new HashMap<>();
        response.put("type", "GAME_STARTING");
        response.put("roomId", roomId);
        response.put("players", serializePlayers(room));
        messagingTemplate.convertAndSend("/topic/room/" + roomId, response);
    }

    /**
     * ルーム一覧取得。
     */
    @MessageMapping("/room/list")
    public void listRooms(@Payload Map<String, Object> payload) {
        String playerId = (String) payload.get("playerId");
        List<Map<String, Object>> roomList = new ArrayList<>();

        for (Room room : roomManager.getAllRooms()) {
            if (room.getStatus() == Room.RoomStatus.WAITING) {
                Map<String, Object> r = new HashMap<>();
                r.put("roomId", room.getRoomId());
                r.put("playerCount", room.getPlayers().size());
                r.put("maxPlayers", room.getConfig().maxPlayers());
                roomList.add(r);
            }
        }

        Map<String, Object> response = new HashMap<>();
        response.put("type", "ROOM_LIST");
        response.put("rooms", roomList);
        messagingTemplate.convertAndSendToUser(playerId, "/queue/room", response);
    }

    private List<Map<String, Object>> serializePlayers(Room room) {
        List<Map<String, Object>> players = new ArrayList<>();
        for (Player p : room.getPlayers()) {
            Map<String, Object> pm = new HashMap<>();
            pm.put("id", p.getId());
            pm.put("name", p.getName());
            pm.put("isAi", p.isAi());
            pm.put("disconnected", p.isDisconnected());
            players.add(pm);
        }
        return players;
    }

    @EventListener
    public void handleWebSocketDisconnectListener(SessionDisconnectEvent event) {
        SimpMessageHeaderAccessor headers = SimpMessageHeaderAccessor.wrap(event.getMessage());
        Map<String, Object> sessionAttributes = headers.getSessionAttributes();
        if (sessionAttributes != null) {
            String playerId = (String) sessionAttributes.get("playerId");
            String roomId = (String) sessionAttributes.get("roomId");

            if (roomId != null && playerId != null) {
                Room room = roomManager.getRoom(roomId);
                if (room != null && room.getStatus() != Room.RoomStatus.FINISHED) {
                    Player target = room.getPlayers().stream()
                            .filter(p -> p.getId().equals(playerId))
                            .findFirst()
                            .orElse(null);
                    if (target != null) {
                        target.setDisconnected(true);
                        Map<String, Object> response = new HashMap<>();
                        response.put("type", "PLAYER_DISCONNECTED");
                        response.put("playerId", playerId);
                        messagingTemplate.convertAndSend("/topic/room/" + roomId, response);
                    }
                }
            }
        }
    }
}
