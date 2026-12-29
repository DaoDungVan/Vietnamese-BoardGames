# Luật chơi và quy định tính năng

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
- Hệ thống tự quay số (không có người cầm cái), mặc định **10 giây** một số (`DRAW_INTERVAL_MS`), để người chơi điện thoại kịp cuộn qua 2 tờ. Ván **1 tờ** quay **6 giây** một số (chủ repo thấy 10 giây lâu), kể cả event.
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

## Bầu Cua và Xì Dách

Luật chủ repo đã chốt. Mục "Luật lô tô" chỉ áp dụng cho lô tô.

### Chung

- Chọn trò ở trang chủ rồi tạo phòng; người được mời không phải chọn. Phòng giữ nguyên một trò, **không đổi trò trong phòng** (chủ repo bỏ vì dư); muốn chơi trò khác thì tạo phòng mới. Phòng event chỉ chơi lô tô.
- **Chỉ chơi điểm.** Không ghi tiền (VND, "k"), không nạp rút, không tính chung chi tiền thật. Không được thêm.
- **Làm cái:** ai muốn thì bấm Làm cái khi đang trống, Nghỉ làm cái giữa hai ván. Cái không đặt. Chủ phòng không tự động là cái.
- Bảng điểm cộng dồn và lịch sử ván **riêng từng trò**, mất khi đóng phòng.
- Xúc xắc và bài lấy ngẫu nhiên ở server từ nguồn mật mã. Kết quả hay lá bài chưa được lật thì **không gửi** cho người không được xem.
- Đang trong ván thì giữ chỗ. Cái rớt mạng quá 60 giây: hủy ván và nhả vai cái.

### Bầu Cua

- Đặt 1–6 cửa, mỗi cửa một mức 2, 5, 10 hoặc tự nhập (tối đa 1000). Đổi được tới khi cái lắc. Không giới hạn người.
- Người chơi bấm **Chốt** (không đặt thì chốt "Ván này không đặt"), sửa lại được tới khi lắc. Cái thấy đã chốt mấy người, còn chờ ai; nút Lắc chỉ bật khi người đang có mạng chốt hết, hoặc cái bấm "Lắc luôn, không đợi".
- Cái bấm Lắc (khóa cửa) rồi Mở bát. Ra n con thì thắng n lần mức đặt, không ra thì thua mức đó.
- Người đặt rớt mạng sau khi đã lắc thì vẫn tính.

### Xì Dách

- Đặt điểm trước khi chia. Mỗi người tối đa **2 tụ**, mỗi tụ đặt riêng, rút lần lượt từng tụ, cái xét từng tụ; cái chỉ một tụ.
- Tối đa **20 người kể cả cái**; một bộ bài cho mỗi 10 tụ (kể cả tụ cái).
- Cái xào, một người chơi **kinh bài** (xoay vòng, chỗ cắt đổi thật thứ tự, 10 giây không kinh thì máy kinh). Chia 2 lá từ trên; **rút thêm lấy lá dưới cùng**.
- J, Q, K tính 10. Lá A: tay 2 lá tính 11, 3 lá tính 1 hoặc 10, 4–5 lá tính 1.
- Xì bàng (2 lá A) > Xì dách (A + 10/J/Q/K) > Ngũ linh (5 lá ≤ 21) > điểm thường > quắc. Cùng ngũ linh thì điểm nhỏ thắng. Bằng điểm hoặc cùng quắc là huề.
- Xì bàng, xì dách, ngũ linh **gấp 2** cả khi thắng lẫn thua. Xì bàng, xì dách lật ngay.
- Người chơi rút **lần lượt**, đủ 16 mới được dằn. Cái đủ 15 mới được xét; xét từng tụ rồi rút tiếp được, **đã xét là chốt**.
- **Bài cái úp** với cả bàn, kể cả khi xét và hết ván; cái muốn thì bấm **Khoe bài** (từ lúc tới lượt cái đến trước Ván mới). Chưa khoe thì server không gửi bài cái và lịch sử ghi "úp bài". Riêng cái có xì bàng, xì dách thì lật ngay.
- Lúc đặt điểm, cạnh tên mỗi người ghi đã chọn tụ chưa.
- Ngồi im: cái bấm Bỏ lượt, chưa đủ 16 thì thua, đủ thì coi như dằn.
- Rớt mạng quá 60 giây: huề, nhưng đã quắc thì vẫn thua. Bảng điểm ghi số lần rớt.
- Hết ván phải chờ cái bấm Ván mới mới đặt lại được.
- Vuốt xào bài và nặn bài là hiệu ứng ở trình duyệt, không ảnh hưởng kết quả.
- Nặn là **lật lá bài cứng** nằm úp lên (không phải cuốn góc như xé giấy): kéo thì lật theo tay, "Lật luôn" thì lật một phát. Đang kéo thì trang không được cuộn.

## Ghép Mười

Luật chủ repo mô tả và đã chốt. Tên "Ghép Mười" là tên tạm do chủ repo chưa biết tên trò. Phần "Chung" ở mục trên (làm cái, rớt mạng, bài bí mật) vẫn áp dụng, trừ bảng điểm.

- Bộ bài tây. Cái được **8 lá**, người khác **7 lá**. Cái chia xong đủ 4 cặp thì thắng ngay.
- Cặp: A+9, 2+8, 3+7, 4+6, 5+5, và 10 với J, Q hoặc K. **J, Q, K không ghép với nhau.** Không phân biệt chất.
- Cái bỏ 1 lá mở màn rồi xoay vòng. Tới lượt: **chỉ ăn được lá người trước vừa bỏ** (phải ghép được với lá lẻ), không thích hoặc không ghép được thì **bốc** 1 lá. Sau đó bỏ 1 lá ra bàn. Các lá bỏ trước đó không ăn được nữa.
- **Giành thắng:** ai đã có 3 cặp mà người khác vừa bỏ lá ghép thành cặp thứ 4 thì thắng ngay dù chưa tới lượt, ưu tiên hơn người tới lượt. Máy tự giành. Nhiều người cùng chờ lá đó thì ai gần lượt nhất (tính từ người bỏ) được.
- Hết bài bốc thì xáo các lá trên bàn lại làm bộ bốc.
- **Đủ 4 cặp là thắng, ván dừng ngay.** Chỉ lật bài người thắng.
- **Không tính điểm**, chỉ ghi lịch sử ai thắng; người chơi tự chia với nhau ngoài web.
- Máy tự xếp cặp trên tay và tự báo thắng.
- Trên điện thoại: tới lượt thì tự cuộn tới chỗ bấm, đang trong ván thì ẩn link mời, quá 10 người thì hàng tên vuốt ngang.
- Tối đa **20 người kể cả cái**, cứ 5 người thêm một bộ bài. Ai đang có mạng lúc chia thì vào ván; người khác ngồi xem tới ván sau.
- **Không ai được bỏ lượt** (chủ repo bỏ nút sau khi chơi thử): lượt chỉ qua khi chính người đó bỏ lá. Đừng thêm lại.
- Bài bỏ ra nằm phía trên bài mình, **lá mới nhất đứng đầu** và to hơn. Người thắng hiện bảng lớn như lô tô.
- Ô người đang tới lượt trong danh sách người chơi **phát sáng** (chủ repo yêu cầu; dùng ánh đỏ, đây là ngoại lệ của phong cách "không ánh sáng").
- Rớt mạng quá 60 giây: khách rút khỏi ván, bài trộn lại vào bộ (không lật); cái thì hủy ván.

## Ngôn ngữ

- Tiếng Việt và **tiếng Hoa giản thể**; giọng đọc khi chọn tiếng Hoa là **tiếng Quảng Đông** (zh-HK; chủ repo đổi từ quan thoại, không lấy giọng quan thoại thay thế). Mỗi người chọn riêng bằng nút ở góc trên, lưu trong trình duyệt; mặc định theo ngôn ngữ máy.
- Câu để đọc khác chữ trên màn hình: viết theo lối nói Quảng (phồn thể) ở `src/shared/i18n/yue.ts` và `src/shared/table-words.ts`; trình duyệt gọi `say('câu', {a})`, `yue.spec.ts` gác đủ câu.
- Tiếng Việt là câu gốc và là khóa: trình duyệt gọi `t('câu', {a})` (`client/i18n.ts`), câu server gửi qua `st()`. Từ điển ở `src/shared/i18n/` (`zh.ts`, `zh-page.ts`, `zh-server.ts`, `zh-patterns.ts` cho câu có chỗ trống). Server vẫn chỉ gửi tiếng Việt.
- **Thêm câu mới thì phải thêm bản dịch**; `i18n.spec.ts` quét giao diện, trang và server, thiếu là gate đỏ. Không dịch tên người chơi.

## Đăng nhập

- Đăng nhập Google **không bắt buộc**; ô nhập tên cho khách luôn phải còn.
- Dùng để nhớ tên trong trình duyệt (`client/account.ts`) và hiện ảnh đại diện trong phòng. Tên chỉ đổi lâu dài khi bấm **Lưu**.
- **API tài khoản** (`src/account/`): server kiểm tra chữ ký ID token bằng `google-auth-library`, cấp mã phiên riêng và chỉ lưu mã băm. Đọc hoặc đổi tên phải có phiên hợp lệ. Không được bỏ bước kiểm tra này.
- Cơ sở dữ liệu Postgres chỉ lưu tài khoản, phiên và câu rao số (`DATABASE_URL`); email chỉ lưu cho chủ event. Không có thì game vẫn chạy, tên lưu trong trình duyệt. Lỗi cơ sở dữ liệu không được ảnh hưởng phần chơi và không được lộ chi tiết kết nối.
- Tên và ảnh gửi vào **phòng chơi** vẫn do trình duyệt tự khai, không phải danh tính đã xác thực. Muốn cấp quyền trong phòng theo tài khoản thì server phải tự lấy từ phiên.
- Ảnh do trình duyệt gửi lên chỉ được nhận nếu nằm trên máy chủ ảnh của Google (`src/shared/avatar.ts`). Không nới thành địa chỉ bất kỳ.
- `GOOGLE_CLIENT_ID` được phép công khai. Không dùng và không lưu Client Secret.

## Câu rao số

- Trang `/cau-rao`, API `/api/calls` (`src/calls/`, trình duyệt `client/calls.ts`). Ván lô tô hiện và đọc câu rao của số đang gọi; nhiều câu cùng số thì luân phiên. Không đổi luật chơi và phòng.
- Ai cũng xem được. Thêm phải có phiên đăng nhập; sửa, xóa chỉ người thêm. Server tự lấy tài khoản từ phiên, không gửi mã tài khoản ra ngoài.
- Số 1–90, câu 1–200 ký tự, mỗi tài khoản tối đa 100 câu. Câu người dùng gõ chỉ hiện bằng `textContent`, không dịch.
- `GET /api/health` trả `{"status":"ok"}`, không đụng cơ sở dữ liệu.

