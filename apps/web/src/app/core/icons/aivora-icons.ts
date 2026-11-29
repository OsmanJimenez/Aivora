import type { AtralumeIconDefinition } from '@osmanjimenez/atralume/icon';

export const AIVORA_ICONS: readonly AtralumeIconDefinition[] = [
  { name: 'activity', paths: ['M22 12h-4l-3 9L9 3l-3 9H2'], category: 'navigation' },
  {
    name: 'store',
    paths: [
      'M3 9l1.5-5h15L21 9',
      'M3 9v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9',
      'M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0',
    ],
    category: 'navigation',
  },
  { name: 'zap', paths: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'], category: 'navigation' },
  {
    name: 'users',
    paths: [
      'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
      'M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
      'M23 21v-2a4 4 0 0 0-3-3.87',
      'M16 3.13a4 4 0 0 1 0 7.75',
    ],
    category: 'navigation',
  },
  {
    name: 'shield',
    paths: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'm9 12 2 2 4-4'],
    category: 'navigation',
  },
  {
    name: 'book',
    paths: [
      'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z',
      'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z',
    ],
    category: 'navigation',
  },
  {
    name: 'building',
    paths: [
      'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18',
      'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2',
      'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2',
      'M10 6h4M10 10h4M10 14h4M10 18h4',
    ],
    category: 'navigation',
  },
  {
    name: 'folder',
    paths: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z'],
    category: 'navigation',
  },
  {
    name: 'bot',
    paths: [
      'M12 8V4H8',
      'M4 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z',
      'M9 14h.01M15 14h.01',
    ],
    category: 'navigation',
  },
  {
    name: 'plug',
    paths: ['M12 22v-5', 'M9 8V2', 'M15 8V2', 'M18 8v5a6 6 0 0 1-12 0V8h12z'],
    category: 'navigation',
  },
  {
    name: 'download',
    paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    category: 'actions',
  },
  {
    name: 'upload',
    paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
    category: 'actions',
  },
  {
    name: 'git-compare',
    paths: [
      'M18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M13 6h3a2 2 0 0 1 2 2v7',
      'M6 9v12',
    ],
    category: 'navigation',
  },
  {
    name: 'sparkles',
    paths: [
      'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z',
      'M19 3v4M17 5h4',
    ],
    category: 'navigation',
  },
  {
    name: 'history',
    paths: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M12 7v5l4 2'],
    category: 'navigation',
  },
  {
    name: 'refresh',
    paths: [
      'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
      'M3 3v5h5',
      'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16',
      'M16 16h5v5',
    ],
    category: 'actions',
  },
  {
    name: 'file-code',
    paths: [
      'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
      'M14 2v6h6',
      'M10 13l-2 2 2 2',
      'M14 17l2-2-2-2',
    ],
    category: 'navigation',
  },
  {
    name: 'settings',
    paths: [
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    ],
    category: 'actions',
  },
  {
    name: 'search',
    paths: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
    category: 'actions',
  },
  { name: 'plus', paths: ['M12 5v14', 'M5 12h14'], category: 'actions' },
  {
    name: 'sun',
    paths: [
      'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
      'M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42',
    ],
    category: 'actions',
  },
  { name: 'moon', paths: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'], category: 'actions' },
  {
    name: 'sidebar',
    paths: ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z', 'M9 3v18'],
    category: 'navigation',
  },
  {
    name: 'logout',
    paths: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
    category: 'actions',
  },
  {
    name: 'code',
    paths: ['M16 18l6-6-6-6', 'M8 6l-6 6 6 6'],
    category: 'actions',
  },
  {
    name: 'archive',
    paths: ['M21 8v13H3V8', 'M1 3h22v5H1V3z', 'M10 12h4'],
    category: 'actions',
  },
  {
    name: 'arrow-up',
    paths: ['M12 19V5', 'M5 12l7-7 7 7'],
    category: 'actions',
  },
  {
    name: 'arrow-down',
    paths: ['M12 5v14', 'M19 12l-7 7-7-7'],
    category: 'actions',
  },
  {
    name: 'folder-open',
    paths: ['M2 7a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v1H2V7z', 'M2 10h20l-2 9H4l-2-9z'],
    category: 'navigation',
  },
  {
    name: 'file',
    paths: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6'],
    category: 'navigation',
  },
  { name: 'chevron-right', paths: ['m9 18 6-6-6-6'], category: 'arrows' },
  {
    name: 'edit',
    paths: ['M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'],
    category: 'actions',
  },
  {
    name: 'copy',
    paths: ['M9 9h13v13H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
    category: 'actions',
  },
  {
    name: 'list',
    paths: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
    category: 'actions',
  },
  {
    name: 'grid',
    paths: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
    category: 'actions',
  },
  {
    name: 'trash',
    paths: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    category: 'actions',
  },
  {
    name: 'extract',
    paths: ['M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6', 'M15 3h6v6', 'M10 14 21 3'],
    category: 'actions',
  },
  {
    name: 'upload-cloud',
    paths: [
      'M16 16l-4-4-4 4',
      'M12 12v9',
      'M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3',
    ],
    category: 'actions',
  },
  {
    name: 'rotate-ccw',
    paths: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
    category: 'actions',
  },
  {
    name: 'check-circle',
    paths: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4 12 14.01l-3-3'],
    category: 'actions',
  },
  {
    name: 'alert-triangle',
    paths: [
      'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
      'M12 9v4',
      'M12 17h.01',
    ],
    category: 'actions',
  },
  {
    name: 'info',
    paths: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'],
    category: 'actions',
  },
  { name: 'chevron-down', paths: ['m6 9 6 6 6-6'], category: 'arrows' },
  { name: 'x', paths: ['M18 6 6 18', 'M6 6l12 12'], category: 'actions' },
  { name: 'check', paths: ['M20 6 9 17l-5-5'], category: 'actions' },
  {
    name: 'layers',
    paths: ['M12 2 2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
    category: 'navigation',
  },
  {
    name: 'filter',
    paths: ['M22 3H2l8 9.46V19l4 2v-8.54L22 3z'],
    category: 'actions',
  },
  {
    name: 'package',
    paths: [
      'M16.5 9.4 7.55 4.24',
      'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z',
      'M3.27 6.96 12 12.01l8.73-5.05',
      'M12 22.08V12',
    ],
    category: 'navigation',
  },
  // Geometric local provider marks (zero remote dependency, theme-safe)
  {
    name: 'agent-kiro',
    paths: ['M12 2 4 7v10l8 5 8-5V7l-8-5z', 'M9 10v4', 'M15 10l-3 2 3 2'],
    category: 'navigation',
  },
  {
    name: 'agent-codex',
    paths: ['M4 17l6-5-6-5', 'M12 19h8'],
    category: 'navigation',
  },
  {
    name: 'agent-gemini',
    paths: ['M12 2c1.2 5.2 4.8 8.8 10 10-5.2 1.2-8.8 4.8-10 10-1.2-5.2-4.8-8.8-10-10 5.2-1.2 8.8-4.8 10-10z'],
    category: 'navigation',
  },
  {
    name: 'agent-claude',
    paths: ['M12 3v18', 'M3 12h18', 'M5.6 5.6l12.8 12.8', 'M18.4 5.6 5.6 18.4'],
    category: 'navigation',
  },
  {
    name: 'agent-grok',
    paths: ['M4 4l16 16', 'M20 4 4 20', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z'],
    category: 'navigation',
  },
  {
    name: 'agent-antigravity',
    paths: ['M12 3 4 20h4l4-9 4 9h4L12 3z', 'M9 15h6'],
    category: 'navigation',
  },
  {
    name: 'agent-vscode',
    paths: ['M17 3 21 5v14l-4 2-9-8 9-10z', 'M3 8.5 7 12l-4 3.5'],
    category: 'navigation',
  },
  {
    name: 'agent-cursor',
    paths: ['M5 3l14 9-6 1.5L10.5 20 5 3z'],
    category: 'navigation',
  },
  {
    name: 'agent-windsurf',
    paths: ['M3 16c3-6 7-10 14-11-2 5-3 9-1 13-5-2-9-2-13-2z'],
    category: 'navigation',
  },
  {
    name: 'agent-opencode',
    paths: ['M8 8 4 12l4 4', 'M16 8l4 4-4 4', 'M13 6l-2 12'],
    category: 'navigation',
  },
];
