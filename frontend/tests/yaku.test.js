const fs = require('fs');

describe('Yaku Evaluator', () => {
    let engine;

    beforeAll(() => {
        global.window = {};
        const code = fs.readFileSync('./js/game/AiGameEngine.js', 'utf8');
        eval(code);
        const AiGameEngine = window.AiGameEngine || eval('AiGameEngine'); // Some environments keep it local
        engine = new AiGameEngine(4, 4, 'normal');
    });

    function createHand(kinds) {
        return kinds.map(k => ({ kind: k, id: Math.random(), isRed: false }));
    }

    test('Valid Pinfu', () => {
        const hand = createHand(['MAN_2', 'MAN_3', 'MAN_4', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'PIN_2', 'PIN_2']);
        const winTile = { kind: 'PIN_4', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === '平和')).toBe(true);
    });

    test('Invalid Pinfu (Has Koutsu)', () => {
        const hand = createHand(['MAN_2', 'MAN_2', 'MAN_2', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'PIN_2', 'PIN_2']);
        const winTile = { kind: 'PIN_4', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === '平和')).toBe(false);
    });

    test('Invalid Pinfu (Yakuhai Pair)', () => {
        const hand = createHand(['MAN_2', 'MAN_3', 'MAN_4', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'TON', 'TON']);
        const winTile = { kind: 'PIN_4', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === '平和')).toBe(false);
    });

    test('Valid Chanta', () => {
        const hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_7', 'PIN_8', 'PIN_9', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_9', 'SOU_9', 'TON', 'TON']);
        const winTile = { kind: 'TON', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === 'チャンタ')).toBe(true);
    });

    test('Invalid Chanta (inner shuntsu 456)', () => {
        const hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_9', 'SOU_9', 'TON', 'TON']);
        const winTile = { kind: 'TON', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === 'チャンタ')).toBe(false);
    });

    test('Valid Junchan', () => {
        const hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_7', 'PIN_8', 'PIN_9', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_7', 'SOU_8', 'SOU_9', 'SOU_9']);
        const winTile = { kind: 'SOU_9', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === '純チャン')).toBe(true);
    });

    test('Valid Honroutou', () => {
        const hand = createHand(['MAN_1', 'MAN_1', 'MAN_1', 'PIN_9', 'PIN_9', 'PIN_9', 'SOU_1', 'SOU_1', 'SOU_1', 'TON', 'TON', 'TON', 'NAN']);
        const winTile = { kind: 'NAN', id: Math.random(), isRed: false };
        const melds = [];
        const yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
        expect(yaku.some(y => y.name === '混老頭')).toBe(true);
    });
});
