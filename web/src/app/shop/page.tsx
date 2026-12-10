import ExploreContent from '@/_components/explore/ExploreContent';
import JsonLd from '@/_components/seo/JsonLd';
import { getSeoCatalogue } from '@/actions/catalogue';
import {
  getBrands,
  getCategories,
  getProductDepartments,
  getProductSubcategories,
  getSubcategories,
} from '@/actions/categories';
import { activeSubcategoriesOf } from '@/lib/subcategories';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { buildProductItemListSchema } from '@/lib/seo/schemas';
import { Metadata } from 'next';

/**
 * The marketplace feed: every piece, with category chips, filters and sort.
 *
 * Static like the homepage. Search, category and filters all live in the URL
 * and are read client-side by ExploreContent, so keep this route free of
 * `headers()`, `cookies()` and `searchParams`.
 *
 * It sits at /shop rather than /explore because /explore was a permanent
 * redirect to '/' for a while, and browsers cache those indefinitely: a
 * returning visitor would have been bounced to the homepage.
 */
export const revalidate = 86400;

export const metadata: Metadata = buildPageMetadata({
  title: 'Shop Preloved Clothes, Shoes & More in Nepal',
  description:
    'Browse every piece on Thriftverse: preloved clothes, shoes, bags, books, home and electronics from verified sellers across Nepal. Filter by price, city and size. eSewa or cash on delivery, NCM delivery nationwide.',
  path: '/shop',
});

export default async function ShopPage() {
  const [catalogue, categories, subcategories, productSubcategories, productDepartments, brands] =
    await Promise.all([
      getSeoCatalogue(),
      getCategories(),
      getSubcategories(),
      getProductSubcategories(),
      getProductDepartments(),
      getBrands(),
    ]);
  // Sub-category pills (app migration 071), by category name like the chips.
  const subcategoriesByCategory = Object.fromEntries(
    categories.map((c) => [c.name, activeSubcategoriesOf(subcategories, c.id)])
  );
  return (
    <>
      <JsonLd
        data={buildProductItemListSchema(
          catalogue.products,
          'Thrift products available in Nepal'
        )}
      />
      <ExploreContent
        initialProducts={catalogue.products}
        initialStores={catalogue.stores}
        initialCategories={categories.map((c) => ({
          name: c.name,
          image: c.image_url,
          tagline: c.description,
        }))}
        subcategoriesByCategory={subcategoriesByCategory}
        productSubcategories={productSubcategories}
        productDepartments={productDepartments}
        brands={brands}
      />
    </>
  );
}
