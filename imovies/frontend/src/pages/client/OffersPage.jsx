import { useEffect, useState } from "react";
import { Check, Copy, Tag } from "lucide-react";
import { api } from "../../services/api";
function OffersPage() {
  const [coupons, setCoupons] = useState([]);
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    api.get("/coupons").then((res) => setCoupons(res || [])).catch(() => {
    });
  }, []);
  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 2e3);
    } catch {
    }
  };
  return <div className="min-h-screen bg-[#050505] pt-24 pb-16 max-w-[1440px] mx-auto px-4 md:px-8">
      <div className="mb-8">
        <h1 className="font-display font-bold text-3xl md:text-4xl text-white">Offers & Promo Codes</h1>
        <p className="text-sm text-white/60 mt-2">
          Apply any active code during checkout. Discounts are validated and calculated securely on the server.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {coupons.map((c) => <div key={c.id} className="rounded-xl bg-[#111115] border border-white/10 p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-bold text-lg text-[#FF1A1A] inline-flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  {c.code}
                </span>
                <span className="text-xs text-white/55">
                  {c.discountType === "FLAT" ? `₹${c.value} OFF` : `${c.value}% OFF`}
                </span>
              </div>
              <p className="text-sm text-white/80 mt-3 leading-relaxed">{c.description}</p>
              <p className="text-xs text-white/45 mt-3">
                Min subtotal ₹{c.minAmount} · Max discount ₹{c.maxDiscount} · Valid until {c.validUntil}
              </p>
            </div>
            <button
    type="button"
    onClick={() => void copyCode(c.code)}
    className="w-full py-2.5 rounded-lg border border-white/15 hover:border-[#FF1A1A] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
  >
              {copied === c.code ? <Check className="w-3.5 h-3.5 text-[#FF1A1A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === c.code ? "Copied" : "Copy Code"}
            </button>
          </div>)}
      </div>
    </div>;
}
export {
  OffersPage
};
