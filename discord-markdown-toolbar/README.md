# Discord Markdown Toolbar

Discord用のMarkdownツールバーを追加する拡張機能です。Chrome拡張機能版とDiscord PCアプリ用のBetterDiscordプラグイン版があります。

## 機能

- Discordのテキスト入力エリアに書式設定用ツールバーを追加
- 以下のMarkdown記法をワンクリックで適用：
  - **太字** (B)
  - *斜体* (I)
  - __下線__ (U)
  - ~~打ち消し線~~ (S)
  - > 引用
  - `コード`
  - ```コードブロック```
  - ||スポイラー||

## インストール方法

### Chrome拡張機能版

1. Chrome拡張機能の管理ページ（chrome://extensions/）を開く
2. 「デベロッパーモード」を有効にする
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. このフォルダを選択

### Discord PCアプリ版（BetterDiscord）

1. [BetterDiscord](https://betterdiscord.app/)をインストール
2. Discordを起動し、設定を開く
3. 「BetterDiscord」→「Plugins」を選択
4. 「Open Plugins Folder」をクリック
5. `MarkdownToolbar.plugin.js`をプラグインフォルダにコピー
6. Discordの設定画面でプラグインを有効化

## 使い方

- テキストを選択してボタンをクリック：選択範囲にMarkdownを適用
- テキストを選択せずにボタンをクリック：プレースホルダーテキストと共にMarkdownを挿入
- すでに適用されているMarkdownを選択してボタンをクリック：Markdownを解除（トグル機能）

## 設定

### Chrome拡張機能版
拡張機能アイコンをクリックして、ツールバーのON/OFFを切り替えられます。

### BetterDiscord版
Discordの設定 → BetterDiscord → Pluginsから有効/無効を切り替えられます。

## 注意事項

- **BetterDiscordの使用について**: BetterDiscordは非公式のDiscord改造ツールです。Discord利用規約に違反する可能性があるため、使用は自己責任でお願いします。
- **セキュリティ**: このプラグインはローカルでのみ動作し、外部にデータを送信することはありません。