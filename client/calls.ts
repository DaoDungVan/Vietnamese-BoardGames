// Trang /cau-rao: xem, thêm, sửa, xóa câu rao số.
import type { CallLine } from '../src/shared/calls';
import { accountSession } from './account';
import { ApiError } from './account-api';
import { callsApi } from './calls-api';
import { $ } from './dom';
import { setupLanguage, t } from './i18n';

// id câu đang sửa; null là đang thêm câu mới.
let editing: number | null = null;

const numberInput = (): HTMLInputElement => $<HTMLInputElement>('call-number');
const textInput = (): HTMLTextAreaElement => $<HTMLTextAreaElement>('call-text');
const message = (error: unknown): string =>
  error instanceof ApiError ? error.message : t('Có lỗi xảy ra');

function setForm(call: CallLine | null): void {
  editing = call?.id ?? null;
  numberInput().value = call ? String(call.number) : '';
  textInput().value = call?.text ?? '';
  $('form-title').textContent = call ? t('Sửa câu rao') : t('Thêm câu rao');
  $('save-btn').textContent = call ? t('Lưu') : t('Thêm');
  $('cancel-btn').hidden = !call;
  $('form-error').textContent = '';
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'btn btn-outline';
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

function part(tag: string, className: string, text: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  // textContent: chữ người dùng gõ không bao giờ thành mã HTML.
  element.textContent = text;
  return element;
}

function row(call: CallLine): HTMLLIElement {
  const item = document.createElement('li');
  const body = document.createElement('div');
  body.className = 'call-body';
  body.append(part('p', 'call-text', call.text), part('small', 'call-author', call.author));
  item.append(part('span', 'call-number', String(call.number)), body);
  if (call.mine) {
    const actions = document.createElement('div');
    actions.className = 'call-actions';
    actions.append(
      button(t('Sửa'), () => {
        setForm(call);
        $('call-form').scrollIntoView({ behavior: 'smooth' });
      }),
      button(t('Xóa'), () => void remove(call, item)),
    );
    item.append(actions);
  }
  return item;
}

async function load(): Promise<void> {
  const status = $('list-status');
  status.hidden = false;
  status.textContent = t('Đang tải…');
  $('retry-btn').hidden = true;
  try {
    const calls = await callsApi.list(accountSession());
    $('call-list').replaceChildren(...calls.map(row));
    status.hidden = calls.length > 0;
    status.textContent = t('Chưa có câu nào. Bạn thêm câu đầu tiên đi!');
  } catch (error) {
    status.textContent = message(error);
    $('retry-btn').hidden = false;
  }
}

async function save(event: Event): Promise<void> {
  event.preventDefault();
  const token = accountSession();
  if (!token) return showSignIn();
  const number = Number(numberInput().value);
  const text = textInput().value.trim();
  if (!text) {
    $('form-error').textContent = t('Hãy gõ câu rao');
    return;
  }
  const saveButton = $<HTMLButtonElement>('save-btn');
  saveButton.disabled = true;
  try {
    if (editing === null) await callsApi.create(token, number, text);
    else await callsApi.update(token, editing, number, text);
    setForm(null);
    await load();
  } catch (error) {
    $('form-error').textContent = message(error);
  } finally {
    saveButton.disabled = false;
  }
}

async function remove(call: CallLine, item: HTMLElement): Promise<void> {
  const token = accountSession();
  if (!token) return showSignIn();
  if (!confirm(t('Xóa câu rao của số {n}?', { n: call.number }))) return;
  item.classList.add('call-busy');
  try {
    await callsApi.remove(token, call.id);
    if (editing === call.id) setForm(null);
    await load();
  } catch (error) {
    item.classList.remove('call-busy');
    alert(message(error));
  }
}

function showSignIn(): void {
  const signedIn = Boolean(accountSession());
  $('call-form').hidden = !signedIn;
  $('signin-hint').hidden = signedIn;
}

setupLanguage();
showSignIn();
$('call-form').addEventListener('submit', (event) => void save(event));
$('cancel-btn').addEventListener('click', () => setForm(null));
$('retry-btn').addEventListener('click', () => void load());
void load();
