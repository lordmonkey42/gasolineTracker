import type { UserProfile } from '../types/models';

export function sanitizeFilenamePart(part: string): string {
  return (part || '')
    .replace(/[/\\:*?"<>|\r\n\t]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function buildExportBaseFilename(
  periodScope: string,
  profile: Pick<UserProfile, 'employeeName' | 'employeeId'>
): string {
  const rawScope =
    periodScope === 'all'
      ? '全部紀錄'
      : /^\d{4}$/.test(periodScope)
        ? `${periodScope}年`
        : periodScope;
  const scopePart = sanitizeFilenamePart(rawScope) || '紀錄';
  const namePart = sanitizeFilenamePart(profile.employeeName) || '業務人員';
  const idPart = sanitizeFilenamePart(profile.employeeId);
  return idPart
    ? `${scopePart}_${namePart}_${idPart}_交通里程紀錄`
    : `${scopePart}_${namePart}_交通里程紀錄`;
}
