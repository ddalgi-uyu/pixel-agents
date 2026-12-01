import { useSyncExternalStore } from 'react';

/** Supported UI languages. */
export type Lang = 'en' | 'zh-TW';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'zh-TW', label: '繁中' },
];

const KEY = 'pixelAgentsLang';

// Translations for the LAN-multiplayer UI (expand as more of the app is covered).
const STR: Record<string, Record<Lang, string>> = {
  // Layout editor
  edImport: { en: 'Import', 'zh-TW': '匯入' },
  importAll: { en: 'All', 'zh-TW': '全部' },
  importHint: {
    en: 'Click a piece to add it to your furniture tabs; click it again to take it out. Everyone in the office gets the change.',
    'zh-TW': '點一下把家具加入家具分頁，再點一下移除。辦公室裡每個人都會看到。',
  },
  importAdd: { en: 'click to add', 'zh-TW': '點一下加入' },
  importRemove: {
    en: 'added: click to take out (placed ones hide until you add it again)',
    'zh-TW': '已加入：點一下移除（已擺放的會先隱藏，再加入時回來）',
  },
  importEmpty: {
    en: 'No furniture library yet. Put pieces in <asset folder>/library/furniture/ (see docs/external-assets.md).',
    'zh-TW':
      '還沒有家具庫。把家具放在 <素材資料夾>/library/furniture/（見 docs/external-assets.md）。',
  },
  importLoading: { en: 'Loading the library…', 'zh-TW': '正在載入家具庫…' },
  edFurniture: { en: 'Furniture', 'zh-TW': '家具' },
  edFloor: { en: 'Floor', 'zh-TW': '地板' },
  edWalls: { en: 'Walls', 'zh-TW': '牆壁' },
  edPets: { en: 'Pets', 'zh-TW': '寵物' },
  edAreas: { en: 'Areas', 'zh-TW': '區域' },
  edErase: { en: 'Erase', 'zh-TW': '清除' },
  edColor: { en: 'Color', 'zh-TW': '顏色' },
  edCopy: { en: 'Copy', 'zh-TW': '複製' },
  catDesks: { en: 'Desks', 'zh-TW': '桌子' },
  catChairs: { en: 'Chairs', 'zh-TW': '椅子' },
  catStorage: { en: 'Storage', 'zh-TW': '收納' },
  catElectronics: { en: 'Tech', 'zh-TW': '電子' },
  catDecor: { en: 'Decor', 'zh-TW': '裝飾' },
  catWall: { en: 'Wall', 'zh-TW': '牆面' },
  catMisc: { en: 'Misc', 'zh-TW': '雜項' },
  catCarpet: { en: 'Carpet', 'zh-TW': '地毯' },
  edUndo: { en: 'Undo', 'zh-TW': '復原' },
  edRedo: { en: 'Redo', 'zh-TW': '重做' },
  edSave: { en: 'Save', 'zh-TW': '儲存' },
  edReset: { en: 'Reset', 'zh-TW': '重置' },
  edResetQ: { en: 'Reset?', 'zh-TW': '要重置嗎？' },
  yes: { en: 'Yes', 'zh-TW': '是' },
  no: { en: 'No', 'zh-TW': '否' },
  whoAreYou: { en: 'Who are you?', 'zh-TW': '你是誰？' },
  pickYourCharacter: {
    en: 'Pick your character — the agent that is you in this office.',
    'zh-TW': '選擇你的角色 — 代表你在這間辦公室的 agent。',
  },
  sayAs: { en: 'Say something as', 'zh-TW': '以此身分發言' }, // + name …
  say: { en: 'Say', 'zh-TW': '發送' },
  changeCharacter: { en: 'Change which character is you', 'zh-TW': '更換你的角色' },
  language: { en: 'Language', 'zh-TW': '語言' },
  skip: { en: 'Skip', 'zh-TW': '略過' },
  yourName: { en: 'Your name (shown above your character)', 'zh-TW': '你的名字（顯示在角色上方）' },
  confirm: { en: 'Confirm', 'zh-TW': '確認' },
  chooseLook: { en: 'Choose your look (optional)', 'zh-TW': '選擇角色造型（可選）' },
  noAgentsYet: {
    en: 'No working sessions yet — run `claude` on your machine and it will appear here.',
    'zh-TW': '目前沒有進行中的 session — 在你的電腦執行 `claude`，它就會出現在這裡。',
  },
  yourSession: { en: 'Your Claude session', 'zh-TW': '你的 Claude session' },
  followBusy: {
    en: 'Follow my busiest session (on this computer)',
    'zh-TW': '自動跟著我最忙的 session（同一台電腦）',
  },
  editYou: { en: 'Change your session or name', 'zh-TW': '更改你的 session 或名字' },
  edit: { en: 'Edit', 'zh-TW': '編輯' },
  newAgent: { en: 'New agent', 'zh-TW': '新增 agent' },
  launchAgent: { en: 'Launch agent', 'zh-TW': '啟動 agent' },
  roster: { en: 'Roster', 'zh-TW': '角色名單' },
  editLayout: { en: 'Edit office layout', 'zh-TW': '編輯辦公室配置' },
  layout: { en: 'Layout', 'zh-TW': '配置' },
  settings: { en: 'Settings', 'zh-TW': '設定' },
  emoji: { en: 'Emoji', 'zh-TW': '表情符號' },
  myCharacter: { en: 'Me', 'zh-TW': '我' },
  cancel: { en: 'Cancel', 'zh-TW': '取消' },
  close: { en: 'Close', 'zh-TW': '關閉' },
  screenEnded: {
    en: 'Nothing to show for this agent yet.',
    'zh-TW': '這個 agent 目前沒有可顯示的內容。',
  },
  pickLater: { en: 'Pick your character', 'zh-TW': '選擇你的角色' },
};

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'zh-TW') return saved;
    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('zh')) {
      return 'zh-TW';
    }
  } catch {
    /* no localStorage */
  }
  return 'en';
}

let current: Lang = detect();
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function t(key: string): string {
  return STR[key]?.[current] ?? STR[key]?.en ?? key;
}

/** Re-render a component when the language changes; returns the `t` function. */
export function useT(): (key: string) => string {
  useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, getLang);
  return t;
}
