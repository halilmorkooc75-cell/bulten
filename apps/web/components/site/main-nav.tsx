import Link from "next/link";
import { Dropdown } from "./dropdown";

type NavLink = { href: string; label: string; memberOnly?: boolean };
type NavEntry = { label: string; href: string } | { label: string; links: NavLink[] };

const NAV: NavEntry[] = [
  {
    label: "Haberler",
    links: [
      { href: "/", label: "Tüm haberler" },
      { href: "/senin-icin", label: "Senin için", memberOnly: true },
      { href: "/bugun", label: "5 dakikada bugün" },
      { href: "/hikayeler", label: "Hikâyeler" },
      { href: "/en-cok-okunanlar", label: "En çok okunanlar" },
      { href: "/bultenler", label: "Bülten arşivi" },
    ],
  },
  { label: "Sesli bülten", href: "/sesli-bulten" },
  {
    label: "Şirketler ve borsa",
    links: [
      { href: "/sirketler", label: "AI şirketleri" },
      { href: "/hisse-panosu", label: "Hisse panosu" },
      { href: "/ai-endeksi", label: "AI endeksi" },
      { href: "/yatirimlar", label: "Yatırımlar" },
    ],
  },
  { label: "Takvim", href: "/takvim" },
  {
    label: "Keşfet",
    links: [
      { href: "/modeller", label: "Modeller" },
      { href: "/sozluk", label: "Sözlük" },
      { href: "/ai-tarihi", label: "AI tarihi" },
    ],
  },
];

/** Üst menü: 5 başlık; alt sayfalar başlığa tıklayınca açılan kutuda. */
export function MainNav({ member }: { member: boolean }) {
  return (
    // Telefonda kutu menünün tam genişliğinde, geniş ekranda başlığın altında açılır.
    <nav
      aria-label="Ana menü"
      className="relative flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-700"
    >
      {NAV.map((entry) =>
        "href" in entry ? (
          <Link key={entry.label} href={entry.href} className="py-1 hover:text-gray-950">
            {entry.label}
          </Link>
        ) : (
          <Dropdown
            key={entry.label}
            label={entry.label}
            className="sm:relative"
            summaryClassName="py-1 hover:text-blue-600"
            panelClassName="left-0 w-full min-w-52 py-1 sm:w-max"
          >
            <ul>
              {entry.links
                .filter((link) => member || !link.memberOnly)
                .map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="block px-4 py-2 hover:bg-gray-50">
                      {link.label}
                    </Link>
                  </li>
                ))}
            </ul>
          </Dropdown>
        ),
      )}
    </nav>
  );
}
