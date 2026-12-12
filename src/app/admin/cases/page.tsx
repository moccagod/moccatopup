import OrdersAdmin from "../orders/page";

export const dynamic = "force-dynamic";

type OrdersParams = {
  q?: string;
  payment?: string;
  fulfillment?: string;
  cases?: string;
  from?: string;
  to?: string;
};

export default async function CasesAdmin({ searchParams }: { searchParams: Promise<OrdersParams> }) {
  const params = await searchParams;
  return <OrdersAdmin searchParams={Promise.resolve({ ...params, cases: "1" })} />;
}
