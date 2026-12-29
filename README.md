## サーバー確認

## 機能
- グループの作成・一覧表示・参加（ニックネーム制）
- メンバー表示とメモの投稿
- 3秒ごとの自動更新

## 技術スタック
- React Native / Expo
- TypeScript
- react-dom / react-native-web（Web表示用）

## セットアップ
```bash
cd agile-app
npm install
```

Web対応のため、以下を追加インストール済みです。

```bash
npx expo install react-dom react-native-web
```

## 起動方法
先にAPIサーバー（デフォルト: `http://localhost:3001`）を起動してから、実行します。

```bash
npx expo start --web
```

接続先を変える（学校サーバーのIPアドレスを指定）:

```bash
const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';
```
