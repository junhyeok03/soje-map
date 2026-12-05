import { SiteHeader } from "../SiteHeader.jsx";
import "./Home.css";

const ROUTES = [
  {
    href: "/story",
    image: "/images/soje/1.png",
    badge: "이야기",
    title: "사라진 호수에서 오늘의 골목까지",
    desc: "소제호, 철도, 관사촌, 카페거리로 이어지는 소제동의 시간을 차례로 따라가요.",
    cta: "이야기 보기",
  },
  {
    href: "/map",
    image: "/locations/railway-residence-village.jpg",
    badge: "지도",
    title: "골목 위에 겹쳐진 세 개의 시간",
    desc: "실제 장소 6곳을 지도에서 고르고 근대 · 현대 · 미래의 모습을 비교해요.",
    cta: "지도로 걷기",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader current="/" />
      <main className="home">
        <section className="home-hero">
          <p className="home-kicker">1920s — 2035+ · 대전 동구 소제동</p>
          <h1 className="display-large">
            소제동,
            <br />
            사라진 호수 위에 남은 시간
          </h1>
          <p className="body-large home-lead">
            대전역 동쪽, 물이 있던 자리에 철도의 마을이 세워졌어요. 그 골목에
            겹쳐진 시간을 이야기와 지도로 만나 보세요.
          </p>
        </section>

        <section className="home-routes" aria-label="둘러보기">
          {ROUTES.map((route) => (
            <a className="sj-card home-card" href={route.href} key={route.href}>
              <div className="sj-card-media">
                <img src={route.image} alt="" />
                <span className="sj-badge sj-badge-m sj-badge-fill sj-badge-neutral">
                  {route.badge}
                </span>
              </div>
              <div className="sj-card-body">
                <h2 className="sj-card-title">{route.title}</h2>
                <p className="sj-card-desc">{route.desc}</p>
                <span className="home-card-cta">{route.cta} →</span>
              </div>
            </a>
          ))}
        </section>
      </main>

      {/* 지도 페이지 아래에 있던 프로젝트 소개 · 팀 크레딧(soje-map)을 옮겨 왔다 */}
      <section className="about-strip" aria-label="프로젝트 소개">
        <div className="about-number">1920</div>
        <div className="about-copy">
          <span className="about-eyebrow">ABOUT THE PROJECT</span>
          <h2>카페거리를 넘어, 기억을 경험하는 소제동으로</h2>
          <p>
            철도관사촌으로 시작된 소제동의 생활사와 현재의 골목, 미래의
            가능성을 한 화면에서 연결합니다. 별도 앱 설치 없이 누구나 같은
            이야기를 보고 나눌 수 있는 웹 기반 역사 체험입니다.
          </p>
        </div>
        <div className="about-values" aria-label="프로젝트 핵심 가치">
          <span>진정성</span>
          <span>지속성</span>
          <span>공생</span>
        </div>
      </section>

      <footer className="site-footer">
        <span>2026 Smart Human Life Design · D조</span>
        <strong>당신의 시간이 가치가 되는 곳, 소제동</strong>
      </footer>
    </>
  );
}
