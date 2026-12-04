// Tải thư viện đăng nhập của Google và vẽ nút.
import { lang } from './i18n';
const SCRIPT = 'https://accounts.google.com/gsi/client';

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

export function showGoogleButton(options: {
  clientId: string;
  target: HTMLElement;
  width: number;
  onCredential: (credential: string) => void;
  onLoadError: () => void;
}): void {
  const script = document.createElement('script');
  // hl: ngôn ngữ chữ trên nút của Google.
  script.src = `${SCRIPT}?hl=${lang === 'zh' ? 'zh-CN' : 'vi'}`;
  script.async = true;
  script.onload = () => {
    const identity = window.google?.accounts.id;
    if (!identity) return;
    identity.initialize({
      client_id: options.clientId,
      callback: ({ credential }) => options.onCredential(credential),
    });
    // Google chỉ cho chọn trong các kiểu có sẵn; bề rộng tối đa 400.
    identity.renderButton(options.target, {
      theme: 'outline',
      shape: 'pill',
      size: 'large',
      text: 'signin_with',
      logo_alignment: 'center',
      locale: lang === 'zh' ? 'zh_CN' : 'vi',
      width: Math.min(400, options.width),
    });
  };
  script.onerror = options.onLoadError;
  document.head.appendChild(script);
}
