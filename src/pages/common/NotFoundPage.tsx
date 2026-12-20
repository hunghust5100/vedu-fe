import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
      <Card className="w-full max-w-[380px] p-8 text-center">
        <h1 className="text-[20px] font-semibold text-[#202124]">
          404 · Không tìm thấy
        </h1>
        <div className="mt-4">
          <Button variant="primary" onClick={() => navigate('/dashboard')}>
            Về trang chủ
          </Button>
        </div>
      </Card>
    </div>
  );
}
