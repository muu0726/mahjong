package com.mahjong.websocket;

import com.mahjong.engine.GameEngine;
import com.mahjong.model.Player;
import com.mahjong.model.Tile;
import com.mahjong.model.TileKind;
import com.mahjong.room.Room;
import com.mahjong.room.RoomManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.lang.NonNull;

import java.util.HashMap;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GameControllerTest {

    static class StubMessagingTemplate extends SimpMessagingTemplate {
        public final List<Map<String, Object>> sentMessages = new ArrayList<>();
        
        public StubMessagingTemplate() {
            super(new org.springframework.messaging.MessageChannel() {
                @Override public boolean send(@NonNull org.springframework.messaging.Message<?> message) { return true; }
                @Override public boolean send(@NonNull org.springframework.messaging.Message<?> message, long timeout) { return true; }
            });
        }
        
        @Override
        @SuppressWarnings("unchecked")
        public void convertAndSend(@NonNull String destination, @NonNull Object payload) {
            sentMessages.add((Map<String, Object>) payload);
        }
        
        @Override
        @SuppressWarnings("unchecked")
        public void convertAndSendToUser(@NonNull String user, @NonNull String destination, @NonNull Object payload) {
            sentMessages.add((Map<String, Object>) payload);
        }
    }

    private RoomManager roomManager;
    private StubMessagingTemplate messagingTemplate;
    private GameController gameController;

    private Room testRoom;
    private Player p1, p2, p3, p4;

    @BeforeEach
    void setUp() {
        roomManager = new RoomManager();
        messagingTemplate = new StubMessagingTemplate();
        gameController = new GameController(roomManager, messagingTemplate);

        p1 = new Player("p1", "Player 1", false);
        p2 = new Player("p2", "Player 2", true);
        p3 = new Player("p3", "Player 3", true);
        p4 = new Player("p4", "Player 4", true);

        testRoom = roomManager.createRoom(p1, new Room.RoomConfig(4, false, false));
        roomManager.joinRoom(testRoom.getRoomId(), p2);
        roomManager.joinRoom(testRoom.getRoomId(), p3);
        roomManager.joinRoom(testRoom.getRoomId(), p4);
        
        testRoom.setStatus(Room.RoomStatus.STARTING);
    }

    @Test
    void testGameStartFlow() {
        // Send ready from all 4 players
        for (Player p : List.of(p1, p2, p3, p4)) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("roomId", testRoom.getRoomId());
            payload.put("playerId", p.getId());
            gameController.readyToPlay(payload);
        }

        // Room should be playing
        assertEquals(Room.RoomStatus.PLAYING, testRoom.getStatus());
        GameEngine engine = testRoom.getGameEngine();
        assertNotNull(engine.getState());
        
        // Output should be ROUND_START (broadcast + 4 private) and then DRAW (broadcast + 1 private) for the exact first player
        assertEquals(7, messagingTemplate.sentMessages.size());

        List<Map<String, Object>> messages = messagingTemplate.sentMessages;
        // The first message is the room broadcast ROUND_START
        assertEquals("ROUND_START", messages.get(0).get("type"));
        
        // Find the DRAW broadcast message
        Map<String, Object> drawBroadcast = messages.stream().filter(m -> "DRAW".equals(m.get("type")) && !m.containsKey("tile")).findFirst().orElse(null);
        Map<String, Object> drawPrivate = messages.stream().filter(m -> "PRIVATE_DRAW".equals(m.get("type")) && m.containsKey("tile")).findFirst().orElse(null);

        assertNotNull(drawBroadcast);
        assertNotNull(drawPrivate);
        
        String currentPlayerId = engine.getState().getCurrentPlayer().getId();
        assertEquals(currentPlayerId, drawBroadcast.get("playerId"));
    }

    @Test
    void testDiscardFlow() {
        // Prepare game
        for (Player p : List.of(p1, p2, p3, p4)) {
            Map<String, Object> req = new HashMap<>();
            req.put("roomId", testRoom.getRoomId());
            req.put("playerId", p.getId());
            gameController.readyToPlay(req);
        }

        GameEngine engine = testRoom.getGameEngine();
        Player current = engine.getState().getCurrentPlayer();

        // Let's find a tile in current player's hand to discard
        TileKind discardKind = current.getHand().getClosed().get(0).getKind();

        Map<String, Object> discardPayload = new HashMap<>();
        discardPayload.put("roomId", testRoom.getRoomId());
        discardPayload.put("playerId", current.getId());
        discardPayload.put("tileKind", discardKind.name());
        discardPayload.put("tsumogiri", false);

        // perform discard
        gameController.discardTile(discardPayload);

        // verify DISCARD message
        // 5 from START, 2 from DRAW, 1 from DISCARD = 8 total messages
        assertEquals(8, messagingTemplate.sentMessages.size());

        Map<String, Object> lastMsg = messagingTemplate.sentMessages.get(7);
        assertEquals("DISCARD", lastMsg.get("type"));
        assertEquals(current.getId(), lastMsg.get("playerId"));
        assertEquals(discardKind.name(), lastMsg.get("tile"));
    }

    @Test
    void testRiichiFlow() {
        for (Player p : List.of(p1, p2, p3, p4)) {
            Map<String, Object> req = new HashMap<>();
            req.put("roomId", testRoom.getRoomId());
            req.put("playerId", p.getId());
            gameController.readyToPlay(req);
        }

        GameEngine engine = testRoom.getGameEngine();
        Player current = engine.getState().getCurrentPlayer();

        Map<String, Object> req = new HashMap<>();
        req.put("roomId", testRoom.getRoomId());
        req.put("playerId", current.getId());
        gameController.declareRiichi(req);

        // find the RIICHI message
        Map<String, Object> riichiMsg = messagingTemplate.sentMessages.stream()
                .filter(m -> "RIICHI".equals(m.get("type")))
                .findFirst().orElse(null);
        
        assertNotNull(riichiMsg);
        assertEquals(current.getId(), riichiMsg.get("playerId"));
        assertTrue(current.isRiichi());
    }

    @Test
    void testCallFlow() {
        for (Player p : List.of(p1, p2, p3, p4)) {
            Map<String, Object> req = new HashMap<>();
            req.put("roomId", testRoom.getRoomId());
            req.put("playerId", p.getId());
            gameController.readyToPlay(req);
        }

        GameEngine engine = testRoom.getGameEngine();
        
        // Let's manually manipulate the next player's hand to have a pair so we can Pon
        Player p_current = engine.getState().getCurrentPlayer();
        Player p_next = engine.getState().getPlayer((engine.getState().getCurrentTurnIndex() + 1) % 4);
        
        Tile discardTile = p_current.getHand().getTsumo();
        TileKind kindToPon = discardTile.getKind();
        
        // Add two same kinds to next player's hand
        p_next.getHand().deal(new Tile(kindToPon, 900, false));
        p_next.getHand().deal(new Tile(kindToPon, 901, false));

        // Player 1 discards
        gameController.discardTile(Map.of(
            "roomId", testRoom.getRoomId(),
            "playerId", p_current.getId(),
            "tileKind", kindToPon.name(),
            "tsumogiri", true
        ));

        // Player 2 calls Pon
        gameController.declareCall(Map.of(
            "roomId", testRoom.getRoomId(),
            "playerId", p_next.getId(),
            "meldType", "PON",
            "tiles", List.of(kindToPon.name(), kindToPon.name())
        ));

        // verify CALL message
        Map<String, Object> callMsg = messagingTemplate.sentMessages.stream()
                .filter(m -> "CALL".equals(m.get("type")))
                .findFirst().orElse(null);

        assertNotNull(callMsg);
        assertEquals(p_next.getId(), callMsg.get("playerId"));
        assertEquals("PON", callMsg.get("meldType"));
        assertEquals(p_next.getId(), engine.getState().getCurrentPlayer().getId());
    }
}
