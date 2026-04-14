package com.mahjong.model;

import java.util.ArrayList;
import java.util.List;

/**
 * 1局全体のゲーム状態を表すクラス。
 * 4人のプレイヤー、牌山、場の情報を統合管理する。
 */
public class GameState {

    // ── 場の情報 ──
    private Wind roundWind;         // 場風（東場 / 南場 etc.）
    private int roundNumber;        // 局数 (1-4)
    private int honba;              // 本場数
    private int riichiSticks;       // 供託リーチ棒数

    // ── プレイヤー ──
    private final List<Player> players;  // 4人固定
    private int currentTurnIndex;        // 現在のターンプレイヤー index (0-3)

    // ── 牌山 ──
    private Wall wall;
    private int kanCount;                // 行われたカンの回数

    // ── ゲーム進行状態 ──
    private GamePhase phase;
    private int maxPlayers;

    public GameState() {
        this.players = new ArrayList<>(4);
        this.roundWind = Wind.EAST;
        this.roundNumber = 1;
        this.honba = 0;
        this.riichiSticks = 0;
        this.currentTurnIndex = 0;
        this.kanCount = 0;
        this.phase = GamePhase.WAITING;
        this.maxPlayers = 4;
    }

    public void setMaxPlayers(int maxPlayers) {
        this.maxPlayers = maxPlayers;
    }
    public int getMaxPlayers() {
        return this.maxPlayers;
    }

    // ── プレイヤー管理 ──

    public void addPlayer(Player player) {
        if (players.size() >= maxPlayers) {
            throw new IllegalStateException("プレイヤーの上限に達しています");
        }
        players.add(player);
    }

    public Player getCurrentPlayer() {
        return players.get(currentTurnIndex);
    }

    public Player getPlayer(int index) {
        return players.get(index);
    }

    public Player getPlayerById(String id) {
        return players.stream()
                .filter(p -> p.getId().equals(id))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("プレイヤーが見つかりません: " + id));
    }

    /**
     * ターンを次のプレイヤーに進める。
     */
    public void advanceTurn() {
        currentTurnIndex = (currentTurnIndex + 1) % maxPlayers;
    }

    /**
     * 指定したプレイヤーにターンを移す（鳴き時）。
     */
    public void setTurnTo(String playerId) {
        for (int i = 0; i < players.size(); i++) {
            if (players.get(i).getId().equals(playerId)) {
                currentTurnIndex = i;
                return;
            }
        }
        throw new IllegalArgumentException("プレイヤーが見つかりません: " + playerId);
    }

    // ── 局の初期化 ──

    /**
     * 新しい局を開始する。
     */
    public void startNewRound() {
        boolean isSanma = (maxPlayers == 3);
        this.wall = new Wall(isSanma);
        this.kanCount = 0;
        this.phase = GamePhase.DEALING;
        for (Player p : players) {
            p.resetForNewRound();
        }
        // 東家を現在のターンに設定
        for (int i = 0; i < players.size(); i++) {
            if (players.get(i).getSeatWind() == Wind.EAST) {
                currentTurnIndex = i;
                break;
            }
        }
    }

    /**
     * 配牌を行う。
     */
    public void dealInitialHands() {
        // 各プレイヤーに13枚配る（4枚×3回 + 1枚）
        for (int round = 0; round < 3; round++) {
            for (Player p : players) {
                for (int i = 0; i < 4; i++) {
                    p.getHand().deal(wall.draw());
                }
            }
        }
        for (Player p : players) {
            p.getHand().deal(wall.draw());
        }
        this.phase = GamePhase.PLAYING;
    }

    // ── 局の進行 ──

    /**
     * 連荘（同じ親で次の局）。
     */
    public void continueRound() {
        this.honba++;
        startNewRound();
    }

    /**
     * 次の局に進める（親が流れる）。
     */
    public void advanceRound() {
        this.honba = 0;
        if (roundNumber < maxPlayers) {
            roundNumber++;
        } else {
            roundNumber = 1;
            // 四麻の場合は風が南→西→... となるが、三麻はSanmaEngine.nextWindSanmaを使うなどの処理が必要
            if (maxPlayers == 3) {
                roundWind = com.mahjong.engine.SanmaEngine.nextWindSanma(roundWind);
            } else {
                roundWind = roundWind.next();
            }
        }
        // 自風をローテーション
        for (Player p : players) {
            if (maxPlayers == 3) {
                p.setSeatWind(com.mahjong.engine.SanmaEngine.nextWindSanma(p.getSeatWind()));
            } else {
                p.setSeatWind(p.getSeatWind().next());
            }
        }
        startNewRound();
    }

    // ── Getters / Setters ──

    public Wind getRoundWind() { return roundWind; }
    public int getRoundNumber() { return roundNumber; }
    public int getHonba() { return honba; }
    public int getRiichiSticks() { return riichiSticks; }
    public List<Player> getPlayers() { return players; }
    public int getCurrentTurnIndex() { return currentTurnIndex; }
    public Wall getWall() { return wall; }
    public int getKanCount() { return kanCount; }
    public GamePhase getPhase() { return phase; }

    public void setRoundWind(Wind roundWind) { this.roundWind = roundWind; }
    public void setRoundNumber(int roundNumber) { this.roundNumber = roundNumber; }
    public void setHonba(int honba) { this.honba = honba; }
    public void setRiichiSticks(int sticks) { this.riichiSticks = sticks; }
    public void setPhase(GamePhase phase) { this.phase = phase; }
    public void incrementKanCount() { this.kanCount++; }

    /** 親（東家）を返す。 */
    public Player getDealer() {
        return players.stream()
                .filter(p -> p.getSeatWind() == Wind.EAST)
                .findFirst().orElse(null);
    }
    public void addRiichiStick() { this.riichiSticks++; }

    /**
     * 局の情報を文字列で返す。
     */
    public String getRoundLabel() {
        return roundWind.getKanji() + roundNumber + "局 " + honba + "本場";
    }

    /**
     * ゲーム進行フェーズ。
     */
    public enum GamePhase {
        WAITING,    // ルーム待機中
        DEALING,    // 配牌中
        PLAYING,    // 対局中
        ROUND_END,  // 局終了（点数精算中）
        GAME_END    // 半荘終了
    }
}
