# 🀄 麻雀オンライン

オンライン対応4人打ちリーチ麻雀ゲーム。フレンド対戦・AI対戦・観戦モード搭載。

## ✨ 機能

- **対局ロジック** — 全役判定（役満含む）、ドラ、槓、リーチ、フリテン判定
- **AIアルゴリズム** — シャンテン数に基づく打牌最適化、役牌優先の初級〜中級レベルAI
- **マルチプレイヤー** — ルームID制のオンラインフレンド対戦、リアルタイム観戦モード
- **WebRTC P2P通信** — ゲームデータはP2Pで直接交換、サーバー負荷を軽減
- **牌譜再生** — 対局ログをJSONで保存、1打ごとに再現
- **カスタマイズ** — CSS変数による卓の色・テーマ変更

## 🏗️ 技術スタック

| レイヤー | 技術 |
|----------|------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Java 17, Spring Boot 3.2 |
| 通信 | WebSocket (STOMP) + WebRTC DataChannel |
| ホスティング | GitHub Pages (Frontend) / Render or Railway (Backend) |

## 📁 プロジェクト構成

```
anti-m-game/
├── backend/          # Spring Boot サーバー
│   ├── src/main/java/com/mahjong/
│   │   ├── model/    # データモデル (Tile, Hand, Wall, Player, GameState, GameLog)
│   │   ├── engine/   # ゲームエンジン (GameEngine, YakuEvaluator, ScoreCalculator, ShantenCalculator)
│   │   ├── ai/       # AI戦略 (BasicAiStrategy)
│   │   ├── room/     # ルーム管理 (Room, RoomManager)
│   │   ├── websocket/ # WebSocketコントローラー (Signaling, Room, Spectator)
│   │   ├── dto/      # データ転送オブジェクト
│   │   └── config/   # WebSocket/CORS設定
│   └── pom.xml
├── frontend/         # 静的フロントエンド
│   ├── index.html    # ロビー画面
│   ├── game.html     # 対局画面
│   ├── replay.html   # 牌譜再生
│   ├── css/          # スタイルシート
│   └── js/           # JAVAScript モジュール
└── .github/workflows/ # CI/CD
```

## 🚀 起動方法

### バックエンド
```bash
cd backend
./mvnw spring-boot:run
```
> Java 17以上が必要です。ポート8080で起動します。

### フロントエンド
```bash
cd frontend
# 任意のHTTPサーバーで起動
npx serve .
# または VS Code Live Server 等
```

## 🎮 遊び方

1. フロントエンドのロビー画面にアクセス
2. **「AI対戦」** でAI3人と即対局 or **「ルームを作成」** でフレンドを招待
3. ルームIDを共有して4人揃ったらゲーム開始
4. 空き枠はAIが自動補充

## 📝 ライセンス

MIT License
