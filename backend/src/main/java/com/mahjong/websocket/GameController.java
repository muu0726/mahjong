package com.mahjong.websocket;

import com.mahjong.engine.GameEngine;
import com.mahjong.engine.ScoreCalculator;
import com.mahjong.model.Player;
import com.mahjong.model.Tile;
import com.mahjong.model.TileKind;
import com.mahjong.room.Room;
import com.mahjong.room.RoomManager;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * ゲーム進行を管理するコントローラー。
 * 打牌、鳴き、アガリなどをWebSocket経由で処理する。
 */
@Controller
public class GameController {

    private final RoomManager roomManager;
    private final SimpMessagingTemplate messagingTemplate;

    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(4);
    private final Map<String, ScheduledFuture<?>> autoActionTasks = new ConcurrentHashMap<>();

    public GameController(RoomManager roomManager, SimpMessagingTemplate messagingTemplate) {
        this.roomManager = roomManager;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * 非同期にクライアントにメッセージを一斉送信。
     */
    private void broadcastToRoom(String roomId, String type, Map<String, Object> payload) {
        payload.put("type", type);
        payload.put("roomId", roomId);
        messagingTemplate.convertAndSend("/topic/room/" + roomId, payload);
    }

    /**
     * 対局開始の準備完了（ロード完了）通知。
     */
    @MessageMapping("/game/ready")
    public void readyToPlay(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.STARTING) return;

        if (room.setPlayerReady(playerId)) {
            // 全員準備完了したらゲームエンジン開始
            room.setStatus(Room.RoomStatus.PLAYING);
            GameEngine engine = room.getGameEngine();
            engine.initialize(room.getPlayers());
            engine.startRound();

            // プレイヤーに配牌を送信、現在のターンの人にツモを通知
            Map<String, Object> startPayload = new HashMap<>();
            startPayload.put("roundNumber", engine.getState().getRoundNumber());
            startPayload.put("honba", engine.getState().getHonba());
            startPayload.put("roundWind", engine.getState().getRoundWind().name());

            List<Map<String, Object>> publicHands = new ArrayList<>();
            for (Player p : room.getPlayers()) {
                Map<String, Object> h = new HashMap<>();
                h.put("playerId", p.getId());
                h.put("seatWind", p.getSeatWind().name());
                h.put("score", p.getScore());
                h.put("tileCount", p.getHand().getClosed().size()); // 秘密の牌種ではなく枚数だけを全体通知
                publicHands.add(h);
            }
            startPayload.put("players", publicHands);
            
            // ドラ表示牌
            List<Tile> doras = engine.getState().getWall().getDoraIndicators(0);
            startPayload.put("doraIndicators", doras.stream().map(t -> t.getKind().name()).toList());
            
            broadcastToRoom(roomId, "ROUND_START", startPayload);

            // 送信後、各プレイヤーの秘密の手牌情報を個別の専用キューにのみ送信する
            for (Player p : room.getPlayers()) {
                Map<String, Object> privateHandPayload = new HashMap<>();
                privateHandPayload.put("type", "PRIVATE_HAND");
                privateHandPayload.put("roomId", roomId);
                privateHandPayload.put("tiles", p.getHand().getClosed().stream().map(t -> t.getKind().name()).toList());
                messagingTemplate.convertAndSendToUser(Objects.requireNonNull(p.getId()), "/queue/game", privateHandPayload);
            }

            // 最初のプレイヤーのツモ
            performDraw(room, engine);
        }
    }

    /**
     * 共通のツモ処理
     */
    private void performDraw(Room room, GameEngine engine) {
        if (engine.isExhaustiveDraw()) {
            handleExhaustiveDraw(room, engine);
            return;
        }

        Tile tsumoTile = engine.performDraw();
        Player current = engine.getState().getCurrentPlayer();

        // 部屋全体へのパブリック通知（誰が引いたか、そして残りの山牌数だけ。牌の中身は見せない）
        Map<String, Object> publicPayload = new HashMap<>();
        publicPayload.put("playerId", current.getId());
        publicPayload.put("wallCount", engine.getState().getWall().remaining());
        broadcastToRoom(room.getRoomId(), "DRAW", publicPayload);

        // 引いた本人へのプライベート通知（何を引いたか）
        Map<String, Object> privatePayload = new HashMap<>();
        privatePayload.put("type", "PRIVATE_DRAW");
        privatePayload.put("roomId", room.getRoomId());
        privatePayload.put("tile", tsumoTile.getKind().name());
        privatePayload.put("tileId", tsumoTile.getId());
        if (!current.isDisconnected() && !current.isAi()) {
            messagingTemplate.convertAndSendToUser(Objects.requireNonNull(current.getId()), "/queue/game", privatePayload);
        }

        // AIまたは切断中の場合は自動ツモ切りスケジュール
        if (current.isDisconnected() || current.isAi()) {
            scheduleAutoDiscard(room, engine, current, tsumoTile);
        }
    }

    private void scheduleAutoDiscard(Room room, GameEngine engine, Player player, Tile tsumoTile) {
        ScheduledFuture<?> existing = autoActionTasks.get(room.getRoomId());
        if (existing != null) existing.cancel(false);

        ScheduledFuture<?> future = scheduler.schedule(() -> {
            try {
                if (room.getStatus() != Room.RoomStatus.PLAYING) return;
                Player current = engine.getState().getCurrentPlayer();
                if (!current.getId().equals(player.getId())) return;

                Map<String, Object> payload = new HashMap<>();
                payload.put("roomId", room.getRoomId());
                payload.put("playerId", current.getId());
                // ツモ切りなので、引いた牌のKindを指定する
                payload.put("tileKind", tsumoTile.getKind().name());
                payload.put("tsumogiri", true);

                discardTile(payload);
            } catch (Exception e) {
                e.printStackTrace();
            } finally {
                autoActionTasks.remove(room.getRoomId());
            }
        }, 2, TimeUnit.SECONDS);

        autoActionTasks.put(room.getRoomId(), future);
    }

    /**
     * 荒牌平局の処理
     */
    private void handleExhaustiveDraw(Room room, GameEngine engine) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("reason", "EXHAUSTIVE_DRAW");
        broadcastToRoom(room.getRoomId(), "ROUND_END", payload);
    }

    /**
     * 打牌宣言。
     */
    @MessageMapping("/game/discard")
    public void discardTile(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");
        String tileKindStr = (String) payload.get("tileKind");
        boolean isTsumogiri = payload.containsKey("tsumogiri") ? (Boolean) payload.get("tsumogiri") : false;

        ScheduledFuture<?> existing = autoActionTasks.get(roomId);
        if (existing != null) {
            existing.cancel(false);
            autoActionTasks.remove(roomId);
        }

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        Player current = engine.getState().getCurrentPlayer();
        if (!current.getId().equals(playerId)) return;

        TileKind kind = TileKind.valueOf(tileKindStr);
        // 今回は手牌から該当する種別の Tile を探して打牌
        Tile tileToDiscard = current.getHand().getClosed().stream()
                .filter(t -> t.getKind() == kind)
                .findFirst()
                .orElse(current.getHand().getTsumo());

        if (tileToDiscard == null) return; // エラー

        Tile discarded = engine.performDiscard(tileToDiscard, isTsumogiri);

        Map<String, Object> discardPayload = new HashMap<>();
        discardPayload.put("playerId", playerId);
        discardPayload.put("tile", discarded.getKind().name());
        discardPayload.put("tileId", discarded.getId());
        discardPayload.put("tsumogiri", isTsumogiri);
        discardPayload.put("isRiichi", current.isRiichi());

        broadcastToRoom(roomId, "DISCARD", discardPayload);

        // ※ここでは本来、他プレイヤーのロン・ポン・チーのアクション待ちを入れるべきですが、
        // いったん「鳴きがなければ次へ」という単純な非同期進行でシミュレートします。
        // （実際にはフロントから「アクションなし(PASS)」を受け取る仕組みなどが必要です）
    }

    /**
     * ターンの進行。フロントが全員のアニメーション完了後に呼ぶイメージ。
     */
    @MessageMapping("/game/next")
    public void advanceTurn(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        engine.advanceTurn();
        performDraw(room, engine);
    }

    /**
     * 鳴き（ポン・チー・カン）宣言。
     */
    @MessageMapping("/game/call")
    @SuppressWarnings("unchecked")
    public void declareCall(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");
        String meldTypeStr = (String) payload.get("meldType"); // PON, CHI, OPEN_KAN etc.
        List<String> tileKinds = (List<String>) payload.get("tiles"); // 晒す牌のリスト

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        // 今回は簡略化のため、一番最初に鳴きの申告をしたプレイヤーの処理を即時実行する
        Player claimer = room.getPlayers().stream().filter(p -> p.getId().equals(playerId)).findFirst().orElse(null);
        if (claimer == null) return;

        // 誰の打牌か（最新の打牌を取得）
        Player discarder = engine.getState().getCurrentPlayer();
        List<Player.DiscardEntry> discardPile = discarder.getDiscards();
        if (discardPile.isEmpty()) return;
        Tile discardedTile = discardPile.get(discardPile.size() - 1).tile();

        // 鳴き実行のための手牌から出すTileリストを作成
        List<Tile> fromHand = new ArrayList<>();
        for (String kindStr : tileKinds) {
            TileKind k = TileKind.valueOf(kindStr);
            Tile t = claimer.getHand().getClosed().stream().filter(ct -> ct.getKind() == k && !fromHand.contains(ct)).findFirst().orElse(null);
            if (t != null) fromHand.add(t);
        }

        com.mahjong.model.MeldType mType = com.mahjong.model.MeldType.valueOf(meldTypeStr);
        // Meld作成 (ここでは仮に作ってから GameEngine に渡す)
        List<Tile> meldTiles = new ArrayList<>(fromHand);
        meldTiles.add(discardedTile);
        com.mahjong.model.Meld meld = new com.mahjong.model.Meld(mType, meldTiles, discarder.getId());

        engine.callMeld(claimer, meld, fromHand, discarder);
        // 手番を鳴いた人に移動
        engine.getState().setTurnTo(claimer.getId());

        Map<String, Object> callPayload = new HashMap<>();
        callPayload.put("playerId", playerId);
        callPayload.put("discarderId", discarder.getId());
        callPayload.put("meldType", meldTypeStr);
        callPayload.put("tiles", meldTiles.stream().map(t -> t.getKind().name()).toList());
        
        broadcastToRoom(roomId, "CALL", callPayload);
    }

    /**
     * リーチ宣言。
     */
    @MessageMapping("/game/riichi")
    public void declareRiichi(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        Player current = engine.getState().getCurrentPlayer();
        if (!current.getId().equals(playerId)) return;

        engine.declareRiichi(current);

        Map<String, Object> riichiPayload = new HashMap<>();
        riichiPayload.put("playerId", playerId);
        riichiPayload.put("score", current.getScore());
        riichiPayload.put("isDoubleRiichi", current.isDoubleRiichi());
        
        broadcastToRoom(roomId, "RIICHI", riichiPayload);
    }

    /**
     * ツモ和了。
     */
    @MessageMapping("/game/tsumo")
    public void declareTsumo(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        Player current = engine.getState().getCurrentPlayer();
        if (!current.getId().equals(playerId)) return;

        ScoreCalculator.ScoreResult result = engine.checkTsumoWin();
        if (result == null) return; // 役なし、またはアガリ形でない

        Map<String, Integer> transfers = engine.calculatePointTransfers(result, current, null);

        Map<String, Object> tsumoPayload = new HashMap<>();
        tsumoPayload.put("playerId", playerId);
        tsumoPayload.put("han", result.han());
        tsumoPayload.put("fu", result.fu());
        tsumoPayload.put("label", result.pointsLabel());
        tsumoPayload.put("transfers", transfers); // 点数移動

        broadcastToRoom(roomId, "WIN_TSUMO", tsumoPayload);
    }

    /**
     * ロン和了。
     */
    @MessageMapping("/game/ron")
    public void declareRon(@Payload Map<String, Object> payload) {
        String roomId = (String) payload.get("roomId");
        String playerId = (String) payload.get("playerId");

        Room room = roomManager.getRoom(roomId);
        if (room == null || room.getStatus() != Room.RoomStatus.PLAYING) return;
        GameEngine engine = room.getGameEngine();

        // 誰の打牌か（最新の打牌を取得）
        Player discarder = engine.getState().getCurrentPlayer();
        if (discarder.getId().equals(playerId)) return;

        List<Player.DiscardEntry> discardPile = discarder.getDiscards();
        if (discardPile.isEmpty()) return;
        Tile discardedTile = discardPile.get(discardPile.size() - 1).tile();

        Player claimer = room.getPlayers().stream().filter(p -> p.getId().equals(playerId)).findFirst().orElse(null);
        if (claimer == null) return;

        ScoreCalculator.ScoreResult result = engine.checkRonWin(claimer, discardedTile);
        if (result == null) {
            // 見逃しフリテン登録
            engine.registerRonMiss(claimer);
            return;
        }

        Map<String, Integer> transfers = engine.calculatePointTransfers(result, claimer, discarder);

        Map<String, Object> ronPayload = new HashMap<>();
        ronPayload.put("playerId", playerId);
        ronPayload.put("discarderId", discarder.getId());
        ronPayload.put("tile", discardedTile.getKind().name());
        ronPayload.put("han", result.han());
        ronPayload.put("fu", result.fu());
        ronPayload.put("label", result.pointsLabel());
        ronPayload.put("transfers", transfers);

        broadcastToRoom(roomId, "WIN_RON", ronPayload);
    }
}
