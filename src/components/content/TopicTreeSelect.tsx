import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { topicsApi } from '@/api/topics.api';
import { Select } from '@/components/ui/Select';
import type { EducationLevel, TopicTreeNodeResponse } from '@/types/topic';

interface TopicTreeSelectProps {
  label?: string;
  value: string;
  onChange: (topicId: string) => void;
  educationLevel?: EducationLevel | '';
  subject?: string;
  placeholder?: string;
  disabled?: boolean;
  includeArchived?: boolean;
  className?: string;
}

interface FlatOption {
  id: string;
  label: string;
  questionCount: number;
}

function flattenTree(nodes: TopicTreeNodeResponse[]): FlatOption[] {
  const result: FlatOption[] = [];
  const walk = (list: TopicTreeNodeResponse[], level: number) => {
    for (const node of list) {
      const prefix = level > 0 ? `${'— '.repeat(level)}` : '';
      result.push({
        id: node.id,
        label: `${prefix}${node.fullPath}`,
        questionCount: node.questionCount,
      });
      if (node.children?.length) {
        walk(node.children, level + 1);
      }
    }
  };
  walk(nodes, 0);
  return result;
}

export function TopicTreeSelect({
  label,
  value,
  onChange,
  educationLevel,
  subject,
  placeholder = 'Tất cả topic',
  disabled,
  includeArchived = false,
  className,
}: TopicTreeSelectProps) {
  const { data: tree = [], isLoading } = useQuery({
    queryKey: ['topics', 'tree', educationLevel ?? '', subject ?? '', includeArchived],
    queryFn: () =>
      topicsApi.getTopicTree({
        educationLevel: educationLevel || undefined,
        subject: subject || undefined,
        includeArchived,
      }),
    staleTime: 30_000,
  });

  const options = useMemo(() => flattenTree(tree), [tree]);

  return (
    <Select
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled || isLoading}
      className={className}
    >
      <option value="">{isLoading ? 'Đang tải...' : placeholder}</option>
      {options.map((opt) => (
        <option key={opt.id} value={opt.id}>
          {opt.label} ({opt.questionCount})
        </option>
      ))}
    </Select>
  );
}
