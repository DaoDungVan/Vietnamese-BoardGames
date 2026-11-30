# AGENTS.md — Entrypoint cho AI agent

Người đọc đầu tiên là agent. File này là lớp điều phối: việc bị cấm, phạm vi, quy tắc trò chơi và gate kiểm tra.

Đọc theo thứ tự, rồi dừng:

1. **Core safety** — phần dưới của file này.
2. **Luật lô tô** — nguồn chân lý cho hành vi game.
3. **Kiến trúc** — mục "Cấu trúc và kiến trúc".
4. **Quy trình một thay đổi** — mục "Việc một thay đổi".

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
- **Phòng nhiều người:** chủ phòng tạo phòng và nhận mã PIN 6 số. Người chơi nhập mã PIN và tên để vào, không đăng nhập. Số được quay chung cho cả phòng, mỗi người có vé riêng.

## Cấu trúc và kiến trúc

NestJS 11 + Socket.IO (realtime). Không có REST cho luồng chơi.

- `src/game/loto.logic.ts` là logic thuần: tạo vé, máy quay số, kiểm tra lô/kinh. Không phụ thuộc NestJS.
- `src/game/room.service.ts` quản lý phòng trong bộ nhớ: người chơi, chủ phòng, timer quay số, lô/kinh, và phát sự kiện `changed`. Ván mất khi server khởi động lại.
- `src/game/game.gateway.ts` nhận sự kiện socket và gửi `room:state` riêng cho từng người. Event:
  - client → server: `room:create`, `room:join`, `room:start`, `game:mark`, `game:lo`, `game:kinh`
  - server → client: `room:state`, `room:error`, `room:message`
- `src/game/dto/` chứa DTO validate payload. ValidationPipe toàn cục không áp dụng cho WebSocket, nên gateway gắn `@UsePipes` trực tiếp.
- `src/main.ts` khởi động app, dùng `IoAdapter`, và phục vụ `public/` tại `/`.
- `public/` là giao diện trình duyệt (HTML/CSS/JS thuần), gọi socket.io client từ `/socket.io/socket.io.js`.
- `src/**/*.spec.ts` là unit test (Jest). `test/app.e2e-spec.ts` là test realtime bằng socket.io-client thật.
- Mỗi file giữ dưới khoảng 300 dòng. Khi file lớn lên, tách thành module mới thay vì nhồi thêm.

## Việc một thay đổi

1. Task có mục tiêu và giới hạn. Không tự diễn giải phạm vi.
2. Tạo nhánh từ `main` mới nhất, đúng prefix `feat|fix|chore|docs/<tên>-<topic>`. Chỉ sửa file trong phạm vi.
3. Chạy gate: `npm run verify`. Gate phải PASS trước khi báo xong.
4. Commit theo Conventional Commits, body có bằng chứng gate (lệnh đã chạy và kết quả).

## Gate

- `npm run verify` = `npm test` (unit) + `npm run test:e2e` (realtime) + `npm run build`. Đây là gate duy nhất.
- Thay đổi UI trong `public/`: chạy `npm run start:dev`, mở trình duyệt với hai cửa sổ để thử vào phòng và chơi. Nếu chưa làm, ghi UNVERIFIED kèm lý do.
