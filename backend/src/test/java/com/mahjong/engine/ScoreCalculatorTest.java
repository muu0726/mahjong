package com.mahjong.engine;

import com.mahjong.model.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ScoreCalculatorTest {

    private ScoreCalculator scoreCalculator;

    @BeforeEach
    void setUp() {
        scoreCalculator = new ScoreCalculator();
    }

    @Test
    void testManganDealerRon() {
        // Childロン, 親放銃 -> 親は満貫なら12000点
        ScoreCalculator.ScoreResult result = scoreCalculator.calculate(
                List.of(Yaku.RIICHI, Yaku.PINFU, Yaku.SANSHOKU_DOUJUN), // 1+1+2 = 4 han
                new Hand(), // Empty hand for simplification in test
                TileKind.MAN_1,
                false, // not tsumo
                true, // dealer
                Wind.EAST,
                Wind.EAST,
                1 // 1 dora -> 5 han (Mangan)
        );

        assertEquals(5, result.han(), "Should be 5 han");
        assertEquals(12000, result.totalPoints(), "Dealer mangan ron should be 12000 points");
        assertEquals("満貫", result.pointsLabel());
    }
    
    @Test
    void testKiriageMangan() {
        // 30符4翻 = 切り上げ満貫 = 8000 (child ron)
        ScoreCalculator.ScoreResult result = scoreCalculator.calculate(
                List.of(Yaku.RIICHI, Yaku.PINFU, Yaku.TANYAO), // simplified as 3 han yaku list
                new Hand(), // Empty hand for simplification in test
                TileKind.MAN_1,
                false, // tsumo
                false, // not dealer
                Wind.EAST,
                Wind.SOUTH,
                0 // 0 extra dora
        );

        assertEquals(3, result.han(), "Should be 3 han");
        // Hand is empty, not tsumo, not pinfu -> fu becomes base 20 + 0 + 10 (concealed ron) = 30 fu -> rounded up to 30.
        // 3 han 30 fu = 1160 base points -> not kiriage mangan without 4 han.
        // Wait, my test said 3 han 30 fu is kiriage mangan? No, 4 han 30 fu is 1920!
        // So change to 4 han list.
        ScoreCalculator.ScoreResult result4han = scoreCalculator.calculate(
                List.of(Yaku.RIICHI, Yaku.PINFU, Yaku.SANSHOKU_DOUJUN), // 1+1+2 = 4 han
                new Hand(), // Empty hand -> pinfu ron -> 30 fu
                TileKind.MAN_1,
                false, // tsumo
                false, // not dealer
                Wind.EAST,
                Wind.SOUTH,
                0 // 0 extra dora
        );
        assertEquals(4, result4han.han());
        assertEquals(30, result4han.fu());
        assertEquals(8000, result4han.totalPoints(), "4 han 30 fu child ron should be 8000 points (Kiriage Mangan)");
    }
}
