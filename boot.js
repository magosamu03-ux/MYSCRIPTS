'use strict';
/* MY SCRIPTS — avvio */
applyTheme(); buildTabs(); render(false);
window.addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
setTimeout(() => { try { if ((S.settings.it || S.settings.en) && window.Spell) Spell.load(); } catch (e) { } }, 1500);
