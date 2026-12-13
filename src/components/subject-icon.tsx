import React from "react";
import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  Cpu,
  FileText,
  Flag,
  Globe,
  GraduationCap,
  Languages,
  MapPin,
  Scale,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  BookOpen,
  Languages,
  Flag,
  Globe,
  MapPin,
  Atom,
  Cpu,
  Calculator,
  Brain,
  Scale,
  GraduationCap,
  FileText,
};

export function SubjectIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? BookOpen;
  return <Icon className={className} />;
}
