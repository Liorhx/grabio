import Image from "next/image";
import Link from "next/link";
import { Lock, Truck } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import {
  getWhatsAppSupportUrl,
  SUPPORT_WHATSAPP_DISPLAY,
} from "@/lib/utils/format";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white pb-16 sm:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold text-slate-900"
            >
              <Image
                src="/images/grabio-logo.png"
                alt="GRABIO"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <span>GRABIO</span>
            </Link>
            <p className="mt-3 text-sm text-slate-600">
              Curated home decor, lighting, and everyday essentials with free delivery across India.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Quick Links</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/" className="hover:text-slate-900">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/orders" className="hover:text-slate-900">
                  My Orders
                </Link>
              </li>
              <li>
                <Link href="/track-order" className="hover:text-slate-900">
                  Track Order
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-slate-900">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Store Promise</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-600" />
                <span>Secure payments</span>
              </li>
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-emerald-600" />
                <span>Free delivery on all products</span>
              </li>
              <li>
                <a
                  href={getWhatsAppSupportUrl("Hi Grabio, I need support.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-slate-900"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>WhatsApp: {SUPPORT_WHATSAPP_DISPLAY}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} GRABIO. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
