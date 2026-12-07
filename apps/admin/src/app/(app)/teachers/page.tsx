'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SCHOOL_ROLES } from '@little-ants/shared';
import { Badge } from '@little-ants/ui/badge';
import { Button } from '@little-ants/ui/button';
import { EmptyState, ErrorNotice, Spinner } from '@little-ants/ui/feedback';
import { Field, Select, TextInput } from '@little-ants/ui/field';
import { ConfirmDialog } from '../../../components/confirm-dialog';
import { DataTable, ListCount, Toolbar, type Column } from '../../../components/data-table';
import { FormDialog } from '../../../components/form-dialog';
import { InviteEmailNotice } from '../../../components/invite-email-notice';
import { PageHeader } from '../../../components/page-header';
import { RowMenu } from '../../../components/row-menu';
import { SchoolPage } from '../../../components/school-only';
import { SchoolSelect } from '../../../components/school-select';
import { api } from '../../../lib/api';
import { fieldErrors, formatDate, useApiMutation } from '../../../lib/hooks';
import { orgKeys, useSchoolClasses, useSchoolStaff } from '../../../lib/org';
import { SCHOOLS_KEY } from '../../../lib/school';
import { useMe } from '../../../lib/session';
import type { School, SchoolInvite, SchoolRole, SchoolStaffMember } from '../../../lib/types';

const ROLE_LABEL: Record<SchoolRole, string> = {
  SCHOOL_ADMIN: 'School admin',
  TEACHER: 'Teacher',
};

const ROLE_HELP: Record<SchoolRole, string> = {
  SCHOOL_ADMIN: 'runs campuses, classes, children and staff of the school, and can teach',
  TEACHER: 'teaches the classes they are assigned to with the Teacher app',
};

function staffKeys(schoolId: string) {
  return [orgKeys.schoolStaff(schoolId), orgKeys.allClasses, orgKeys.allClassDetails, SCHOOLS_KEY];
}

export default function TeachersPage() {
  return <SchoolPage>{(school) => <TeachersView key={school.id} school={school} />}</SchoolPage>;
}

/** One person on the list: someone who works at the school, or someone invited who has not signed in yet. */
interface StaffRow {
  key: string;
  /** Invited people have no name yet; their email stands in. */
  name: string;
  email: string;
  role: SchoolRole | null;
  classes: { id: string; name: string }[];
  member?: SchoolStaffMember;
  invite?: SchoolInvite;
}

/** Signed-in people by name, then open invites, newest first. */
function staffRows(members: SchoolStaffMember[], invites: SchoolInvite[]): StaffRow[] {
  return [
    ...members.map((member) => ({
      key: member.user.id,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
      classes: member.user.assignments.map((item) => item.class),
      member,
    })),
    ...invites.map((invite) => ({
      key: invite.id,
      name: invite.email,
      email: invite.email,
      role: invite.schoolRole,
      classes: invite.assignments.map((item) => item.class),
      invite,
    })),
  ];
}

/** "Teaches no class" in the class filter. */
const NO_CLASS = 'none';

function TeachersView({ school }: { school: School }) {
  const staff = useSchoolStaff(school.id);
  const me = useMe();
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<SchoolRole | ''>('');
  const [classId, setClassId] = useState('');

  const all = staffRows(staff.data?.members ?? [], staff.data?.invites ?? []);
  const classes = [
    ...new Map(all.flatMap((row) => row.classes.map((item) => [item.id, item]))).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const term = search.trim().toLowerCase();
  const shown = all.filter(
    (row) =>
      (!term || `${row.name} ${row.email}`.toLowerCase().includes(term)) &&
      (!role || row.role === role) &&
      (!classId ||
        (classId === NO_CLASS ? row.classes.length === 0 : row.classes.some((item) => item.id === classId))),
  );

  const columns: Column<StaffRow>[] = [
    {
      header: 'Person',
      cell: (row) =>
        row.member ? (
          <>
            <p className="font-semibold text-bark-900">
              {row.name} {row.member.user.id === me.user.id ? <Badge>you</Badge> : null}{' '}
              {row.member.user.active ? null : <Badge tone="bark">account turned off</Badge>}
            </p>
            <p className="text-xs text-bark-500">{row.email}</p>
          </>
        ) : (
          <>
            <p className="font-semibold text-bark-900">
              {row.email} <Badge tone="sun">Invited</Badge>
            </p>
            <p className="text-xs text-bark-500">
              Invited {formatDate(row.invite!.createdAt)} · not signed in yet
            </p>
          </>
        ),
    },
    {
      header: 'Role',
      cell: (row) =>
        row.role ? (
          <Badge tone={row.role === 'SCHOOL_ADMIN' ? 'leaf' : 'neutral'}>{ROLE_LABEL[row.role]}</Badge>
        ) : (
          'No role'
        ),
    },
    {
      header: 'Classes',
      cell: (row) =>
        row.classes.length ? (
          <span className="text-xs">
            {row.classes.map((item, index) => (
              <span key={item.id}>
                {index > 0 ? ', ' : null}
                <Link href={`/classes/${item.id}`} className="text-leaf-700 hover:underline">
                  {item.name}
                </Link>
              </span>
            ))}
          </span>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={school.name}
        title="Teachers"
        actions={<Button onClick={() => setAdding(true)}>+ Add teacher</Button>}
      >
        Teachers and school admins of this school sign in with Google. Add their email; someone without an
        account gets an invite. Choose the classes each one teaches from their ⋯ menu, even before an invited
        person first signs in.
      </PageHeader>
      {staff.isPending ? <Spinner label="Loading teachers" /> : null}
      {staff.error ? <ErrorNotice error={staff.error} /> : null}
      {staff.data ? (
        <div className="flex flex-col gap-8">
          <div>
            <Toolbar>
              <SchoolSelect />
              <TextInput
                type="search"
                aria-label="Search teachers"
                placeholder="Search name or email"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <Select
                aria-label="Role"
                value={role}
                onChange={(event) => setRole(event.target.value as SchoolRole | '')}
              >
                <option value="">Any role</option>
                {SCHOOL_ROLES.map((item) => (
                  <option key={item} value={item}>
                    {ROLE_LABEL[item]}
                  </option>
                ))}
              </Select>
              <Select aria-label="Class" value={classId} onChange={(event) => setClassId(event.target.value)}>
                <option value="">Any class</option>
                <option value={NO_CLASS}>Teaches no class</option>
                {classes.map((klass) => (
                  <option key={klass.id} value={klass.id}>
                    {klass.name}
                  </option>
                ))}
              </Select>
            </Toolbar>
            <ListCount shown={shown.length} total={all.length} noun="people" />
            <DataTable
              label="Teachers"
              columns={columns}
              rows={shown}
              rowKey={(row) => row.key}
              muted={(row) => Boolean(row.member && !row.member.user.active)}
              empty={
                all.length === 0 ? (
                  <EmptyState title="No teachers yet">Add the first teacher with “+ Add teacher”.</EmptyState>
                ) : (
                  'Nobody matches these filters'
                )
              }
              actions={(row) =>
                row.member ? (
                  <MemberActions schoolId={school.id} member={row.member} />
                ) : (
                  <InviteActions schoolId={school.id} invite={row.invite!} />
                )
              }
            />
          </div>
        </div>
      ) : null}
      {adding ? <AddStaffDialog schoolId={school.id} onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

function RoleChoice({ value, onChange }: { value: SchoolRole; onChange: (role: SchoolRole) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-bark-700">Role</legend>
      {SCHOOL_ROLES.map((role) => (
        <label key={role} className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="school-role"
            className="mt-1"
            checked={value === role}
            onChange={() => onChange(role)}
          />
          <span>
            <span className="font-semibold">{ROLE_LABEL[role]}</span>{' '}
            <span className="text-bark-500">— {ROLE_HELP[role]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function MemberActions({ schoolId, member }: { schoolId: string; member: SchoolStaffMember }) {
  const { user } = member;
  const [open, setOpen] = useState<'role' | 'classes' | 'remove' | null>(null);
  const [role, setRole] = useState(member.role);
  const update = useApiMutation(
    () => api.patch(`/schools/${schoolId}/staff/${user.id}`, { role }),
    staffKeys(schoolId),
  );
  const remove = useApiMutation(() => api.del(`/schools/${schoolId}/staff/${user.id}`), staffKeys(schoolId));
  const close = () => setOpen(null);

  return (
    <>
      <RowMenu
        label={`Actions for ${user.name}`}
        actions={[
          {
            label: 'Change role',
            onSelect: () => {
              setRole(member.role);
              setOpen('role');
            },
          },
          { label: 'Classes they teach', onSelect: () => setOpen('classes') },
          { label: 'Remove from school', onSelect: () => setOpen('remove'), danger: true },
        ]}
      />
      {open === 'classes' ? (
        <ClassesDialog
          schoolId={schoolId}
          name={user.name}
          assigned={user.assignments.map((item) => item.class.id)}
          url={`/schools/${schoolId}/staff/${user.id}/classes`}
          onClose={close}
        />
      ) : null}
      <FormDialog
        open={open === 'role'}
        title={`Role of ${user.name}`}
        submitLabel="Save"
        busy={update.isPending}
        error={update.error}
        disabled={role === member.role}
        onClose={close}
        onSubmit={() => update.mutate(undefined, { onSuccess: close })}
      >
        <RoleChoice value={role} onChange={setRole} />
      </FormDialog>
      <ConfirmDialog
        open={open === 'remove'}
        title={`Remove ${user.name}`}
        confirmLabel="Remove"
        danger
        busy={remove.isPending}
        error={remove.error}
        onClose={close}
        onConfirm={() => remove.mutate(undefined, { onSuccess: close })}
      >
        <p>They stop teaching this school&apos;s classes and lose access to it. Their account stays.</p>
      </ConfirmDialog>
    </>
  );
}

/** The active classes of the school this person teaches, ticked in one list. */
function ClassesDialog({
  schoolId,
  name,
  assigned,
  url,
  onClose,
}: {
  schoolId: string;
  name: string;
  /** Ids of the active classes they teach now. */
  assigned: string[];
  /** Where the chosen classes are saved. */
  url: string;
  onClose: () => void;
}) {
  const classes = useSchoolClasses(schoolId, 'ACTIVE');
  const [chosen, setChosen] = useState(assigned);
  const save = useApiMutation(() => api.put(url, { classIds: chosen }), staffKeys(schoolId));
  const unchanged = chosen.slice().sort().join() === assigned.slice().sort().join();

  return (
    <FormDialog
      open
      title={`Classes of ${name}`}
      submitLabel="Save classes"
      busy={save.isPending}
      error={save.error}
      disabled={unchanged}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined, { onSuccess: onClose })}
    >
      {classes.isPending ? <Spinner label="Loading classes" /> : null}
      {classes.error ? <ErrorNotice error={classes.error} /> : null}
      {classes.data && classes.data.length === 0 ? (
        <EmptyState title="No active classes yet">
          Create classes on the{' '}
          <Link href="/classes" className="font-semibold text-leaf-700 hover:underline">
            Classes
          </Link>{' '}
          page first.
        </EmptyState>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Classes {name} teaches</legend>
        {classes.data?.map((klass) => (
          <label key={klass.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={chosen.includes(klass.id)}
              onChange={(event) =>
                setChosen((current) =>
                  event.target.checked ? [...current, klass.id] : current.filter((item) => item !== klass.id),
                )
              }
            />
            <span className="font-semibold">{klass.name}</span>
            <span className="text-xs text-bark-500">
              {klass.campus.name} · Level {klass.level.number} · {klass.schoolYear}
            </span>
          </label>
        ))}
      </fieldset>
    </FormDialog>
  );
}

function InviteActions({ schoolId, invite }: { schoolId: string; invite: SchoolInvite }) {
  const [open, setOpen] = useState<'classes' | 'cancel' | null>(null);
  const cancel = useApiMutation(
    () => api.del(`/schools/${schoolId}/invites/${invite.id}`),
    staffKeys(schoolId),
  );
  const close = () => setOpen(null);
  return (
    <>
      <RowMenu
        label={`Actions for ${invite.email}`}
        actions={[
          { label: 'Classes they teach', onSelect: () => setOpen('classes') },
          { label: 'Cancel invite', onSelect: () => setOpen('cancel'), danger: true },
        ]}
      />
      {open === 'classes' ? (
        <ClassesDialog
          schoolId={schoolId}
          name={invite.email}
          assigned={invite.assignments.map((item) => item.class.id)}
          url={`/schools/${schoolId}/invites/${invite.id}/classes`}
          onClose={close}
        />
      ) : null}
      <ConfirmDialog
        open={open === 'cancel'}
        title="Cancel invite"
        confirmLabel="Cancel invite"
        danger
        busy={cancel.isPending}
        error={cancel.error}
        onClose={close}
        onConfirm={() => cancel.mutate(undefined, { onSuccess: close })}
      >
        <p>
          <strong>{invite.email}</strong> can no longer sign in with this invite, and the classes chosen for
          them are cleared.
        </p>
      </ConfirmDialog>
    </>
  );
}

type AddResult = { member: { userId: string } } | { invite: { email: string }; emailSent: boolean };

function AddStaffDialog({ schoolId, onClose }: { schoolId: string; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<SchoolRole>('TEACHER');
  const [emailFailed, setEmailFailed] = useState(false);
  const add = useApiMutation(
    () => api.post<AddResult>(`/schools/${schoolId}/staff`, { email, role }),
    [orgKeys.schoolStaff(schoolId), SCHOOLS_KEY],
  );
  const errors = fieldErrors(add.error);

  return (
    <FormDialog
      open
      title="Add a teacher or school admin"
      submitLabel="Add to school"
      busy={add.isPending}
      error={add.error}
      onClose={onClose}
      onSubmit={() =>
        add.mutate(undefined, {
          onSuccess: (result) =>
            'emailSent' in result && !result.emailSent ? setEmailFailed(true) : onClose(),
        })
      }
    >
      {emailFailed ? <InviteEmailNotice /> : null}
      <Field
        label="Google email"
        hint="Someone with an account joins at once; a new email gets an invite email to sign in with Google."
        error={errors.email}
      >
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            type="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
      </Field>
      <RoleChoice value={role} onChange={setRole} />
    </FormDialog>
  );
}
