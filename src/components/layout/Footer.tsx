import { useState } from 'react';
import { Link } from 'react-router-dom';
import { VeduLogo } from '@/components/brand/VeduLogo';
import { Modal } from '@/components/ui/Modal';

type InfoModalKey = 'help' | 'privacy' | 'terms' | null;

const MODAL_CONTENT: Record<
  Exclude<InfoModalKey, null>,
  { title: string; paragraphs: string[] }
> = {
  help: {
    title: 'Hướng dẫn sử dụng vEdu',
    paragraphs: [
      'Học sinh có thể tham gia lớp học bằng mã mời do giáo viên cung cấp, theo dõi bài giảng, làm bài kiểm tra và xem lại kết quả chi tiết cùng lời giải sau khi nộp bài.',
      'Giáo viên có thể tạo lớp học, số hóa đề thi từ tệp PDF, xây dựng ngân hàng câu hỏi, tổ chức các kỳ thi theo khung giờ mong muốn và giải đáp thắc mắc của học sinh ngay trên từng bài học.',
      'Nếu cần hỗ trợ về tài khoản hoặc lớp học, bạn hãy liên hệ giáo viên phụ trách hoặc quản trị viên nhà trường.',
    ],
  },
  privacy: {
    title: 'Chính sách quyền riêng tư',
    paragraphs: [
      'vEdu chỉ thu thập những thông tin cơ bản phục vụ cho việc học và dạy như họ tên, email, tên đăng nhập, thông tin lớp học và kết quả làm bài.',
      'Thông tin cá nhân và kết quả học tập của bạn chỉ hiển thị cho chính bạn, giáo viên phụ trách lớp và người quản lý có thẩm quyền.',
      'vEdu cam kết không chia sẻ thông tin cá nhân của học sinh và giáo viên cho bên thứ ba khi chưa có sự đồng ý.',
    ],
  },
  terms: {
    title: 'Điều khoản sử dụng',
    paragraphs: [
      'Người dùng sử dụng vEdu cho mục đích học tập, giảng dạy và đánh giá kết quả học tập trung thực, tôn trọng bản quyền tài liệu của thầy cô và nhà trường.',
      'Vui lòng bảo mật tài khoản cá nhân và không chia sẻ mật khẩu đăng nhập cho người khác.',
      'Khi tham gia các bài kiểm tra trực tuyến, học sinh cần tuân thủ thời gian làm bài và quy định của giáo viên phụ trách.',
    ],
  },
};

export function Footer() {
  const [activeModal, setActiveModal] = useState<InfoModalKey>(null);
  const current = activeModal ? MODAL_CONTENT[activeModal] : null;
  const currentYear = new Date().getFullYear();

  return (
    <>
      <footer className="shrink-0 border-t border-[#D6E4FA] bg-gradient-to-b from-[#F4F8FF] to-[#EAF2FD] text-[#475569]">
        <div className="mx-auto max-w-[1140px] px-5 sm:px-8 pt-12 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-8 pb-10 border-b border-[#D6E4FA]">
            {/* Brand Column */}
            <div className="md:col-span-5 space-y-3.5">
              <Link to="/" className="inline-flex no-underline">
                <VeduLogo variant="horizontal" size="md" />
              </Link>
              <p className="max-w-[330px] text-[14px] leading-relaxed text-[#475569]">
                Lớp học trực tuyến, số hóa đề thi và luyện đề dành cho học sinh và giáo viên.
              </p>
            </div>

            {/* Explore */}
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F172A]">
                Khám phá
              </h3>
              <ul className="space-y-2.5 text-[14px]">
                <li>
                  <a href="#hoc-sinh" className="hover:text-[#1D5CE5] transition-colors">
                    Học sinh
                  </a>
                </li>
                <li>
                  <a href="#giao-vien" className="hover:text-[#1D5CE5] transition-colors">
                    Giáo viên
                  </a>
                </li>
                <li>
                  <a href="#so-hoa" className="hover:text-[#1D5CE5] transition-colors">
                    Số hóa đề thi
                  </a>
                </li>
                <li>
                  <a href="#cach-bat-dau" className="hover:text-[#1D5CE5] transition-colors">
                    Cách bắt đầu
                  </a>
                </li>
              </ul>
            </div>

            {/* Account */}
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F172A]">
                Tài khoản
              </h3>
              <ul className="space-y-2.5 text-[14px]">
                <li>
                  <Link to="/login" className="hover:text-[#1D5CE5] transition-colors">
                    Đăng nhập
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-[#1D5CE5] transition-colors">
                    Đăng ký
                  </Link>
                </li>
              </ul>
            </div>

            {/* Info */}
            <div className="md:col-span-3 space-y-3">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F172A]">
                Thông tin
              </h3>
              <ul className="space-y-2.5 text-[14px]">
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('help')}
                    className="hover:text-[#1D5CE5] transition-colors cursor-pointer"
                  >
                    Hướng dẫn sử dụng
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('privacy')}
                    className="hover:text-[#1D5CE5] transition-colors cursor-pointer"
                  >
                    Chính sách quyền riêng tư
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setActiveModal('terms')}
                    className="hover:text-[#1D5CE5] transition-colors cursor-pointer"
                  >
                    Điều khoản sử dụng
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#475569]">
            <span>© {currentYear} vEdu. Bảo lưu mọi quyền.</span>
            <span className="font-semibold text-[#1D5CE5]">
              Lớp học • Thi &amp; Luyện đề trực tuyến
            </span>
          </div>
        </div>
      </footer>

      <Modal
        open={Boolean(current)}
        onClose={() => setActiveModal(null)}
        title={current?.title ?? ''}
        className="max-w-[520px]"
      >
        {current && (
          <div className="space-y-3 text-[14px] leading-relaxed text-[#334155]">
            {current.paragraphs.map((text, idx) => (
              <p key={idx}>{text}</p>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
