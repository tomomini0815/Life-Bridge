# プッシュ通知（アプリを閉じていても届く通知）のセットアップ

サブスクのリマインダーを Web Push で送信するための構成と、初回セットアップ手順です。

## 構成

| 役割 | 実体 |
|---|---|
| Service Worker（受信・表示） | `public/sw.js` |
| 購読の登録・保存（クライアント） | `src/services/PushService.ts` |
| 購読情報・設定・送信ログ（DB） | `supabase/migrations/create_push_notifications.sql` |
| 定期送信（15分ごと） | `supabase/functions/send-reminders/` ＋ pg_cron |
| 設定のサーバー同期 | `NotificationService.updateSettings` が `user_reminder_settings` に自動保存 |

送信タイミング: 各ユーザーの「通知時刻」（Asia/Tokyo）以降、その日に対象となる
リマインダー（支払日 − 通知日数 = 当日）を1回だけ送信します。重複は
`push_send_log` の一意制約で防止します。

## セットアップ手順（一度だけ）

### 1. VAPIDキーを生成

```bash
npx web-push generate-vapid-keys
```

表示された Public Key / Private Key を控えます（Private Key は秘密情報です。リポジトリには入れないでください）。

### 2. DBテーブルを作成

Supabase ダッシュボードの SQL Editor で
`supabase/migrations/create_push_notifications.sql` を実行します。

### 3. Edge Function をデプロイ

```bash
supabase functions deploy send-reminders
```

### 4. Secrets を設定

```bash
supabase secrets set VAPID_PUBLIC_KEY=<Public Key>
supabase secrets set VAPID_PRIVATE_KEY=<Private Key>
supabase secrets set VAPID_SUBJECT=mailto:admin@lifebridgeapp.jp
supabase secrets set CRON_SECRET=<ランダムな長い文字列>
```

### 5. 定期実行（pg_cron）を有効化

Supabase ダッシュボードで Database > Extensions から `pg_cron` と `pg_net` を有効化し、
マイグレーション末尾のコメントにある SQL の `<PROJECT_REF>` と `<CRON_SECRET>` を
置き換えて実行します。

### 6. クライアントの公開キーを設定

- ローカル: `.env` に `VITE_VAPID_PUBLIC_KEY=<Public Key>` を追加
- 本番: GitHub リポジトリの Secrets に `VITE_VAPID_PUBLIC_KEY` を追加
  （deploy ワークフローは既にこの値をビルドに渡します）

## 注意事項

- **iPhone**: Safari の通常タブでは通知APIが使えません。ホーム画面に
  追加したアプリ（PWA）から開いた場合のみプッシュが届きます。
- 通知を許可した端末ごとに購読が登録されます（複数端末対応）。
- アプリを開いている間は、従来のローカル通知とプッシュの両方が
  届く場合があります。
- 対象はサブスクリプションの支払いリマインダーです。タスク期限の
  リマインダーはイベントに具体的な日付がないため対象外です。
