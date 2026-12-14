import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { useAuth } from '../../auth/AuthContext';
import { formatKolkataDate } from '../../lib/date';
import { formatRole, formatUserStatus, USER_ROLE_LABELS, USER_STATUS_LABELS } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { FilterBar } from '../../components/ui/FilterBar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { FormField } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Pagination } from '../../components/ui/Pagination';
import { RowActions, type RowActionItem } from '../../components/ui/RowActions';
import { StatusChip } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { UserStatusChip, useDebouncedValue } from './adminShared';
import type { AdminUserItem, AdminUsersResponse, ApiSuccessResponse, UserRole } from '../../types';

const PAGE_SIZE = 20;
const TEAM_ROLES: UserRole[] = ['staff', 'admin'];
const PHONE_PATTERN = /^\+?[0-9\s-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SELF_ROLE_MESSAGE = 'You cannot change your own role.';
export const SELF_BLOCK_MESSAGE = 'You cannot block your own account.';

interface UserFormValues {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
}

type FieldErrors = Partial<Record<keyof UserFormValues, string>>;

/** Client-side checks mirroring the API schema (name 2-100, phone 10-15 digits pattern, email format). */
export function validateUserForm(values: UserFormValues, mode: 'create' | 'edit'): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
  else if (name.length > 100) errors.name = 'Name cannot exceed 100 characters.';
  if (mode === 'create' && !EMAIL_PATTERN.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  const phone = values.phone.trim();
  if (phone) {
    if (phone.length < 10) errors.phone = 'Phone must be at least 10 digits.';
    else if (phone.length > 15) errors.phone = 'Phone cannot exceed 15 characters.';
    else if (!PHONE_PATTERN.test(phone)) errors.phone = 'Use digits, spaces, dashes and an optional leading +.';
  }
  if (mode === 'create' && !TEAM_ROLES.includes(values.role)) errors.role = 'Choose staff or admin.';
  return errors;
}

function UserFormModal({
  mode,
  user,
  isSelf,
  onClose,
}: {
  mode: 'create' | 'edit';
  user?: AdminUserItem;
  isSelf: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState<UserFormValues>({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    role: user?.role || 'staff',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmAdminOpen, setConfirmAdminOpen] = useState(false);

  const isTeamUser = !user || TEAM_ROLES.includes(user.role);
  const roleLocked = mode === 'edit' && (isSelf || !isTeamUser);

  const mutation = useMutation({
    mutationFn: async () => {
      const phone = values.phone.trim();
      if (mode === 'create') {
        return api.post('/users', {
          name: values.name.trim(),
          email: values.email.trim(),
          role: values.role,
          ...(phone ? { phone } : {}),
        });
      }
      const body: Record<string, string> = { name: values.name.trim() };
      if (phone) body.phone = phone;
      if (!roleLocked && user && values.role !== user.role) body.role = values.role;
      return api.patch(`/users/${user!._id}`, body);
    },
    onSuccess: () => {
      toast.success(
        mode === 'create' ? 'User created' : 'User updated',
        mode === 'create' ? `A set-password email has been sent to ${values.email.trim()}.` : undefined
      );
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
    onError: (err) => {
      const apiError = getApiError(err);
      if (apiError.code === 'CANNOT_SELF_DEMOTE') {
        setErrors({ role: SELF_ROLE_MESSAGE });
        return;
      }
      if (apiError.code === 'CONFLICT') {
        setErrors({ email: 'An account with this email already exists.' });
        return;
      }
      if (apiError.fields) setErrors(apiError.fields as FieldErrors);
      setFormError(apiError.message);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const nextErrors = validateUserForm(values, mode);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      if (mode === 'create' && values.role === 'admin') {
        setConfirmAdminOpen(true);
        return;
      }
      mutation.mutate();
    }
  };

  const set = (key: keyof UserFormValues) => (value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  return (
    <Modal
      isOpen
      onClose={() => !mutation.isPending && onClose()}
      title={mode === 'create' ? 'Add team member' : `Edit ${user?.name}`}
      description={
        mode === 'create'
          ? 'Staff and admin accounts receive an email with a link to set their password.'
          : 'Update name, phone and role.'
      }
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4" aria-label="User form">
        {formError && (
          <p role="alert" className="text-xs text-error">
            {formError}
          </p>
        )}
        <FormField label="Full name" htmlFor="user-name" required error={errors.name}>
          <Input id="user-name" value={values.name} onChange={(e) => set('name')(e.target.value)} error={errors.name} />
        </FormField>
        <FormField label="Email" htmlFor="user-email" required={mode === 'create'} error={errors.email}>
          <Input
            id="user-email"
            type="email"
            value={values.email}
            onChange={(e) => set('email')(e.target.value)}
            disabled={mode === 'edit'}
            error={errors.email}
          />
        </FormField>
        <FormField label="Phone" htmlFor="user-phone" error={errors.phone}>
          <Input id="user-phone" value={values.phone} onChange={(e) => set('phone')(e.target.value)} error={errors.phone} />
        </FormField>
        <FormField
          label="Role"
          htmlFor="user-role"
          error={errors.role}
          hint={roleLocked ? (isSelf ? SELF_ROLE_MESSAGE : 'Role is managed by sign-up') : undefined}
        >
          <Select
            id="user-role"
            value={values.role}
            onChange={(e) => set('role')(e.target.value)}
            disabled={roleLocked}
            error={errors.role}
          >
            {(roleLocked ? [values.role] : TEAM_ROLES).map((role) => (
              <option key={role} value={role}>
                {formatRole(role)}
              </option>
            ))}
          </Select>
        </FormField>
        {mode === 'edit' && isSelf && (
          <p className="text-xs text-on-surface-variant">{SELF_ROLE_MESSAGE}</p>
        )}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
          <Button type="button" variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={mutation.isPending}>
            {mode === 'create' ? 'Create user' : 'Save changes'}
          </Button>
        </div>
      </form>
      <ConfirmModal
        isOpen={confirmAdminOpen}
        onClose={() => setConfirmAdminOpen(false)}
        onConfirm={() => {
          setConfirmAdminOpen(false);
          mutation.mutate();
        }}
        title="Confirm admin invite"
        description="This person will have full access to the clinic admin console"
        confirmLabel="Create admin"
        isLoading={mutation.isPending}
      />
    </Modal>
  );
}

export function AdminUsersPage() {
  useDocumentMeta('Users', 'Directory of clinic accounts with role and access controls.');
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [formState, setFormState] = useState<{ mode: 'create' | 'edit'; user?: AdminUserItem } | null>(null);
  const [accessChange, setAccessChange] = useState<{ user: AdminUserItem; action: 'block' | 'unblock' } | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const filterKey = `${role}|${status}|${debouncedSearch}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-users', role, status, debouncedSearch, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (role) params.set('role', role);
      if (status) params.set('status', status);
      if (debouncedSearch) params.set('q', debouncedSearch);
      const res = await api.get<ApiSuccessResponse<AdminUsersResponse>>(`/users?${params}`);
      return res.data.data;
    },
  });

  const accessMutation = useMutation({
    mutationFn: async ({ user, action }: { user: AdminUserItem; action: 'block' | 'unblock' }) => {
      await api.post(`/users/${user._id}/${action}`);
      return { user, action };
    },
    onSuccess: ({ user, action }) => {
      toast.success(
        action === 'block' ? 'User blocked' : 'User unblocked',
        action === 'block' ? `${user.name} has been signed out of every session.` : `${user.name} can sign in again.`
      );
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setAccessChange(null);
    },
    onError: (err) => {
      const apiError = getApiError(err);
      const isSelfBlock = apiError.code === 'FORBIDDEN' && accessChange?.user._id === currentUser?._id;
      toast.error('Action failed', isSelfBlock ? SELF_BLOCK_MESSAGE : apiError.message);
      setAccessChange(null);
    },
  });

  const users = data?.users || [];
  const totalPages = data?.pagination?.totalPages || 1;
  const hasFilters = Boolean(role || status || debouncedSearch);

  const actionsFor = (u: AdminUserItem): RowActionItem[] => {
    const isSelf = u._id === currentUser?._id;
    if (u.status === 'blocked') {
      return [{ label: 'Unblock', icon: 'lock_open', onClick: () => setAccessChange({ user: u, action: 'unblock' }) }];
    }
    return [
      {
        label: isSelf ? 'Block (not allowed for yourself)' : 'Block',
        icon: 'block',
        destructive: true,
        disabled: isSelf,
        onClick: () => setAccessChange({ user: u, action: 'block' }),
      },
    ];
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        subtitle="Every clinic account with role, status and access controls."
        badge={data?.pagination ? <StatusChip label={`${data.pagination.total} total`} variant="teal" /> : undefined}
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setFormState({ mode: 'create' })}
            leftIcon={<Icon name="person_add" size="sm" />}
          >
            Add team member
          </Button>
        }
      />

      <FilterBar>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
          <Input
            type="search"
            placeholder="Search name, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Icon name="search" size="sm" />}
            aria-label="Search users"
          />
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
            <option value="">All roles</option>
            {Object.keys(USER_ROLE_LABELS).map((r) => (
              <option key={r} value={r}>
                {formatRole(r)}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {Object.keys(USER_STATUS_LABELS).map((s) => (
              <option key={s} value={s}>
                {formatUserStatus(s)}
              </option>
            ))}
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <Card padding="md" className="flex flex-col gap-3" data-testid="users-skeleton">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : isError ? (
        <ErrorState title="Could not load users" message={getApiError(error).message} onRetry={() => refetch()} />
      ) : users.length === 0 ? (
        <EmptyState
          icon="manage_accounts"
          title="No users found"
          description={hasFilters ? 'No users match the current filters.' : 'No user accounts exist yet.'}
          action={
            hasFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRole('');
                  setStatus('');
                  setSearch('');
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <TableRow key={u._id}>
                    <TableCell>
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={u.name} size="md" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-primary truncate">
                            {u.name}
                            {isSelf && <span className="ml-2 text-xs font-medium text-on-surface-variant">(you)</span>}
                          </span>
                          <span className="text-xs text-on-surface-variant truncate">{u.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusChip label={formatRole(u.role)} variant="neutral" />
                    </TableCell>
                    <TableCell>
                      <UserStatusChip status={u.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{u.phone || '—'}</TableCell>
                    <TableCell className="text-xs">{u.createdAt ? formatKolkataDate(u.createdAt) : '—'}</TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        primaryAction={{
                          label: 'Edit',
                          icon: 'edit',
                          onClick: () => setFormState({ mode: 'edit', user: u }),
                        }}
                        secondaryActions={actionsFor(u)}
                        moreAriaLabel={`More actions for ${u.name}`}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
        </div>
      )}

      {formState && (
        <UserFormModal
          mode={formState.mode}
          user={formState.user}
          isSelf={formState.user?._id === currentUser?._id}
          onClose={() => setFormState(null)}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(accessChange)}
        onClose={() => !accessMutation.isPending && setAccessChange(null)}
        onConfirm={() => {
          if (accessChange) accessMutation.mutate(accessChange);
        }}
        isLoading={accessMutation.isPending}
        title={accessChange ? `${accessChange.action === 'block' ? 'Block' : 'Unblock'} ${accessChange.user.name}?` : ''}
        description={
          accessChange?.action === 'block'
            ? 'The account will be blocked and signed out of every active session.'
            : 'The account will be restored and can sign in again.'
        }
        confirmLabel={accessChange?.action === 'block' ? 'Block' : 'Unblock'}
        confirmVariant={accessChange?.action === 'block' ? 'danger' : 'primary'}
      />
    </div>
  );
}
