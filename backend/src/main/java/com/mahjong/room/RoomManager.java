package com.mahjong.room;

import com.mahjong.model.Player;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * ルーム管理サービス。
 * ルームの作成・参加・削除を一元管理する。
 */
@Service
public class RoomManager {

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();

    /**
     * 新しいルームを作成する。
     * @param hostPlayer ホストプレイヤー
     * @param config ルーム設定
     * @return 作成したルーム
     */
    public Room createRoom(Player hostPlayer, Room.RoomConfig config) {
        String roomId = generateRoomId();
        Room room = new Room(roomId, hostPlayer.getId(), config);
        room.addPlayer(hostPlayer);
        rooms.put(roomId, room);
        return room;
    }

    /**
     * ルームに参加する。
     * @param roomId ルームID
     * @param player 参加するプレイヤー
     * @return 成功したら true
     */
    public boolean joinRoom(String roomId, Player player) {
        Room room = rooms.get(roomId);
        if (room == null) return false;
        return room.addPlayer(player);
    }

    /**
     * ルームを取得する。
     */
    public Room getRoom(String roomId) {
        return rooms.get(roomId);
    }

    /**
     * 全ルーム一覧を取得する。
     */
    public Collection<Room> getAllRooms() {
        return rooms.values();
    }

    /**
     * ルームを削除する。
     */
    public void removeRoom(String roomId) {
        rooms.remove(roomId);
    }

    /**
     * 6文字のランダムなルームIDを生成。
     */
    private String generateRoomId() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder(6);
        Random rand = new Random();
        for (int i = 0; i < 6; i++) {
            sb.append(chars.charAt(rand.nextInt(chars.length())));
        }
        String id = sb.toString();
        // 衝突チェック
        return rooms.containsKey(id) ? generateRoomId() : id;
    }
}
