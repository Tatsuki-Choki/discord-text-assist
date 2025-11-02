// デフォルト値の定義（content.jsと統一）
const DEFAULT_TOOLBAR_ENABLED = true;
const DEFAULT_ENTER_SENDS = false; // 改行優先モード

const toggleSwitch = document.getElementById('toggleSwitch');
const enterToggle = document.getElementById('enterToggle');

chrome.storage.sync.get(['toolbarEnabled', 'enterSends'], (result) => {
  // toolbarEnabled: 未設定時はtrue（デフォルト）
  const enabled = result.toolbarEnabled !== undefined ? !!result.toolbarEnabled : DEFAULT_TOOLBAR_ENABLED;
  // enterSends: 未設定時はfalse（改行優先）
  const enter = result.enterSends !== undefined ? !!result.enterSends : DEFAULT_ENTER_SENDS;
  
  toggleSwitch.classList.toggle('active', enabled);
  enterToggle.classList.toggle('active', enter);
});

toggleSwitch.addEventListener('click', () => {
  const isActive = toggleSwitch.classList.contains('active');
  const newState = !isActive;
  toggleSwitch.classList.toggle('active', newState);
  chrome.storage.sync.set({ toolbarEnabled: newState });
});

enterToggle.addEventListener('click', () => {
  const isActive = enterToggle.classList.contains('active');
  const newState = !isActive;
  enterToggle.classList.toggle('active', newState);
  chrome.storage.sync.set({ enterSends: newState });
});
