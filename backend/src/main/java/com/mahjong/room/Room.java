package com.mahjong.room;

import com.mahjong.model.Player;

import java.util.*;

import com.mahjong.engine.GameEngine;

/**
 * 1つのゲームルーム。
 * プレイヤーと観戦者を管理する。
 */
public class Room {

    private final String roomId;
    private final String hostId;
    private final List<Player> players;
    private final Set<String> spectatorIds;
    private final Set<String> readyPlayers;
    private final RoomConfig config;
    private RoomStatus status;
    private final GameEngine gameEngine;

    public Room(String roomId, String hostId, RoomConfig config) {
        this.roomId = roomId;
        this.hostId = hostId;
        this.config = config;
        this.players = new ArrayList<>(4);
        this.spectatorIds = new LinkedHashSet<>();
        this.readyPlayers = new HashSet<>();
        this.status = RoomStatus.WAITING;
        this.gameEngine = new GameEngine();
    }

    public String getRoomId() { return roomId; }
    public String getHostId() { return hostId; }
    public List<Player> getPlayers() { return Collections.unmodifiableList(players); }
    public Set<String> getSpectatorIds() { return Collections.unmodifiableSet(spectatorIds); }
    public RoomConfig getConfig() { return config; }
    public RoomStatus getStatus() { return status; }
    public void setStatus(RoomStatus status) { this.status = status; }
    public GameEngine getGameEngine() { return gameEngine; }
    public Set<String> getReadyPlayers() { return readyPlayers; }
    
    /**
     * 対局開始準備ができたプレイヤーを記録。
     * 全員が準備完了したら true を返す。
     */
    public boolean setPlayerReady(String playerId) {
        readyPlayers.add(playerId);
        return readyPlayers.size() == players.size();
    }

    /**
     * プレイヤーを追加する。
     */
    public boolean addPlayer(Player player) {
        if (players.size() >= config.maxPlayers()) return false;
        if (status != RoomStatus.WAITING) return false;
        players.add(player);
        return true;
    }

    /**
     * プレイヤーを削除する。
     */
    public boolean removePlayer(String playerId) {
        return players.removeIf(p -> p.getId().equals(playerId));
    }

    /**
     * 観戦者を追加する。
     */
    public boolean addSpectator(String spectatorId) {
        if (!config.allowSpectators()) return false;
        return spectatorIds.add(spectatorId);
    }

    /**
     * 全員揃っているか。AI自動補充を含む。
     */
    public boolean isFull() {
        return players.size() >= config.maxPlayers();
    }

    /**
     * AI自動補充。
     */
    public void fillWithAi() {
        if (!config.aiAutoFill()) return;
        int aiCount = 0;
        while (players.size() < config.maxPlayers()) {
            aiCount++;
            players.add(new Player(
                    "ai-" + UUID.randomUUID().toString().substring(0, 8),
                    "AI-" + aiCount,
                    true
            ));
        }
    }

    /**
     * ルーム設定。
     */
    public record RoomConfig(
            int maxPlayers,
            boolean aiAutoFill,
            boolean allowSpectators
    ) {
        public static RoomConfig defaults() {
            return new RoomConfig(4, true, true);
        }
    }

    /**
     * ルームの状態。
     */
    public enum RoomStatus {
        WAITING,    // プレイヤー待ち
        STARTING,   // WebRTCシグナリング中
        PLAYING,    // 対局中
        FINISHED    // 終了
    }
}
