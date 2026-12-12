"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, ClipboardList, Package, RefreshCw, Wallet, Mail, Tags, MoreHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: Tags },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/funding", label: "Funding", icon: Wallet },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/email", label: "Email", icon: Mail },
  { href: "/admin/upstream", label: "Upstream", icon: RefreshCw },
];

// Shown in the bottom bar. Every other link goes under "More".
const primaryHrefs = ["/admin", "/admin/products", "/admin/orders", "/admin/funding"];

export function AdminMobileNav() {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    path === href || (href !== "/admin" && path.startsWith(href));

  const primaryLinks = primaryHrefs
    .map((href) => links.find((link) => link.href === href))
    .filter(Boolean) as typeof links;
  const moreLinks = links.filter((link) => !primaryHrefs.includes(link.href));
  const moreActive = moreLinks.some((link) => isActive(link.href));

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-gray-900/40"
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-gray-200 bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">More</h3>
              <button onClick={() => setMoreOpen(false)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {moreLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold transition-colors",
                    isActive(link.href)
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  )}
                >
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5 gap-1 px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2">
          {primaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors",
                isActive(link.href)
                  ? "bg-gray-900 text-white"
                  : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
              )}
            >
              <link.icon className="h-3.5 w-3.5" />
              <span className="truncate">{link.label}</span>
            </Link>
          ))}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors",
              moreActive
                ? "bg-gray-900 text-white"
                : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
            <span className="truncate">More</span>
          </button>
        </div>
      </div>
    </>
  );
}
