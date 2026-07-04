import {
  FileSpreadsheet, FileText, FileImage, File as FileIcon,
} from 'lucide-react';

// Pastilla de archivo adjunto con ícono según tipo.
export default function AttachmentPill({ filePath }) {
  const filename = filePath.split(/[/\\]/).pop();
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  let Icon = FileIcon;
  let cls = 'text-muted';

  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) {
    Icon = FileSpreadsheet;
    cls = 'text-accent-2';
  } else if (['doc', 'docx', 'txt', 'pdf'].includes(ext)) {
    Icon = FileText;
    cls = 'text-brand';
  } else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
    Icon = FileImage;
    cls = 'text-accent';
  }

  return (
    <div className="flex w-max items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1 shadow-sm backdrop-blur-md">
      <Icon className={`h-3.5 w-3.5 ${cls}`} />
      <span className="max-w-[120px] truncate text-[10px] font-bold text-ink">{filename}</span>
    </div>
  );
}
