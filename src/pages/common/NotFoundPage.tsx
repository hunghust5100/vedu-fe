import { useNavigate } from 'react-router-dom';
import { VeduLogo } from '@/components/brand/VeduLogo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <Card className="w-full max-w-[420px] p-8 text-center rounded-2xl border-[#E2E8F0]">
        <div className="flex justify-center mb-6">
          <VeduLogo variant="horizontal" size="md" />
        </div>
        <p className="text-[44px] font-extrabold leading-none text-[#1D5CE5]/20 mb-2">
          404
        </p>
        <h1 className="text-[20px] font-semibold text-[#0F172A]">
          Không tìm thấy trang này
        </h1>
        <p className="mt-2 text-[14px] text-[#64748B]">
          Đường dẫn bạn truy cập có thể đã được thay đổi hoặc không còn tồn tại.
        </p>
        <div className="mt-6">
          <Button variant="primary" size="lg" onClick={() => navigate('/')}>
            Về trang chủ
          </Button>
        </div>
      </Card>
    </div>
  );
}
