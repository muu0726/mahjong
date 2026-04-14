const WebSocket = require('ws');
const ws = new WebSocket('ws://localhost:8080/ws/websocket');

const playerId = 'test-player';
console.log('Connecting...');

ws.on('open', () => {
    console.log('WS OPEN');
    ws.send(`CONNECT\naccept-version:1.2\nheart-beat:10000,10000\nplayerId:${playerId}\n\n\0`);
});

ws.on('message', (data) => {
    const msg = data.toString();
    console.log('RECV:', msg);
    
    if (msg.startsWith('CONNECTED')) {
        console.log('=> Subscribing to /user/queue/room');
        ws.send(`SUBSCRIBE\nid:sub-0\ndestination:/user/queue/room\n\n\0`);
        
        console.log('=> Sending room create');
        ws.send(`SEND\ndestination:/app/room/create\ncontent-type:application/json\n\n${JSON.stringify({
            playerId: playerId,
            playerName: 'TestUser',
            aiAutoFill: true,
            allowSpectators: false
        })}\0`);
    }
});

ws.on('error', console.error);
ws.on('close', console.log);
