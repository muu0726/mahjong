package com.mahjong.engine;

import com.mahjong.model.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class FuritenCheckerTest {

    private FuritenChecker furitenChecker;

    @BeforeEach
    void setUp() {
        furitenChecker = new FuritenChecker();
    }

    @Test
    void testNormalFuriten() {
        Player player = new Player("test", "Test", false);
        // Create a hand with 23s wait (waiting 1s, 4s)
        Hand hand = player.getHand();
        int id = 0;
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.TON, id++));
        hand.deal(new Tile(TileKind.TON, id++));
        hand.deal(new Tile(TileKind.SOU_2, id++));
        hand.deal(new Tile(TileKind.SOU_3, id++));
        
        // Put 1s in discard pile
        player.addDiscard(new Tile(TileKind.SOU_1, id++), false, false);
        
        assertTrue(furitenChecker.isFuriten(player), "Should be furiten because 1s is discarded");
    }

    @Test
    void testNotFuriten() {
        Player player = new Player("test", "Test", false);
        // Create a hand with 23s wait (waiting 1s, 4s)
        Hand hand = player.getHand();
        int id = 0;
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.MAN_1, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_2, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.PIN_8, id++));
        hand.deal(new Tile(TileKind.TON, id++));
        hand.deal(new Tile(TileKind.TON, id++));
        hand.deal(new Tile(TileKind.SOU_2, id++));
        hand.deal(new Tile(TileKind.SOU_3, id++));
        
        // Put 9s in discard pile
        player.addDiscard(new Tile(TileKind.SOU_9, id++), false, false);
        
        assertFalse(furitenChecker.isFuriten(player), "Should NOT be furiten because 9s is not a win tile");
    }
}
