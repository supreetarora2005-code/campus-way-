import { lazy, Suspense } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import type { CampusMapProps } from './CampusMap';

const CampusMap = lazy(() => import('./CampusMap'));

export default function CampusMapLoader(props: CampusMapProps) {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="flex h-full min-h-64 w-full items-center justify-center bg-navy-50 text-sm text-navy-500" role="status">
          {t('map.loaderFallback')}
        </div>
      }
    >
      <CampusMap {...props} />
    </Suspense>
  );
}
