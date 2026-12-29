# Mỹ Phong Quán

**Mỹ Phong Quán 美風** — trò chơi dân gian Việt Nam (Lô Tô, Bầu Cua, Xì Dách, Ghép Mười), nhiều người chơi cùng lúc theo thời gian thực. Cả giao diện và server nằm trong một dự án NestJS (TypeScript), dùng Socket.IO và GSAP.

Bản chạy thật: **https://loto.daodungvan.io.vn** · Giám sát: **https://grafana.daodungvan.io.vn**

## Kiến trúc

```mermaid
flowchart LR
  user([Người chơi]) -->|HTTPS 443| nginx
  dev([git push]) --> actions[GitHub Actions<br/>build, test, deploy]

  subgraph vps["VPS Ubuntu - ufw chỉ mở SSH, 80, 443"]
    nginx[Nginx + Certbot]
    app[NestJS + Socket.IO<br/>systemd, 127.0.0.1:3100]
    db[(PostgreSQL<br/>127.0.0.1:5432)]
    subgraph docker[Docker Compose]
      prom[Prometheus]
      node[node-exporter]
      grafana[Grafana]
      am[Alertmanager]
    end
    nginx --> app --> db
    nginx --> grafana --> prom
    prom -->|":9101 /metrics"| nginx
    prom --> node
    prom --> am
  end

  actions -->|SSH| app
  actions -->|kết quả deploy| tg([Telegram])
  am -->|cảnh báo| tg
```

| Phần | Công nghệ | Ở đâu trong repo |
| --- | --- | --- |
| App (server và giao diện) | NestJS, TypeScript, Socket.IO, EJS | `src/`, `client/`, `views/` |
| Dữ liệu | PostgreSQL (tài khoản, câu rao số) | `src/account/`, `src/calls/` |
| Reverse proxy, HTTPS | Nginx, Certbot | `monitoring/nginx/` |
| Chạy nền | systemd | `deploy/loto.service` |
| CI/CD, báo Telegram | GitHub Actions | `.github/workflows/`, `scripts/` |
| Giám sát, cảnh báo | Prometheus, Grafana, Alertmanager | `monitoring/` |

Dựng lại từ VPS trắng, deploy, tường lửa và lệnh hay dùng: [docs/van-hanh.md](docs/van-hanh.md). Xử lý cảnh báo: [monitoring/README.md](monitoring/README.md).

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
3. Chủ phòng chọn **1 tờ** hoặc **2 tờ** cho ván. Ván 1 tờ thì mỗi người chọn một tờ, tờ còn lại bị khóa (chưa chọn thì chơi tờ 1). Chủ phòng bấm **Bắt đầu**. Hệ thống tự quay số cho cả phòng (ván 2 tờ 10 giây một số, ván 1 tờ 6 giây), ngẫu nhiên và không trùng. Máy đọc to từng số.
4. Mỗi người có **2 tờ dò**. Tự bấm vào số được gọi để đặt cờ; bấm nhầm thì bấm lần nữa để bỏ. Hệ thống không đánh hộ; lỡ số vẫn đánh bù được khi ván còn chạy.
5. **Kinh!** khi một hàng ngang bất kỳ đủ 5 số. Người kinh đầu tiên thắng, máy đọc tên người đó và ván kết thúc. Kinh sai thì ván vẫn tiếp tục.

Không giới hạn số người chơi, ai vào cũng được phát tờ.

Có người bận hoặc văng khỏi ván thì chủ phòng bấm **Tạm dừng**: số ngừng ra cho cả phòng, vẫn đánh bù và bấm Kinh được. Bấm **Quay tiếp** thì đợi trọn một nhịp mới ra số kế. Nếu chính chủ phòng bị mất kết nối thì ai trong phòng cũng tạm dừng hoặc quay tiếp được.

Hết ván, chủ phòng bấm **Chơi tiếp ván mới**: giữ nguyên phòng và mã, mọi người được phát tờ mới.

Đang trong ván thì phòng khóa, người mới không vào được; giữa hai ván thì vào được.

Rớt mạng, tắt màn hình điện thoại, tải lại trang hay lỡ đóng tab: mở lại link mời (hoặc trang chủ) trên **cùng máy, cùng trình duyệt** là vào lại đúng tờ và các số đã đánh. Nếu chưa tự vào thì bấm **Vào lại phòng**. Chế độ ẩn danh đóng đi là mất chỗ.

Phòng không được lưu lâu dài: mọi người rời đi, hoặc không còn ai kết nối quá 5 phút, thì mã và link hết hiệu lực.

## Mỹ Phong Quán: bốn trò

Chọn **Lô Tô**, **Bầu Cua**, **Xì Dách** hoặc **Ghép Mười** ở trang chủ rồi tạo phòng. Mỗi phòng một trò, muốn chơi trò khác thì tạo phòng mới. Không có tiền: Bầu Cua và Xì Dách **chỉ chơi điểm**, có bảng cộng dồn riêng từng trò; Ghép Mười không tính điểm.

- **Bầu Cua:** một người bấm **Làm cái**. Mọi người chọn mức điểm rồi bấm vào cửa (đặt mấy cửa cũng được). Đặt xong bấm **Chốt**; cái thấy mọi người chốt đủ thì **Lắc**, rồi **Mở bát**.
- **Xì Dách:** đặt điểm, cái vuốt xấp bài để xào rồi đưa **kinh bài**. Mỗi người được **tối đa 2 tụ**. Kéo từ từ ở góc dưới bên trái lá bài để **nặn** (lật chậm), hoặc **Lật luôn**. Tới lượt thì **Rút lá dưới** hoặc **Dằn**. Cái **Xét** từng người hoặc **Xét hết**.
- **Ghép Mười:** cái được 8 lá, người khác 7 lá. Ghép cặp A+9, 2+8, 3+7, 4+6, 5+5, 10 với J/Q/K. Cái bỏ 1 lá mở màn; tới lượt thì ăn lá người trước vừa bỏ hoặc bốc 1 lá, rồi bỏ 1 lá. Đủ **4 cặp** trước là thắng; đã có 3 cặp thì ai bỏ ra đúng lá cần là giành thắng ngay, chưa tới lượt cũng được.

Luật chi tiết ở [docs/luat-choi.md](docs/luat-choi.md).

## Câu rao số

Trang `/cau-rao` (link ở cuối sảnh) lưu các câu hò cho từng số từ 1 đến 90. Ai cũng xem được; đăng nhập Google ở trang chủ rồi thì thêm được câu, và chỉ sửa, xóa được câu của mình. Cần `DATABASE_URL` và `GOOGLE_CLIENT_ID`.

| Phương thức | Đường dẫn | Việc |
| --- | --- | --- |
| GET | `/api/calls` | Danh sách |
| GET | `/api/calls/:id` | Một câu |
| POST | `/api/calls` | Thêm `{ "number": 15, "text": "..." }` |
| PUT | `/api/calls/:id` | Sửa |
| DELETE | `/api/calls/:id` | Xóa |
| GET | `/api/health` | Server còn sống |

## Tiếng Hoa

Bấm **中文** ở góc trên để đổi sang tiếng Hoa giản thể (giọng đọc tiếng Quảng Đông; máy phải có sẵn giọng Quảng Đông / Hồng Kông). Mỗi người chọn riêng, người cùng phòng không bị đổi theo.

## Event đặc biệt CHAGEE

Khi công tắc `EVENT_ENABLED` bật, chỉ tài khoản có Gmail đặt trong `EVENT_OWNER_EMAIL` mới thấy nút **Mở event đặc biệt**. Event mật: trang chủ không nhắc tới mã. Mã phòng là chữ `CHAGEE`, mọi người gõ mã hoặc mở link `/join/CHAGEE`, không cần đăng nhập.

- Hàng nào đủ 5 số đã gọi là hệ thống **tự tính Kinh**, không cần đánh dấu hay bấm. Có giọng đọc tên người phải mời.
- Người đã Kinh phải mời và ngồi xem. **Người cuối cùng chưa Kinh được uống free.**
- Chủ chọn kiểu trước khi bắt đầu: **Một ván loại dần** (khoảng 10 phút) hoặc **Nhiều ván** (có người Kinh là hết ván; đông người thì mất vài giờ).
- Những người còn lại đủ hàng cùng một lúc thì ván đó không tính, chơi tiếp.
- Bắt đầu rồi thì chốt danh sách. Ai rớt mạng vẫn giữ chỗ và vẫn bị tự Kinh.
- Xong event thì bấm **Chơi event mới**, hoặc **Đóng event** để xóa phòng.

Cài lần đầu: thêm `EVENT_OWNER_EMAIL` trên Render (cần có sẵn `DATABASE_URL`), rồi **đăng xuất và đăng nhập lại** một lần.

Bật khi có đợt mới: đặt `EVENT_ENABLED` = `on` trên Render. Tắt (ẩn nút): xóa biến đó. Đổi biến thì server khởi động lại, đừng đổi khi đang có người chơi.

Phòng event nằm trong bộ nhớ server: deploy, khởi động lại, hoặc Render ngủ do lâu không ai truy cập thì mất tiến trình.

## Đăng nhập Google (không bắt buộc)

Dùng để nhớ tên và hiện ảnh đại diện Google cho mọi người trong phòng. Muốn đổi tên lâu dài thì sửa rồi bấm **Lưu**. Ai không đăng nhập vẫn nhập tên chơi như thường. Tên lưu trong trình duyệt; đăng nhập ở máy khác thì lấy tên tài khoản Google. Mở link trong Zalo hoặc Messenger thường không đăng nhập Google được.

Bật tính năng bằng biến môi trường `GOOGLE_CLIENT_ID` (không có thì nút không hiện):

1. Vào [Google Cloud Console](https://console.cloud.google.com), tạo dự án.
2. Thiết lập màn hình đồng ý OAuth, loại **External**, rồi phát hành (Publish).
3. Mục **Credentials**, tạo **OAuth client ID** loại **Web application**.
4. **Authorized JavaScript origins**: thêm địa chỉ web của game (ví dụ `https://loto-my-phong.onrender.com`) và `http://localhost:3000`.
5. Đặt Client ID vào `GOOGLE_CLIENT_ID`. Bản trên Render đã có sẵn trong `render.yaml`. Game không cần Client Secret.

Chạy thử trên máy:

```powershell
$env:GOOGLE_CLIENT_ID = "xxxx.apps.googleusercontent.com"
```

```powershell
pnpm start:dev
```

### Đồng bộ tên giữa các máy

Đặt thêm `DATABASE_URL` (Postgres) thì tên được lưu theo tài khoản Google: đổi ở máy này, máy khác đăng nhập sẽ thấy. Không đặt thì tên chỉ lưu trong từng trình duyệt.

Dùng [Neon](https://neon.com) (gói miễn phí):

1. Đăng ký Neon, tạo project, chọn vùng Singapore.
2. Bấm **Connect**, chép chuỗi kết nối bắt đầu bằng `postgresql://`.
3. Trên Render, mở dịch vụ → **Environment** → thêm `DATABASE_URL`, dán chuỗi đó rồi lưu.

Chuỗi này chứa mật khẩu: không gửi cho ai, không ghi vào file trong repo. Bảng được tạo tự động ở lần đăng nhập đầu tiên. Người đã đăng nhập trước khi bật đồng bộ phải đăng nhập lại một lần.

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

- Ngoài ván, người rớt mạng được giữ chỗ 5 phút. Bấm **Rời phòng** ngoài ván là bỏ chỗ ngay.
- Không có đăng nhập nên một người mở nhiều máy vẫn lấy được nhiều chỗ trước khi ván bắt đầu. Chủ phòng nên xem danh sách người chơi trước khi bấm Bắt đầu.
- Giọng đọc dùng giọng tiếng Việt cài sẵn trên máy của từng người. Máy chưa có giọng tiếng Việt thì game hiện thông báo. Có nút tắt giọng đọc.
- Thời gian giữa hai lần quay: ván 2 tờ 10 giây, đổi bằng biến môi trường `DRAW_INTERVAL_MS`; ván 1 tờ 6 giây (đặt biến này ngắn hơn 6 giây thì ván 1 tờ theo luôn).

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
docs/                        luật chơi và hướng dẫn vận hành
```
