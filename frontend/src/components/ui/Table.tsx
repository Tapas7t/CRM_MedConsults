import React from 'react';

// Matches the staff list tables (StaffPatientsPage, StaffOverviewPage): text-xs body,
// mint header with uppercase semibold labels, py-2.5 px-4 cells, teal row dividers.

export function Table({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-teal-100/80 bg-white shadow-xs">
      <table className={`w-full text-left text-xs text-on-surface ${className}`}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <thead className={`bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold ${className}`}>
      {children}
    </thead>
  );
}

export function TableBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <tbody className={`divide-y divide-teal-50 ${className}`}>{children}</tbody>;
}

export function TableRow({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={`h-14 transition-colors hover:bg-teal-50/40 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </tr>
  );
}

export function TableHead({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <th className={`py-2.5 px-4 ${className}`}>{children}</th>;
}

export function TableCell({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`py-2.5 px-4 ${className}`}>{children}</td>;
}
