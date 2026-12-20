import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface ModulePlaceholderPageProps {
  title: string;
}

export function ModulePlaceholderPage({ title }: ModulePlaceholderPageProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold text-[#202124]">{title}</h1>
        <Button variant="secondary" onClick={() => navigate('/dashboard')}>
          Tổng quan
        </Button>
      </div>

      <Card>
        <CardHeader title={title} />
        <EmptyState
          title="Sẵn sàng phát triển"
          action={
            <Button variant="soft" onClick={() => navigate('/dashboard')}>
              Về tổng quan
            </Button>
          }
        />
      </Card>
    </div>
  );
}
