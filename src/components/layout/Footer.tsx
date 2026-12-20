import { toast } from '@/store/toastStore';

export function Footer() {
  return (
    <footer className="h-[40px] shrink-0 border-t border-[#DADCE0] bg-white px-6 flex items-center justify-between text-[12px] text-[#5F6368]">
      <span>© 2026 ExamOcr · v1.0</span>
      <div className="flex items-center gap-4">
        <a
          href="http://localhost:8080/swagger-ui.html"
          target="_blank"
          rel="noreferrer"
          className="hover:text-[#202124]"
        >
          Swagger API
        </a>
        <button
          type="button"
          onClick={() => toast.info('Tài liệu đặt tại BACKEND_API_GUIDE.md')}
          className="hover:text-[#202124] cursor-pointer"
        >
          Trợ giúp
        </button>
        <button
          type="button"
          onClick={() => toast.info('Dữ liệu lưu nội bộ qua JWT & MinIO')}
          className="hover:text-[#202124] cursor-pointer"
        >
          Quyền riêng tư
        </button>
        <button
          type="button"
          onClick={() => toast.info('ExamOcr Platform · Phiên bản nội bộ')}
          className="hover:text-[#202124] cursor-pointer"
        >
          Điều khoản
        </button>
      </div>
    </footer>
  );
}
