# LifeBridge プッシュ通知セットアップガイド

アプリを閉じていてもサブスクのリマインダーが届くようにするための、初回だけのセットアップ手順です。
作業場所は3つだけです：**Macのターミナル**、**Supabaseの管理画面**、**GitHub**。目安は30〜45分です。

> 先に全体像：コード側（アプリ・送信プログラム・SQLファイル）は用意済みです。
> あなたにやってもらうのは「用意したものを、あなたのアカウントに登録する」作業だけです。
> 途中でつまずいたら、その画面のスクリーンショットを送ってください。

---

## ステップ0：言葉の説明（30秒）

- **VAPIDキー**：プッシュ通知を送るための「送信者の鍵」。公開キー（Public）と秘密キー（Private）のペアです
- **Edge Function**：Supabase上で動く小さなプログラム。今回は「送信係」です
- **pg_cron**：Supabaseの中で「15分ごとに送信係を呼ぶ」ための目覚まし時計です
- **プロジェクトID（Project ref）**：あなたのSupabaseプロジェクトの識別子。管理画面のURLにも出てきます

---

## ステップ1：VAPIDキーを作る（Macのターミナル）

1. Macで「ターミナル」を開きます（Spotlightで「ターミナル」と検索）
2. 次のコマンドを貼って Enter：

```bash
npx web-push generate-vapid-keys
```

3. このような2つのキーが表示されます：

```
Public Key:
Bxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

Private Key:
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

4. **両方をメモ帳などに控えてください**
   - Public Key はあとで2か所（ステップ4と6）で使います
   - **Private Key は秘密情報です。人に送ったり、GitHubに上げたりしないでください**（ステップ4でSupabaseにだけ登録します）

参考: [web-push ライブラリ（GitHub）](https://github.com/web-push-libs/web-push)

---

## ステップ2：Supabaseにテーブルを作る

1. [Supabaseダッシュボード](https://supabase.com/dashboard) を開き、LifeBridgeのプロジェクトを選びます
2. 左メニューの **SQL Editor** を開き、**+ New query** を押します
3. 次のファイルを開いて、内容を全部コピーし、SQL Editorに貼ります：
   [create_push_notifications.sql（GitHub）](https://github.com/tomomini0815/Life-Bridge/blob/fix/reminder-notifications/supabase/migrations/create_push_notifications.sql)
   （ファイル右上の「Copy raw file」ボタンを使うと確実です）
4. 右下の **Run** を押します。「Success」と出れば完了です

これで `push_subscriptions`（端末の購読情報）、`user_reminder_settings`（通知設定）、
`push_send_log`（送信済み記録）の3テーブルができます。

参考: [Supabase SQL Editor の使い方](https://supabase.com/docs/guides/database/sql-editor)

---

## ステップ3：送信プログラム（Edge Function）をデプロイ

Macのターミナルで作業します。Supabase CLIという道具を使います。

1. CLIをインストール（Homebrewがある場合）：

```bash
brew install supabase/tap/supabase
```

※ Homebrewが無い場合は、先に [Homebrew公式](https://brew.sh/ja/) のコマンドで入れてください

2. ログインします：

```bash
supabase login
```

ブラウザが開くので、表示される手順でアクセストークンを発行してターミナルに貼ります
（トークンは [Account > Access Tokens](https://supabase.com/dashboard/account/tokens) からも発行できます）

3. LifeBridgeのフォルダに移動し、プロジェクトと紐づけます：

```bash
cd <Life-Bridgeのフォルダ>
supabase link --project-ref <プロジェクトID>
```

プロジェクトIDは、Supabase管理画面のURL `https://supabase.com/dashboard/project/xxxxx/...` の
`xxxxx` の部分です（Settings > General > Reference ID でも確認できます）

4. デプロイします：

```bash
supabase functions deploy send-reminders
```

「Deployed Functions: send-reminders」と出れば完了です。

参考: [Supabase CLI の導入](https://supabase.com/docs/guides/local-development/cli/getting-started) ／
[Edge Functions のデプロイ](https://supabase.com/docs/guides/functions/deploy)

---

## ステップ4：秘密情報をSupabaseに登録する

管理画面から登録する方法です。

1. [Supabaseダッシュボード](https://supabase.com/dashboard) でプロジェクトを開きます
2. 左下の歯車 **Project Settings** → **Edge Functions** を開きます
   （画面によっては Edge Functions のページ内に **Secrets** タブがあります）
3. **Add new secret** で、次の4つを1つずつ登録します：

| 名前 | 値 |
|---|---|
| `VAPID_PUBLIC_KEY` | ステップ1の Public Key |
| `VAPID_PRIVATE_KEY` | ステップ1の Private Key |
| `VAPID_SUBJECT` | `mailto:admin@lifebridgeapp.jp` |
| `CRON_SECRET` | **自分で決める長い合言葉**（例：英数字32文字以上。ステップ5でも同じものを使います） |

参考: [Edge Functions の Secrets 管理](https://supabase.com/docs/guides/functions/secrets)

---

## ステップ5：15分ごとの自動実行をONにする

1. 管理画面の左メニュー **Database** → **Extensions** を開きます
2. 検索で `pg_cron` を有効化、同じく `pg_net` も有効化します
3. **SQL Editor** で新しいクエリを作り、次のSQLを実行します。
   `<プロジェクトID>` と `<CRON_SECRET>` は自分のものに置き換えてください
   （CRON_SECRET はステップ4で決めた合言葉と完全に同じもの）：

```sql
select cron.schedule(
  'send-reminders-every-15min',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://<プロジェクトID>.supabase.co/functions/v1/send-reminders',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "<CRON_SECRET>"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
```

参考: [pg_cron のドキュメント](https://supabase.com/docs/guides/database/extensions/pg_cron)

---

## ステップ6：GitHubに公開キーを登録する

アプリ側がプッシュ購読に使う公開キーを、本番ビルドに渡すための登録です。

1. [GitHubのシークレット設定（Life-Bridge）](https://github.com/tomomini0815/Life-Bridge/settings/secrets/actions) を開きます
2. **New repository secret** を押します
3. Name に `VITE_VAPID_PUBLIC_KEY`、Secret にステップ1の **Public Key** を貼って **Add secret**

> 補足：このキーをビルドに渡すためのワークフロー変更（deploy.yml）は、
> GitHub認証の権限追加（workflow スコープ）が要るため Muse 側で保留中です。
> 反映のときに一度だけデバイス認証をお願いします。

参考: [GitHub Actions のシークレット](https://docs.github.com/ja/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)

---

## ステップ7：動作確認

前提：このブランチが本番に反映され、ステップ6まで終わっていること。

1. 本番サイト https://lifebridgeapp.jp を開いてログイン
2. 「サブスク・リマインダー管理 → リマインダー設定」で通知を許可し、リマインダーをON
3. Supabase管理画面の **Table Editor** → `push_subscriptions` を開き、自分の行が1件増えていれば購読登録OK
4. テスト送信：支払日が「今日から3日後」のサブスクを1件登録しておくと、
   通知時刻（初期設定9:00）を過ぎたタイミングで、その日のうちにプッシュが届きます
   （送信係は15分ごとにチェックします）
5. 送信されたかどうかは Table Editor の `push_send_log` に記録が増えることでも確認できます

---

## うまくいかないとき

| 症状 | 確認ポイント |
|---|---|
| `push_subscriptions` に行が増えない | 通知の許可状態／リマインダーがONか／本番ビルドに公開キーが入っているか（ステップ6） |
| 購読はあるのに届かない | ステップ4のSecretsの綴り／ステップ5のCRON_SECRETが一致しているか／Edge Functions の Logs（管理画面） |
| iPhoneで届かない | Safariの通常タブでは通知不可です。共有メニュー→「ホーム画面に追加」したアプリから開いてください |
| 通知時刻になっても来ない | 送信は15分間隔のチェックなので最大15分ほど遅れます。`user_reminder_settings` に自分の行があるかも確認を |

公式ドキュメント: [Supabase Edge Functions](https://supabase.com/docs/guides/functions) ／
[Web Push の仕組み（MDN）](https://developer.mozilla.org/ja/docs/Web/API/Push_API)
