# AGENTS.md

## このリポジトリについて

- このプロジェクトは、仕様、設計、意思決定、現在進行、実装、運用が混ざらないように構成する。
- `AGENTS.md` を既定の AI 運用正本として扱う。
- 点滴タイマーは、HTML / CSS / JavaScript のみで作る静的PWAである。
- 個人情報、入力履歴、計算履歴を保存しない方針を守る。

## 最初に読むもの

- `README.md`
- `specs/requirements.md`
- `doc/architecture/overview.md`
- `doc/architecture/tech-stack.md`
- `doc/architecture/01_implementation-plan.md`
- `todo/now.md`

## 正本の扱い

- 要件は `specs/requirements.md` を正本とする。
- アーキテクチャは `doc/architecture/overview.md` を正本とする。
- 技術スタックは `doc/architecture/tech-stack.md` を正本とする。
- ルート直下の `tenteki-timer-*.md` は初期作成時の元文書であり、今後の更新先にしない。

## 実装場所

- 実装本体は `app/src/` 配下に置く。
- ロジック確認用の静的テストは `app/tests/` 配下に置く。
- GitHub Pages公開元はリポジトリルート、アプリURLは `/<repo>/app/src/` とする。
- PWAの `start_url`、`scope`、Service Workerのキャッシュ対象は `app/src/` 配下で相対パスが成立する形にする。

## 作業ルール

- 変更は最小限にし、現在の repo 構造に合わせる。
- 実データや生成物は、明確なユーザー意図なしに編集しない。
- 振る舞い、パス、コマンドを変えたら、正本文書と `todo/` の必要箇所も更新する。
- 新しい実装計画を作る場合は `doc/architecture/00_plan-template.md` を使う。
- 実装計画には必ず `PWA更新確認` を入れ、PWA更新が必要か不要かを理由付きで明記する。
- `app/src/` のキャッシュ対象ファイルを変更する計画では、Service Workerのキャッシュ名更新、`ASSETS` 更新要否、既存バージョンから新バージョンへの更新確認、オフライン表示・計算確認を計画に含める。
- 推測コマンドではなく repo 固有の実コマンドを優先する。
- MVPではReact、ビルドツール、外部API、DB、ブラウザ保存APIを追加しない。例外として、ユーザー決定（2026-12-18）により終了時刻プリセット3つの時刻だけ `localStorage` に保存する。
- 医療判断を代替する表現をUIやドキュメントに入れない。
- UIには「自然滴下の計算補助です。指示・施設ルールに従って確認してください。」を表示する。
- 計算ロジックはDOMから分離し、固定した `now` を渡して確認できる形にする。

## 外部ドキュメント確認

- コード生成、セットアップ手順、ライブラリ/APIドキュメント確認が必要な場合は Context7 を使う。
- Context7 は `mcp__context7__resolve-library-id` で対象を解決してから、`mcp__context7__query-docs` で確認する。
- MVPでは外部ライブラリを追加しない。Web API確認が必要な場合だけ、Service Worker、Cache API、Web App Manifestなどの仕様確認に使う。

## 保存と通信の禁止

- 患者名、部屋番号、患者ID、診療情報、メモの入力欄を追加しない。
- 残量、終了予定時刻、滴下係数、計算結果、利用履歴を永続保存しない。
- `localStorage`、`sessionStorage`、`IndexedDB`、Cookieは使わない。唯一の例外は終了時刻プリセット3つ（`HH:MM` または空欄）を `localStorage` のキー `tenteki-timer.endTimePresets.v1` に保存することで、入力値・計算結果・履歴は保存しない。
- 外部API、ログ収集、認証、DB、本番接続を追加しない。
- Cache APIはService Workerがアプリ本体ファイルをオフライン利用する目的に限って使う。

## 触る場所と注意点

- 通常の実装変更は `app/src/`、`app/tests/`、必要な正本文書、`todo/` に限定する。
- `archive/` は元文書の保管場所として扱い、更新しない。
- `data/inputs/`、`app/outbox/`、`logs/` は、明確な目的がある場合以外は触らない。
- `app/tmp/` は一時作業用とし、成果物の正本にしない。

## 現時点の検証

- ロジック確認は `app/tests/calculation-test.html` をブラウザで開く方式にする。
- 構文確認は `node --check app/src/app.js`、`node --check app/src/calc.js`、`node --check app/src/service-worker.js` を使う。
- 差分確認は `git diff --check` を使う。
- Service Worker確認は `file://` ではなく、`app/src/` をローカルHTTPサーバーで配信して行う。
- 手動確認項目は `doc/architecture/01_implementation-plan.md` のフェーズ6、フェーズ9に従う。
