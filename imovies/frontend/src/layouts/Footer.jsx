import { Link } from "react-router-dom";
import { BrandLogo } from "../components/common/BrandLogo";
function Footer() {
  return <footer className="border-t border-white/10 bg-[#000000] mt-20">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="space-y-4">
          <Link to="/" className="inline-block focus:outline-none">
            <BrandLogo size="lg" />
          </Link>
          <p className="text-sm text-white/55 max-w-xs leading-relaxed">
            Premium 3D cinema discovery and ticket booking with dedicated Telugu cinema, real-time seat locking, and signed QR digital passes.
          </p>
          <p className="text-xs text-white/40">
            Movie metadata powered by TMDB when configured. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4">Discover</h4>
          <ul className="space-y-2.5 text-sm text-white/60">
            <li><Link to="/movies" className="hover:text-white transition-colors">All Movies</Link></li>
            <li><Link to="/telugu-movies" className="hover:text-white transition-colors">Telugu Cinema</Link></li>
            <li><Link to="/upcoming" className="hover:text-white transition-colors">Upcoming Releases</Link></li>
            <li><Link to="/theatres" className="hover:text-white transition-colors">Theatres & Screens</Link></li>
            <li><Link to="/offers" className="hover:text-white transition-colors">Offers & Coupons</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4">Guest Services</h4>
          <ul className="space-y-2.5 text-sm text-white/60">
            <li><Link to="/dashboard" className="hover:text-white transition-colors">My Bookings & Tickets</Link></li>
            <li><Link to="/support" className="hover:text-white transition-colors">Support & Help</Link></li>
            <li><Link to="/about" className="hover:text-white transition-colors">About IMOVIES</Link></li>
            <li><Link to="/admin/login" className="hover:text-[#FF1A1A] transition-colors">Admin & Staff Portal</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4">Policies</h4>
          <ul className="space-y-2.5 text-sm text-white/60">
            <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
            <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
            <li><Link to="/refund-policy" className="hover:text-white transition-colors">Cancellation & Refunds</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 px-4 md:px-8 max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/45">
        <span>© {(/* @__PURE__ */ new Date()).getFullYear()} IMOVIES. All rights reserved.</span>
        <span>Built for Telugu & pan-India cinema audiences.</span>
      </div>
    </footer>;
}
export {
  Footer
};
