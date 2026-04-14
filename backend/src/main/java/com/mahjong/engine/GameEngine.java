package com.mahjong.engine;

import com.mahjong.model.*;

import java.util.*;

/**
 * 対局進行を管理するゲームエンジン。
 * ツモ → 打牌 → 鳴き/アガリ判定 → 次のターンのループを制御する。
 */
public class GameEngine {

    private final ShantenCalculator shantenCalc = new ShantenCalculator();
    private final YakuEvaluator yakuEvaluator = new YakuEvaluator();
    private final ScoreCalculator scoreCalc = new ScoreCalculator();
    private final FuritenChecker furitenChecker = new FuritenChecker();

    private GameState state;
    private GameLog gameLog;

    public GameEngine() {
    }

    /**
     * ゲームを初期化する。
     */
    public void initialize(List<Player> players) {
        if (players.size() != 3 && players.size() != 4) {
            throw new IllegalArgumentException("プレイヤーは3人または4人必要です");
        }

        this.state = new GameState();
        this.state.setMaxPlayers(players.size());
        Wind[] winds = Wind.values();
        for (int i = 0; i < players.size(); i++) {
            players.get(i).setSeatWind(winds[i]);
            state.addPlayer(players.get(i));
        }

        this.gameLog = new GameLog(UUID.randomUUID().toString());
        String ruleName = players.size() == 3 ? "SANMA" : "RIICHI_4P";
        gameLog.setConfig(new GameLog.GameConfig(ruleName, 25000, 30000));
        for (Player p : players) {
            gameLog.addPlayer(p);
        }
    }

    /**
     * 新しい局を開始する。
     */
    public void startRound() {
        state.startNewRound();
        state.dealInitialHands();

        // ログ記録
        GameLog.RoundLog roundLog = gameLog.startNewRoundLog(
                state.getRoundWind(), state.getRoundNumber(), state.getHonba());

        // 配牌ログ
        for (Player p : state.getPlayers()) {
            Map<String, Object> data = new HashMap<>();
            data.put("tiles", p.getHand().getClosed().stream()
                    .map(t -> t.getKind().name()).toList());
            roundLog.addAction(GameLog.ActionType.DEAL, p.getId(), data);
        }

        // ドラ表示
        List<Tile> doraIndicators = state.getWall().getDoraIndicators(0);
        roundLog.setDoraIndicators(
                doraIndicators.stream().map(Tile::getKind).toList());
    }

    /**
     * 現在のプレイヤーがツモを行う。
     * @return ツモった牌
     */
    public Tile performDraw() {
        Player current = state.getCurrentPlayer();
        current.setTemporaryFuriten(false); // ツモ順が回ってきたら同巡内フリテンを解除
        Tile drawn = state.getWall().draw();
        current.getHand().tsumo(drawn);

        // ログ
        Map<String, Object> data = new HashMap<>();
        data.put("tile", drawn.getKind().name());
        gameLog.currentRound().addAction(GameLog.ActionType.DRAW, current.getId(), data);

        return drawn;
    }

    /**
     * 打牌を行う。
     * @param tile 打牌する牌
     * @param isTsumogiri ツモ切りかどうか
     * @return 打牌した牌
     */
    public Tile performDiscard(Tile tile, boolean isTsumogiri) {
        Player current = state.getCurrentPlayer();
        Tile discarded;

        if (isTsumogiri) {
            discarded = current.getHand().tsumogiri();
        } else {
            discarded = current.getHand().discard(tile);
        }

        current.addDiscard(discarded, isTsumogiri, false);

        // 一発消費（他家が鳴かれた場合も消費するが、ここでは打牌後に消費）
        for (Player p : state.getPlayers()) {
            if (p.isIppatsu()) {
                p.consumeIppatsu();
            }
        }

        // ログ
        Map<String, Object> data = new HashMap<>();
        data.put("tile", discarded.getKind().name());
        data.put("tsumogiri", isTsumogiri);
        gameLog.currentRound().addAction(GameLog.ActionType.DISCARD, current.getId(), data);

        return discarded;
    }

    /**
     * ツモアガリ判定。
     * @return ツモアガリ可能なら ScoreResult、不可なら null
     */
    public ScoreCalculator.ScoreResult checkTsumoWin() {
        Player current = state.getCurrentPlayer();
        Hand hand = current.getHand();
        List<TileKind> closedKinds = hand.getClosedKinds();
        int meldCount = hand.getMelds().size();

        // アガリ形チェック（向聴数 == -1）
        if (shantenCalc.calculate(closedKinds, meldCount) != -1) {
            return null;
        }

        // 役判定
        TileKind winTile = hand.getTsumo().getKind();
        YakuEvaluator.WinContext context = buildWinContext(current, true);
        List<Yaku> yakuList = yakuEvaluator.evaluate(hand, winTile, true,
                state.getRoundWind(), current.getSeatWind(), context);

        if (yakuList.isEmpty()) return null;

        // ドラ計算
        int doraCount = countDora(hand);
        boolean isDealer = current.getSeatWind() == Wind.EAST;

        return scoreCalc.calculate(yakuList, hand, winTile, true, isDealer,
                state.getRoundWind(), current.getSeatWind(), doraCount);
    }

    /**
     * ロンアガリ判定。
     * @param claimer ロン宣言者
     * @param discardedTile 捨てられた牌
     * @return ロンアガリ可能なら ScoreResult、不可なら null
     */
    public ScoreCalculator.ScoreResult checkRonWin(Player claimer, Tile discardedTile) {
        Hand hand = claimer.getHand();

        // フリテン判定
        if (furitenChecker.isFuriten(claimer)) {
            return null;
        }

        // 仮に牌を追加して判定
        List<TileKind> testKinds = new ArrayList<>(hand.getClosedKinds());
        testKinds.add(discardedTile.getKind());
        int meldCount = hand.getMelds().size();

        if (shantenCalc.calculate(testKinds, meldCount) != -1) {
            return null;
        }

        // 役判定
        YakuEvaluator.WinContext context = buildWinContext(claimer, false);
        List<Yaku> yakuList = yakuEvaluator.evaluate(hand, discardedTile.getKind(), false,
                state.getRoundWind(), claimer.getSeatWind(), context);

        if (yakuList.isEmpty()) return null;

        int doraCount = countDora(hand);
        boolean isDealer = claimer.getSeatWind() == Wind.EAST;

        return scoreCalc.calculate(yakuList, hand, discardedTile.getKind(), false, isDealer,
                state.getRoundWind(), claimer.getSeatWind(), doraCount);
    }

    /**
     * リーチ宣言。
     */
    public void declareRiichi(Player player) {
        boolean isDouble = gameLog.currentRound().getActions().stream()
                .filter(a -> a.type() == GameLog.ActionType.DISCARD)
                .count() <= 3; // 最初の1巡以内
        player.declareRiichi(isDouble);
        player.subtractScore(1000);
        state.addRiichiStick();

        Map<String, Object> data = new HashMap<>();
        data.put("doubleRiichi", isDouble);
        gameLog.currentRound().addAction(GameLog.ActionType.RIICHI, player.getId(), data);
    }

    /**
     * ターンを次のプレイヤーに進める。
     */
    public void advanceTurn() {
        state.advanceTurn();
    }
    
    /**
     * ロンを見逃した（または和了できなかった）場合にフリテン状態を更新する。
     */
    public void registerRonMiss(Player player) {
        if (player.isRiichi()) {
            player.setRiichiFuriten(true);
        } else {
            player.setTemporaryFuriten(true);
        }
    }

    /**
     * 荒牌流局判定。
     */
    public boolean isExhaustiveDraw() {
        return state.getWall().isEmpty();
    }
    
    /**
     * 副露を処理する。パオの発生判定も行う。
     */
    public void callMeld(Player caller, Meld meld, List<Tile> fromHand, Player discarder) {
        caller.getHand().addMeld(meld, fromHand);
        // パオ（責任払い）の判定: 3つ目の役牌ポンなどで発生
        if (meld.getType() != MeldType.CHI && discarder != null) {
            long dragonPonCount = caller.getHand().getMelds().stream()
                .filter(m -> (m.getType() == MeldType.PON || m.getType().isKan()) && m.getKind().isDragon())
                .count();
            if (dragonPonCount == 3) { // 大三元確定
                caller.setPaoTargetId(discarder.getId());
            }
            long windPonCount = caller.getHand().getMelds().stream()
                .filter(m -> (m.getType() == MeldType.PON || m.getType().isKan()) && m.getKind().isWind())
                .count();
            if (windPonCount == 4) { // 大四喜確定
                caller.setPaoTargetId(discarder.getId());
            }
            long kanCount = caller.getHand().getMelds().stream()
                .filter(m -> m.getType().isKan())
                .count();
            if (kanCount == 4) { // 四槓子確定
                caller.setPaoTargetId(discarder.getId());
            }
        }
    }

    /**
     * 点数移動を計算し、各プレイヤーへの変化量を Map で返す。パオ（責任払い）も処理。
     */
    public Map<String, Integer> calculatePointTransfers(ScoreCalculator.ScoreResult result, Player winner, Player discarder) {
        Map<String, Integer> transfers = new HashMap<>();
        for (Player p : state.getPlayers()) {
            transfers.put(p.getId(), 0);
        }

        int totalScore = result.totalPoints();
        transfers.put(winner.getId(), totalScore);

        String paoId = winner.getPaoTargetId();
        boolean hasPao = (paoId != null && result.isYakuman());

        if (discarder == null) { // ツモ
            if (hasPao) {
                // パオが全額支払い
                transfers.put(paoId, -totalScore);
            } else {
                // 通常ツモ
                if (winner.getSeatWind() == Wind.EAST) {
                    // 親ツモ: 各子から 1/3
                    int each = result.basePoints() * 2;
                    each = ((each + 99) / 100) * 100;
                    for (Player p : state.getPlayers()) {
                        if (p != winner) transfers.put(p.getId(), -each);
                    }
                } else {
                    // 子ツモ: 親は 2倍、各子は 1倍
                    int parentPay = result.basePoints() * 2;
                    parentPay = ((parentPay + 99) / 100) * 100;
                    int childPay = result.basePoints();
                    childPay = ((childPay + 99) / 100) * 100;
                    for (Player p : state.getPlayers()) {
                        if (p != winner) {
                            transfers.put(p.getId(), p.getSeatWind() == Wind.EAST ? -parentPay : -childPay);
                        }
                    }
                }
            }
        } else { // ロン
            if (hasPao && !discarder.getId().equals(paoId)) {
                // パオと放銃者の折半
                int half = totalScore / 2;
                transfers.put(paoId, -half);
                transfers.put(discarder.getId(), -(totalScore - half));
            } else {
                // 放銃者が全額支払い
                transfers.put(discarder.getId(), -totalScore);
            }
        }

        return transfers;
    }

    // ── ヘルパー ──

    private YakuEvaluator.WinContext buildWinContext(Player player, boolean isTsumo) {
        return new YakuEvaluator.WinContext(
                player.isRiichi(),
                player.isDoubleRiichi(),
                player.isIppatsu(),
                false,  // rinshan - カン時に設定
                false,  // chankan
                isTsumo && state.getWall().isEmpty(),  // haitei
                !isTsumo && state.getWall().isEmpty(), // houtei
                false,  // tenhou
                false   // chiihou
        );
    }

    /**
     * ドラ枚数を数える。
     */
    private int countDora(Hand hand) {
        List<Tile> doraIndicators = state.getWall().getDoraIndicators(state.getKanCount());
        List<TileKind> doraTiles = doraIndicators.stream()
                .map(t -> getDoraFromIndicator(t.getKind()))
                .toList();

        int count = 0;
        // 門前牌のドラ
        for (Tile t : hand.getClosed()) {
            if (doraTiles.contains(t.getKind())) count++;
            if (t.isRedDora()) count++;
        }
        // ツモ牌
        if (hand.getTsumo() != null) {
            if (doraTiles.contains(hand.getTsumo().getKind())) count++;
            if (hand.getTsumo().isRedDora()) count++;
        }
        // 副露牌のドラ
        for (Meld m : hand.getMelds()) {
            for (Tile t : m.getTiles()) {
                if (doraTiles.contains(t.getKind())) count++;
                if (t.isRedDora()) count++;
            }
        }

        return count;
    }

    /**
     * ドラ表示牌からドラ牌を求める。
     * 数牌: 表示牌+1（9の次は1）、字牌: 東→南→西→北→東、白→發→中→白
     */
    private TileKind getDoraFromIndicator(TileKind indicator) {
        if (indicator.isNumeric()) {
            TileKind next = indicator.next();
            if (next != null) return next;
            // 9の次は1
            return switch (indicator.getType()) {
                case MAN -> TileKind.MAN_1;
                case PIN -> TileKind.PIN_1;
                case SOU -> TileKind.SOU_1;
                default -> throw new IllegalStateException();
            };
        }
        // 風牌
        return switch (indicator) {
            case TON -> TileKind.NAN;
            case NAN -> TileKind.SHA;
            case SHA -> TileKind.PEI;
            case PEI -> TileKind.TON;
            // 三元牌
            case HAKU -> TileKind.HATSU;
            case HATSU -> TileKind.CHUN;
            case CHUN -> TileKind.HAKU;
            default -> throw new IllegalArgumentException("Invalid indicator: " + indicator);
        };
    }

    // ── Getters ──

    public GameState getState() { return state; }
    public GameLog getGameLog() { return gameLog; }
}
