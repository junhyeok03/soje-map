import { useEffect, useRef, useState } from "react";
import { chapters } from "./data/chapters.js";
import { SiteHeader } from "./SiteHeader.jsx";
import "./App.css";

function ImageFrame({ item }) {
  const imagePaths = item.imagePaths?.length
    ? item.imagePaths
    : item.imagePath
      ? [item.imagePath]
      : [];

  if (imagePaths.length > 0) {
    return (
      <figure
        className={`image-frame ${
          imagePaths.length > 1 ? "image-frame-pair" : ""
        }`}
      >
        <div className="image-stack">
          {imagePaths.map((imagePath, index) => (
            <img
              src={imagePath}
              alt={`${item.caption} ${index + 1}`}
              key={imagePath}
            />
          ))}
        </div>
        <figcaption>{item.caption}</figcaption>
      </figure>
    );
  }

  return (
    <figure className="image-frame image-placeholder">
      <div className="placeholder-paper">
        <span className="placeholder-mark">IMAGE SLOT</span>
        <p>{item.imageSlotLabel}</p>
      </div>
      <figcaption>{item.caption}</figcaption>
    </figure>
  );
}

function App() {
  const revealRefs = useRef([]);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
          }
        });
      },
      {
        threshold: 0.22,
        rootMargin: "0px 0px -8% 0px",
      },
    );

    revealRefs.current.forEach((element) => {
      if (element) {
        observer.observe(element);
      }
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const pageHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress = pageHeight > 0 ? (scrollTop / pageHeight) * 100 : 0;

      setScrollProgress(progress);
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return (
    <main className="site-shell">
      <SiteHeader current="/story" />

      <aside className="progress-track" aria-hidden="true">
        <span style={{ height: `${scrollProgress}%` }} />
      </aside>

      <section className="hero">
        <div className="hero-copy">
          <h1>
            <span>소제동,</span>
            <span>사라진 호수 위에</span>
            <span>남은 시간</span>
          </h1>
          <p className="hero-subtitle">
            <span>
              지금의 카페거리 아래에는 사라진 물의 풍경과 철도의 기억이
              남아 있다.
            </span>
            <span>오래된 생활의 결은 오늘의 풍경 위에 조용히 겹쳐 있다.</span>
          </p>
          <p className="hero-note">
            대전역 동쪽, 사라진 물의 자리에서 시작된 근대 도시의 기억.
          </p>
        </div>

      </section>

      <section
        className="intro-line reveal"
        aria-label="exhibition introduction"
        ref={(element) => {
          revealRefs.current[0] = element;
        }}
      >
        <p>
          <span>이곳의 역사는 사라진 풍경에서 시작해</span>
          <span>철도와 골목, 현재의 감각으로 이어진다.</span>
        </p>
      </section>

      <div className="chapters" aria-label="소제동 시간의 장면들">
        {chapters.map((chapter, index) => (
          <section
            className={`chapter reveal ${
              index % 2 === 1 ? "chapter-reverse" : ""
            }`}
            id={chapter.id}
            key={chapter.id}
            ref={(element) => {
              revealRefs.current[index + 1] = element;
            }}
          >
            <div className="chapter-text">
              <p className="period">{chapter.period}</p>
              <p className="subtitle">{chapter.subtitle}</p>
              <h2>{chapter.title}</h2>
              <p className="body-copy">{chapter.body}</p>
            </div>

            <ImageFrame item={chapter} />
          </section>
        ))}
      </div>

      <section className="map-cta" aria-labelledby="map-cta-title">
        <p className="period">근대 · 현대 · 미래</p>
        <h2 id="map-cta-title">이 시간들을 지도 위에서 걸어 보세요.</h2>
        <a className="sj-btn sj-btn-brand sj-btn-fill sj-btn-l" href="/map">
          지도로 걷기
        </a>
      </section>
    </main>
  );
}

export default App;
