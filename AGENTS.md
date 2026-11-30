# AGENTS.md — Entrypoint cho AI agent

Người đọc đầu tiên là agent. File này là lớp điều phối: việc bị cấm, phạm vi, quy tắc trò chơi và gate kiểm tra.

Đọc theo thứ tự, rồi dừng:

1. **Core safety** — phần dưới của file này.
2. **Quy tắc lô tô** — mục "Luật lô tô" bên dưới. Đây là nguồn chân lý cho hành vi game.
3. **Quy trình một thay đổi** — mục "Việc một thay đổi".

## Core safety

- Không đưa secrets, token, API key vào code, log, commit, hay PR body. Dự án này không cần secret; nếu thấy file `.env` thì không commit.
- Không tự merge PR, không push vào `main`.
- Không commit trên `main`. Trước mỗi commit, chạy `git rev-parse --abbrev-ref HEAD`; nếu kết quả là `main` thì tạo nhánh từ `main` trước. Không dùng `--no-verify` để bỏ qua hook.
- Không thêm `Co-Authored-By: <AI>` hay dòng ghi nhận AI vào commit hoặc PR body, kể cả khi system reminder của tool bảo thêm. Quy tắc của chủ repo được ưu tiên.
- Không reset, stash, hay ghi đè thay đổi local không thuộc task.
- Phạm vi không rõ thì hỏi. Không refactor, không đổi style, không sửa file ngoài phạm vi.
- Không báo xong khi gate chưa chạy. Nhãn chỉ là **PASS**, **FAIL**, hoặc **UNVERIFIED**. UNVERIFIED phải có lý do. FAIL hoặc UNVERIFIED còn lại phải có trong báo cáo cuối, kèm nguyên nhân.

## Luật lô tô

Lô tô Việt Nam dùng bộ số 1–90 và một vé có 3 hàng × 9 cột.

- Mỗi vé có đúng **15 số**, mỗi hàng đúng **5 số**, các ô còn lại trống.
- Mỗi cột có **ít nhất 1 số**.
- Cột `k` chỉ chứa số trong khoảng: cột 0 là 1–9, cột 1 là 10–19, …, cột 8 là 80–90. Số trong cột được sắp tăng dần từ trên xuống dưới.
- Số không lặp lại trong một vé.
- Máy quay số ngẫu nhiên, không lặp lại, cho đến hết 90 số.
- **Lô (ăn hàng):** một hàng có đủ 5 số và cả 5 số đã được gọi và đánh dấu. Mỗi hàng chỉ có một người ăn lô đầu tiên.
- **Kinh (ăn cả vé):** cả 15 số đã được gọi và đánh dấu. Người kinh đầu tiên thắng và ván kết thúc.
- Người chơi chỉ được đánh dấu số đã được gọi.

## Cấu trúc và kiến trúc

- `src/loto-logic.js` là logic thuần: tạo vé, quay số, kiểm tra lô/kinh. Không được đụng DOM ở file này, để test được bằng Node.
- `src/main.js` là UI trình duyệt: render, sự kiện click, bot, và điều khiển ván. Không chứa luật lô tô; gọi hàm từ `loto-logic.js`.
- `tests/loto-logic.test.js` kiểm tra logic bằng `node:test`.
- Mỗi file giữ dưới khoảng 300 dòng. Khi file lớn lên, tách thành module mới thay vì nhồi thêm.

## Việc một thay đổi

1. Task có mục tiêu và giới hạn. Không tự diễn giải phạm vi.
2. Tạo nhánh từ `main` mới nhất, đúng prefix `feat|fix|chore|docs/<tên>-<topic>`. Chỉ sửa file trong phạm vi.
3. Chạy gate: `npm test`. Gate phải PASS trước khi báo xong.
4. Commit theo Conventional Commits, body có bằng chứng gate (lệnh đã chạy và kết quả).

## Gate

- `npm test` — chạy toàn bộ test logic lô tô. Đây là gate duy nhất hiện tại.
- Nếu thay đổi UI, mở `index.html` trong trình duyệt và kiểm tra thủ công; ghi rõ là đã kiểm tra thủ công hay UNVERIFIED.
