import { BrandsNavProvider } from '@/components/BrandsNavContext';
import { CatalogNavProvider } from '@/components/CatalogNavContext';
import { DevInspectNet } from '@/components/DevInspectNet';
import { PricingMarketProvider } from '@/components/PricingMarket/PricingMarketContext';
import { SiteChrome } from '@/components/SiteChrome/SiteChrome';
import { loadPricingMarkets } from '@/lib/pricing/loadPricingMarkets';
import { readRequestPricingMarket } from '@/lib/pricing/readRequestPricingMarket';
import { loadSiteNavData } from '@/lib/siteNav/loadSiteNavData';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ catalogRoots, brandMenuItems }, markets] = await Promise.all([
    loadSiteNavData(),
    loadPricingMarkets(),
  ]);
  const market = readRequestPricingMarket();

  return (
    <PricingMarketProvider initialMarket={market} markets={markets}>
      <CatalogNavProvider initialRoots={catalogRoots}>
        <BrandsNavProvider initialItems={brandMenuItems}>
          <DevInspectNet />
          <SiteChrome>{children}</SiteChrome>
        </BrandsNavProvider>
      </CatalogNavProvider>
    </PricingMarketProvider>
  );
}
