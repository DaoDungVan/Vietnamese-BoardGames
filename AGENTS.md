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

Lô tô Việt Nam dùng bộ số 1–90. Mẫu chuẩn là tờ dò giấy do chủ repo cung cấp.

- Mỗi người có **2 tờ dò**. Mỗi tờ có 3 khối × 3 hàng × 9 cột (9 hàng), mỗi hàng đúng **5 số**, tổng **45 số**.
- Hai tờ của một người gộp lại đủ **90 số**, không trùng. Người khác nhau nhận cách sắp xếp khác nhau.
- Cột 0 là 1–9, cột 1 là 10–19, …, cột 8 là 80–90. Trong mỗi khối, cột nào cũng có 1–3 số.
- Số trong cột xếp **ngẫu nhiên**, không ép tăng dần.
- Hai tờ của một người **luôn cùng một màu**, màu chọn ngẫu nhiên cho từng người. Người khác nhau có thể trùng màu, số vẫn khác.
- Máy quay số ngẫu nhiên, không lặp lại, cho đến hết 90 số.
- Có chơi ăn thua nên thứ tự số, tờ dò và màu phải lấy từ nguồn mật mã (`src/game/secure-random.ts`). Không dùng `Math.random` cho ván thật.
- **Kinh:** một hàng ngang bất kỳ đủ 5 số đã được gọi và đánh dấu. Người bấm Kinh hợp lệ đầu tiên thắng và ván kết thúc. Không có luật Lô riêng và không cần kín cả tờ.
- Người chơi **tự** đánh dấu: bấm số nào trên tờ cũng được, bấm lần nữa để bỏ. Hệ thống **không đánh hộ**. Lỡ số vẫn **được đánh bù** bất cứ lúc nào khi ván còn chạy; không khóa số đã lỡ. Số đúng hay sai chỉ được kiểm tra khi bấm Kinh; Kinh sai thì ván vẫn tiếp tục.
- Hệ thống tự quay số (không có người cầm cái), mặc định **10 giây** một số (`DRAW_INTERVAL_MS`), để người chơi điện thoại kịp cuộn qua 2 tờ.
- **Không giới hạn người chơi** trong phòng; ai vào cũng được 2 tờ riêng. Không thêm giới hạn số người.
- Tên trùng trong phòng được thêm số (ví dụ "Cô Ba 2") để phân biệt người kinh.
- **Phòng nhiều người:** chủ phòng tạo phòng và nhận mã PIN 6 số. Người chơi vào bằng mã PIN hoặc link mời `/join/<mã>`, chỉ cần nhập tên, không đăng nhập. Số được quay chung cho cả phòng, mỗi người có vé riêng.
- **Phòng không được lưu:** ván kết thúc (có người kinh, hoặc hết số) thì phòng bị xóa ngay; không còn ai kết nối quá 5 phút, hoặc người cuối bấm rời lúc đang chờ, thì cũng bị xóa. Không thêm database cho phòng.
- **Khóa phòng khi đã bắt đầu:** người mới không được vào giữa ván, vì tờ mới có thể đã đủ hàng từ các số đã quay. Không được nới luật này.
- **Vào lại:** mỗi chỗ có mã bí mật (`token`), chỉ gửi cho chính người đó. Mất kết nối, tải lại trang hay đóng tab thì vào lại đúng tờ và các số đã đánh. Lúc đang chờ, chỗ được giữ 5 phút; đang chơi thì giữ đến hết ván, kể cả khi đã bấm rời phòng.
- Sau số thứ 90 còn một nhịp quay để Kinh trước khi ván đóng.

## Cấu trúc và kiến trúc

Cả frontend và backend nằm trong một dự án NestJS 11 viết bằng TypeScript. Realtime dùng Socket.IO. Không có REST cho luồng chơi. Package manager là **pnpm** (không dùng npm hay yarn).

- `src/game/loto.logic.ts` là logic thuần: tạo cặp tờ dò, máy quay số, kiểm tra kinh. Không phụ thuộc NestJS.
- `src/game/room.service.ts` quản lý phòng trong bộ nhớ: người chơi, chủ phòng, timer quay số, kinh, xóa phòng, và phát sự kiện `changed`.
- `src/game/game.gateway.ts` nhận sự kiện socket và gửi `room:state` riêng cho từng người. Event:
  - client → server: `room:create`, `room:join`, `room:resume`, `room:start`, `room:leave`, `game:mark`, `game:kinh`
  - server → client: `room:state`, `room:error`, `room:message`, `room:resume-failed`, `room:replaced`
- `src/game/room.model.ts` là dữ liệu phòng, người chơi và hàm thuần đi kèm.
- `client/seat.ts` lưu chỗ ngồi trong trình duyệt; `client/connection.ts` lo vào lại và rời phòng.
- `src/game/dto/` chứa DTO validate payload. ValidationPipe toàn cục không áp dụng cho WebSocket, nên gateway gắn `@UsePipes` trực tiếp.
- `src/pages/` là controller render trang: `/` và `/join/:code`.
- `src/shared/protocol.ts` là kiểu dùng chung giữa server và trình duyệt. Chỉ chứa type.
- `src/shared/` chỉ chứa type hoặc hàm thuần dùng được ở cả server và trình duyệt.
- `src/app.setup.ts` cấu hình `IoAdapter`, file tĩnh và view engine EJS, dùng chung cho `main.ts` và e2e.
- `views/index.ejs` là giao diện do Nest render. Logo là con dấu **美風** (Mỹ Phong) ở `views/partials/logo.ejs`. Biểu tượng tab (`public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`) dùng cùng hai chữ 美風; đổi logo thì tạo lại cả ba. Nét chữ xuất từ font Yuji Syuku (SIL OFL) thành path tĩnh, không sửa path bằng tay.
- `public/css/`: `style.css` (nền, nút, thẻ), `lobby.css` (sảnh, phòng chờ), `game.css` (màn chơi). Phong cách: trò chơi dân gian, nền giấy sáng, tờ dò giống tờ giấy thật. **Không** dùng kiểu sòng bạc (viền vàng, ánh sáng, pháo hoa).
- `client/` là code trình duyệt bằng TypeScript: `main.ts` (socket, sự kiện), `render.ts` (khung phòng, phòng chờ), `render-game.ts` (màn chơi), `animations.ts` (mọi hiệu ứng GSAP), `fonts.ts` (font tự host: Be Vietnam Pro cho chữ, Oswald cho số). esbuild đóng gói ra `public/js/app.js`; file này được sinh tự động, không sửa và không commit.
- `client/voice.ts` đọc số và tên người kinh bằng Web Speech API với giọng tiếng Việt của máy; không gọi dịch vụ TTS ngoài. Cách đọc số ở `src/shared/number-words.ts`.
- Hiệu ứng mới đặt trong `client/animations.ts` và phải tôn trọng `prefers-reduced-motion`.
- `src/**/*.spec.ts` là unit test (Jest). `test/app.e2e-spec.ts` là test realtime bằng socket.io-client thật.
- Mỗi file giữ dưới khoảng 300 dòng. Khi file lớn lên, tách thành module mới thay vì nhồi thêm.

## Deploy

- Deploy bằng Render Blueprint (`render.yaml`), một instance duy nhất. Không chuyển sang nền tảng serverless (ví dụ Vercel) khi phòng còn lưu trong bộ nhớ.
- Đổi phiên bản pnpm hoặc Node thì sửa cả `package.json` và `render.yaml`.
- Agent không tự deploy; push vào `main` sẽ tự deploy nên càng không được push thẳng.

## Dependency

- Thêm gói bằng `pnpm add`, commit cùng `pnpm-lock.yaml`.
- Sau khi đổi dependency, chạy `pnpm audit` và báo kết quả. Không thêm gói có lỗ hổng chưa có bản vá.
- Script cài đặt của dependency bị chặn mặc định (`allowBuilds` trong `pnpm-workspace.yaml`). Không bật thêm khi chưa được chủ repo đồng ý.

## Việc một thay đổi

1. Task có mục tiêu và giới hạn. Không tự diễn giải phạm vi.
2. Tạo nhánh từ `main` mới nhất, đúng prefix `feat|fix|chore|docs/<tên>-<topic>`. Chỉ sửa file trong phạm vi.
3. Chạy gate: `pnpm verify`. Gate phải PASS trước khi báo xong.
4. Commit theo Conventional Commits, body có bằng chứng gate (lệnh đã chạy và kết quả).

## Gate

- `pnpm verify` = `pnpm build` (kiểm tra kiểu client, đóng gói, build Nest) + `pnpm test` (unit) + `pnpm test:e2e` (realtime). Đây là gate duy nhất.
- Thay đổi UI (`views/`, `client/`, `public/`): chạy `pnpm start:dev`, mở trình duyệt với hai cửa sổ để thử vào phòng và chơi. `start:dev` chỉ đóng gói client một lần: sửa `client/` thì chạy `pnpm build:client` rồi tải lại trang. Nếu chưa thử, ghi UNVERIFIED kèm lý do.
