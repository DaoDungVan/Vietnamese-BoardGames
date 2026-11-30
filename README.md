# Lô Tô

**Lô Tô Mỹ Phong 美風** — trò chơi lô tô truyền thống Việt Nam, nhiều người chơi cùng lúc theo thời gian thực. Cả giao diện và server nằm trong một dự án NestJS (TypeScript), dùng Socket.IO và GSAP.

## Chạy game

Cần Node.js 20.11 trở lên và pnpm.

```powershell
pnpm install
pnpm start:dev
```

Mở `http://localhost:3000`. Để mời người khác trong cùng mạng, mở game bằng địa chỉ IP của máy chủ (ví dụ `http://192.168.1.10:3000`) rồi mới gửi link mời.

## Cách chơi

1. Chủ phòng nhập tên, bấm **Tạo phòng mới**, nhận mã PIN 6 số và link mời.
2. Bạn bè vào bằng một trong hai cách, không cần đăng nhập:
   - nhập tên và **mã PIN** ở trang chủ;
   - mở **link mời** và chỉ cần nhập tên.
3. Chủ phòng bấm **Bắt đầu**. Hệ thống tự quay số cho cả phòng, 10 giây một số, ngẫu nhiên và không trùng. Máy đọc to từng số.
4. Mỗi người có **2 tờ dò**. Tự bấm vào số được gọi để đặt cờ; bấm nhầm thì bấm lần nữa để bỏ. Hệ thống không đánh hộ; lỡ số vẫn đánh bù được khi ván còn chạy.
5. **Kinh!** khi một hàng ngang bất kỳ đủ 5 số. Người kinh đầu tiên thắng, máy đọc tên người đó và ván kết thúc. Kinh sai thì ván vẫn tiếp tục.

Không giới hạn số người chơi, ai vào cũng được phát tờ.

Đã bấm Bắt đầu thì phòng khóa, người mới không vào được nữa.

Rớt mạng, tắt màn hình điện thoại, tải lại trang hay lỡ đóng tab: mở lại link mời (hoặc trang chủ) trên **cùng máy, cùng trình duyệt** là vào lại đúng tờ và các số đã đánh. Nếu chưa tự vào thì bấm **Vào lại phòng**. Chế độ ẩn danh đóng đi là mất chỗ.

Phòng không được lưu lại: ván kết thúc, hoặc không còn ai kết nối quá 5 phút, thì mã và link hết hiệu lực.

## Tờ dò

- Mỗi tờ 3 khối × 3 hàng × 9 cột, mỗi hàng 5 số, tổng 45 số. Hai tờ gộp đủ 90 số.
- Số xếp ngẫu nhiên. Hai tờ của một người cùng một màu, màu chọn ngẫu nhiên.
- Thứ tự quay số, tờ dò và màu lấy từ bộ sinh số mật mã, không đoán trước được.

## Đưa lên Render (gói miễn phí)

Cấu hình nằm sẵn trong `render.yaml`, lấy code từ nhánh `main`.

1. Merge các thay đổi vào `main`.
2. Đăng nhập [render.com](https://render.com) bằng GitHub.
3. Chọn **New → Blueprint**, chọn repo này, rồi bấm áp dụng.
4. Đợi build xong, mở địa chỉ `.onrender.com` mà Render cấp và gửi link mời cho cả nhà.

Giới hạn của gói miễn phí ([tài liệu](https://render.com/docs/free)):

- Server ngủ sau 15 phút không có hoạt động; mở lại mất khoảng 1 phút. Trước khi chơi nên mở link sớm.
- Render có thể khởi động lại bất cứ lúc nào, và mỗi lần push vào `main` là deploy lại. Cả hai đều làm mất các phòng đang chơi.
- Chỉ chạy một server (phòng lưu trong bộ nhớ nên cũng không được chạy nhiều hơn).

## Kiểm tra

```powershell
pnpm verify
```

```powershell
pnpm audit
```

## Lưu ý

- Lúc đang chờ, người rớt mạng được giữ chỗ 5 phút. Bấm **Rời phòng** lúc đang chờ là bỏ chỗ ngay.
- Không có đăng nhập nên một người mở nhiều máy vẫn lấy được nhiều chỗ trước khi ván bắt đầu. Chủ phòng nên xem danh sách người chơi trước khi bấm Bắt đầu.
- Giọng đọc dùng giọng tiếng Việt cài sẵn trên máy của từng người. Máy chưa có giọng tiếng Việt thì game hiện thông báo. Có nút tắt giọng đọc.
- Thời gian giữa hai lần quay là 10 giây. Đổi bằng biến môi trường `DRAW_INTERVAL_MS`.

## Cấu trúc

```
src/
  main.ts, app.setup.ts      khởi động, Socket.IO, view engine, file tĩnh
  pages/                     render trang "/" và "/join/:code"
  game/                      luật lô tô, phòng, gateway Socket.IO, DTO
  shared/protocol.ts         kiểu dùng chung server và trình duyệt
views/                       giao diện do Nest render, logo 美風
client/                      TypeScript chạy trên trình duyệt + hiệu ứng GSAP
public/css/                  kiểu dáng
public/js/                   sinh tự động khi build
test/                        e2e realtime
render.yaml                  cấu hình deploy Render
AGENTS.md                    quy tắc cho AI agent
```
