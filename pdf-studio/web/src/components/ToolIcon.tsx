import React from 'react';
import * as Icons from 'lucide-react';

interface ToolIconProps {
  name: string;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ name, className = 'w-5 h-5' }) => {
  const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name];
  if (!IconComp) return <Icons.FileText className={className} />;
  return <IconComp className={className} />;
};
