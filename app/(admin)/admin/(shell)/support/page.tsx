import { Suspense } from 'react';
import { SupportAdminClient } from './SupportAdminClient';

export default function AdminSupportPage() {
  return (
    <Suspense fallback={<p>Загрузка…</p>}>
      <SupportAdminClient />
    </Suspense>
  );
}
