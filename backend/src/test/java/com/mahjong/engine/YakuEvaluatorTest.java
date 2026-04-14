package com.mahjong.engine;

import com.mahjong.model.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class YakuEvaluatorTest {

    private YakuEvaluator evaluator;

    @BeforeEach
    void setUp() {
        evaluator = new YakuEvaluator();
    }

    private Hand createHand(TileKind... kinds) {
        Hand hand = new Hand();
        int id = 0;
        for (TileKind k : kinds) {
            hand.deal(new Tile(k, id++));
        }
        return hand;
    }

    @Test
    void testKokushiMusou() {
        Hand hand = createHand(
                TileKind.MAN_1, TileKind.MAN_9,
                TileKind.PIN_1, TileKind.PIN_9,
                TileKind.SOU_1, TileKind.SOU_9,
                TileKind.TON, TileKind.NAN, TileKind.SHA, TileKind.PEI,
                TileKind.HAKU, TileKind.HATSU, TileKind.CHUN, TileKind.CHUN
        );
        hand.tsumo(new Tile(TileKind.CHUN, 100)); // Win tile
        List<Tile> closed = hand.getClosedTiles();
        closed.remove(closed.size() - 1); // remove one CHUN so it's 13
        
        // This is a simplified test setup, you should adjust it based on real game flow
        List<Yaku> yakuList = evaluator.evaluate(hand, TileKind.CHUN, true, Wind.EAST, Wind.EAST, YakuEvaluator.WinContext.none());
        
        assertTrue(yakuList.contains(Yaku.KOKUSHI), "Kokushi Musou should be evaluated");
    }

    @Test
    void testPinfuTsumo() {
        // 234m 456p 678s 11z 23s (wait 1,4s) tsumo 4s
        Hand hand = createHand(
                TileKind.MAN_2, TileKind.MAN_3, TileKind.MAN_4,
                TileKind.PIN_4, TileKind.PIN_5, TileKind.PIN_6,
                TileKind.SOU_6, TileKind.SOU_7, TileKind.SOU_8,
                TileKind.TON, TileKind.TON, // Pair of East
                TileKind.SOU_2, TileKind.SOU_3 // Ryanmen wait
        );
        hand.tsumo(new Tile(TileKind.SOU_4, 100));
        
        List<Yaku> yakuList = evaluator.evaluate(hand, TileKind.SOU_4, true, Wind.SOUTH, Wind.WEST, YakuEvaluator.WinContext.none());
        
        assertTrue(yakuList.contains(Yaku.PINFU), "Pinfu should be evaluated");
        assertTrue(yakuList.contains(Yaku.MENZEN_TSUMO), "Menzen Tsumo should be evaluated");
    }
}
