# 実装計画：選んだ終了時刻プリセットの強調表示

## Summary

- 何を変えるか: 終了予定時刻のプリセットボタンに、選択中であることが分かる強調（滴下係数ボタンと同じ枠のハイライトと「✓」）を付ける。
- なぜ変えるか: プリセットをタップしたあと、どのプリセットを選んだかが画面で分からないため（2026-12-23 ユーザー要望）。
- ユーザーに見える変化: 時刻欄の値とプリセットの時刻が同じ間だけ、そのボタンが強調される。±ボタン・時計盤・直接入力で別の時刻にすると消え、同じ時刻に戻すとまた付く。計算成功後に時刻欄が空になると消える。
- 実装しないこと: 選択状態の保存、「未設定」ボタンの強調、計算ロジックの変更。

## Key Changes

- 対象ファイル・領域: `app/src/app.js`、`app/src/style.css`、`app/src/index.html`、`app/src/service-worker.js`
- ロジック変更: `app.js` に `syncPresetSelection()` を追加し、`refreshEndTimeHelpers()` と `renderPresetButtons()` から呼ぶ。時刻欄の変更はすべて `refreshEndTimeHelpers()` を通るため、プリセット・±ボタン・時計盤・直接入力・計算後リセット・プリセット設定の保存で強調がそろう。`calc.js` は変更しない。
- UI変更: `.preset-button.is-selected` を `.factor-button.is-selected` と同じ見た目にする。各プリセットボタンに `aria-pressed` を付ける。360px以下ではボタンの左右余白を6pxにして「✓ 21:00」が1行に収まるようにする。
- ドキュメント更新: `specs/requirements.md`、`doc/architecture/overview.md`、`doc/architecture/tech-stack.md`、`README.md`、`doc/operations/handover.md`、`doc/operations/Next-Agent-Prompt.md`、`todo/now.md`
- 既存挙動で維持するもの: 2026-12-19 の終了予定時刻入力欄の見た目修正（v7）、プリセットの `localStorage` 保存、滴下係数の選択表示、計算と入力リセット。

## PWA更新確認

- [x] `app/src/` のキャッシュ対象ファイル（`index.html`、`style.css`、`app.js`）を変更する。
- [x] PWA更新は必要。
- [x] `app/src/service-worker.js` の `CACHE_NAME` を `tenteki-timer-v8` に上げる。
- [x] 追加・削除・リネームした静的ファイルはないため、`ASSETS` は変更しない。
- [x] 旧キャッシュ削除条件が `tenteki-timer-` prefix に限定されていることを確認した。
- [ ] v7導入済み状態からv8へ更新できることを確認する（GitHub Pages反映後、実機）。
- [ ] 更新後、オフラインで表示・計算できることを確認する。

## Test Plan

- ロジックテスト: `calc.js` は変更しないため、既存の `app/tests/calculation-test.html` の結果は変わらない。
- 構文確認: `node --check app/src/app.js`、`node --check app/src/calc.js`、`node --check app/src/service-worker.js`、`git diff --check` を実行し成功。
- ブラウザ確認（jsdom、13項目成功）: 初期は強調なし／09:00・21:00タップで該当だけ強調／＋10分で消える／−10分で戻ると付く／直接入力（input・change）で一致・不一致／時計盤で21:00を決定すると強調／計算成功後のリセットで消える／プリセットの時刻を保存し直すと一致しなくなったボタンの強調が消える／同じ時刻のプリセットは両方強調／滴下係数の選択表示は変わらない。
- スマホ幅確認: 320px / 360px幅、ライト / ダークで「✓ 21:00」が1行に収まるか実機で確認する。
- オフライン確認: v8更新後に実機で確認する。

## Documentation Plan

- [x] `specs/requirements.md` に選択表示の仕様と改訂履歴を追加する。
- [x] `doc/architecture/overview.md` のUI機能一覧とキャッシュ名を更新する。
- [x] `doc/architecture/tech-stack.md` のキャッシュ名を更新する。
- [x] `doc/architecture/01_implementation-plan.md` は更新不要（MVP計画のため）。
- [x] `todo/now.md` を更新する。
- [x] `doc/operations/handover.md` と `doc/operations/Next-Agent-Prompt.md` のキャッシュ名を更新する。

## Assumptions

- 前提: 強調は時刻欄の値から決める（2026-12-23 ユーザー決定：「時刻が同じ間だけ強調」）。
- 制約: 選択状態は保存しない（入力値を永続保存しない方針のため）。
- 未決事項: なし。

## Review Checklist

- [x] PWA更新確認が `必要` と理由付きで明記されている。
- [x] 既存バージョンから新バージョンへの更新確認がテスト計画に入っている。
- [x] 永続保存禁止、外部通信禁止、医療判断代替表現禁止に反していない。
- [x] 固定した `now` で確認すべきロジックの変更はない。
- [x] 正本文書と `todo/` の更新が計画されている。
