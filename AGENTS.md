# Repository Guidelines

## Project Structure & Module Organization
- `discord-markdown-toolbar/`: Chrome/Edge 拡張のソース。
  - `manifest.json`: 拡張メタデータと権限。
  - `content.js`: ツールバー挿入・イベント処理の中核。
  - `popup.html`, `popup.js`, `styles.css`: ポップアップ UI とスタイル。
  - `icons/`: アイコン画像。
- `discord-markdown-toolbar/MarkdownToolbar.plugin.js`: BetterDiscord 用プラグイン版。

## Build, Test, and Development Commands
- ローカル実行: `chrome://extensions` で「デベロッパーモード」を有効にし、`discord-markdown-toolbar/` を「パッケージ化されていない拡張機能」として読み込み。
- パッケージ: `zip -r discord-markdown-toolbar.zip discord-markdown-toolbar`
- 依存なし・ビルド工程なし（素の JS/CSS/HTML）。

## Coding Style & Naming Conventions
- インデント: 2 スペース、セミコロンあり、末尾カンマなし。
- 文字列: JS はシングルクォート（JSON はダブル）。
- 命名: 変数/関数は lowerCamelCase、ファイルは kebab-case。
- セレクタは Discord の UI に限定・過剰マッチ回避。権限は最小限を維持。

## Testing Guidelines
- 自動テストは未導入。以下を手動確認:
  - ツールバーが各メッセージ欄に一度だけ挿入され、画面遷移後も維持。
  - 各ボタンが選択有無に応じて正しい Markdown を適用（太字/斜体/下線/打消し/引用/コード/コードブロック/スポイラー）。
  - 送信ボタンが確実に送信し、重複イベントが発生しない。
  - IME 入力や Enter 挙動（送信優先/改行優先トグル）が期待どおり。
  - コンソールエラーなし、パフォーマンス劣化なし。

## Commit & Pull Request Guidelines
- Conventional Commits を推奨: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `perf:`, `test:`。
- PR には説明、動作確認手順、差分のスクショ/GIF、関連 Issue のリンク、必要なら権限/UX 変更の明記を含める。
- 変更は小さく焦点化。不要な大規模リファクタは避ける。

## Security & Configuration Tips
- `manifest.json` の権限は Discord ドメイン＋`storage` のみに制限。
- ユーザーコンテンツの収集/送信は禁止。処理はクライアント内完結。
- セレクタ誤爆防止に、自前ノードへ識別属性（`data-toolbar-id` 等）を必ず付与。

## エージェント運用ルール
- 実装前の手順: 問題特定→要件定義→（必要なら調査）→計画→実装→検証。
- 問題特定: 現象/再現手順/期待結果/現状結果、影響範囲・関連ファイル・制約を整理。不明点は質問で解消。
- 要件定義: 目標/非目標、受け入れ基準、リスクとロールバック条件を明記。外部仕様が絡む場合は一次情報を調査し根拠を添付。
- 計画: 小さなステップに分解（常に1つが進行中）。影響大の変更はフラグや設定で切替可能に。
- 実装: 最小変更・可逆性重視。無関係な改修は避け、a11y/性能/権限を遵守。
- 検証: 変更箇所の最小検証→関連機能のスモークテスト。受け入れ基準を満たす証跡（手順/ログ/スクショ）を残す。
