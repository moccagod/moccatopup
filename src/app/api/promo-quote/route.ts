import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activeVariants, sellPrice } from "@/lib/topup";
import { currentUser } from "@/lib/user-account";
import { priceIncentive } from "@/lib/incentives";
import { serviceFee } from "@/lib/service-fee";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { code?: unknown; variantId?: unknown } | null;
  if (typeof body?.code !== "string" || typeof body.variantId !== "string" || body.code.length > 32) return NextResponse.json({ error: "Kode tidak valid" }, { status: 400 });
  const variant = (await activeVariants()).find(item => item.id === body.variantId);
  if (!variant) return NextResponse.json({ error: "Nominal tidak tersedia" }, { status: 400 });
  const user = await currentUser();
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await priceIncentive(client, { code: body.code, variantId: variant.id, productId: variant.product_id, basePrice: Number(variant.base_price_rp), listPrice: sellPrice(variant), userId: user?.id ?? null, accountVerified: !!user?.email_verified_at, paymentMethod: "quote" });
    await client.query("ROLLBACK");
    const fee = serviceFee(result.total);
    return NextResponse.json({ subtotal: result.total, fee, total: result.total + fee, discount: result.discount });
  } catch (error) { await client.query("ROLLBACK"); return NextResponse.json({ error: error instanceof Error && error.message === "SELF_REFERRAL" ? "Kode referral milik akun sendiri tidak dapat digunakan." : error instanceof Error && error.message === "PROMO_QUOTA" ? "Kuota kode promo sudah habis." : "Kode tidak berlaku untuk pilihan ini." }, { status: 400 }); }
  finally { client.release(); }
}
