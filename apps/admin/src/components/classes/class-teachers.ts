import type { ClassDetail, ClassSummary } from '../../lib/types';

export interface ClassTeacher {
  /** User id, or invite id for someone invited who has not signed in yet. */
  id: string;
  /** Invited people have no name yet; their email stands in. */
  name: string;
  email: string;
  invited: boolean;
}

/** Everyone who teaches the class: signed-in teachers first, then invited ones. */
export function classTeachers(klass: ClassSummary | ClassDetail): ClassTeacher[] {
  return [
    ...klass.teachers.map(({ user }) => ({ ...user, invited: false })),
    ...klass.invitedTeachers.map(({ invite }) => ({
      id: invite.id,
      name: invite.email,
      email: invite.email,
      invited: true,
    })),
  ];
}
