# Task Share Application MVP

仕様書の工程比較・10秒記録・日別タイムラインを、Todoを中心に使える個人向けMVPに更新しました。認証前のため利用者IDは `demo-user` 固定です。

## 構成

```text
Next.js App Router (vinext)
  ├─ ホーム: 左 日別ログ、右 Todo / ワンクリック記録
  ├─ タイムライン: 週次・月次の未入力枠集計
  └─ マイ仕様書: 工程×人物マトリクスと工程別ルール
        └─ Route Handlers (JSON REST)
             └─ Cloudflare Workers → D1
```

- `src/app/page.tsx`: 3画面、日付ピッカー、Todo作成・記録、リマインドポップアップ
- `src/app/api/`: 工程、Todo、ログ、設定、週次／月次集計のAPI
- `src/lib/store.ts`: D1アクセスとNext単独開発時のメモリフォールバック
- `migrations/`: D1スキーマ、サンプルデータ、Todo・設定用の追加マイグレーション

## API

| Method / Path | 内容 |
| --- | --- |
| `GET /api/processes` | 工程比較データ |
| `GET /api/todos?date=YYYY-MM-DD` | 対象日のTodo、予定時間、完了状況 |
| `POST /api/todos` | 工程Todo複数件／カスタムTodoをまとめて追加 |
| `PATCH /api/todos/{id}` | Todoの予定時間（30分枠）を設定／解除 |
| `DELETE /api/todos/{id}` | Todoを削除 |
| `GET /api/logs?date=YYYY-MM-DD` | 日付でログを取得 |
| `POST /api/logs` | Todoに紐づく時間枠ログ（完了が既定、メモ任意） |
| `PATCH /api/logs/{id}` | ステータス、メモ、役立ち数を更新 |
| `GET /api/settings` / `PUT /api/settings` | リマインド間隔と30／60分枠設定 |
| `GET /api/alerts/summary?date=YYYY-MM-DD&interval=30` | 選択日、週、月の未入力枠数と実ログ件数 |

## D1スキーマ

- `processes`: 工程・公式／人物別基準・自分ルール
- `logs`: 作業記録、時間枠、Todo参照、`user_id`、`role`
- `todos`: `user_id`・対象日ごとの工程／カスタムタスクと予定枠
- `app_settings`: 利用者ごとのリマインド間隔と枠間隔
- `app_state`, `alerts`: 既存MVPの状態・将来のアラート拡張用

`0001_initial.sql`が初期スキーマ、`0002_seed.sql`が工程比較例とサンプルログ、`0003_daily_todos_and_settings.sql`がTodo・設定テーブルを追加し、`0004_todo_scheduled_time.sql`がTodoの予定開始時刻を追加します。`0003`は既存ログを保持したまま、カスタムTodoを参照できるようログテーブルを再作成します。

## 起動・D1更新

Node.js 20.19以上が必要です。初回は依存を入れ、CloudflareアカウントとD1を準備してください。

```sh
npm install
npx cf auth login
npx cf d1 create --name task-share-db
```

D1作成時に表示されたIDを`cloudflare.config.ts`の`bindings.d1({ name: "task-share-db" })`へ`id: "<D1 ID>"`として追加します。ローカルD1へ未適用のマイグレーションを適用して起動します。

```sh
npx cf d1 migrations apply <D1 ID> --local --dir ./migrations
npm run dev
```

アプリのURLは起動ログに表示されます。既存のローカルDBを使う場合は未適用マイグレーションをすべて適用してください。Todo予定枠は`0004`以降が必要です。マイグレーション未適用時は画面に警告を出し、開発用メモリ保存へ切り替えます。

本番D1にも同じIDでマイグレーションを適用してからデプロイします。

```sh
npx cf d1 migrations apply <D1 ID> --dir ./migrations
npm run deploy
```

### Cloudflare Workers Buildsを使う場合

このリポジトリは`cloudflare.config.ts`とvinextのデプロイCLIを使います。Git連携の設定は次のようにしてください。

- Root directory: `/`
- Build command: 空欄
- Deploy command: `npm run deploy`
- Preview command（プレビューを使う場合）: `npx vinext-cloudflare previews deploy`

`npm run deploy`がvinextのビルドとCloudflareへのデプロイを行うため、Build commandを別途設定しません。`npx wrangler deploy`はこのプロジェクトの`cloudflare.config.ts`を使わず、ビルド済みアセットも見つけられないため使用しません。なお、Workers Buildsが参照するGitブランチには`package.json`、`package-lock.json`、`cloudflare.config.ts`、`vite.config.ts`、`src/`、`migrations/`などをコミットしておく必要があります。

## 動作確認手順

```sh
curl 'http://localhost:5173/api/processes'
curl 'http://localhost:5173/api/todos?date=2026-12-12'
curl 'http://localhost:5173/api/logs?date=2026-12-12'
curl 'http://localhost:5173/api/settings'
curl 'http://localhost:5173/api/alerts/summary?date=2026-12-12&interval=30'
```

画面では、(1)日付を選び工程やカスタムTodoを追加、(2)Todo行の「時間未定」から予定枠を設定、(3)左の日別ログに予定タスクが表示されることを確認、(4)Todoを選び「このTodoを記録」、(5)30／60分へ切替、(6)タイムラインで週次／月次集計、(7)マイ仕様書で工程マトリクスとルールを確認、の順で確認できます。

## 仮定・制約

- 報告枠は平日9:00〜17:00、休憩なしと仮定。祝日や個人の勤務予定は未設定なので、その日の予定枠はすべて集計対象です。
- 未入力数は、予定済み枠のうち同じ枠内にログがない数として算出します。30分ログは60分表示時に該当する時間枠へまとめます。枠ごとに複数Todoを記録しても、未入力枠は1枠として数えます。
- 週次／月次は現在の週・月の平日9:00〜現在までを対象にし、未入力枠と実際のログ件数を別々に表示します。
- リマインドはアプリを開いている間に画面内バナーを出します。許可済みならブラウザ通知も出せますが、閉じたブラウザへ送るWeb Pushではありません。
- リマインド間隔はD1へ保存します。次回通知までの経過時刻は同じブラウザ内のlocalStorageに保存されます。
- 認証、複数人分離、休日カレンダー、Web Push配信、チーム公開、上司／人事連携は未実装です。
