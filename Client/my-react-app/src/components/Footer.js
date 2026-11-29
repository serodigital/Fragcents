import React from "react";
import { Link } from "react-router-dom";

const FACEBOOK_URL = "https://www.facebook.com/share/1D4Tjzrksu/";
const INSTAGRAM_URL =
  "https://www.instagram.com/fragcents1989?knvt=MWVpMmczbGFkZ3JvOA==";
const WHATSAPP_NUMBER = "27720431327"; // 072 043 1327 in international format

const socials = [
  {
    name: "Facebook",
    href: FACEBOOK_URL,
    icon: (
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    ),
  },
  {
    name: "Instagram",
    href: INSTAGRAM_URL,
    icon: (
      <>
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </>
    ),
  },
  {
    name: "WhatsApp",
    href: WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}` : "",
    icon: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  },
].filter((s) => s.href);

const Footer = () => {
  return (
    <footer className="site-footer mt-auto">
      <div className="container">
        {socials.length > 0 && (
          <div className="site-footer-social">
            {socials.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`FragCents on ${s.name}`}
                title={s.name}
                className="site-footer-social-link"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {s.icon}
                </svg>
              </a>
            ))}
          </div>
        )}

        <nav className="site-footer-links">
          <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>
          <span className="site-footer-divider" aria-hidden="true" />
          <Link to="/refund-policy">Refund Policy</Link>
        </nav>

        <p className="site-footer-copy">
          &copy; {new Date().getFullYear()} FragCents. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
