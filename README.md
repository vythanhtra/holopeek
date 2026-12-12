# holopeek
## HoloPeek

Ảnh hologram nổi 3D trên điện thoại: camera trước theo dõi mắt, phép chiếu lệch trục (head-coupled perspective) biến màn hình thành một ô cửa sổ có chiều sâu.

Mở bằng Safari: https://vythanhtra.github.io/holopeek/

### Kiểm thử

- `npm test`: test tự động cho phần toán dò mắt, đổi hệ trục khi xoay màn hình và bộ lọc One Euro (`track.js`).
- Trên iPhone: bấm **Hiệu chỉnh** để đổi bộ lọc (One Euro / Lerp bản cũ / Tắt), chỉnh min cutoff, beta, góc nhìn camera, khoảng cách hai mắt, vị trí camera, bật/tắt bù hướng xoay. Thiết lập được lưu trên máy.
- Bảng số liệu hiển thị: FPS hiển thị, FPS dò mắt, thời gian nhận diện, độ trễ từ lúc chụp tới lúc có toạ độ mắt (nếu trình duyệt cung cấp `captureTime`), tuổi của toạ độ mắt khi vẽ, vị trí mắt (cm), góc xoay và kích thước khung camera.
