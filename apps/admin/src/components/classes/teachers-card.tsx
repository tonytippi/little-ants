import { Badge } from '@little-ants/ui/badge';
import { Card } from '@little-ants/ui/feedback';
import type { ClassDetail } from '../../lib/types';
import { classTeachers } from './class-teachers';

/** Who teaches the class; changed with the Teachers button in the page header. */
export function TeachersCard({ klass }: { klass: ClassDetail }) {
  const teachers = classTeachers(klass);
  return (
    <Card>
      <h2 className="mb-3 font-bold">Teachers</h2>
      {teachers.length ? (
        <ul className="flex flex-col gap-1 text-sm">
          {teachers.map((teacher) =>
            teacher.invited ? (
              <li key={teacher.id}>
                <span className="font-semibold">{teacher.email}</span> <Badge tone="sun">Invited</Badge>
              </li>
            ) : (
              <li key={teacher.id}>
                <span className="font-semibold">{teacher.name}</span>{' '}
                <span className="text-xs text-bark-500">{teacher.email}</span>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="text-sm text-bark-500">No teachers yet.</p>
      )}
    </Card>
  );
}
