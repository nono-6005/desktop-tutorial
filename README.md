# desktop-tutorial

チュートリアル用PWAアプリ集。

## アプリ一覧

- [メモ](./memo/) — Markdown対応のローカルメモアプリ
- [SNS Quick Launcher](./sns-launcher/) — 複数SNSアカウントをワンクリックで開くランチャー
- [Podcast Studio](./podcast-studio/) — 複数トラック録音・ミックス＆AI処理ができるポッドキャスト編集アプリ
- [Screenshot Studio](./スクショ/) — ブラウザ内でスクリーンショット撮影・管理するアプリ
- [動画プレイヤー](./video-player/) — 端末内の動画を再生（続きから再生・速度変更・ABリピート・字幕・PiP・バックグラウンド再生・SDカード/フォルダ登録、オフライン対応）
- [Threadsデモ](./tools/) — 投稿・ツリー投稿の表示確認（localStorageにローカル保存、端末間同期なし）

メモ、SNS Launcher、Podcast Studio、Screenshot Studio、動画プレイヤーは独立したPWA（それぞれ専用のmanifest.json・Service Workerを持つ）です。
ホーム画面に追加する場合は、各アプリのURLを直接開いてから追加してください。
`tools/` はPWA化しておらず、通常のWebページとして動作します。セットアップ不要ですぐ使えます。
