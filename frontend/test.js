const fs = require('fs');

// Simple mock for browser environment
global.window = {};

// Load AiGameEngine
const code = fs.readFileSync('./js/game/AiGameEngine.js', 'utf8');
eval(code);

const AiGameEngine = window.AiGameEngine;
const engine = new AiGameEngine(4, 4, 'normal');

function createHand(kinds) {
    return kinds.map(k => ({ kind: k, id: Math.random(), isRed: false }));
}

let passCount = 0;
let failCount = 0;
function assert(name, condition, msg) {
    if (condition) {
        console.log(`[PASS] ${name}`);
        passCount++;
    } else {
        console.error(`[FAIL] ${name}`);
        console.error(`       ${msg}`);
        failCount++;
    }
}

console.log('--- Pinfu Tests ---');
let hand = createHand(['MAN_2', 'MAN_3', 'MAN_4', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'PIN_2', 'PIN_2']); // wait 1/4 pin (here using 4)
let winTile = { kind: 'PIN_4', id: Math.random(), isRed: false };
let melds = [];
let yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Valid Pinfu', yaku.some(y => y.name === '平和'), 'Expected Pinfu. Got: ' + JSON.stringify(yaku));

hand = createHand(['MAN_2', 'MAN_2', 'MAN_2', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'PIN_2', 'PIN_2']);
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Invalid Pinfu (Has Koutsu)', !yaku.some(y => y.name === '平和'), 'Expected NO Pinfu. Got: ' + JSON.stringify(yaku));

hand = createHand(['MAN_2', 'MAN_3', 'MAN_4', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_7', 'SOU_8', 'SOU_9', 'PIN_2', 'PIN_3', 'TON', 'TON']);
winTile = { kind: 'PIN_4', id: Math.random(), isRed: false };
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Invalid Pinfu (Yakuhai Pair)', !yaku.some(y => y.name === '平和'), 'Expected NO Pinfu. Got: ' + JSON.stringify(yaku));

console.log('--- Chanta Tests ---');
hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_7', 'PIN_8', 'PIN_9', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_9', 'SOU_9', 'TON', 'TON']);
winTile = { kind: 'TON', id: Math.random(), isRed: false };
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Valid Chanta', yaku.some(y => y.name === 'チャンタ'), 'Expected Chanta. Got: ' + JSON.stringify(yaku));

hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_4', 'PIN_5', 'PIN_6', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_9', 'SOU_9', 'TON', 'TON']);
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Invalid Chanta (inner shuntsu 456)', !yaku.some(y => y.name === 'チャンタ'), 'Expected NO Chanta. Got: ' + JSON.stringify(yaku));

hand = createHand(['MAN_1', 'MAN_2', 'MAN_3', 'PIN_7', 'PIN_8', 'PIN_9', 'SOU_1', 'SOU_2', 'SOU_3', 'SOU_7', 'SOU_8', 'SOU_9', 'SOU_9']);
winTile = { kind: 'SOU_9', id: Math.random(), isRed: false };
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Valid Junchan', yaku.some(y => y.name === '純チャン'), 'Expected Junchan. Got: ' + JSON.stringify(yaku));

console.log('--- Honroutou Tests ---');
hand = createHand(['MAN_1', 'MAN_1', 'MAN_1', 'PIN_9', 'PIN_9', 'PIN_9', 'SOU_1', 'SOU_1', 'SOU_1', 'TON', 'TON', 'TON', 'NAN']);
winTile = { kind: 'NAN', id: Math.random(), isRed: false };
yaku = engine._evaluateYaku([...hand, winTile], melds, winTile, false, '南', '東', [], {});
assert('Valid Honroutou', yaku.some(y => y.name === '混老頭'), 'Expected Honroutou. Got: ' + JSON.stringify(yaku));

console.log(`\nTotal: ${passCount + failCount}, Pass: ${passCount}, Fail: ${failCount}`);
if (failCount > 0) process.exit(1);
