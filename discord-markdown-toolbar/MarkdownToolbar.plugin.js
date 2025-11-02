/**
 * @name MarkdownToolbar
 * @author YourName
 * @description Discord用のMarkdownツールバーを追加するプラグイン
 * @version 1.0.0
 */

module.exports = class MarkdownToolbar {
  constructor() {
    // 定数定義
    this.DEBOUNCE_DELAY = 100;
    this.KEYBOARD_SEND_DELAY = 50;
    this.SELECTION_DELAY = 50;
    this.PLACEHOLDER_TEXT = 'テキスト';
    this.PLACEHOLDER_TEXT_LENGTH = 4;
    
    this.toolbarEnabled = true;
    this.observer = null;
    this.processedElements = new WeakSet();
    this.toolbarMap = new WeakMap();
    this.eventListenersMap = new WeakMap();
    this.passThroughEnterMap = new WeakMap();
    this.containerObserverMap = new WeakMap();
    this.css = `
      .discord-markdown-toolbar {
        display: flex;
        gap: 4px;
        padding: 8px 12px;
        background-color: transparent;
        border-radius: 8px;
        margin-bottom: 8px;
        z-index: 10;
        position: relative;
        box-shadow: 0 1px 0 rgba(4, 4, 5, 0.2), 0 1.5px 0 rgba(6, 6, 7, 0.05), 0 2px 0 rgba(4, 4, 5, 0.05);
        align-items: center;
        flex-wrap: wrap;
      }

      .markdown-toolbar-button {
        background: transparent;
        border: none;
        color: var(--interactive-normal);
        cursor: pointer;
        font-family: var(--font-display);
        font-size: 14px;
        font-weight: 600;
        padding: 6px 10px;
        border-radius: 3px;
        transition: all 0.15s ease;
        min-width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      }

      .markdown-toolbar-button:hover {
        background-color: var(--background-modifier-hover);
        color: var(--interactive-hover);
      }

      .markdown-toolbar-button:active {
        background-color: var(--background-modifier-active);
        color: var(--interactive-active);
      }

      .markdown-toolbar-button[title]:hover::after {
        content: attr(title);
        position: absolute;
        bottom: 100%;
        left: 50%;
        transform: translateX(-50%);
        background-color: var(--background-floating);
        color: var(--text-normal);
        padding: 8px 12px;
        border-radius: 4px;
        font-size: 14px;
        font-weight: 500;
        white-space: nowrap;
        pointer-events: none;
        margin-bottom: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        z-index: 1000;
        opacity: 0;
        animation: tooltipFadeIn 0.15s ease-out forwards;
        animation-delay: 0.5s;
      }

      @keyframes tooltipFadeIn {
        to {
          opacity: 1;
        }
      }

      .markdown-toolbar-button#bold {
        font-weight: 700;
      }

      .markdown-toolbar-button#italic {
        font-style: italic;
      }

      .markdown-toolbar-button#underline {
        text-decoration: underline;
      }

      .markdown-toolbar-button#strikethrough {
        text-decoration: line-through;
      }

      .markdown-toolbar-button#code svg,
      .markdown-toolbar-button#codeblock svg {
        width: 20px;
        height: 20px;
      }

      .markdown-toolbar-button#quote {
        padding-left: 6px;
        border-left: 2px solid var(--interactive-normal);
      }

      .markdown-toolbar-button#spoiler {
        background-color: var(--background-modifier-accent);
        border-radius: 3px;
      }

      .markdown-toolbar-separator {
        width: 1px;
        height: 20px;
        background-color: var(--background-modifier-accent);
        margin: 0 8px;
      }

      .markdown-toolbar-button#send {
        background-color: #5865f2;
        color: white;
        margin-left: 4px;
        padding: 6px 16px;
        min-width: auto;
        display: flex !important;
        align-items: center;
        gap: 4px;
      }

      .markdown-toolbar-button#send:hover {
        background-color: #4752c4;
        color: white;
      }

      .markdown-toolbar-button#send:active {
        background-color: #3c45a5;
      }

      .markdown-toolbar-button#send svg {
        width: 16px;
        height: 16px;
      }

      .markdown-toolbar-label {
        margin-left: 6px;
        font-size: 13px;
      }

      .markdown-toolbar-label.no-icon {
        margin-left: 0;
      }
    `;
  }

  start() {
    this.injectCSS();
    this.initializeToolbar();
  }

  stop() {
    this.removeAllToolbars();
    this.removeCSS();
  }

  injectCSS() {
    const style = document.createElement('style');
    style.id = 'markdown-toolbar-styles';
    style.textContent = this.css;
    document.head.appendChild(style);
  }

  removeCSS() {
    const style = document.getElementById('markdown-toolbar-styles');
    if (style) style.remove();
  }

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  processTextAreas = this.debounce(() => {
    const textareas = document.querySelectorAll('[data-slate-editor="true"]');
    textareas.forEach(textarea => {
      if (!this.processedElements.has(textarea) && !this.toolbarMap.has(textarea)) {
        const toolbar = this.createToolbar(textarea);
        if (toolbar) {
          this.processedElements.add(textarea);
          this.toolbarMap.set(textarea, toolbar);
          
          // Add Enter key handler
          const boundHandleKeyDown = this.handleKeyDown.bind(this);
          this.eventListenersMap.set(textarea, boundHandleKeyDown);
          textarea.addEventListener('keydown', boundHandleKeyDown, true);
        }
      }
    });
  }, this.DEBOUNCE_DELAY);

  handleKeyDown(e) {
    // Skip if composing (IME input)
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const editor = e.target;
      if (this.passThroughEnterMap.get(editor)) {
        this.passThroughEnterMap.set(editor, false);
        return; // allow default once
      }
      // Allow Enter to confirm active autocomplete/mention selection
      if (this.isAutocompleteActive()) {
        return;
      }
      // 既定は送信優先（Shift+Enterで改行）: 何もしない
    }
  }

  initializeToolbar() {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.observer = new MutationObserver((mutations) => {
      const relevantMutation = mutations.some(mutation => {
        if (mutation.type === 'childList') {
          const hasRelevantNodes = Array.from(mutation.addedNodes).some(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              return node.querySelector && (
                node.querySelector('[data-slate-editor="true"]') ||
                node.hasAttribute && node.hasAttribute('data-slate-editor')
              );
            }
            return false;
          });
          return hasRelevantNodes;
        }
        return false;
      });

      if (relevantMutation) {
        this.processTextAreas();
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false
    });

    this.processTextAreas();
  }

  removeAllToolbars() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    
    const toolbars = document.querySelectorAll('.discord-markdown-toolbar');
    toolbars.forEach(toolbar => {
      try {
        toolbar.remove();
      } catch (error) {
        console.debug('Failed to remove toolbar:', error);
      }
    });
    
    // Remove event listeners
    if (this.eventListenersMap) {
      this.eventListenersMap.forEach((handler, textarea) => {
        try {
          if (textarea.isConnected) {
            textarea.removeEventListener('keydown', handler, true);
          }
        } catch (error) {
          console.debug('Failed to remove event listener:', error);
        }
      });
    }
    
    // Disconnect container observers
    this.containerObserverMap.forEach((obs) => {
      try {
        obs.disconnect();
      } catch (error) {
        console.debug('Failed to disconnect container observer:', error);
      }
    });
    
    // Reset WeakMap/WeakSet (要素が削除されれば自動的にGCされる)
    this.processedElements = new WeakSet();
    this.toolbarMap = new WeakMap();
    this.eventListenersMap = new WeakMap();
    this.passThroughEnterMap = new WeakMap();
    this.containerObserverMap = new WeakMap();
  }

  createToolbar(textarea) {
    const formContainer = textarea.closest('form') || 
                         textarea.closest('[class*="form"]') ||
                         textarea.closest('[class*="channelTextArea"]');
    
    if (!formContainer) {
      console.debug('MarkdownToolbar: Form container not found');
      return null;
    }
    
    const existingToolbar = formContainer.parentElement?.querySelector('.discord-markdown-toolbar');
    if (existingToolbar) {
      return null;
    }

    const toolbar = document.createElement('div');
    toolbar.className = 'discord-markdown-toolbar';
    toolbar.setAttribute('data-toolbar-id', Date.now().toString());
    toolbar.setAttribute('role', 'toolbar');
    
    const buttons = [
      { id: 'bold', icon: 'B', title: '太字', markdown: '**', tag: 'strong' },
      { id: 'italic', icon: 'I', title: '斜体', markdown: '*', tag: 'em' },
      { id: 'underline', icon: 'U', title: '下線', markdown: '__', tag: 'u' },
      { id: 'strikethrough', icon: '', title: '打ち消し線', markdown: '~~', tag: 's' },
      { id: 'quote', icon: '>', title: '引用', markdown: '> ', singleSide: true },
      { id: 'code', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M8.5 7L3 12l5.5 5L10 15.5L6 12l4-3.5L8.5 7zm7 0L14 8.5L18 12l-4 3.5l1.5 1.5L21 12l-5.5-5z"/></svg>', title: 'コード', markdown: '`', tag: 'code', isHtml: true },
      { id: 'codeblock', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10l-2 2l2 2m8-4l2 2l-2 2m-3-7l-2 8"/></svg>', title: 'コードブロック', markdown: '```\n', endMarkdown: '\n```', multiline: true, isHtml: true },
      { id: 'spoiler', icon: '!', title: 'スポイラー', markdown: '||', tag: 'span' },
      { id: 'separator', isSeparator: true },
      { id: 'send', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>', title: '送信 (Enter)', isAction: true, isHtml: true }
    ];

    buttons.forEach(btn => {
      if (btn.isSeparator) {
        const separator = document.createElement('div');
        separator.className = 'markdown-toolbar-separator';
        toolbar.appendChild(separator);
        return;
      }
      
      const button = document.createElement('button');
      button.className = 'markdown-toolbar-button';
      button.type = 'button';
      if (btn.id) {
        button.id = btn.id;
      }
      if (btn.isHtml) {
        button.innerHTML = btn.icon;
      } else {
        button.textContent = btn.icon;
      }
      if (btn.title) {
        button.title = btn.title;
        button.setAttribute('aria-label', btn.title);
      }
      // Append text labels for non-B/I/U
      const needsLabel = !(btn.id === 'bold' || btn.id === 'italic' || btn.id === 'underline');
      if (needsLabel) {
        const label = document.createElement('span');
        label.className = 'markdown-toolbar-label';
        if (btn.id === 'send') label.textContent = '送信';
        else if (btn.id === 'quote') label.textContent = '引用';
        else if (btn.id === 'code') label.textContent = 'コード';
        else if (btn.id === 'codeblock') label.textContent = 'コードブロック';
        else if (btn.id === 'spoiler') label.textContent = 'スポイラー';
        else if (btn.id === 'strikethrough') label.textContent = '打ち消し線';
        else label.textContent = btn.title || '';
        if (!btn.isHtml && (!btn.icon || btn.icon.length === 0)) {
          label.classList.add('no-icon');
        }
        button.appendChild(label);
      }
      
      if (btn.isAction && btn.id === 'send') {
        button.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.sendMessage(formContainer);
        });
      } else {
        button.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.applyMarkdown(textarea, btn);
        });
      }
      
      toolbar.appendChild(button);
    });

    if (formContainer.parentElement) {
      formContainer.parentElement.insertBefore(toolbar, formContainer);
    } else {
      document.body.insertBefore(toolbar, document.body.firstChild);
    }
    
    // Observe container removal to cleanup
    const containerObserver = new MutationObserver(() => {
      if (!formContainer.isConnected || !textarea.isConnected) {
        try {
          const handler = this.eventListenersMap.get(textarea);
          if (handler && textarea.isConnected) {
            textarea.removeEventListener('keydown', handler, true);
          }
        } catch (error) {
          console.debug('Failed to remove event listener during cleanup:', error);
        }
        
        try {
          toolbar.remove();
        } catch (error) {
          console.debug('Failed to remove toolbar:', error);
        }
        
        this.processedElements.delete(textarea);
        this.toolbarMap.delete(textarea);
        this.eventListenersMap.delete(textarea);
        this.passThroughEnterMap.delete(textarea);
        
        const obs = this.containerObserverMap.get(textarea);
        if (obs) {
          try {
            obs.disconnect();
          } catch (error) {
            console.debug('Failed to disconnect container observer:', error);
          }
        }
        this.containerObserverMap.delete(textarea);
      }
    });
    containerObserver.observe(formContainer.parentElement || document.body, { childList: true, subtree: true });
    this.containerObserverMap.set(textarea, containerObserver);
    
    return toolbar;
  }

  simulateKeyboardInput(element, text) {
    // ペーストイベントを使用してテキストを挿入
    element.focus();
    try {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text/plain', text);
      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: dataTransfer,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(pasteEvent);
    } catch (error) {
      console.error('Failed to simulate keyboard input:', error);
      console.debug('Attempting fallback input method');
    }
  }

  sendMessage(formContainer) {
    const textarea = formContainer.querySelector('[data-slate-editor="true"]');
    if (!textarea) {
      console.error('Discord Markdown Toolbar: Textarea not found in form container');
      return;
    }

    // Method 1: Try to find and click the send button
    const sendButton = this.findSendButton(formContainer);
    if (sendButton) {
      this.triggerClick(sendButton);
      return;
    }

    // Method 2: Use keyboard shortcut as fallback
    this.sendViaKeyboard(textarea);
  }

  findSendButton(formContainer) {
    // More specific selectors for Discord's send button
    const selectors = [
      // Primary send button selector
      'button[type="submit"][aria-label*="Send"]',
      'button[type="submit"][aria-label*="送信"]',
      'button[aria-label="Send a message"]',
      'button[aria-label="メッセージを送信"]',
      // Alternative selectors
      '[class*="buttons"] button[type="submit"]',
      '[class*="button"][class*="lookFilled"]',
      // Last resort - any submit button in the form area
      'button[type="submit"]:not(.markdown-toolbar-button)'
    ];

    for (const selector of selectors) {
      const button = formContainer.querySelector(selector) || 
                     formContainer.parentElement?.querySelector(selector) ||
                     document.querySelector(`main ${selector}`);
      
      if (button && !button.disabled && button.offsetParent !== null) {
        return button;
      }
    }

    // Try to find button by checking SVG path
    const allButtons = formContainer.querySelectorAll('button');
    for (const button of allButtons) {
      const svg = button.querySelector('svg path[d*="M2.01 21L23 12"]');
      if (svg && !button.disabled && button.offsetParent !== null && !button.classList.contains('markdown-toolbar-button')) {
        return button;
      }
    }

    return null;
  }

  triggerClick(element) {
    if (!element || !element.isConnected) {
      console.debug('Cannot trigger click on disconnected element');
      return;
    }
    
    const events = [
      () => new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, buttons: 1 }),
      () => new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, view: window }),
      () => new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, buttons: 0 }),
      () => new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, buttons: 0, view: window }),
      () => new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, view: window })
    ];
    
    for (const createEvent of events) {
      try {
        element.dispatchEvent(createEvent());
      } catch (error) {
        console.debug('Failed to dispatch click event:', error);
      }
    }
  }

  sendViaKeyboard(textarea) {
    if (!textarea || !textarea.isConnected) {
      console.debug('Cannot send via keyboard: textarea not available');
      return;
    }
    
    textarea.focus();
    this.passThroughEnterMap.set(textarea, true);
    
    setTimeout(() => {
      if (!textarea.isConnected) {
        return;
      }
      
      try {
        const enterKeyDown = new KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window
        });
        const enterKeyUp = new KeyboardEvent('keyup', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window
        });
        textarea.dispatchEvent(enterKeyDown);
        textarea.dispatchEvent(enterKeyUp);
      } catch (error) {
        console.error('Failed to send message via keyboard:', error);
      }
    }, this.KEYBOARD_SEND_DELAY);
  }

  applyMarkdown(editor, button) {
    editor.focus();
    
    const selection = window.getSelection();
    const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    
    let textToInsert = '';
    let hasSelection = false;
    
    if (range && editor.contains(range.commonAncestorContainer) && range.toString()) {
      hasSelection = true;
      const selectedText = range.toString();
      
      if (button.singleSide) {
        const lines = selectedText.split('\n');
        textToInsert = lines.map(line => 
          line.startsWith(button.markdown) ? 
          line.substring(button.markdown.length) : 
          button.markdown + line
        ).join('\n');
      } else if (button.multiline) {
        textToInsert = button.markdown + selectedText + button.endMarkdown;
      } else {
        textToInsert = button.markdown + selectedText + button.markdown;
      }
      
      range.deleteContents();
    } else {
      if (button.singleSide) {
        textToInsert = button.markdown;
      } else if (button.multiline) {
        textToInsert = button.markdown + this.PLACEHOLDER_TEXT + button.endMarkdown;
      } else {
        textToInsert = button.markdown + this.PLACEHOLDER_TEXT + button.markdown;
      }
    }
    
    this.simulateKeyboardInput(editor, textToInsert);
    
    if (!hasSelection && !button.singleSide) {
      setTimeout(() => {
        if (!editor.isConnected) {
          return;
        }
        
        try {
          const sel = window.getSelection();
          const textNode = editor.querySelector('[data-slate-node="text"]');
          
          if (textNode && textNode.textContent.includes(this.PLACEHOLDER_TEXT)) {
            const textContent = textNode.textContent;
            const startIndex = textContent.lastIndexOf(this.PLACEHOLDER_TEXT);
            
            if (startIndex !== -1) {
              const range = document.createRange();
              try {
                range.setStart(textNode.firstChild || textNode, startIndex);
                range.setEnd(textNode.firstChild || textNode, startIndex + this.PLACEHOLDER_TEXT_LENGTH);
                sel.removeAllRanges();
                sel.addRange(range);
              } catch (error) {
                // Fallback selection method
                console.debug('Using fallback selection method:', error);
                try {
                  for (let i = 0; i < textToInsert.length; i++) {
                    sel.modify('move', 'backward', 'character');
                  }
                  
                  const placeholderStart = button.markdown.length;
                  for (let i = 0; i < placeholderStart; i++) {
                    sel.modify('move', 'forward', 'character');
                  }
                  
                  for (let i = 0; i < this.PLACEHOLDER_TEXT_LENGTH; i++) {
                    sel.modify('extend', 'forward', 'character');
                  }
                } catch (fallbackError) {
                  console.debug('Fallback selection method also failed:', fallbackError);
                }
              }
            }
          }
        } catch (error) {
          console.debug('Failed to select placeholder text:', error);
        }
      }, this.SELECTION_DELAY);
    }
  }
};

module.exports.prototype.isAutocompleteActive = function () {
  try {
    const selectors = [
      '[role="listbox"] [role="option"][aria-selected="true"]',
      '[role="listbox"] [aria-selected="true"]',
      '[class*="autocomplete"] [aria-selected="true"]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && (el.offsetParent !== null || (el.getClientRects && el.getClientRects().length > 0))) {
        return true;
      }
    }
  } catch (error) {
    console.debug('Failed to check autocomplete status:', error);
  }
  return false;
};
