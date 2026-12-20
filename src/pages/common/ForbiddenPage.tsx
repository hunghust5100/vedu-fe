import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export function ForbiddenPage() {
  const navigate = useNavigate();

  return (
    <Card className="p-8 text-center">
      <div className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#FCE8E6] text-[#C5221F]">
        <ShieldAlert className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <h1 className="text-[18px] font-semibold text-[#202124]">
        403 · Không có quyền
      </h1>
      <div className="mt-4">
        <Button variant="primary" onClick={() => navigate('/dashboard')}>
          Về tổng quan
        </Button>
      </div>
    </Card>
  );
}
