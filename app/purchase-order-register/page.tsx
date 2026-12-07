import type { Metadata } from "next";
import Link from "next/link";
import { getHubMember } from "../api/access";
import PurchaseOrderRegister from "../purchase-order-register";

export const metadata: Metadata = {
  title: "Purchase Order Register | PowerBuild Hub",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PurchaseOrderRegisterPage() {
  const member = await getHubMember({ allowBuyerAccess: true });
  const authorised = member && (
    ["Owner / Admin", "Developer / Technical Admin", "Buyer", "Regional Manager", "Store Manager", "Department Manager"].includes(member.role)
    || member.access_scope === "Full company"
  );
  if (!authorised) return <main style={{ padding: 32 }}><h1>Purchase Order Register access required</h1><p>Your current Hub account does not have permission to open the register. Ask the Hub administrator to verify your assignment.</p><Link href="/">Return to Hub</Link></main>;
  return <main style={{ minHeight: "100vh", padding: "20px", background: "#f5f7fa", color: "#142b3d" }} data-po-register-recovery="v5">
    <div style={{ maxWidth: 1600, margin: "0 auto" }}>
      <Link href="/?view=Purchase%20Order%20Register" style={{ display: "inline-block", marginBottom: 16, fontWeight: 700, color: "#142b3d" }}>← Return to PowerBuild Hub</Link>
      <PurchaseOrderRegister />
    </div>
  </main>;
}
