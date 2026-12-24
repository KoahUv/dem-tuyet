/* =====================================================================
   MỌI NỘI DUNG CÁ NHÂN NẰM Ở ĐÂY. Sửa xong bấm Ctrl + S rồi tải lại trang.

   Lưu ý khi sửa:
   - Chỉ sửa phần chữ nằm giữa hai dấu "ngoặc kép".
   - Giữ nguyên dấu phẩy ở cuối mỗi dòng.
   - Muốn dùng dấu ngoặc kép bên trong câu thì viết là \"
   - \n là chỗ xuống dòng, dùng được cho 3 câu ở phần "Bất ngờ cuối".
   - Muốn ẩn một dòng phụ thì để trống: ""
   ===================================================================== */

window.CAU_HINH = {

  /* ---------- Hai đứa mình ---------- */
  tenGoi: "Cục cưng",          // hiện ở màn mở đầu: "Gửi Cục cưng,"
  tenNguoiNhan: "Thùy Trang",  // in trên vé
  tenNguoiGui: "Khoa Vũ",      // in trên vé

  /* ---------- Màn mở đầu ---------- */
  loiMoDau: "Gửi",
  goiYThapSang: "Chạm để thắp sáng",

  /* ---------- 3 điều anh thích (3 quả châu đỏ) ----------
     tieuDe : dòng nhỏ phía trên
     noiDung: câu chính, chữ viết tay
     ghiChu : câu đùa nhỏ bên dưới, để "" nếu không muốn hiện          */
  dieuAnhThich: [
    {
      tieuDe: "Anh thích",
      noiDung: "cách em cười khi ngại",
      ghiChu: "Đang cười đúng không, anh biết mà.",
    },
    {
      tieuDe: "Anh thích cả",
      noiDung: "cách em giận dỗi khi anh đùa",
      ghiChu: "Nên anh sẽ còn đùa tiếp.",
    },
    {
      tieuDe: "Và anh thích",
      noiDung: "sự đáng yêu, ngây thơ của người yêu anh",
      ghiChu: "Người yêu anh là em đó.",
    },
  ],

  goiYTuanLoc: "Ơ, nhìn lên trăng kìa",   // hiện lúc cỗ xe tuần lộc bay ngang; để "" nếu không cần

  /* ---------- 2 voucher hẹn hò (2 quả châu vàng) ---------- */
  voucher: [
    {
      tieuDe: "Vé đi ăn",
      noiDung: "1 buổi đi ăn với anh",
      ghiChu: "Dùng lúc nào cũng được",
    },
    {
      tieuDe: "Vé xem phim",
      noiDung: "1 buổi đi xem phim em chọn",
      ghiChu: "Phim gì anh cũng xem",
    },
  ],

  /* ---------- Bất ngờ cuối ---------- */
  tenBangSang: "Thùy Trang",   // ghép bằng hạt sáng khi hộp quà mở, nên ngắn; để "" nếu không dùng
  goiYHopQua: "Hộp quà đang rung kìa, chạm thử đi",
  tieuDeCuoi: "Giáng sinh đầu tiên\ncủa tụi mình",
  loiRu: "Tối 25/12/2026\nđi chơi với anh nhé?",
  nutDongY: "Đi chứ!",
  nutTraSua: "Đi, nhưng phải có trà sữa",

  // Hiện sau khi người ấy bấm một trong hai nút
  loiNhanDongY: "7h30 anh qua rước bé đi nháaa",
  themKhiChonTraSua: "Trà sữa anh bao.",
  nutXemLai: "Xem lại",

  /* ---------- Vé hẹn (tấm ảnh người ấy lưu lại hoặc gửi lại cho mình) ---------- */
  veHen: {
    nutLay: "Lấy vé hẹn",
    tieuDe: "Vé đi chơi Giáng sinh",
    ngay: "Tối 25/12/2026",
    gio: "7h30 anh qua rước",
    dau: "Đã nhận lời",          // chữ trong con dấu
    dauTraSua: "kèm trà sữa",    // thêm vào con dấu nếu bấm nút trà sữa
    nutGui: "Gửi cho anh",
  },

  /* ---------- Nhạc ----------
     Chép file nhạc vào thư mục "music" và đặt tên là song.mp3.
     Chưa có file thì trang tự chơi bản hộp nhạc Giáng sinh.            */
  nhac: "music/song.mp3",
  hopNhac: true,               // false = tắt bản hộp nhạc và tiếng động
  amLuong: 0.6,                // từ 0 đến 1

};
