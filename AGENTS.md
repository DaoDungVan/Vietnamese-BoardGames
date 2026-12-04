# AGENTS.md — Entrypoint cho AI agent

Người đọc đầu tiên là agent. File này là lớp điều phối: việc bị cấm, phạm vi, quy tắc trò chơi và gate kiểm tra.

Đọc theo thứ tự, rồi dừng:

1. **Core safety** — phần dưới của file này.
2. **Luật lô tô** — nguồn chân lý cho hành vi game.
3. **Kiến trúc** — mục "Cấu trúc và kiến trúc".
4. **Quy trình một thay đổi** — mục "Việc một thay đổi".

## Core safety

- Không đưa secrets, token, API key vào code, log, commit, hay PR body. Secret duy nhất là `DATABASE_URL`, chỉ đặt trên Render; nếu thấy file `.env` thì không commit.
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
- **Tạm dừng:** chủ phòng bấm Tạm dừng / Quay tiếp khi ván đang chạy; chủ phòng mất kết nối thì ai trong phòng cũng bấm được. Đang tạm dừng không ra số, vẫn đánh bù và Kinh được, phòng vẫn khóa. Quay tiếp thì đợi trọn một nhịp mới ra số. Hệ thống không tự tạm dừng.
- **Không giới hạn người chơi** trong phòng; ai vào cũng được 2 tờ riêng. Không thêm giới hạn số người.
- Tên trùng trong phòng được thêm số (ví dụ "Cô Ba 2") để phân biệt người kinh.
- **Phòng nhiều người:** chủ phòng tạo phòng và nhận mã PIN 6 số. Người chơi vào bằng mã PIN hoặc link mời `/join/<mã>`, chỉ cần nhập tên, không đăng nhập. Số được quay chung cho cả phòng, mỗi người có vé riêng.
- **Số tờ mỗi ván:** chủ phòng chọn 1 hoặc 2 tờ (mặc định 2) trước khi bắt đầu. Ván 1 tờ: mỗi người chọn tờ 1 hoặc 2 **trước khi quay số**, tờ còn lại bị khóa (không đánh, không tính kinh). Chưa chọn thì chơi tờ 1. Không cho đổi tờ khi ván đã chạy.
- **Chơi tiếp:** hết ván (có người kinh hoặc hết số) phòng và mã được giữ. Chủ phòng bấm Chơi tiếp thì xáo số mới, phát tờ mới cho tất cả, xóa dấu, về màn chờ.
- **Phòng không lưu lâu dài:** không còn ai trong phòng, hoặc không ai kết nối quá 5 phút, thì phòng bị xóa. Không thêm database cho phòng.
- **Khóa phòng khi đang trong ván:** người mới không được vào giữa ván, vì tờ mới có thể đã đủ hàng từ các số đã quay. Giữa hai ván thì vào được. Không được nới luật này.
- **Vào lại:** mỗi chỗ có mã bí mật (`token`), chỉ gửi cho chính người đó. Mất kết nối, tải lại trang hay đóng tab thì vào lại đúng tờ và các số đã đánh. Đang trong ván thì giữ chỗ đến hết ván, kể cả khi đã bấm rời; ngoài ván thì giữ 5 phút, bấm rời là bỏ chỗ.
- Sau số thứ 90 còn một nhịp quay để Kinh trước khi ván đóng.

## Event đặc biệt

Luật riêng của phòng `CHAGEE`; phòng thường không đổi.

- **Quyền mở:** server tra phiên đăng nhập ra tài khoản và so Gmail đã xác minh với `EVENT_OWNER_EMAIL`. Không tin cờ do trình duyệt gửi, không ghi email chủ event vào repo.
- **Công tắc:** chỉ khi `EVENT_ENABLED=on` mới hiện nút và cho mở. Mặc định tắt; không xóa code event khi hết đợt.
- **Tự Kinh:** hàng đủ 5 số **đã gọi** trên tờ đang chơi là bị Kinh, không xét dấu, không có nút Kinh.
- Người bị Kinh phải mời và ngồi xem. Người cuối cùng chưa bị Kinh được uống free.
- Mọi người còn lại đủ hàng cùng một số thì không ai bị loại, ván đó không tính.
- Hai kiểu: `single` (một ván loại dần, mặc định) và `rounds` (có người Kinh là hết ván). Chọn trước khi bắt đầu, cần ít nhất 2 người.
- Bắt đầu rồi thì khóa phòng đến khi mở event mới; không bỏ chỗ của ai. Phòng event không tự xóa, chỉ chủ đóng.
- Quyền chủ phòng event không chuyển cho người khác.
- Event mật: trang chủ không hiện mã, logo hay lời mời event; chỉ người có link hoặc đã vào phòng mới thấy.
- Giao diện event (class `event-theme`, `views/partials/chagee.ejs`) theo màu logo CHAGEE, ảnh lấy từ link ngoài chủ repo đưa. Giữ dòng "không phải chương trình của CHAGEE" để không ai hiểu nhầm là của hãng.

## Đăng nhập

- Đăng nhập Google **không bắt buộc**; ô nhập tên cho khách luôn phải còn.
- Dùng để nhớ tên trong trình duyệt (`client/account.ts`) và hiện ảnh đại diện trong phòng. Tên chỉ đổi lâu dài khi bấm **Lưu**.
- **API tài khoản** (`src/account/`): server kiểm tra chữ ký ID token bằng `google-auth-library`, cấp mã phiên riêng và chỉ lưu mã băm. Đọc hoặc đổi tên phải có phiên hợp lệ. Không được bỏ bước kiểm tra này.
- Cơ sở dữ liệu Postgres chỉ lưu tài khoản và phiên (`DATABASE_URL`); email chỉ lưu cho chủ event. Không có thì game vẫn chạy, tên lưu trong trình duyệt. Lỗi cơ sở dữ liệu không được ảnh hưởng phần chơi và không được lộ chi tiết kết nối.
- Tên và ảnh gửi vào **phòng chơi** vẫn do trình duyệt tự khai, không phải danh tính đã xác thực. Muốn cấp quyền trong phòng theo tài khoản thì server phải tự lấy từ phiên.
- Ảnh do trình duyệt gửi lên chỉ được nhận nếu nằm trên máy chủ ảnh của Google (`src/shared/avatar.ts`). Không nới thành địa chỉ bất kỳ.
- `GOOGLE_CLIENT_ID` được phép công khai. Không dùng và không lưu Client Secret.

## Cấu trúc và kiến trúc

Cả frontend và backend nằm trong một dự án NestJS 11 viết bằng TypeScript. Realtime dùng Socket.IO. Không có REST cho luồng chơi. Package manager là **pnpm** (không dùng npm hay yarn).

- `src/game/loto.logic.ts` là logic thuần: tạo cặp tờ dò, máy quay số, kiểm tra kinh. Không phụ thuộc NestJS.
- `src/game/room.lobby.ts` quản lý phòng trong bộ nhớ: tạo, vào, vào lại, rời, xóa; phát `changed` (cả phòng), `player` (một người), `closed`.
- `src/game/room.service.ts` kế thừa lobby: bắt đầu, timer quay số, tạm dừng, đánh dấu, kinh, chơi tiếp. Đánh dấu chỉ gửi lại cho người đó, đừng gửi cả phòng.
- `src/game/room.event.ts` là luật event; `client/event.ts` và `client/laugh.ts` là phần trình duyệt. Tiếng cười ở `public/sounds/cuoi.m4a` (chủ repo tự ghi).
- `src/game/game.gateway.ts` nhận sự kiện socket và gửi `room:state` riêng cho từng người. Event:
  - client → server: `room:create`, `room:join`, `room:resume`, `room:sheet-count`, `room:choose-sheet`, `room:start`, `room:pause`, `room:again`, `room:leave`, `game:mark`, `game:kinh`, `event:open`, `event:mode`, `event:close`
  - server → client: `room:state`, `room:error`, `room:message`, `room:resume-failed`, `room:replaced`, `room:closed`
- `src/game/room.pause.ts` là luật tạm dừng (ai được bấm).
- `src/game/room.model.ts` là dữ liệu phòng, người chơi và hàm thuần đi kèm; `room.rules.ts` là luật đánh dấu, khóa tờ và kinh.
- `client/seat.ts` lưu chỗ ngồi trong trình duyệt; `client/connection.ts` lo vào lại và rời phòng.
- `src/game/dto/` chứa DTO validate payload. ValidationPipe toàn cục không áp dụng cho WebSocket, nên gateway gắn `@UsePipes` trực tiếp.
- `src/pages/` là controller render trang: `/` và `/join/:code`.
- `src/shared/protocol.ts` là kiểu dùng chung giữa server và trình duyệt. Chỉ chứa type.
- `src/shared/` chỉ chứa type hoặc hàm thuần dùng được ở cả server và trình duyệt.
- `src/app.setup.ts` cấu hình `IoAdapter`, file tĩnh và view engine EJS, dùng chung cho `main.ts` và e2e.
- `views/index.ejs` là giao diện do Nest render. Logo là con dấu **美風** (Mỹ Phong) ở `views/partials/logo.ejs`. Biểu tượng tab (`public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`) dùng cùng hai chữ 美風; đổi logo thì tạo lại cả ba. Nét chữ xuất từ font Yuji Syuku (SIL OFL) thành path tĩnh, không sửa path bằng tay.
- `public/css/`: `style.css` (nền, nút, thẻ), `lobby.css` (sảnh, phòng chờ), `game.css` (màn chơi), `modes.css` (chọn số tờ, khóa tờ, tạm dừng, chơi tiếp), `event.css` (event đặc biệt). Phong cách: trò chơi dân gian, nền giấy sáng, tờ dò giống tờ giấy thật. **Không** dùng kiểu sòng bạc (viền vàng, ánh sáng, pháo hoa).
- `client/` là code trình duyệt bằng TypeScript: `main.ts` (socket, sự kiện), `render.ts` (khung phòng), `render-waiting.ts` (màn chờ, chọn tờ), `render-game.ts` (màn chơi), `sheet.ts` (dựng tờ dò), `animations.ts` (mọi hiệu ứng GSAP), `fonts.ts` (font tự host: Be Vietnam Pro cho chữ, Oswald cho số). esbuild đóng gói ra `public/js/app.js`; file này được sinh tự động, không sửa và không commit.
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
