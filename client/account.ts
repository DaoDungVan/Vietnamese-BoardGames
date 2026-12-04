// Đăng nhập Google (không bắt buộc) để nhớ tên.
// Server bật đồng bộ thì tên lưu theo tài khoản, máy nào đăng nhập cũng thấy;
// chưa bật thì tên chỉ lưu trong trình duyệt này.
import { readGoogleProfile } from '../src/shared/google-profile';
import { api, ApiError } from './account-api';
import { enterScreen } from './animations';
import { fillAvatar } from './avatar';
import { $ } from './dom';
import { showGoogleButton } from './google-button';
import { st, t } from './i18n';

const KEY = 'loto-account';
const NAME_MAX = 20;
// Trình duyệt nằm trong ứng dụng khác: Google thường không cho đăng nhập ở đây.
const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\//i;

interface Account {
  id: string;
  name: string;
  picture?: string;
  // Phiên đăng nhập trên server, chỉ có khi bật đồng bộ.
  token?: string;
  // Chỉ để hiện nút event; server tự kiểm tra lại quyền.
  eventOwner?: boolean;
}

let sync = false;
// Người dùng đang gõ thì không ghi đè ô tên bằng dữ liệu từ server.
let typing = false;

function stored(): Account | null {
  try {
    const account = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Account | null;
    return account?.id && account.name ? account : null;
  } catch {
    return null;
  }
}

// Tài khoản đang đăng nhập. Bật đồng bộ mà chưa có phiên thì phải đăng nhập lại.
function current(): Account | null {
  const account = stored();
  return account && (!sync || account.token) ? account : null;
}

function save(account: Account): void {
  localStorage.setItem(KEY, JSON.stringify(account));
}

// Ảnh để gửi lên khi vào phòng; khách không đăng nhập thì không có.
export function accountAvatar(): string | undefined {
  return stored()?.picture;
}

export function accountSession(): string | undefined {
  return stored()?.token;
}

function typedName(): string {
  return $<HTMLInputElement>('name').value.trim().slice(0, NAME_MAX);
}

function showError(error: unknown): void {
  $('lobby-error').textContent =
    error instanceof Error ? st(error.message) : t('Có lỗi xảy ra');
}

// Nút Lưu chỉ bấm được khi tên trong ô khác tên đã lưu.
function renderSaveButton(label = t('Lưu')): void {
  const account = current();
  const button = $<HTMLButtonElement>('save-name-btn');
  button.hidden = !account;
  button.disabled = !account || !typedName() || typedName() === account.name;
  button.textContent = label;
}

function render(): void {
  const account = current();
  $('profile').hidden = !account;
  $('account-box').hidden = Boolean(account);
  const eventButton = document.getElementById('event-btn');
  if (eventButton) eventButton.hidden = !(account?.token && account.eventOwner);
  if (account) {
    $('profile-name').textContent = account.name;
    fillAvatar($('profile-avatar'), account.name, account.picture);
    if (!typing) $<HTMLInputElement>('name').value = account.name;
  }
  renderSaveButton();
}

// Lấy tên mới nhất từ server, ví dụ vừa đổi ở máy khác.
async function refresh(): Promise<void> {
  const account = current();
  if (!sync || !account?.token) return;
  try {
    const latest = await api.me(account.token);
    if (current()?.token !== account.token) return;
    save({
      ...account,
      name: latest.name,
      picture: latest.picture ?? account.picture,
      eventOwner: latest.eventOwner,
    });
  } catch (error) {
    // Phiên hết hạn thì đăng xuất; mất mạng thì giữ dữ liệu đang có.
    if (!(error instanceof ApiError) || error.status !== 401) return;
    localStorage.removeItem(KEY);
  }
  render();
}

async function saveName(): Promise<void> {
  const account = current();
  const name = typedName();
  if (!account || !name || name === account.name) return;
  if (sync && account.token) {
    renderSaveButton(t('Đang lưu…'));
    $<HTMLButtonElement>('save-name-btn').disabled = true;
    try {
      await api.rename(account.token, name);
    } catch (error) {
      showError(error);
      if (error instanceof ApiError && error.status === 401) logout();
      else renderSaveButton();
      return;
    }
  }
  $('lobby-error').textContent = '';
  save({ ...account, name });
  typing = false;
  render();
  renderSaveButton(t('Đã lưu ✓'));
}

function logout(): void {
  const token = current()?.token;
  if (token) void api.logout(token).catch(() => undefined);
  localStorage.removeItem(KEY);
  typing = false;
  $<HTMLInputElement>('name').value = '';
  render();
}

async function signIn(credential: string, clientId: string): Promise<void> {
  const profile = readGoogleProfile(credential, clientId, Date.now());
  if (!profile) {
    showError(new Error(t('Không đọc được tài khoản Google. Hãy nhập tên để chơi.')));
    return;
  }
  const previous = stored();
  const localName = previous?.id === profile.id ? previous.name : undefined;
  const account: Account = {
    id: profile.id,
    name: localName ?? profile.name.slice(0, NAME_MAX),
    picture: profile.picture,
  };
  if (sync) {
    try {
      const result = await api.login(credential, localName);
      account.name = result.name;
      account.picture = result.picture ?? profile.picture;
      account.token = result.token;
      account.eventOwner = result.eventOwner;
    } catch (error) {
      showError(error);
      return;
    }
  }
  $('lobby-error').textContent = '';
  save(account);
  typing = false;
  render();
  enterScreen($('profile'));
}

export function setupAccount(): void {
  const box = document.getElementById('account-box');
  const clientId = box?.dataset.clientId;
  if (!box || !clientId) return;
  sync = box.dataset.sync === 'true';
  render();
  void refresh();
  // Quay lại tab (hoặc mở lại điện thoại) thì lấy tên mới nhất.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
  });

  $('save-name-btn').addEventListener('click', () => void saveName());
  $('name').addEventListener('input', () => {
    typing = true;
    renderSaveButton();
  });
  $('name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') void saveName();
  });
  $('logout-btn').addEventListener('click', logout);

  const hint = $('account-hint');
  if (sync && stored() && !current()) {
    hint.textContent = t('Đăng nhập lại một lần để đồng bộ tên giữa các máy.');
  }
  if (IN_APP.test(navigator.userAgent)) {
    hint.textContent =
      t('Muốn đăng nhập Google thì mở link bằng Chrome hoặc Safari. Không đăng nhập vẫn chơi được: cứ nhập tên.');
    return;
  }

  showGoogleButton({
    clientId,
    target: $('google-btn'),
    width: ($('join-btn').clientWidth || 320) - 28,
    onCredential: (credential) => void signIn(credential, clientId),
    onLoadError: () => {
      hint.textContent = t('Không tải được đăng nhập Google. Cứ nhập tên để chơi.');
    },
  });
}
