# Discord Text Assist

Discord用のMarkdownツールバー拡張機能。Slack風のミニマルなデザインで、Enterキーの挙動をカスタマイズ可能。

## 特徴

- 🎨 **Slack風のミニマルデザイン** - 洗練されたUIで使いやすい
- ⌨️ **Enterキーの挙動カスタマイズ** - 改行優先/送信優先を切り替え可能
- 📝 **豊富なMarkdown記法** - 太字、斜体、コードブロック、スポイラーなど
- 🔧 **2つのバージョン** - Chrome拡張機能版とBetterDiscordプラグイン版

## インストール

### Chrome/Edge拡張機能版

1. このリポジトリをクローンまたはダウンロード
2. Chrome拡張機能の管理ページ（`chrome://extensions/`）を開く
3. 「デベロッパーモード」を有効にする
4. 「パッケージ化されていない拡張機能を読み込む」をクリック
5. `discord-markdown-toolbar`フォルダを選択

### BetterDiscordプラグイン版

1. [BetterDiscord](https://betterdiscord.app/)をインストール
2. Discordを起動し、設定を開く
3. 「BetterDiscord」→「Plugins」を選択
4. 「Open Plugins Folder」をクリック
5. `discord-markdown-toolbar/MarkdownToolbar.plugin.js`をプラグインフォルダにコピー
6. Discordの設定画面でプラグインを有効化

## 使い方

### Markdown記法の適用

- **テキストを選択してボタンをクリック**: 選択範囲にMarkdownを適用
- **テキストを選択せずにボタンをクリック**: プレースホルダーテキストと共にMarkdownを挿入
- **既に適用されているMarkdownを選択してボタンをクリック**: Markdownを解除（トグル機能）

### Enterキーの挙動設定

拡張機能のポップアップから設定可能：

- **改行優先モード（デフォルト）**: Enter = 改行、Shift+Enter = 送信
- **送信優先モード**: Enter = 送信、Shift+Enter = 改行

ツールバー右端に現在のモード（「改行」/「送信」）が表示されます。

## 対応するMarkdown記法

- **太字** (`**text**`)
- *斜体* (`*text*`)
- __下線__ (`__text__`)
- ~~打ち消し線~~ (`~~text~~`)
- > 引用 (`> text`)
- `コード` (`` `code` ``)
- ```コードブロック``` (` ```code``` `)
- ||スポイラー|| (`||text||`)
- @everyone メンション

## 技術仕様

- **Manifest V3** 対応
- **メモリリーク対策**: WeakMap/WeakSetを使用
- **エラーハンドリング**: 適切なエラーログとフォールバック処理
- **パフォーマンス**: debounceとMutationObserverによる最適化

## 注意事項

- **BetterDiscordの使用について**: BetterDiscordは非公式のDiscord改造ツールです。Discord利用規約に違反する可能性があるため、使用は自己責任でお願いします。
- **セキュリティ**: この拡張機能はローカルでのみ動作し、外部にデータを送信することはありません。

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## 貢献

プルリクエストやIssueを歓迎します！

