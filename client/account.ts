// Đăng nhập Google (không bắt buộc) để nhớ tên trên máy này.
// Hồ sơ lưu trong trình duyệt; server của game chỉ nhận tên và địa chỉ ảnh khi vào phòng.
import { readGoogleProfile } from '../src/shared/google-profile';
import { enterScreen } from './animations';
import { fillAvatar } from './avatar';
import { $ } from './dom';

const KEY = 'loto-account';
const SCRIPT = 'https://accounts.google.com/gsi/client';
const NAME_MAX = 20;
// Trình duyệt nằm trong ứng dụng khác: Google thường không cho đăng nhập ở đây.
const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i;

interface Account {
  id: string;
  name: string;
  picture?: string;
}

interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

function load(): Account | null {
  try {
    const account = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null;
    return account?.id && account.name ? account : null;
  } catch {
    return null;
  }
}

function save(account: Account): void {
  localStorage.setItem(KEY, JSON.stringify(account));
}

// Ảnh để gửi lên khi vào phòng; khách không đăng nhập thì không có.
export function accountAvatar(): string | undefined {
  return load()?.picture;
}

function typedName(): string {
  return $<HTMLInputElement>('name').value.trim().slice(0, NAME_MAX);
}

// Nút Lưu chỉ bấm được khi tên trong ô khác tên đã lưu.
function renderSaveButton(justSaved = false): void {
  const account = load();
  const button = $<HTMLButtonElement>('save-name-btn');
  button.hidden = !account;
  button.disabled = !account || !typedName() || typedName() === account.name;
  button.textContent = justSaved ? 'Đã lưu ✓' : 'Lưu';
}

function render(): void {
  const account = load();
  $('profile').hidden = !account;
  $('account-box').hidden = Boolean(account);
  if (account) {
    $('profile-name').textContent = account.name;
    fillAvatar($('profile-avatar'), account.name, account.picture);
    $<HTMLInputElement>('name').value = account.name;
  }
  renderSaveButton();
}

function saveName(): void {
  const account = load();
  const name = typedName();
  if (!account || !name || name === account.name) return;
  save({ ...account, name });
  render();
  renderSaveButton(true);
}

export function setupAccount(): void {
  const box = document.getElementById('account-box');
  const clientId = box?.dataset.clientId;
  if (!clientId) return;
  render();
  $('save-name-btn').addEventListener('click', saveName);
  $('name').addEventListener('input', () => renderSaveButton());
  $('name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveName();
  });
  $('logout-btn').addEventListener('click', () => {
    localStorage.removeItem(KEY);
    $<HTMLInputElement>('name').value = '';
    render();
  });

  const hint = $('account-hint');
  if (IN_APP.test(navigator.userAgent)) {
    hint.textContent =
      'Muốn đăng nhập Google thì mở link bằng Chrome hoặc Safari. Không đăng nhập vẫn chơi được: cứ nhập tên.';
    return;
  }

  const onCredential = ({ credential }: { credential: string }): void => {
    const profile = readGoogleProfile(credential, clientId, Date.now());
    if (!profile) {
      $('lobby-error').textContent = 'Không đọc được tài khoản Google. Hãy nhập tên để chơi.';
      return;
    }
    const previous = load();
    const name =
      previous?.id === profile.id ? previous.name : profile.name.slice(0, NAME_MAX);
    save({ id: profile.id, name, picture: profile.picture });
    render();
    enterScreen($('profile'));
  };

  const script = document.createElement('script');
  script.src = SCRIPT;
  script.async = true;
  script.onload = () => {
    const identity = window.google?.accounts.id;
    if (!identity) return;
    identity.initialize({ client_id: clientId, callback: onCredential });
    // Google chỉ cho chọn trong các kiểu có sẵn; bề rộng tối đa 400.
    identity.renderButton($('google-btn'), {
      theme: 'outline',
      shape: 'pill',
      size: 'large',
      text: 'signin_with',
      logo_alignment: 'center',
      locale: 'vi',
      width: Math.min(400, ($('join-btn').clientWidth || 320) - 28),
    });
  };
  script.onerror = () => {
    hint.textContent = 'Không tải được đăng nhập Google. Cứ nhập tên để chơi.';
  };
  document.head.appendChild(script);
}
