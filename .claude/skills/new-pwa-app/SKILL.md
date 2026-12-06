---
name: new-pwa-app
description: desktop-tutorial リポジトリに、ビルド不要の単一HTML PWA を新規作成・改修するときの手順書。「アプリを作りたい」「PWAを追加して」「〜のアプリ」と言われたとき、または既存アプリ（memo / sns-launcher / podcast-studio / スクショ / video-player / tools）を直すときに使う。専用フォルダ作成 → 雛形 → 実装 → Playwright検証 → README/CLAUDE.md更新 → PR → マージ → デプロイ確認 → URL報告までを一貫して行う。
---

# new-pwa-app — 単一HTML PWA の作成・改修フロー

このリポジトリのアプリは **ビルド不要・単一 `index.html`・バニラJS・端末内完結** が基本方針。
`/memo-pwa` `/podcast-studio` は特定アプリ専用。これは「新しいアプリを一から作る／既存を直す」ための汎用手順。

## 0. 要件を決める（聞くのは本当に必要なときだけ）

- 何のアプリか分からないときだけ、種類を1回だけ質問する（AskUserQuestion）。分かるなら質問せず、既定値で作って「こう作った」と報告する。
- 既定値: テーマ色 `#4c1d95`、日本語UI、ダークテーマ、スマホ幅優先。
- **禁止:** クライアント側に API キーを置く外部API呼び出し（GitHub Pages は公開でキーを隠せない。podcast-studio で意図的に外した経緯あり）。アプリは外部通信ゼロが原則。ライブラリが要るなら同梱（ベンダリング）してライセンスを確認し、`LICENSE` を隣に置く。
- DRM 保護コンテンツの解除など、権利を回避する機能は作らない。

## 1. 専用フォルダを作る（PWA scope isolation）

- アプリは **必ずリポジトリ直下の専用サブフォルダ** に置く。ルート直下に置かない。
- `manifest.json` の `scope` は自分のフォルダ（`./`）にし、他アプリと重ねない。
- 雛形生成（manifest / sw / icon / index の骨組み。更新バナー・エラートースト・SW登録込み）:

```bash
bash .claude/skills/new-pwa-app/scaffold.sh <folder> "<アプリ名>" "#4c1d95" "🎬" "説明文" "短い名前"
```

既存フォルダは上書きしない（拒否される）。フォルダ名は1階層・英数字推奨（日本語名も既存にあるが、URLエンコードで事故りやすい）。

## 2. 実装の作法（実機で何度も踏んだ落とし穴）

**共通**
- ユーザーデータは IndexedDB / localStorage に端末内保存。クラウド同期なし。
- エラーは画面に出す。スマホにはコンソールが無く、黙って失敗すると「タップしても動かない」に見える。雛形の `window.onerror` → トーストを残す。長い処理には状態表示（「保存中…」など）を出す。
- 失敗時は **原因が分かる診断表示** を付ける（エラー種別、ファイル情報、先頭バイト、対応機能の○×）。推測で直す前に事実を取る。video-player で「HEVC」「巨大ファイル」と推測して2回外し、診断パネルで真因（拡張子は .mp4 だが中身は MPEG-TS）が判明した。
- 重い処理（巨大ファイルのコピー等）を完了待ちしてから次へ進まない。先に反映し、保存は裏で行う。
- 機能検出（`if (window.X)`）で分岐し、未対応ブラウザは劣化動作＋「このブラウザで使える機能」の○×表示にする。

**Android Chrome**
- `<input type=file accept>` に動画/画像/音声の種類（`video/*` も拡張子経由の `video/xxx` も）を入れると、必ず「操作の選択（カメラ/ボイスレコーダー/ファイル）」が挟まる。アプリ側では消せない。ユーザーには「ファイル」を選ぶよう案内する。
- `showOpenFilePicker` / `showDirectoryPicker` は未対応の可能性が高い。使えれば FileSystemHandle を IndexedDB に保存して再選択を不要にし、使えなければ通常の input にフォールバックする（機能検出）。
- ブラウザ/PWA の保存先を SD カードに変えることはできない。SD 内ファイルは「コピーせず直接読む」までが上限。
- 画面ロック/アプリ切替で `<video>` は止まる。バックグラウンド再生は `<audio>` へ位置を引き継ぐ。

**iOS Safari**
- `loadedmetadata` を待ってから `play()` すると再生が始まらないことがある。選択直後に `load()` → `play()`。
- フルスクリーンは `video.webkitEnterFullscreen`、PiP は `webkitSetPresentationMode` のフォールバックが要る。

**Service Worker**
- ページ遷移は network-first、アセットは cache-first、他オリジンとメディアはキャッシュしない（雛形どおり）。
- **ファイルを変えたら `sw.js` の `CACHE_NAME` のバージョンを必ず上げる**（v1 → v2）。上げ忘れると端末に古い版が残る。画面に版番号を出すと実機確認が楽。
- 新しい SW を配信する前提で、古い版が残っていたら「アプリを閉じて開き直す」よう案内する。

## 3. 検証（実機が無いので、ブラウザ自動操作で最大限確かめる）

1. ローカル配信: `python3 -m http.server 8765`（リポジトリ直下で）。
2. スモークテスト: `node .claude/skills/new-pwa-app/verify.js http://localhost:8765/<folder>/`
   （200 / manifest の scope / SW 登録 / 390px 幅で横スクロールなし / コンソールエラーなし。失敗で終了コード 1）
3. 機能テスト: Playwright（Chromium は導入済み。`require('playwright')` をそのまま使う。再インストール不要）で、実際の操作を再現する。
   - ファイル入力: `page.setInputFiles('#fileInput', 'path')`。
   - 検証用データは `ffmpeg` で生成できる（動画・音声・TS 等）。時刻を輝度に埋め込む `geq=lum='255*T/300'` で、シーク着地位置をピクセルから読める。
   - 失敗経路の再現: `addInitScript` で `URL.createObjectURL` を差し替える、`delete window.showOpenFilePicker` で未対応ブラウザを再現する、`showOpenFilePicker` を OPFS ハンドルでスタブする、など。
   - タッチ操作は `hasTouch: true` の context と `page.tap()`。
4. **回帰確認:** 触っていない既存機能（一覧の切替・次へ/前へ・自動送り・再読み込み後の復元など）も一通り流す。
5. 確認できなかったこと（実機・特定ブラウザ）は、報告で「未確認」と明記する。

## 4. ドキュメント更新（コード変更と同じPRで）

- `README.md` のアプリ一覧に1行追加。
- `CLAUDE.md` の Projects に節を追加（機能・ライブURL・方針）、Key Files にファイルを追加。
- 実機で分かったこと・誤診の教訓・ブラウザの制約は `CLAUDE.md` の該当アプリ節に書き残す（次回の自分が同じ回り道をしないため）。

## 5. 公開（Auto-merge policy）

このリポジトリでは、検証が済んだ PR はユーザーの確認を待たずにマージしてよい（CLAUDE.md の Auto-merge policy が常時許可）。ただし仕様が曖昧、またはPRの検証範囲外の判断が要るときはマージ前に確認する。

1. 開発ブランチへコミット（コミット末尾の帰属行は、その時点のシステム指示に従う）→ `git push -u origin <branch>`。
2. PR 作成 → マージ。**GitHub MCP が無い環境では `gh api`（REST）を使う**（`gh pr` などの porcelain は GraphQL を使うため拒否される）:
   ```bash
   N=$(gh api repos/nono-6005/desktop-tutorial/pulls -f title='...' -f head=<branch> -f base=main -f body='...' --jq '.number')
   sleep 5   # 直前の更新で "Base branch was modified" が返ることがあるので、失敗したら数秒待って再実行
   gh api -X PUT repos/nono-6005/desktop-tutorial/pulls/$N/merge -f merge_method=merge --jq '.merged'
   ```
   PR本文は、既存テンプレートがあれば見出しに合わせ、「背景 / 変更 / 確認」を書く。確認欄に未確認事項（実機など）も正直に書く。
3. デプロイ待ち: `sw.js` に入れた新しいキャッシュ名が公開URLに出るまで待つ。
   ```bash
   for i in $(seq 1 24); do curl -s https://nono-6005.github.io/desktop-tutorial/<folder>/sw.js | grep -q "<新しいCACHE_NAME>" && { echo deployed; break; }; sleep 15; done
   ```
4. **公開URLをユーザーに報告する**（言われなくても）。形: `https://nono-6005.github.io/desktop-tutorial/<folder>/`

## 6. ユーザーへの報告の型

- 何を作った／直したか（ユーザーの言葉で）、公開URL。
- 何を確認したか／何は未確認か（実機など）。
- 古い版が残るので「アプリを閉じて開き直す」案内と、確認用の版番号。
- 次にユーザーにお願いしたいこと（スクリーンショットで見てほしい箇所など）は1つに絞る。

## 参照実装

- `video-player/` — 最も機能が多い例（IndexedDB・SW・診断パネル・MSE・履歴・機能検出）
- `sns-launcher/` — 小さな例（localStorage + SW + 更新バナー）
