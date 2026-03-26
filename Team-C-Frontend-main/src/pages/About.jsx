import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import "../App.css";
import "./About.css";

export default function About() {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="about-dvsy-root">
      {/* ─── Top Bar ─── */}
      <header className="about-header">
        <div className="about-logo" onClick={() => navigate("/")}>LUMI</div>
        <nav className="about-nav">
          <button className="get-in-touch" onClick={() => navigate("/")}>HOME</button>
        </nav>
      </header>

      {/* ─── Hero Section ─── */}
      <section className="about-hero">
        <div className="hero-image-container">
          <img src="/lumi-hero.png" alt="LUMI Hero" className="hero-img" />
          <div className="hero-overlay">
            <h1 className="hero-title">INTELLIGENCE<br />& ELEGANCE</h1>
            <p className="hero-subtitle">
              Redefining the boundaries of AI interaction by embracing uniqueness<br />
              with our exclusive neural architecture and persona.
            </p>
            <div className="learn-more-scroll">
              <span className="scroll-icon">↓</span>
              <span className="scroll-text">LEARN MORE</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Feature Cards ─── */}
      <section className="about-features">
        <div className="feature-card">
          <h3 className="card-title">INDEPENDENCY</h3>
          <p className="card-desc">Experience the freedom of an AI that thinks on its own, providing autonomous solutions from around the digital globe.</p>
          <div className="learn-more-btn">
            <span className="btn-circle">→</span>
            LEARN MORE
          </div>
        </div>
        <div className="feature-card">
          <h3 className="card-title">UNIQUITY</h3>
          <p className="card-desc">Discover the charm of a unique AI persona that stands out effortlessly in any professional landscape.</p>
          <div className="learn-more-btn">
            <span className="btn-circle">→</span>
            LEARN MORE
          </div>
        </div>
        <div className="feature-card">
          <h3 className="card-title">QUALITY</h3>
          <p className="card-desc">Experience unparalleled craftsmanship and attention to detail in every response and task execution.</p>
          <div className="learn-more-btn">
            <span className="btn-circle">→</span>
            LEARN MORE
          </div>
        </div>
        <div className="feature-card">
          <h3 className="card-title">SUSTAINABILITY</h3>
          <p className="card-desc">Embrace our conscious technology choices that remain effective without compromising on performance.</p>
          <div className="learn-more-btn">
            <span className="btn-circle">→</span>
            LEARN MORE
          </div>
        </div>
      </section>


      {/* ─── Split About Content ─── */}
      <section className="about-split">
        <div className="split-text">
          <span className="section-label">ABOUT</span>
          <h2 className="split-title">WHERE AI MEETS<br />PURE FREEDOM</h2>
          <div className="split-columns">
            <p>
              We believe that AI should be an expression of individuality. We encourage creativity and originality in every task we handle, providing users with a seamless experience from an independent digital agent. With a commitment to listening, we build a community of innovation.
            </p>
            <p>
              We strive to connect users with artificial intelligence that appreciates the artistry and individuality behind each interaction. Driven by our dedication to authenticity, we curate each response with a keen eye for unique designs that inspire confidence and self-expression.
            </p>
          </div>
        </div>
        <div className="split-image">
          <img src="/lumi-left.png" alt="About Lumi" className="split-img" />
        </div>
      </section>

      {/* ─── Advantages Section ─── */}
      <section className="about-advantages">
        <h2 className="advantages-title">OUR ADVANTAGES</h2>
        <div className="advantages-grid">
          <div className="grid-item large-image">
            <img src="/lumi-detail.png" alt="Advantage" className="grid-img" />
          </div>
          <div className="grid-item content-box">
            <h3 className="item-title">INDEPENDENT PERSONA</h3>
            <p className="item-desc">Our platform celebrates the ingenuity of an independent AI persona, offering a diverse range of context-forward responses that reflect the essence of the artists who built it. Explore curated collections of logic designed by us.</p>
            <div className="explore-btn">
              <span className="btn-arrow">↗</span> EXPLORE
            </div>
          </div>
          <div className="grid-item content-box">
            <h3 className="item-title">EXCLUSIVE & UNIQUE</h3>
            <p className="item-desc">Indulge in curated interactions showcasing exclusive, one-of-a-kind thought patterns. Experience the allure of unique logic pieces that radiate sophistication and individuality, curated for those who seek excellence.</p>
            <div className="explore-btn">
              <span className="btn-arrow">↗</span> EXPLORE
            </div>
          </div>
          <div className="grid-item content-box">
            <h3 className="item-title">HIGH PRECISION</h3>
            <p className="item-desc">Embrace superior digital craftsmanship with our meticulously trained models. Delivering high-quality responses crafted with utmost attention to detail and data relevance, promising longevity and timeless utility.</p>
            <div className="explore-btn">
              <span className="btn-arrow">↗</span> EXPLORE
            </div>
          </div>

          <div className="grid-item content-box">
            <h3 className="item-title">SECURE CORE</h3>
            <p className="item-desc">Join our commitment to data security and privacy. Explore guilt-free AI interaction with our privacy-conscious models, crafted with ethical practices and user-friendly protocols to protect your digital footprint.</p>
            <div className="explore-btn">
              <span className="btn-arrow">↗</span> EXPLORE
            </div>
          </div>
        </div>
      </section>

      <footer className="about-footer">
        <p>© 2026 LUMI. All rights reserved.</p>
        <button className="footer-back" onClick={() => navigate("/")}>Back to Main</button>
      </footer>
    </div>
  );
}
