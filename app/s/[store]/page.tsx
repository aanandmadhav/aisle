import { notFound } from "next/navigation";
import { getStore, storeList } from "@/data";
import { StoreExperience } from "@/ui/StoreExperience";

export function generateStaticParams() {
  return storeList.map((store) => ({ store: store.handle }));
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ store: string }>;
}) {
  const { store: handle } = await params;
  const store = getStore(handle);
  if (!store) notFound();
  return <StoreExperience store={store} />;
}
