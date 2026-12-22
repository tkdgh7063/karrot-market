import ProductDetail from "@/components/product-detail";
import db from "@/lib/db";
import { getIsOwner } from "@/lib/session";
import { Metadata } from "next";
import { unstable_cache as nextCache } from "next/cache";
import { notFound } from "next/navigation";

async function getProductTitle(id: number) {
  const product = await db.product.findUnique({
    where: { id },
    select: {
      title: true,
    },
  });
  return product;
}

async function getProduct(id: number) {
  const product = await db.product.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          username: true,
          avatar: true,
        },
      },
    },
  });
  return product;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const id = Number((await params).id);

  const getCachedProductTitle = nextCache(getProductTitle, [
    "karrot",
    "product",
    "title",
    id.toString(),
  ]);

  const product = await getCachedProductTitle(id);

  return {
    title: product?.title,
  };
}

// Rendered per request because it reads the session cookie. Do not add
// generateStaticParams: when it returns an empty list at build time, Next.js
// treats the route as static and reading the cookie then fails with a 500.
export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (isNaN(id)) {
    return notFound();
  }

  const getCachedProduct = nextCache(getProduct, [
    "karrot",
    "product",
    "detail",
    id.toString(),
  ]);

  const product = await getCachedProduct(id);
  if (!product) {
    return notFound();
  }

  const isOwner = await getIsOwner(product.userId);

  return <ProductDetail product={product} isOwner={isOwner} />;
}
