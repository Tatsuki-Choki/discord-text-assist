## Discord Markdown Toolbar 導入マニュアル

### 概要
- 押しポイント: Enterキーでの誤送信を大幅に減らします。初期設定は「Enter=改行／Shift+Enter=送信」。ツールバー右端に現在のモード（改行/送信）を表示し、状況が一目で分かります。メンション候補選択中のみEnterで確定できるため、誤送信のリスクを最小化します。

### 導入手順（Chrome/Edge）
- Chrome: `chrome://extensions` を開き、右上の「デベロッパーモード」をON。
- Edge: `edge://extensions` を開き、「開発者モード」をON。
- 「パッケージ化されていない拡張機能を読み込む」→ リポジトリ内の `discord-markdown-toolbar` フォルダを選択。
- 拡張が一覧に表示されたらONになっているか確認。

### 基本の使い方
- Discordを開くと、入力欄の上にツールバーが表示されます。
- 文字を選択してボタンを押すと、その範囲にMarkdown（太字/斜体/下線/打ち消し線/引用/コード/コードブロック/スポイラー）が適用されます。未選択ならテンプレートが挿入されます。
- 送信方法は「Shift+Enter」またはツールバーの「送信」ボタン。右端ラベルで現在モードを確認できます（「改行」/「送信」）。

### Enter誤送信を防ぐ仕組み
- 既定は「改行優先」なので、通常のEnterは改行になります。
- メンション等のサジェストが出ていて選択中は、Enterで候補のみ確定（送信しない）。
- 送信優先へ切替えたい場合は拡張アイコンのポップアップで「Enterで送信」をONに変更可能。

### 設定（ポップアップ）
- 「ツールバーを有効化」: 表示/非表示を切替。
- 「Enterで送信」: ONで「Enter=送信／Shift+Enter=改行」、OFFで「Enter=改行／Shift+Enter=送信」。
- 初期設定はOFF（改行優先）です。

### トラブルシューティング
- ツールバーが出ない: Discordタブを再読み込み（Ctrl/⌘+R）、拡張がONか、URLが`discord.com`か確認。
- Enter挙動が違う: ポップアップ設定とツールバー右端のモード表示を確認。
- 動作が重い/二重適用: ブラウザ再起動。改善しなければ再現手順を共有ください。

### 任意（PCアプリ/BetterDiscord）
- BetterDiscordを導入後、設定 → BetterDiscord → Plugins → 「Open Plugins Folder」に `discord-markdown-toolbar/MarkdownToolbar.plugin.js` をコピーし有効化。
