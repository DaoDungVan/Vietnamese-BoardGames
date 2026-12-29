// Câu rao số trong ván lô tô: tải danh sách một lần mỗi ván, hiện câu của số đang gọi.
import { CallLine, pickCall } from '../src/shared/calls';
import type { RoomView } from '../src/shared/protocol';
import { callsApi } from './calls-api';
import { $ } from './dom';

let calls: CallLine[] = [];
let latestView: RoomView | null = null;

async function load(): Promise<void> {
  try {
    calls = await callsApi.list();
    if (latestView) paint(latestView);
  } catch {
    // Không tải được thì ván vẫn chơi bình thường, chỉ không có câu rao.
  }
}

export function currentLine(view: RoomView): string {
  return pickCall(calls, view.latest, view.history.length);
}

function paint(view: RoomView): void {
  const text = currentLine(view);
  const target = $('call-line');
  // textContent: chữ người dùng gõ không bao giờ thành mã HTML.
  target.textContent = text;
  target.hidden = !text;
}

export function renderCallerLine(view: RoomView, previous: RoomView | null): void {
  latestView = view;
  // Tải khi vào màn chơi và khi ván bắt đầu, để thấy cả câu vừa thêm.
  if (!previous || previous.status !== view.status) void load();
  paint(view);
}
