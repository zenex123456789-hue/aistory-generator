// "Download the app" experience: detects the device, offers the browser's one-tap install when it exists,
// and otherwise shows exact steps for iPhone/iPad, Android and desktop. The app is a PWA, so installing it
// puts an icon on the home screen / Start menu / Dock and opens it in its own window, with no app store.
const KEY = 'ass.installDismissed.v1', DAYS = 14;

// The browser fires this once, early; capture it at import time so it is never missed.
let deferred = null; const onChange = [];
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; onChange.forEach((f) => f()); });
window.addEventListener('appinstalled', () => { deferred = null; onChange.forEach((f) => f(true)); });

export function platformInfo(nav = navigator, win = window) {
  const ua = nav.userAgent || '', plat = nav.platform || '';
  const ipadOS = plat === 'MacIntel' && nav.maxTouchPoints > 1;
  const ios = /iphone|ipad|ipod/i.test(ua) || ipadOS;
  const android = /android/i.test(ua);
  const edge = /edg(e|a|ios)?\//i.test(ua), samsung = /samsungbrowser/i.test(ua), opera = /opr\//i.test(ua), firefox = /firefox|fxios/i.test(ua);
  const safari = /safari/i.test(ua) && !/chrome|crios|fxios|edg|opr|android|samsungbrowser/i.test(ua);
  const os = ios ? 'ios' : android ? 'android' : /win/i.test(plat) || /windows/i.test(ua) ? 'windows' : /mac/i.test(plat) ? 'mac' : /cros/i.test(ua) ? 'chromeos' : 'linux';
  const browser = edge ? 'edge' : samsung ? 'samsung' : opera ? 'opera' : firefox ? 'firefox' : safari ? 'safari' : /chrome|crios/i.test(ua) ? 'chrome' : 'other';
  let standalone = false;
  try { standalone = (win.matchMedia && win.matchMedia('(display-mode: standalone)').matches) || nav.standalone === true; } catch { /* old browser */ }
  // The desktop app (Electron wrapper) adds this token to its user agent; an Android app made from the site opens it
  // with an android-app:// referrer. Both count as "already installed".
  let wrapped = /AIStoryStudioApp\//i.test(ua) || /\bElectron\//i.test(ua);
  try { if (win.document && /^android-app:\/\//.test(win.document.referrer || '')) wrapped = true; } catch { /* ignore */ }
  return { os, browser, standalone: standalone || wrapped, wrapped, ios, android, desktop: !ios && !android };
}

const STEPS = {
  ios: (p) => [
    p.browser === 'safari' ? 'Open this page in <b>Safari</b>.' : 'Open this page in <b>Safari</b> (if you do not see “Add to Home Screen” in your current browser).',
    'Tap the <b>Share</b> button (a square with an arrow pointing up) in the toolbar.',
    'Scroll down and tap <b>Add to Home Screen</b>.',
    'Tap <b>Add</b>. Story Studio now opens full screen from your home screen, like any other app.',
  ],
  android: (p) => p.browser === 'samsung'
    ? ['Tap the <b>menu</b> button (☰) at the bottom right.', 'Tap <b>Add page to</b>, then <b>Home screen</b> (or <b>Install app</b> if you see it).', 'Confirm. The Story Studio icon appears on your home screen.']
    : p.browser === 'firefox'
      ? ['Tap the <b>⋮ menu</b>.', 'Tap <b>Install</b> (or <b>Add to Home screen</b>).', 'Confirm. The Story Studio icon appears on your home screen.']
      : ['Open this page in <b>Chrome</b> (or Edge).', 'Tap the <b>⋮ menu</b>, then <b>Install app</b> (it can also be called <b>Add to Home screen</b>).', 'Tap <b>Install</b>. Story Studio appears in your app drawer and on your home screen.'],
  desktop: (p) => p.browser === 'safari'
    ? ['In Safari on macOS Sonoma or newer, open the <b>File</b> menu.', 'Choose <b>Add to Dock</b>.', 'Story Studio opens in its own window from the Dock.']
    : p.browser === 'firefox'
      ? ['Firefox on computers cannot install web apps.', 'Open this page in <b>Chrome</b> or <b>Edge</b> and follow the install steps there.']
      : ['Look for the <b>install icon</b> (a screen with a down arrow) at the right end of the address bar and click it.', 'Or open the browser menu: Chrome → <b>Cast, save and share → Install page as app</b>; Edge → <b>Apps → Install this site as an app</b>.', 'Click <b>Install</b>. Story Studio opens in its own window and shows up in your Start menu / Applications / launcher.'],
};
const TAB_LABEL = { ios: '🍎 iPhone / iPad', android: '🤖 Android', desktop: '💻 Windows · Mac · Linux' };

export function initInstall({ toast = () => {} } = {}) {
  const $ = (id) => document.getElementById(id);
  const info = platformInfo();
  let tab = info.ios ? 'ios' : info.android ? 'android' : 'desktop';
  let done = false;
  const nice = info.ios ? 'iPhone' : info.android ? 'phone' : 'computer';

  const dismissedRecently = () => { try { const t = Number(localStorage.getItem(KEY)); return t && Date.now() - t < DAYS * 864e5; } catch { return false; } };
  const canInstallHere = !info.standalone && !(info.desktop && info.browser === 'firefox');

  function syncUI() {
    const b = $('installBanner'); if (b) b.hidden = done || !canInstallHere || dismissedRecently();
    const now = $('installBtn'); if (now) now.hidden = !deferred;
    const dlgNow = $('installNowBtn'); if (dlgNow) dlgNow.hidden = !deferred;
    const lead = $('installLead'); if (lead) lead.textContent = info.standalone ? 'You are already using the installed app. 🎉' : `Add it to your ${nice} for one-tap access, a full-screen window and quick reopening.`;
  }

  async function installNow() {
    if (!deferred) return openDialog();
    const ev = deferred; deferred = null; syncUI();
    try { ev.prompt(); const r = await ev.userChoice; if (r && r.outcome === 'accepted') toast('Installing…'); } catch { /* user closed the prompt */ }
  }

  function renderDialog() {
    const tabs = $('installTabs'), list = $('installSteps'); if (!tabs || !list) return;
    tabs.innerHTML = Object.keys(TAB_LABEL).map((k) => `<button type="button" data-t="${k}" aria-pressed="${k === tab}">${TAB_LABEL[k]}</button>`).join('');
    const p = { ...info, browser: (tab === 'ios' && info.os !== 'ios') || (tab === 'android' && info.os !== 'android') || (tab === 'desktop' && !info.desktop) ? 'chrome' : info.browser };
    if (tab === 'ios' && info.os !== 'ios') p.browser = 'safari';
    list.innerHTML = STEPS[tab](p).map((s) => `<li>${s}</li>`).join('');
    const extra = $('installExtra');
    extra.innerHTML = tab === 'ios'
      ? 'iPhones can only install web apps this way, and it must be done from the share menu: Apple does not let websites show an install button.'
      : tab === 'android' && info.os !== 'android' ? 'Open this link on your Android phone to see the Install option there.' : '';
    syncUI();
  }

  function openDialog(which) {
    if (which) tab = which;
    renderDialog();
    const dlg = $('installDlg'); if (!dlg) return;
    const s = $('settingsDlg'); if (s && s.open) s.close();
    dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  }

  onChange.push((installed) => {
    if (installed === true) { done = true; toast('Installed! Open Story Studio from your apps.'); const d = $('installDlg'); if (d && d.open) d.close(); }
    syncUI();
  });

  $('installBannerBtn')?.addEventListener('click', installNow);
  $('installBannerHow')?.addEventListener('click', () => openDialog());
  $('installBannerClose')?.addEventListener('click', () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode */ } syncUI(); });
  $('installBtn')?.addEventListener('click', installNow);
  $('installHowBtn')?.addEventListener('click', () => openDialog());
  $('installNowBtn')?.addEventListener('click', installNow);
  $('installClose')?.addEventListener('click', () => $('installDlg').close());
  $('installDlg')?.addEventListener('click', (e) => { if (e.target === $('installDlg')) $('installDlg').close(); });
  $('installTabs')?.addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; tab = b.dataset.t; renderDialog(); });
  $('installCopy')?.addEventListener('click', async () => {
    const url = location.origin + '/';
    try { if (navigator.share && info.os !== 'windows') await navigator.share({ title: 'AI Story Studio', url }); else { await navigator.clipboard.writeText(url); toast('Link copied. Open it on your phone or other computer.'); } }
    catch { try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch { toast(url); } }
  });
  syncUI();
  return { open: openDialog, info };
}
