const LINKS = [
  { href: "/story", label: "이야기" },
  { href: "/map", label: "지도" },
];

export function SiteHeader({ current }) {
  return (
    <header className="sj-header site-header">
      <a className="sj-logo" href="/">
        소제<small>시간의 지도</small>
      </a>
      <nav className="sj-nav" aria-label="주요 메뉴">
        {LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            aria-current={link.href === current ? "page" : undefined}
          >
            {link.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
