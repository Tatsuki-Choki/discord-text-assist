// 定数定義
const DEBOUNCE_DELAY = 100; // MutationObserverのdebounce待機時間（ms）
const KEYBOARD_SEND_DELAY = 50; // キーボード送信の遅延時間（ms）
const SELECTION_DELAY = 50; // プレースホルダー選択の遅延時間（ms）
const PLACEHOLDER_TEXT = 'テキスト'; // プレースホルダーテキスト
const PLACEHOLDER_TEXT_LENGTH = 4; // 'テキスト'の文字数

// デフォルト値の定義（統一）
const DEFAULT_TOOLBAR_ENABLED = true;
const DEFAULT_ENTER_SENDS = false; // 改行優先モード

let toolbarEnabled = DEFAULT_TOOLBAR_ENABLED;
let enterSends = DEFAULT_ENTER_SENDS;
let observer = null;
const processedElements = new WeakSet();
const toolbarMap = new WeakMap();
const eventListenersMap = new WeakMap();
const passThroughEnterMap = new WeakMap(); // MapからWeakMapに変更
const containerObserverMap = new WeakMap(); // MapからWeakMapに変更

chrome.storage.sync.get(['toolbarEnabled', 'enterSends'], (result) => {
  // toolbarEnabled: 未設定時はtrue（デフォルト）
  toolbarEnabled = result.toolbarEnabled !== undefined ? !!result.toolbarEnabled : DEFAULT_TOOLBAR_ENABLED;
  // enterSends: 未設定時はfalse（改行優先）
  enterSends = result.enterSends !== undefined ? !!result.enterSends : DEFAULT_ENTER_SENDS;
  
  if (toolbarEnabled) {
    initializeToolbar();
  }
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.toolbarEnabled) {
    toolbarEnabled = changes.toolbarEnabled.newValue;
    if (toolbarEnabled) {
      initializeToolbar();
    } else {
      removeAllToolbars();
    }
  }
  if (changes.enterSends) {
    enterSends = !!changes.enterSends.newValue;
    updateModeIndicators();
  }
});

function debounce(func, wait) {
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

const processTextAreas = debounce(() => {
  const textareas = document.querySelectorAll('[data-slate-editor="true"], [role="textbox"][aria-multiline="true"]');
  textareas.forEach(textarea => {
    if (!processedElements.has(textarea) && !toolbarMap.has(textarea)) {
      const toolbar = createToolbar(textarea);
      if (toolbar) {
        processedElements.add(textarea);
        toolbarMap.set(textarea, toolbar);
        
        // Add Enter key handling
        eventListenersMap.set(textarea, handleKeyDown);
        textarea.addEventListener('keydown', handleKeyDown, true);
      }
    }
  });
}, DEBOUNCE_DELAY);

function handleKeyDown(e) {
  // Skip if composing (IME input)
  if (e.isComposing || e.keyCode === 229) {
    return;
  }
  if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const editor = e.target;
    // One-time passthrough (used by programmatic send)
    if (passThroughEnterMap.get(editor)) {
      passThroughEnterMap.set(editor, false);
      return; // allow default
    }
    // If mention/auto-complete suggestions are active with a selection, allow Enter to confirm it
    if (isAutocompleteActive()) {
      return;
    }
    // Newline priority mode: plain Enter inserts newline
    if (!enterSends && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      simulateKeyboardInput(editor, '\n');
    }
    // Send priority mode: allow default (Enter sends, Shift+Enter new line)
  }
}

function initializeToolbar() {
  if (observer) {
    observer.disconnect();
  }

  observer = new MutationObserver((mutations) => {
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
      processTextAreas();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: false,
    characterData: false
  });

  processTextAreas();
}

function removeAllToolbars() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  
  const toolbars = document.querySelectorAll('.discord-markdown-toolbar');
  toolbars.forEach(toolbar => toolbar.remove());
  
  // Remove event listeners
  eventListenersMap.forEach((handler, textarea) => {
    try {
      textarea.removeEventListener('keydown', handler, true);
    } catch (error) {
      // 要素が既に削除されている場合は無視
      console.debug('Failed to remove event listener:', error);
    }
  });
  
  // WeakMap/WeakSetはclear()がないため、個別に削除
  // 実際には要素が削除されれば自動的にGCされる
  containerObserverMap.forEach((obs) => {
    try {
      obs.disconnect();
    } catch (error) {
      console.debug('Failed to disconnect observer:', error);
    }
  });
  
  // Map系のクリアは不要（WeakMapは自動的にGCされる）
  // ただし、まだ参照が残っている可能性があるため、個別に削除を試みる
  processedElements.clear();
  toolbarMap.clear();
  eventListenersMap.clear();
}

function createToolbar(textarea) {
  // Find the main form container that includes both textarea and buttons
  const formContainer = textarea.closest('form') || 
                       textarea.closest('[class*="form"]') ||
                       textarea.closest('[class*="channelTextArea"]');
  
  if (!formContainer) {
    return null;
  }
  
  // Check if toolbar already exists in the form container area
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
    { id: 'everyone', icon: '', title: '@everyone メンション', isAction: true, isMention: true },
    { id: 'send', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>', title: '送信', isAction: true, isHtml: true }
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
    // Append text label for non-B/I/U buttons
    const needsLabel = !(btn.id === 'bold' || btn.id === 'italic' || btn.id === 'underline');
    if (needsLabel) {
      const label = document.createElement('span');
      label.className = 'markdown-toolbar-label';
      if (btn.isMention) {
        label.textContent = '@everyone';
      } else {
        label.textContent = btn.title || '';
      }
      if (!btn.isHtml && (!btn.icon || btn.icon.length === 0)) {
        label.classList.add('no-icon');
      }
      button.appendChild(label);
    }
    
    if (btn.isAction && btn.id === 'send') {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        sendMessage(formContainer);
      });
    } else if (btn.isAction && btn.id === 'everyone') {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        insertEveryoneMention(textarea);
      });
    } else {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        applyMarkdown(textarea, btn);
      });
    }
    
    toolbar.appendChild(button);
  });

  // Mode indicator (small text at right)
  const mode = document.createElement('span');
  mode.className = 'markdown-toolbar-mode';
  mode.textContent = enterSends ? '送信' : '改行';
  toolbar.appendChild(mode);

  // Insert toolbar before the form container (outside the text area)
  if (formContainer.parentElement) {
    formContainer.parentElement.insertBefore(toolbar, formContainer);
  } else {
    // Fallback: insert at the beginning of the body if no parent
    document.body.insertBefore(toolbar, document.body.firstChild);
  }
  
  // Observe container removal to cleanup
  const containerObserver = new MutationObserver(() => {
    if (!formContainer.isConnected || !textarea.isConnected) {
      try {
        const handler = eventListenersMap.get(textarea);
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
      
      processedElements.delete(textarea);
      toolbarMap.delete(textarea);
      eventListenersMap.delete(textarea);
      passThroughEnterMap.delete(textarea);
      
      const obs = containerObserverMap.get(textarea);
      if (obs) {
        try {
          obs.disconnect();
        } catch (error) {
          console.debug('Failed to disconnect container observer:', error);
        }
      }
      containerObserverMap.delete(textarea);
    }
  });
  containerObserver.observe(formContainer.parentElement || document.body, { childList: true, subtree: true });
  containerObserverMap.set(textarea, containerObserver);

  return toolbar;
}

function simulateKeyboardInput(element, text) {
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
    // フォールバック: 直接入力（DiscordのSlateエディタでは動作しない可能性がある）
    console.debug('Attempting fallback input method');
  }
}

function sendMessage(formContainer) {
  const textarea = formContainer.querySelector('[data-slate-editor="true"]');
  if (!textarea) {
    console.error('Discord Markdown Toolbar: Textarea not found in form container');
    return;
  }

  // Method 1: Try to find and click the send button
  const sendButton = findSendButton(formContainer);
  if (sendButton) {
    triggerClick(sendButton);
    return;
  }

  // Method 2: Use keyboard shortcut as fallback
  sendViaKeyboard(textarea);
}

function findSendButton(formContainer) {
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

function updateModeIndicators() {
  toolbarMap.forEach((toolbar) => {
    if (!toolbar || !toolbar.isConnected) return;
    let el = toolbar.querySelector('.markdown-toolbar-mode');
    if (!el) {
      el = document.createElement('span');
      el.className = 'markdown-toolbar-mode';
      toolbar.appendChild(el);
    }
    el.textContent = enterSends ? '送信' : '改行';
  });
}

function isAutocompleteActive() {
  try {
    // Look for a visible listbox/option pattern commonly used by Discord's suggestions
    const selectors = [
      '[role="listbox"] [role="option"][aria-selected="true"]',
      '[role="listbox"] [aria-selected="true"]',
      '[class*="autocomplete"] [aria-selected="true"]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && isVisible(el)) {
        return true;
      }
    }
  } catch (error) {
    console.debug('Failed to check autocomplete status:', error);
  }
  return false;
}

function isVisible(el) {
  return !!(el && (el.offsetParent !== null || (el.getClientRects && el.getClientRects().length > 0)));
}

function triggerClick(element) {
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

function sendViaKeyboard(textarea) {
  if (!textarea || !textarea.isConnected) {
    console.debug('Cannot send via keyboard: textarea not available');
    return;
  }
  
  textarea.focus();
  passThroughEnterMap.set(textarea, true);
  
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
  }, KEYBOARD_SEND_DELAY);
}

function insertEveryoneMention(editor) {
  editor.focus();
  
  // Insert @everyone at the current cursor position
  simulateKeyboardInput(editor, '@everyone ');
}

function applyMarkdown(editor, button) {
  editor.focus();
  
  // Get current selection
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
    
    // Delete the selected text first
    range.deleteContents();
    } else {
      // No selection
      if (button.singleSide) {
        textToInsert = button.markdown;
      } else if (button.multiline) {
        textToInsert = button.markdown + PLACEHOLDER_TEXT + button.endMarkdown;
      } else {
        textToInsert = button.markdown + PLACEHOLDER_TEXT + button.markdown;
      }
    }
  
  // Use the simulate keyboard input method
  simulateKeyboardInput(editor, textToInsert);
  
  // If we inserted placeholder text, try to select it
  if (!hasSelection && !button.singleSide) {
    setTimeout(() => {
      if (!editor.isConnected) {
        return;
      }
      
      try {
        const sel = window.getSelection();
        const textNode = editor.querySelector('[data-slate-node="text"]');
        
        if (textNode && textNode.textContent.includes(PLACEHOLDER_TEXT)) {
          const textContent = textNode.textContent;
          const startIndex = textContent.lastIndexOf(PLACEHOLDER_TEXT);
          
          if (startIndex !== -1) {
            const range = document.createRange();
            try {
              range.setStart(textNode.firstChild || textNode, startIndex);
              range.setEnd(textNode.firstChild || textNode, startIndex + PLACEHOLDER_TEXT_LENGTH);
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
                
                for (let i = 0; i < PLACEHOLDER_TEXT_LENGTH; i++) {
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
    }, SELECTION_DELAY);
  }
}
