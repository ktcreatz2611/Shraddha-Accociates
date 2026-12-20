import { MapPin, Phone, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

import { BrandMark } from '@/components/BrandMark'

const PARTNERS = [
  { name: 'Naresh Kumar', phones: ['7838683434'] },
  { name: 'Sanjay Singh', phones: ['9899009222', '9899668626'] },
  { name: 'Rahul Kumar', phones: ['7903450833'] },
] as const

/**
 * Verified business identity, Greater Noida office address, partner directory, and Partner Login link.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-border-subtle bg-navy text-alabaster">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Tagline */}
          <div className="lg:col-span-4">
            <BrandMark inverted />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              <strong className="font-semibold text-alabaster">Shraddha Associates</strong> — Sale /
              Purchase / Rent | Residential, Commercial &amp; Industrial
            </p>
          </div>

          {/* Office Location */}
          <div className="lg:col-span-4">
            <h2 className="font-display text-base font-semibold text-gold">Registered Office</h2>
            <div className="mt-3 flex items-start gap-3 text-sm leading-relaxed text-slate-200">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#EE9258]" aria-hidden="true" />
              <address className="not-italic">
                Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida
              </address>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              <Link
                to="/properties"
                className="inline-flex min-h-[44px] items-center font-medium text-slate-200 underline-offset-4 hover:text-gold hover:underline"
              >
                Explore Properties
              </Link>
              <Link
                to="/contact"
                className="inline-flex min-h-[44px] items-center font-medium text-slate-200 underline-offset-4 hover:text-gold hover:underline"
              >
                Schedule a Visit
              </Link>
            </div>
          </div>

          {/* Partners */}
          <div className="lg:col-span-4">
            <h2 className="font-display text-base font-semibold text-gold">Founding Partners</h2>
            <ul className="mt-3 space-y-3">
              {PARTNERS.map((partner) => (
                <li
                  key={partner.name}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-200"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[#EE9258]" aria-hidden="true" />
                  <span className="font-semibold text-alabaster">{partner.name}</span>
                  <span aria-hidden="true" className="text-slate-400">
                    —
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {partner.phones.map((phone, idx) => (
                      <span key={phone} className="inline-flex items-center gap-2">
                        <a
                          href={`tel:+91${phone}`}
                          className="inline-flex min-h-[44px] items-center font-mono text-sm text-slate-100 underline-offset-4 hover:text-gold hover:underline"
                        >
                          {phone}
                        </a>
                        {idx < partner.phones.length - 1 ? (
                          <span aria-hidden="true" className="text-slate-400">
                            /
                          </span>
                        ) : null}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-xs text-slate-300 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} Shraddha Associates. All rights reserved. Greater Noida,
            Uttar Pradesh.
          </p>
          <Link
            to="/admin/login"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2 font-medium text-slate-200 transition-colors hover:text-gold"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            <span>Partner Login</span>
          </Link>
        </div>
      </div>
    </footer>
  )
}
